"use client";

/**
 * 100% procedural Web Audio API sound effects engine (zero external audio files).
 * Covers: comment pop, registered stamp chime, like sparkle, follow VIP arpeggio,
 * gift trophy-rain fanfare, and quota 100% celebration.
 */
class SpmbAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private volume = 0.7;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
  }

  private playTone(
    freq: number,
    startOffset: number,
    duration: number,
    type: OscillatorType,
    peakGain: number,
    slideToFreq?: number
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.enabled) return;

    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideToFreq) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, slideToFreq),
        now + duration
      );
    }

    const scaledGain = Math.max(0.0001, peakGain * this.volume);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(scaledGain, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /** Playful bubble pop when a student comment arrives */
  public playCommentPop(): void {
    if (!this.enabled) return;
    this.playTone(360, 0, 0.09, "sine", 0.24, 680);
    this.playTone(720, 0.05, 0.08, "triangle", 0.14, 920);
  }

  /** Crisp approval stamp thud + cheerful chime when stamped TERDAFTAR! */
  public playStampChime(): void {
    if (!this.enabled) return;
    // Soft rubber stamp thud
    this.playTone(170, 0, 0.07, "triangle", 0.26, 75);
    // Bright C-E-G chime
    this.playTone(523.25, 0.05, 0.16, "sine", 0.2);
    this.playTone(659.25, 0.11, 0.18, "sine", 0.2);
    this.playTone(783.99, 0.17, 0.25, "triangle", 0.22);
  }

  /** Shimmering sparkle glissando for Likes */
  public playLikeSparkle(): void {
    if (!this.enabled) return;
    const notes = [880, 1174.66, 1318.51, 1567.98];
    notes.forEach((n, i) => {
      this.playTone(n, i * 0.04, 0.14, "sine", 0.12);
    });
  }

  /** Golden VIP rising arpeggio for Follow (Jalur Prestasi VIP) */
  public playFollowArpeggio(): void {
    if (!this.enabled) return;
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51];
    notes.forEach((n, i) => {
      this.playTone(n, i * 0.065, 0.28, "triangle", 0.22);
      this.playTone(n * 2, i * 0.065, 0.18, "sine", 0.08);
    });
  }

  /** Triumphant brass-like fanfare + golden coin shimmer for Gift (Trophy Rain) */
  public playGiftFanfare(): void {
    if (!this.enabled) return;
    // Fanfare motif: G4 -> C5 -> E5 -> G5 -> E5 -> C6
    const melody: Array<[number, number, number]> = [
      [392.0, 0.0, 0.13],
      [523.25, 0.11, 0.13],
      [659.25, 0.22, 0.13],
      [783.99, 0.33, 0.22],
      [659.25, 0.5, 0.12],
      [1046.5, 0.61, 0.48],
    ];
    for (const [freq, offset, dur] of melody) {
      this.playTone(freq, offset, dur, "sawtooth", 0.11);
      this.playTone(freq, offset, dur, "triangle", 0.18);
    }
    // Coin / trophy sparkle shower
    const sparkles = [1318.51, 1567.98, 1760, 2093, 1567.98, 2093];
    sparkles.forEach((freq, i) => {
      this.playTone(freq, 0.45 + i * 0.07, 0.16, "sine", 0.09);
    });
  }

  /** Celebratory burst when a major reaches 100% quota */
  public playQuotaCelebration(): void {
    if (!this.enabled) return;
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    chord.forEach((freq, i) => {
      this.playTone(freq, i * 0.05, 0.45, "triangle", 0.18);
    });
  }

  /** Magical sparkle transformation chime when uniform swaps to SMK Putih Abu-Abu! */
  public playUniformTransform(): void {
    if (!this.enabled) return;
    // Shimmering ascending crystal harp + triumphant sparkle chord
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093.0];
    notes.forEach((freq, i) => {
      this.playTone(freq, i * 0.045, 0.28, "sine", 0.16);
      this.playTone(freq * 0.5, i * 0.045, 0.22, "triangle", 0.09);
    });
  }

  /** Short cartoon fail buzzer when stamped DITOLAK! */
  public playRejectBuzzer(): void {
    if (!this.enabled) return;
    this.playTone(250, 0, 0.14, "sawtooth", 0.16, 175);
    this.playTone(185, 0.12, 0.22, "sawtooth", 0.17, 110);
  }

  /** Hilarious cartoon KICK impact (POW thud + spring boing + Team-Rocket slide whistle!) */
  public playCartoonKick(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    // 1. Punchy kick impact thud
    this.playTone(190, 0, 0.11, "triangle", 0.36, 42);
    this.playTone(120, 0, 0.13, "sawtooth", 0.18, 38);

    // Short noise burst for slap/POW crack
    const bufferSize = Math.floor(ctx.sampleRate * 0.08);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.24 * this.volume, ctx.currentTime);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
    noise.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start();

    // 2. Cartoon spring BOING
    this.playTone(210, 0.04, 0.14, "sine", 0.22, 620);
    this.playTone(580, 0.16, 0.12, "sine", 0.16, 310);

    // 3. Flying away cartoon slide whistle (whoosh up into the sky!)
    this.playTone(420, 0.14, 0.42, "sine", 0.2, 1950);
    this.playTone(1950, 0.54, 0.32, "sine", 0.11, 520);
  }
}

export const audioEngine = new SpmbAudioEngine();
