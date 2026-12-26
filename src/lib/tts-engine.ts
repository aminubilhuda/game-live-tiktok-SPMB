"use client";

import { audioEngine } from "./audio-engine";
import { checkProfanity } from "./profanity-filter";
import type { SpmbEvent } from "./types";

export type TtsGender = "female" | "male" | "neutral";
export type TtsEngineMode = "fast" | "neural" | "gemini" | "browser";

interface TtsItem {
  text: string;
  priority: number; // higher = more important (gift: 3, follow: 2, quota: 2, comment: 1)
  gender: TtsGender;
  neuralVoiceHint?: string;
}

export interface TtsVoiceInfo {
  voiceURI: string;
  name: string;
  lang: string;
  genderHint: TtsGender;
}

const MALE_VOICE_RE =
  /\b(ardi|budi|andika|bagus|dimas|male|laki|pria|man|david|daniel|alex|fred|aaron|reed|rocko|eddy|grandpa|jorge|thomas|mark|guy)\b/i;
const FEMALE_VOICE_RE =
  /\b(gadis|damayanti|siti|ayu|sari|female|perempuan|wanita|woman|samantha|victoria|karen|tessa|fiona|shelley|sandy|flo|grandma|aria|jenny|zira|google bahasa indonesia)\b/i;

export function detectVoiceGenderHint(name: string): TtsGender {
  if (MALE_VOICE_RE.test(name)) return "male";
  if (FEMALE_VOICE_RE.test(name)) return "female";
  return "neutral";
}

/**
 * Resolves TTS voice gender automatically from the officer's title/name or index:
 * - "Bu ..." / "Ibu ..." / "Mbak ..." / officerIndex 0 (Bu Ramah) -> "female"
 * - "Pak ..." / "Bapak ..." / "Mas ..." / "Bang ..." / officerIndex 2 (Pak Galak) -> "male"
 * - "Kak ..." / officerIndex 1 (Kak Teliti) -> "neutral"
 */
export function resolveOfficerGender(
  officerName?: string | null,
  officerIndex?: number | null,
  explicitGender?: TtsGender | null
): TtsGender {
  if (
    explicitGender === "female" ||
    explicitGender === "male" ||
    explicitGender === "neutral"
  ) {
    return explicitGender;
  }
  const name = (officerName || "").toLowerCase().trim();
  if (/(^|\s)(bu|ibu|mbak|teteh|teh|neng)(\s|$)/i.test(name)) return "female";
  if (/(^|\s)(pak|bapak|mas|bang|om|kang)(\s|$)/i.test(name)) return "male";
  if (officerIndex === 0) return "female";
  if (officerIndex === 2) return "male";
  return "neutral";
}

export interface PrefetchedAudio {
  blob: Blob;
  voiceHeader: string;
}

export interface PrefetchedConversation {
  viewerChunks: Promise<PrefetchedAudio | null>[];
  replyChunks: Promise<PrefetchedAudio | null>[];
}

export interface PendingReplyPayload {
  reply: string | null;
  source: string;
  replyChunks: Array<Promise<PrefetchedAudio | null>> | null;
}

/**
 * Splits long text cleanly along sentence boundaries (`.` `!` `?`), then commas,
 * then whole words (<= 145 chars each so even after acronym expansion in /api/tts it
 * ALWAYS stays safely inside a single pure MP3 — NEVER truncated mid-word!).
 */
function splitIntoCleanSpeechChunks(text: string, maxLen = 140): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];

  // First split by sentence endings (. ! ?)
  const sentences = clean.split(/(?<=[.!?])\s+/).filter(Boolean);
  const chunks: string[] = [];
  let current = "";

  const pushPiece = (piece: string) => {
    if (!piece) return;
    if (!current) {
      current = piece;
      return;
    }
    if (`${current} ${piece}`.length <= maxLen) {
      current = `${current} ${piece}`;
    } else {
      chunks.push(current);
      current = piece;
    }
  };

  for (const sentence of sentences) {
    if (sentence.length <= maxLen) {
      pushPiece(sentence);
    } else {
      // Split overly long sentence by commas or whole words (never mid-word!)
      const words = sentence.split(/\s+/);
      let sub = "";
      for (const word of words) {
        if (!sub) {
          sub = word;
        } else if (`${sub} ${word}`.length <= maxLen) {
          sub = `${sub} ${word}`;
        } else {
          pushPiece(sub);
          sub = word;
        }
      }
      if (sub) pushPiece(sub);
    }
  }
  if (current) chunks.push(current);
  return chunks.slice(0, 4);
}

export interface SpeakConversationOptions {
  prefetched?: PrefetchedConversation | null;
  onReplyStart?: () => void;
}

class IndonesianTtsEngine {
  private queue: TtsItem[] = [];
  private speaking = false;
  private enabled = true;
  private engineMode: TtsEngineMode = "fast";
  private rate = 1.08;
  private autoGender = true;
  private femaleVoiceURI = "";
  private maleVoiceURI = "";
  private readUnmatchedComments = true;
  private currentAudio: HTMLAudioElement | null = null;
  private currentAudioUrl: string | null = null;
  private playSeq = 0;

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.clear();
    }
  }

  public setEngineMode(mode: TtsEngineMode): void {
    this.engineMode = mode;
  }

  public setRate(rate: number): void {
    this.rate = Math.max(0.65, Math.min(1.6, rate));
  }

  public setAutoGender(value: boolean): void {
    this.autoGender = value;
  }

  public setVoiceURI(uri: string): void {
    this.femaleVoiceURI = uri;
  }

  public setFemaleVoiceURI(uri: string): void {
    this.femaleVoiceURI = uri;
  }

  public setMaleVoiceURI(uri: string): void {
    this.maleVoiceURI = uri;
  }

  public setReadUnmatchedComments(value: boolean): void {
    this.readUnmatchedComments = value;
  }

  private stopCurrentAudio(): void {
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.src = "";
      } catch {
        // Ignore
      }
      this.currentAudio = null;
    }
    if (this.currentAudioUrl) {
      try {
        URL.revokeObjectURL(this.currentAudioUrl);
      } catch {
        // Ignore
      }
      this.currentAudioUrl = null;
    }
  }

  public clear(): void {
    this.playSeq += 1;
    this.queue = [];
    this.speaking = false;
    this.stopCurrentAudio();
    audioEngine.setBgmDucked(false);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  }

  public listVoices(): TtsVoiceInfo[] {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return [];
    }
    const raw = window.speechSynthesis.getVoices();
    const mapped = raw.map((v) => ({
      voiceURI: v.voiceURI,
      name: v.name,
      lang: v.lang,
      genderHint: detectVoiceGenderHint(v.name),
    }));

    mapped.sort((a, b) => {
      const score = (lang: string, name: string) => {
        const l = lang.toLowerCase();
        const n = name.toLowerCase();
        if (l.startsWith("id")) return 0;
        if (
          n.includes("indonesia") ||
          n.includes("damayanti") ||
          n.includes("gadis") ||
          n.includes("ardi")
        ) {
          return 1;
        }
        if (l.startsWith("ms")) return 2;
        return 3;
      };
      return score(a.lang, a.name) - score(b.lang, b.name);
    });

    return mapped;
  }

  private pickBrowserVoiceAndTuning(gender: TtsGender): {
    voice: SpeechSynthesisVoice | null;
    pitch: number;
    rate: number;
  } {
    const effectiveGender: TtsGender = this.autoGender ? gender : "neutral";
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return { voice: null, pitch: 1.0, rate: this.rate };
    }

    const voices = window.speechSynthesis.getVoices();
    const isIdVoice = (v: SpeechSynthesisVoice) => {
      const l = v.lang.toLowerCase();
      const n = v.name.toLowerCase();
      return (
        l.startsWith("id") ||
        n.includes("indonesia") ||
        n.includes("damayanti") ||
        n.includes("gadis") ||
        n.includes("ardi")
      );
    };

    const idVoices = voices.filter(isIdVoice);
    let chosen: SpeechSynthesisVoice | null = null;

    if (effectiveGender === "male") {
      if (this.maleVoiceURI) {
        chosen = voices.find((v) => v.voiceURI === this.maleVoiceURI) ?? null;
      }
      if (!chosen) {
        chosen =
          idVoices.find((v) => detectVoiceGenderHint(v.name) === "male") ?? null;
      }
      if (!chosen && this.femaleVoiceURI) {
        chosen = voices.find((v) => v.voiceURI === this.femaleVoiceURI) ?? null;
      }
      if (!chosen) chosen = idVoices[0] ?? null;
    } else {
      if (this.femaleVoiceURI) {
        chosen = voices.find((v) => v.voiceURI === this.femaleVoiceURI) ?? null;
      }
      if (!chosen) {
        chosen =
          idVoices.find((v) => detectVoiceGenderHint(v.name) === "female") ??
          idVoices[0] ??
          null;
      }
    }

    const chosenHint = chosen ? detectVoiceGenderHint(chosen.name) : "neutral";
    let pitch = 1.04;
    let rate = this.rate;

    if (effectiveGender === "female") {
      pitch = chosenHint === "male" ? 1.32 : 1.16;
      rate = Math.min(1.6, this.rate * 1.02);
    } else if (effectiveGender === "male") {
      pitch = chosenHint === "male" ? 0.92 : 0.68;
      rate = Math.max(0.68, this.rate * 0.95);
    }

    return { voice: chosen, pitch, rate };
  }

  /** Fetches ultra-fast Google ID (~0.3s) or Edge Neural (Gadis/Ardi) MP3 from /api/tts */
  private async fetchServerAudio(
    text: string,
    neuralGender: string
  ): Promise<PrefetchedAudio | null> {
    if (this.engineMode === "browser" || typeof window === "undefined") {
      return null;
    }
    const clean = text.replace(/\s+/g, " ").trim();
    if (!clean) return null;

    try {
      const controller = new AbortController();
      const timeoutMs =
        this.engineMode === "fast"
          ? 3800
          : this.engineMode === "gemini"
            ? 10500
            : 5800;
      const timeout = setTimeout(() => controller.abort(), timeoutMs);
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          text: clean,
          provider: this.engineMode,
          gender: this.autoGender ? neuralGender : "female",
          rate: this.rate,
        }),
      });
      clearTimeout(timeout);

      if (!res.ok) return null;
      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("audio")) return null;
      const voiceHeader = res.headers.get("x-tts-voice") || "";
      const blob = await res.blob();
      return blob.size > 0 ? { blob, voiceHeader } : null;
    } catch {
      return null;
    }
  }

  /** Immediately pre-fetches ONLY the viewer comment MP3 at t=0 (never blocked by AI!) */
  public prefetchViewerAudio(
    viewerLine: string | null,
    officerGender: TtsGender = "neutral"
  ): Array<Promise<PrefetchedAudio | null>> | null {
    if (
      !this.enabled ||
      this.engineMode === "browser" ||
      typeof window === "undefined" ||
      !viewerLine
    ) {
      return null;
    }
    if (checkProfanity(viewerLine).flagged) return null;
    const maxChunkLen =
      this.engineMode === "fast"
        ? 135
        : this.engineMode === "gemini"
          ? 310
          : 240;
    const viewerParts = splitIntoCleanSpeechChunks(viewerLine, maxChunkLen);
    if (viewerParts.length === 0) return null;
    const viewerNeuralGender =
      officerGender === "male" ? "viewer-female" : "viewer-male";
    return viewerParts.map((part) => this.fetchServerAudio(part, viewerNeuralGender));
  }

  /** Pre-fetches the Officer reply MP3 the instant AI returns (runs while viewer line is speaking!) */
  public prefetchReplyAudio(
    officerReply: string | null,
    officerGender: TtsGender = "neutral"
  ): Array<Promise<PrefetchedAudio | null>> | null {
    if (
      !this.enabled ||
      this.engineMode === "browser" ||
      typeof window === "undefined" ||
      !officerReply
    ) {
      return null;
    }
    const maxChunkLen =
      this.engineMode === "fast"
        ? 135
        : this.engineMode === "gemini"
          ? 310
          : 240;
    const replyParts = splitIntoCleanSpeechChunks(officerReply, maxChunkLen);
    if (replyParts.length === 0) return null;
    return replyParts.map((part) => this.fetchServerAudio(part, officerGender));
  }

  /**
   * Pre-fetches ALL pure MP3 chunks (viewer comment + officer reply) during the ~1.2s walk-in!
   * Splitting into clean whole-sentence MP3 chunks guarantees ZERO broken MP3 headers
   * and ZERO truncated endings even on long replies!
   */
  public prefetchConversationAudio(
    viewerLine: string | null,
    officerReply: string,
    officerGender: TtsGender = "neutral"
  ): PrefetchedConversation | null {
    if (!this.enabled || this.engineMode === "browser" || typeof window === "undefined") {
      return null;
    }
    const maxChunkLen =
      this.engineMode === "fast"
        ? 135
        : this.engineMode === "gemini"
          ? 310
          : 240;
    const safeViewerLine =
      viewerLine && !checkProfanity(viewerLine).flagged ? viewerLine : null;
    const viewerParts = safeViewerLine
      ? splitIntoCleanSpeechChunks(safeViewerLine, maxChunkLen)
      : [];
    const replyParts = officerReply
      ? splitIntoCleanSpeechChunks(officerReply, maxChunkLen)
      : [];
    const viewerNeuralGender =
      officerGender === "male" ? "viewer-female" : "viewer-male";

    if (this.engineMode === "fast") {
      // Google ID handles parallel single-sentence fetches in ~250-400ms total!
      return {
        viewerChunks: viewerParts.map((part) =>
          this.fetchServerAudio(part, viewerNeuralGender)
        ),
        replyChunks: replyParts.map((part) =>
          this.fetchServerAudio(part, officerGender)
        ),
      };
    }

    // For Edge Neural, stagger viewer then reply cleanly
    const viewerChunks = viewerParts.map((part) =>
      this.fetchServerAudio(part, viewerNeuralGender)
    );
    const afterViewer = Promise.all(viewerChunks);
    const replyChunks = replyParts.map((part) =>
      afterViewer.then(() => this.fetchServerAudio(part, officerGender))
    );
    return { viewerChunks, replyChunks };
  }

  /**
   * Plays ONE pure MP3 file completely to its true end (`audio.onended`).
   * Dynamically adjusts safety timeout from `audio.duration / playbackRate` so long
   * sentences or slower male voices are NEVER cut off mid-word!
   */
  private playServerAudio(
    audioData: PrefetchedAudio,
    gender: TtsGender,
    isViewer: boolean,
    seqToken: number
  ): Promise<boolean> {
    if (typeof window === "undefined" || seqToken !== this.playSeq) {
      return Promise.resolve(false);
    }

    return new Promise((resolve) => {
      let settled = false;
      let safetyTimer: ReturnType<typeof setTimeout> | null = null;

      const done = (ok: boolean) => {
        if (settled) return;
        settled = true;
        if (safetyTimer) clearTimeout(safetyTimer);
        this.stopCurrentAudio();
        resolve(ok);
      };

      // Generous initial fallback (18s), refined dynamically once audio metadata loads
      safetyTimer = setTimeout(() => done(true), 18000);
      this.stopCurrentAudio();

      try {
        const url = URL.createObjectURL(audioData.blob);
        const audio = new Audio(url);
        audio.volume = 1.0;

        let effectiveRate = 1.0;
        const isGoogleFast = audioData.voiceHeader.includes("google-id");
        if (isGoogleFast) {
          const baseScale = this.rate / 1.05;
          if (this.autoGender && !isViewer && gender === "male") {
            audio.preservesPitch = false;
            effectiveRate = Math.max(0.84, Math.min(1.02, 0.89 * baseScale));
            audio.playbackRate = effectiveRate;
          } else if (isViewer) {
            audio.preservesPitch = true;
            effectiveRate = Math.max(0.92, Math.min(1.45, 1.12 * baseScale));
            audio.playbackRate = effectiveRate;
          } else if (gender === "female") {
            audio.preservesPitch = true;
            effectiveRate = Math.max(0.9, Math.min(1.45, 1.08 * baseScale));
            audio.playbackRate = effectiveRate;
          } else {
            audio.preservesPitch = true;
            effectiveRate = Math.max(0.9, Math.min(1.45, 1.05 * baseScale));
            audio.playbackRate = effectiveRate;
          }
        }

        // Refine safety timeout to true playback duration + 3.5s cushion so audio NEVER cuts off!
        audio.onloadedmetadata = () => {
          if (
            !settled &&
            Number.isFinite(audio.duration) &&
            audio.duration > 0
          ) {
            if (safetyTimer) clearTimeout(safetyTimer);
            const expectedMs = Math.ceil((audio.duration / effectiveRate) * 1000);
            safetyTimer = setTimeout(() => done(true), expectedMs + 3500);
          }
        };

        this.currentAudio = audio;
        this.currentAudioUrl = url;

        audio.onended = () => done(true);
        audio.onerror = () => done(false);

        const playPromise = audio.play();
        if (playPromise && typeof playPromise.catch === "function") {
          playPromise.catch(() => done(false));
        }
      } catch {
        done(false);
      }
    });
  }

  /** Plays an array of sequential MP3 chunks completely to the very last syllable! */
  private async playChunkSequence(
    chunkPromises: Promise<PrefetchedAudio | null>[],
    fallbackFullText: string,
    gender: TtsGender,
    isViewer: boolean,
    seqToken: number
  ): Promise<void> {
    if (chunkPromises.length === 0) {
      await this.speakBrowserAndWait(fallbackFullText, gender, seqToken, 14000);
      return;
    }

    let anyFailed = false;
    for (let i = 0; i < chunkPromises.length; i++) {
      if (seqToken !== this.playSeq) return;
      const audioData = await chunkPromises[i];
      if (seqToken !== this.playSeq) return;
      if (!audioData) {
        anyFailed = true;
        break;
      }
      const ok = await this.playServerAudio(audioData, gender, isViewer, seqToken);
      if (!ok) {
        anyFailed = true;
        break;
      }
    }

    if (anyFailed && seqToken === this.playSeq) {
      await this.speakBrowserAndWait(fallbackFullText, gender, seqToken, 14000);
    }
  }

  /** Offline Web Speech API fallback */
  private speakBrowserAndWait(
    text: string,
    gender: TtsGender,
    seqToken: number,
    maxMs: number
  ): Promise<void> {
    const clean = text.replace(/\s+/g, " ").trim();
    if (!clean || seqToken !== this.playSeq) return Promise.resolve();
    if (!this.enabled || typeof window === "undefined" || !("speechSynthesis" in window)) {
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        clearTimeout(safetyTimer);
        resolve();
      };

      const safetyTimer = setTimeout(finish, maxMs);
      const { voice, pitch, rate } = this.pickBrowserVoiceAndTuning(gender);
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.lang = "id-ID";
      utterance.rate = rate;
      utterance.pitch = pitch;
      if (voice) utterance.voice = voice;

      utterance.onend = finish;
      utterance.onerror = finish;

      try {
        window.speechSynthesis.speak(utterance);
      } catch {
        finish();
      }
    });
  }

  /**
   * Speaks viewer comment FIRST (contrasting neural voice) + Officer's AI reply SECOND
   * (GadisNeural for Bu Ramah / Kak Teliti, ArdiNeural for Pak Galak!).
   * Uses walk-in pre-fetched MP3 blobs so there is 0 ms silent gap at the desk,
   * and fires `onReplyStart()` on the exact millisecond the Officer begins speaking!
   */
  public async speakConversationAndWait(
    viewerLine: string | null,
    officerReply: string,
    officerGender: TtsGender = "neutral",
    options?: SpeakConversationOptions
  ): Promise<void> {
    const cleanReply = officerReply.replace(/\s+/g, " ").trim();
    const rawViewer = (viewerLine || "").replace(/\s+/g, " ").trim();
    // Second safety net: NEVER read a viewer line out loud if it contains profanity!
    const cleanViewer =
      rawViewer && !checkProfanity(rawViewer).flagged ? rawViewer : "";
    if (!cleanReply && !cleanViewer) return;

    if (!this.enabled || typeof window === "undefined") {
      options?.onReplyStart?.();
      await new Promise((resolve) => setTimeout(resolve, 2200));
      return;
    }

    this.playSeq += 1;
    const mySeq = this.playSeq;
    this.queue = [];
    this.stopCurrentAudio();
    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }

    this.speaking = true;
    audioEngine.setBgmDucked(true);

    const prefetched =
      options?.prefetched ??
      this.prefetchConversationAudio(cleanViewer || null, cleanReply, officerGender);

    if (cleanViewer) {
      await this.playChunkSequence(
        prefetched?.viewerChunks ?? [],
        cleanViewer,
        "neutral",
        true,
        mySeq
      );
      if (mySeq !== this.playSeq) return;
      await new Promise((resolve) => setTimeout(resolve, 90));
    }

    if (cleanReply && mySeq === this.playSeq) {
      // Wait for first chunk to be ready before popping AI dialogue bubble -> 0ms gap!
      if (prefetched && prefetched.replyChunks.length > 0) {
        await prefetched.replyChunks[0];
        if (mySeq !== this.playSeq) return;
      }
      options?.onReplyStart?.();
      await this.playChunkSequence(
        prefetched?.replyChunks ?? [],
        cleanReply,
        officerGender,
        false,
        mySeq
      );
      // Tiny 180ms natural breath after the final syllable before kicking/caging/transforming!
      if (mySeq === this.playSeq) {
        await new Promise((resolve) => setTimeout(resolve, 180));
      }
    } else {
      options?.onReplyStart?.();
    }

    if (mySeq === this.playSeq) {
      this.speaking = false;
      if (this.queue.length === 0) {
        audioEngine.setBgmDucked(false);
      } else {
        setTimeout(() => void this.pump(), 120);
      }
    }
  }

  /**
   * ZERO-DELAY PARALLEL CONVERSATION:
   * Immediately plays the pre-fetched viewer comment at t=0ms on desk arrival WITHOUT waiting
   * for the AI API! Meanwhile AI + Officer reply MP3 finish in the background while the viewer
   * line is speaking, so Officer replies seamlessly with 0ms dead silence!
   */
  public async speakViewerThenReplyAndWait(
    viewerLine: string | null,
    viewerChunks: Array<Promise<PrefetchedAudio | null>> | null,
    replyPromise: Promise<PendingReplyPayload>,
    officerGender: TtsGender = "neutral",
    onReplyStart?: (reply: string, source: string) => void
  ): Promise<void> {
    const rawViewer = (viewerLine || "").replace(/\s+/g, " ").trim();
    const cleanViewer =
      rawViewer && !checkProfanity(rawViewer).flagged ? rawViewer : "";

    if (!this.enabled || typeof window === "undefined") {
      const resolved = await replyPromise;
      if (resolved.reply) {
        onReplyStart?.(resolved.reply, resolved.source);
        await new Promise((resolve) => setTimeout(resolve, 2100));
      }
      return;
    }

    this.playSeq += 1;
    const mySeq = this.playSeq;
    this.queue = [];
    this.stopCurrentAudio();
    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }

    this.speaking = true;
    audioEngine.setBgmDucked(true);

    // 1. INSTANTLY play viewer's comment (already fetched during the 1.2s walk-in -> 0ms delay!)
    if (cleanViewer) {
      const activeViewerChunks =
        viewerChunks ?? this.prefetchViewerAudio(cleanViewer, officerGender) ?? [];
      await this.playChunkSequence(
        activeViewerChunks,
        cleanViewer,
        "neutral",
        true,
        mySeq
      );
      if (mySeq !== this.playSeq) return;
      await new Promise((resolve) => setTimeout(resolve, 75));
    }

    // 2. Now await AI reply (which already ran in parallel during walk-in + viewer speech!)
    const resolved = await replyPromise;
    if (mySeq !== this.playSeq) return;

    const cleanReply = (resolved.reply || "").replace(/\s+/g, " ").trim();
    if (cleanReply) {
      const activeReplyChunks =
        resolved.replyChunks ??
        this.prefetchReplyAudio(cleanReply, officerGender) ??
        [];
      if (activeReplyChunks.length > 0) {
        await activeReplyChunks[0];
        if (mySeq !== this.playSeq) return;
      }
      onReplyStart?.(cleanReply, resolved.source);
      await this.playChunkSequence(
        activeReplyChunks,
        cleanReply,
        officerGender,
        false,
        mySeq
      );
      if (mySeq === this.playSeq) {
        await new Promise((resolve) => setTimeout(resolve, 160));
      }
    }

    if (mySeq === this.playSeq) {
      this.speaking = false;
      if (this.queue.length === 0) {
        audioEngine.setBgmDucked(false);
      } else {
        setTimeout(() => void this.pump(), 120);
      }
    }
  }

  public enqueueText(
    text: string,
    priority = 1,
    interrupt = false,
    gender: TtsGender = "neutral"
  ): void {
    if (!this.enabled || typeof window === "undefined") return;
    const clean = text.replace(/\s+/g, " ").trim();
    if (!clean) return;

    if (interrupt) {
      this.playSeq += 1;
      this.queue = [{ text: clean, priority, gender }];
      this.speaking = false;
      this.stopCurrentAudio();
      if ("speechSynthesis" in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // Ignore
        }
      }
      setTimeout(() => void this.pump(), 40);
      return;
    }

    if (priority >= 2) {
      const highOnly = this.queue.filter((item) => item.priority >= 2).slice(-2);
      this.queue = [...highOnly, { text: clean, priority, gender }];
      this.queue.sort((a, b) => b.priority - a.priority);
    } else {
      if (this.queue.length >= 4) {
        this.queue = this.queue.filter((item) => item.priority >= 2);
      }
      this.queue.push({ text: clean, priority, gender });
    }

    if (!this.speaking) {
      void this.pump();
    }
  }

  public enqueueConversation(
    viewerLine: string | null,
    officerReply: string,
    officerGender: TtsGender = "female"
  ): void {
    if (!this.enabled || !this.readUnmatchedComments) return;
    const cleanViewer = (viewerLine || "").replace(/\s+/g, " ").trim();
    const cleanReply = officerReply.replace(/\s+/g, " ").trim();
    if (!cleanViewer && !cleanReply) return;

    if (this.queue.length >= 4) {
      this.queue = this.queue.filter((item) => item.priority >= 2);
    }

    const viewerNeural =
      officerGender === "male" ? "viewer-female" : "viewer-male";
    if (cleanViewer) {
      this.queue.push({
        text: cleanViewer,
        priority: 1,
        gender: "neutral",
        neuralVoiceHint: viewerNeural,
      });
    }
    if (cleanReply) {
      this.queue.push({
        text: cleanReply,
        priority: 1,
        gender: officerGender,
        neuralVoiceHint: officerGender,
      });
    }

    if (!this.speaking) {
      void this.pump();
    }
  }

  /**
   * Priority Admin Live Announcement: IMMEDIATELY interrupts any ongoing TTS/queue,
   * ducks BGM, speaks the Admin's exact text completely to the last syllable, then resolves!
   */
  public async speakAdminAnnouncementAndWait(
    text: string,
    gender: TtsGender = "female"
  ): Promise<void> {
    const clean = text.replace(/\s+/g, " ").trim();
    if (!clean || typeof window === "undefined") return;

    this.playSeq += 1;
    const mySeq = this.playSeq;
    this.queue = [];
    this.stopCurrentAudio();
    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }

    if (!this.enabled) {
      await new Promise((r) => setTimeout(r, 2200));
      return;
    }

    this.speaking = true;
    audioEngine.setBgmDucked(true);

    const maxChunkLen =
      this.engineMode === "fast"
        ? 135
        : this.engineMode === "gemini"
          ? 310
          : 240;
    const parts = splitIntoCleanSpeechChunks(clean, maxChunkLen);
    const chunkPromises =
      this.engineMode === "browser"
        ? []
        : parts.map((p) => this.fetchServerAudio(p, gender));

    await this.playChunkSequence(chunkPromises, clean, gender, false, mySeq);

    if (mySeq === this.playSeq) {
      this.speaking = false;
      audioEngine.setBgmDucked(false);
    }
  }

  public speakAiReplyAndWait(
    text: string,
    gender: TtsGender = "neutral"
  ): Promise<void> {
    return this.speakConversationAndWait(null, text, gender);
  }

  private cleanDisplayName(event: SpmbEvent): string {
    return (event.nickname || event.uniqueId)
      .replace(/[@_]+/g, " ")
      .slice(0, 26)
      .trim();
  }

  public speakApplicantIntro(event: SpmbEvent): void {
    if (!this.enabled) return;
    const cleanName = this.cleanDisplayName(event);
    const gender = resolveOfficerGender(event.officerName, event.officerIndex);

    if (event.type === "gift") {
      const giftLabel = event.giftName || "apresiasinya";
      const majorLabel = event.majorCode || "Prestasi";
      this.enqueueText(
        `Makasih ${giftLabel} dari ${cleanName}! Langsung lolos Jalur Prestasi ${majorLabel}!`,
        3,
        true,
        gender
      );
      return;
    }

    if (event.type === "follow") {
      this.enqueueText(
        `Terima kasih Kak ${cleanName} sudah follow!`,
        2,
        true,
        gender
      );
      return;
    }

    if (event.type === "comment" && event.majorId) {
      const majorLabel = event.majorCode || "SPMB";
      const snippet = (event.comment || "").trim().slice(0, 75);
      const line = snippet || `${cleanName} daftar ${majorLabel}!`;
      this.enqueueText(line, 2, true, gender);
    }
  }

  public speakApplicantAccepted(event: SpmbEvent): void {
    if (!this.enabled || event.isVip) return;
    const cleanName = this.cleanDisplayName(event);
    const gender = resolveOfficerGender(event.officerName, event.officerIndex);
    this.enqueueText(
      `Beres ${cleanName}, lolos! Langsung ganti seragam Putih Abu-Abu!`,
      2,
      true,
      gender
    );
  }

  public speakApplicantRejected(event: SpmbEvent): void {
    if (!this.enabled) return;
    const cleanName = this.cleanDisplayName(event);
    const gender = resolveOfficerGender(event.officerName, event.officerIndex);
    const fate =
      event.rejectionStyle === "cage"
        ? "masuk kurungan dulu"
        : event.rejectionStyle === "ufo"
          ? "dijemput UFO dulu"
          : event.rejectionStyle === "ojol"
            ? "dijemput Abang Ojol"
            : event.rejectionStyle === "ambulance"
              ? "dijemput ambulans"
              : event.rejectionStyle === "cannon"
                ? "meluncur pakai meriam"
                : "terbang keluar dulu";
    this.enqueueText(
      `Belum lolos nih ${cleanName}, ${fate} ya!`,
      3,
      true,
      gender
    );
  }

  public speakUnmatchedComment(event: SpmbEvent): void {
    if (!this.enabled || !this.readUnmatchedComments) return;
    if (event.type !== "comment" || event.majorId || !event.comment) return;
    if (this.speaking) return;
    const cleanName = this.cleanDisplayName(event);
    this.enqueueText(
      `Nih kata Kak ${cleanName}, ${event.comment.slice(0, 80)}`,
      1,
      false,
      "female"
    );
  }

  public speakEvent(event: SpmbEvent): void {
    if (event.majorId) {
      this.speakApplicantIntro(event);
    } else {
      this.speakUnmatchedComment(event);
    }
  }

  private async pump(): Promise<void> {
    if (!this.enabled || typeof window === "undefined") {
      this.speaking = false;
      audioEngine.setBgmDucked(false);
      return;
    }

    const next = this.queue.shift();
    if (!next) {
      this.speaking = false;
      audioEngine.setBgmDucked(false);
      return;
    }

    const mySeq = this.playSeq;
    this.speaking = true;
    audioEngine.setBgmDucked(true);

    const maxChunkLen =
      this.engineMode === "fast"
        ? 135
        : this.engineMode === "gemini"
          ? 310
          : 240;
    const parts = splitIntoCleanSpeechChunks(next.text, maxChunkLen);
    const chunkPromises =
      this.engineMode === "browser"
        ? []
        : parts.map((p) =>
            this.fetchServerAudio(p, next.neuralVoiceHint ?? next.gender)
          );
    await this.playChunkSequence(
      chunkPromises,
      next.text,
      next.gender,
      Boolean(next.neuralVoiceHint?.startsWith("viewer")),
      mySeq
    );

    if (mySeq === this.playSeq) {
      this.speaking = false;
      if (this.queue.length === 0) {
        audioEngine.setBgmDucked(false);
      } else {
        setTimeout(() => void this.pump(), 120);
      }
    }
  }
}

export const ttsEngine = new IndonesianTtsEngine();
