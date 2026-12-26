import QRCode from 'qrcode';
import type { Socket } from 'socket.io-client';
import { DinoAudio } from '../audio/audio';
import {
  type ControllerAction,
  type GameMode,
  type SteerPayload,
} from '../shared';
import { RunnerEngine } from './engine';
import {
  FrameRateGuard,
  resolveInitialLite,
  type QualityPreference,
} from './quality';
import { DinoScene } from './scene';
import { IntroStoryPlayer } from './story';
import { renderHostShell, updateHostView } from './view';

export function mountHost(root: HTMLElement, socket: Socket): void {
  renderHostShell(root);
  const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

  let connected = false;
  let ready = false;
  let disconnectedGrace = false;
  let latencyMs: number | undefined;
  let qualityMode: QualityPreference = 'auto';
  let liteActive = false;
  let reducedMotion = false;
  let lastStateSent = 0;
  let storyWatched = false;
  let lastRenderAt = 0;
  const fpsGuard = new FrameRateGuard();

  try {
    reducedMotion = localStorage.getItem('dino-run-still') === '1';
    const savedQ = localStorage.getItem('dino-run-quality');
    if (savedQ === 'auto' || savedQ === 'lite' || savedQ === 'full') qualityMode = savedQ;
  } catch {
    // Ignore restricted storage
  }

  liteActive = resolveInitialLite(qualityMode);
  const engine = new RunnerEngine('kids');
  const scene = new DinoScene($('sceneMount'), liteActive);
  const story = new IntroStoryPlayer();
  const audio = new DinoAudio();

  function applyQuality(mode: QualityPreference) {
    qualityMode = mode;
    try {
      localStorage.setItem('dino-run-quality', mode);
    } catch {}
    liteActive = resolveInitialLite(mode);
    scene.setLite(liteActive);
    fpsGuard.reset(performance.now());
    const label =
      mode === 'auto'
        ? liteActive
          ? 'Kualitas: Auto (Ringan)'
          : 'Kualitas: Auto'
        : mode === 'lite'
          ? 'Kualitas: Ringan'
          : 'Kualitas: Penuh';
    $('liteBtn').textContent = label;
  }

  function applyMotionUI() {
    scene.setReducedMotion(reducedMotion);
    $('motionBtn').textContent = reducedMotion ? 'Gerak: Tenang' : 'Gerak: Penuh';
  }

  function applyAudioUI() {
    $('audioBtn').textContent = audio.isMuted ? '🔇 Hening' : '🔊 Suara';
  }

  applyQuality(qualityMode);
  applyMotionUI();
  applyAudioUI();

  function beginRun(forceStory = false) {
    audio.unlock();
    if (forceStory || !storyWatched) {
      storyWatched = true;
      story.play(() => {
        engine.startRun();
        audio.startMusic();
        syncView();
        emitState(true);
      });
      return;
    }
    engine.startRun();
    audio.startMusic();
    syncView();
    emitState(true);
  }

  const syncView = () =>
    updateHostView(engine.state, {
      connected,
      ready,
      disconnectedGrace,
      latencyMs,
      reducedMotion,
    });

  const emitState = (force = false) => {
    const now = performance.now();
    if (!force && now - lastStateSent < 80) return;
    lastStateSent = now;
    if (socket.connected) socket.emit('game:state', engine.state);
  };

  engine.onEvent = (ev) => {
    audio.playEvent(ev, engine.state.victory);
    if (socket.connected) socket.emit('game:event', ev);
    if (ev === 'roar' || ev === 'stumble') {
      const roar = $('roarCallout');
      roar.textContent = ev === 'roar' ? 'ROAR!' : 'AWAS!';
      roar.classList.remove('hidden');
      window.setTimeout(() => roar.classList.add('hidden'), 900);
    }
    if (ev === 'caught' || engine.state.phase === 'finished') {
      audio.stopMusic();
      syncView();
      emitState(true);
    }
  };

  async function setupPairingUrl(code: string) {
    $('roomCode').textContent = code;
    let base = location.origin;
    try {
      const res = await fetch('/api/network');
      const net = (await res.json()) as {
        addresses: string[];
        port: number;
        secure: boolean;
        publicOrigin: string | null;
      };
      if (net.publicOrigin) {
        base = net.publicOrigin;
      } else if (
        (location.hostname === 'localhost' || location.hostname === '127.0.0.1') &&
        net.addresses.length > 0
      ) {
        base = `${net.secure ? 'https' : 'http'}://${net.addresses[0]}:${net.port}`;
      }
    } catch {
      // Fallback to location.origin
    }
    const url = `${base}/controller?room=${code}`;
    const link = $<HTMLAnchorElement>('controllerUrl');
    link.href = url;
    link.textContent = url.replace(/^https?:\/\//, '');
    const dataUrl = await QRCode.toDataURL(url, { width: 240, margin: 1 });
    $<HTMLImageElement>('qrImg').src = dataUrl;
  }

  function createRoom() {
    socket.emit('room:create', (res: { ok: boolean; code?: string }) => {
      if (res.ok && res.code) {
        void setupPairingUrl(res.code);
        emitState(true);
      }
    });
  }

  socket.on('connect', () => createRoom());

  socket.on(
    'player:connection',
    (info: { connected: boolean; ready: boolean; graceMs?: number }) => {
      connected = info.connected;
      ready = info.ready;
      if (!info.connected && info.graceMs) {
        disconnectedGrace = true;
        if (engine.state.phase === 'playing' || engine.state.phase === 'countdown') {
          engine.pause();
        }
      } else if (info.connected) {
        disconnectedGrace = false;
      }
      syncView();
      emitState(true);
    },
  );

  socket.on('room:expired', () => {
    connected = false;
    ready = false;
    disconnectedGrace = false;
    engine.resetSessionRecords();
    engine.returnToLobby();
    syncView();
    createRoom();
  });

  socket.on('player:mode', (mode: GameMode) => {
    engine.setMode(mode);
    syncView();
    emitState(true);
  });

  socket.on('player:start', () => {
    if (story.isPlaying) {
      story.advance();
      return;
    }
    if (engine.state.phase === 'lobby' || engine.state.phase === 'finished') {
      beginRun(false);
    }
  });

  socket.on('player:steer', (payload: SteerPayload) => {
    engine.setLane(payload.lane, payload.tilt);
  });

  socket.on('player:action', (action: ControllerAction) => {
    if (action === 'jump') engine.jump();
    else if (action === 'slide') engine.slide();
    else if (action === 'pause') engine.pause();
    else if (action === 'resume') engine.resume();
    else if (action === 'restart') engine.startRun();
    else if (action === 'switch_player') {
      ready = false;
      engine.returnToLobby();
    }
    syncView();
    emitState(true);
  });

  // UI buttons
  $('audioBtn').onclick = () => {
    audio.unlock();
    audio.toggleMute();
    applyAudioUI();
  };
  $('motionBtn').onclick = () => {
    reducedMotion = !reducedMotion;
    try {
      localStorage.setItem('dino-run-still', reducedMotion ? '1' : '0');
    } catch {}
    applyMotionUI();
    syncView();
  };
  $('startTutorialBtn').onclick = () => {
    audio.unlock();
    storyWatched = true;
    engine.startTutorial();
    audio.startMusic();
    syncView();
    emitState(true);
  };
  $('skipTutorialBtn').onclick = () => {
    engine.skipTutorial();
    syncView();
    emitState(true);
  };
  document.querySelectorAll<HTMLButtonElement>('.icon-btn').forEach((btn) => {
    btn.onclick = () => {
      if (btn.dataset.icon) {
        engine.setPlayerIcon(btn.dataset.icon);
        syncView();
      }
    };
  });
  $('startKeyboardBtn').onclick = () => {
    beginRun(false);
  };
  $('startReadyBtn').onclick = () => {
    beginRun(false);
  };
  $('watchStoryBtn').onclick = () => {
    audio.unlock();
    storyWatched = true;
    story.play(() => {
      syncView();
    });
  };
  $('resumeBtn').onclick = () => {
    engine.resume();
    audio.startMusic();
    syncView();
    emitState(true);
  };
  $('backLobbyBtn').onclick = () => {
    audio.stopMusic();
    engine.returnToLobby();
    syncView();
    emitState(true);
  };
  $('playAgainBtn').onclick = () => {
    engine.startRun();
    audio.startMusic();
    syncView();
    emitState(true);
  };
  $('switchPlayerBtn').onclick = () => {
    audio.stopMusic();
    ready = false;
    // Rotate default icon for the next family member
    const icons = ['🛹', '🦖', '⭐', '🚀'];
    const nextIdx = (icons.indexOf(engine.state.playerIcon) + 1) % icons.length;
    engine.setPlayerIcon(icons[nextIdx]);
    engine.returnToLobby();
    syncView();
    emitState(true);
  };
  $('endSessionBtn').onclick = () => {
    audio.stopMusic();
    socket.emit('room:end');
    connected = false;
    ready = false;
    disconnectedGrace = false;
    engine.resetSessionRecords();
    engine.returnToLobby();
    syncView();
    createRoom();
  };
  $('liteBtn').onclick = () => {
    const order: Array<'auto' | 'lite' | 'full'> = ['auto', 'lite', 'full'];
    const next = order[(order.indexOf(qualityMode) + 1) % order.length];
    applyQuality(next);
  };

  // Keyboard controls (direct play on laptop without phone)
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (story.isPlaying) {
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
        e.preventDefault();
        story.advance();
      } else if (e.key === 'Escape') {
        story.finish();
      }
      return;
    }
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      engine.shiftLane(-1);
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      engine.shiftLane(1);
    } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') {
      if (engine.state.phase === 'playing') {
        e.preventDefault();
        engine.jump();
      }
    } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
      if (engine.state.phase === 'playing') {
        e.preventDefault();
        engine.slide();
      }
    } else if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
      if (engine.state.phase === 'playing') engine.pause();
      else if (engine.state.phase === 'paused') engine.resume();
      syncView();
      emitState(true);
    } else if (e.key === 'Enter') {
      if (engine.state.phase === 'lobby' || engine.state.phase === 'finished') {
        beginRun(false);
      }
    }
  });

  // Periodic latency check
  window.setInterval(() => {
    if (!socket.connected) return;
    const sent = performance.now();
    socket.emit('ping:check', sent, () => {
      latencyMs = Math.round(performance.now() - sent);
      syncView();
    });
  }, 2500);

  // Main animation loop
  let prev = performance.now();
  function frame(now: number) {
    const dt = Math.min(0.08, (now - prev) / 1000);
    prev = now;

    // Auto-downgrade to Lite if sustained FPS drops below 27 fps on low-spec TV
    if (
      fpsGuard.sample(
        now,
        qualityMode === 'auto' && !liteActive && engine.state.phase === 'playing',
      )
    ) {
      liteActive = true;
      scene.setLite(true);
      $('liteBtn').textContent = 'Kualitas: Auto (Ringan)';
    }

    const prevPhase = engine.state.phase;
    engine.tick(dt);

    // Cap WebGL rendering to ~30 fps in Lite mode to keep low-RAM TVs cool & smooth
    const shouldRender =
      !liteActive ||
      engine.state.phase !== prevPhase ||
      now - lastRenderAt >= 32;
    if (shouldRender) {
      const renderDt = lastRenderAt ? Math.min(0.08, (now - lastRenderAt) / 1000) : dt;
      lastRenderAt = now;
      scene.update(engine, renderDt);
    }

    if (
      engine.state.phase !== prevPhase ||
      engine.state.phase === 'playing' ||
      engine.state.phase === 'countdown'
    ) {
      if (engine.state.phase === 'paused' || engine.state.phase === 'finished') {
        audio.stopMusic();
      }
      syncView();
      emitState(engine.state.phase !== prevPhase);
    }
    requestAnimationFrame(frame);
  }

  syncView();
  socket.connect();
  requestAnimationFrame(frame);
}
