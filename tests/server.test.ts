import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { io as clientIo } from 'socket.io-client';
import { createDinoServer } from '../server/index';

describe('Socket.IO room pairing & reconnect server', () => {
  const { server } = createDinoServer({
    httpOnly: true,
    port: 0,
    unusedTtlMs: 30_000,
    reconnectGraceMs: 5_000,
  });

  let baseUrl = '';
  const started = new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('creates a 6-digit room, rejects a second phone, allows token reconnect, and invalidates on end', async () => {
    await started;
    const host = clientIo(baseUrl);
    await new Promise<void>((r) => host.on('connect', () => r()));

    const createRes = await new Promise<{ ok: boolean; code?: string }>((r) =>
      host.emit('room:create', r),
    );
    assert.equal(createRes.ok, true);
    assert.match(createRes.code!, /^\d{6}$/);
    const code = createRes.code!;

    // Controller 1 joins
    const token1 = 'a'.repeat(32);
    const phone1 = clientIo(baseUrl);
    await new Promise<void>((r) => phone1.on('connect', () => r()));
    const join1 = await new Promise<{ ok: boolean; error?: string }>((r) =>
      phone1.emit('player:join', { code, token: token1 }, r),
    );
    assert.equal(join1.ok, true);

    // Controller 2 rejected
    const token2 = 'b'.repeat(32);
    const phone2 = clientIo(baseUrl);
    await new Promise<void>((r) => phone2.on('connect', () => r()));
    const join2 = await new Promise<{ ok: boolean; error?: string }>((r) =>
      phone2.emit('player:join', { code, token: token2 }, r),
    );
    assert.equal(join2.ok, false);
    assert.match(join2.error ?? '', /sedang dipakai/i);
    phone2.disconnect();

    // Controller 1 disconnects & reconnects with same token
    phone1.disconnect();
    await new Promise((r) => setTimeout(r, 80));
    const phone1Re = clientIo(baseUrl);
    await new Promise<void>((r) => phone1Re.on('connect', () => r()));
    const rejoin = await new Promise<{ ok: boolean }>((r) =>
      phone1Re.emit('player:join', { code, token: token1 }, r),
    );
    assert.equal(rejoin.ok, true);

    // Host ends session -> old code rejected
    const closedPromise = new Promise<void>((r) =>
      phone1Re.on('room:closed', () => r()),
    );
    host.emit('room:end');
    await closedPromise;

    const phone3 = clientIo(baseUrl);
    await new Promise<void>((r) => phone3.on('connect', () => r()));
    const joinAfterEnd = await new Promise<{ ok: boolean }>((r) =>
      phone3.emit('player:join', { code, token: token1 }, r),
    );
    assert.equal(joinAfterEnd.ok, false);

    phone1Re.disconnect();
    phone3.disconnect();
    host.disconnect();
  });
});
