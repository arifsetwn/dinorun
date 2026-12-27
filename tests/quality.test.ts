import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  FrameRateGuard,
  litePixelRatio,
  isLowRamDevice,
  resolveInitialLite,
} from '../src/game/quality';

describe('Low-RAM / Smart TV quality optimizer', () => {
  it('detects 2 GB RAM devices and Smart TV user agents', () => {
    assert.equal(
      isLowRamDevice({ deviceMemory: 2, hardwareConcurrency: 4, userAgent: 'Chrome' }),
      true,
    );
    assert.equal(
      isLowRamDevice({
        deviceMemory: 8,
        hardwareConcurrency: 8,
        userAgent: 'Mozilla/5.0 SMART-TV Tizen',
      }),
      true,
    );
    assert.equal(
      isLowRamDevice({ deviceMemory: 8, hardwareConcurrency: 8, userAgent: 'Mozilla/5.0 Web0S' }),
      true,
    );
    assert.equal(
      isLowRamDevice({
        deviceMemory: 8,
        hardwareConcurrency: 8,
        userAgent: 'Mozilla/5.0 Macintosh',
      }),
      false,
    );
  });

  it('respects explicit lite/full overrides while auto-resolving on low-RAM TVs', () => {
    const tvHints = { deviceMemory: 2, hardwareConcurrency: 4, userAgent: 'Android TV' };
    assert.equal(resolveInitialLite('auto', tvHints), true);
    assert.equal(resolveInitialLite('full', tvHints), false);
    assert.equal(
      resolveInitialLite('lite', { deviceMemory: 16, hardwareConcurrency: 12, userAgent: 'Mac' }),
      true,
    );
  });

  it('triggers Lite downgrade only when sustained FPS drops below 27 fps over 2s', () => {
    const guard = new FrameRateGuard();
    // Simulate 20 fps over 2 seconds (40 frames in 2000ms)
    let triggered = false;
    for (let i = 0; i <= 42; i++) {
      if (guard.sample(i * 50, true)) triggered = true;
    }
    assert.equal(triggered, true);

    // Simulate smooth 60 fps over 2 seconds
    guard.reset(0);
    let triggeredSmooth = false;
    for (let i = 0; i <= 125; i++) {
      if (guard.sample(i * 16.6, true)) triggeredSmooth = true;
    }
    assert.equal(triggeredSmooth, false);
  });
});

describe('Lite rendering budget', () => {
  it('caps the drawing buffer at 720p on HD, Full HD, 4K and ultrawide screens', () => {
    for (const [w, h] of [
      [1280, 720],
      [1920, 1080],
      [3840, 2160],
      [2560, 1080],
      [1080, 1920],
    ]) {
      const ratio = litePixelRatio(w, h);
      assert.ok(w * ratio <= 1280 && h * ratio <= 720);
      assert.ok(w * ratio === 1280 || h * ratio === 720);
    }
  });
  it('does not upscale small screens or allocate an invalid ratio during resize', () => {
    assert.equal(litePixelRatio(960, 540), 1);
    assert.equal(litePixelRatio(0, 0), 1);
  });
});
