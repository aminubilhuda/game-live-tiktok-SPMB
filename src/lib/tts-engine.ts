"use client";

import { audioEngine } from "./audio-engine";
import type { SpmbEvent } from "./types";

export type TtsGender = "female" | "male" | "neutral";

interface TtsItem {
  text: string;
  priority: number; // higher = more important (gift: 3, follow: 2, quota: 2, comment: 1)
  gender: TtsGender;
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

class IndonesianTtsEngine {
  private queue: TtsItem[] = [];
  private speaking = false;
  private enabled = true;
  private rate = 1.05;
  private autoGender = true;
  private femaleVoiceURI = "";
  private maleVoiceURI = "";
  private readUnmatchedComments = true;

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.clear();
    }
  }

  public setRate(rate: number): void {
    this.rate = Math.max(0.65, Math.min(1.6, rate));
  }

  public setAutoGender(value: boolean): void {
    this.autoGender = value;
  }

  /** Backward-compatible setter maps to default female/primary voice */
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

  public clear(): void {
    this.queue = [];
    this.speaking = false;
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

    // Put Indonesian voices first, then Malay, then everything else
    mapped.sort((a, b) => {
      const score = (lang: string, name: string) => {
        const l = lang.toLowerCase();
        const n = name.toLowerCase();
        if (l.startsWith("id")) return 0;
        if (n.includes("indonesia") || n.includes("damayanti") || n.includes("gadis") || n.includes("ardi")) return 1;
        if (l.startsWith("ms")) return 2;
        return 3;
      };
      return score(a.lang, a.name) - score(b.lang, b.name);
    });

    return mapped;
  }

  private pickVoiceAndTuning(gender: TtsGender): {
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
        // Fallback to primary Indonesian voice with deeper pitch shaping so Indonesian stays clear!
        chosen = voices.find((v) => v.voiceURI === this.femaleVoiceURI) ?? null;
      }
      if (!chosen) {
        chosen = idVoices[0] ?? null;
      }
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

    // Shape pitch & rate so Bu Ramah clearly sounds female and Pak Galak clearly sounds male,
    // even on devices that only have a single Indonesian voice installed (e.g. Damayanti/Google ID)!
    let pitch = 1.04;
    let rate = this.rate;

    if (effectiveGender === "female") {
      pitch = chosenHint === "male" ? 1.32 : 1.16;
      rate = Math.min(1.6, this.rate * 1.02);
    } else if (effectiveGender === "male") {
      pitch = chosenHint === "male" ? 0.92 : 0.68;
      rate = Math.max(0.68, this.rate * 0.95);
    } else {
      pitch = 1.04;
      rate = this.rate;
    }

    return { voice: chosen, pitch, rate };
  }

  public enqueueText(
    text: string,
    priority = 1,
    interrupt = false,
    gender: TtsGender = "neutral"
  ): void {
    if (!this.enabled) return;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const clean = text.replace(/\s+/g, " ").trim();
    if (!clean) return;

    if (interrupt) {
      this.queue = [{ text: clean, priority, gender }];
      this.speaking = false;
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
      setTimeout(() => this.pump(), 40);
      return;
    }

    // Smart queue management:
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
      this.pump();
    }
  }

  private cleanDisplayName(event: SpmbEvent): string {
    return (event.nickname || event.uniqueId)
      .replace(/[@_]+/g, " ")
      .slice(0, 26)
      .trim();
  }

  /**
   * Speaks a single utterance and resolves when finished (or after maxMs safety timeout).
   */
  private speakSingleAndWait(
    text: string,
    gender: TtsGender,
    maxMs: number
  ): Promise<void> {
    const clean = text.replace(/\s+/g, " ").trim();
    if (!clean) return Promise.resolve();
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
      const { voice, pitch, rate } = this.pickVoiceAndTuning(gender);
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
   * Speaks the viewer's comment FIRST (neutral viewer voice), then the Officer's AI reply
   * in the Officer's gender voice (Bu=Cewek, Pak=Cowok!), resolving once both finish.
   */
  public async speakConversationAndWait(
    viewerLine: string | null,
    officerReply: string,
    officerGender: TtsGender = "neutral"
  ): Promise<void> {
    const cleanReply = officerReply.replace(/\s+/g, " ").trim();
    const cleanViewer = (viewerLine || "").replace(/\s+/g, " ").trim();
    if (!cleanReply && !cleanViewer) return;

    // If TTS is disabled or unavailable, wait ~2.2s so viewers can read the AI bubble
    if (!this.enabled || typeof window === "undefined" || !("speechSynthesis" in window)) {
      await new Promise((resolve) => setTimeout(resolve, 2200));
      return;
    }

    this.queue = [];
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }

    this.speaking = true;
    audioEngine.setBgmDucked(true);

    if (cleanViewer) {
      await this.speakSingleAndWait(cleanViewer, "neutral", 3400);
      await new Promise((resolve) => setTimeout(resolve, 140));
    }

    if (cleanReply) {
      await this.speakSingleAndWait(cleanReply, officerGender, 6000);
    }

    this.speaking = false;
    if (this.queue.length === 0) {
      audioEngine.setBgmDucked(false);
    } else {
      setTimeout(() => this.pump(), 120);
    }
  }

  /**
   * Queues a 2-step conversation (viewer comment first, then Officer AI reply)
   * for unmatched/general live chat comments without cutting off active 3D scenes.
   */
  public enqueueConversation(
    viewerLine: string | null,
    officerReply: string,
    officerGender: TtsGender = "female"
  ): void {
    if (!this.enabled || !this.readUnmatchedComments) return;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    const cleanViewer = (viewerLine || "").replace(/\s+/g, " ").trim();
    const cleanReply = officerReply.replace(/\s+/g, " ").trim();
    if (!cleanViewer && !cleanReply) return;

    // Keep backlog compact so general Q&A stays fresh
    if (this.queue.length >= 4) {
      this.queue = this.queue.filter((item) => item.priority >= 2);
    }

    if (cleanViewer) {
      this.queue.push({ text: cleanViewer, priority: 1, gender: "neutral" });
    }
    if (cleanReply) {
      this.queue.push({ text: cleanReply, priority: 1, gender: officerGender });
    }

    if (!this.speaking) {
      this.pump();
    }
  }

  /** Speaks an AI officer reply using the Officer's gender voice (Bu=Cewek, Pak=Cowok!) */
  public speakAiReplyAndWait(
    text: string,
    gender: TtsGender = "neutral"
  ): Promise<void> {
    return this.speakConversationAndWait(null, text, gender);
  }

  /** Called right when a 3D character actually steps onto the stage (synced 1:1 with visual!) */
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

  /** Called right when the active 3D character transforms into Putih Abu-Abu! */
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

  /** Called right when the Officer rejects the active 3D character! */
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

  /** For general chat comments that do not match any major (no 3D character spawned) */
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

  private pump(): void {
    if (!this.enabled) {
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

    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      this.speaking = false;
      audioEngine.setBgmDucked(false);
      return;
    }

    this.speaking = true;
    audioEngine.setBgmDucked(true);
    const { voice, pitch, rate } = this.pickVoiceAndTuning(next.gender);
    const utterance = new SpeechSynthesisUtterance(next.text);
    utterance.lang = "id-ID";
    utterance.rate = rate;
    utterance.pitch = pitch;
    if (voice) {
      utterance.voice = voice;
    }

    const done = () => {
      this.speaking = false;
      if (this.queue.length === 0) {
        audioEngine.setBgmDucked(false);
      }
      setTimeout(() => this.pump(), 120);
    };

    utterance.onend = done;
    utterance.onerror = done;

    try {
      window.speechSynthesis.speak(utterance);
    } catch {
      this.speaking = false;
      audioEngine.setBgmDucked(false);
    }
  }
}

export const ttsEngine = new IndonesianTtsEngine();
