export type QualityPreference = 'auto' | 'lite' | 'full';

const TV_UA_RE =
  /Tizen|Web0S|webOS|SmartTV|SMART-TV|BRAVIA|Android TV|AFT[A-Z0-9]|CrKey|NetCast|Viera|HbbTV|PlayStation|Xbox/i;

export interface DeviceHints {
  deviceMemory?: number;
  hardwareConcurrency?: number;
  userAgent?: string;
}

/**
 * Detects Smart TVs and low-RAM (<= 2 GB) devices upfront so heavy decorative
 * 3D assets are never even downloaded into GPU/JS memory.
 */
export function isLowRamDevice(hints?: DeviceHints): boolean {
  const nav =
    typeof navigator !== 'undefined'
      ? (navigator as Navigator & { deviceMemory?: number })
      : undefined;
  const mem = hints?.deviceMemory ?? nav?.deviceMemory;
  const cores = hints?.hardwareConcurrency ?? nav?.hardwareConcurrency;
  const ua = hints?.userAgent ?? nav?.userAgent ?? '';

  if (typeof mem === 'number' && mem <= 2) return true;
  if (typeof cores === 'number' && cores <= 2) return true;
  if (TV_UA_RE.test(ua)) return true;
  return false;
}

export function resolveInitialLite(
  pref: QualityPreference,
  hints?: DeviceHints,
): boolean {
  if (pref === 'lite') return true;
  if (pref === 'full') return false;
  return isLowRamDevice(hints);
}

/**
 * Tracks sustained FPS in Auto mode and triggers Lite downgrade if FPS stays < 27 fps.
 */
export class FrameRateGuard {
  private frames = 0;
  private windowStart = 0;

  reset(nowMs = 0): void {
    this.frames = 0;
    this.windowStart = nowMs;
  }

  sample(nowMs: number, active: boolean): boolean {
    if (!active) {
      this.reset(nowMs);
      return false;
    }
    if (!this.windowStart) this.windowStart = nowMs;
    this.frames += 1;
    const elapsed = nowMs - this.windowStart;
    if (elapsed < 2000) return false;
    const avgFps = (this.frames * 1000) / elapsed;
    this.reset(nowMs);
    return avgFps < 27;
  }
}

// Cap only the WebGL drawing buffer. HTML text and QR codes stay at native resolution.
export function litePixelRatio(width: number, height: number): number {
  return Math.min(1, 1280 / Math.max(1, width), 720 / Math.max(1, height));
}
