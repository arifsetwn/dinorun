import type { Socket } from 'socket.io-client';
import { initialState, type GameEventType, type GameState } from '../shared';
import { bindCalibration } from './calibration';
import { bindControllerButtons } from './controls';
import { ScreenKeepAwake } from './wakeLock';
import {
  createRemoteState,
  refreshControllerView,
  renderControllerShell,
} from './view';

function controllerToken(): string {
  try {
    const existing = sessionStorage.getItem('dino-run-token');
    if (existing) return existing;
  } catch {
    // Ignore restricted storage
  }
  const token = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');
  try {
    sessionStorage.setItem('dino-run-token', token);
  } catch {
    // Ignore restricted storage
  }
  return token;
}

export function mountController(root: HTMLElement, socket: Socket): void {
  renderControllerShell(root);
  const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

  const state = createRemoteState();
  const keepAwake = new ScreenKeepAwake();
  const token = controllerToken();
  let activeCode = '';
  let lastSteerSent = 0;

  const refresh = () => refreshControllerView(state);

  const emitReady = () => {
    if (state.joined) socket.emit('player:ready', state.ready);
    refresh();
  };

  const sendSteer = (now = performance.now()) => {
    if (!state.joined || !state.ready || now - lastSteerSent < 28) return;
    lastSteerSent = now;
    socket.volatile.emit('player:steer', {
      lane: state.lane,
      tilt: state.tilt,
    });
  };

  function joinRoom(code: string) {
    if (!/^\d{6}$/.test(code)) {
      state.statusText = 'Masukkan kode 6 digit angka dari TV.';
      refresh();
      return;
    }
    activeCode = code;
    if (!socket.connected) {
      state.statusText = 'Menghubungkan ke server…';
      refresh();
      socket.connect();
      return;
    }
    state.statusText = 'Menyambungkan ke room…';
    refresh();
    socket.emit(
      'player:join',
      { code, token },
      (res: { ok: boolean; error?: string; state?: GameState | null }) => {
        state.joined = res.ok;
        if (res.ok) {
          state.game = res.state ?? initialState('kids');
          state.statusText = `Room ${code} terhubung!`;
          history.replaceState(null, '', `/controller?room=${code}`);
          emitReady();
        } else {
          state.statusText = res.error ?? 'Gagal terhubung.';
          refresh();
        }
      },
    );
  }

  socket.on('connect', () => {
    if (activeCode) joinRoom(activeCode);
  });

  socket.on('disconnect', () => {
    state.joined = false;
    state.statusText = 'Koneksi terputus. Mencoba menyambung kembali…';
    refresh();
  });

  socket.on('room:closed', (info?: { reason?: string }) => {
    void keepAwake.disable();
    state.joined = false;
    state.ready = false;
    activeCode = '';
    state.game = initialState('kids');
    state.statusText = info?.reason ?? 'Room ditutup. Pindai QR baru di TV.';
    refresh();
  });

  socket.on('game:state', (next: GameState) => {
    state.game = next;
    refresh();
  });

  socket.on('game:event', (ev: GameEventType) => {
    if (ev === 'golden_egg' || ev === 'powerup') navigator.vibrate?.(25);
    else if (ev === 'stumble' || ev === 'roar') navigator.vibrate?.([80, 60, 80]);
    else if (ev === 'caught') navigator.vibrate?.([120, 70, 120]);
  });

  // Auto-pause if player backgrounds browser tab
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.joined && state.game.phase === 'playing') {
      socket.emit('player:action', 'pause');
    }
  });

  // Keep screen awake on any user tap while controller is active
  root.addEventListener(
    'pointerdown',
    () => {
      if (state.joined) void keepAwake.enable();
    },
    { passive: true },
  );

  // Join form
  const form = $<HTMLFormElement>('joinForm');
  const input = $<HTMLInputElement>('joinCodeInput');
  form.onsubmit = (e) => {
    e.preventDefault();
    void keepAwake.enable();
    joinRoom(input.value.trim());
  };

  const calibration = bindCalibration(state, socket, refresh, emitReady, sendSteer);
  bindControllerButtons(state, socket, calibration, refresh, sendSteer);

  // Auto-join from QR ?room=123456
  const roomParam = new URLSearchParams(location.search).get('room') ?? '';
  if (/^\d{6}$/.test(roomParam)) {
    input.value = roomParam;
    joinRoom(roomParam);
  } else {
    refresh();
  }
}
