import type { GameState } from '../shared';

export function renderHostShell(root: HTMLElement): void {
  root.innerHTML = `
    <div class="host-shell">
      <div id="sceneMount" class="scene-mount"></div>
      <div id="speedLines" class="speed-lines" aria-hidden="true"></div>
      <div id="roarCallout" class="roar-callout hidden">ROAR!</div>

      <header class="host-topbar">
        <span id="hostConnPill" class="conn-pill"></span>
        <div id="hudStats" class="hud-stats hidden">
          <div class="gauge lives"><span id="runMode"></span><div id="hudHearts"></div></div>
          <div class="gauge progress"><strong id="hudDistance"></strong>
            <div class="track"><div id="hudProgressFill"></div></div>
          </div>
          <div class="gauge points"><i class="egg"></i><strong id="hudEggs"></strong>
            <span>Skor</span><strong id="hudScore"></strong>
          </div>
          <div class="gauge threat">T-Rex<div class="track"><div id="dangerFill"></div></div></div>
          <div id="hudPowerups"></div>
        </div>
        <div class="top-actions">
          <button id="pauseBtn" class="ghost-btn hidden">Jeda</button>
          <button id="fullscreenBtn" class="ghost-btn" aria-label="Layar penuh">⛶</button>
          <button id="audioBtn" class="ghost-btn" type="button">🔊 Suara</button>
          <button id="motionBtn" class="ghost-btn" type="button">Gerak: Penuh</button>
          <button id="liteBtn" class="ghost-btn" type="button">Kualitas: Auto</button>
          <button id="endSessionBtn" class="ghost-btn danger hidden" type="button">Akhiri Sesi</button>
        </div>
      </header>

      <div id="tutorialBanner" class="tutorial-banner hidden">
        <span id="tutorialBadge" class="tutorial-badge">Latihan 1/3</span>
        <strong id="tutorialPrompt" class="tutorial-prompt">Putar setir HP ke Kiri atau Kanan!</strong>
        <button id="skipTutorialBtn" class="ghost-btn" type="button">Lewati Latihan ⏭</button>
      </div>

      <div id="tvRemoteBar" class="tv-remote-bar" aria-hidden="true">
        <span><kbd>▲▼◀▶</kbd> Pilih</span>
        <span><kbd>OK</kbd> Tekan</span>
        <span><kbd>BACK</kbd> Jeda / Kembali</span>
      </div>

      <section id="lobbyPanel" class="lobby-card">
        <h1 class="logo">DINO <em>RUN</em><small>LARI DARI T-REX!</small></h1>
        <div class="pairing-box">
          <h2>Main dengan HP</h2>
          <img id="qrImg" alt="Pindai untuk menyambungkan HP" />
          <div id="pairingStatus">Pindai QR atau masukkan kode</div>
          <strong id="roomCode" class="room-code">------</strong>
          <a id="controllerUrl" target="_blank" rel="noreferrer">Menyiapkan tautan…</a>
        </div>
        <div class="lobby-actions">
          <button id="startKeyboardBtn" class="primary-btn">▶ Main di TV</button>
          <button id="helpBtn" class="ghost-btn">Cara Main</button>
          <button id="watchStoryBtn" class="ghost-btn">Cerita Raka</button>
        </div>
        <div id="prep" class="prep hidden">
          <h2>Pilih petualangan</h2>
          <div class="modes">
            <button data-mode="kids">Santai<small>3 nyawa</small></button>
            <button data-mode="classic">Tantangan<small>Lebih cepat</small></button>
          </div>
        <div class="player-picker" role="group" aria-label="Pilih ikon pemain">
          <span>Pemain:</span>
          <div class="icon-group">
            <button class="icon-btn active" data-icon="🛹" type="button" aria-label="Pemain Skateboard">🛹</button>
            <button class="icon-btn" data-icon="🦖" type="button" aria-label="Pemain Dino">🦖</button>
            <button class="icon-btn" data-icon="⭐" type="button" aria-label="Pemain Bintang">⭐</button>
            <button class="icon-btn" data-icon="🚀" type="button" aria-label="Pemain Roket">🚀</button>
          </div>
        </div>

          <div class="prep-actions">
            <button id="cancelPrep" class="ghost-btn">Kembali</button>
            <button id="startTutorialBtn" class="accent-btn">Latihan</button>
            <button id="startReadyBtn" class="primary-btn">▶ Mulai Lari</button>
          </div>
        </div>
        <div id="guide" class="prep hidden">
          <h2>Kejar garis finis 500 m!</h2>
          <p>Hindari batu · ← → atau putar HP seperti setir</p>
          <p>Lompati kayu · ↑ atau sentak HP ke atas</p>
          <p>Lewati Pteranodon · ↓ atau condongkan HP ke depan</p>
          <button id="closeGuide" class="ghost-btn">Kembali</button>
          <button id="practice" class="primary-btn">Coba Latihan</button>
        </div>
      </section>

      <div id="storyOverlay" class="story-overlay hidden">
        <div id="storyStage" class="story-stage">
          <img id="storyBg" class="story-bg" alt="Cerita pembuka Raka dan T-Rex" />
          <div class="story-vignette" aria-hidden="true"></div>
          <div id="storyZzz" class="story-zzz hidden">Zzz…</div>
          <div id="storySfx" class="story-sfx"></div>
          <div class="story-dialogue">
            <div class="story-dialogue-head">
              <span id="storySpeaker" class="story-speaker">Raka</span>
              <div id="storyProgress" class="story-progress"></div>
            </div>
            <p id="storyLine" class="story-line"></p>
            <div class="story-controls">
              <button id="storySkipBtn" class="ghost-btn" type="button">Lewati ⏭</button>
              <button id="storyNextBtn" class="primary-btn" type="button">Lanjut ▶</button>
            </div>
          </div>
        </div>
      </div>

      <div id="centerOverlay" class="center-overlay hidden">
        <div class="overlay-card">
          <div id="overlayBig" class="overlay-big">3</div>
          <p id="overlayText" class="overlay-text">Pegang HP seperti setir…</p>
          <div id="overlayActions" class="overlay-actions hidden">
            <button id="resumeBtn" class="primary-btn" type="button">Lanjutkan</button>
            <button id="backLobbyBtn" class="ghost-btn" type="button">Ke Lobi</button>
          </div>
        </div>
      </div>

      <section id="resultsPanel" class="results-card hidden">
        <span id="resultsEyebrow" class="eyebrow">Lari Selesai!</span>
        <h2 id="badgeTitle" class="badge-title">Petualang Cilik</h2>
        <p id="badgeSubtitle" class="badge-subtitle"></p>
        <p id="stumbleTip" class="stumble-tip"></p>

        <div class="results-grid">
          <div class="result-item"><span>Jarak</span><strong id="resDistance">0 m</strong></div>
          <div class="result-item"><span>Telur</span><strong id="resEggs">0</strong></div>
          <div class="result-item"><span>Skor</span><strong id="resScore">0</strong></div>
          <div class="result-item"><span>Rekor Sesi</span><strong id="resBest">0</strong></div>
        </div>

        <div id="leaderboardBox" class="leaderboard-box hidden">
          <span class="label">Rekor Sesi Keluarga</span>
          <ol id="leaderboardList" class="leaderboard-list"></ol>
        </div>

        <div class="results-actions">
          <button id="playAgainBtn" class="primary-btn" type="button">Main Lagi</button>
          <button id="menuBtn" class="ghost-btn">Menu Utama</button>
          <button id="switchPlayerBtn" class="accent-btn" type="button">Ganti Pemain</button>
        </div>
      </section>
    </div>
  `;
}

function setLabel(element: HTMLElement, value: string) {
  if (element.textContent !== value) element.textContent = value;
}

export function updateHostView(
  state: GameState,
  opts: {
    connected: boolean;
    ready: boolean;
    disconnectedGrace: boolean;
    latencyMs?: number;
    reducedMotion?: boolean;
  },
): void {
  const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

  const isLobby = state.phase === 'lobby';
  const isFinished = state.phase === 'finished';
  const isTutorial = Boolean(state.tutorialStep);
  const isRunning =
    (state.phase === 'playing' || state.phase === 'countdown' || state.phase === 'paused') &&
    !isTutorial;

  $('lobbyPanel').classList.toggle('hidden', !isLobby);
  $('hudStats').classList.toggle('hidden', !isRunning);
  $('resultsPanel').classList.toggle('hidden', !isFinished);

  const shell = $('sceneMount').parentElement!;
  if (shell.dataset.phase !== state.phase) shell.dataset.phase = state.phase;
  shell.classList.toggle('still', !!opts.reducedMotion);
  $('hostConnPill').classList.toggle(
    'hidden',
    !isLobby || (!opts.connected && !opts.disconnectedGrace),
  );
  $('tvRemoteBar').classList.toggle('hidden', !isLobby);
  $('pauseBtn').classList.toggle('hidden', state.phase !== 'playing');
  $('fullscreenBtn').classList.toggle('hidden', !document.fullscreenEnabled);
  const showSettings = isLobby || state.phase === 'paused' || isFinished;
  $('motionBtn').classList.toggle('hidden', !showSettings);
  $('liteBtn').classList.toggle('hidden', !showSettings);
  $('endSessionBtn').classList.toggle('hidden', !showSettings || !opts.connected);

  if (isLobby) {
    document
      .querySelectorAll<HTMLButtonElement>('[data-mode]')
      .forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.mode === state.mode)));
  }

  // Tutorial banner
  const tutBanner = $('tutorialBanner');
  tutBanner.classList.toggle('hidden', !isTutorial);
  if (isTutorial && tutBanner.dataset.step !== state.tutorialStep) {
    tutBanner.dataset.step = state.tutorialStep!;
    const map: Record<string, [string, string]> = {
      steer: ['Latihan 1/3', 'Putar setir HP ke Kiri / Kanan (atau tombol ← / →)!'],
      jump: ['Latihan 2/3', 'Sentak HP ke Atas untuk OLLIE / Lompat (atau ↑ / Spasi)!'],
      slide: ['Latihan 3/3', 'Condongkan HP ke Depan untuk Menunduk (atau ↓)!'],
      done: ['Selesai! 🎉', 'HEBAT! Semua gerakan dikuasai — bersiap lari!'],
    };
    const [badge, prompt] = map[state.tutorialStep!] ?? ['Latihan', ''];
    $('tutorialBadge').textContent = badge;
    $('tutorialPrompt').textContent = prompt;
  }

  if (isLobby) {
    document.querySelectorAll<HTMLButtonElement>('.icon-btn').forEach((btn) => {
      const selected = btn.dataset.icon === state.playerIcon;
      btn.classList.toggle('active', selected);
      btn.setAttribute('aria-pressed', String(selected));
    });
    const pill = $('hostConnPill');
    const ping = opts.latencyMs != null ? ' · ' + opts.latencyMs + ' ms' : '';
    pill.textContent = opts.connected
      ? (opts.ready ? 'HP siap' : 'Siapkan kontrol di HP') + ping
      : 'HP terputus · tunggu 60 detik';
    pill.classList.toggle('ok', opts.connected);
    $('pairingStatus').textContent = opts.connected
      ? 'HP sudah terhubung'
      : 'Pindai QR atau masukkan kode';
    $('startReadyBtn').textContent =
      opts.connected && !opts.ready ? '▶ Mulai di TV' : '▶ Mulai Lari';
  }

  if (isRunning && state.phase !== 'paused') {
    setLabel($('runMode'), state.mode === 'kids' ? 'Santai' : 'Tantangan');
    $('dangerFill').style.width = Math.round(state.trexThreat * 100) + '%';
    // HUD numbers & finish progress bar
    setLabel($('hudDistance'), `${Math.floor(state.distance)} / ${state.targetDistance} m`);
    const pct = Math.min(100, Math.max(0, (state.distance / state.targetDistance) * 100));
    $('hudProgressFill').style.width = `${pct.toFixed(1)}%`;
    setLabel($('hudEggs'), `${state.eggs + state.goldenEggs}`);
    setLabel($('hudScore'), `${state.score}`);

    // Hearts
    const heartsEl = $('hudHearts');
    const heartKey =
      state.mode === 'kids' ? String(state.hearts) : state.trexThreat > 0.6 ? 'near' : 'far';
    if (heartsEl.dataset.status !== heartKey) {
      heartsEl.dataset.status = heartKey;
      if (state.mode === 'kids') {
        heartsEl.innerHTML = Array.from(
          { length: state.maxHearts },
          (_, i) => `<span class="heart ${i < state.hearts ? 'full' : 'empty'}">❤</span>`,
        ).join('');
      } else {
        heartsEl.innerHTML =
          state.trexThreat > 0.6
            ? '<span class="trex-warn">Awas!</span>'
            : '<span class="trex-ok">Aman</span>';
      }
    }

    // Power-ups
    const pu: string[] = [];
    if (state.shieldActive) pu.push('<span class="pu-chip shield">Perisai</span>');
    if (state.magnetRemaining > 0) {
      pu.push(`<span class="pu-chip magnet">${Math.ceil(state.magnetRemaining)}d</span>`);
    }
    if ($('hudPowerups').innerHTML !== pu.join('')) $('hudPowerups').innerHTML = pu.join('');
  }
  // Speed lines intensity (disabled when Reduced Motion is active)
  const speedRatio = Math.max(0, (state.speed - 16) / 18);
  $('speedLines').style.opacity =
    state.phase === 'playing' && !isTutorial && !opts.reducedMotion
      ? String((0.15 + speedRatio * 0.55).toFixed(2))
      : '0';

  // Center overlay (Countdown or Pause)
  const overlay = $('centerOverlay');
  if (state.phase === 'countdown') {
    overlay.classList.remove('hidden');
    setLabel($('overlayBig'), String(state.countdown || 1));
    setLabel($('overlayText'), 'Siap meluncur?');
    $('overlayActions').classList.add('hidden');
  } else if (state.phase === 'paused') {
    overlay.classList.remove('hidden');
    setLabel($('overlayBig'), opts.disconnectedGrace ? 'HP Terputus' : 'Jeda');
    $('overlayText').textContent = opts.disconnectedGrace
      ? 'Sambungkan kembali HP dalam 60 detik untuk melanjutkan.'
      : 'Permainan dijeda. Tekan Lanjutkan untuk berlari lagi.';
    $('overlayActions').classList.remove('hidden');
  } else {
    overlay.classList.add('hidden');
  }

  // Results screen
  if (isFinished) {
    $('resultsPanel').classList.toggle('won', state.victory);
    $('resultsEyebrow').textContent = state.victory ? 'BERHASIL FINIS!' : 'Lari Selesai!';
    $('badgeTitle').textContent = state.badge?.title ?? 'Petualang Cilik';
    $('badgeSubtitle').textContent = state.badge?.subtitle ?? '';
    $('stumbleTip').textContent = state.victory ? '' : (state.stumbleReason ?? '');
    $('resDistance').textContent = `${Math.floor(state.distance)} / ${state.targetDistance} m`;
    $('resEggs').textContent = `${state.eggs + state.goldenEggs}`;
    $('resScore').textContent = `${state.score}`;
    $('resBest').textContent = `${state.bestScore}`;

    const lbBox = $('leaderboardBox');
    const lbList = $('leaderboardList');
    if (state.leaderboard.length > 0) {
      lbBox.classList.remove('hidden');
      lbList.innerHTML = state.leaderboard
        .map(
          (r, i) =>
            `<li><span>#${i + 1} ${r.icon}</span><strong>${r.score} pts</strong><em>${r.distance} m ${r.victory ? '🏆' : ''}</em></li>`,
        )
        .join('');
    } else {
      lbBox.classList.add('hidden');
    }
  }
}
