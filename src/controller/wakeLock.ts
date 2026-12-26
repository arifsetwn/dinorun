/**
 * Keeps the smartphone screen awake during gyro-only gameplay where the player
 * does not touch the screen for 30-60+ seconds.
 * Primary: W3C Screen Wake Lock API (Chrome Android & Safari iOS 16.4+ over HTTPS).
 * Fallback: silent looped inline video element for older mobile browsers.
 */
export class ScreenKeepAwake {
  private sentinel: WakeLockSentinel | null = null;
  private fallbackVideo: HTMLVideoElement | null = null;
  private wanted = false;

  constructor() {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && this.wanted) {
        void this.acquire();
      }
    });
  }

  async enable(): Promise<void> {
    this.wanted = true;
    await this.acquire();
  }

  async disable(): Promise<void> {
    this.wanted = false;
    if (this.sentinel) {
      try {
        await this.sentinel.release();
      } catch {
        // Ignore already-released sentinel
      }
      this.sentinel = null;
    }
    if (this.fallbackVideo) {
      try {
        this.fallbackVideo.pause();
      } catch {
        // Ignore pause error
      }
    }
  }

  private async acquire(): Promise<void> {
    if ('wakeLock' in navigator && typeof navigator.wakeLock?.request === 'function') {
      try {
        if (this.sentinel && !this.sentinel.released) return;
        this.sentinel = await navigator.wakeLock.request('screen');
        this.sentinel.addEventListener('release', () => {
          this.sentinel = null;
        });
        return;
      } catch {
        // Fall through to silent video fallback
      }
    }
    this.startFallbackVideo();
  }

  private startFallbackVideo(): void {
    try {
      if (!this.fallbackVideo) {
        const canvas = document.createElement('canvas');
        canvas.width = 2;
        canvas.height = 2;
        const ctx = canvas.getContext('2d');
        ctx?.fillRect(0, 0, 2, 2);
        const stream = (
          canvas as HTMLCanvasElement & { captureStream?: (fps?: number) => MediaStream }
        ).captureStream?.(1);
        if (!stream) return;

        const video = document.createElement('video');
        video.muted = true;
        video.loop = true;
        video.playsInline = true;
        video.setAttribute('playsinline', '');
        video.setAttribute('aria-hidden', 'true');
        video.style.cssText =
          'position:fixed;width:1px;height:1px;opacity:0.001;pointer-events:none;bottom:0;right:0;';
        video.srcObject = stream;
        document.body.appendChild(video);
        this.fallbackVideo = video;
      }
      void this.fallbackVideo.play().catch(() => {});
    } catch {
      // Ignore unsupported environments
    }
  }
}
