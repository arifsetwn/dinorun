import {
  clamp,
  initialState,
  type GameEventType,
  type GameMode,
  type GameState,
  type Lane,
  type ObstacleKind,
  type PickupKind,
  type RunBadge,
} from '../shared';

export const LANE_WIDTH = 2.6;
const GRAVITY = -34;
const JUMP_VELOCITY = 13.8;
const SLIDE_DURATION = 0.7;
const KIDS_INVULN_DURATION = 1.8;
const CLASSIC_STUMBLE_WINDOW = 5.0;
const MAGNET_DURATION = 8.0;
const SPAWN_Z = -88;
const DESPAWN_Z = 14;

// Compact in place without changing the order of collision checks.
function retainVisible<T extends { z: number; collected?: boolean }>(items: T[]): void {
  let count = 0;
  for (const item of items) {
    if (!item.collected && item.z < DESPAWN_Z) items[count++] = item;
  }
  items.length = count;
}

export interface ObstacleEntity {
  id: number;
  kind: ObstacleKind;
  lane: Lane;
  z: number;
  hit: boolean;
  cleared: boolean;
}

export interface PickupEntity {
  id: number;
  kind: PickupKind;
  lane: Lane;
  x: number;
  y: number;
  z: number;
  collected: boolean;
}

export class RunnerEngine {
  state: GameState;
  playerX = 0;
  playerY = 0;
  playerVy = 0;
  steerTilt = 0;
  slideTimer = 0;
  invulnTimer = 0;
  stumbleTimer = 0;
  roarTimer = 0;
  obstacles: ObstacleEntity[] = [];
  pickups: PickupEntity[] = [];

  private nextId = 1;
  private spawnCooldown = 1.2;
  private countdownTimer = 0;
  private resumeToPlaying = false;
  private jumpsCleared = 0;
  private slidesCleared = 0;
  private trexEscapes = 0;
  private powerupCounter = 0;
  private tutorialDoneTimer = 0;
  private rng: () => number;
  onEvent?: (event: GameEventType) => void;

  constructor(mode: GameMode = 'kids', rng: () => number = Math.random) {
    this.state = initialState(mode);
    this.rng = rng;
  }

  setPlayerIcon(icon: string): void {
    this.state.playerIcon = icon;
  }

  startTutorial(): void {
    const { mode, bestScore, bestDistance, leaderboard, playerIcon, round } = this.state;
    this.state = {
      ...initialState(mode),
      phase: 'playing',
      tutorialStep: 'steer',
      round,
      bestScore,
      bestDistance,
      leaderboard,
      playerIcon,
      speed: 11,
      trexThreat: 0.2,
    };
    this.playerX = 0;
    this.playerY = 0;
    this.playerVy = 0;
    this.steerTilt = 0;
    this.slideTimer = 0;
    this.invulnTimer = 0;
    this.stumbleTimer = 0;
    this.roarTimer = 0;
    this.tutorialDoneTimer = 0;
    this.obstacles = [];
    this.pickups = [];
  }

  skipTutorial(): void {
    if (!this.state.tutorialStep) return;
    this.state.tutorialStep = null;
    this.startRun();
  }

  setMode(mode: GameMode): void {
    if (this.state.phase !== 'lobby' && this.state.phase !== 'finished') return;
    this.state.mode = mode;
    this.state.maxHearts = mode === 'kids' ? 3 : 1;
    this.state.hearts = this.state.maxHearts;
    this.state.speed = mode === 'kids' ? 14 : 17;
  }

  startRun(): void {
    const { mode, bestScore, bestDistance, leaderboard, playerIcon, round } = this.state;
    this.state = {
      ...initialState(mode),
      phase: 'countdown',
      round: round + 1,
      bestScore,
      bestDistance,
      leaderboard,
      playerIcon,
      countdown: 3,
      trexThreat: 0.72,
    };
    this.playerX = 0;
    this.playerY = 0;
    this.playerVy = 0;
    this.steerTilt = 0;
    this.slideTimer = 0;
    this.invulnTimer = 0;
    this.stumbleTimer = 0;
    this.roarTimer = 1.1;
    this.obstacles = [];
    this.pickups = [];
    this.spawnCooldown = 1.1;
    this.countdownTimer = 2.4;
    this.resumeToPlaying = true;
    this.jumpsCleared = 0;
    this.slidesCleared = 0;
    this.trexEscapes = 0;
    this.powerupCounter = 0;
    this.emit('roar');
  }

  pause(): void {
    if (this.state.phase === 'playing' || this.state.phase === 'countdown') {
      this.state.phase = 'paused';
    }
  }

  resume(): void {
    if (this.state.phase !== 'paused') return;
    this.state.phase = 'countdown';
    this.countdownTimer = 2.4;
    this.state.countdown = 3;
    this.resumeToPlaying = true;
  }

  returnToLobby(): void {
    const { mode, bestScore, bestDistance, leaderboard, playerIcon, round } = this.state;
    this.state = {
      ...initialState(mode),
      bestScore,
      bestDistance,
      leaderboard,
      playerIcon,
      round,
    };
    this.obstacles = [];
    this.pickups = [];
    this.playerX = 0;
    this.playerY = 0;
    this.playerVy = 0;
    this.slideTimer = 0;
  }

  resetSessionRecords(): void {
    this.state.bestScore = 0;
    this.state.bestDistance = 0;
    this.state.leaderboard = [];
  }

  setLane(lane: Lane, tilt?: number): void {
    if (this.state.phase !== 'playing' && this.state.phase !== 'countdown') return;
    const changed = lane !== this.state.lane;
    this.state.lane = lane;
    if (typeof tilt === 'number' && Number.isFinite(tilt)) {
      this.steerTilt = clamp(tilt, -1, 1);
    } else {
      this.steerTilt = lane * 0.7;
    }
    if (changed && this.state.tutorialStep === 'steer') {
      this.state.tutorialStep = 'jump';
      this.emit('egg');
    }
  }

  shiftLane(delta: -1 | 1): void {
    const next = clamp(this.state.lane + delta, -1, 1) as Lane;
    this.setLane(next, next * 0.75);
  }

  jump(): boolean {
    if (this.state.phase !== 'playing') return false;
    if (this.playerY > 0.08) return false;
    this.slideTimer = 0;
    this.playerVy = JUMP_VELOCITY;
    this.playerY = 0.05;
    this.emit('jump');
    if (this.state.tutorialStep === 'jump') {
      this.state.tutorialStep = 'slide';
      this.emit('egg');
    }
    return true;
  }

  slide(): boolean {
    if (this.state.phase !== 'playing') return false;
    // Fast-drop if airborne
    if (this.playerY > 0.08) {
      this.playerVy = Math.min(this.playerVy, -18);
    }
    this.slideTimer = SLIDE_DURATION;
    this.emit('slide');
    if (this.state.tutorialStep === 'slide') {
      this.state.tutorialStep = 'done';
      this.tutorialDoneTimer = 1.6;
      this.emit('powerup');
    }
    return true;
  }

  tick(rawDt: number): void {
    const dt = Math.min(0.08, Math.max(0, rawDt));
    if (dt === 0) return;

    if (this.roarTimer > 0) this.roarTimer = Math.max(0, this.roarTimer - dt);

    if (this.state.phase === 'countdown') {
      this.countdownTimer -= dt;
      this.state.countdown = Math.max(1, Math.ceil((this.countdownTimer / 2.4) * 3));
      // Smoothly move player toward chosen lane even during countdown
      this.playerX += (this.state.lane * LANE_WIDTH - this.playerX) * Math.min(1, dt * 12);
      if (this.countdownTimer <= 0 && this.resumeToPlaying) {
        this.state.phase = 'playing';
        this.state.countdown = 0;
        this.resumeToPlaying = false;
      }
      return;
    }

    if (this.state.phase !== 'playing') return;

    // Interactive 3-step Tutorial mode (gentle safe warm-up, no obstacles/damage)
    if (this.state.tutorialStep) {
      this.state.speed = 11;
      const targetX = this.state.lane * LANE_WIDTH;
      this.playerX += (targetX - this.playerX) * Math.min(1, dt * 15);
      this.steerTilt *= Math.max(0, 1 - dt * 2.5);
      if (this.playerY > 0 || this.playerVy > 0) {
        this.playerVy += GRAVITY * dt;
        this.playerY += this.playerVy * dt;
        if (this.playerY <= 0) {
          this.playerY = 0;
          this.playerVy = 0;
        }
      }
      if (this.slideTimer > 0) this.slideTimer = Math.max(0, this.slideTimer - dt);
      if (this.state.tutorialStep === 'done') {
        this.tutorialDoneTimer -= dt;
        if (this.tutorialDoneTimer <= 0) {
          this.state.tutorialStep = null;
          this.startRun();
        }
      }
      return;
    }

    // Speed progression tuned for 7-year-old Kids mode vs Classic mode
    const isKids = this.state.mode === 'kids';
    const minSpeed = isKids ? 14 : 17;
    const maxSpeed = isKids ? 25 : 35;
    const accel = isKids ? 0.16 : 0.34;
    this.state.speed = clamp(this.state.speed + accel * dt, minSpeed, maxSpeed);

    // Distance & score
    const dz = this.state.speed * dt;
    this.state.distance += dz * 0.65;

    // Check Finish Line victory!
    if (this.state.distance >= this.state.targetDistance) {
      this.state.distance = this.state.targetDistance;
      this.state.score = Math.floor(
        this.state.distance + this.state.eggs * 10 + this.state.goldenEggs * 50 + 200,
      );
      this.finishRun(
        true,
        'Hebat! Raka berhasil mencapai Gerbang Finish dan lolos dari kejaran T-Rex!',
      );
      return;
    }

    // Horizontal lane interpolation
    const targetX = this.state.lane * LANE_WIDTH;
    this.playerX += (targetX - this.playerX) * Math.min(1, dt * 15);
    // Gently relax visual tilt toward lane center if keyboard-driven
    this.steerTilt *= Math.max(0, 1 - dt * 2.5);

    // Vertical jump physics
    if (this.playerY > 0 || this.playerVy > 0) {
      this.playerVy += GRAVITY * dt;
      this.playerY += this.playerVy * dt;
      if (this.playerY <= 0) {
        this.playerY = 0;
        this.playerVy = 0;
      }
    }

    if (this.slideTimer > 0) {
      this.slideTimer = Math.max(0, this.slideTimer - dt);
    }
    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    }
    if (this.state.magnetRemaining > 0) {
      this.state.magnetRemaining = Math.max(0, this.state.magnetRemaining - dt);
    }

    // T-Rex threat recovery
    if (this.stumbleTimer > 0) {
      this.stumbleTimer -= dt;
      if (this.stumbleTimer <= 0) {
        this.stumbleTimer = 0;
        this.trexEscapes += 1;
      }
    }
    const targetThreat =
      this.stumbleTimer > 0 ? 0.85 : this.invulnTimer > 0 ? 0.65 : 0.18;
    this.state.trexThreat += (targetThreat - this.state.trexThreat) * Math.min(1, dt * 2.2);

    // Spawning obstacles & egg arcs (stop spawning right before the finish gate)
    this.spawnCooldown -= dt;
    if (
      this.spawnCooldown <= 0 &&
      this.state.distance < this.state.targetDistance - 65
    ) {
      this.spawnWave();
      const baseGap = isKids ? 1.55 : 1.05;
      const speedFactor = (this.state.speed - minSpeed) / (maxSpeed - minSpeed);
      this.spawnCooldown = Math.max(isKids ? 1.38 : 0.92, baseGap - speedFactor * 0.25);
    }

    // Advance obstacles and check collisions
    for (const obs of this.obstacles) {
      obs.z += dz;
      const dx = Math.abs(this.playerX - obs.lane * LANE_WIDTH);
      if (!obs.hit && obs.z > -1.05 && obs.z < 1.05 && dx < 1.05) {
        if (this.isObstacleCleared(obs.kind)) {
          if (!obs.cleared) {
            obs.cleared = true;
            if (obs.kind === 'log') this.jumpsCleared += 1;
            if (obs.kind === 'ptero') this.slidesCleared += 1;
          }
        } else {
          obs.hit = true;
          this.handleHit(obs.kind);
          if ((this.state.phase as string) === 'finished') return;
        }
      }
    }
    retainVisible(this.obstacles);

    // Advance pickups (with magnet pull)
    const magnetOn = this.state.magnetRemaining > 0;
    for (const p of this.pickups) {
      if (p.collected) continue;
      p.z += dz;
      if (
        magnetOn &&
        (p.kind === 'egg' || p.kind === 'golden_egg') &&
        p.z > -18 &&
        p.z < 3
      ) {
        p.x += (this.playerX - p.x) * Math.min(1, dt * 10);
        p.y += (this.playerY + 0.8 - p.y) * Math.min(1, dt * 10);
      }
      const dx = Math.abs(this.playerX - p.x);
      const dy = Math.abs(this.playerY + 0.8 - p.y);
      if (p.z > -1.3 && p.z < 1.3 && dx < 1.25 && dy < 1.35) {
        p.collected = true;
        this.collectPickup(p.kind);
      }
    }
    retainVisible(this.pickups);

    // Recompute score
    const multiplier =
      this.state.mode === 'classic' &&
      this.state.distance >= 500 &&
      this.stumbleTimer === 0
        ? 2
        : 1;
    this.state.score = Math.floor(
      (this.state.distance + this.state.eggs * 10 + this.state.goldenEggs * 50) *
        multiplier,
    );
  }

  private isObstacleCleared(kind: ObstacleKind): boolean {
    if (kind === 'log') return this.playerY > 0.72;
    if (kind === 'ptero') return this.slideTimer > 0;
    return false;
  }

  private handleHit(kind: ObstacleKind): void {
    if (this.invulnTimer > 0) return;

    if (this.state.shieldActive) {
      this.state.shieldActive = false;
      this.invulnTimer = 1.0;
      this.emit('shield_break');
      return;
    }

    const reasonMap: Record<ObstacleKind, string> = {
      log: 'Tersandung batang kayu! Sentak HP ke atas untuk melompat.',
      ptero: 'Terserempet Pterodactyl! Condongkan HP ke depan untuk menunduk.',
      boulder: 'Menabrak batu besar! Putar setir HP untuk pindah jalur.',
    };

    if (this.state.mode === 'kids') {
      this.state.hearts = Math.max(0, this.state.hearts - 1);
      if (this.state.hearts > 0) {
        this.invulnTimer = KIDS_INVULN_DURATION;
        this.stumbleTimer = 3.0;
        this.roarTimer = 1.0;
        this.emit('stumble');
        return;
      }
      this.finishRun(false, reasonMap[kind]);
      return;
    }

    // Classic mode: boulder = instant catch; log/ptero = stumble first, catch if T-Rex already close
    if (kind === 'boulder' || this.stumbleTimer > 0) {
      this.state.hearts = 0;
      this.finishRun(false, reasonMap[kind]);
      return;
    }
    this.stumbleTimer = CLASSIC_STUMBLE_WINDOW;
    this.roarTimer = 1.0;
    this.emit('stumble');
  }

  private finishRun(victory: boolean, reason: string): void {
    this.state.phase = 'finished';
    this.state.victory = victory;
    this.state.trexThreat = victory ? 0.1 : 1;
    this.state.stumbleReason = reason;
    if (this.state.score > this.state.bestScore) {
      this.state.bestScore = this.state.score;
    }
    const roundedDist = Math.floor(this.state.distance);
    if (roundedDist > this.state.bestDistance) {
      this.state.bestDistance = roundedDist;
    }
    // Update Top-3 Family Session Leaderboard
    this.state.leaderboard = [
      ...this.state.leaderboard,
      {
        icon: this.state.playerIcon,
        score: this.state.score,
        distance: roundedDist,
        victory,
      },
    ]
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
    this.state.badge = victory
      ? {
          id: 'champion-escape',
          title: 'Juara Hutan Purba! 🏆',
          subtitle: 'Lolos sampai Garis Finish 500 m (+200 bonus)!',
        }
      : this.computeBadge();
    this.emit(victory ? 'powerup' : 'caught');
  }

  private computeBadge(): RunBadge {
    if (this.trexEscapes >= 2) {
      return {
        id: 'trex-friend',
        title: 'Sahabat T-Rex',
        subtitle: 'Lolos berkali-kali saat Pak T-Rex sudah menempel!',
      };
    }
    if (this.state.eggs + this.state.goldenEggs >= 40) {
      return {
        id: 'egg-hunter',
        title: 'Pemburu Telur',
        subtitle: 'Ransel telur emas Raka penuh berkilau!',
      };
    }
    if (this.jumpsCleared >= 10) {
      return {
        id: 'super-jumper',
        title: 'Jagoan Ollie',
        subtitle: 'Lompatan skateboard tinggi melewati batang kayu!',
      };
    }
    if (this.slidesCleared >= 5) {
      return {
        id: 'wind-slider',
        title: 'Lincah Seperti Angin',
        subtitle: 'Berhasil menunduk di bawah sayap Pterodactyl!',
      };
    }
    return {
      id: 'little-explorer',
      title: 'Petualang Cilik',
      subtitle: 'Lari seru menyusuri Hutan Purba!',
    };
  }

  private collectPickup(kind: PickupKind): void {
    if (kind === 'egg') {
      this.state.eggs += 1;
      this.emit('egg');
    } else if (kind === 'golden_egg') {
      this.state.goldenEggs += 1;
      this.emit('golden_egg');
    } else if (kind === 'shield') {
      this.state.shieldActive = true;
      this.emit('powerup');
    } else if (kind === 'magnet') {
      this.state.magnetRemaining = MAGNET_DURATION;
      this.emit('powerup');
    }
  }

  private spawnWave(): void {
    const lanes: Lane[] = [-1, 0, 1];
    const mainLane = lanes[Math.floor(this.rng() * 3)];
    const roll = this.rng();

    // Choose obstacle kind
    const kind: ObstacleKind =
      roll < 0.36 ? 'log' : roll < 0.68 ? 'ptero' : 'boulder';

    this.obstacles.push({
      id: this.nextId++,
      kind,
      lane: mainLane,
      z: SPAWN_Z,
      hit: false,
      cleared: false,
    });

    // Occasionally add a second obstacle in another lane (never blocking all 3 lanes)
    if (this.rng() < (this.state.mode === 'kids' ? 0.32 : 0.55)) {
      const otherLanes = lanes.filter((l) => l !== mainLane);
      const secondLane = otherLanes[Math.floor(this.rng() * otherLanes.length)];
      const secondKind: ObstacleKind = this.rng() < 0.5 ? 'boulder' : 'log';
      this.obstacles.push({
        id: this.nextId++,
        kind: secondKind,
        lane: secondLane,
        z: SPAWN_Z,
        hit: false,
        cleared: false,
      });
    }

    // Guiding egg trails
    if (kind === 'log') {
      // Golden egg arc over the log
      for (let i = -1; i <= 1; i++) {
        this.pickups.push({
          id: this.nextId++,
          kind: i === 0 ? 'golden_egg' : 'egg',
          lane: mainLane,
          x: mainLane * LANE_WIDTH,
          y: i === 0 ? 2.6 : 2.05,
          z: SPAWN_Z + i * 2.2,
          collected: false,
        });
      }
    } else if (kind === 'ptero') {
      // Low eggs encouraging slide
      for (let i = -1; i <= 1; i++) {
        this.pickups.push({
          id: this.nextId++,
          kind: i === 0 ? 'golden_egg' : 'egg',
          lane: mainLane,
          x: mainLane * LANE_WIDTH,
          y: 0.55,
          z: SPAWN_Z + i * 2.4,
          collected: false,
        });
      }
    } else {
      // Safe-lane egg line away from boulder
      const safeLanes = lanes.filter((l) => l !== mainLane);
      const safeLane = safeLanes[Math.floor(this.rng() * safeLanes.length)];
      for (let i = -1; i <= 1; i++) {
        this.pickups.push({
          id: this.nextId++,
          kind: 'egg',
          lane: safeLane,
          x: safeLane * LANE_WIDTH,
          y: 0.85,
          z: SPAWN_Z + i * 2.5,
          collected: false,
        });
      }
    }

    // Spawn shield or magnet every ~6 waves
    this.powerupCounter += 1;
    if (this.powerupCounter >= 6) {
      this.powerupCounter = 0;
      const pLane = lanes[Math.floor(this.rng() * 3)];
      const pKind: PickupKind = this.rng() < 0.5 ? 'shield' : 'magnet';
      this.pickups.push({
        id: this.nextId++,
        kind: pKind,
        lane: pLane,
        x: pLane * LANE_WIDTH,
        y: 1.15,
        z: SPAWN_Z - 7,
        collected: false,
      });
    }
  }

  private emit(event: GameEventType): void {
    this.onEvent?.(event);
  }
}
