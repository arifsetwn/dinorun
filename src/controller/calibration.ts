import type { Socket } from 'socket.io-client';
import { LandscapeSteeringController } from '../motion';
import type { RemoteControllerState } from './view';

export interface CalibrationHandle {
  recenter: () => boolean;
  switchToSetup: () => void;
  dispose: () => void;
}

export function bindCalibration(
  state: RemoteControllerState,
  socket: Socket,
  refresh: () => void,
  emitReady: () => void,
  sendSteer: (now?: number) => void,
): CalibrationHandle {
  const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const steering = new LandscapeSteeringController();
  let permissionRequest = 0;
  let sampleTimeout = 0;
  let calibratedAngle: number | null = null;

  function screenAngle(): number {
    return (
      screen.orientation?.angle ??
      Number((window as unknown as { orientation?: number }).orientation || 0)
    );
  }

  function activeAngle(): number {
    return calibratedAngle ?? screenAngle();
  }

  function detachSensors() {
    clearTimeout(sampleTimeout);
    window.removeEventListener('deviceorientation', onOrientation);
    window.removeEventListener('devicemotion', onMotion);
  }

  function onOrientation(e: DeviceOrientationEvent) {
    if (
      state.mode !== 'motion' ||
      e.alpha === null ||
      e.beta === null ||
      e.gamma === null ||
      ![e.alpha, e.beta, e.gamma].every(Number.isFinite)
    ) {
      return;
    }
    const now = performance.now();
    const firstSample = !state.lastSampleAt || now - state.lastSampleAt > 1500;
    state.lastSampleAt = now;

    const res = steering.updateOrientation(
      { alpha: e.alpha, beta: e.beta, gamma: e.gamma },
      activeAngle(),
      now,
    );

    if (state.ready) {
      state.lane = res.lane;
      state.tilt = res.tilt;
      sendSteer(now);
      if (res.gesture && state.game.phase === 'playing') {
        socket.emit('player:action', res.gesture);
        navigator.vibrate?.(15);
      }
      // Update wheel rotation directly for crisp 60fps feedback
      const wheel = document.getElementById('steerWheel');
      if (wheel) wheel.style.transform = `rotate(${Math.round(res.tilt * 35)}deg)`;
      document.getElementById('arcLeft')?.classList.toggle('active', res.lane === -1);
      document.getElementById('arcCenter')?.classList.toggle('active', res.lane === 0);
      document.getElementById('arcRight')?.classList.toggle('active', res.lane === 1);
    }

    if (firstSample) {
      state.sensorText = state.ready
        ? 'Sensor setir aktif!'
        : 'Sensor aktif! Pegang HP mendatar seperti setir lalu ketuk Kalibrasi & Siap.';
      refresh();
    }
  }

  function onMotion(e: DeviceMotionEvent) {
    if (
      state.mode !== 'motion' ||
      !state.ready ||
      !state.joined ||
      state.game.phase !== 'playing'
    ) {
      return;
    }
    const gesture = steering.updateAcceleration(
      e.acceleration,
      activeAngle(),
      performance.now(),
    );
    if (gesture) {
      socket.emit('player:action', gesture);
      navigator.vibrate?.(15);
    }
  }

  function tryLockLandscape() {
    try {
      const root = document.documentElement;
      const orient = screen.orientation as unknown as {
        lock?: (mode: string) => Promise<void>;
      };
      if (!document.fullscreenElement && root.requestFullscreen) {
        void root
          .requestFullscreen()
          .then(() => orient?.lock?.('landscape'))
          .catch(() => orient?.lock?.('landscape')?.catch(() => {}));
      } else {
        void orient?.lock?.('landscape')?.catch(() => {});
      }
    } catch {
      // Ignore unsupported browsers (e.g. iOS Safari)
    }
  }

  $('useMotionBtn').onclick = async () => {
    tryLockLandscape();
    if (!window.isSecureContext) {
      state.sensorText =
        'Sensor gerak membutuhkan HTTPS. Gunakan Pakai Sentuhan atau jalankan server HTTPS.';
      refresh();
      return;
    }
    if (!('DeviceOrientationEvent' in window)) {
      state.sensorText =
        'Sensor orientasi tidak tersedia di perangkat ini. Gunakan Pakai Sentuhan.';
      refresh();
      return;
    }
    const reqId = ++permissionRequest;
    try {
      const orientationAPI = DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<string>;
      };
      const motionAPI = window.DeviceMotionEvent as unknown as
        | { requestPermission?: () => Promise<string> }
        | undefined;

      // Call both iOS permission requests synchronously within the same user tap
      const requests = [
        orientationAPI.requestPermission?.() || Promise.resolve('granted'),
        motionAPI?.requestPermission?.() || Promise.resolve('granted'),
      ];
      const [orientRes, motionRes] = await Promise.allSettled(requests);
      if (reqId !== permissionRequest) return;
      if (orientRes.status !== 'fulfilled' || orientRes.value !== 'granted') {
        throw new Error('Izin orientasi ditolak');
      }

      detachSensors();
      state.mode = 'motion';
      state.sensorOn = true;
      state.ready = false;
      state.lastSampleAt = 0;
      steering.invalidate();
      state.sensorText = 'Menunggu data sensor giroskop…';
      emitReady();

      window.addEventListener('deviceorientation', onOrientation);
      if (motionRes.status === 'fulfilled' && motionRes.value === 'granted') {
        window.addEventListener('devicemotion', onMotion);
      }

      sampleTimeout = window.setTimeout(() => {
        if (state.mode === 'motion' && !state.lastSampleAt) {
          state.sensorText =
            'Data sensor tidak masuk. Periksa izin browser atau pilih Pakai Sentuhan.';
          refresh();
        }
      }, 2200);
    } catch {
      if (reqId !== permissionRequest) return;
      state.sensorText =
        'Izin sensor ditolak. Kamu tetap bisa bermain penuh dengan Pakai Sentuhan!';
      refresh();
    }
  };

  function recenter(): boolean {
    if (
      state.mode === 'motion' &&
      (!state.lastSampleAt ||
        performance.now() - state.lastSampleAt > 1800 ||
        !steering.recenter())
    ) {
      state.sensorText = 'Belum ada data sensor yang valid.';
      refresh();
      return false;
    }
    // Freeze the calibrated hardware screen angle so accidental OS portrait auto-rotate never resets steering!
    calibratedAngle = screenAngle();
    state.lane = 0;
    state.tilt = 0;
    state.ready = true;
    navigator.vibrate?.(35);
    emitReady();
    sendSteer();
    return true;
  }

  $('calibrateReadyBtn').onclick = () => {
    recenter();
  };

  $('useTouchBtn').onclick = () => {
    tryLockLandscape();
    permissionRequest++;
    detachSensors();
    state.mode = 'touch';
    state.sensorOn = false;
    state.ready = true;
    state.lane = 0;
    state.tilt = 0;
    steering.invalidate();
    navigator.vibrate?.(30);
    emitReady();
    sendSteer();
  };

  function switchToSetup() {
    calibratedAngle = null;
    state.ready = false;
    state.sensorText =
      state.mode === 'motion'
        ? 'Pegang HP mendatar seperti setir lalu ketuk Kalibrasi & Siap.'
        : 'Pilih Gerakan (Setir) atau Sentuhan (Gamepad).';
    emitReady();
  }

  function onOrientationChange() {
    // Do NOT invalidate calibration or kick back to setup when the user is already ready/playing!
    // Hardware DeviceOrientation stays accurate using the frozen `calibratedAngle`.
    refresh();
  }

  screen.orientation?.addEventListener('change', onOrientationChange);
  window.addEventListener('orientationchange', onOrientationChange);
  window.addEventListener('resize', refresh);

  const watchTimer = window.setInterval(() => {
    if (
      state.mode === 'motion' &&
      state.ready &&
      state.lastSampleAt > 0 &&
      performance.now() - state.lastSampleAt > 2000
    ) {
      state.lastSampleAt = 0;
      state.ready = false;
      state.sensorText = 'Data sensor berhenti. Aktifkan lagi atau pilih Pakai Sentuhan.';
      emitReady();
    }
  }, 600);

  return {
    recenter,
    switchToSetup,
    dispose() {
      clearInterval(watchTimer);
      detachSensors();
      screen.orientation?.removeEventListener('change', onOrientationChange);
      window.removeEventListener('orientationchange', onOrientationChange);
      window.removeEventListener('resize', refresh);
    },
  };
}
