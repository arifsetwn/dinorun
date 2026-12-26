import { Euler, MathUtils, Quaternion, Vector3 } from 'three';
import { clamp, type Lane } from './shared';

export interface OrientationSample {
  alpha: number;
  beta: number;
  gamma: number;
}

export interface AccelerationSample {
  x: number | null;
  y: number | null;
  z: number | null;
}

export interface SteeringAngles {
  steerDeg: number; // negative = turn left, positive = turn right
  pitchDeg: number; // positive = pull top up (jump), negative = tilt top forward (slide)
}

export interface SteeringConfig {
  deadzoneDeg: number;
  enterLaneDeg: number;
  exitLaneDeg: number;
  maxSteerDeg: number;
  jumpPitchDeg: number;
  slidePitchDeg: number;
  pitchResetDeg: number;
  jumpAccelThreshold: number;
  gestureCooldownMs: number;
  smoothingTau: number;
}

export const DEFAULT_STEERING_CONFIG: SteeringConfig = {
  deadzoneDeg: 9,
  enterLaneDeg: 17,
  exitLaneDeg: 13,
  maxSteerDeg: 28,
  jumpPitchDeg: 18,
  slidePitchDeg: -18,
  pitchResetDeg: 8,
  jumpAccelThreshold: 6.5,
  gestureCooldownMs: 420,
  smoothingTau: 0.045,
};

const zAxis = new Vector3(0, 0, 1);
const screenUp = new Vector3(0, 1, 0);
const degToRad = MathUtils.degToRad;
const radToDeg = MathUtils.radToDeg;

/**
 * Converts W3C DeviceOrientation (intrinsic Z-X'-Y'') to a screen-aligned Quaternion.
 * Compensates for landscape rotation (90° or -90°/270°) so steering works identically
 * regardless of which way the player rotates their phone.
 */
export function deviceQuaternion(o: OrientationSample, screenAngle = 0): Quaternion {
  return new Quaternion()
    .setFromEuler(
      new Euler(degToRad(o.beta), degToRad(o.gamma), degToRad(o.alpha), 'ZXY'),
    )
    .multiply(new Quaternion().setFromAxisAngle(zAxis, -degToRad(screenAngle)));
}

/**
 * Extracts steering-wheel rotation (left/right) and pitch (up/down) relative to a calibrated reference.
 */
export function extractSteeringAngles(
  reference: Quaternion,
  current: Quaternion,
): SteeringAngles {
  const rel = reference.clone().invert().multiply(current);
  const up = screenUp.clone().applyQuaternion(rel);
  const steerDeg = radToDeg(Math.atan2(up.x, up.y));
  const pitchDeg = radToDeg(Math.asin(clamp(up.z, -1, 1)));
  return { steerDeg, pitchDeg };
}

export function smoothValue(prev: number, next: number, dt: number, tau = 0.045): number {
  const a = 1 - Math.exp(-Math.max(0, dt) / tau);
  return prev + (next - prev) * a;
}

export interface MotionUpdateResult {
  lane: Lane;
  tilt: number; // -1..1
  steerDeg: number;
  pitchDeg: number;
  gesture: 'jump' | 'slide' | null;
}

export class LandscapeSteeringController {
  reference?: Quaternion;
  current?: Quaternion;
  lane: Lane = 0;
  steerDeg = 0;
  pitchDeg = 0;
  private lastOrientationTime = 0;
  private lastGestureTime = -Infinity;
  private pitchArmed = true;
  readonly config: SteeringConfig;

  constructor(config: Partial<SteeringConfig> = {}) {
    this.config = { ...DEFAULT_STEERING_CONFIG, ...config };
  }

  recenter(): boolean {
    if (!this.current) return false;
    this.reference = this.current.clone();
    this.lane = 0;
    this.steerDeg = 0;
    this.pitchDeg = 0;
    this.lastOrientationTime = 0;
    this.pitchArmed = true;
    return true;
  }

  invalidate(): void {
    this.reference = undefined;
    this.current = undefined;
    this.lane = 0;
    this.steerDeg = 0;
    this.pitchDeg = 0;
    this.lastOrientationTime = 0;
    this.pitchArmed = true;
  }

  updateOrientation(
    sample: OrientationSample,
    screenAngle: number,
    nowMs: number,
  ): MotionUpdateResult {
    this.current = deviceQuaternion(sample, screenAngle);
    if (!this.reference) {
      return { lane: 0, tilt: 0, steerDeg: 0, pitchDeg: 0, gesture: null };
    }
    const dt = this.lastOrientationTime
      ? Math.min(0.15, Math.max(0.001, (nowMs - this.lastOrientationTime) / 1000))
      : 1 / 60;
    this.lastOrientationTime = nowMs;

    const raw = extractSteeringAngles(this.reference, this.current);
    this.steerDeg = smoothValue(
      this.steerDeg,
      raw.steerDeg,
      dt,
      this.config.smoothingTau,
    );
    this.pitchDeg = smoothValue(
      this.pitchDeg,
      raw.pitchDeg,
      dt,
      this.config.smoothingTau,
    );

    // 3-lane mapping with deadzone & hysteresis
    this.lane = this.computeLane(this.steerDeg, this.lane);

    // Pitch-based jump / slide with arming hysteresis and cooldown
    let gesture: 'jump' | 'slide' | null = null;
    if (Math.abs(this.pitchDeg) <= this.config.pitchResetDeg) {
      this.pitchArmed = true;
    }
    if (
      this.pitchArmed &&
      nowMs - this.lastGestureTime >= this.config.gestureCooldownMs
    ) {
      if (this.pitchDeg >= this.config.jumpPitchDeg) {
        gesture = 'jump';
        this.pitchArmed = false;
        this.lastGestureTime = nowMs;
      } else if (this.pitchDeg <= this.config.slidePitchDeg) {
        gesture = 'slide';
        this.pitchArmed = false;
        this.lastGestureTime = nowMs;
      }
    }

    const tilt = clamp(this.steerDeg / this.config.maxSteerDeg, -1, 1);
    return {
      lane: this.lane,
      tilt,
      steerDeg: this.steerDeg,
      pitchDeg: this.pitchDeg,
      gesture,
    };
  }

  /**
   * Checks DeviceMotion acceleration (without gravity) for a quick upward flick to jump.
   * Uses screen-aligned vertical axis based on landscape rotation (90° vs -90°/270°).
   */
  updateAcceleration(
    accel: AccelerationSample | null,
    screenAngle: number,
    nowMs: number,
  ): 'jump' | 'slide' | null {
    if (!this.reference || !accel) return null;
    if (
      accel.x === null ||
      accel.y === null ||
      accel.z === null ||
      ![accel.x, accel.y, accel.z].every(Number.isFinite)
    ) {
      return null;
    }
    if (nowMs - this.lastGestureTime < this.config.gestureCooldownMs) {
      return null;
    }

    // Map device acceleration vector into landscape screen-up axis
    const normalized = ((screenAngle % 360) + 360) % 360;
    let verticalAccel: number;
    if (normalized === 90) {
      // Top of landscape screen is device -X
      verticalAccel = -accel.x;
    } else if (normalized === 270) {
      // Top of landscape screen is device +X
      verticalAccel = accel.x;
    } else {
      verticalAccel = accel.y;
    }

    // Also accept crisp upward jerk combining vertical & Z lift
    const liftScore = Math.max(verticalAccel, Math.hypot(verticalAccel, accel.z) * Math.sign(verticalAccel || accel.z));
    if (liftScore >= this.config.jumpAccelThreshold) {
      this.lastGestureTime = nowMs;
      return 'jump';
    }
    return null;
  }

  private computeLane(steerDeg: number, current: Lane): Lane {
    const { deadzoneDeg, enterLaneDeg, exitLaneDeg } = this.config;
    if (current === -1) {
      if (steerDeg >= enterLaneDeg) return 1;
      if (steerDeg > -exitLaneDeg) return 0;
      return -1;
    }
    if (current === 1) {
      if (steerDeg <= -enterLaneDeg) return -1;
      if (steerDeg < exitLaneDeg) return 0;
      return 1;
    }
    // Currently center (0)
    if (Math.abs(steerDeg) <= deadzoneDeg) return 0;
    if (steerDeg <= -enterLaneDeg) return -1;
    if (steerDeg >= enterLaneDeg) return 1;
    return 0;
  }
}
