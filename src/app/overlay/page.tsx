"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { OverlayHud } from "@/components/OverlayHud";
import {
  SpmbScene3D,
  type SpmbSceneHandle,
  type StageStatusSnapshot,
} from "@/components/SpmbScene3D";
import { fetchAiOfficerReply } from "@/lib/ai-client";
import { audioEngine } from "@/lib/audio-engine";
import {
  resolveOfficerGender,
  ttsEngine,
  type PendingReplyPayload,
  type PrefetchedAudio,
  type TtsGender,
} from "@/lib/tts-engine";
import type { CameraPreset, SpmbEvent, StageSyncPayload } from "@/lib/types";
import { useLineup } from "@/lib/use-lineup";
import { useSpmbStream } from "@/lib/use-spmb-stream";

const INITIAL_STAGE: StageStatusSnapshot = {
  applicant: null,
  status: "idle",
  queueCount: 0,
  acceptedPassEvent: null,
  acceptedPassNumber: 0,
  aiReply: null,
  aiReplySource: null,
  acceptStreak: 0,
};

interface PreparedOverlayDialog {
  viewerLine: string | null;
  gender: TtsGender;
  viewerChunks: Array<Promise<PrefetchedAudio | null>> | null;
  replyPromise: Promise<PendingReplyPayload>;
}

export default function OverlayPage() {
  const sceneRef = useRef<SpmbSceneHandle | null>(null);
  const [stage, setStage] = useState<StageStatusSnapshot>(INITIAL_STAGE);
  const [vipBannerEvent, setVipBannerEvent] = useState<SpmbEvent | null>(null);
  const [quotaBannerMajorName, setQuotaBannerMajorName] = useState<string | null>(
    null
  );
  const [adminAnnouncement, setAdminAnnouncement] = useState<string | null>(null);
  const [adminBannerVariant, setAdminBannerVariant] = useState<"admin" | "promo">(
    "admin"
  );
  const [stagePaused, setStagePaused] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>("auto");
  const vipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const quotaTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastFollowSfxAtRef = useRef(0);
  const aiPromisesRef = useRef<Map<string, PreparedOverlayDialog>>(
    new Map()
  );
  // Tracks events synced directly from Studio Control (`/`) so /overlay matches audio 1:1!
  const syncedReplyEventsRef = useRef<Set<string>>(new Set());
  const syncedDoneEventsRef = useRef<Set<string>>(new Set());
  const standaloneTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map()
  );

  // Audio in /overlay is OFF by default so it doesn't echo when `/` is open.
  // Enable selectively via ?audio=1 (enables SFX, TTS & BGM) or ?sfx=1 / ?tts=1 / ?bgm=1.
  const audioFlagsRef = useRef({ sfx: false, tts: false, bgm: false });

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const allAudio = sp.get("audio") === "1" || sp.get("audio") === "true";
    const sfxOn = allAudio || sp.get("sfx") === "1";
    const ttsOn = allAudio || sp.get("tts") === "1";
    const bgmOn = allAudio || sp.get("bgm") === "1";

    audioFlagsRef.current = { sfx: sfxOn, tts: ttsOn, bgm: bgmOn };
    audioEngine.setEnabled(sfxOn);
    audioEngine.setBgmEnabled(bgmOn);
    ttsEngine.setEnabled(ttsOn);

    if (sfxOn || bgmOn) {
      audioEngine.unlock();
    }

    const timersMap = standaloneTimersRef.current;
    return () => {
      audioEngine.setBgmEnabled(false);
      if (vipTimerRef.current) clearTimeout(vipTimerRef.current);
      if (quotaTimerRef.current) clearTimeout(quotaTimerRef.current);
      for (const t of timersMap.values()) clearTimeout(t);
      timersMap.clear();
    };
  }, []);

  const handleIncomingEvent = useCallback((event: SpmbEvent) => {
    if (!event.majorId) sceneRef.current?.triggerEvent(event);

    if (event.type === "gift") {
      setVipBannerEvent(event);
      if (vipTimerRef.current) clearTimeout(vipTimerRef.current);
      vipTimerRef.current = setTimeout(() => setVipBannerEvent(null), 4600);
    }

    if (event.quotaReachedMajorId && event.majorName) {
      setQuotaBannerMajorName(event.majorName);
      if (quotaTimerRef.current) clearTimeout(quotaTimerRef.current);
      quotaTimerRef.current = setTimeout(
        () => setQuotaBannerMajorName(null),
        4600
      );
      if (audioFlagsRef.current.sfx) {
        audioEngine.playQuotaCelebration();
      }
    }

    if (audioFlagsRef.current.sfx) {
      if (event.type === "comment") audioEngine.playCommentPop();
      else if (event.type === "like") audioEngine.playLikeSparkle();
      else if (event.type === "follow") {
        const now = Date.now();
        if (now - lastFollowSfxAtRef.current >= 900) {
          lastFollowSfxAtRef.current = now;
          audioEngine.playStampChime();
        }
      } else if (event.type === "gift") audioEngine.playGiftFanfare();
    }
  }, []);

  // Receive exact 1:1 dialogue, verdict, Admin Live Interrupt & remote reload cues from Studio Control (`/`)!
  const handleStageSync = useCallback((sync: StageSyncPayload) => {
    if (sync.phase === "reload_overlay") {
      window.location.reload();
      return;
    }

    if (sync.phase === "set_camera" && sync.cameraPreset) {
      setCameraPreset(sync.cameraPreset);
      sceneRef.current?.setCameraPreset(sync.cameraPreset);
      return;
    }

    if (sync.phase === "alumni_wave") {
      sceneRef.current?.triggerAlumniWave(
        sync.uniqueId || "",
        sync.nickname || "Alumni",
        sync.message
      );
      return;
    }

    if (sync.phase === "admin_speak" && sync.message) {
      setAdminAnnouncement(sync.message);
      setAdminBannerVariant(sync.variant === "promo" ? "promo" : "admin");
      setStagePaused(true);
      sceneRef.current?.setPaused(true);
      if (audioFlagsRef.current.sfx) {
        audioEngine.playAdminChime();
      }
      if (audioFlagsRef.current.tts) {
        void ttsEngine.speakAdminAnnouncementAndWait(
          sync.message,
          sync.voice ?? "female"
        );
      }
      return;
    }

    if (sync.phase === "admin_done") {
      setAdminAnnouncement(null);
      const keepPaused = Boolean(sync.paused);
      setStagePaused(keepPaused);
      sceneRef.current?.setPaused(keepPaused);
      return;
    }

    if (sync.phase === "set_paused") {
      const nextPaused = Boolean(sync.paused);
      setStagePaused(nextPaused);
      sceneRef.current?.setPaused(nextPaused);
      return;
    }

    // If /overlay has its own local ?tts=1 audio enabled, let it drive its own applicant timing
    if (audioFlagsRef.current.tts) return;

    if (sync.phase === "start_viewer") {
      // Studio Control (`/`) is live and reading the viewer's comment -> lock onto `/` and cancel short standalone timer!
      syncedReplyEventsRef.current.add(sync.eventId);
      const pendingTimer = standaloneTimersRef.current.get(sync.eventId);
      if (pendingTimer) {
        clearTimeout(pendingTimer);
        standaloneTimersRef.current.delete(sync.eventId);
      }
      // Generous safety cap (28s) just in case Studio tab is closed mid-sentence
      const safetyTimer = setTimeout(() => {
        standaloneTimersRef.current.delete(sync.eventId);
        if (!syncedDoneEventsRef.current.has(sync.eventId)) {
          sceneRef.current?.completeActiveAiReply(sync.eventId);
        }
      }, 28000);
      standaloneTimersRef.current.set(sync.eventId, safetyTimer);
    } else if (sync.phase === "show_reply" && sync.reply) {
      syncedReplyEventsRef.current.add(sync.eventId);
      const pendingTimer = standaloneTimersRef.current.get(sync.eventId);
      if (pendingTimer) {
        clearTimeout(pendingTimer);
        standaloneTimersRef.current.delete(sync.eventId);
      }
      sceneRef.current?.setActiveAiReply(
        sync.eventId,
        sync.reply,
        sync.source || "local"
      );
      const safetyTimer = setTimeout(() => {
        standaloneTimersRef.current.delete(sync.eventId);
        if (!syncedDoneEventsRef.current.has(sync.eventId)) {
          sceneRef.current?.completeActiveAiReply(sync.eventId);
        }
      }, 22000);
      standaloneTimersRef.current.set(sync.eventId, safetyTimer);
    } else if (sync.phase === "ai_done") {
      syncedDoneEventsRef.current.add(sync.eventId);
      const pendingTimer = standaloneTimersRef.current.get(sync.eventId);
      if (pendingTimer) {
        clearTimeout(pendingTimer);
        standaloneTimersRef.current.delete(sync.eventId);
      }
      sceneRef.current?.completeActiveAiReply(sync.eventId);
    }
  }, []);

  const handleReset = useCallback(() => {
    sceneRef.current?.clearEntities();
    aiPromisesRef.current.clear();
    syncedReplyEventsRef.current.clear();
    syncedDoneEventsRef.current.clear();
    for (const t of standaloneTimersRef.current.values()) clearTimeout(t);
    standaloneTimersRef.current.clear();
    setStage(INITIAL_STAGE);
    setVipBannerEvent(null);
    setQuotaBannerMajorName(null);
  }, []);

  const { config, stats } = useSpmbStream({
    onEvent: handleIncomingEvent,
    onReset: handleReset,
    onStageSync: handleStageSync,
  });

  const {coverage,playing}=useLineup(sceneRef,"overlay",stagePaused,false);
  const prepareOverlayDialog = useCallback((event: SpmbEvent): PreparedOverlayDialog => {
    const gender = resolveOfficerGender(
      event.officerName,
      event.officerIndex,
      event.officerGender
    );
    const cleanName = (event.nickname || event.uniqueId)
      .replace(/[@_]+/g, " ")
      .slice(0, 24)
      .trim();
    const viewerLine =
      event.type === "comment" && event.comment
        ? `Kak ${cleanName} berkomentar, ${event.comment.trim().slice(0, 85)}`
        : null;

    if (event.type === "follow") {
      let followReply = `Terima kasih Kak ${cleanName} sudah follow!`;
      if (event.decision === "rejected") {
        const exitTail: Record<string, string> = {
          cage: "tapi berkasmu belum rapi nih! Masuk kurungan bentar dulu ya!",
          ufo: "tapi alien duluan yang jemput tuh! Jalan-jalan naik UFO dulu ya!",
          ojol: "tapi belum lolos kali ini! Pulang dulu naik Abang Ojol ya!",
          ambulance: "jangan pingsan ya pas belum lolos! Ikut ambulans dulu!",
          cannon: "tapi belum cocok kali ini! Meluncur dulu pakai meriam ya!",
          gurubk: "eh bajumu masih berantakan tuh! Awas dikejar Guru BK bawa sapu lidi!",
          lightning: "tapi awan mendung di atas kepalamu tuh! Awas kesamber petir gosong!",
          kinton: "tapi belum lolos kali ini, naik Awan Kinton dulu ya!",
          kick: "tapi berkasnya kurang rapi nih! Meluncur ke langit dulu ya!",
        };
        const tail = exitTail[event.rejectionStyle || "kick"] || exitTail.kick;
        followReply = `Terima kasih Kak ${cleanName} sudah follow, ${tail}`;
      }
      const followChunks = audioFlagsRef.current.tts
        ? ttsEngine.prefetchReplyAudio(followReply, gender)
        : null;
      return {
        viewerLine: null,
        gender,
        viewerChunks: null,
        replyPromise: Promise.resolve({
          reply: followReply,
          source: "local",
          replyChunks: followChunks,
        }),
      };
    }

    const viewerChunks =
      audioFlagsRef.current.tts && viewerLine
        ? ttsEngine.prefetchViewerAudio(viewerLine, gender)
        : null;

    const replyPromise: Promise<PendingReplyPayload> = fetchAiOfficerReply(event).then(
      (ai) => ({
        reply: ai.reply,
        source: ai.source,
        replyChunks:
          audioFlagsRef.current.tts && ai.reply
            ? ttsEngine.prefetchReplyAudio(ai.reply, gender)
            : null,
      })
    );

    return { viewerLine, gender, viewerChunks, replyPromise };
  }, []);

  // Pre-fetch viewer MP3 + AI reply in parallel during walk-in for 0ms delay!
  const handleApplicantAppear = useCallback(
    (event: SpmbEvent) => {
      const prepared = prepareOverlayDialog(event);
      aiPromisesRef.current.set(event.id, prepared);
    },
    [prepareOverlayDialog]
  );

  const handleReviewStart = useCallback(
    async (event: SpmbEvent) => {
      // If Studio Control (`/`) already signaled completion, execute immediately!
      if (!audioFlagsRef.current.tts && syncedDoneEventsRef.current.has(event.id)) {
        sceneRef.current?.completeActiveAiReply(event.id);
        return;
      }

      const prepared =
        aiPromisesRef.current.get(event.id) ?? prepareOverlayDialog(event);
      aiPromisesRef.current.delete(event.id);
      const { viewerLine, gender, viewerChunks, replyPromise } = prepared;

      if (audioFlagsRef.current.tts) {
        // Standalone /overlay?audio=1 plays viewer line at t=0ms without waiting for AI!
        await ttsEngine.speakViewerThenReplyAndWait(
          viewerLine,
          viewerChunks,
          replyPromise,
          gender,
          (reply, source) => {
            sceneRef.current?.setActiveAiReply(event.id, reply, source);
          }
        );
        sceneRef.current?.completeActiveAiReply(event.id);
        return;
      }

      // Standard /overlay (TTS OFF, audio played by Studio Control `/`):
      if (syncedReplyEventsRef.current.has(event.id)) {
        return;
      }

      const resolved = await replyPromise;
      if (syncedReplyEventsRef.current.has(event.id)) {
        return;
      }

      const standaloneFallback = setTimeout(() => {
        if (!syncedReplyEventsRef.current.has(event.id) && resolved.reply) {
          sceneRef.current?.setActiveAiReply(event.id, resolved.reply, resolved.source);
        }
      }, 1100);

      const standaloneDone = setTimeout(() => {
        standaloneTimersRef.current.delete(event.id);
        clearTimeout(standaloneFallback);
        if (
          !syncedReplyEventsRef.current.has(event.id) &&
          !syncedDoneEventsRef.current.has(event.id)
        ) {
          sceneRef.current?.completeActiveAiReply(event.id);
        }
      }, 3900);

      standaloneTimersRef.current.set(event.id, standaloneDone);
    },
    [prepareOverlayDialog]
  );

  const handleStamp = useCallback((isVip: boolean) => {
    if (!audioFlagsRef.current.sfx) return;
    if (isVip) audioEngine.playFollowArpeggio();
    else audioEngine.playStampChime();
  }, []);

  const handleTransform = useCallback(() => {
    if (audioFlagsRef.current.sfx) audioEngine.playUniformTransform();
  }, []);

  const handleReject = useCallback(() => {
    if (audioFlagsRef.current.sfx) audioEngine.playRejectBuzzer();
  }, []);

  const handleKick = useCallback(() => {
    if (!audioFlagsRef.current.sfx) return;
    audioEngine.playCartoonKick();
  }, []);

  const handleCageDrop = useCallback(() => {
    if (!audioFlagsRef.current.sfx) return;
    audioEngine.playCageDrop();
  }, []);

  const handleUfoAbduct = useCallback(() => {
    if (!audioFlagsRef.current.sfx) return;
    audioEngine.playUfoAbduct();
  }, []);

  const handleOjolPickup = useCallback(() => {
    if (!audioFlagsRef.current.sfx) return;
    audioEngine.playOjolHornAndRev();
  }, []);

  const handleAmbulancePickup = useCallback(() => {
    if (!audioFlagsRef.current.sfx) return;
    audioEngine.playAmbulanceSiren();
  }, []);

  const handleCannonFire = useCallback(() => {
    if (!audioFlagsRef.current.sfx) return;
    audioEngine.playCannonBlast();
  }, []);

  const handleFireworkLaunch = useCallback(() => {
    if (!audioFlagsRef.current.sfx) return;
    audioEngine.playFireworkRocketLaunch();
  }, []);

  const handleFirework = useCallback(() => {
    if (!audioFlagsRef.current.sfx) return;
    audioEngine.playFireworkBurst();
  }, []);

  const handleRedCarpetStart = useCallback(() => {
    if (!audioFlagsRef.current.sfx) return;
    audioEngine.playRedCarpetCheer();
  }, []);

  const handleFollowVipStart = useCallback(() => {
    if (!audioFlagsRef.current.sfx) return;
    audioEngine.playFollowVipShow();
  }, []);

  const handleGuruBkChase = useCallback(() => {
    if (!audioFlagsRef.current.sfx) return;
    audioEngine.playGuruBkChase();
  }, []);

  const handleLightningStrike = useCallback(() => {
    if (!audioFlagsRef.current.sfx) return;
    audioEngine.playLightningStrike();
  }, []);

  const handleKintonPickup = useCallback(() => {
    if (!audioFlagsRef.current.sfx) return;
    audioEngine.playKintonWhoosh();
  }, []);

  const handleSmallGift = useCallback(() => {
    if (!audioFlagsRef.current.sfx) return;
    audioEngine.playSmallGiftPop();
  }, []);

  const handleHelicopterStart = useCallback(() => {
    if (!audioFlagsRef.current.sfx) return;
    audioEngine.playHelicopterLanding();
  }, []);

  const handleAlumniWave = useCallback(() => {
    if (!audioFlagsRef.current.sfx) return;
    audioEngine.playAlumniWave();
  }, []);

  return (
    <main className="fixed inset-0 h-dvh w-screen overflow-hidden bg-sky-300">
      {/* 100% Full-Bleed Clean 3D Canvas */}
      <SpmbScene3D
        ref={sceneRef}
        config={config}
        stats={stats}
        cameraPreset={cameraPreset}
        onApplicantAppear={handleApplicantAppear}
        onReviewStart={handleReviewStart}
        onStamp={handleStamp}
        onTransform={handleTransform}
        onReject={handleReject}
        onKick={handleKick}
        onCageDrop={handleCageDrop}
        onUfoAbduct={handleUfoAbduct}
        onOjolPickup={handleOjolPickup}
        onAmbulancePickup={handleAmbulancePickup}
        onCannonFire={handleCannonFire}
        onGuruBkChase={handleGuruBkChase}
        onLightningStrike={handleLightningStrike}
        onKintonPickup={handleKintonPickup}
        onSmallGift={handleSmallGift}
        onHelicopterStart={handleHelicopterStart}
        onAlumniWave={handleAlumniWave}
        onFireworkLaunch={handleFireworkLaunch}
        onFirework={handleFirework}
        onRedCarpetStart={handleRedCarpetStart}
        onFollowVipStart={handleFollowVipStart}
        onStageChange={setStage}
        className="h-full w-full"
      />

      {/* Minimalist Reference-Style 1080×1920 HUD with Website Link, AI Bubble & Admin Interrupt */}
      <OverlayHud
                  playing={playing}
                  pending={coverage.pending}
        config={config}
        stats={stats}
        stage={stage}
        vipBannerEvent={vipBannerEvent}
        quotaBannerMajorName={quotaBannerMajorName}
        adminAnnouncement={adminAnnouncement}
        adminBannerVariant={adminBannerVariant}
        stagePaused={stagePaused}
      />
    </main>
  );
}
