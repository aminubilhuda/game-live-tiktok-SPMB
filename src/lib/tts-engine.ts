"use client";

import { audioEngine } from "./audio-engine";
import type { SpmbEvent } from "./types";

export type TtsGender = "female" | "male" | "neutral";
export type TtsEngineMode = "neural" | "browser";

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
  officerIndex?: number | null
): TtsGender {
  const name = (officerName || "").toLowerCase().trim();
  if (/(^|\s)(bu|ibu|mbak|teteh|teh|neng)(\s|$)/i.test(name)) return "female";
  if (/(^|\s)(pak|bapak|mas|bang|om|kang)(\s|$)/i.test(name)) return "male";
  if (officerIndex === 0) return "female";
  if (officerIndex === 2) return "male";
  return "neutral";
}

export interface PrefetchedConversation {
  viewerPromise: Promise<Blob | null>;
  replyPromise: Promise<Blob | null>;
}

export interface SpeakConversationOptions {
  prefetched?: PrefetchedConversation | null;
  onReplyStart?: () => void;
}

class IndonesianTtsEngine {
  private queue: TtsItem[] = [];
  private speaking = false;
  private enabled = true;
  private engineMode: TtsEngineMode = "neural";
  private rate = 1.05;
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

  /** Fetches ultra-fluent Indonesian Neural MP3 (GadisNeural / ArdiNeural) from /api/tts */
  private async fetchNeuralAudioBlob(
    text: string,
    neuralGender: string
  ): Promise<Blob | null> {
    if (this.engineMode !== "neural" || typeof window === "undefined") {
      return null;
    }
    const clean = text.replace(/\s+/g, " ").trim();
    if (!clean) return null;

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7500);
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          text: clean,
          gender: this.autoGender ? neuralGender : "female",
          rate: this.rate,
        }),
      });
      clearTimeout(timeout);

      if (!res.ok) return null;
      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("audio")) return null;
      const blob = await res.blob();
      return blob.size > 0 ? blob : null;
    } catch {
      return null;
    }
  }

  /**
   * Starts staggered Neural MP3 pre-fetching while the 3D student walks to the desk (~1.5s):
   * - viewerLine (~0.8s) downloads first so it's 100% READY before arrival (0 ms delay!).
   * - officerReply downloads right behind it while viewerLine is playing (0 ms gap between voices!).
   */
  public prefetchConversationAudio(
    viewerLine: string | null,
    officerReply: string,
    officerGender: TtsGender = "neutral"
  ): PrefetchedConversation | null {
    if (!this.enabled || this.engineMode !== "neural" || typeof window === "undefined") {
      return null;
    }
    const cleanViewer = (viewerLine || "").replace(/\s+/g, " ").trim();
    const cleanReply = officerReply.replace(/\s+/g, " ").trim();
    const viewerNeuralGender =
      officerGender === "male" ? "viewer-female" : "viewer-male";

    const viewerPromise = cleanViewer
      ? this.fetchNeuralAudioBlob(cleanViewer, viewerNeuralGender)
      : Promise.resolve(null);

    // Stagger reply slightly after viewer starts/completes so Microsoft Edge never throttles concurrent bursts!
    const replyPromise = cleanReply
      ? viewerPromise.then(() =>
          this.fetchNeuralAudioBlob(cleanReply, officerGender)
        )
      : Promise.resolve(null);

    return { viewerPromise, replyPromise };
  }

  /** Plays a fetched Neural MP3 blob cleanly and resolves when finished (or aborted). */
  private playAudioBlob(
    blob: Blob,
    seqToken: number,
    maxMs: number
  ): Promise<boolean> {
    if (typeof window === "undefined" || seqToken !== this.playSeq) {
      return Promise.resolve(false);
    }

    return new Promise((resolve) => {
      let settled = false;
      const done = (ok: boolean) => {
        if (settled) return;
        settled = true;
        clearTimeout(safetyTimer);
        this.stopCurrentAudio();
        resolve(ok);
      };

      const safetyTimer = setTimeout(() => done(true), maxMs);
      this.stopCurrentAudio();

      try {
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audio.volume = 1.0;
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
    const cleanViewer = (viewerLine || "").replace(/\s+/g, " ").trim();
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
      const viewerBlob = prefetched ? await prefetched.viewerPromise : null;
      if (mySeq !== this.playSeq) return;
      let played = false;
      if (viewerBlob) {
        played = await this.playAudioBlob(viewerBlob, mySeq, 5500);
      }
      if (!played && mySeq === this.playSeq) {
        await this.speakBrowserAndWait(cleanViewer, "neutral", mySeq, 4200);
      }
      if (mySeq !== this.playSeq) return;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }

    if (cleanReply && mySeq === this.playSeq) {
      const replyBlob = prefetched ? await prefetched.replyPromise : null;
      if (mySeq !== this.playSeq) return;
      // Pop the AI Officer dialogue bubble at the EXACT millisecond the Officer speaks!
      options?.onReplyStart?.();
      let played = false;
      if (replyBlob) {
        played = await this.playAudioBlob(replyBlob, mySeq, 9000);
      }
      if (!played && mySeq === this.playSeq) {
        await this.speakBrowserAndWait(cleanReply, officerGender, mySeq, 7500);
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
      const giftLabel = event.giftName || "hadiah";
      const majorLabel = event.majorName || event.majorCode || "SPMB";
      this.enqueueText(
        `Luar biasa! Terima kasih Kak ${cleanName} atas ${giftLabel}, masuk Jalur Beasiswa VIP jurusan ${majorLabel}, bonus dua poin!`,
        3,
        true,
        gender
      );
      return;
    }

    if (event.type === "follow") {
      const majorLabel = event.majorName || event.majorCode || "SPMB";
      this.enqueueText(
        `Selamat datang Kak ${cleanName} di Jalur Prestasi VIP jurusan ${majorLabel}!`,
        2,
        true,
        gender
      );
      return;
    }

    if (event.type === "comment" && event.majorId) {
      const majorLabel = event.majorName || event.majorCode || "SPMB";
      const snippet = (event.comment || "").slice(0, 80);
      const line = snippet
        ? `Kak ${cleanName} daftar ${majorLabel}. ${snippet}`
        : `Kak ${cleanName} mendaftar ke jurusan ${majorLabel}.`;
      this.enqueueText(line, 2, true, gender);
    }
  }

  public speakApplicantAccepted(event: SpmbEvent): void {
    if (!this.enabled || event.isVip) return;
    const cleanName = this.cleanDisplayName(event);
    const gender = resolveOfficerGender(event.officerName, event.officerIndex);
    this.enqueueText(
      `Selamat Kak ${cleanName}, diterima! Resmi seragam Putih Abu-Abu!`,
      2,
      true,
      gender
    );
  }

  public speakApplicantRejected(event: SpmbEvent): void {
    if (!this.enabled) return;
    const cleanName = this.cleanDisplayName(event);
    const gender = resolveOfficerGender(event.officerName, event.officerIndex);
    const officerClean = (event.officerName || "petugas")
      .replace(/[^\p{L}\p{N}\s]/gu, "")
      .trim();
    const fate =
      event.rejectionStyle === "cage"
        ? "masuk penjara besi"
        : event.rejectionStyle === "ufo"
          ? "diculik UFO alien"
          : "ditendang keluar";
    this.enqueueText(
      `Waduh! Kak ${cleanName} ditolak ${officerClean} dan ${fate}!`,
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
      `Kak ${cleanName} bilang: ${event.comment.slice(0, 80)}`,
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

    const blob = await this.fetchNeuralAudioBlob(
      next.text,
      next.neuralVoiceHint ?? next.gender
    );
    if (mySeq !== this.playSeq) return;

    let played = false;
    if (blob) {
      played = await this.playAudioBlob(blob, mySeq, 8500);
    }
    if (!played && mySeq === this.playSeq) {
      await this.speakBrowserAndWait(next.text, next.gender, mySeq, 7500);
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
}

export const ttsEngine = new IndonesianTtsEngine();
