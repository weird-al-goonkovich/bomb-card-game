const STORAGE_MUTE_KEY = 'bomb_sfx_muted';

class RetroSfxEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  constructor() {
    try {
      this.muted = localStorage.getItem(STORAGE_MUTE_KEY) === 'true';
    } catch {
      this.muted = false;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(val: boolean): void {
    this.muted = val;
    try {
      localStorage.setItem(STORAGE_MUTE_KEY, String(val));
    } catch {
      // ignore
    }
  }

  private getCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'square',
    gainPeak = 0.08,
    delay = 0,
    endFreq?: number
  ): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, endFreq),
        now + duration
      );
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private noise(duration: number, gainPeak = 0.12, delay = 0): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  public hoverTick(): void {
    this.tone(720, 0.035, 'square', 0.03, 0, 880);
  }

  public snapPlay(): void {
    this.tone(240, 0.08, 'triangle', 0.1, 0, 520);
    this.tone(520, 0.05, 'square', 0.05, 0.04, 660);
  }

  public dealWhoosh(): void {
    this.noise(0.08, 0.05);
    this.tone(320, 0.09, 'triangle', 0.05, 0, 180);
  }

  public mirrorPing(): void {
    this.tone(880, 0.09, 'square', 0.08, 0, 1320);
    this.tone(1320, 0.14, 'square', 0.06, 0.07, 1760);
  }

  public packTearFanfare(): void {
    this.noise(0.14, 0.1);
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.tone(n, 0.16, 'square', 0.07, 0.12 + i * 0.08);
    });
  }

  public exileShatter(): void {
    this.noise(0.18, 0.11);
    this.tone(600, 0.12, 'sawtooth', 0.08, 0, 140);
    this.tone(300, 0.15, 'square', 0.06, 0.08, 70);
  }

  public countdownTick(): void {
    this.tone(960, 0.045, 'square', 0.045);
  }

  public bombExplosion(): void {
    this.noise(0.45, 0.22);
    this.tone(140, 0.42, 'sawtooth', 0.16, 0, 32);
    this.tone(85, 0.48, 'square', 0.14, 0.05, 24);
  }

  public powerUpPop(): void {
    this.tone(587.33, 0.07, 'square', 0.06, 0, 880);
    this.tone(880, 0.1, 'square', 0.06, 0.06, 1174.66);
  }
}

export const sfx = new RetroSfxEngine();
