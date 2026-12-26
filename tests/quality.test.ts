import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  FrameRateGuard,
  isLowRamDevice,
  resolveInitialLite,
} from '../src/game/quality';

describe('Low-RAM / Smart TV quality optimizer', () => {
  it('detects 2 GB RAM devices and Smart TV user agents', () => {
    assert.equal(isLowRamDevice({ deviceMemory: 2, hardwareConcurrency: 4, userAgent: 'Chrome' }), true);
    assert.equal(isLowRamDevice({ deviceMemory: 8, hardwareConcurrency: 8, userAgent: 'Mozilla/5.0 SMART-TV Tizen' }), true);
    assert.equal(isLowRamDevice({ deviceMemory: 8, hardwareConcurrency: 8, userAgent: 'Mozilla/5.0 Web0S' }), true);
    assert.equal(isLowRamDevice({ deviceMemory: 8, hardwareConcurrency: 8, userAgent: 'Mozilla/5.0 Macintosh' }), false);
  });

  it('respects explicit lite/full overrides while auto-resolving on low-RAM TVs', () => {
    const tvHints = { deviceMemory: 2, hardwareConcurrency: 4, userAgent: 'Android TV' };
    assert.equal(resolveInitialLite('auto', tvHints), true);
    assert.equal(resolveInitialLite('full', tvHints), false);
    assert.equal(resolveInitialLite('lite', { deviceMemory: 16, hardwareConcurrency: 12, userAgent: 'Mac' }), true);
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
