"use client";

import { Music, Volume2, VolumeX, X } from "lucide-react";
import { audioEngine } from "@/lib/audio-engine";
import {
  ttsEngine,
  type TtsEngineMode,
  type TtsVoiceInfo,
} from "@/lib/tts-engine";

interface AudioModalProps {
  open: boolean;
  onClose: () => void;
  schoolName: string;
  bgmEnabled: boolean;
  setBgmEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  bgmVolume: number;
  setBgmVolume: (v: number) => void;
  sfxEnabled: boolean;
  setSfxEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  ttsEnabled: boolean;
  setTtsEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  ttsEngineMode: TtsEngineMode;
  setTtsEngineMode: (m: TtsEngineMode) => void;
  ttsAutoGender: boolean;
  setTtsAutoGender: (v: boolean) => void;
  ttsRate: number;
  setTtsRate: (v: number) => void;
  readUnmatched: boolean;
  setReadUnmatched: (v: boolean) => void;
  ttsFemaleVoiceURI: string;
  setTtsFemaleVoiceURI: (v: string) => void;
  ttsMaleVoiceURI: string;
  setTtsMaleVoiceURI: (v: string) => void;
  voices: TtsVoiceInfo[];
  geminiKeyCount?: number;
  onOpenAiSettings?: () => void;
  onUnlockAudio: () => void;
}

export function AudioModal({
  open,
  onClose,
  schoolName,
  bgmEnabled,
  setBgmEnabled,
  bgmVolume,
  setBgmVolume,
  sfxEnabled,
  setSfxEnabled,
  ttsEnabled,
  setTtsEnabled,
  ttsEngineMode,
  setTtsEngineMode,
  ttsAutoGender,
  setTtsAutoGender,
  ttsRate,
  setTtsRate,
  readUnmatched,
  setReadUnmatched,
  ttsFemaleVoiceURI,
  setTtsFemaleVoiceURI,
  ttsMaleVoiceURI,
  setTtsMaleVoiceURI,
  voices,
  geminiKeyCount = 0,
  onOpenAiSettings,
  onUnlockAudio,
}: AudioModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/80 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Volume2 className="h-4 w-4 text-emerald-400" />
            <h2 className="text-sm font-black text-white">
              Pengaturan Audio BGM, SFX &amp; TTS
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 transition hover:text-white"
            aria-label="Tutup audio"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3.5 p-5">
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                onUnlockAudio();
                setBgmEnabled((v) => !v);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                bgmEnabled
                  ? "border-amber-400/50 bg-amber-400/15 text-amber-300"
                  : "border-slate-700 bg-slate-950 text-slate-400"
              }`}
            >
              <Music className="h-3.5 w-3.5" />
              <span>BGM {bgmEnabled ? "ON" : "OFF"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onUnlockAudio();
                setSfxEnabled((v) => !v);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                sfxEnabled
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                  : "border-slate-700 bg-slate-950 text-slate-400"
              }`}
            >
              {sfxEnabled ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
              <span>SFX {sfxEnabled ? "ON" : "OFF"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onUnlockAudio();
                setTtsEnabled((v) => !v);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                ttsEnabled
                  ? "border-sky-500/40 bg-sky-500/15 text-sky-300"
                  : "border-slate-700 bg-slate-950 text-slate-400"
              }`}
            >
              {ttsEnabled ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
              <span>TTS {ttsEnabled ? "ON" : "OFF"}</span>
            </button>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-300">
                Volume Musik Santai Lo-Fi (Auto-Duck TTS)
              </span>
              <span className="font-mono font-bold text-amber-300">
                {Math.round(bgmVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={bgmVolume}
              onChange={(e) => {
                onUnlockAudio();
                setBgmVolume(Number(e.target.value));
              }}
              className="w-full accent-amber-400"
            />
          </div>

          {/* TTS Engine Selector */}
          <div className="space-y-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
            <p className="text-xs font-extrabold text-emerald-300">
              ✨ Mesin Suara Bahasa Indonesia (Akrab &amp; Non-Baku)
            </p>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              <button
                type="button"
                onClick={() => setTtsEngineMode("fast")}
                className={`rounded-lg border px-2 py-2 text-[11px] font-extrabold transition ${
                  ttsEngineMode === "fast"
                    ? "border-emerald-400 bg-emerald-500/25 text-white"
                    : "border-slate-700 bg-slate-950 text-slate-400 hover:text-white"
                }`}
              >
                ⚡ Instan
              </button>
              <button
                type="button"
                onClick={() => setTtsEngineMode("neural")}
                className={`rounded-lg border px-2 py-2 text-[11px] font-bold transition ${
                  ttsEngineMode === "neural"
                    ? "border-amber-400 bg-amber-500/25 text-white"
                    : "border-slate-700 bg-slate-950 text-slate-400 hover:text-white"
                }`}
              >
                🎙️ Gadis/Ardi
              </button>
              <button
                type="button"
                onClick={() => setTtsEngineMode("gemini")}
                className={`rounded-lg border px-2 py-2 text-[11px] font-extrabold transition ${
                  ttsEngineMode === "gemini"
                    ? "border-fuchsia-400 bg-fuchsia-500/25 text-white shadow"
                    : "border-slate-700 bg-slate-950 text-slate-400 hover:text-white"
                }`}
              >
                ✨ Gemini AI
              </button>
              <button
                type="button"
                onClick={() => setTtsEngineMode("browser")}
                className={`rounded-lg border px-2 py-2 text-[11px] font-bold transition ${
                  ttsEngineMode === "browser"
                    ? "border-sky-400 bg-sky-500/25 text-white"
                    : "border-slate-700 bg-slate-950 text-slate-400 hover:text-white"
                }`}
              >
                Offline
              </button>
            </div>
            <p className="text-[11px] text-slate-300">
              {ttsEngineMode === "fast"
                ? "Google ID Instan (~0,3 detik) — super cepat & fasih! Bu Ramah cerah, Pak Galak suara lebih berat."
                : ttsEngineMode === "neural"
                  ? "Microsoft Neural (GadisNeural Cewek & ArdiNeural Cowok) — fasih, gratis tanpa batas kuota."
                  : ttsEngineMode === "gemini"
                    ? "Google AI Studio TTS (Kore Cewek / Fenrir Cowok / Aoede) — paling natural! Rotasi multi API Key & fallback otomatis ke Gadis/Ardi saat limit 429."
                    : "Web Speech API lokal perangkat (bisa jalan 100% offline)."}
            </p>
            {ttsEngineMode === "gemini" && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-fuchsia-400/35 bg-fuchsia-950/35 px-2.5 py-1.5 text-[10.5px]">
                {geminiKeyCount > 0 ? (
                  <span className="font-bold text-fuchsia-200">
                    🔑 {geminiKeyCount} API Key Gemini aktif (rotasi &amp; failover otomatis)
                  </span>
                ) : (
                  <span className="font-bold text-amber-300">
                    ⚠️ Belum ada Gemini API Key — otomatis fallback ke Gadis/Ardi
                  </span>
                )}
                {onOpenAiSettings && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAiSettings();
                    }}
                    className="shrink-0 rounded-md border border-fuchsia-400/50 bg-fuchsia-500/20 px-2 py-0.5 font-extrabold text-fuchsia-100 hover:bg-fuchsia-500/35"
                  >
                    Atur Key
                  </button>
                )}
              </div>
            )}
          </div>

          {ttsEngineMode === "browser" && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-pink-300">
                  👩 Suara Cewek
                </label>
                <select
                  value={ttsFemaleVoiceURI}
                  onChange={(e) => setTtsFemaleVoiceURI(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100"
                >
                  {voices.length === 0 && <option value="">Default Browser</option>}
                  {voices.map((v) => (
                    <option key={`f-${v.voiceURI}`} value={v.voiceURI}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-sky-300">
                  👨 Suara Cowok
                </label>
                <select
                  value={ttsMaleVoiceURI}
                  onChange={(e) => setTtsMaleVoiceURI(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100"
                >
                  {voices.length === 0 && <option value="">Default Browser</option>}
                  {voices.map((v) => (
                    <option key={`m-${v.voiceURI}`} value={v.voiceURI}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-300">Kecepatan Bicara TTS</span>
              <span className="font-mono font-bold text-amber-300">
                {ttsRate.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min={0.7}
              max={1.5}
              step={0.05}
              value={ttsRate}
              onChange={(e) => setTtsRate(Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-[11px] font-bold text-amber-200">
              <span>Auto Cewek/Cowok</span>
              <input
                type="checkbox"
                checked={ttsAutoGender}
                onChange={(e) => setTtsAutoGender(e.target.checked)}
                className="h-4 w-4 accent-amber-400"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-[11px] font-semibold text-slate-300">
              <span>Baca komen bebas</span>
              <input
                type="checkbox"
                checked={readUnmatched}
                onChange={(e) => setReadUnmatched(e.target.checked)}
                className="h-4 w-4 accent-amber-400"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                onUnlockAudio();
                if (sfxEnabled) audioEngine.playStampChime();
                ttsEngine.enqueueText(
                  `Hai gaes! Bareng Bu Ramah nih di ${schoolName}! Yuk cepetan ketik jurusan favoritmu di komen, seru banget lho!`,
                  2,
                  true,
                  "female"
                );
              }}
              className="rounded-xl border border-pink-500/40 bg-pink-500/15 py-2 text-xs font-bold text-pink-200 transition hover:bg-pink-500/25"
            >
              👩 Tes Bu Ramah
            </button>
            <button
              type="button"
              onClick={() => {
                onUnlockAudio();
                if (sfxEnabled) audioEngine.playRejectBuzzer();
                ttsEngine.enqueueText(
                  `Woy dengerin nih! Pak Galak lagi jaga meja di ${schoolName}! Berkasmu udah beres belum? Kalau belum, siap-siap masuk kurungan ya!`,
                  2,
                  true,
                  "male"
                );
              }}
              className="rounded-xl border border-sky-500/40 bg-sky-500/15 py-2 text-xs font-bold text-sky-200 transition hover:bg-sky-500/25"
            >
              👨 Tes Pak Galak
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
