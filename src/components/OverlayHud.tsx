"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import {
  Bot,
  Crown,
  Flame,
  Globe,
  GraduationCap,
  Megaphone,
  Pause,
  QrCode,
} from "lucide-react";
import type { StageStatusSnapshot } from "@/components/SpmbScene3D";
import { resolveAvatarSrc } from "@/lib/avatar";
import type { SchoolConfig, SessionStats, SpmbEvent } from "@/lib/types";

interface OverlayHudProps {
  playing?: import("@/lib/lineup").Wave | null;
  pending?: number;
  config: SchoolConfig;
  stats: SessionStats;
  stage: StageStatusSnapshot;
  vipBannerEvent: SpmbEvent | null;
  quotaBannerMajorName: string | null;
  adminAnnouncement?: string | null;
  adminBannerVariant?: "admin" | "promo";
  stagePaused?: boolean;
  /** True when rendered inside the 9:16 preview box in `/` rather than full-bleed `/overlay` */
  embedded?: boolean;
}

const DESIGN_WIDTH = 1080;
const DESIGN_HEIGHT = 1920;

export function OverlayHud({
  playing, pending,
  config,
  stats,
  stage,
  quotaBannerMajorName,
  adminAnnouncement = null,
  adminBannerVariant = "admin",
  stagePaused = false,
  embedded = false,
}: OverlayHudProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(embedded ? 0.39 : 1);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  useEffect(() => {
    const cleanWeb = (config.schoolWebsite || "").trim().replace(/^https?:\/\//i, "");
    if (!cleanWeb) return;
    let active = true;
    const targetUrl = `https://${cleanWeb}`;
    void QRCode.toDataURL(targetUrl, {
      width: 240,
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: "#0f172a", light: "#ffffff" },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [config.schoolWebsite]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const updateScale = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0 && h > 0) {
        setScale(Math.min(w / DESIGN_WIDTH, h / DESIGN_HEIGHT));
      }
    };

    updateScale();
    const ro = new ResizeObserver(updateScale);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const outerClass = embedded
    ? "pointer-events-none absolute inset-0 z-20 flex items-center justify-center overflow-hidden"
    : "pointer-events-none fixed inset-0 z-20 flex items-center justify-center overflow-hidden";

  const stageClass = embedded
    ? "relative h-full w-full overflow-hidden"
    : "relative h-dvh w-full max-w-[calc(100dvh*9/16)] overflow-hidden";

  const applicant = stage.applicant;
  const applicantAvatarSrc = resolveAvatarSrc(applicant?.avatarUrl);
  const applicantInitial = applicant
    ? (applicant.nickname || applicant.uniqueId).trim().charAt(0).toUpperCase() || "S"
    : "?";
  const applicantColor = applicant?.majorColor || "#334155";
  const majorCodesShort = config.majors.map((m) => m.code).join("/");

  const rankedMajors = [...config.majors.slice(0, 5)].sort(
    (a, b) => (stats.majorCounts[b.id] ?? 0) - (stats.majorCounts[a.id] ?? 0)
  );

  const passEvent = stage.acceptedPassEvent;
  const passAvatarSrc = resolveAvatarSrc(passEvent?.avatarUrl);
  const passInitial = passEvent
    ? (passEvent.nickname || passEvent.uniqueId).trim().charAt(0).toUpperCase() || "S"
    : "S";
  const passNumFormatted = `#${String(stage.acceptedPassNumber).padStart(6, "0")}`;

  const safeMode = config.tiktokSafeMode !== false;
  const applicantLabel = applicant?.majorCode || "TAMU";
  const rejectionBadgeText =
    applicant?.rejectionStyle === "cage"
      ? safeMode
        ? `📦 KURUNGAN • ${applicantLabel}`
        : `⛓️ PENJARA • ${applicantLabel}`
      : applicant?.rejectionStyle === "ufo"
        ? `🛸 DIJEMPUT UFO • ${applicantLabel}`
        : applicant?.rejectionStyle === "ojol"
          ? `🏍️ DIJEMPUT OJOL • ${applicantLabel}`
          : applicant?.rejectionStyle === "ambulance"
            ? `🚑 DIJEMPUT AMBULANS • ${applicantLabel}`
            : applicant?.rejectionStyle === "cannon"
              ? safeMode
                ? `💥 MERIAM • ${applicantLabel}`
                : `💥 DITEMBAK MERIAM • ${applicantLabel}`
              : applicant?.rejectionStyle === "gurubk"
                ? `🧹 GURU BK • ${applicantLabel}`
                : applicant?.rejectionStyle === "lightning"
                  ? safeMode
                    ? `⚡ AWAN PETIR • ${applicantLabel}`
                    : `⚡ KESAMBER PETIR • ${applicantLabel}`
                  : applicant?.rejectionStyle === "kinton"
                    ? `☁️ AWAN KINTON • ${applicantLabel}`
                    : applicant?.majorCode
                      ? safeMode
                        ? `🚀 MELUNCUR • ${applicant.majorCode}`
                        : `🥾 DITENDANG • ${applicant.majorCode}`
                      : `🚀 DIANTAR KELUAR • TAMU`;

  if(playing && playing.action!=="solo"){
    const title=playing.photo ? "Foto angkatan · "+playing.photo : playing.mode+" · "+playing.members.length+" siswa";
    return <div className={outerClass}>
      <div ref={stageRef} className={stageClass}>
        <div className="waveTitle">{stagePaused?"Dijeda":title}</div>
        <div className="waveInfo">{adminAnnouncement || (playing.nextGift ? "Gift berikutnya · "+playing.nextGift : playing.members.some(e=>e.decision==="rejected") ? "Parade seleksi" : "Parade kelulusan")}
          <span>{Math.max(0,(pending??0)-playing.members.length)} menunggu</span>
        </div>
      </div>
    </div>
  }

  return (
    <div className={outerClass}>
      <div ref={stageRef} className={stageClass}>
        {/* True 1080×1920 broadcast artboard scaled seamlessly */}
        <div
          className="absolute left-1/2 top-1/2 flex flex-col justify-start overflow-hidden px-[26px] pt-[146px]"
          style={{
            width: `${DESIGN_WIDTH}px`,
            height: `${DESIGN_HEIGHT}px`,
            transform: `translate(-50%, -50%) scale(${scale})`,
            transformOrigin: "center center",
          }}
        >
          {/* 1. COMPACT TOP APPLICANT PANEL (Dark broadcast panel — NO fake LIVE/@username bar!) */}
          <div className="flex items-center gap-[22px] rounded-[30px] border-2 border-white/20 bg-[#101e26]/95 px-[24px] py-[20px] text-white shadow-xl">
            <div
              className="relative flex h-[112px] w-[112px] shrink-0 items-center justify-center overflow-hidden rounded-[22px] text-[56px] font-black text-white shadow-inner"
              style={{ backgroundColor: applicantColor }}
            >
              <span>{applicantInitial}</span>
              {applicantAvatarSrc && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={applicantAvatarSrc}
                  alt={applicant?.nickname || "Avatar"}
                  className="absolute inset-0 h-full w-full object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[21px] font-extrabold uppercase tracking-[0.12em] text-[#68e2bf]">
                  PENDAFTAR SPMB
                </p>
                <div className="flex items-center gap-[8px]">
                  {stage.acceptStreak >= 3 && (
                    <span className="rounded-full bg-orange-500 px-[12px] py-[3px] text-[16px] font-black text-white">
                      🔥 STREAK ×{stage.acceptStreak}
                    </span>
                  )}
                  {applicant?.isVip && (
                    <span className="rounded-full bg-amber-400 px-[14px] py-[3px] text-[17px] font-black text-stone-950">
                      {!safeMode && applicant.vipType === "beasiswa" ? "BEASISWA" : "PRESTASI"} ★
                    </span>
                  )}
                </div>
              </div>

              <p className="truncate text-[40px] font-black leading-tight text-white">
                {applicant ? applicant.nickname : "Menunggu pendaftar..."}
              </p>

              <p className="mt-[2px] truncate text-[26px] font-semibold text-slate-200">
                {applicant
                  ? applicant.comment
                    ? `“${applicant.comment}”`
                    : applicant.type === "gift"
                      ? safeMode
                        ? `Apresiasi Penonton ★ (${applicant.majorCode || "Prestasi"})`
                        : `Apresiasi ${applicant.giftName || "Beasiswa"} (+${applicant.pointsAwarded || 2} Poin)`
                      : safeMode
                        ? "Jalur Prestasi ★"
                        : "Jalur Khusus Prestasi ★"
                  : `Ketik jurusan: ${majorCodesShort}`}
              </p>

              <div className="mt-[6px] flex items-center gap-[12px]">
                {stage.helicopterActive &&
                stage.status === "approaching" &&
                applicant?.type === "gift" ? (
                  <span className="rounded-[10px] bg-gradient-to-r from-amber-500 via-yellow-400 to-emerald-500 px-[14px] py-[4px] text-[20px] font-black text-stone-950 shadow">
                    {safeMode
                      ? "🚁 HELIKOPTER PRESTASI ★"
                      : `🚁 HELIKOPTER BEASISWA ★ • +${applicant.pointsAwarded || 5} POIN!`}
                  </span>
                ) : stage.redCarpetActive &&
                  stage.status === "approaching" &&
                  applicant?.type === "gift" ? (
                  <span className="rounded-[10px] bg-gradient-to-r from-red-600 via-rose-500 to-amber-500 px-[14px] py-[4px] text-[20px] font-black text-white shadow">
                    {safeMode
                      ? "👑 KARPET MERAH PRESTASI ★"
                      : "👑 KARPET MERAH BEASISWA • PENONTON BERSORAK! 🎉"}
                  </span>
                ) : stage.smallGiftActive &&
                  stage.status === "approaching" &&
                  applicant?.type === "gift" ? (
                  <span className="rounded-[10px] bg-gradient-to-r from-pink-500 to-amber-400 px-[14px] py-[4px] text-[20px] font-black text-stone-950 shadow">
                    {safeMode
                      ? "🌹 JALUR KHUSUS • TERIMA KASIH!"
                      : "🌹 JALUR BEASISWA (+1 POIN) • TERIMA KASIH!"}
                  </span>
                ) : stage.followVipActive &&
                  stage.status === "approaching" &&
                  applicant?.type === "follow" ? (
                  <span className="rounded-[10px] bg-amber-400 px-[14px] py-[4px] text-[20px] font-black text-stone-950 shadow">
                    {safeMode
                      ? "⭐ JALUR PRESTASI • Terima kasih!"
                      : "⭐ JALUR PRESTASI • Terima kasih sudah follow!"}
                  </span>
                ) : stage.status === "accepted" ? (
                  <span className="rounded-[10px] bg-emerald-600 px-[14px] py-[4px] text-[21px] font-black text-white">
                    ✅ DITERIMA • {applicant?.majorCode}
                  </span>
                ) : stage.status === "rejected" ? (
                  <span className="rounded-[10px] bg-rose-600 px-[14px] py-[4px] text-[21px] font-black text-white">
                    {rejectionBadgeText}
                  </span>
                ) : applicant ? (
                  applicant.majorCode ? (
                    <span className="text-[21px] font-extrabold text-amber-300">
                      {applicant.majorCode} — Diperiksa{" "}
                      {applicant.officerName || "petugas"}...
                    </span>
                  ) : (
                    <span className="rounded-[10px] bg-sky-600 px-[14px] py-[4px] text-[20px] font-black text-white">
                      💬 TAMU • Dijawab {applicant.officerName || "Petugas"}
                    </span>
                  )
                ) : (
                  <span className="text-[20px] font-bold text-slate-400">
                    Siap melayani di loket...
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* 2. SLIM SPLIT ROW BELOW: Left Counters + Website Pill | Right Compact Info & Leaderboard */}
          <div className="mt-[12px] flex items-start justify-between gap-[16px]">
            <div className="flex max-w-[650px] flex-col gap-[10px]">
              {/* Counters Pill */}
              <div className="inline-flex self-start items-center gap-[18px] rounded-[18px] border border-white/20 bg-[#101e26]/95 px-[20px] py-[10px] backdrop-blur-md shadow-xl">
                <div className="flex items-baseline gap-[6px]">
                  <span className="text-[18px] font-extrabold text-slate-300">
                    ANTREAN
                  </span>
                  <span className="text-[27px] font-black tabular-nums text-white">
                    {Math.max(0,(pending ?? stage.queueCount)-(playing?1:0))}
                  </span>
                </div>
                <div className="h-[24px] w-[2px] bg-white/20" />
                <div className="flex items-baseline gap-[6px]">
                  <span className="text-[18px] font-extrabold text-emerald-300">
                    MASUK
                  </span>
                  <span className="text-[27px] font-black tabular-nums text-emerald-200">
                    {stats.totalRegistered}
                  </span>
                </div>
                <div className="h-[24px] w-[2px] bg-white/20" />
                <div className="flex items-baseline gap-[6px]">
                  <span className="text-[18px] font-extrabold text-rose-300">
                    TOLAK
                  </span>
                  <span className="text-[27px] font-black tabular-nums text-rose-200">
                    {stats.totalRejected ?? 0}
                  </span>
                </div>
              </div>

              {/* Open Follow Parade Banner Pill (shows live waving marchers on golden carpet!) */}
              {(stage.followParadeCount ?? 0) > 0 && (
                <div className="animate-vip-banner inline-flex self-start items-center gap-[10px] rounded-[16px] border-2 border-amber-300/85 bg-gradient-to-r from-amber-500/95 via-yellow-400/95 to-amber-400/95 px-[16px] py-[7px] text-stone-950 shadow-xl">
                  <span className="text-[19px] font-black tracking-tight">
                    ⭐ JALUR PRESTASI TERBUKA • {stage.followParadeCount} berjalan di karpet!
                  </span>
                </div>
              )}

              {/* Custom Official Registration Website Badge (Hidden automatically in TikTok Safe Mode!) */}
              {!safeMode && config.schoolWebsite && (
                <div className="inline-flex self-start items-center gap-[10px] rounded-[16px] border-2 border-amber-300/75 bg-sky-950/90 px-[14px] py-[8px] backdrop-blur-md shadow-xl">
                  <span className="inline-flex shrink-0 items-center gap-[5px] rounded-[9px] bg-amber-400 px-[10px] py-[3px] text-[15px] font-black uppercase tracking-wide text-stone-950">
                    <GraduationCap className="h-[18px] w-[18px]" />
                    <span>DAFTAR ASLI</span>
                  </span>
                  <Globe className="h-[20px] w-[20px] shrink-0 text-sky-300" />
                  <span className="text-[19px] font-black tracking-tight text-white">
                    {config.schoolWebsite}
                  </span>
                </div>
              )}

              {/* Compact Mood Like Bar */}
              <div className="flex w-[360px] items-center gap-[10px] rounded-[15px] border border-white/15 bg-slate-950/72 px-[16px] py-[7px] backdrop-blur-md shadow-lg">
                <Flame className="h-[20px] w-[20px] shrink-0 fill-amber-400 text-amber-400" />
                <div className="flex-1">
                  <div className="flex items-center justify-between text-[15px] font-extrabold">
                    <span className="text-amber-300">Mood Petugas</span>
                    <span className="text-white">
                      LV.{stats.spiritLevel} ({stats.spiritMeter}%)
                    </span>
                  </div>
                  <div className="mt-[4px] h-[8px] w-full overflow-hidden rounded-full bg-white/15">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-400 transition-all duration-300"
                      style={{ width: `${Math.max(5, stats.spiritMeter)}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* LIVE AI OFFICER DIALOGUE BUBBLE (Appears right while Officer AI responds to viewer!) */}
              {stage.aiReply && (
                <div className="animate-vip-banner mt-[4px] max-w-[540px] rounded-[20px] border-2 border-amber-300/85 bg-slate-950/90 px-[16px] py-[10px] text-white backdrop-blur-md shadow-2xl">
                  <div className="mb-[3px] flex items-center gap-[7px]">
                    <Bot className="h-[20px] w-[20px] text-amber-300" />
                    <span className="text-[16px] font-black uppercase tracking-wider text-amber-300">
                      {applicant?.officerName || "Petugas SPMB"}
                    </span>
                    {(stage.aiReplySource === "gemini" ||
                      stage.aiReplySource === "groq") && (
                      <span
                        className={`rounded-full px-[8px] py-[1px] text-[12px] font-extrabold ${
                          stage.aiReplySource === "groq"
                            ? "bg-emerald-500/25 text-emerald-300"
                            : "bg-sky-500/25 text-sky-300"
                        }`}
                      >
                        {stage.aiReplySource === "groq" ? "Groq AI" : "Gemini AI"}
                      </span>
                    )}
                  </div>
                  <p className="break-words text-[19px] font-bold leading-snug text-slate-100">
                    “{stage.aiReply}”
                  </p>
                </div>
              )}
            </div>

            {/* Right Slim Info, Top Jurusan & Optional Scannable QR Card */}
            <div className="flex w-[335px] shrink-0 flex-col gap-[10px]">
              <div className="rounded-[22px] border border-white/20 bg-slate-950/78 px-[18px] py-[14px] backdrop-blur-md shadow-xl">
                {safeMode ? (
                  <>
                    <p className="text-[17px] font-black uppercase tracking-wider text-amber-400">
                      🎓 PILIH JURUSAN
                    </p>
                    <p className="mt-[6px] text-[17px] font-bold leading-snug text-slate-100">
                      💬 Ketik:{" "}
                      <span className="text-amber-300">{majorCodesShort}</span>
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-[17px] font-black uppercase tracking-wider text-amber-400">
                      ⚡ CARA IKUT &amp; PRESTASI
                    </p>
                    <div className="mt-[6px] space-y-[5px] text-[17px] font-bold leading-snug text-slate-100">
                      <p>
                        💬 Komen:{" "}
                        <span className="text-amber-300">{majorCodesShort}</span>
                      </p>
                      <p>❤️ Tap Like: Naikkan Mood</p>
                      <p>⭐ Follow: Jalur Prestasi ★</p>
                      <p>👑 Gift: Karpet / Helikopter (+5)</p>
                    </div>
                  </>
                )}

                <div className="my-[10px] h-[1px] bg-white/15" />

                <p className="flex items-center gap-[6px] text-[17px] font-black uppercase tracking-wider text-amber-400">
                  <Crown className="h-[18px] w-[18px] fill-amber-400 text-amber-400" />
                  <span>TOP JURUSAN</span>
                </p>
                <div className="mt-[6px] space-y-[5px]">
                  {rankedMajors.map((major, idx) => {
                    const count = stats.majorCounts[major.id] ?? 0;
                    const isLeader = stats.leaderMajorId === major.id && count > 0;
                    return (
                      <div
                        key={major.id}
                        className="flex items-center justify-between text-[18px] font-extrabold"
                      >
                        <div className="flex min-w-0 items-center gap-[7px]">
                          <span
                            className="h-[12px] w-[12px] shrink-0 rounded-full"
                            style={{ backgroundColor: major.color }}
                          />
                          <span
                            className={`truncate ${
                              isLeader ? "text-amber-300" : "text-slate-100"
                            }`}
                          >
                            {idx + 1}. {major.code}
                          </span>
                          {isLeader && (
                            <span className="rounded bg-amber-400 px-[6px] py-[1px] text-[13px] font-black text-stone-950">
                              #1
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-[18px] font-black text-white">
                          {count}/{major.quota}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Compact Scannable QR Code Card (Hidden automatically in TikTok Safe Mode!) */}
              {!safeMode && config.showQrCode !== false && config.schoolWebsite && qrDataUrl && (
                <div className="flex items-center gap-[12px] rounded-[20px] border-2 border-emerald-400/60 bg-slate-950/88 p-[11px] backdrop-blur-md shadow-xl">
                  <div className="h-[104px] w-[104px] shrink-0 overflow-hidden rounded-[12px] bg-white p-[4px] shadow">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={qrDataUrl}
                      alt={`QR Pendaftaran ${config.schoolWebsite}`}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-[5px] text-[15px] font-black uppercase tracking-wide text-emerald-300">
                      <QrCode className="h-[16px] w-[16px] shrink-0" />
                      <span>SCAN DAFTAR ASLI</span>
                    </p>
                    <p className="mt-[3px] break-all text-[15px] font-extrabold leading-tight text-white">
                      {config.schoolWebsite}
                    </p>
                    <p className="mt-[4px] text-[14px] font-bold text-amber-300">
                      atau klik Link di Bio!
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 3. PRIORITY ADMIN / OFFICIAL REGISTRATION PROMO BANNER */}
          {adminAnnouncement &&
            (adminBannerVariant === "promo" ? (
              <div className="animate-vip-banner mt-[14px] flex items-center gap-[22px] rounded-[28px] border-4 border-amber-300 bg-gradient-to-r from-emerald-700 via-teal-700 to-sky-800 px-[24px] py-[18px] text-white shadow-[0_18px_55px_rgba(5,150,105,0.55)]">
                {!safeMode && qrDataUrl && (
                  <div className="h-[152px] w-[152px] shrink-0 overflow-hidden rounded-[18px] bg-white p-[6px] shadow-lg">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={qrDataUrl}
                      alt="QR Daftar Asli"
                      className="h-full w-full object-contain"
                    />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="mb-[6px] flex items-center gap-[10px]">
                    <span className="inline-flex items-center gap-[6px] rounded-full bg-amber-400 px-[14px] py-[4px] text-[18px] font-black uppercase tracking-wider text-stone-950">
                      <GraduationCap className="h-[22px] w-[22px]" />
                      <span>{safeMode ? "INFO SPMB 2026" : "DAFTAR ASLI SPMB 2026"}</span>
                    </span>
                  </div>
                  <p className="break-words text-[23px] font-black leading-snug text-white drop-shadow">
                    “{adminAnnouncement}”
                  </p>
                  {!safeMode && config.schoolWebsite && (
                    <div className="mt-[10px] inline-flex items-center gap-[8px] rounded-[12px] bg-slate-950/65 px-[14px] py-[6px] text-[20px] font-black text-amber-300">
                      <Globe className="h-[20px] w-[20px] text-sky-300" />
                      <span>https://{config.schoolWebsite}</span>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="animate-vip-banner mt-[14px] rounded-[26px] border-4 border-amber-300 bg-gradient-to-r from-rose-600 via-red-600 to-amber-500 px-[26px] py-[18px] text-white shadow-[0_18px_50px_rgba(225,29,72,0.55)]">
                <div className="mb-[6px] flex items-center gap-[12px]">
                  <span className="flex h-[40px] w-[40px] items-center justify-center rounded-full bg-white text-rose-600 shadow">
                    <Megaphone className="h-[24px] w-[24px]" />
                  </span>
                  <span className="text-[20px] font-black uppercase tracking-[0.14em] text-amber-200">
                    📢 PENGUMUMAN ADMIN LIVE
                  </span>
                </div>
                <p className="break-words text-[28px] font-black leading-snug text-white drop-shadow">
                  “{adminAnnouncement}”
                </p>
              </div>
            ))}

          {/* Slim Pause Indicator when queue is manually paused without active banner */}
          {stagePaused && !adminAnnouncement && (
            <div className="animate-vip-banner mt-[12px] inline-flex self-start items-center gap-[10px] rounded-[18px] border-2 border-amber-300/80 bg-slate-950/90 px-[20px] py-[10px] text-amber-300 shadow-xl backdrop-blur-md">
              <Pause className="h-[24px] w-[24px]" />
              <span className="text-[22px] font-black tracking-wide">
                ANTREAN DIJEDA SEMENTARA
              </span>
            </div>
          )}

          {/* Quota 100% Milestone Toast */}
          {quotaBannerMajorName && (
            <div className="animate-vip-banner mt-[12px] self-start rounded-[18px] border-2 border-emerald-200 bg-emerald-600/95 px-[20px] py-[10px] text-[22px] font-black text-white shadow-xl">
              🎉 KUOTA 100% TERCAPAI: {quotaBannerMajorName.toUpperCase()}!
            </div>
          )}

          {/* 4. POP-UP "KARTU PELAJAR SPMB" (Appears cleanly when Accepted!) */}
          {passEvent && (
            <div className="animate-vip-banner absolute inset-x-[90px] bottom-[252px] z-30 overflow-hidden rounded-[28px] border-4 border-slate-200 bg-white text-slate-900 shadow-[0_24px_70px_rgba(0,0,0,0.45)]">
              <div className="flex items-center justify-between bg-slate-900 px-[28px] py-[14px] text-white">
                <span className="text-[22px] font-black tracking-[0.14em] text-amber-400">
                  KARTU PELAJAR SPMB
                </span>
                <span className="truncate text-[20px] font-extrabold text-slate-200">
                  {config.schoolName.toUpperCase()}
                </span>
              </div>

              <div className="relative flex items-center gap-[26px] px-[28px] py-[22px]">
                <div
                  className="relative flex h-[150px] w-[140px] shrink-0 items-center justify-center overflow-hidden rounded-[18px] text-[70px] font-black text-white shadow-md"
                  style={{ backgroundColor: passEvent.majorColor || "#2563eb" }}
                >
                  <span>{passInitial}</span>
                  {passAvatarSrc && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={passAvatarSrc}
                      alt={passEvent.nickname}
                      className="absolute inset-0 h-full w-full object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-[7px]">
                  <div>
                    <p className="text-[15px] font-bold uppercase tracking-wider text-slate-400">
                      NAMA SISWA
                    </p>
                    <p className="truncate text-[31px] font-black leading-tight text-slate-950">
                      {passEvent.nickname}
                    </p>
                  </div>
                  <div>
                    <p className="text-[15px] font-bold uppercase tracking-wider text-slate-400">
                      JURUSAN
                    </p>
                    <p
                      className="truncate text-[25px] font-black leading-tight"
                      style={{ color: passEvent.majorColor || "#2563eb" }}
                    >
                      {passEvent.majorCode} — {passEvent.majorName}
                    </p>
                  </div>
                  <div className="flex items-center gap-[24px] pt-[2px]">
                    <div>
                      <p className="text-[14px] font-bold uppercase tracking-wider text-slate-400">
                        NO. PENDAFTAR
                      </p>
                      <p className="font-mono text-[21px] font-extrabold text-slate-800">
                        {passNumFormatted}
                      </p>
                    </div>
                    <div>
                      <p className="text-[14px] font-bold uppercase tracking-wider text-slate-400">
                        {safeMode ? "STATUS" : "WEBSITE RESMI"}
                      </p>
                      <p className="truncate text-[19px] font-extrabold text-sky-700">
                        {safeMode
                          ? "RESMI LOLOS 2026"
                          : config.schoolWebsite || config.tiktokHandle}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Circular Official Rubber Stamp "DITERIMA" */}
                <div className="pointer-events-none absolute bottom-[18px] right-[26px] flex h-[122px] w-[122px] -rotate-12 flex-col items-center justify-center rounded-full border-[6px] border-emerald-600/85 bg-emerald-50/85 text-emerald-700 shadow-sm">
                  <span className="text-[13px] font-black tracking-widest">
                    OFFICIAL
                  </span>
                  <span className="text-[23px] font-black tracking-tight">
                    DITERIMA
                  </span>
                  <span className="text-[12px] font-extrabold">SPMB 2026</span>
                </div>
              </div>

              {/* Footer Strip (Safe simulation footer in TikTok Safe Mode, official URL when OFF) */}
              {safeMode ? (
                <div className="flex items-center justify-between bg-emerald-700 px-[28px] py-[10px] text-white">
                  <span className="text-[17px] font-extrabold text-emerald-100">
                    🎮 Simulasi Interaktif SPMB 2026
                  </span>
                  <span className="text-[18px] font-black text-amber-300">
                    🎓 {config.schoolName}
                  </span>
                </div>
              ) : (
                config.schoolWebsite && (
                  <div className="flex items-center justify-between bg-emerald-700 px-[28px] py-[10px] text-white">
                    <span className="text-[17px] font-extrabold text-emerald-100">
                      🎮 Simulasi Live • Mau daftar beneran?
                    </span>
                    <span className="text-[18px] font-black text-amber-300">
                      🌐 {config.schoolWebsite} (atau klik Link di Bio!)
                    </span>
                  </div>
                )
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
