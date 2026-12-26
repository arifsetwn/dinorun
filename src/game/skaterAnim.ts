import * as THREE from 'three';

function damp(current: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt));
}

export interface SkaterAnimInput {
  dt: number;
  time: number;
  playing: boolean;
  isLobby: boolean;
  steerTilt: number; // -1..1
  playerY: number;
  playerVy: number;
  sliding: boolean;
  speed: number;
}

/**
 * Procedural skeletal skateboard animator for Polyfork's 22-bone Mixamo Kid Skater.
 * Smoothly blends idle, athletic carving, balance arms, ollie knee-tuck,
 * landing compression, and low aero duck/slide without rigid A-pose stiffness.
 */
export class SkaterAnimator {
  private bones = new Map<string, THREE.Object3D>();
  private baseHipsY = 0;
  private wasAirborne = false;
  private landingSquash = 0;
  private smoothTilt = 0;
  private smoothBoardPitch = 0;
  private smoothBoardRoll = 0;

  constructor(kidRoot: THREE.Object3D) {
    const names = [
      'Hips',
      'Spine',
      'Spine1',
      'Spine2',
      'Neck',
      'Head',
      'LeftShoulder',
      'RightShoulder',
      'LeftArm',
      'RightArm',
      'LeftForeArm',
      'RightForeArm',
      'LeftUpLeg',
      'RightUpLeg',
      'LeftLeg',
      'RightLeg',
      'LeftFoot',
      'RightFoot',
    ];
    for (const n of names) {
      const obj = kidRoot.getObjectByName(n);
      if (obj) this.bones.set(n, obj);
    }
    const hips = this.bones.get('Hips');
    if (hips) this.baseHipsY = hips.position.y;
  }

  private setRot(
    name: string,
    x: number,
    y: number,
    z: number,
    lambda: number,
    dt: number,
  ) {
    const b = this.bones.get(name);
    if (!b) return;
    b.rotation.x = damp(b.rotation.x, x, lambda, dt);
    b.rotation.y = damp(b.rotation.y, y, lambda, dt);
    b.rotation.z = damp(b.rotation.z, z, lambda, dt);
  }

  update(
    input: SkaterAnimInput,
    riderGroup: THREE.Group,
    skateboard: THREE.Object3D | null,
  ): void {
    const { dt, time, playing, isLobby, steerTilt, playerY, playerVy, sliding, speed } =
      input;
    const airborne = playerY > 0.08;

    // Detect touchdown to trigger smooth knee-compression landing squash
    if (this.wasAirborne && !airborne) {
      this.landingSquash = 1;
    }
    this.wasAirborne = airborne;
    if (this.landingSquash > 0) {
      this.landingSquash = Math.max(0, this.landingSquash - dt * 4.5);
    }

    this.smoothTilt = damp(this.smoothTilt, steerTilt, 10, dt);

    // Rhythmic pumping/road vibration while riding
    const pump = playing && !airborne && !sliding
      ? Math.sin(time * (speed * 0.45)) * 0.08
      : Math.sin(time * 2.4) * 0.03;

    // Target pose parameters
    let hipDrop = 0;
    let spinePitch = 0.14;
    let kneeFlex = 0.36;
    let armSpread = 0.85; // closer to 0 = T-pose out, larger = down at sides
    let elbowBend = 0.35;

    if (isLobby) {
      hipDrop = -0.04 + pump * 0.4;
      spinePitch = 0.06;
      kneeFlex = 0.24;
      armSpread = 1.15;
      elbowBend = 0.3;
    } else if (airborne) {
      // Ollie jump: tuck knees high, raise arms for airtime balance!
      hipDrop = 0.06;
      spinePitch = 0.28;
      kneeFlex = 1.35;
      armSpread = 0.42;
      elbowBend = 0.65;
    } else if (sliding) {
      // Low aero skateboard crouch/duck
      hipDrop = -0.32;
      spinePitch = 0.62;
      kneeFlex = 1.55;
      armSpread = 0.95;
      elbowBend = 0.85;
    } else {
      // Smooth cruising & carving
      const squash = this.landingSquash * 0.22;
      hipDrop = -0.09 - squash + pump * 0.45;
      spinePitch = 0.18 + squash * 0.45;
      kneeFlex = 0.55 + squash * 1.4 + pump * 0.7;
      armSpread = 0.78 - Math.abs(this.smoothTilt) * 0.22;
      elbowBend = 0.48;
    }

    if (isLobby) {
      // Cool homepage pose: facing camera, confident bounce, left hand on hip, right hand waving!
      const groove = Math.sin(time * 3.0);
      const sway = Math.sin(time * 1.5);
      const wave = Math.sin(time * 4.8);

      const hips = this.bones.get('Hips');
      if (hips) {
        hips.position.y = damp(hips.position.y, this.baseHipsY - 0.05 + groove * 0.025, 10, dt);
        hips.rotation.y = damp(hips.rotation.y, sway * 0.14, 8, dt);
        hips.rotation.z = damp(hips.rotation.z, sway * 0.05, 8, dt);
      }

      this.setRot('Spine', 0.05, -sway * 0.06, -sway * 0.04, 10, dt);
      this.setRot('Spine1', 0.04, 0, 0, 10, dt);
      this.setRot('Spine2', 0.02, 0, 0, 10, dt);
      this.setRot('Neck', groove * 0.03, sway * 0.08, 0, 10, dt);
      this.setRot('Head', groove * 0.05, sway * 0.14, sway * 0.05, 10, dt);

      // Relaxed confident knee bounce on board
      const k = 0.22 + (groove * 0.5 + 0.5) * 0.1;
      this.setRot('LeftUpLeg', -k * 0.55, 0.08, -0.08, 12, dt);
      this.setRot('RightUpLeg', -k * 0.55, -0.08, 0.08, 12, dt);
      this.setRot('LeftLeg', k, 0, 0, 12, dt);
      this.setRot('RightLeg', k, 0, 0, 12, dt);
      this.setRot('LeftFoot', -k * 0.45, 0, 0, 12, dt);
      this.setRot('RightFoot', -k * 0.45, 0, 0, 12, dt);

      // Left hand cool on hip; right hand raised cheerfully waving!
      this.setRot('LeftArm', 0.18, 0.2, -0.95, 10, dt);
      this.setRot('LeftForeArm', 0.2, -1.15, 0.35, 10, dt);

      this.setRot('RightArm', -0.45, 0.15, 0.42 + wave * 0.12, 10, dt);
      this.setRot('RightForeArm', -0.35, 0.95 + wave * 0.35, -0.2, 10, dt);

      // Subtle playful board rock
      this.smoothBoardRoll = damp(this.smoothBoardRoll, sway * 0.07, 8, dt);
      this.smoothBoardPitch = damp(this.smoothBoardPitch, Math.sin(time * 2.2) * 0.06, 8, dt);
      riderGroup.rotation.z = this.smoothBoardRoll;
      riderGroup.rotation.x = this.smoothBoardPitch;
      if (skateboard) skateboard.rotation.z = this.smoothBoardRoll * 0.3;
      return;
    }

    // Apply Hips height + subtle carve lean
    const hips = this.bones.get('Hips');
    if (hips) {
      hips.position.y = damp(hips.position.y, this.baseHipsY + hipDrop, 14, dt);
      hips.rotation.y = damp(hips.rotation.y, 0, 10, dt);
      hips.rotation.z = damp(hips.rotation.z, -this.smoothTilt * 0.12, 10, dt);
    }

    // Spine & torso lean smoothly into turns
    this.setRot('Spine', spinePitch * 0.5, 0, -this.smoothTilt * 0.14, 12, dt);
    this.setRot('Spine1', spinePitch * 0.5, 0, -this.smoothTilt * 0.1, 12, dt);
    this.setRot('Spine2', 0.04, 0, 0, 12, dt);

    // Head looks cheerfully toward camera in lobby, or forward down the track while skating
    const lookYaw = isLobby
      ? -0.45 + Math.sin(time * 1.6) * 0.22
      : -1.18 + this.smoothTilt * 0.18;
    this.setRot('Neck', -spinePitch * 0.35, lookYaw * 0.35, 0, 10, dt);
    this.setRot('Head', -spinePitch * 0.3, lookYaw * 0.65, 0, 10, dt);

    // Legs: athletic bent stance (feet planted on skateboard deck)
    const upLegX = -kneeFlex * 0.58;
    const shinX = kneeFlex * 1.05;
    const footX = -kneeFlex * 0.45;
    this.setRot('LeftUpLeg', upLegX, 0.06, -0.06, 14, dt);
    this.setRot('RightUpLeg', upLegX, -0.06, 0.06, 14, dt);
    this.setRot('LeftLeg', shinX, 0, 0, 14, dt);
    this.setRot('RightLeg', shinX, 0, 0, 14, dt);
    this.setRot('LeftFoot', footX, 0, 0, 14, dt);
    this.setRot('RightFoot', footX, 0, 0, 14, dt);

    // Arms: natural shoulder-to-waist counterbalance while carving & jumping!
    const balanceWave = Math.sin(time * 6) * 0.06;
    this.setRot(
      'LeftArm',
      0.18 + this.smoothTilt * 0.16,
      0,
      -armSpread + this.smoothTilt * 0.24 - balanceWave,
      12,
      dt,
    );
    this.setRot(
      'RightArm',
      0.18 - this.smoothTilt * 0.16,
      0,
      armSpread + this.smoothTilt * 0.24 + balanceWave,
      12,
      dt,
    );
    this.setRot('LeftForeArm', 0, -elbowBend, 0.15, 12, dt);
    this.setRot('RightForeArm', 0, elbowBend, -0.15, 12, dt);

    // Smooth board carve roll & ollie nose-pop pitch!
    const targetRoll = this.smoothTilt * 0.28;
    const targetPitch = airborne
      ? THREE.MathUtils.clamp(-playerVy * 0.032, -0.42, 0.26)
      : sliding
        ? 0.06
        : 0;
    this.smoothBoardRoll = damp(this.smoothBoardRoll, targetRoll, 11, dt);
    this.smoothBoardPitch = damp(this.smoothBoardPitch, targetPitch, 14, dt);

    riderGroup.rotation.z = this.smoothBoardRoll;
    riderGroup.rotation.x = this.smoothBoardPitch;
    if (skateboard) {
      skateboard.rotation.z = this.smoothBoardRoll * 0.25;
    }
  }
}
