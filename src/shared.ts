export type Lane = -1 | 0 | 1;
export type GameMode = 'kids' | 'classic';
export type GamePhase = 'lobby' | 'countdown' | 'playing' | 'paused' | 'finished';
export type ControlMode = 'keyboard' | 'motion' | 'touch';
export type ObstacleKind = 'log' | 'ptero' | 'boulder';
export type PickupKind = 'egg' | 'golden_egg' | 'shield' | 'magnet';

export type ControllerAction =
  | 'jump'
  | 'slide'
  | 'pause'
  | 'resume'
  | 'restart'
  | 'switch_player';

export type GameEventType =
  | 'jump'
  | 'slide'
  | 'egg'
  | 'golden_egg'
  | 'powerup'
  | 'stumble'
  | 'shield_break'
  | 'caught'
  | 'roar';

export interface SteerPayload {
  lane: Lane;
  tilt: number; // -1..1 normalized steering angle for smooth visuals
}

export interface RunBadge {
  id: string;
  title: string;
  subtitle: string;
}

export type TutorialStep = 'steer' | 'jump' | 'slide' | 'done' | null;

export interface SessionRecord {
  icon: string;
  score: number;
  distance: number;
  victory: boolean;
}

export interface GameState {
  audioOnPhone?: boolean;
  phase: GamePhase;
  mode: GameMode;
  round: number;
  distance: number;
  targetDistance: number;
  victory: boolean;
  tutorialStep: TutorialStep;
  eggs: number;
  goldenEggs: number;
  score: number;
  bestScore: number;
  bestDistance: number;
  leaderboard: SessionRecord[];
  playerIcon: string;
  speed: number;
  lane: Lane;
  hearts: number;
  maxHearts: number;
  trexThreat: number; // 0 (far) .. 1 (right behind Raka)
  shieldActive: boolean;
  magnetRemaining: number; // seconds
  countdown: number; // 3..1
  badge?: RunBadge;
  stumbleReason?: string;
}

export function clamp(value: number, min = 0, max = 1): number {
  return Math.max(min, Math.min(max, value));
}

export function isLane(value: unknown): value is Lane {
  return value === -1 || value === 0 || value === 1;
}

export function isSteerPayload(value: unknown): value is SteerPayload {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    isLane(v.lane) &&
    typeof v.tilt === 'number' &&
    Number.isFinite(v.tilt) &&
    v.tilt >= -1.2 &&
    v.tilt <= 1.2
  );
}

export function isControllerAction(value: unknown): value is ControllerAction {
  return (
    value === 'jump' ||
    value === 'slide' ||
    value === 'pause' ||
    value === 'resume' ||
    value === 'restart' ||
    value === 'switch_player'
  );
}

export function initialState(mode: GameMode = 'kids'): GameState {
  return {
    phase: 'lobby',
    mode,
    round: 0,
    distance: 0,
    targetDistance: 500,
    victory: false,
    tutorialStep: null,
    eggs: 0,
    goldenEggs: 0,
    score: 0,
    bestScore: 0,
    bestDistance: 0,
    leaderboard: [],
    playerIcon: '🛹',
    speed: mode === 'kids' ? 14 : 17,
    lane: 0,
    hearts: mode === 'kids' ? 3 : 1,
    maxHearts: mode === 'kids' ? 3 : 1,
    trexThreat: 0.25,
    shieldActive: false,
    magnetRemaining: 0,
    countdown: 0,
  };
}
