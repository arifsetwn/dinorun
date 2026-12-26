import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  deviceQuaternion,
  extractSteeringAngles,
  LandscapeSteeringController,
} from '../src/motion';

describe('LandscapeSteeringController (quaternion steering + gestures)', () => {
  it('detects left, center, and right steering identically at 90° and 270° landscape rotations', () => {
    for (const screenAngle of [90, 270]) {
      const ctrl = new LandscapeSteeringController({ smoothingTau: 0.001 });
      // Neutral landscape upright holding phone facing user: beta=0, gamma=-60 (90°) or +60 (270°)
      const neutral =
        screenAngle === 90
          ? { alpha: 0, beta: 0, gamma: -65 }
          : { alpha: 0, beta: 0, gamma: 65 };
      ctrl.updateOrientation(neutral, screenAngle, 100);
      assert.equal(ctrl.recenter(), true);

      // Turn steering wheel right (clockwise: at 90° device +Y is on left so it rises -> beta > 0; at 270° device +Y is on right so it drops -> beta < 0)
      const turnRight =
        screenAngle === 90
          ? { alpha: 0, beta: 22, gamma: -65 }
          : { alpha: 0, beta: -22, gamma: 65 };
      const rightRes = ctrl.updateOrientation(turnRight, screenAngle, 200);
      assert.ok(
        rightRes.steerDeg > 17,
        `expected steerDeg > 17 at angle=${screenAngle}, got ${rightRes.steerDeg}`,
      );
      assert.equal(rightRes.lane, 1);

      // Return to center
      const centerRes = ctrl.updateOrientation(neutral, screenAngle, 300);
      assert.equal(centerRes.lane, 0);

      // Turn steering wheel left (counter-clockwise)
      const turnLeft =
        screenAngle === 90
          ? { alpha: 0, beta: -22, gamma: -65 }
          : { alpha: 0, beta: 22, gamma: 65 };
      const leftRes = ctrl.updateOrientation(turnLeft, screenAngle, 400);
      assert.ok(
        leftRes.steerDeg < -17,
        `expected steerDeg < -17 at angle=${screenAngle}, got ${leftRes.steerDeg}`,
      );
      assert.equal(leftRes.lane, -1);
    }
  });

  it('applies hysteresis so small wobble near threshold does not jitter lanes', () => {
    const ctrl = new LandscapeSteeringController({ smoothingTau: 0.001 });
    const neutral = { alpha: 0, beta: 0, gamma: -65 };
    ctrl.updateOrientation(neutral, 90, 0);
    ctrl.recenter();

    // Enter right lane (> 17°)
    let res = ctrl.updateOrientation({ alpha: 0, beta: 20, gamma: -65 }, 90, 100);
    assert.equal(res.lane, 1);

    // Slight drop to ~15° (still above exitLaneDeg 13°) should stay in right lane
    res = ctrl.updateOrientation({ alpha: 0, beta: 16, gamma: -65 }, 90, 200);
    assert.equal(res.lane, 1);

    // Drop to 10° (below exitLaneDeg 13°) returns to center lane
    res = ctrl.updateOrientation({ alpha: 0, beta: 10, gamma: -65 }, 90, 300);
    assert.equal(res.lane, 0);
  });

  it('triggers accelerometer jump once and enforces cooldown', () => {
    const ctrl = new LandscapeSteeringController();
    ctrl.updateOrientation({ alpha: 0, beta: 0, gamma: -65 }, 90, 0);
    ctrl.recenter();

    // At screenAngle=90, screen-up is -X
    const g1 = ctrl.updateAcceleration({ x: -8.2, y: 0, z: 0 }, 90, 1000);
    assert.equal(g1, 'jump');

    // Immediate follow-up within 420ms cooldown is ignored
    const g2 = ctrl.updateAcceleration({ x: -9.0, y: 0, z: 0 }, 90, 1200);
    assert.equal(g2, null);

    // After cooldown expires, triggers again
    const g3 = ctrl.updateAcceleration({ x: -7.5, y: 0, z: 0 }, 90, 1500);
    assert.equal(g3, 'jump');
  });

  it('extracts near-zero angles for identical reference and current quaternions', () => {
    const q = deviceQuaternion({ alpha: 40, beta: 10, gamma: -60 }, 90);
    const { steerDeg, pitchDeg } = extractSteeringAngles(q, q.clone());
    assert.ok(Math.abs(steerDeg) < 0.01);
    assert.ok(Math.abs(pitchDeg) < 0.01);
  });
});
