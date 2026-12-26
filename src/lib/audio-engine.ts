"use client";

/**
 * 100% procedural Web Audio API sound effects + copyright-free Chill Lo-Fi BGM engine
 * (zero external audio files).
 * Covers: comment pop, registered stamp chime, like sparkle, follow VIP arpeggio,
 * gift trophy-rain fanfare, quota 100% celebration, uniform transform, cartoon kick,
 * and a cozy 88 BPM 64-step Lo-Fi electric-piano + kalimba background loop with TTS auto-ducking.
 */

// 8-bar chill jazz-pop progression (Fmaj7 -> Em7 -> Dm7 -> G7 -> Cmaj7)
const BGM_CHORDS: number[][] = [
  [174.61, 220.0, 261.63, 329.63], // Bar 1: Fmaj7
  [174.61, 220.0, 261.63, 329.63], // Bar 2: Fmaj7
  [164.81, 196.0, 246.94, 293.66], // Bar 3: Em7
  [164.81, 196.0, 246.94, 293.66], // Bar 4: Em7
  [146.83, 174.61, 220.0, 261.63], // Bar 5: Dm7
  [146.83, 174.61, 220.0, 261.63], // Bar 6: Dm7
  [196.0, 246.94, 293.66, 349.23], // Bar 7: G7
  [130.81, 196.0, 246.94, 329.63], // Bar 8: Cmaj7
];

const BGM_BASS_ROOTS = [
  87.31, // F2
  87.31, // F2
  82.41, // E2
  82.41, // E2
  73.42, // D2
  73.42, // D2
  98.0, // G2
  65.41, // C2
];

// Gentle, spacious 64-step (eighth-note) chill kalimba melody (Hz or 0 for rest)
const BGM_MELODY: number[] = [
  // Bar 1 (Fmaj7)
  523.25, 0, 659.25, 0, 587.33, 523.25, 0, 440.0,
  // Bar 2 (Fmaj7)
  0, 0, 523.25, 0, 659.25, 0, 0, 0,
  // Bar 3 (Em7)
  587.33, 0, 493.88, 0, 523.25, 493.88, 0, 392.0,
  // Bar 4 (Em7)
  0, 0, 440.0, 493.88, 587.33, 0, 0, 0,
  // Bar 5 (Dm7)
  523.25, 0, 440.0, 0, 587.33, 523.25, 0, 349.23,
  // Bar 6 (Dm7)
  0, 0, 440.0, 0, 523.25, 0, 587.33, 0,
  // Bar 7 (G7)
  659.25, 0, 587.33, 0, 493.88, 0, 587.33, 0,
  // Bar 8 (Cmaj7)
  523.25, 0, 0, 392.0, 493.88, 0, 0, 0,
];

class SpmbAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private volume = 0.7;

  // Chill BGM synthesizer state
  private bgmEnabled = false;
  private bgmVolume = 0.4;
  private bgmDucked = false;
  private bgmMasterGain: GainNode | null = null;
  private bgmDuckGain: GainNode | null = null;
  private bgmFilter: BiquadFilterNode | null = null;
  private bgmHatBuffer: AudioBuffer | null = null;
  private bgmTimer: ReturnType<typeof setInterval> | null = null;
  private bgmNextNoteTime = 0;
  private bgmStep = 0;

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

  private ensureBgmBus(ctx: AudioContext): BiquadFilterNode {
    if (!this.bgmFilter || !this.bgmDuckGain || !this.bgmMasterGain) {
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1950, ctx.currentTime);
      filter.Q.setValueAtTime(0.7, ctx.currentTime);

      const duckGain = ctx.createGain();
      duckGain.gain.setValueAtTime(this.bgmDucked ? 0.35 : 1.0, ctx.currentTime);

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(this.bgmVolume * 0.65, ctx.currentTime);

      filter.connect(duckGain);
      duckGain.connect(masterGain);
      masterGain.connect(ctx.destination);

      this.bgmFilter = filter;
      this.bgmDuckGain = duckGain;
      this.bgmMasterGain = masterGain;

      // Tiny soft noise buffer for gentle lo-fi brush hi-hat
      const len = Math.floor(ctx.sampleRate * 0.045);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
      }
      this.bgmHatBuffer = buf;
    }
    return this.bgmFilter;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && this.bgmEnabled && !this.bgmTimer) {
      this.startBgmLoop();
    }
  }

  public isAudioUnlocked(): boolean {
    return this.ctx !== null && this.ctx.state === "running";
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

  public setBgmEnabled(enabled: boolean): void {
    this.bgmEnabled = enabled;
    if (enabled) {
      this.startBgmLoop();
    } else {
      this.stopBgmLoop();
    }
  }

  public isBgmEnabled(): boolean {
    return this.bgmEnabled;
  }

  public setBgmVolume(v: number): void {
    this.bgmVolume = Math.max(0, Math.min(1, v));
    if (this.ctx && this.bgmMasterGain) {
      this.bgmMasterGain.gain.setTargetAtTime(
        this.bgmVolume * 0.65,
        this.ctx.currentTime,
        0.08
      );
    }
  }

  /** Smoothly lowers BGM volume while TTS is speaking, then gently brings it back up */
  public setBgmDucked(ducked: boolean): void {
    this.bgmDucked = ducked;
    if (this.ctx && this.bgmDuckGain) {
      this.bgmDuckGain.gain.setTargetAtTime(
        ducked ? 0.34 : 1.0,
        this.ctx.currentTime,
        ducked ? 0.12 : 0.35
      );
    }
  }

  private startBgmLoop(): void {
    if (typeof window === "undefined") return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.ensureBgmBus(ctx);
    if (this.bgmMasterGain) {
      this.bgmMasterGain.gain.setTargetAtTime(
        this.bgmVolume * 0.65,
        ctx.currentTime,
        0.15
      );
    }
    if (this.bgmTimer) return;

    this.bgmNextNoteTime = ctx.currentTime + 0.08;
    const stepDuration = 60 / 88 / 2; // 88 BPM eighth-note (~0.341s)

    this.bgmTimer = setInterval(() => {
      if (!this.bgmEnabled || !this.ctx) return;
      if (this.ctx.state !== "running") return;

      // Catch up cleanly if tab was backgrounded
      if (this.bgmNextNoteTime < this.ctx.currentTime - 0.5) {
        this.bgmNextNoteTime = this.ctx.currentTime + 0.05;
      }

      while (this.bgmNextNoteTime < this.ctx.currentTime + 0.25) {
        this.scheduleBgmStep(this.ctx, this.bgmStep, this.bgmNextNoteTime, stepDuration);
        this.bgmNextNoteTime += stepDuration;
        this.bgmStep = (this.bgmStep + 1) % 64;
      }
    }, 80);
  }

  private stopBgmLoop(): void {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (this.ctx && this.bgmMasterGain) {
      this.bgmMasterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.12);
    }
  }

  private scheduleBgmStep(
    ctx: AudioContext,
    step: number,
    time: number,
    stepDur: number
  ): void {
    const bus = this.ensureBgmBus(ctx);
    const barIdx = Math.floor(step / 8);
    const beatStep = step % 8;

    // 1. Warm Rhodes Electric Piano Pad on beat 1 of each bar (and gentle re-voicing on beat 3.5 of even bars)
    if (beatStep === 0 || (barIdx % 2 === 1 && beatStep === 6)) {
      const chord = BGM_CHORDS[barIdx];
      const dur = beatStep === 0 ? stepDur * 7.6 : stepDur * 2.2;
      for (let i = 0; i < chord.length; i++) {
        const freq = chord[i];
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = i === 0 ? "sine" : "triangle";
        osc.frequency.setValueAtTime(freq, time);
        osc.detune.setValueAtTime(i % 2 === 0 ? -3 : 3, time);

        const peak = beatStep === 0 ? 0.055 : 0.032;
        g.gain.setValueAtTime(0.0001, time);
        g.gain.linearRampToValueAtTime(peak, time + 0.06);
        g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

        osc.connect(g);
        g.connect(bus);
        osc.start(time);
        osc.stop(time + dur + 0.04);
      }
    }

    // 2. Soft Mellow Sub-Bass on beats 1 and 3 (steps 0 and 4)
    if (beatStep === 0 || beatStep === 4) {
      const root = BGM_BASS_ROOTS[barIdx];
      const freq = beatStep === 0 ? root : root * 1.498; // Root then soft fifth
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, time);

      const dur = stepDur * 3.4;
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(beatStep === 0 ? 0.14 : 0.095, time + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

      osc.connect(g);
      g.connect(bus);
      osc.start(time);
      osc.stop(time + dur + 0.03);
    }

    // 3. Cozy Plucked Kalimba / Bell Melody
    const melFreq = BGM_MELODY[step];
    if (melFreq > 0) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(melFreq, time);

      const dur = stepDur * 2.1;
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(0.072, time + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

      osc.connect(g);
      g.connect(bus);
      osc.start(time);
      osc.stop(time + dur + 0.03);
    }

    // 4. Ultra-Soft Lo-Fi Warm Kick (beat 1 & gentle syncopation on beat 3.5)
    if (beatStep === 0 || beatStep === 5) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(105, time);
      osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);

      const peak = beatStep === 0 ? 0.13 : 0.075;
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(peak, time + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);

      osc.connect(g);
      g.connect(bus);
      osc.start(time);
      osc.stop(time + 0.16);
    }

    // 5. Whisper-Soft Brushed Lo-Fi Hi-Hat on off-beats (steps 2, 4, 6)
    if ((beatStep === 2 || beatStep === 4 || beatStep === 6) && this.bgmHatBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.bgmHatBuffer;
      const g = ctx.createGain();
      g.gain.setValueAtTime(beatStep === 4 ? 0.026 : 0.014, time);
      src.connect(g);
      g.connect(bus);
      src.start(time);
    }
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

  /** Heavy iron jail cage slamming down (CLANG! + metallic rattle) */
  public playCageDrop(): void {
    if (!this.enabled) return;
    // Heavy steel impact clang (inharmonic metallic tones)
    this.playTone(145, 0, 0.22, "sawtooth", 0.25, 62);
    this.playTone(392, 0.01, 0.35, "square", 0.12, 340);
    this.playTone(622, 0.01, 0.38, "triangle", 0.16, 580);
    this.playTone(915, 0.02, 0.28, "sine", 0.12, 870);
    // Secondary bar rattle
    this.playTone(480, 0.16, 0.15, "triangle", 0.1, 440);
    this.playTone(720, 0.22, 0.14, "sine", 0.09, 680);
  }

  /** Sci-fi oscillating UFO tractor beam sucking student up into space! */
  public playUfoAbduct(): void {
    if (!this.enabled) return;
    const steps = [320, 440, 360, 520, 420, 640, 520, 820, 680, 1180];
    steps.forEach((freq, i) => {
      this.playTone(freq, i * 0.095, 0.13, "sine", 0.15, freq * 1.18);
      this.playTone(freq * 1.5, i * 0.095, 0.1, "triangle", 0.06);
    });
    // Hyper-speed zip away whoosh
    this.playTone(620, 1.05, 0.35, "sine", 0.16, 2200);
  }

  /** Rising firework rocket whistle as a 3D rocket streaks into the sky! */
  public playFireworkRocketLaunch(): void {
    if (!this.enabled) return;
    const base = 460 + Math.random() * 180;
    this.playTone(base, 0, 0.46, "sine", 0.085, base * 3.1);
    this.playTone(base * 1.5, 0.04, 0.36, "triangle", 0.04, base * 3.8);
  }

  /** Deep resonant sky firework BOOM + glittering crackling willow sparkle tails! */
  public playFireworkBurst(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // 1. Punchy low-end firework sky BOOM!
    this.playTone(135, 0, 0.34, "sine", 0.34, 34);
    this.playTone(95, 0, 0.28, "triangle", 0.18, 30);

    // 2. Wide low-pass explosion burst
    const boomLen = Math.floor(ctx.sampleRate * 0.42);
    const boomBuf = ctx.createBuffer(1, boomLen, ctx.sampleRate);
    const boomData = boomBuf.getChannelData(0);
    for (let i = 0; i < boomLen; i++) {
      boomData[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / boomLen, 1.7);
    }
    const boomSrc = ctx.createBufferSource();
    boomSrc.buffer = boomBuf;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(1400, now);
    lp.frequency.exponentialRampToValueAtTime(220, now + 0.42);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.28 * this.volume, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    boomSrc.connect(lp);
    lp.connect(g);
    g.connect(ctx.destination);
    boomSrc.start(now);

    // 3. Sparkling willow crackle pops (8 staggered shimmering micro-crackles!)
    const crackLen = Math.floor(ctx.sampleRate * 0.032);
    const crackBuf = ctx.createBuffer(1, crackLen, ctx.sampleRate);
    const crackData = crackBuf.getChannelData(0);
    for (let i = 0; i < crackLen; i++) {
      crackData[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / crackLen, 2.5);
    }
    for (let c = 0; c < 8; c++) {
      const off = 0.14 + c * 0.065 + Math.random() * 0.04;
      const src = ctx.createBufferSource();
      src.buffer = crackBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = "bandpass";
      hp.frequency.setValueAtTime(2600 + Math.random() * 2200, now + off);
      const cg = ctx.createGain();
      cg.gain.setValueAtTime((0.08 + Math.random() * 0.05) * this.volume, now + off);
      src.connect(hp);
      hp.connect(cg);
      cg.connect(ctx.destination);
      src.start(now + off);
    }

    // 4. Shimmering high stardust chimes
    this.playTone(1318.5, 0.06, 0.24, "sine", 0.08);
    this.playTone(1760.0, 0.13, 0.26, "sine", 0.075);
    this.playTone(2093.0, 0.21, 0.28, "sine", 0.065);
  }

  /** Glamorous Follow VIP Golden Archway Entrance: shimmering harp + royal starlight fanfare + sparkler crackle! */
  public playFollowVipShow(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    // 1. Magical ascending golden harp glissando
    const harp = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51, 1567.98, 2093.0];
    harp.forEach((f, i) => {
      this.playTone(f, i * 0.055, 0.34, "sine", 0.14);
      this.playTone(f * 0.5, i * 0.055, 0.28, "triangle", 0.08);
    });

    // 2. Heroic VIP Brass Chime Motif (0.45s - 1.3s)
    const motif: Array<[number, number, number]> = [
      [523.25, 0.45, 0.16],
      [659.25, 0.6, 0.16],
      [783.99, 0.75, 0.22],
      [1046.5, 0.96, 0.55],
    ];
    for (const [freq, off, dur] of motif) {
      this.playTone(freq, off, dur, "triangle", 0.18);
      this.playTone(freq * 1.003, off, dur, "sawtooth", 0.07);
    }

    // 3. Soft shimmering cold-sparkler fountain hiss (0.3s - 2.3s)
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 1.9);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      const pop = Math.random() < 0.05 ? 2.1 : 0.65;
      data[i] = (Math.random() * 2 - 1) * env * pop;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(4200, now + 0.3);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.055 * this.volume, now + 0.3);
    src.connect(hp);
    hp.connect(g);
    g.connect(ctx.destination);
    src.start(now + 0.3);
    src.stop(now + 2.2);
  }

  /** Warm 2-note school PA / live host broadcast ding-dong chime before Admin speaks! */
  public playAdminChime(): void {
    if (!this.enabled) return;
    this.playTone(880.0, 0.0, 0.28, "sine", 0.18);
    this.playTone(659.25, 0.16, 0.42, "sine", 0.2);
  }

  /**
   * Grand Red Carpet Gala SFX for Gift Sultan (~6.0s extended showtime!):
   * Silky carpet unroll whoosh + golden chimes + lively stadium crowd cheering,
   * rhythmic applause claps, celebratory cheer whoops & encore surge!
   */
  public playRedCarpetCheer(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // 1. Silky Golden Carpet Unroll Rising Arpeggio (0.0s - 0.65s)
    const unrollNotes = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51, 1567.98];
    unrollNotes.forEach((freq, i) => {
      this.playTone(freq, i * 0.06, 0.28, "sine", 0.13);
      this.playTone(freq * 0.5, i * 0.06, 0.22, "triangle", 0.07);
    });

    // 2. Warm Extended Stadium Crowd Cheering Roar (0.25s - 5.8s with mid-carpet encore surge!)
    const cheerDur = 5.6;
    const cheerLen = Math.floor(ctx.sampleRate * cheerDur);
    const cheerBuf = ctx.createBuffer(1, cheerLen, ctx.sampleRate);
    const cheerData = cheerBuf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < cheerLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      cheerData[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.08) * 1.9));
    }

    for (const [freq, q, peak] of [
      [740, 1.4, 0.16],
      [1480, 1.8, 0.11],
    ] as Array<[number, number, number]>) {
      const src = ctx.createBufferSource();
      src.buffer = cheerBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(freq * 0.85, now + 0.22);
      bp.frequency.linearRampToValueAtTime(freq * 1.12, now + 1.8);
      bp.frequency.linearRampToValueAtTime(freq * 1.22, now + 3.4); // Mid-carpet Superstar Twirl surge!
      bp.frequency.linearRampToValueAtTime(freq * 0.9, now + 5.75);
      bp.Q.setValueAtTime(q, now + 0.22);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + 0.22);
      g.gain.linearRampToValueAtTime(peak * this.volume, now + 0.8);
      g.gain.setValueAtTime(peak * 0.9 * this.volume, now + 2.6);
      g.gain.linearRampToValueAtTime(peak * 1.15 * this.volume, now + 3.25); // Encore surge!
      g.gain.setValueAtTime(peak * 0.85 * this.volume, now + 4.7);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 5.8);

      src.connect(bp);
      bp.connect(g);
      g.connect(ctx.destination);
      src.start(now + 0.22);
      src.stop(now + 5.82);
    }

    // 3. Rhythmic Energetic Crowd Hand-Clapping Bursts (44 staggered claps across 0.35s - 5.4s)
    const clapLen = Math.floor(ctx.sampleRate * 0.045);
    const clapBuf = ctx.createBuffer(1, clapLen, ctx.sampleRate);
    const clapData = clapBuf.getChannelData(0);
    for (let i = 0; i < clapLen; i++) {
      clapData[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / clapLen, 2.8);
    }
    for (let c = 0; c < 44; c++) {
      const offset = 0.35 + c * 0.115 + (Math.random() * 0.045 - 0.02);
      const src = ctx.createBufferSource();
      src.buffer = clapBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(1050 + Math.random() * 750, now + offset);
      bp.Q.setValueAtTime(1.6, now + offset);
      const g = ctx.createGain();
      const env = c > 36 ? (44 - c) / 8 : 1;
      g.gain.setValueAtTime(
        Math.max(0.0001, (0.1 + Math.random() * 0.07) * env * this.volume),
        now + offset
      );
      src.connect(bp);
      bp.connect(g);
      g.connect(ctx.destination);
      src.start(now + offset);
    }

    // 4. Three Cheerful Crowd "WOOHOO!" Whistle Glides + Encore Fanfare Chime
    this.playTone(680, 0.65, 0.24, "sine", 0.1, 1340);
    this.playTone(820, 2.95, 0.26, "sine", 0.11, 1620);
    this.playTone(760, 4.35, 0.22, "sine", 0.09, 1480);
  }

  /** Indonesian Abang Ojol scooter pickup: iconic "TIN-TIN!" dual horn + revving matic engine zoom! */
  public playOjolHornAndRev(): void {
    if (!this.enabled) return;
    // 1. Iconic Indonesian scooter horn "TIN-TIN!" (high nasal dual-beep!)
    this.playTone(540, 0.05, 0.13, "sawtooth", 0.14);
    this.playTone(675, 0.05, 0.13, "square", 0.09);
    this.playTone(540, 0.24, 0.17, "sawtooth", 0.15);
    this.playTone(675, 0.24, 0.17, "square", 0.1);

    // 2. Arrival engine idle rumble + tire brake squeak
    this.playTone(130, 0.0, 0.55, "sawtooth", 0.12, 82);
    this.playTone(980, 0.42, 0.12, "sine", 0.08, 620);

    // 3. Departure "BRRRMMM!" scooter gas revving & Doppler zoom away!
    this.playTone(95, 1.18, 0.35, "sawtooth", 0.15, 220);
    this.playTone(220, 1.52, 0.68, "sawtooth", 0.16, 460);
    this.playTone(110, 1.52, 0.68, "triangle", 0.14, 230);
    // Final cheerful farewell "TIN!"
    this.playTone(580, 1.65, 0.12, "sawtooth", 0.11);
  }

  /** Emergency Ambulance pickup: iconic two-tone "WEE-WOO! WEE-WOO!" siren + door slam! */
  public playAmbulanceSiren(): void {
    if (!this.enabled) return;
    // 3 full cycles of crisp "WEE-WOO!" emergency ambulance siren
    const cycles = [0.0, 0.68, 1.36, 2.04];
    cycles.forEach((t) => {
      this.playTone(660, t, 0.34, "triangle", 0.18, 880);
      this.playTone(880, t + 0.34, 0.34, "triangle", 0.16, 620);
    });
    // Back door slam thud when student gets scooped inside
    this.playTone(145, 1.58, 0.12, "triangle", 0.3, 48);
  }

  /** Giant Circus Cannon: sparkling fuse sizzle ("ssss...") -> HUGE KABOOM! + flying whistle! */
  public playCannonBlast(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Sparkling fuse hiss (0.15s -> 1.15s)
    const hissLen = Math.floor(ctx.sampleRate * 0.95);
    const hissBuf = ctx.createBuffer(1, hissLen, ctx.sampleRate);
    const hissData = hissBuf.getChannelData(0);
    for (let i = 0; i < hissLen; i++) {
      const sparkle = Math.random() < 0.08 ? 1.8 : 0.7;
      hissData[i] = (Math.random() * 2 - 1) * sparkle;
    }
    const hissSrc = ctx.createBufferSource();
    hissSrc.buffer = hissBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(3400, now + 0.15);
    const hissGain = ctx.createGain();
    hissGain.gain.setValueAtTime(0.0001, now + 0.15);
    hissGain.gain.linearRampToValueAtTime(0.11 * this.volume, now + 0.3);
    hissGain.gain.linearRampToValueAtTime(0.15 * this.volume, now + 1.05);
    hissGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.14);
    hissSrc.connect(hp);
    hp.connect(hissGain);
    hissGain.connect(ctx.destination);
    hissSrc.start(now + 0.15);
    hissSrc.stop(now + 1.15);

    // 2. MASSIVE KABOOM! at t + 1.15s (deep sub punch + broadband cannon blast!)
    this.playTone(150, 1.15, 0.38, "sine", 0.42, 32);
    this.playTone(110, 1.15, 0.32, "sawtooth", 0.24, 36);

    const boomLen = Math.floor(ctx.sampleRate * 0.45);
    const boomBuf = ctx.createBuffer(1, boomLen, ctx.sampleRate);
    const boomData = boomBuf.getChannelData(0);
    for (let i = 0; i < boomLen; i++) {
      boomData[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / boomLen, 1.5);
    }
    const boomSrc = ctx.createBufferSource();
    boomSrc.buffer = boomBuf;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(950, now + 1.15);
    lp.frequency.exponentialRampToValueAtTime(140, now + 1.6);
    const boomGain = ctx.createGain();
    boomGain.gain.setValueAtTime(0.36 * this.volume, now + 1.15);
    boomGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.6);
    boomSrc.connect(lp);
    lp.connect(boomGain);
    boomGain.connect(ctx.destination);
    boomSrc.start(now + 1.15);

    // 3. Flying human cannonball whistle soaring into orbit!
    this.playTone(460, 1.25, 0.65, "sine", 0.2, 2150);
    this.playTone(2150, 1.88, 0.45, "sine", 0.1, 680);
  }

  /** Cute rosy sparkle chime for Small Gifts (1–9 coins, e.g. Mawar / Finger Heart). */
  public playSmallGiftPop(): void {
    if (!this.enabled) return;
    const notes = [659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((f, i) => {
      this.playTone(f, i * 0.06, 0.24, "sine", 0.15);
      this.playTone(f * 0.5, i * 0.06, 0.18, "triangle", 0.08);
    });
  }

  /** Whale VIP Golden Helicopter landing SFX: chopping rotor thump + royal brass touchdown fanfare! */
  public playHelicopterLanding(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Rhythmic spinning helicopter rotor blades (0.0s -> 5.8s)
    const rotorDur = 5.8;
    const bufLen = Math.floor(ctx.sampleRate * rotorDur);
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      const t = i / ctx.sampleRate;
      // Chopper rate speeds up slightly on approach, relaxes at touchdown, speeds up on takeoff
      const chopHz = t < 2.4 ? 11.5 : t < 4.9 ? 8.2 : 12.2;
      const chop = Math.pow(Math.max(0, Math.sin(2 * Math.PI * chopHz * t)), 3.2);
      const env =
        t < 0.7
          ? t / 0.7
          : t > 5.0
            ? Math.max(0, (5.8 - t) / 0.8)
            : 1.0;
      const noise = (Math.random() * 2 - 1) * 0.85;
      data[i] = noise * (0.2 + 0.9 * chop) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(240, now);
    lp.frequency.linearRampToValueAtTime(420, now + 2.3);
    lp.frequency.linearRampToValueAtTime(260, now + 3.6);
    lp.frequency.linearRampToValueAtTime(460, now + 5.2);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.28 * this.volume, now);
    src.connect(lp);
    lp.connect(g);
    g.connect(ctx.destination);
    src.start(now);
    src.stop(now + rotorDur);

    // 2. Heroic royal Sultan brass fanfare right at touchdown (~2.45s)!
    const brass: Array<[number, number, number]> = [
      [392.0, 2.42, 0.16],
      [523.25, 2.58, 0.16],
      [659.25, 2.74, 0.2],
      [783.99, 2.94, 0.5],
      [1046.5, 3.06, 0.65],
    ];
    for (const [f, off, dur] of brass) {
      this.playTone(f, off, dur, "sawtooth", 0.08);
      this.playTone(f, off, dur, "triangle", 0.16);
    }
    // Deep touchdown thud
    this.playTone(95, 2.38, 0.26, "sine", 0.34, 34);
  }

  /**
   * Stern Guru BK chase SFX (timed 1:1 to 3.45s Guru BK choreography!):
   * Realistic pea-whistle trill ("PRRRIIT!! PRRRIIT!!") -> 2 broom swishes -> frantic Hanna-Barbera cartoon chase!
   */
  public playGuruBkChase(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Realistic AM-modulated school pea-whistle trill ("PRRRIIT! PRRRIIIT!") at 0.08s & 0.52s
    const blowWhistle = (startOff: number, dur: number) => {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const outGain = ctx.createGain();

      osc1.type = "sine";
      osc1.frequency.setValueAtTime(2820, now + startOff);
      osc2.type = "sine";
      osc2.frequency.setValueAtTime(2990, now + startOff);

      // Rapid 28 Hz pea-ball flutter inside the metal whistle!
      lfo.type = "sine";
      lfo.frequency.setValueAtTime(28, now + startOff);
      lfoGain.gain.setValueAtTime(0.08 * this.volume, now + startOff);

      outGain.gain.setValueAtTime(0.0001, now + startOff);
      outGain.gain.linearRampToValueAtTime(0.14 * this.volume, now + startOff + 0.03);
      outGain.gain.setValueAtTime(0.13 * this.volume, now + startOff + dur - 0.04);
      outGain.gain.exponentialRampToValueAtTime(0.0001, now + startOff + dur);

      lfo.connect(lfoGain);
      lfoGain.connect(outGain.gain);
      osc1.connect(outGain);
      osc2.connect(outGain);
      outGain.connect(ctx.destination);

      osc1.start(now + startOff);
      osc2.start(now + startOff);
      lfo.start(now + startOff);
      osc1.stop(now + startOff + dur + 0.02);
      osc2.stop(now + startOff + dur + 0.02);
      lfo.stop(now + startOff + dur + 0.02);
    };
    blowWhistle(0.08, 0.34);
    blowWhistle(0.52, 0.42);

    // 2. Two heavy giant broom / ruler swishes during confrontation (0.85s & 1.15s)
    const swishLen = Math.floor(ctx.sampleRate * 0.14);
    const swishBuf = ctx.createBuffer(1, swishLen, ctx.sampleRate);
    const swishData = swishBuf.getChannelData(0);
    for (let i = 0; i < swishLen; i++) {
      swishData[i] = (Math.random() * 2 - 1) * Math.sin((i / swishLen) * Math.PI);
    }
    for (const off of [0.85, 1.15]) {
      const src = ctx.createBufferSource();
      src.buffer = swishBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(1600, now + off);
      bp.frequency.exponentialRampToValueAtTime(420, now + off + 0.14);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.24 * this.volume, now + off);
      src.connect(bp);
      bp.connect(g);
      g.connect(ctx.destination);
      src.start(now + off);
    }

    // 3. Frantic cartoon bongo footsteps + fleeing xylophone chase riff (1.35s -> 3.05s)
    const chaseNotes = [
      523.25, 587.33, 659.25, 698.46, 783.99, 659.25, 783.99, 880.0,
      987.77, 880.0, 1046.5, 1174.66, 1046.5, 1318.5, 1174.66, 1567.98,
    ];
    chaseNotes.forEach((f, i) => {
      const t = 1.35 + i * 0.095;
      // Cartoon bongo pat-pat!
      this.playTone(i % 2 === 0 ? 195 : 265, t, 0.055, "sine", 0.15, 110);
      // Playful staccato chase xylophone
      this.playTone(f, t, 0.07, "triangle", 0.12);
    });
    // Final fleeing broom swish + slide whistle zip
    this.playTone(720, 2.75, 0.32, "sine", 0.13, 1850);
  }

  /**
   * Comic Lightning Strike + X-Ray Skeleton Electrocution SFX (timed 1:1 to 3.55s scene!):
   * Brooding storm wind (0-0.65s) -> MASSIVE Thunder Crack (0.65s) -> High-voltage 60Hz BZZZT +
   * cartoon rattling skeleton xylophone (0.66-1.55s) -> comical smoky deflated fizzle (1.62s)!
   */
  public playLightningStrike(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Ominous gathering thundercloud rumble (0.0 -> 0.62s)
    this.playTone(72, 0.0, 0.62, "triangle", 0.18, 98);
    this.playTone(54, 0.08, 0.56, "sine", 0.2, 68);

    // 2. MASSIVE CRACKING THUNDERCLAP at t + 0.65s!
    const crackLen = Math.floor(ctx.sampleRate * 0.28);
    const crackBuf = ctx.createBuffer(1, crackLen, ctx.sampleRate);
    const crackData = crackBuf.getChannelData(0);
    for (let i = 0; i < crackLen; i++) {
      const env = Math.pow(1 - i / crackLen, 1.35);
      const jagged = Math.random() < 0.12 ? 1.45 : 0.9;
      crackData[i] = Math.max(-1, Math.min(1, (Math.random() * 2 - 1) * env * jagged));
    }
    const crackSrc = ctx.createBufferSource();
    crackSrc.buffer = crackBuf;
    const crackGain = ctx.createGain();
    crackGain.gain.setValueAtTime(0.46 * this.volume, now + 0.65);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.93);
    crackSrc.connect(crackGain);
    crackGain.connect(ctx.destination);
    crackSrc.start(now + 0.65);

    // Deep rolling sub-thunder rumble (0.65s -> 2.1s)
    const rollLen = Math.floor(ctx.sampleRate * 1.45);
    const rollBuf = ctx.createBuffer(1, rollLen, ctx.sampleRate);
    const rollData = rollBuf.getChannelData(0);
    for (let i = 0; i < rollLen; i++) {
      const t = i / rollLen;
      const swell = 0.65 + 0.35 * Math.sin(t * Math.PI * 5);
      rollData[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 1.3) * swell;
    }
    const rollSrc = ctx.createBufferSource();
    rollSrc.buffer = rollBuf;
    const rollLp = ctx.createBiquadFilter();
    rollLp.type = "lowpass";
    rollLp.frequency.setValueAtTime(280, now + 0.65);
    rollLp.frequency.exponentialRampToValueAtTime(75, now + 2.1);
    const rollGain = ctx.createGain();
    rollGain.gain.setValueAtTime(0.42 * this.volume, now + 0.65);
    rollGain.gain.exponentialRampToValueAtTime(0.001, now + 2.1);
    rollSrc.connect(rollLp);
    rollLp.connect(rollGain);
    rollGain.connect(ctx.destination);
    rollSrc.start(now + 0.65);
    this.playTone(135, 0.65, 0.65, "sine", 0.38, 32);

    // 3. Continuous High-Voltage Electric BZZZT + Rattling X-Ray Bones (0.66s -> 1.54s)!
    const buzzOsc = ctx.createOscillator();
    const buzzMod = ctx.createOscillator();
    const buzzModGain = ctx.createGain();
    const buzzOut = ctx.createGain();
    buzzOsc.type = "sawtooth";
    buzzOsc.frequency.setValueAtTime(118, now + 0.66);
    buzzMod.type = "square";
    buzzMod.frequency.setValueAtTime(24, now + 0.66);
    buzzModGain.gain.setValueAtTime(52, now + 0.66);
    buzzMod.connect(buzzModGain);
    buzzModGain.connect(buzzOsc.frequency);

    const buzzBp = ctx.createBiquadFilter();
    buzzBp.type = "bandpass";
    buzzBp.frequency.setValueAtTime(920, now + 0.66);
    buzzBp.Q.setValueAtTime(2.0, now + 0.66);
    buzzOut.gain.setValueAtTime(0.2 * this.volume, now + 0.66);
    buzzOut.gain.setValueAtTime(0.18 * this.volume, now + 1.48);
    buzzOut.gain.exponentialRampToValueAtTime(0.0001, now + 1.58);

    buzzOsc.connect(buzzBp);
    buzzBp.connect(buzzOut);
    buzzOut.connect(ctx.destination);
    buzzOsc.start(now + 0.66);
    buzzMod.start(now + 0.66);
    buzzOsc.stop(now + 1.6);
    buzzMod.stop(now + 1.6);

    // Cartoon rattling skeleton teeth/bones xylophone clicks during X-Ray flash!
    const boneClicks = [1320, 1760, 1180, 1980, 1480, 2100, 1320, 1860, 1560, 1240];
    boneClicks.forEach((f, i) => {
      this.playTone(f, 0.68 + i * 0.082, 0.045, "triangle", 0.14);
    });

    // 4. Funny smoky deflated sizzling fizzle right as charred hero wobbles (1.62s)!
    const sizzLen = Math.floor(ctx.sampleRate * 0.55);
    const sizzBuf = ctx.createBuffer(1, sizzLen, ctx.sampleRate);
    const sizzData = sizzBuf.getChannelData(0);
    for (let i = 0; i < sizzLen; i++) {
      sizzData[i] = (Math.random() * 2 - 1) * (1 - i / sizzLen);
    }
    const sizzSrc = ctx.createBufferSource();
    sizzSrc.buffer = sizzBuf;
    const sizzHp = ctx.createBiquadFilter();
    sizzHp.type = "highpass";
    sizzHp.frequency.setValueAtTime(3200, now + 1.62);
    const sizzGain = ctx.createGain();
    sizzGain.gain.setValueAtTime(0.12 * this.volume, now + 1.62);
    sizzGain.gain.exponentialRampToValueAtTime(0.001, now + 2.15);
    sizzSrc.connect(sizzHp);
    sizzHp.connect(sizzGain);
    sizzGain.connect(ctx.destination);
    sizzSrc.start(now + 1.62);
    // Comical dizzy descending slide
    this.playTone(540, 1.65, 0.42, "sine", 0.13, 210);
  }

  /**
   * Magical Dragon-Ball Golden Awan Kinton SFX (timed 1:1 to 3.65s choreography!):
   * Airy cloud swoop-in + twinkling harp (0-0.85s) -> bouncy hop pop (0.85s) ->
   * majestic sweeping wind whoosh + soaring golden celesta arpeggios (1.50-3.30s)!
   */
  public playKintonWhoosh(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Breezy airy Nimbus swoop-in whoosh (0.0 -> 0.85s)
    const inLen = Math.floor(ctx.sampleRate * 0.85);
    const inBuf = ctx.createBuffer(1, inLen, ctx.sampleRate);
    const inData = inBuf.getChannelData(0);
    for (let i = 0; i < inLen; i++) {
      inData[i] = (Math.random() * 2 - 1) * Math.sin((i / inLen) * Math.PI);
    }
    const inSrc = ctx.createBufferSource();
    inSrc.buffer = inBuf;
    const inBp = ctx.createBiquadFilter();
    inBp.type = "bandpass";
    inBp.Q.setValueAtTime(2.6, now);
    inBp.frequency.setValueAtTime(1450, now);
    inBp.frequency.exponentialRampToValueAtTime(380, now + 0.82);
    const inGain = ctx.createGain();
    inGain.gain.setValueAtTime(0.2 * this.volume, now);
    inSrc.connect(inBp);
    inBp.connect(inGain);
    inGain.connect(ctx.destination);
    inSrc.start(now);

    // Descending magical pentatonic chime cascade as Kinton arrives!
    const inHarp = [1567.98, 1318.51, 1174.66, 987.77, 880.0, 783.99];
    inHarp.forEach((f, i) => {
      this.playTone(f, i * 0.085, 0.34, "sine", 0.12);
      this.playTone(f * 0.5, i * 0.085, 0.24, "triangle", 0.05);
    });

    // 2. Cute bouncy cloud hop-on boing-pop at 0.85s!
    this.playTone(320, 0.85, 0.18, "sine", 0.2, 740);
    this.playTone(640, 0.96, 0.22, "triangle", 0.11, 980);

    // 3. Majestic accelerating sky-ascent Nimbus wind whoosh (1.50s -> 3.30s)
    const upLen = Math.floor(ctx.sampleRate * 1.8);
    const upBuf = ctx.createBuffer(1, upLen, ctx.sampleRate);
    const upData = upBuf.getChannelData(0);
    for (let i = 0; i < upLen; i++) {
      const env = Math.sin((i / upLen) * Math.PI);
      upData[i] = (Math.random() * 2 - 1) * env;
    }
    const upSrc = ctx.createBufferSource();
    upSrc.buffer = upBuf;
    const upBp = ctx.createBiquadFilter();
    upBp.type = "bandpass";
    upBp.Q.setValueAtTime(2.2, now + 1.5);
    upBp.frequency.setValueAtTime(320, now + 1.5);
    upBp.frequency.exponentialRampToValueAtTime(2400, now + 3.25);
    const upGain = ctx.createGain();
    upGain.gain.setValueAtTime(0.24 * this.volume, now + 1.5);
    upSrc.connect(upBp);
    upBp.connect(upGain);
    upGain.connect(ctx.destination);
    upSrc.start(now + 1.5);

    // Soaring golden magical harp & celesta climb!
    const upHarp = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51, 1567.98, 1975.53, 2093.0];
    upHarp.forEach((f, i) => {
      this.playTone(f, 1.52 + i * 0.11, 0.42, "sine", 0.13);
      this.playTone(f * 0.5, 1.52 + i * 0.11, 0.34, "triangle", 0.06);
    });
  }

  /** Friendly cheerful two-note pop when an already-accepted Alumni waves from the crowd! */
  public playAlumniWave(): void {
    if (!this.enabled) return;
    this.playTone(587.33, 0.0, 0.12, "sine", 0.14);
    this.playTone(880.0, 0.09, 0.2, "sine", 0.16);
  }
}

export const audioEngine = new SpmbAudioEngine();
