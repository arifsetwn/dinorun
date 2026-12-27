import QRCode from 'qrcode';
import type { Socket } from 'socket.io-client';
import { DinoAudio } from '../audio/audio';
import { type ControllerAction, type GameMode, type SteerPayload } from '../shared';
import { RunnerEngine } from './engine';
import { FrameRateGuard, resolveInitialLite, type QualityPreference } from './quality';
import { DinoScene } from './scene';
import { IntroStoryPlayer } from './story';
import {
  findNextButton,
  focusElement,
  getVisibleButtons,
  isTvBackKey,
  isTvSelectKey,
  type NavDirection,
} from './tvFocus';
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
  let scene: DinoScene | undefined;
  let invalidated = false;
  let framePending = false;
  let prev = 0;
  function requestFrame() {
    if (framePending) return;
    framePending = true;
    requestAnimationFrame(frame);
  }
  function prepareScene() {
    if (scene) return;
    scene = new DinoScene($('sceneMount'), liteActive, () => {
      invalidated = true;
      requestFrame();
    });
    scene.setReducedMotion(reducedMotion);
  }
  const story = new IntroStoryPlayer();
  const audio = new DinoAudio(() => {
    applyAudioUI();
    if (connected) emitState(true);
  });

  function applyQuality(mode: QualityPreference) {
    qualityMode = mode;
    try {
      localStorage.setItem('dino-run-quality', mode);
    } catch {}
    liteActive = resolveInitialLite(mode);
    scene?.setLite(liteActive);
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
    scene?.setReducedMotion(reducedMotion);
    $('motionBtn').textContent = reducedMotion ? 'Gerak: Tenang' : 'Gerak: Penuh';
  }

  function applyAudioUI() {
    $('audioBtn').textContent = audio.isMuted ? 'Suara mati'
      : !audio.isBlocked ? 'Suara aktif'
      : connected ? 'Suara di HP' : 'Suara siap';
    syncMusic();
  }

  function syncMusic() {
    if (audio.isMuted || audio.isBlocked || document.hidden ||
        engine.state.phase === 'paused' || engine.state.phase === 'finished') {
      audio.stopMusic();
    } else {
      audio.startMusic();
    }
  }

  applyQuality(qualityMode);
  applyMotionUI();
  audio.unlock();
  applyAudioUI();
  document.addEventListener('visibilitychange', syncMusic);
  // A phone's Socket.IO event cannot grant playback permission on the TV.
  for (const type of ['pointerdown', 'pointerup', 'touchend', 'click']) {
    window.addEventListener(type, (event) => {
      if (audio.isBlocked && event.target !== $('audioBtn')) audio.unlock();
    }, { capture: true, passive: true });
  }

  function focusPrimaryForScreen() {
    if (story.isPlaying) {
      focusElement($('storyNextBtn'));
      return;
    }
    const phase = engine.state.phase;
    if (phase === 'lobby') {
      const startBtn = !$('guide').classList.contains('hidden')
        ? $('practice')
        : !$('prep').classList.contains('hidden')
          ? $('startReadyBtn')
          : $('startKeyboardBtn');
      focusElement(startBtn);
    } else if (phase === 'paused') {
      focusElement($('resumeBtn'));
    } else if (phase === 'finished') {
      focusElement($('playAgainBtn'));
    }
  }

  function lobbyScreen(screen: 'home' | 'prep' | 'guide') {
    if (screen === 'prep') prepareScene();
    $('lobbyPanel').dataset.screen = screen;
    $('prep').classList.toggle('hidden', screen !== 'prep');
    $('guide').classList.toggle('hidden', screen !== 'guide');
    focusPrimaryForScreen();
  }

  function beginRun(forceStory = false) {
    prepareScene();
    if (forceStory || !storyWatched) {
      storyWatched = true;
      story.play(() => {
        engine.startRun();
        syncView();
        emitState(true);
      });
      focusPrimaryForScreen();
      return;
    }
    engine.startRun();
    syncView();
    emitState(true);
  }

  let musicPhase = engine.state.phase;
  const syncView = () => {
    if (musicPhase !== engine.state.phase) {
      musicPhase = engine.state.phase;
      syncMusic();
    }
    if (engine.state.phase === 'playing' || engine.state.phase === 'countdown') {
      requestFrame();
    }
    updateHostView(engine.state, {
      connected,
      ready,
      disconnectedGrace,
      latencyMs,
      reducedMotion: reducedMotion || liteActive,
    });
  };

  const emitState = (force = false) => {
    if (!force && !connected) return;
    const now = performance.now();
    if (!force && now - lastStateSent < 80) return;
    lastStateSent = now;
    engine.state.audioOnPhone = audio.isBlocked;
    if (socket.connected) socket.emit('game:state', engine.state);
  };

  engine.onEvent = (ev) => {
    audio.playEvent(ev, engine.state.victory);
    if (!reducedMotion && (ev === 'egg' || ev === 'golden_egg' || ev === 'powerup')) {
      $('hudScore').animate?.(
        [{ transform: 'scale(1.32)', color: '#fff' }, { transform: 'scale(1)' }],
        { duration: 280 },
      );
    }
    if (connected && socket.connected) socket.emit('game:event', ev, engine.state.victory);
    if (ev === 'roar' || ev === 'stumble') {
      const roar = $('roarCallout');
      roar.textContent = ev === 'roar' ? 'ROAR!' : 'AWAS!';
      roar.classList.remove('hidden');
      window.setTimeout(() => roar.classList.add('hidden'), 900);
    }
    if (ev === 'caught' || engine.state.phase === 'finished') {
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
    link.textContent = (base + '/controller').replace(/^https?:\/\//, '');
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
      const justJoined = info.connected && !connected;
      connected = info.connected;
      applyAudioUI();
      ready = info.ready;
      if (justJoined && engine.state.phase === 'lobby') lobbyScreen('prep');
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
    applyAudioUI();
    ready = false;
    disconnectedGrace = false;
    engine.resetSessionRecords();
    engine.returnToLobby();
    syncView();
    lobbyScreen('home');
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
    else if (action === 'restart') {
      $('playAgainBtn').click();
      return;
    } else if (action === 'switch_player') {
      $('switchPlayerBtn').click();
      return;
    }
    syncView();
    emitState(true);
  });

  // UI buttons
  $('audioBtn').onclick = () => {
    if (!audio.isBlocked || connected) audio.toggleMute();
    if (!audio.isMuted) audio.unlock();
    applyAudioUI();
    emitState(true);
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
    storyWatched = true;
    prepareScene();
    engine.startTutorial();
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
  $('startKeyboardBtn').onclick = () => lobbyScreen('prep');
  $('helpBtn').onclick = () => lobbyScreen('guide');
  $('closeGuide').onclick = $('cancelPrep').onclick = () => lobbyScreen('home');
  $('practice').onclick = () => {
    lobbyScreen('home');
    $('startTutorialBtn').click();
  };
  $('menuBtn').onclick = () => {
    $('backLobbyBtn').click();
    lobbyScreen('home');
  };
  $('pauseBtn').onclick = () => {
    engine.pause();
    syncView();
    emitState(true);
    focusPrimaryForScreen();
  };
  $('fullscreenBtn').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      /* Some TV browsers restrict fullscreen. */
    }
  };
  document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((btn) => {
    btn.onclick = () => {
      engine.setMode(btn.dataset.mode === 'classic' ? 'classic' : 'kids');
      syncView();
      emitState(true);
    };
  });
  $('startReadyBtn').onclick = () => {
    beginRun(false);
  };
  $('watchStoryBtn').onclick = () => {
    storyWatched = true;
    story.play(() => {
      syncView();
    });
  };
  $('resumeBtn').onclick = () => {
    engine.resume();
    syncView();
    emitState(true);
  };
  $('backLobbyBtn').onclick = () => {
    engine.returnToLobby();
    syncView();
    focusPrimaryForScreen();
    emitState(true);
  };
  $('playAgainBtn').onclick = () => {
    prepareScene();
    engine.startRun();
    syncView();
    emitState(true);
  };
  $('switchPlayerBtn').onclick = () => {
    // Rotate default icon for the next family member
    const icons = ['🛹', '🦖', '⭐', '🚀'];
    const nextIdx = (icons.indexOf(engine.state.playerIcon) + 1) % icons.length;
    engine.setPlayerIcon(icons[nextIdx]);
    engine.returnToLobby();
    syncView();
    lobbyScreen('prep');
    emitState(true);
  };
  $('endSessionBtn').onclick = () => {
    socket.emit('room:end');
    connected = false;
    applyAudioUI();
    ready = false;
    disconnectedGrace = false;
    engine.resetSessionRecords();
    engine.returnToLobby();
    syncView();
    lobbyScreen('home');
    createRoom();
  };
  $('liteBtn').onclick = () => {
    const order: Array<'auto' | 'lite' | 'full'> = ['auto', 'lite', 'full'];
    const next = order[(order.indexOf(qualityMode) + 1) % order.length];
    applyQuality(next);
  };

  // TV Remote (D-Pad / OK / Back) + Keyboard controls
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (audio.isBlocked && !(isTvSelectKey(e) && document.activeElement === $('audioBtn'))) {
      audio.unlock();
    }

    const dirMap: Record<string, NavDirection> = {
      ArrowUp: 'up',
      ArrowDown: 'down',
      ArrowLeft: 'left',
      ArrowRight: 'right',
    };
    const navDir = dirMap[e.key];

    // 1. Story cutscene navigation (D-Pad between Skip/Next, OK advances, Back skips)
    if (story.isPlaying) {
      if (isTvBackKey(e)) {
        e.preventDefault();
        story.finish();
        return;
      }
      if (navDir) {
        e.preventDefault();
        const btns = getVisibleButtons($('storyOverlay'));
        const next = findNextButton(document.activeElement as HTMLElement | null, btns, navDir);
        focusElement(next);
        return;
      }
      if (isTvSelectKey(e)) {
        e.preventDefault();
        const active = document.activeElement as HTMLButtonElement | null;
        if (active && $('storyOverlay').contains(active) && active.tagName === 'BUTTON') {
          active.click();
        } else {
          story.advance();
        }
      }
      return;
    }

    // 2. Menu / Lobby / Paused / Results -> Spatial TV Remote D-Pad navigation
    const inMenu =
      engine.state.phase === 'lobby' ||
      engine.state.phase === 'paused' ||
      engine.state.phase === 'finished';

    if (inMenu) {
      if (isTvBackKey(e)) {
        e.preventDefault();
        if (engine.state.phase === 'paused') {
          engine.resume();
          syncView();
          emitState(true);
        } else if (engine.state.phase === 'lobby') {
          lobbyScreen('home');
        } else if (engine.state.phase === 'finished') {
          $('menuBtn').click();
        }
        return;
      }
      if (navDir) {
        e.preventDefault();
        const scope = engine.state.phase === 'paused' ? $('centerOverlay') : document;
        const btns = getVisibleButtons(scope);
        const next = findNextButton(document.activeElement as HTMLElement | null, btns, navDir);
        focusElement(next);
        return;
      }
      if (isTvSelectKey(e)) {
        const active = document.activeElement as HTMLButtonElement | null;
        if (active && active.tagName === 'BUTTON' && active.offsetParent !== null) {
          e.preventDefault();
          active.click();
        } else {
          e.preventDefault();
          focusPrimaryForScreen();
        }
      }
      return;
    }

    // 3. Active Gameplay (works with Keyboard AND TV Remote D-Pad!)
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      e.preventDefault();
      engine.shiftLane(-1);
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      e.preventDefault();
      engine.shiftLane(1);
    } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || isTvSelectKey(e)) {
      if (engine.state.phase === 'playing') {
        e.preventDefault();
        engine.jump();
      }
    } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
      if (engine.state.phase === 'playing') {
        e.preventDefault();
        engine.slide();
      }
    } else if (e.key === 'p' || e.key === 'P' || isTvBackKey(e)) {
      e.preventDefault();
      if (engine.state.phase === 'playing') {
        engine.pause();
        syncView();
        emitState(true);
        focusPrimaryForScreen();
      }
    }
  });

  // Periodic latency check
  window.setInterval(() => {
    if (!socket.connected) return;
    const sent = performance.now();
    socket.emit('ping:check', sent, () => {
      latencyMs = Math.round(performance.now() - sent);
      if (engine.state.phase === 'lobby' && connected) syncView();
    });
  }, 2500);

  // Main animation loop

  let lastHudAt = 0;
  function frame(now: number) {
    framePending = false;
    const dt = prev ? Math.min(0.08, (now - prev) / 1000) : 0;
    prev = now;

    const phase = engine.state.phase;
    if (phase !== 'playing' && phase !== 'countdown') {
      if (invalidated && scene && phase !== 'lobby') {
        scene.update(engine, 0);
        invalidated = false;
      }
      fpsGuard.reset();
      prev = 0;
      return;
    }

    // Auto-downgrade to Lite if sustained FPS drops below 27 fps on low-spec TV
    if (
      fpsGuard.sample(
        now,
        qualityMode === 'auto' && !liteActive && engine.state.phase === 'playing',
      )
    ) {
      liteActive = true;
      scene?.setLite(true);
      $('liteBtn').textContent = 'Kualitas: Auto (Ringan)';
    }

    const prevPhase = engine.state.phase;
    engine.tick(dt);

    // Cap WebGL rendering to ~30 fps in Lite mode to keep low-RAM TVs cool & smooth
    const shouldRender =
      !liteActive || engine.state.phase !== prevPhase || now - lastRenderAt >= 32;
    if (shouldRender && scene) {
      invalidated = false;
      const renderDt = lastRenderAt ? Math.min(0.08, (now - lastRenderAt) / 1000) : dt;
      lastRenderAt = now;
      scene.update(engine, renderDt);
    }

    const phaseChanged = engine.state.phase !== prevPhase;

    // Keep controls and physics at native cadence. Update the TV overlay separately.
    if (phaseChanged || now - lastHudAt >= (liteActive ? 80 : 32)) {
      lastHudAt = now;
      syncView();
    }
    if (phaseChanged) focusPrimaryForScreen();
    emitState(phaseChanged);
    requestFrame();
  }

  syncView();
  focusPrimaryForScreen();
  socket.connect();
}
