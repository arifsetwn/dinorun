export interface StoryBeat {
  id: 'discover' | 'roar' | 'chase';
  bg: string;
  speaker: 'Raka' | 'T-Rex';
  line: string;
  sfxLabel: string;
  durationMs: number;
}

export const INTRO_STORY_BEATS: StoryBeat[] = [
  {
    id: 'discover',
    bg: '/story/01-telur-emas.jpg',
    speaker: 'Raka',
    line: '“Wah! Gara-gara main skateboard terlalu jauh, aku masuk Hutan Purba… eh, ada Telur Emas berkilau!”',
    sfxLabel: '✨ KILAU~ ✨',
    durationMs: 4000,
  },
  {
    id: 'roar',
    bg: '/story/02-trex-bangun.jpg',
    speaker: 'T-Rex',
    line: '“ROAAAR!! Hei anak skateboard berhelm kuning! Jangan sentuh Telur Emasku!”',
    sfxLabel: '💥 ROAAAR!! 💥',
    durationMs: 4000,
  },
  {
    id: 'chase',
    bg: '/story/02-trex-bangun.jpg',
    speaker: 'Raka',
    line: '“WADUH! T-Rex raksasa mengejar!! Putar setir HP untuk belok, sentak ke atas untuk OLLIE, dan kabur!!”',
    sfxLabel: '🛹 WUSH!! 💨',
    durationMs: 3600,
  },
];

export class IntroStoryPlayer {
  private overlay: HTMLElement;
  private stageEl: HTMLElement;
  private bgEl: HTMLImageElement;
  private zzzEl: HTMLElement;
  private speakerEl: HTMLElement;
  private lineEl: HTMLElement;
  private sfxEl: HTMLElement;
  private progressEl: HTMLElement;
  private nextBtn: HTMLButtonElement;
  private skipBtn: HTMLButtonElement;

  private active = false;
  private index = 0;
  private timer = 0;
  private onComplete: (() => void) | null = null;

  constructor() {
    this.overlay = document.getElementById('storyOverlay')!;
    this.stageEl = document.getElementById('storyStage')!;
    this.bgEl = document.getElementById('storyBg') as HTMLImageElement;
    this.zzzEl = document.getElementById('storyZzz')!;
    this.speakerEl = document.getElementById('storySpeaker')!;
    this.lineEl = document.getElementById('storyLine')!;
    this.sfxEl = document.getElementById('storySfx')!;
    this.progressEl = document.getElementById('storyProgress')!;
    this.nextBtn = document.getElementById('storyNextBtn') as HTMLButtonElement;
    this.skipBtn = document.getElementById('storySkipBtn') as HTMLButtonElement;

    this.nextBtn.onclick = () => this.advance();
    this.skipBtn.onclick = () => this.finish();
  }

  get isPlaying(): boolean {
    return this.active;
  }

  play(onComplete: () => void): void {
    this.onComplete = onComplete;
    this.active = true;
    this.index = 0;
    this.overlay.classList.remove('hidden');
    this.showBeat(0);
  }

  advance(): void {
    if (!this.active) return;
    clearTimeout(this.timer);
    if (this.index + 1 < INTRO_STORY_BEATS.length) {
      this.index += 1;
      this.showBeat(this.index);
    } else {
      this.finish();
    }
  }

  finish(): void {
    if (!this.active) return;
    clearTimeout(this.timer);
    this.active = false;
    this.overlay.classList.add('hidden');
    const cb = this.onComplete;
    this.onComplete = null;
    cb?.();
  }

  private showBeat(idx: number): void {
    const beat = INTRO_STORY_BEATS[idx];
    this.stageEl.className = 'story-stage';
    void this.stageEl.offsetWidth;
    this.stageEl.classList.add(`beat-${beat.id}`);

    this.bgEl.src = beat.bg;
    this.zzzEl.classList.toggle('hidden', beat.id !== 'discover');

    this.speakerEl.textContent = beat.speaker;
    this.speakerEl.dataset.speaker = beat.speaker === 'T-Rex' ? 'trex' : 'bimo';
    this.lineEl.textContent = beat.line;
    this.sfxEl.textContent = beat.sfxLabel;

    this.nextBtn.textContent =
      idx + 1 < INTRO_STORY_BEATS.length ? 'Lanjut ▶' : 'Mulai Meluncur! 🛹';

    this.progressEl.innerHTML = INTRO_STORY_BEATS.map(
      (_, i) =>
        `<span class="story-dot ${i === idx ? 'active' : i < idx ? 'done' : ''}"></span>`,
    ).join('');

    this.timer = window.setTimeout(() => this.advance(), beat.durationMs);
  }
}
