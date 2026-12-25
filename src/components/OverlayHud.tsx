"use client";

import { useEffect, useRef, useState } from "react";
import { Crown, Flame, Sparkles, Trophy } from "lucide-react";
import type { StageStatusSnapshot } from "@/components/SpmbScene3D";
import type { SchoolConfig, SessionStats, SpmbEvent } from "@/lib/types";

interface OverlayHudProps {
  config: SchoolConfig;
  stats: SessionStats;
  stage: StageStatusSnapshot;
  vipBannerEvent: SpmbEvent | null;
  quotaBannerMajorName: string | null;
  /** True when rendered inside the 9:16 preview box in `/` rather than full-bleed `/overlay` */
  embedded?: boolean;
}

const DESIGN_WIDTH = 1080;
const DESIGN_HEIGHT = 1920;

export function OverlayHud({
  config,
  stats,
  stage,
  vipBannerEvent,
  quotaBannerMajorName,
  embedded = false,
}: OverlayHudProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(embedded ? 0.39 : 1);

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
  const applicantInitial = applicant
    ? (applicant.nickname || applicant.uniqueId).trim().charAt(0).toUpperCase() || "S"
    : "?";
  const applicantColor = applicant?.majorColor || "#334155";
  const majorCodesShort = config.majors.map((m) => m.code).join("/");

  // Sort majors by count descending for the sleek upper-right leaderboard
  const rankedMajors = [...config.majors.slice(0, 5)].sort(
    (a, b) => (stats.majorCounts[b.id] ?? 0) - (stats.majorCounts[a.id] ?? 0)
  );

  const passEvent = stage.acceptedPassEvent;
  const passInitial = passEvent
    ? (passEvent.nickname || passEvent.uniqueId).trim().charAt(0).toUpperCase() || "S"
    : "S";
  const passNumFormatted = `#${String(stage.acceptedPassNumber).padStart(6, "0")}`;

  return (
    <div className={outerClass}>
      <div ref={stageRef} className={stageClass}>
        {/* True 1080×1920 broadcast artboard scaled seamlessly */}
        <div
          className="absolute left-1/2 top-1/2 flex flex-col justify-start overflow-hidden px-[26px] pt-[148px]"
          style={{
            width: `${DESIGN_WIDTH}px`,
            height: `${DESIGN_HEIGHT}px`,
            transform: `translate(-50%, -50%) scale(${scale})`,
            transformOrigin: "center center",
          }}
        >
          {/* 1. COMPACT TOP APPLICANT PANEL (Clean white-glass card like reference — NO fake LIVE/@username bar!) */}
          <div className="flex items-center gap-[22px] rounded-[26px] border-2 border-slate-200/90 bg-white/95 px-[22px] py-[18px] text-slate-900 shadow-2xl">
            {/* Initial Avatar Square */}
            <div
              className="flex h-[116px] w-[116px] shrink-0 items-center justify-center rounded-[22px] text-[58px] font-black text-white shadow-inner"
              style={{ backgroundColor: applicantColor }}
            >
              {applicantInitial}
            </div>

            {/* Applicant Details */}
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[18px] font-extrabold uppercase tracking-[0.14em] text-slate-400">
                  PENDAFTAR SPMB
                </p>
                {applicant?.isVip && (
                  <span className="rounded-full bg-amber-400 px-[14px] py-[4px] text-[18px] font-black text-stone-950">
                    VIP ★
                  </span>
                )}
              </div>

              <p className="truncate text-[36px] font-black leading-tight text-slate-950">
                {applicant ? applicant.nickname : "Menunggu pendaftar..."}
              </p>

              <p className="mt-[2px] truncate text-[22px] font-semibold italic text-slate-600">
                {applicant
                  ? applicant.comment
                    ? `“${applicant.comment}”`
                    : applicant.type === "gift"
                      ? `Gift ${applicant.giftName || "VIP"} (+2 Poin)`
                      : "Follow Jalur Prestasi VIP ★"
                  : `Ketik jurusan: ${majorCodesShort}`}
              </p>

              <div className="mt-[6px] flex items-center gap-[12px]">
                {stage.status === "accepted" ? (
                  <span className="rounded-[10px] bg-emerald-600 px-[14px] py-[4px] text-[22px] font-black text-white">
                    ✅ DITERIMA • {applicant?.majorCode}
                  </span>
                ) : stage.status === "rejected" ? (
                  <span className="rounded-[10px] bg-rose-600 px-[14px] py-[4px] text-[22px] font-black text-white">
                    ✖ DITOLAK • {applicant?.majorCode}
                  </span>
                ) : applicant ? (
                  <span className="text-[22px] font-extrabold text-amber-600">
                    {applicant.majorCode} — Sedang diperiksa{" "}
                    {applicant.officerName || "petugas"}...
                  </span>
                ) : (
                  <span className="text-[21px] font-bold text-slate-400">
                    Siap melayani di loket...
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* 2. SLIM SPLIT ROW BELOW: Counter Pill (Left) + Slim Info/Leaderboard Box (Right) */}
          {/* Leaves >75% of the middle & lower screen completely open for pure 3D action! */}
          <div className="mt-[14px] flex items-start justify-between gap-[16px]">
            {/* Left Slim Counters Pill */}
            <div className="flex flex-col gap-[10px]">
              <div className="inline-flex items-center gap-[18px] rounded-[18px] border border-white/20 bg-slate-950/78 px-[22px] py-[12px] backdrop-blur-md shadow-xl">
                <div className="flex items-baseline gap-[7px]">
                  <span className="text-[19px] font-extrabold text-slate-300">
                    ANTREAN
                  </span>
                  <span className="text-[28px] font-black tabular-nums text-white">
                    {stage.queueCount}
                  </span>
                </div>
                <div className="h-[26px] w-[2px] bg-white/20" />
                <div className="flex items-baseline gap-[7px]">
                  <span className="text-[19px] font-extrabold text-emerald-300">
                    MASUK
                  </span>
                  <span className="text-[28px] font-black tabular-nums text-emerald-200">
                    {stats.totalRegistered}
                  </span>
                </div>
                <div className="h-[26px] w-[2px] bg-white/20" />
                <div className="flex items-baseline gap-[7px]">
                  <span className="text-[19px] font-extrabold text-rose-300">
                    🥾
                  </span>
                  <span className="text-[28px] font-black tabular-nums text-rose-200">
                    {stats.totalRejected ?? 0}
                  </span>
                </div>
              </div>

              {/* Compact Mood Like Bar right under counters */}
              <div className="flex w-[360px] items-center gap-[10px] rounded-[16px] border border-white/15 bg-slate-950/72 px-[16px] py-[8px] backdrop-blur-md shadow-lg">
                <Flame className="h-[22px] w-[22px] shrink-0 fill-amber-400 text-amber-400" />
                <div className="flex-1">
                  <div className="flex items-center justify-between text-[15px] font-extrabold">
                    <span className="text-amber-300">Mood Petugas</span>
                    <span className="text-white">
                      LV.{stats.spiritLevel} ({stats.spiritMeter}%)
                    </span>
                  </div>
                  <div className="mt-[4px] h-[9px] w-full overflow-hidden rounded-full bg-white/15">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-400 transition-all duration-300"
                      style={{ width: `${Math.max(5, stats.spiritMeter)}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Right Slim Info & Top Jurusan Panel (compact dark glass like reference video!) */}
            <div className="w-[340px] shrink-0 rounded-[22px] border border-white/20 bg-slate-950/78 px-[18px] py-[14px] backdrop-blur-md shadow-xl">
              <p className="text-[17px] font-black uppercase tracking-wider text-amber-400">
                ⚡ CARA IKUT &amp; VIP
              </p>
              <div className="mt-[6px] space-y-[5px] text-[17px] font-bold leading-snug text-slate-100">
                <p>
                  💬 Komen:{" "}
                  <span className="text-amber-300">{majorCodesShort}</span>
                </p>
                <p>❤️ Tap Like: Naikkan Mood</p>
                <p>⭐ Follow: Jalur VIP + Toga</p>
                <p>🏆 Gift: VIP + Joget (+2)</p>
              </div>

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
          </div>

          {/* 3. TRANSIENT VIP CELEBRATION TOAST (Compact so it never clogs the 3D view) */}
          {vipBannerEvent && (
            <div className="animate-vip-banner mt-[14px] self-start rounded-[22px] border-2 border-amber-200 bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 px-[22px] py-[12px] text-stone-950 shadow-2xl">
              <div className="flex items-center gap-[14px]">
                {vipBannerEvent.type === "gift" ? (
                  <Trophy className="h-[34px] w-[34px] shrink-0" />
                ) : (
                  <Sparkles className="h-[34px] w-[34px] shrink-0" />
                )}
                <p className="text-[22px] font-black leading-tight">
                  {vipBannerEvent.type === "gift"
                    ? `BEASISWA VIP 🏆 ${vipBannerEvent.nickname} (+2)`
                    : `PRESTASI VIP ★ ${vipBannerEvent.nickname}`}
                </p>
              </div>
            </div>
          )}

          {/* Quota 100% Milestone Toast */}
          {quotaBannerMajorName && (
            <div className="animate-vip-banner mt-[12px] self-start rounded-[18px] border-2 border-emerald-200 bg-emerald-600/95 px-[20px] py-[10px] text-[22px] font-black text-white shadow-xl">
              🎉 KUOTA 100% TERCAPAI: {quotaBannerMajorName.toUpperCase()}!
            </div>
          )}

          {/* 4. POP-UP "KARTU PELAJAR SPMB" (Appears cleanly when Accepted — just like CITY PASS at 00:13!) */}
          {passEvent && (
            <div className="animate-vip-banner absolute inset-x-[76px] bottom-[340px] z-30 overflow-hidden rounded-[28px] border-4 border-slate-200 bg-white text-slate-900 shadow-[0_24px_70px_rgba(0,0,0,0.45)]">
              {/* Top Navy Header Strip */}
              <div className="flex items-center justify-between bg-slate-900 px-[28px] py-[14px] text-white">
                <span className="text-[22px] font-black tracking-[0.14em] text-amber-400">
                  KARTU PELAJAR SPMB
                </span>
                <span className="truncate text-[20px] font-extrabold text-slate-200">
                  {config.schoolName.toUpperCase()}
                </span>
              </div>

              {/* Card Body */}
              <div className="relative flex items-center gap-[26px] px-[28px] py-[24px]">
                <div
                  className="flex h-[156px] w-[144px] shrink-0 items-center justify-center rounded-[18px] text-[72px] font-black text-white shadow-md"
                  style={{ backgroundColor: passEvent.majorColor || "#2563eb" }}
                >
                  {passInitial}
                </div>

                <div className="min-w-0 flex-1 space-y-[8px]">
                  <div>
                    <p className="text-[16px] font-bold uppercase tracking-wider text-slate-400">
                      NAMA SISWA
                    </p>
                    <p className="truncate text-[32px] font-black leading-tight text-slate-950">
                      {passEvent.nickname}
                    </p>
                  </div>
                  <div>
                    <p className="text-[16px] font-bold uppercase tracking-wider text-slate-400">
                      JURUSAN
                    </p>
                    <p
                      className="truncate text-[26px] font-black leading-tight"
                      style={{ color: passEvent.majorColor || "#2563eb" }}
                    >
                      {passEvent.majorCode} — {passEvent.majorName}
                    </p>
                  </div>
                  <div className="flex items-center gap-[28px] pt-[2px]">
                    <div>
                      <p className="text-[15px] font-bold uppercase tracking-wider text-slate-400">
                        NO. PENDAFTAR
                      </p>
                      <p className="font-mono text-[22px] font-extrabold text-slate-800">
                        {passNumFormatted}
                      </p>
                    </div>
                    <div>
                      <p className="text-[15px] font-bold uppercase tracking-wider text-slate-400">
                        JALUR
                      </p>
                      <p className="text-[22px] font-extrabold text-slate-800">
                        {passEvent.isVip ? "VIP ★" : "REGULER"}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Circular Official Rubber Stamp "DITERIMA" */}
                <div className="pointer-events-none absolute bottom-[18px] right-[26px] flex h-[126px] w-[126px] -rotate-12 flex-col items-center justify-center rounded-full border-[6px] border-emerald-600/85 bg-emerald-50/80 text-emerald-700 shadow-sm">
                  <span className="text-[14px] font-black tracking-widest">
                    OFFICIAL
                  </span>
                  <span className="text-[24px] font-black tracking-tight">
                    DITERIMA
                  </span>
                  <span className="text-[13px] font-extrabold">SPMB 2026</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
