import type { Socket } from 'socket.io-client';
import { clamp, type Lane } from '../shared';
import type { CalibrationHandle } from './calibration';
import type { RemoteControllerState } from './view';

export function bindControllerButtons(
  state: RemoteControllerState,
  socket: Socket,
  calibration: CalibrationHandle,
  refresh: () => void,
  sendSteer: () => void,
): void {
  const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

  function shiftLane(delta: -1 | 1) {
    if (!state.joined || !state.ready) return;
    state.lane = clamp(state.lane + delta, -1, 1) as Lane;
    state.tilt = state.lane * 0.8;
    sendSteer();
    navigator.vibrate?.(12);
    refresh();
  }

  function triggerAction(action: 'jump' | 'slide') {
    if (!state.joined || !state.ready) return;
    socket.emit('player:action', action);
    navigator.vibrate?.(18);
  }

  // Tactile landscape gamepad buttons
  $('btnLeft').onpointerdown = (e) => {
    e.preventDefault();
    shiftLane(-1);
  };
  $('btnRight').onpointerdown = (e) => {
    e.preventDefault();
    shiftLane(1);
  };
  $('btnJump').onpointerdown = (e) => {
    e.preventDefault();
    triggerAction('jump');
  };
  $('btnSlide').onpointerdown = (e) => {
    e.preventDefault();
    triggerAction('slide');
  };

  // Swipe gestures on center wheel zone
  const wheelZone = $('wheelZone');
  let startX = 0;
  let startY = 0;
  let swiping = false;
  wheelZone.onpointerdown = (e) => {
    startX = e.clientX;
    startY = e.clientY;
    swiping = true;
  };
  wheelZone.onpointerup = (e) => {
    if (!swiping) return;
    swiping = false;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (Math.hypot(dx, dy) < 28) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      shiftLane(dx > 0 ? 1 : -1);
    } else {
      triggerAction(dy < 0 ? 'jump' : 'slide');
    }
  };
  wheelZone.onpointercancel = () => {
    swiping = false;
  };

  $('difficulty').onclick = () => {
    if (state.game.phase === 'lobby') {
      socket.emit('player:mode', state.game.mode === 'kids' ? 'classic' : 'kids');
    }
  };

  // Top bar controls
  $('ctrlPauseBtn').onclick = () => {
    if (!state.joined) return;
    const action = state.game.phase === 'paused' ? 'resume' : 'pause';
    socket.emit('player:action', action);
  };

  $('ctrlSwitchModeBtn').onclick = () => {
    if (state.game.phase === 'playing') {
      socket.emit('player:action', 'pause');
    }
    calibration.switchToSetup();
  };

  // Bottom primary contextual button
  $('ctrlPrimaryAction').onclick = () => {
    if (!state.joined || !state.ready) return;
    const phase = state.game.phase;
    if (phase === 'lobby') socket.emit('player:start');
    else if (phase === 'paused') socket.emit('player:action', 'resume');
    else if (phase === 'finished') socket.emit('player:action', 'restart');
  };

  // Switch player safely (locks motion until next player calibrates/presses ready)
  $('ctrlSwitchPlayerBtn').onclick = () => {
    if (!state.joined) return;
    socket.emit('player:action', 'switch_player');
    calibration.switchToSetup();
  };

  // Hold 650ms to recenter steering wheel during play
  const recenterBtn = $('ctrlRecenterBtn');
  let holdTimer = 0;
  const cancelHold = () => {
    clearTimeout(holdTimer);
    recenterBtn.classList.remove('holding');
  };
  recenterBtn.oncontextmenu = (e) => e.preventDefault();
  recenterBtn.onpointerdown = (e) => {
    if (!e.isPrimary) return;
    cancelHold();
    recenterBtn.setPointerCapture(e.pointerId);
    recenterBtn.classList.add('holding');
    holdTimer = window.setTimeout(() => {
      cancelHold();
      calibration.recenter();
    }, 650);
  };
  recenterBtn.onpointerup =
    recenterBtn.onpointercancel =
    recenterBtn.onlostpointercapture =
      cancelHold;
}
