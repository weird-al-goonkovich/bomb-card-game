const KEY_MASTER = 'bomb_vol_master';
const KEY_MUSIC = 'bomb_vol_music';
const KEY_SFX = 'bomb_vol_sfx';
const KEY_MUTED = 'bomb_sfx_muted';

export type MusicMode = 'OFF' | 'LOBBY' | 'TABLE';

export interface MixerSettings {
  master: number; // 0..100
  music: number; // 0..100
  sfx: number; // 0..100
  muted: boolean;
}

function readNum(key: string, fallback: number): number {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const n = Number(raw);
    return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : fallback;
  } catch {
    return fallback;
  }
}

class AdaptiveAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private tensionGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private settings: MixerSettings = {
    master: readNum(KEY_MASTER, 75),
    music: readNum(KEY_MUSIC, 55),
    sfx: readNum(KEY_SFX, 85),
    muted: (() => {
      try {
        return localStorage.getItem(KEY_MUTED) === 'true';
      } catch {
        return false;
      }
    })(),
  };

  private musicMode: MusicMode = 'OFF';
  private tensionActive = false;
  private stepIndex = 0;
  private seqTimer: number | null = null;
  private lastHoverAt = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      const unlock = () => {
        this.ensureContext();
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('keydown', unlock);
      };
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });

      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden) {
          this.ctx.suspend().catch(() => {});
        } else if (!this.settings.muted) {
          this.ctx.resume().catch(() => {});
        }
      });
    }
  }

  public getSettings(): MixerSettings {
    return { ...this.settings };
  }

  public updateSettings(patch: Partial<MixerSettings>): MixerSettings {
    this.settings = { ...this.settings, ...patch };
    try {
      localStorage.setItem(KEY_MASTER, String(this.settings.master));
      localStorage.setItem(KEY_MUSIC, String(this.settings.music));
      localStorage.setItem(KEY_SFX, String(this.settings.sfx));
      localStorage.setItem(KEY_MUTED, String(this.settings.muted));
    } catch {
      // ignore
    }
    this.applyGains();
    return this.getSettings();
  }

  public isMuted(): boolean {
    return this.settings.muted;
  }

  public setMuted(val: boolean): void {
    this.updateSettings({ muted: val });
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.tensionGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.musicGain.connect(this.masterGain);
      this.tensionGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applyGains();
    }
    if (this.ctx.state === 'suspended' && !document.hidden) {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private applyGains(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.tensionGain || !this.sfxGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const m = this.settings.muted ? 0 : this.settings.master / 100;
    const mus = (this.settings.music / 100) * 0.32;
    const sx = (this.settings.sfx / 100) * 0.75;

    this.masterGain.gain.setTargetAtTime(m, now, 0.03);
    this.musicGain.gain.setTargetAtTime(mus, now, 0.08);
    this.tensionGain.gain.setTargetAtTime(
      this.tensionActive ? mus * 1.1 : 0.0001,
      now,
      0.18
    );
    this.sfxGain.gain.setTargetAtTime(sx, now, 0.02);
  }

  // ==================== ADAPTIVE PROCEDURAL MUSIC ====================
  public setMusicMode(mode: MusicMode): void {
    if (this.musicMode === mode) return;
    this.musicMode = mode;
    if (this.seqTimer !== null) {
      window.clearInterval(this.seqTimer);
      this.seqTimer = null;
    }
    if (mode === 'OFF' || typeof window === 'undefined') return;

    this.stepIndex = 0;
    const intervalMs = mode === 'LOBBY' ? 153 : 138; // ~98 BPM lobby, ~108 BPM Balatro groove
    this.seqTimer = window.setInterval(() => this.tickMusic(), intervalMs);
  }

  public setTension(active: boolean): void {
    if (this.tensionActive === active) return;
    this.tensionActive = active;
    this.applyGains();
  }

  private tickMusic(): void {
    if (this.settings.muted || this.settings.music <= 0 || document.hidden) return;
    if (!this.ctx || this.ctx.state !== 'running' || !this.musicGain || !this.tensionGain) {
      return;
    }
    const step = this.stepIndex++ % 32;
    const now = this.ctx.currentTime;

    if (this.musicMode === 'LOBBY') {
      // Laid-back retro synth groove (Am7 - Fmaj7 - Dm7 - E7)
      const chords = [
        [220, 261.63, 329.63],
        [174.61, 220, 261.63],
        [146.83, 174.61, 220],
        [164.81, 207.65, 246.94],
      ];
      const chord = chords[Math.floor(step / 8)];
      if (step % 8 === 0) {
        chord.forEach((f) => this.musicNote(f, 0.95, 'triangle', 0.14, now, this.musicGain!));
      }
      if (step % 2 === 0) {
        const arp = chord[(step / 2) % chord.length] * 2;
        this.musicNote(arp, 0.14, 'square', 0.045, now, this.musicGain!);
      }
      if (step % 4 === 0) {
        this.musicNote(chord[0] / 2, 0.18, 'sine', 0.16, now, this.musicGain!);
      }
      return;
    }

    // MAIN TABLE LOOP: Hypnotic Balatro-inspired minor groove (Cm - Ab - Fm - G7)
    const bassLine = [
      65.41, 0, 65.41, 77.78, 98.0, 0, 77.78, 0,
      51.91, 0, 51.91, 65.41, 77.78, 0, 65.41, 0,
      43.65, 0, 43.65, 51.91, 65.41, 0, 51.91, 0,
      49.0, 0, 61.74, 73.42, 98.0, 0, 73.42, 0,
    ];
    const leadMotif = [
      523.25, 0, 622.25, 0, 587.33, 523.25, 0, 392.0,
      415.3, 0, 523.25, 0, 622.25, 0, 523.25, 0,
      349.23, 0, 415.3, 523.25, 0, 466.16, 415.3, 0,
      392.0, 0, 493.88, 0, 587.33, 0, 493.88, 0,
    ];

    const bf = bassLine[step];
    if (bf > 0) {
      this.musicNote(bf, 0.22, 'triangle', 0.24, now, this.musicGain);
    }
    const lf = leadMotif[step];
    if (lf > 0) {
      this.musicNote(lf, 0.16, 'square', 0.055, now, this.musicGain);
    }
    // Warm pad on downbeats
    if (step % 8 === 0) {
      const root = bassLine[step] * 4;
      this.musicNote(root, 1.0, 'sawtooth', 0.035, now, this.musicGain, 700);
      this.musicNote(root * 1.189, 1.0, 'sawtooth', 0.03, now, this.musicGain, 700);
    }

    // Dynamic Tension Layer (16th-note driving pulse bass + ticking hi-hat)
    if (this.tensionActive) {
      const tFreq = (bassLine[step] || 65.41) * 2;
      this.musicNote(tFreq, 0.08, 'sawtooth', 0.12, now, this.tensionGain, 900);
      if (step % 2 === 1) {
        this.noiseBurst(0.03, 0.07, 0, this.tensionGain, 4500);
      }
    }
  }

  private musicNote(
    freq: number,
    dur: number,
    type: OscillatorType,
    peak: number,
    when: number,
    dest: GainNode,
    lowpassHz?: number
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, when);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(peak, when + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    if (lowpassHz) {
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(lowpassHz, when);
      osc.connect(flt);
      flt.connect(g);
    } else {
      osc.connect(g);
    }
    g.connect(dest);
    osc.start(when);
    osc.stop(when + dur + 0.02);
  }

  // ==================== BALATRO ESCALATING PITCH & LAYERED SFX ====================
  private pitchShift(baseFreq: number, step: number): number {
    return baseFreq * Math.pow(2, Math.min(18, Math.max(-12, step)) / 12);
  }

  private sfxTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'square',
    gainPeak = 0.14,
    delay = 0,
    endFreq?: number
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.settings.muted) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, endFreq),
        now + duration
      );
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private noiseBurst(
    duration: number,
    gainPeak = 0.16,
    delay = 0,
    dest?: GainNode,
    highpassHz = 600
  ): void {
    const ctx = this.ensureContext();
    const target = dest ?? this.sfxGain;
    if (!ctx || !target || this.settings.muted) return;
    const now = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    const flt = ctx.createBiquadFilter();
    flt.type = 'highpass';
    flt.frequency.setValueAtTime(highpassHz, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(gainPeak, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(flt);
    flt.connect(g);
    g.connect(target);
    src.start(now);
  }

  // Tactile Card Foley
  public hoverTick(): void {
    const now = Date.now();
    if (now - this.lastHoverAt < 55) return;
    this.lastHoverAt = now;
    this.sfxTone(780, 0.03, 'square', 0.04, 0, 960);
  }

  public dragPickup(): void {
    this.noiseBurst(0.045, 0.06, 0, undefined, 1400);
    this.sfxTone(320, 0.06, 'triangle', 0.1, 0, 560);
  }

  public reorderClick(): void {
    this.sfxTone(620, 0.035, 'square', 0.07, 0, 740);
  }

  public snapPlay(chainStep = 0): void {
    this.noiseBurst(0.055, 0.12, 0, undefined, 400);
    this.sfxTone(this.pitchShift(220, chainStep), 0.09, 'triangle', 0.18, 0, this.pitchShift(110, chainStep));
    this.sfxTone(this.pitchShift(520, chainStep), 0.06, 'square', 0.08, 0.02, this.pitchShift(680, chainStep));
  }

  public snapCancel(): void {
    this.sfxTone(240, 0.08, 'sawtooth', 0.1, 0, 150);
    this.sfxTone(170, 0.09, 'square', 0.08, 0.05, 110);
  }

  public dealWhoosh(step = 0): void {
    this.noiseBurst(0.075, 0.07, 0, undefined, 1200);
    this.sfxTone(this.pitchShift(340, step), 0.08, 'triangle', 0.08, 0, this.pitchShift(220, step));
  }

  public shuffleRiffle(): void {
    for (let i = 0; i < 6; i++) {
      this.noiseBurst(0.03, 0.07, i * 0.042, undefined, 1600);
      this.sfxTone(this.pitchShift(420, i), 0.03, 'square', 0.04, i * 0.042);
    }
  }

  // Signature Event SFX
  public mirrorPing(chainStep = 0): void {
    const f1 = this.pitchShift(880, chainStep);
    const f2 = this.pitchShift(1320, chainStep);
    this.sfxTone(f1, 0.11, 'square', 0.12, 0, f2);
    this.sfxTone(f2, 0.16, 'triangle', 0.12, 0.07, f2 * 1.25);
  }

  public disableZap(chainStep = 0): void {
    this.sfxTone(this.pitchShift(660, chainStep), 0.16, 'sawtooth', 0.14, 0, 140);
    this.noiseBurst(0.1, 0.1, 0.02, undefined, 900);
  }

  public defuseChime(): void {
    this.noiseBurst(0.14, 0.1, 0, undefined, 2400);
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((n, i) => this.sfxTone(n, 0.15, 'triangle', 0.14, 0.1 + i * 0.07));
  }

  public reverseRewind(): void {
    this.sfxTone(780, 0.14, 'sawtooth', 0.12, 0, 260);
    this.sfxTone(260, 0.16, 'square', 0.1, 0.12, 820);
  }

  public packTearFanfare(): void {
    this.noiseBurst(0.18, 0.16, 0, undefined, 1800);
    // Shimmering major-7th arpeggio swell (Cmaj7 -> Gmaj7)
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5];
    notes.forEach((n, i) => {
      this.sfxTone(n, 0.22, 'square', 0.09, 0.12 + i * 0.065);
      this.sfxTone(n * 0.5, 0.24, 'triangle', 0.08, 0.12 + i * 0.065);
    });
  }

  public powerUpSelectChime(): void {
    // Distinct rising synth chime when selecting a pack Power-Up
    this.sfxTone(587.33, 0.08, 'triangle', 0.11, 0, 783.99);
    this.sfxTone(880, 0.12, 'square', 0.08, 0.055, 1174.66);
  }

  public powerUpEquipFanfare(): void {
    // Celebratory 4-note rising equip fanfare
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.sfxTone(n, 0.18, 'square', 0.1, i * 0.055);
      this.sfxTone(n * 0.5, 0.2, 'triangle', 0.09, i * 0.055);
    });
  }

  // v4.1 Signature Power-Up Edition SFX Stingers
  public editionHolofoilSfx(): void {
    // Crisp shimmering high-octave arpeggio chime
    const notes = [1046.5, 1318.5, 1567.98, 2093.0];
    notes.forEach((n, i) => {
      this.sfxTone(n, 0.12, 'triangle', 0.09, i * 0.04, n * 1.06);
    });
  }

  public editionNegativeSfx(): void {
    // Balatro-inspired reversed/pitched-up eerie bass-to-sparkle warp sweep
    this.sfxTone(110, 0.24, 'sawtooth', 0.12, 0, 520);
    this.sfxTone(220, 0.22, 'triangle', 0.1, 0.08, 1320);
    this.sfxTone(1760, 0.14, 'square', 0.06, 0.2, 2093);
  }

  public editionPolychromeSfx(): void {
    // Bright rising harmonic chord shimmer
    const chord = [587.33, 739.99, 880, 1174.66, 1479.98];
    chord.forEach((n, i) => {
      this.sfxTone(n, 0.22, 'square', 0.075, i * 0.035, n * 1.12);
    });
  }

  public editionMonochromeSfx(): void {
    // Punchy mechanical typewriter / noir synth double-chime
    this.noiseBurst(0.035, 0.11, 0, undefined, 2200);
    this.sfxTone(440, 0.09, 'square', 0.11, 0, 440);
    this.noiseBurst(0.035, 0.11, 0.09, undefined, 2400);
    this.sfxTone(659.25, 0.13, 'square', 0.12, 0.09, 880);
  }

  public playEditionSfx(
    edition?: 'BASE' | 'HOLOFOIL' | 'NEGATIVE' | 'POLYCHROME' | 'MONOCHROME'
  ): void {
    if (edition === 'HOLOFOIL') this.editionHolofoilSfx();
    else if (edition === 'NEGATIVE') this.editionNegativeSfx();
    else if (edition === 'POLYCHROME') this.editionPolychromeSfx();
    else if (edition === 'MONOCHROME') this.editionMonochromeSfx();
  }

  public exileShatter(): void {
    this.noiseBurst(0.22, 0.16, 0, undefined, 2600);
    this.sfxTone(1200, 0.1, 'square', 0.1, 0, 320);
    this.sfxTone(740, 0.14, 'sawtooth', 0.1, 0.06, 120);
  }

  public countdownTick(): void {
    this.sfxTone(980, 0.045, 'square', 0.07);
  }

  public bombExplosion(chainStep = 0): void {
    this.noiseBurst(0.55, 0.28, 0, undefined, 180);
    this.sfxTone(this.pitchShift(150, chainStep), 0.48, 'sawtooth', 0.22, 0, 28);
    this.sfxTone(82, 0.52, 'square', 0.18, 0.04, 22);
  }

  public powerUpPop(chainStep = 0): void {
    this.sfxTone(this.pitchShift(587.33, chainStep), 0.08, 'square', 0.1, 0, this.pitchShift(880, chainStep));
    this.sfxTone(this.pitchShift(880, chainStep), 0.12, 'triangle', 0.1, 0.06, this.pitchShift(1174.66, chainStep));
  }

  public victoryJingle(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const delays = [0, 0.1, 0.2, 0.3, 0.45, 0.55];
    notes.forEach((n, i) => this.sfxTone(n, 0.2, 'square', 0.11, delays[i]));
  }
}

export const audioEngine = new AdaptiveAudioEngine();
