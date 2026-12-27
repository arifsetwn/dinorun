import express from 'express';
import { createServer as createHttpServer } from 'node:http';
import { createServer as createHttpsServer } from 'node:https';
import { existsSync, readFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { randomInt } from 'node:crypto';
import { resolve } from 'node:path';
import { Server } from 'socket.io';
import {
  isControllerAction,
  isSteerPayload,
  type GameEventType,
  type GameMode,
  type GameState,
} from '../src/shared';

interface Room {
  code: string;
  hostId: string;
  controllerId?: string;
  token?: string;
  ready: boolean;
  latest?: GameState;
  lastSteerAt: number;
  lastActionAt: number;
  expiryTimer?: ReturnType<typeof setTimeout>;
  reconnectTimer?: ReturnType<typeof setTimeout>;
}

const UNUSED_ROOM_TTL_MS = 5 * 60 * 1000;
const RECONNECT_GRACE_MS = 60 * 1000;

export function createDinoServer(options?: {
  httpOnly?: boolean;
  port?: number;
  keyPath?: string;
  certPath?: string;
  staticDir?: string;
  unusedTtlMs?: number;
  reconnectGraceMs?: number;
}) {
  const app = express();
  const port = options?.port ?? Number(process.env.PORT || 8443);
  const httpOnly = options?.httpOnly ?? process.argv.includes('--http');
  const keyPath = options?.keyPath ?? (process.env.TLS_KEY || 'certs/key.pem');
  const certPath = options?.certPath ?? (process.env.TLS_CERT || 'certs/cert.pem');
  const unusedTtlMs = options?.unusedTtlMs ?? UNUSED_ROOM_TTL_MS;
  const reconnectGraceMs = options?.reconnectGraceMs ?? RECONNECT_GRACE_MS;

  if (!httpOnly && (!existsSync(keyPath) || !existsSync(certPath))) {
    throw new Error(
      'Sertifikat HTTPS belum ada di certs/key.pem & certs/cert.pem. Gunakan mkcert, atau jalankan npm run start:http untuk mode HTTP lokal.',
    );
  }

  const server = httpOnly
    ? createHttpServer(app)
    : createHttpsServer(
        { key: readFileSync(keyPath), cert: readFileSync(certPath) },
        app,
      );

  const io = new Server(server, {
    maxHttpBufferSize: 16_000,
    serveClient: false,
  });

  let addresses: string[] = [];
  try {
    addresses = Object.values(networkInterfaces())
      .flat()
      .filter((x) => x && !x.internal && x.family === 'IPv4')
      .map((x) => x!.address);
  } catch {
    addresses = [];
  }

  app.get('/api/network', (_req, res) => {
    res.json({
      addresses: process.env.NODE_ENV === 'production' ? [] : addresses,
      port,
      secure:
        !httpOnly || process.env.PUBLIC_ORIGIN?.startsWith('https://') === true,
      publicOrigin: process.env.PUBLIC_ORIGIN || null,
    });
  });

  app.get('/health', (_req, res) => res.json({ ok: true }));

  const staticDir = resolve(options?.staticDir ?? 'dist');
  if (existsSync(staticDir)) {
    // Cache heavy GLB 3D models & images for 7 days so low-RAM TVs avoid re-downloading
    app.use('/models', express.static(resolve(staticDir, 'models'), { maxAge: '7d', immutable: true }));
    app.use('/art', express.static(resolve(staticDir, 'art'), { maxAge: '7d' }));
    app.use('/story', express.static(resolve(staticDir, 'story'), { maxAge: '7d' }));
    app.use(express.static(staticDir));
    app.get('/controller', (_req, res) =>
      res.sendFile(resolve(staticDir, 'index.html')),
    );
  }

  const rooms = new Map<string, Room>();

  function generateCode(): string {
    let code: string;
    do {
      code = String(randomInt(100000, 1000000));
    } while (rooms.has(code));
    return code;
  }

  function closeRoom(code: string, reason = 'Sesi diakhiri.') {
    const room = rooms.get(code);
    if (!room) return;
    if (room.expiryTimer) clearTimeout(room.expiryTimer);
    if (room.reconnectTimer) clearTimeout(room.reconnectTimer);
    rooms.delete(code);
    if (room.controllerId) {
      io.to(room.controllerId).emit('room:closed', { reason });
    }
    io.to(room.hostId).emit('room:expired', { reason });
  }

  type Reply = (value: Record<string, unknown>) => void;

  io.on('connection', (socket) => {
    let roomCode: string | undefined;
    let role: 'host' | 'controller' | undefined;
    const getRoom = () => (roomCode ? rooms.get(roomCode) : undefined);

    socket.on('ping:check', (at: number, reply?: Reply) => {
      if (typeof reply === 'function') reply({ at });
    });

    socket.on('room:create', (reply: Reply) => {
      if (typeof reply !== 'function') return;
      if (role === 'host' && getRoom()) {
        return reply({ ok: true, code: roomCode });
      }
      if (role) return reply({ ok: false, error: 'Koneksi sudah terdaftar.' });
      const code = generateCode();
      roomCode = code;
      role = 'host';
      const room: Room = {
        code,
        hostId: socket.id,
        ready: false,
        lastSteerAt: 0,
        lastActionAt: 0,
      };
      room.expiryTimer = setTimeout(
        () => closeRoom(code, 'Kode room kedaluwarsa (5 menit).'),
        unusedTtlMs,
      );
      rooms.set(code, room);
      reply({ ok: true, code });
    });

    socket.on('room:end', () => {
      const room = getRoom();
      if (role !== 'host' || !room || room.hostId !== socket.id) return;
      closeRoom(room.code, 'Sesi diakhiri dari TV.');
      roomCode = undefined;
      role = undefined;
    });

    socket.on('player:join', (data: unknown, reply: Reply) => {
      if (typeof reply !== 'function') return;
      if (!data || typeof data !== 'object' || role === 'host') {
        return reply({ ok: false, error: 'Permintaan tidak valid.' });
      }
      const { code, token } = data as { code: unknown; token: unknown };
      if (
        typeof code !== 'string' ||
        !/^\d{6}$/.test(code) ||
        typeof token !== 'string' ||
        token.length < 16 ||
        token.length > 100
      ) {
        return reply({ ok: false, error: 'Kode harus 6 digit angka.' });
      }
      const room = rooms.get(code);
      if (!room) {
        return reply({
          ok: false,
          error: 'Room tidak ditemukan atau sudah kedaluwarsa.',
        });
      }
      if (role === 'controller' && roomCode !== code) {
        return reply({ ok: false, error: 'Muat ulang halaman untuk berganti room.' });
      }
      // Reject second phone if already claimed by another token
      if (room.token && room.token !== token) {
        return reply({ ok: false, error: 'Kontroler sedang dipakai.' });
      }
      if (room.controllerId && room.controllerId !== socket.id) {
        io.sockets.sockets.get(room.controllerId)?.disconnect(true);
      }

      if (room.expiryTimer) {
        clearTimeout(room.expiryTimer);
        room.expiryTimer = undefined;
      }
      if (room.reconnectTimer) {
        clearTimeout(room.reconnectTimer);
        room.reconnectTimer = undefined;
      }

      room.controllerId = socket.id;
      room.token = token;
      room.ready = false;
      room.lastSteerAt = 0;
      room.lastActionAt = 0;
      roomCode = code;
      role = 'controller';

      io.to(room.hostId).emit('player:connection', {
        connected: true,
        ready: false,
        reconnected: Boolean(room.latest && room.latest.phase !== 'lobby'),
      });
      reply({ ok: true, state: room.latest ?? null });
    });

    socket.on('player:ready', (ready: unknown) => {
      const room = getRoom();
      if (
        role !== 'controller' ||
        room?.controllerId !== socket.id ||
        typeof ready !== 'boolean'
      ) {
        return;
      }
      room.ready = ready;
      io.to(room.hostId).emit('player:connection', {
        connected: true,
        ready,
      });
    });

    socket.on('player:start', () => {
      const room = getRoom();
      if (role !== 'controller' || room?.controllerId !== socket.id || !room.ready) {
        return;
      }
      io.to(room.hostId).emit('player:start');
    });

    socket.on('player:mode', (mode: unknown) => {
      const room = getRoom();
      if (
        role !== 'controller' ||
        room?.controllerId !== socket.id ||
        (mode !== 'kids' && mode !== 'classic')
      ) {
        return;
      }
      io.to(room.hostId).emit('player:mode', mode as GameMode);
    });

    socket.on('player:steer', (payload: unknown) => {
      const room = getRoom();
      const now = Date.now();
      if (
        role !== 'controller' ||
        room?.controllerId !== socket.id ||
        !room.ready ||
        !isSteerPayload(payload) ||
        now - room.lastSteerAt < 16
      ) {
        return;
      }
      room.lastSteerAt = now;
      io.to(room.hostId).volatile.emit('player:steer', payload);
    });

    socket.on('player:action', (action: unknown) => {
      const room = getRoom();
      const now = Date.now();
      if (
        role !== 'controller' ||
        room?.controllerId !== socket.id ||
        !isControllerAction(action)
      ) {
        return;
      }
      if ((action === 'jump' || action === 'slide') && now - room.lastActionAt < 120) {
        return;
      }
      room.lastActionAt = now;
      io.to(room.hostId).emit('player:action', action);
    });

    socket.on('game:state', (state: GameState) => {
      const room = getRoom();
      if (
        role !== 'host' ||
        room?.hostId !== socket.id ||
        !state ||
        typeof state !== 'object'
      ) {
        return;
      }
      room.latest = state;
      if (room.controllerId) {
        io.to(room.controllerId).emit('game:state', state);
      }
    });

    socket.on('game:event', (event: GameEventType, victory?: boolean) => {
      const room = getRoom();
      if (role !== 'host' || room?.hostId !== socket.id || typeof event !== 'string') {
        return;
      }
      if (room.controllerId) {
        io.to(room.controllerId).emit('game:event', event, victory === true);
      }
    });

    socket.on('disconnect', () => {
      const room = getRoom();
      if (!room) return;
      if (role === 'host' && room.hostId === socket.id) {
        closeRoom(room.code, 'Layar TV ditutup.');
      } else if (role === 'controller' && room.controllerId === socket.id) {
        room.controllerId = undefined;
        room.ready = false;
        io.to(room.hostId).emit('player:connection', {
          connected: false,
          ready: false,
          graceMs: reconnectGraceMs,
        });
        room.reconnectTimer = setTimeout(() => {
          if (!room.controllerId && rooms.has(room.code)) {
            closeRoom(room.code, 'HP tidak tersambung kembali dalam 60 detik.');
          }
        }, reconnectGraceMs);
      }
    });
  });

  return { app, server, io, port, httpOnly, addresses };
}

// Start server when run directly (either via tsx server/index.ts or bundled backend/index.mjs)
const isDirect =
  Boolean(process.argv[1]) &&
  [resolve('server/index.ts'), resolve('backend/index.mjs')].includes(
    resolve(process.argv[1]),
  );

if (isDirect) {
  const { server, port, httpOnly, addresses } = createDinoServer();
  server.listen(port, '0.0.0.0', () => {
    const scheme = httpOnly ? 'http' : 'https';
    console.log('Dino Run — Lari dari T-Rex! berjalan di:');
    console.log(`  TV: ${scheme}://localhost:${port}`);
    addresses.forEach((ip) =>
      console.log(`  LAN: ${scheme}://${ip}:${port}  (HP: /controller)`),
    );
  });
}
