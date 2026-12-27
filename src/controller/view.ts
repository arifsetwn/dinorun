import { initialState, type GameState, type Lane } from '../shared';

export interface RemoteControllerState {
  joined: boolean;
  ready: boolean;
  mode: 'none' | 'motion' | 'touch';
  sensorOn: boolean;
  lastSampleAt: number;
  lane: Lane;
  tilt: number;
  game: GameState;
  statusText: string;
  sensorText: string;
}

export function createRemoteState(): RemoteControllerState {
  return {
    joined: false,
    ready: false,
    mode: 'none',
    sensorOn: false,
    lastSampleAt: 0,
    lane: 0,
    tilt: 0,
    game: initialState('kids'),
    statusText: 'Masukkan kode 6 digit dari layar TV.',
    sensorText: 'Pilih Setir Gerak atau Tombol Sentuh.',
  };
}

export function renderControllerShell(root: HTMLElement): void {
  root.innerHTML = `
    <div class="ctrl-shell">
      <div id="rotateHint" class="rotate-hint hidden">
        <div class="rotate-card">
          <div class="rotate-icon">📱↻</div>
          <h2>Putar HP Mendatar (Lanskap)</h2>
          <p>Pegang HP dengan dua tangan seperti setir mobil supaya mainnya makin seru!</p>
        </div>
      </div>

      <section id="joinCard" class="ctrl-modal">
        <p class="eyebrow">Dino Run · Kontroler Setir</p>
        <h1>Sambungkan ke TV</h1>
        <form id="joinForm" class="join-form">
          <input
            id="joinCodeInput"
            type="text"
            inputmode="numeric"
            pattern="[0-9]{6}"
            maxlength="6"
            placeholder="000000"
            autocomplete="off"
            required
          />
          <button id="joinBtn" class="primary-btn" type="submit">Sambungkan</button>
        </form>
        <p id="joinStatus" class="ctrl-note"></p>
      </section>

      <section id="setupCard" class="ctrl-modal hidden">
        <p class="eyebrow">Terhubung ke TV!</p>
        <h2>Pilih kontrol Raka</h2>
        <p class="ctrl-note">Pegang HP mendatar dengan dua tangan.</p>
        <div class="setup-buttons">
          <button id="useMotionBtn" class="primary-btn" type="button">Setir Gerak</button>
          <button id="useTouchBtn" class="accent-btn" type="button">Tombol Sentuh</button>
        </div>
        <button id="calibrateReadyBtn" class="ready-btn hidden" type="button">Kalibrasi & Siap!</button>
        <p id="sensorStatus" class="ctrl-note"></p>
      </section>

      <main id="gamepadStage" class="gamepad-stage hidden">
        <header class="ctrl-topbar">
          <button id="ctrlPauseBtn" class="wood-btn" type="button" aria-label="Jeda">Jeda</button>
          <div class="ctrl-status-pill">
            <span id="ctrlDot" class="conn-dot"></span>
            <span id="ctrlPhaseLabel">Siap</span>
          </div>
          <button id="ctrlSwitchModeBtn" class="wood-btn small" type="button">Ganti Kontrol</button>
        </header>

        <div class="gamepad-body">
          <div class="thumb-zone left-zone">
            <button id="btnLeft" class="pad-btn arrow left" type="button" aria-label="Kiri">◀</button>
            <button id="btnRight" class="pad-btn arrow right" type="button" aria-label="Kanan">▶</button>
          </div>

          <div id="wheelZone" class="wheel-zone">
            <div class="lane-arc">
              <span id="arcLeft" class="arc-dot"></span>
              <span id="arcCenter" class="arc-dot active"></span>
              <span id="arcRight" class="arc-dot"></span>
            </div>
            <div id="steerWheel" class="steer-wheel">
              <div class="bimo-emblem" aria-hidden="true">DR</div>
            </div>
            <p id="ctrlMiniScore" class="ctrl-mini-score">0 m · Telur 0</p>
          </div>

          <div class="thumb-zone right-zone">
            <button id="btnJump" class="pad-btn action jump" type="button" aria-label="Lompat">↑ Lompat</button>
            <button id="btnSlide" class="pad-btn action slide" type="button" aria-label="Menunduk">↓ Menunduk</button>
          </div>
        </div>

        <footer class="ctrl-bottombar">
          <button id="difficulty" class="wood-btn hidden">Santai</button>
          <button id="ctrlPrimaryAction" class="primary-btn wide hidden" type="button">Mulai Lari!</button>
          <button id="ctrlSwitchPlayerBtn" class="wood-btn wide hidden" type="button">Ganti Pemain</button>
          <button id="ctrlRecenterBtn" class="recenter-btn hidden" type="button">Tahan: Luruskan Setir</button>
        </footer>
      </main>
    </div>
  `;
}

export function refreshControllerView(state: RemoteControllerState): void {
  const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

  $('joinStatus').textContent = state.statusText;
  $('sensorStatus').textContent = state.sensorText;

  const showJoin = !state.joined;
  const showSetup = state.joined && !state.ready;
  const showPad = state.joined && state.ready;

  $('joinCard').classList.toggle('hidden', !showJoin);
  $('setupCard').classList.toggle('hidden', !showSetup);
  $('gamepadStage').classList.toggle('hidden', !showPad);

  const hasValidSensor =
    state.mode === 'motion' &&
    state.lastSampleAt > 0 &&
    performance.now() - state.lastSampleAt < 2000;
  $('calibrateReadyBtn').classList.toggle('hidden', !hasValidSensor);

  // Only show full-screen rotate hint during initial setup (NEVER block active controller!)
  const isPortrait = window.innerHeight > window.innerWidth + 40;
  $('rotateHint').classList.toggle('hidden', !(state.joined && !state.ready && isPortrait));

  // Steering wheel visual
  const deg = Math.round(state.tilt * 35);
  $('steerWheel').style.transform = `rotate(${deg}deg)`;
  $('arcLeft').classList.toggle('active', state.lane === -1);
  $('arcCenter').classList.toggle('active', state.lane === 0);
  $('arcRight').classList.toggle('active', state.lane === 1);

  // Status & HUD
  $('ctrlDot').classList.toggle('ok', state.joined);
  const phase = state.game.phase;
  $('gamepadStage').dataset.control = state.mode;
  $('difficulty').classList.toggle('hidden', phase !== 'lobby');
  $('difficulty').textContent = state.game.mode === 'kids' ? 'Santai ⇄' : 'Tantangan ⇄';
  $('ctrlPauseBtn').classList.toggle('hidden', phase !== 'playing' && phase !== 'paused');
  $('ctrlPauseBtn').textContent = phase === 'paused' ? 'Lanjut' : 'Jeda';
  const phaseLabels: Record<string, string> = {
    lobby: state.mode === 'motion' ? 'Setir Siap' : 'Gamepad Siap',
    countdown: `Mulai ${state.game.countdown}…`,
    playing: state.mode === 'motion' ? 'Mode Setir' : 'Mode Sentuh',
    paused: 'Dijeda',
    finished: 'Selesai!',
  };
  $('ctrlPhaseLabel').textContent = phaseLabels[phase] ?? 'Siap';
  $('ctrlMiniScore').textContent = `${Math.floor(state.game.distance)} m · Telur ${
    state.game.eggs + state.game.goldenEggs
  }`;

  // Bottom bar contextual buttons
  const primary = $('ctrlPrimaryAction');
  const switchBtn = $('ctrlSwitchPlayerBtn');
  const recenter = $('ctrlRecenterBtn');

  if (phase === 'lobby') {
    primary.textContent = 'Mulai Lari!';
    primary.classList.remove('hidden');
    switchBtn.classList.add('hidden');
    recenter.classList.add('hidden');
  } else if (phase === 'paused') {
    primary.textContent = 'Lanjutkan';
    primary.classList.remove('hidden');
    switchBtn.classList.add('hidden');
    recenter.classList.toggle('hidden', state.mode !== 'motion');
  } else if (phase === 'finished') {
    primary.textContent = 'Main Lagi!';
    primary.classList.remove('hidden');
    switchBtn.classList.remove('hidden');
    recenter.classList.add('hidden');
  } else {
    primary.classList.add('hidden');
    switchBtn.classList.add('hidden');
    recenter.classList.toggle('hidden', state.mode !== 'motion');
  }
}
