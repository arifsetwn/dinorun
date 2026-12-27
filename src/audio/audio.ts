import type { GameEventType } from '../shared';

/**
 * Zero-dependency Web Audio API engine for Dino Run:
 * playful jungle marimba BGM loop + synthesized T-Rex roar, skateboard ollie,
 * slide whoosh, egg chimes, power-up, shield break, and victory fanfare.
 */
export class DinoAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private muted = false;
  private bgmTimer = 0;
  private bgmStep = 0;
  private bgmRunning = false;

  // Mute only the current session. Each new game page starts with sound enabled.
  constructor(private readonly onStateChange: () => void = () => {}) {}

  get isBlocked(): boolean {
    return !this.muted && this.ctx?.state !== 'running';
  }

  get isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : 0.7,
        this.ctx.currentTime,
        0.04,
      );
    }
    return this.muted;
  }

  unlock(): void {
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
      } catch {
        return;
      }
      this.ctx.onstatechange = this.onStateChange;
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.7;
      this.masterGain.connect(this.ctx.destination);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = 0.22;
      this.bgmGain.connect(this.masterGain);
    }
    if (this.ctx.state !== 'running' && this.ctx.state !== 'closed') {
      void this.ctx.resume().catch(() => this.onStateChange());
    }
  }

  startMusic(): void {
    if (this.bgmRunning || this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.bgmRunning = true;
    this.bgmStep = 0;
    // Playful pentatonic jungle marimba melody (C5 major pentatonic)
    const melody = [523.25, 0, 659.25, 587.33, 783.99, 0, 659.25, 523.25, 587.33, 659.25, 783.99, 0, 880.0, 783.99, 659.25, 0];
    const bass = [130.81, 0, 196.0, 0, 146.83, 0, 196.0, 0, 130.81, 0, 196.0, 0, 164.81, 0, 196.0, 0];

    this.bgmTimer = window.setInterval(() => {
      if (!this.ctx || !this.bgmGain || this.muted || this.ctx.state !== 'running') {
        return;
      }
      const now = this.ctx.currentTime;
      const idx = this.bgmStep % melody.length;
      this.bgmStep += 1;

      const mFreq = melody[idx];
      if (mFreq > 0) {
        this.playTone(mFreq, 'triangle', 0.14, 0.22, this.bgmGain, now);
      }
      const bFreq = bass[idx];
      if (bFreq > 0) {
        this.playTone(bFreq, 'sine', 0.19, 0.35, this.bgmGain, now);
      }
      // Subtle jungle woodblock tick on offbeats
      if (idx % 2 === 1) {
        this.playTone(idx % 4 === 1 ? 920 : 1140, 'sine', 0.035, 0.08, this.bgmGain, now);
      }
    }, 185);
  }

  stopMusic(): void {
    if (!this.bgmRunning) return;
    this.bgmRunning = false;
    clearInterval(this.bgmTimer);
  }

  playEvent(event: GameEventType, victory = false): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (event === 'jump') {
      // Skateboard ollie pop + cheerful upward sweep
      this.playSweep(240, 580, 'triangle', 0.16, 0.32, now);
      this.playTone(150, 'square', 0.04, 0.14, this.masterGain, now);
    } else if (event === 'slide') {
      // Smooth aero slide whoosh
      this.playSweep(420, 170, 'sine', 0.22, 0.25, now);
    } else if (event === 'egg') {
      this.playTone(784, 'sine', 0.09, 0.26, this.masterGain, now);
      this.playTone(1046.5, 'sine', 0.11, 0.22, this.masterGain, now + 0.05);
    } else if (event === 'golden_egg') {
      // Sparkling 3-note golden chime
      this.playTone(880, 'triangle', 0.1, 0.28, this.masterGain, now);
      this.playTone(1174.66, 'triangle', 0.1, 0.28, this.masterGain, now + 0.06);
      this.playTone(1567.98, 'triangle', 0.18, 0.3, this.masterGain, now + 0.12);
    } else if (event === 'powerup') {
      if (victory) {
        // Victory fanfare at 500m Finish Gate!
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((f, i) =>
          this.playTone(f, 'triangle', i === 3 ? 0.45 : 0.14, 0.34, this.masterGain!, now + i * 0.11),
        );
      } else {
        this.playSweep(440, 980, 'triangle', 0.26, 0.3, now);
      }
    } else if (event === 'roar') {
      // Duck BGM briefly so T-Rex roar stands out
      this.duckBgm(0.9);
      this.playSweep(190, 62, 'sawtooth', 0.65, 0.34, now);
      this.playSweep(135, 48, 'triangle', 0.72, 0.38, now + 0.05);
    } else if (event === 'stumble') {
      this.duckBgm(0.6);
      this.playSweep(180, 75, 'sawtooth', 0.28, 0.32, now);
    } else if (event === 'shield_break') {
      this.playSweep(920, 310, 'triangle', 0.22, 0.28, now);
    } else if (event === 'caught') {
      this.duckBgm(1.0);
      this.playTone(392, 'triangle', 0.16, 0.26, this.masterGain, now);
      this.playTone(329.63, 'triangle', 0.18, 0.26, this.masterGain, now + 0.14);
      this.playTone(261.63, 'triangle', 0.32, 0.28, this.masterGain, now + 0.28);
    }
  }

  private duckBgm(seconds: number): void {
    if (!this.bgmGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.bgmGain.gain.cancelScheduledValues(now);
    this.bgmGain.gain.setTargetAtTime(0.06, now, 0.04);
    this.bgmGain.gain.setTargetAtTime(0.22, now + seconds, 0.18);
  }

  private playTone(
    freq: number,
    type: OscillatorType,
    duration: number,
    volume: number,
    dest: AudioNode,
    startTime: number,
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playSweep(
    fromFreq: number,
    toFreq: number,
    type: OscillatorType,
    duration: number,
    volume: number,
    startTime: number,
  ): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(fromFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, toFreq), startTime + duration);
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }
}
