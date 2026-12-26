import type { GameState } from '../shared';

export function renderHostShell(root: HTMLElement): void {
  root.innerHTML = `
    <div class="host-shell">
      <div id="sceneMount" class="scene-mount"></div>
      <div id="speedLines" class="speed-lines" aria-hidden="true"></div>
      <div id="roarCallout" class="roar-callout hidden">ROAR!</div>

      <header class="host-topbar">
        <div class="brand-pill">
          <span class="brand-title">DINO RUN</span>
          <span id="hostConnPill" class="conn-pill">Menunggu HP…</span>
        </div>
        <div id="hudStats" class="hud-stats hidden">
          <div class="stat-chip"><span>Jarak</span><strong id="hudDistance">0 / 500 m</strong></div>
          <div class="finish-progress" aria-label="Progres menuju garis finish">
            <span class="fp-icon">🛹</span>
            <div class="fp-track"><div id="hudProgressFill" class="fp-fill"></div></div>
            <span class="fp-flag">🏁</span>
          </div>
          <div class="stat-chip"><span>Telur</span><strong id="hudEggs">0</strong></div>
          <div class="stat-chip"><span>Skor</span><strong id="hudScore">0</strong></div>
          <div id="hudHearts" class="hearts-bar"></div>
          <div id="hudPowerups" class="powerups-bar"></div>
        </div>
        <div class="top-actions">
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
        <p class="eyebrow">Lari dari T-Rex! · Kontrol Setir HP</p>
        <h1>Siap Meluncur Bersama Raka?</h1>
        <p class="lead">Pindai QR di HP (pegang mendatar seperti setir), atau langsung main memakai Remote TV / Keyboard.</p>

        <div class="pairing-box">
          <img id="qrImg" class="qr-img" alt="Kode QR sambungkan HP" />
          <div class="pairing-meta">
            <span class="label">Kode Room</span>
            <strong id="roomCode" class="room-code">------</strong>
            <a id="controllerUrl" class="room-url" target="_blank" rel="noreferrer">Menyiapkan tautan…</a>
            <p id="pairingStatus" class="pairing-status">Menunggu HP terhubung…</p>
          </div>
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

        <div class="lobby-actions">
          <button id="startReadyBtn" class="accent-btn hidden" type="button">▶ Mulai Lari (HP Siap!)</button>
          <button id="startKeyboardBtn" class="primary-btn" type="button">▶ Mulai Main di TV</button>
        </div>
        <div class="lobby-secondary">
          <button id="startTutorialBtn" class="ghost-btn" type="button">🎓 Latihan 3 Gerakan</button>
          <button id="watchStoryBtn" class="ghost-btn" type="button">🎬 Cerita Raka</button>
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
          <button id="switchPlayerBtn" class="accent-btn" type="button">Ganti Pemain</button>
        </div>
      </section>
    </div>
  `;
}

export function updateHostView(state: GameState, opts: {
  connected: boolean;
  ready: boolean;
  disconnectedGrace: boolean;
  latencyMs?: number;
  reducedMotion?: boolean;
}): void {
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
  $('endSessionBtn').classList.toggle('hidden', !opts.connected && isLobby);
  $('tvRemoteBar').classList.toggle('hidden', isRunning && state.phase === 'playing');
  // Keep topbar uncluttered during active gameplay (settings accessible in Lobby & Pause)
  const showSettings = isLobby || state.phase === 'paused' || isFinished;
  $('motionBtn').classList.toggle('hidden', !showSettings);
  $('liteBtn').classList.toggle('hidden', !showSettings);

  // Tutorial banner
  const tutBanner = $('tutorialBanner');
  tutBanner.classList.toggle('hidden', !isTutorial);
  if (isTutorial) {
    const map: Record<string, [string, string]> = {
      steer: ['Latihan 1/3', 'Putar setir HP ke Kiri / Kanan (atau tombol ← / →)!'],
      jump: ['Latihan 2/3', 'Sentak HP ke Atas untuk OLLIE / Lompat (atau ↑ / Spasi)!'],
      slide: ['Latihan 3/3', 'Condongkan HP ke Depan untuk Meluncur (atau ↓)!'],
      done: ['Selesai! 🎉', 'HEBAT! Semua gerakan dikuasai — bersiap lari!'],
    };
    const [badge, prompt] = map[state.tutorialStep!] ?? ['Latihan', ''];
    $('tutorialBadge').textContent = badge;
    $('tutorialPrompt').textContent = prompt;
  }

  // Player icon picker highlight
  document.querySelectorAll<HTMLButtonElement>('.icon-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.icon === state.playerIcon);
  });

  // Connection pill
  const pill = $('hostConnPill');
  if (opts.connected) {
    const ping = opts.latencyMs != null ? ` · ${opts.latencyMs} ms` : '';
    pill.textContent = opts.ready ? `HP Siap${ping}` : `HP Terhubung${ping}`;
    pill.classList.add('ok');
  } else if (opts.disconnectedGrace) {
    pill.textContent = 'HP Terputus (tunggu 60 dtk)';
    pill.classList.remove('ok');
  } else {
    pill.textContent = 'Menunggu HP…';
    pill.classList.remove('ok');
  }

  $('pairingStatus').textContent = opts.connected
    ? opts.ready
      ? 'Setir HP siap! Tekan Mulai Lari di HP atau TV.'
      : 'HP terhubung — pilih Gerakan/Sentuhan & Kalibrasi di HP.'
    : 'Pindai QR atau masukkan kode 6 digit di HP.';
  $('startReadyBtn').classList.toggle('hidden', !(opts.connected && opts.ready && isLobby));

  // HUD numbers & finish progress bar
  $('hudDistance').textContent = `${Math.floor(state.distance)} / ${state.targetDistance} m`;
  const pct = Math.min(100, Math.max(0, (state.distance / state.targetDistance) * 100));
  $('hudProgressFill').style.width = `${pct.toFixed(1)}%`;
  $('hudEggs').textContent = `${state.eggs + state.goldenEggs}`;
  $('hudScore').textContent = `${state.score}`;

  // Hearts
  const heartsEl = $('hudHearts');
  if (state.mode === 'kids') {
    heartsEl.innerHTML = Array.from({ length: state.maxHearts }, (_, i) =>
      `<span class="heart ${i < state.hearts ? 'full' : 'empty'}">❤</span>`,
    ).join('');
  } else {
    heartsEl.innerHTML =
      state.trexThreat > 0.6
        ? '<span class="trex-warn">🦖 T-Rex Dekat!</span>'
        : '<span class="trex-ok">🦖 Aman</span>';
  }

  // Power-ups
  const pu: string[] = [];
  if (state.shieldActive) pu.push('<span class="pu-chip shield">🛡 Perisai</span>');
  if (state.magnetRemaining > 0) {
    pu.push(`<span class="pu-chip magnet">🧲 ${Math.ceil(state.magnetRemaining)}d</span>`);
  }
  $('hudPowerups').innerHTML = pu.join('');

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
    $('overlayBig').textContent = String(state.countdown || 1);
    $('overlayText').textContent = 'Pegang HP seperti setir — siap berlari!';
    $('overlayActions').classList.add('hidden');
  } else if (state.phase === 'paused') {
    overlay.classList.remove('hidden');
    $('overlayBig').textContent = opts.disconnectedGrace ? 'HP Terputus' : 'Jeda';
    $('overlayText').textContent = opts.disconnectedGrace
      ? 'Sambungkan kembali HP dalam 60 detik untuk melanjutkan.'
      : 'Permainan dijeda. Tekan Lanjutkan untuk berlari lagi.';
    $('overlayActions').classList.remove('hidden');
  } else {
    overlay.classList.add('hidden');
  }

  // Results screen
  if (isFinished) {
    $('resultsEyebrow').textContent = state.victory
      ? '🎉 BERHASIL FINISH!'
      : 'Lari Selesai!';
    $('badgeTitle').textContent = state.badge?.title ?? 'Petualang Cilik';
    $('badgeSubtitle').textContent = state.badge?.subtitle ?? '';
    $('stumbleTip').textContent = state.stumbleReason ?? '';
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
