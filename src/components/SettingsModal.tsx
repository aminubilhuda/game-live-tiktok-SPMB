"use client";

import { useState } from "react";
import {
  Bot,
  Eye,
  EyeOff,
  Globe,
  GraduationCap,
  RotateCcw,
  Save,
  Settings2,
  ShieldCheck,
  UserCheck,
  X,
} from "lucide-react";
import {
  DEFAULT_AI_SYSTEM_PROMPT,
  DEFAULT_BLOCKED_WORDS,
  OFFICER_PROFILES,
} from "@/lib/defaults";
import type {
  AiProviderMode,
  MajorConfig,
  OfficerGender,
  OfficerProfile,
  SchoolConfig,
} from "@/lib/types";

type SettingsTab = "school" | "ai" | "officers" | "majors" | "antispam";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  draftConfig: SchoolConfig | null;
  setDraftConfig: React.Dispatch<React.SetStateAction<SchoolConfig | null>>;
  keywordInputs: Record<string, string>;
  setKeywordInputs: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  blockedWordsInput: string;
  setBlockedWordsInput: (v: string) => void;
  savingConfig: boolean;
  saveNotice: string | null;
  onSaveConfig: (e: React.FormEvent) => void;
  onResetDefaults: () => void;
  onUpdateOfficerDraft: (idx: number, patch: Partial<OfficerProfile>) => void;
  onUpdateMajorDraft: (idx: number, patch: Partial<MajorConfig>) => void;
  aiTestQuestion: string;
  setAiTestQuestion: (v: string) => void;
  testingAi: boolean;
  aiTestResult: string | null;
  onTestAiConnection: () => void;
}

export function SettingsModal({
  open,
  onClose,
  draftConfig,
  setDraftConfig,
  keywordInputs,
  setKeywordInputs,
  blockedWordsInput,
  setBlockedWordsInput,
  savingConfig,
  saveNotice,
  onSaveConfig,
  onResetDefaults,
  onUpdateOfficerDraft,
  onUpdateMajorDraft,
  aiTestQuestion,
  setAiTestQuestion,
  testingAi,
  aiTestResult,
  onTestAiConnection,
}: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsTab>("school");
  const [showApiKey, setShowApiKey] = useState(false);

  if (!open || !draftConfig) return null;

  const officers =
    draftConfig.officers && draftConfig.officers.length >= 3
      ? draftConfig.officers
      : OFFICER_PROFILES;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <form
        onSubmit={onSaveConfig}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/80 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-400 text-stone-950">
              <Settings2 className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-black text-white">
                Pengaturan Sekolah, AI, Petugas &amp; Jurusan
              </h2>
              <p className="text-[11px] text-slate-400">
                Perubahan tersimpan lokal &amp; langsung tersinkron real-time ke{" "}
                <code className="font-mono text-sky-300">/overlay</code>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 transition hover:text-white"
            aria-label="Tutup pengaturan"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 5 Clean Horizontal Tabs */}
        <div className="grid grid-cols-5 gap-1.5 border-b border-slate-800 bg-slate-950/40 px-5 py-2.5">
          {(
            [
              { id: "school", label: "Sekolah & QR", icon: Globe },
              { id: "ai", label: "AI & Prompt", icon: Bot },
              { id: "officers", label: "3 Petugas", icon: UserCheck },
              { id: "majors", label: "5 Jurusan", icon: GraduationCap },
              { id: "antispam", label: "Anti-Spam", icon: ShieldCheck },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
                  active
                    ? "bg-amber-400 text-stone-950 shadow"
                    : "border border-slate-800 bg-slate-900/80 text-slate-300 hover:border-slate-600 hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === "school" && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                  Identitas Sekolah &amp; Papan 3D
                </h3>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                    Nama Sekolah (Papan 3D &amp; Meja)
                  </label>
                  <input
                    type="text"
                    value={draftConfig.schoolName}
                    onChange={(e) =>
                      setDraftConfig({ ...draftConfig, schoolName: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                    Judul Papan 3D
                  </label>
                  <input
                    type="text"
                    value={draftConfig.boardTitle}
                    onChange={(e) =>
                      setDraftConfig({ ...draftConfig, boardTitle: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                    Handle TikTok
                  </label>
                  <input
                    type="text"
                    value={draftConfig.tiktokHandle}
                    onChange={(e) =>
                      setDraftConfig({ ...draftConfig, tiktokHandle: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-sky-300">
                    <Globe className="h-3 w-3" />
                    <span>Link Website Daftar Asli (Badge, QR &amp; Kartu Pelajar)</span>
                  </label>
                  <input
                    type="text"
                    value={draftConfig.schoolWebsite ?? ""}
                    onChange={(e) =>
                      setDraftConfig({ ...draftConfig, schoolWebsite: e.target.value })
                    }
                    placeholder="spmb.smkabdinegaratuban.sch.id"
                    className="w-full rounded-lg border border-sky-500/40 bg-slate-900 px-3 py-2 font-mono text-xs text-sky-200 focus:border-sky-400 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-3 rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-4">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                  Mode Aman TikTok, QR &amp; Auto-Promo
                </h3>

                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border-2 border-emerald-400/50 bg-emerald-500/15 px-3 py-2.5">
                  <div>
                    <p className="text-xs font-black text-emerald-200">
                      🛡️ Mode Aman TikTok (Anti Pembatasan LIVE)
                    </p>
                    <p className="text-[10px] leading-snug text-slate-200">
                      Menyembunyikan QR Code, link website luar, teks ajakan
                      Follow/Gift/Tap Layar di overlay, serta menyaring URL luar dari
                      jawaban AI &amp; kartu pelajar.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={draftConfig.tiktokSafeMode ?? true}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        tiktokSafeMode: e.target.checked,
                      })
                    }
                    className="h-4 w-4 shrink-0 accent-emerald-400"
                  />
                </label>

                <label
                  className={`flex cursor-pointer items-center justify-between rounded-lg border border-emerald-500/30 bg-slate-900/70 px-3 py-2 text-xs font-bold ${
                    draftConfig.tiktokSafeMode !== false
                      ? "text-slate-400 opacity-60"
                      : "text-emerald-200"
                  }`}
                >
                  <span>📱 Tampilkan QR Code Daftar Asli di Overlay</span>
                  <input
                    type="checkbox"
                    checked={draftConfig.showQrCode ?? false}
                    onChange={(e) =>
                      setDraftConfig({ ...draftConfig, showQrCode: e.target.checked })
                    }
                    className="h-4 w-4 accent-emerald-400"
                  />
                </label>

                <div className="flex items-center justify-between rounded-lg border border-amber-400/30 bg-slate-900/70 px-3 py-2.5">
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-amber-200">
                    <input
                      type="checkbox"
                      checked={draftConfig.autoPromoEnabled ?? true}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          autoPromoEnabled: e.target.checked,
                        })
                      }
                      className="h-4 w-4 accent-amber-400"
                    />
                    <span>⏱️ Auto-Promo Suara &amp; QR tiap</span>
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={draftConfig.autoPromoIntervalMinutes ?? 4}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          autoPromoIntervalMinutes: Math.max(
                            1,
                            Math.min(30, Number(e.target.value) || 4)
                          ),
                        })
                      }
                      className="w-14 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-center font-mono text-xs font-bold text-amber-300"
                    />
                    <span className="text-[11px] text-slate-400">menit</span>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    Teks Auto-Promo Suara &amp; Banner
                  </label>
                  <textarea
                    rows={4}
                    value={draftConfig.autoPromoText ?? ""}
                    onChange={(e) =>
                      setDraftConfig({ ...draftConfig, autoPromoText: e.target.value })
                    }
                    placeholder="Gunakan {schoolName} dan {website}..."
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs leading-relaxed text-slate-100 focus:border-emerald-400 focus:outline-none"
                  />
                  <p className="mt-1 text-[10px] text-slate-400">
                    Gunakan <code className="text-emerald-300">{`{schoolName}`}</code> dan{" "}
                    <code className="text-emerald-300">{`{website}`}</code> agar otomatis
                    mengikuti nama &amp; link website di sebelah kiri.
                  </p>
                </div>
              </div>
            </div>
          )}

          {tab === "ai" && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-[360px_1fr]">
              <div className="space-y-3 rounded-xl border border-amber-400/30 bg-slate-950/75 p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                    Koneksi AI (Groq Gratis &amp; Gemini)
                  </h3>
                  <label className="flex cursor-pointer items-center gap-1.5 text-xs font-bold text-slate-200">
                    <input
                      type="checkbox"
                      checked={draftConfig.aiEnabled ?? true}
                      onChange={(e) =>
                        setDraftConfig({ ...draftConfig, aiEnabled: e.target.checked })
                      }
                      className="h-4 w-4 accent-amber-400"
                    />
                    <span>{draftConfig.aiEnabled ? "ON" : "OFF"}</span>
                  </label>
                </div>

                {/* Provider Mode Switcher */}
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                    Prioritas Provider (Auto-Failover saat Limit 429)
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: "auto", label: "Auto ⚡" },
                        { id: "groq", label: "Groq Gratis" },
                        { id: "gemini", label: "Gemini" },
                      ] as const
                    ).map((p) => {
                      const active = (draftConfig.aiProvider ?? "auto") === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() =>
                            setDraftConfig({
                              ...draftConfig,
                              aiProvider: p.id as AiProviderMode,
                            })
                          }
                          className={`rounded-lg border px-2 py-1.5 text-[11px] font-extrabold transition ${
                            active
                              ? "border-amber-400 bg-amber-400 text-stone-950 shadow"
                              : "border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500"
                          }`}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Groq AI Block (Recommended Free Tier: ~14,400 req/day, ~0.3s!) */}
                <div className="space-y-2 rounded-lg border border-emerald-500/35 bg-emerald-950/20 p-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-extrabold text-emerald-300">
                      ⚡ Groq API Key (Gratis 14.400/hari • ~0,3s)
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowApiKey((v) => !v)}
                      className="text-[10px] font-bold text-slate-400 hover:text-white"
                    >
                      {showApiKey ? "Sembunyikan" : "Lihat Key"}
                    </button>
                  </div>
                  <input
                    type={showApiKey ? "text" : "password"}
                    value={draftConfig.groqApiKey ?? ""}
                    onChange={(e) =>
                      setDraftConfig({ ...draftConfig, groqApiKey: e.target.value })
                    }
                    placeholder="gsk_... (bisa banyak key, pisah koma)"
                    className="w-full rounded-lg border border-emerald-500/35 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-white focus:border-emerald-400 focus:outline-none"
                  />
                  <select
                    value={draftConfig.groqModel || "llama-3.3-70b-versatile"}
                    onChange={(e) =>
                      setDraftConfig({ ...draftConfig, groqModel: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] text-slate-100 focus:border-emerald-400 focus:outline-none"
                  >
                    <option value="llama-3.3-70b-versatile">
                      llama-3.3-70b-versatile (Paling Lucu &amp; Natural ~0,4s)
                    </option>
                    <option value="llama-3.1-8b-instant">
                      llama-3.1-8b-instant (Kuota 14.400/hari &amp; ~0,25s)
                    </option>
                    <option value="meta-llama/llama-4-scout-17b-16e-instruct">
                      llama-4-scout-17b (Cepat &amp; Cerdas)
                    </option>
                  </select>
                  <p className="text-[10px] text-slate-400">
                    Ambil key gratis tanpa kartu kredit di{" "}
                    <span className="font-mono text-emerald-300">
                      console.groq.com/keys
                    </span>
                  </p>
                </div>

                {/* Gemini AI Block (Multi-Account Key Pool + Auto-Failover for Chat & Gemini TTS!) */}
                {(() => {
                  const geminiCount = (draftConfig.geminiApiKey || "")
                    .split(/[\r\n,;\s]+/)
                    .map((k) => k.trim())
                    .filter((k) => k.length >= 12).length;
                  return (
                    <div className="space-y-2 rounded-lg border border-sky-500/35 bg-sky-950/20 p-2.5">
                      <div className="flex items-center justify-between gap-1.5">
                        <label className="text-[11px] font-extrabold text-sky-300">
                          🔑 Gemini API Key (Multi-Akun • Chat &amp; TTS)
                        </label>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[9.5px] font-black ${
                              geminiCount > 0
                                ? "bg-emerald-500/20 text-emerald-300"
                                : "bg-slate-800 text-slate-400"
                            }`}
                          >
                            {geminiCount} Key
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowApiKey((v) => !v)}
                            className="rounded border border-slate-700 bg-slate-800 p-1 text-slate-300 hover:text-white"
                            title={showApiKey ? "Sembunyikan key" : "Tampilkan key"}
                          >
                            {showApiKey ? (
                              <EyeOff className="h-3 w-3" />
                            ) : (
                              <Eye className="h-3 w-3" />
                            )}
                          </button>
                        </div>
                      </div>
                      <textarea
                        rows={3}
                        value={draftConfig.geminiApiKey ?? ""}
                        onChange={(e) =>
                          setDraftConfig({
                            ...draftConfig,
                            geminiApiKey: e.target.value,
                          })
                        }
                        style={
                          showApiKey
                            ? undefined
                            : ({ WebkitTextSecurity: "disc" } as React.CSSProperties)
                        }
                        placeholder={"Tempel banyak API Key (1 key per baris atau pisah koma):\nAIzaSy_akun1...\nAIzaSy_akun2...\nAIzaSy_akun3..."}
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] leading-snug text-white focus:border-sky-400 focus:outline-none"
                      />
                      <p className="text-[10px] leading-snug text-slate-400">
                        Bisa masukkan banyak API Key dari beberapa akun Google AI Studio.
                        Saat 1 akun kena limit <code className="text-amber-300">429</code>,
                        otomatis pindah ke akun berikutnya (dipakai untuk AI Jawab &amp;{" "}
                        <span className="text-fuchsia-300">Gemini AI TTS</span>)!
                      </p>
                      <div className="grid grid-cols-1 gap-1.5">
                        <select
                          value={draftConfig.geminiModel || "gemini-flash-lite-latest"}
                          onChange={(e) =>
                            setDraftConfig({
                              ...draftConfig,
                              geminiModel: e.target.value,
                            })
                          }
                          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] text-slate-100 focus:border-sky-400 focus:outline-none"
                          title="Model teks AI Gemini"
                        >
                          <option value="gemini-flash-lite-latest">
                            Teks: gemini-flash-lite-latest (Tercepat ~1,2s)
                          </option>
                          <option value="gemini-3.1-flash-lite">
                            Teks: gemini-3.1-flash-lite (Ultra Cepat ~1,1s)
                          </option>
                          <option value="gemini-2.5-flash">
                            Teks: gemini-2.5-flash (Standar)
                          </option>
                        </select>
                        <select
                          value={
                            draftConfig.geminiTtsModel ||
                            "gemini-2.5-flash-preview-tts"
                          }
                          onChange={(e) =>
                            setDraftConfig({
                              ...draftConfig,
                              geminiTtsModel: e.target.value,
                            })
                          }
                          className="w-full rounded-lg border border-fuchsia-500/35 bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] text-fuchsia-200 focus:border-fuchsia-400 focus:outline-none"
                          title="Model suara Gemini AI Studio TTS"
                        >
                          <option value="gemini-2.5-flash-preview-tts">
                            Suara TTS: gemini-2.5-flash-preview-tts (Cepat &amp; Fasih)
                          </option>
                          <option value="gemini-2.5-pro-preview-tts">
                            Suara TTS: gemini-2.5-pro-preview-tts (Kualitas Pro)
                          </option>
                        </select>
                      </div>
                    </div>
                  );
                })()}

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                    Pertanyaan Uji Coba AI
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={aiTestQuestion}
                      onChange={(e) => setAiTestQuestion(e.target.value)}
                      placeholder="Contoh: bu saya mau bersekolah di sini"
                      className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={onTestAiConnection}
                      disabled={testingAi}
                      className="shrink-0 rounded-lg border border-amber-400/50 bg-amber-400/20 px-3 py-1.5 text-xs font-extrabold text-amber-200 transition hover:bg-amber-400/30 disabled:opacity-50"
                    >
                      {testingAi ? "Tes..." : "Tes AI"}
                    </button>
                  </div>
                </div>

                {aiTestResult && (
                  <p className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-[11px] leading-relaxed text-slate-200">
                    {aiTestResult}
                  </p>
                )}
              </div>

              <div className="flex flex-col rounded-xl border border-slate-800 bg-slate-950/75 p-4">
                <div className="mb-2 flex items-center justify-between">
                  <label className="text-xs font-extrabold uppercase tracking-wider text-amber-200">
                    Custom Prompt &amp; Data Sekolah
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftConfig({
                        ...draftConfig,
                        aiSystemPrompt: DEFAULT_AI_SYSTEM_PROMPT,
                      })
                    }
                    className="text-[11px] font-bold text-sky-400 hover:underline"
                  >
                    Reset Template SMK Abdi Negara
                  </button>
                </div>
                <textarea
                  rows={12}
                  value={draftConfig.aiSystemPrompt ?? DEFAULT_AI_SYSTEM_PROMPT}
                  onChange={(e) =>
                    setDraftConfig({ ...draftConfig, aiSystemPrompt: e.target.value })
                  }
                  placeholder="Isi alamat, biaya, syarat daftar, jadwal gelombang, kontak WA, keunggulan jurusan..."
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs leading-relaxed text-slate-100 focus:border-amber-400 focus:outline-none"
                />
              </div>
            </div>
          )}

          {tab === "officers" && (
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
              {officers.map((off, idx) => (
                <div
                  key={off.index}
                  className="space-y-2.5 rounded-xl border border-emerald-500/30 bg-slate-950/75 p-3.5"
                >
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-300">
                    Petugas #{idx + 1}
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={off.shirtColor}
                      onChange={(e) =>
                        onUpdateOfficerDraft(idx, { shirtColor: e.target.value })
                      }
                      className="h-8 w-9 shrink-0 cursor-pointer rounded border border-slate-700 bg-transparent"
                      title="Warna baju 3D"
                    />
                    <input
                      type="text"
                      value={off.emoji}
                      onChange={(e) =>
                        onUpdateOfficerDraft(idx, { emoji: e.target.value })
                      }
                      className="w-11 rounded-lg border border-slate-700 bg-slate-900 px-1.5 py-1.5 text-center text-sm text-white focus:border-emerald-400 focus:outline-none"
                      title="Emoji petugas"
                    />
                    <input
                      type="text"
                      value={off.name}
                      onChange={(e) =>
                        onUpdateOfficerDraft(idx, { name: e.target.value })
                      }
                      placeholder="Nama petugas..."
                      className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-white focus:border-emerald-400 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-[10px] font-semibold text-slate-400">
                        Suara TTS
                      </label>
                      <select
                        value={off.gender}
                        onChange={(e) =>
                          onUpdateOfficerDraft(idx, {
                            gender: e.target.value as OfficerGender,
                          })
                        }
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] font-semibold text-slate-200 focus:border-emerald-400 focus:outline-none"
                      >
                        <option value="female">👩 Cewek</option>
                        <option value="male">👨 Cowok</option>
                        <option value="neutral">🧑 Netral</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[10px] font-semibold text-slate-400">
                        Peluang Terima (%)
                      </label>
                      <input
                        type="number"
                        min={10}
                        max={100}
                        value={Math.round(off.baseAcceptRate * 100)}
                        onChange={(e) => {
                          const pct = Math.max(
                            10,
                            Math.min(100, Number(e.target.value) || 50)
                          );
                          onUpdateOfficerDraft(idx, { baseAcceptRate: pct / 100 });
                        }}
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-right font-mono text-xs font-bold text-emerald-300 focus:border-emerald-400 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-[10px] font-semibold text-slate-400">
                      Karakter / Gaya Bicara AI
                    </label>
                    <textarea
                      rows={4}
                      value={off.personality}
                      onChange={(e) =>
                        onUpdateOfficerDraft(idx, { personality: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] leading-relaxed text-slate-200 focus:border-emerald-400 focus:outline-none"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === "majors" && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {draftConfig.majors.slice(0, 5).map((major, idx) => (
                <div
                  key={major.id}
                  className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/75 p-3"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={major.color}
                      onChange={(e) =>
                        onUpdateMajorDraft(idx, { color: e.target.value })
                      }
                      className="h-7 w-9 shrink-0 cursor-pointer rounded border border-slate-700 bg-transparent"
                      title="Warna seragam"
                    />
                    <input
                      type="text"
                      value={major.code}
                      onChange={(e) =>
                        onUpdateMajorDraft(idx, { code: e.target.value.toUpperCase() })
                      }
                      className="w-24 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-xs font-bold uppercase text-white focus:border-amber-400 focus:outline-none"
                      placeholder="KODE"
                    />
                    <div className="ml-auto flex items-center gap-1">
                      <span className="text-[10px] text-slate-400">Kuota</span>
                      <input
                        type="number"
                        min={1}
                        max={9999}
                        value={major.quota}
                        onChange={(e) =>
                          onUpdateMajorDraft(idx, {
                            quota: Math.max(1, Number(e.target.value) || 50),
                          })
                        }
                        className="w-16 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-right font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                  </div>
                  <input
                    type="text"
                    value={major.name}
                    onChange={(e) => onUpdateMajorDraft(idx, { name: e.target.value })}
                    placeholder="Nama lengkap jurusan"
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={keywordInputs[major.id] ?? major.keywords.join(", ")}
                    onChange={(e) =>
                      setKeywordInputs((prev) => ({
                        ...prev,
                        [major.id]: e.target.value,
                      }))
                    }
                    placeholder="Kata kunci koma: bd, bisnis, digital, 1"
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-[11px] text-emerald-300 focus:border-amber-400 focus:outline-none"
                  />
                </div>
              ))}
            </div>
          )}
          {tab === "antispam" && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-3 rounded-xl border border-emerald-500/35 bg-slate-950/75 p-4">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                    <ShieldCheck className="h-4 w-4" />
                    Proteksi Spam Komentar Live
                  </h3>
                  <label className="flex cursor-pointer items-center gap-1.5 text-xs font-bold text-slate-100">
                    <input
                      type="checkbox"
                      checked={draftConfig.spamProtectionEnabled ?? true}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          spamProtectionEnabled: e.target.checked,
                        })
                      }
                      className="h-4 w-4 accent-emerald-400"
                    />
                    <span>
                      {draftConfig.spamProtectionEnabled !== false ? "AKTIF" : "MATI"}
                    </span>
                  </label>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-[11px] font-semibold text-slate-300">
                      Cooldown per Akun (detik)
                    </label>
                    <div className="flex items-center gap-1">
                      {[15, 25, 45, 60].map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() =>
                            setDraftConfig({
                              ...draftConfig,
                              commentCooldownSeconds: sec,
                            })
                          }
                          className={`rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-bold transition ${
                            (draftConfig.commentCooldownSeconds ?? 25) === sec
                              ? "border-amber-400 bg-amber-400 text-stone-950"
                              : "border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500"
                          }`}
                        >
                          {sec}d
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={300}
                      value={draftConfig.commentCooldownSeconds ?? 25}
                      onChange={(e) =>
                        setDraftConfig({
                          ...draftConfig,
                          commentCooldownSeconds: Math.max(
                            0,
                            Math.min(300, Number(e.target.value) || 0)
                          ),
                        })
                      }
                      className="w-24 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-center font-mono text-xs font-bold text-amber-300 focus:border-emerald-400 focus:outline-none"
                    />
                    <span className="text-[11px] text-slate-400">
                      detik (0 = matikan cooldown). <strong>Follow &amp; Gift</strong>{" "}
                      tetap langsung lolos VIP.
                    </span>
                  </div>
                </div>

                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/75 px-3 py-2.5">
                  <div>
                    <p className="text-xs font-bold text-slate-100">
                      1 Akun Maksimal 1× Diterima (Anti-Curang Skor)
                    </p>
                    <p className="text-[10px] text-slate-400">
                      Kalau sudah diterima jadi siswa, spam komen tidak bisa nambah skor
                      lagi. Jika ditolak, tetap boleh coba lagi setelah cooldown.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={draftConfig.oneAcceptedPerUser ?? true}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        oneAcceptedPerUser: e.target.checked,
                      })
                    }
                    className="h-4 w-4 shrink-0 accent-emerald-400"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-emerald-500/35 bg-emerald-950/25 px-3 py-2.5">
                  <div>
                    <p className="text-xs font-bold text-emerald-200">
                      🛡️ 1 Akun = 1× Follow VIP (Anti Unfollow → Follow Lagi)
                    </p>
                    <p className="text-[10px] text-slate-300">
                      Mencegah penonton nakal unfollow lalu follow ulang untuk spam
                      jalur VIP berkali-kali. Tersimpan otomatis walau server restart.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={draftConfig.oneFollowVipPerUser ?? true}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        oneFollowVipPerUser: e.target.checked,
                      })
                    }
                    className="h-4 w-4 shrink-0 accent-emerald-400"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2.5">
                  <div>
                    <p className="text-xs font-bold text-amber-200">
                      Mode Khusus Jurusan Saja (Hanya 5 Jurusan)
                    </p>
                    <p className="text-[10px] text-slate-300">
                      Aktifkan saat Live super ramai: abaikan komentar bebas non-jurusan,
                      hanya proses komen jurusan, Follow &amp; Gift.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={draftConfig.onlyMajorComments ?? false}
                    onChange={(e) =>
                      setDraftConfig({
                        ...draftConfig,
                        onlyMajorComments: e.target.checked,
                      })
                    }
                    className="h-4 w-4 shrink-0 accent-amber-400"
                  />
                </label>

                <div className="rounded-xl border border-sky-500/30 bg-sky-950/30 p-3 text-[11px] leading-relaxed text-sky-100">
                  <p className="font-extrabold text-sky-300">
                    Contoh Proteksi Otomatis:
                  </p>
                  <p className="mt-1 text-slate-200">
                    Jika 1 user nyepam beruntun{" "}
                    <code className="text-amber-300">aku mau jurusan ak</code> →{" "}
                    <code className="text-rose-300">aku</code> →{" "}
                    <code className="text-rose-300">ph</code> →{" "}
                    <code className="text-rose-300">bd</code> →{" "}
                    <code className="text-rose-300">aku ak</code>, hanya komentar pertama
                    yang masuk antrean 3D — 4 sisanya otomatis diblokir!
                  </p>
                </div>
              </div>

              <div className="flex flex-col space-y-3 rounded-xl border border-rose-500/30 bg-slate-950/75 p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-rose-300">
                    Filter Kata Terlarang (Blacklist)
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      setBlockedWordsInput(DEFAULT_BLOCKED_WORDS.join(", "))
                    }
                    className="text-[11px] font-bold text-sky-400 hover:underline"
                  >
                    Reset Default
                  </button>
                </div>
                <p className="text-[11px] text-slate-400">
                  Sudah dilengkapi <strong>Filter Pintar Bawaan</strong> (otomatis
                  mendeteksi kata kotor yang digabung/disamarkan seperti{" "}
                  <code className="text-rose-300">apantat</code>,{" "}
                  <code className="text-rose-300">p4nt4t</code>,{" "}
                  <code className="text-rose-300">p.a.n.t.a.t</code>, singkatan kasar,
                  hingga username kotor — langsung di-skip tanpa tampil 3D &amp; tanpa
                  dibaca TTS). Tambahkan kata khusus lainnya di bawah ini:
                </p>
                <textarea
                  rows={10}
                  value={blockedWordsInput}
                  onChange={(e) => setBlockedWordsInput(e.target.value)}
                  placeholder="Pisahkan dengan koma: slot, judol, wa.me, kata kasar..."
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs leading-relaxed text-rose-200 focus:border-rose-400 focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-slate-950/90 px-5 py-3">
          <div className="min-w-0 flex-1">
            {saveNotice ? (
              <p className="text-xs font-bold text-emerald-300">✅ {saveNotice}</p>
            ) : (
              <p className="text-[11px] text-slate-400">
                Klik <strong>Simpan &amp; Sinkron</strong> untuk langsung memperbarui{" "}
                <code className="font-mono text-sky-300">/</code> dan{" "}
                <code className="font-mono text-sky-300">/overlay</code>.
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onResetDefaults}
              disabled={savingConfig}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-300 transition hover:bg-slate-700 hover:text-white disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Default</span>
            </button>
            <button
              type="submit"
              disabled={savingConfig}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-black text-stone-950 shadow transition hover:bg-amber-300 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{savingConfig ? "Menyimpan..." : "Simpan & Sinkron"}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
