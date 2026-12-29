"use client";

import { StudioDialog } from "./StudioDialog";

import { useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Plug,
  PlugZap,
  Radio,
  Tv,
  X,
} from "lucide-react";
import {
  buildOverlayUrl,
  buildTikFinityWebhookUrls,
  isOpenedViaLocalhost,
} from "@/lib/host";
import type { TikFinityStatus } from "@/lib/tikfinity-ws";

interface SetupModalProps {
  open: boolean;
  onClose: () => void;
  wsUrl: string;
  onWsUrlChange: (url: string) => void;
  wsStatus: TikFinityStatus;
  wsError: string | null;
  wsForwardedCount: number;
  onWsConnect: (url?: string) => void;
  onWsDisconnect: () => void;
}

function CopyRow({
  label,
  hint,
  value,
}: {
  label: string;
  hint?: string;
  value: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback
    }
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3">
      <div className="mb-1 flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-slate-100">{label}</p>
          {hint && <p className="text-[11px] text-slate-400">{hint}</p>}
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
            copied
              ? "bg-emerald-500 text-slate-950"
              : "bg-amber-400 text-stone-950 hover:bg-amber-300"
          }`}
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copied ? "Tersalin" : "Salin"}</span>
        </button>
      </div>
      <code className="block break-all rounded-lg bg-slate-950 px-2.5 py-2 font-mono text-[11px] text-sky-300">
        {value}
      </code>
    </div>
  );
}

export function SetupModal({
  open,
  onClose,
  wsUrl,
  onWsUrlChange,
  wsStatus,
  wsError,
  wsForwardedCount,
  onWsConnect,
  onWsDisconnect,
}: SetupModalProps) {
  if (!open) return null;

  const overlayUrl = buildOverlayUrl();
  const overlayAudioUrl = buildOverlayUrl({ audio: true });
  const webhooks = buildTikFinityWebhookUrls();
  const openedLocalhost = isOpenedViaLocalhost();

  return (
    <StudioDialog onClose={onClose}>
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-950 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
              <Tv className="h-5 w-5" />
            </div>
            <div>
              <h2 id="studio-dialog-title" className="text-base font-extrabold text-white">
                Setup TikFinity, TikTok LIVE Studio & OBS Studio
              </h2>
              <p className="text-xs text-slate-400">
                Semua URL otomatis memakai domain{" "}
                <span className="font-mono font-bold text-amber-300">
                  http://localtest.me:3000
                </span>{" "}
                agar lolos filter localhost TikFinity.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            aria-label="Tutup modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {openedLocalhost && (
            <div className="rounded-xl border border-amber-400/35 bg-amber-400/10 px-3.5 py-2.5 text-xs text-amber-200">
              Anda membuka studio via <code className="font-mono">localhost</code>.
              Semua URL salin di bawah otomatis ditulis ulang ke{" "}
              <code className="font-mono font-bold">http://localtest.me:3000</code>{" "}
              supaya tidak diblokir keamanan TikFinity.
            </div>
          )}

          {/* Section 1: Overlay URLs */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-white">
                1. Browser Source Overlay (TikTok LIVE Studio / OBS)
              </h3>
              <a
                href={overlayUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-bold text-sky-400 hover:text-sky-300"
              >
                <span>Buka /overlay</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
            <CopyRow
              label="URL Overlay Bersih (Audio OFF — Recommended)"
              hint="Gunakan ini jika audio SFX & TTS diputar dari halaman Studio Control (/) agar tidak gema/dobel. Resolusi: 1080×1920, 60 FPS."
              value={overlayUrl}
            />
            <CopyRow
              label="URL Overlay dengan Audio Aktif (?audio=1)"
              hint="Gunakan ini jika Anda ingin SFX & TTS diputar langsung di dalam Browser Source OBS/TikTok LIVE Studio."
              value={overlayAudioUrl}
            />
          </section>

          {/* Section 2: TikFinity Desktop WebSocket */}
          <section className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Radio className="h-4 w-4 text-emerald-400" />
                <h3 className="text-sm font-extrabold text-white">
                  2. Koneksi Langsung TikFinity Desktop WebSocket (Paling Praktis)
                </h3>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  wsStatus === "connected"
                    ? "bg-emerald-500/20 text-emerald-300"
                    : wsStatus === "connecting"
                      ? "bg-amber-500/20 text-amber-300"
                      : wsStatus === "error"
                        ? "bg-rose-500/20 text-rose-300"
                        : "bg-slate-800 text-slate-400"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    wsStatus === "connected"
                      ? "bg-emerald-400"
                      : wsStatus === "connecting"
                        ? "animate-pulse bg-amber-400"
                        : wsStatus === "error"
                          ? "bg-rose-400"
                          : "bg-slate-500"
                  }`}
                />
                {wsStatus === "connected"
                  ? `Terhubung (${wsForwardedCount} event)`
                  : wsStatus === "connecting"
                    ? "Menghubungkan..."
                    : wsStatus === "error"
                      ? "Gagal Terhubung"
                      : "Terputus"}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Aktifkan WebSocket Server di aplikasi TikFinity Desktop (port default{" "}
              <code className="font-mono text-slate-200">21213</code>), lalu klik
              Hubungkan. Semua event Chat, Like, Follow, dan Gift otomatis diteruskan ke{" "}
              <code className="font-mono text-slate-200">/api/tiktok/event</code>.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={wsUrl}
                onChange={(e) => onWsUrlChange(e.target.value)}
                placeholder="ws://localtest.me:21213/"
                className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
              />
              {wsStatus === "connected" || wsStatus === "connecting" ? (
                <button
                  type="button"
                  onClick={onWsDisconnect}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-rose-500"
                >
                  <Plug className="h-4 w-4" />
                  <span>Putuskan</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onWsConnect(wsUrl)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-extrabold text-slate-950 transition hover:bg-emerald-400"
                >
                  <PlugZap className="h-4 w-4" />
                  <span>Hubungkan WebSocket</span>
                </button>
              )}
            </div>
            {wsError && (
              <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200">
                {wsError}
              </p>
            )}
          </section>

          {/* Section 3: TikFinity Webhook URLs (GET / POST) */}
          <section className="space-y-2.5">
            <h3 className="text-sm font-extrabold text-white">
              3. Alternatif: Webhook Actions TikFinity (GET / POST)
            </h3>
            <p className="text-xs text-slate-400">
              Di menu <strong className="text-slate-200">Actions &amp; Events</strong>{" "}
              TikFinity, pilih aksi <strong className="text-slate-200">Trigger Webhook</strong>{" "}
              dan tempel URL sesuai jenis event di bawah:
            </p>
            <div className="space-y-2">
              <CopyRow
                label="Webhook Komentar (Comment)"
                value={webhooks.comment}
              />
              <CopyRow label="Webhook Like" value={webhooks.like} />
              <CopyRow
                label="Webhook Follow (Jalur Prestasi VIP ★)"
                value={webhooks.follow}
              />
              <CopyRow
                label="Webhook Gift (Jalur Beasiswa VIP 🏆 +2)"
                value={webhooks.gift}
              />
              <CopyRow
                label="Endpoint Universal POST JSON (CORS Enabled)"
                hint="Kirim JSON { type, uniqueId, nickname, comment, likeCount, giftName, repeatCount, diamonds }"
                value={webhooks.universalPost}
              />
            </div>
          </section>

          {/* Section 4: Quick Checklist */}
          <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5 text-xs text-slate-300">
            <p className="mb-1.5 font-extrabold text-white">
              Checklist TikTok LIVE Studio / OBS Studio:
            </p>
            <ul className="list-disc space-y-1 pl-4">
              <li>
                Tambahkan source <strong>Link / Browser Source</strong> dengan ukuran{" "}
                <code className="font-mono text-amber-300">1080 × 1920</code> (9:16) dan FPS{" "}
                <code className="font-mono text-amber-300">60</code>.
              </li>
              <li>
                Jika TikTok LIVE Studio memaksa rasio 16:9 lalu memotong bagian tengah ke
                9:16, seluruh HUD &amp; 6 jalur 3D otomatis terkunci di zona aman tengah.
              </li>
              <li>
                Tidak ada bar <code className="font-mono">@username</code> / lencana{" "}
                <code className="font-mono">LIVE</code> palsu — HUD mulai pada zona aman di
                bawah header asli TikTok.
              </li>
            </ul>
          </section>
        </div>
      </div>
    </StudioDialog>
  );
}
