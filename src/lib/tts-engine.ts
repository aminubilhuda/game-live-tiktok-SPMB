"use client";

import { audioEngine } from "./audio-engine";
import type { SpmbEvent } from "./types";

interface TtsItem {
  text: string;
  priority: number; // higher = more important (gift: 3, follow: 2, quota: 2, comment: 1)
}

export interface TtsVoiceInfo {
  voiceURI: string;
  name: string;
  lang: string;
}

class IndonesianTtsEngine {
  private queue: TtsItem[] = [];
  private speaking = false;
  private enabled = true;
  private rate = 1.05;
  private selectedVoiceURI = "";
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

  public setVoiceURI(uri: string): void {
    this.selectedVoiceURI = uri;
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
    }));

    // Put Indonesian voices first, then Malay, then everything else
    mapped.sort((a, b) => {
      const score = (lang: string, name: string) => {
        const l = lang.toLowerCase();
        const n = name.toLowerCase();
        if (l.startsWith("id")) return 0;
        if (n.includes("indonesia") || n.includes("damayanti")) return 1;
        if (l.startsWith("ms")) return 2;
        return 3;
      };
      return score(a.lang, a.name) - score(b.lang, b.name);
    });

    return mapped;
  }

  private pickVoice(): SpeechSynthesisVoice | null {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return null;
    }
    const voices = window.speechSynthesis.getVoices();
    if (voices.length === 0) return null;

    if (this.selectedVoiceURI) {
      const exact = voices.find((v) => v.voiceURI === this.selectedVoiceURI);
      if (exact) return exact;
    }

    const idVoice =
      voices.find((v) => v.lang.toLowerCase() === "id-id") ||
      voices.find((v) => v.lang.toLowerCase().startsWith("id")) ||
      voices.find((v) => v.name.toLowerCase().includes("indonesia")) ||
      voices.find((v) => v.name.toLowerCase().includes("damayanti")) ||
      null;

    return idVoice;
  }

  public enqueueText(text: string, priority = 1): void {
    if (!this.enabled) return;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const clean = text.replace(/\s+/g, " ").trim();
    if (!clean) return;

    // Smart queue management:
    // Priority >= 2 (Follow/Gift) jumps ahead of standard comments and trims backlog
    if (priority >= 2) {
      // Keep at most 2 high-priority items queued so VIP callouts stay fresh
      const highOnly = this.queue.filter((item) => item.priority >= 2).slice(-2);
      this.queue = [...highOnly, { text: clean, priority }];
      this.queue.sort((a, b) => b.priority - a.priority);
    } else {
      // Drop stale regular comments if backlog already has 4 items
      if (this.queue.length >= 4) {
        this.queue = this.queue.filter((item) => item.priority >= 2);
      }
      this.queue.push({ text: clean, priority });
    }

    if (!this.speaking) {
      this.pump();
    }
  }

  public speakEvent(event: SpmbEvent): void {
    if (!this.enabled) return;

    const cleanName = (event.nickname || event.uniqueId)
      .replace(/[@_]+/g, " ")
      .slice(0, 26)
      .trim();

    if (event.type === "gift") {
      const giftLabel = event.giftName || "hadiah";
      const majorLabel = event.majorName || event.majorCode || "SPMB";
      this.enqueueText(
        `Luar biasa! Terima kasih Kak ${cleanName} atas ${giftLabel}, masuk Jalur Beasiswa VIP jurusan ${majorLabel}, bonus dua poin!`,
        3
      );
      return;
    }

    if (event.type === "follow") {
      const majorLabel = event.majorName || event.majorCode || "SPMB";
      this.enqueueText(
        `Selamat datang Kak ${cleanName} di Jalur Prestasi VIP jurusan ${majorLabel}!`,
        2
      );
      return;
    }

    if (event.type === "comment" && event.comment) {
      const snippet = event.comment.slice(0, 90);
      if (event.majorId && event.majorName) {
        if (event.decision === "rejected") {
          const officerClean = (event.officerName || "petugas")
            .replace(/[^\p{L}\p{N}\s]/gu, "")
            .trim();
          this.enqueueText(
            `Waduh! Kak ${cleanName} ditolak ${officerClean} dan ditendang keluar! Komen lagi atau Follow biar masuk VIP!`,
            2
          );
        } else {
          this.enqueueText(
            `Kak ${cleanName} daftar ${event.majorName}. ${snippet}`,
            1
          );
        }
      } else if (this.readUnmatchedComments) {
        this.enqueueText(`Kak ${cleanName} bilang: ${snippet}`, 1);
      }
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
    const utterance = new SpeechSynthesisUtterance(next.text);
    utterance.lang = "id-ID";
    utterance.rate = this.rate;
    utterance.pitch = 1.04;

    const voice = this.pickVoice();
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
