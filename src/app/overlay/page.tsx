"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { OverlayHud } from "@/components/OverlayHud";
import {
  SpmbScene3D,
  type SpmbSceneHandle,
  type StageStatusSnapshot,
} from "@/components/SpmbScene3D";
import { fetchAiOfficerReply, type AiReplyResult } from "@/lib/ai-client";
import { audioEngine } from "@/lib/audio-engine";
import { resolveOfficerGender, ttsEngine } from "@/lib/tts-engine";
import type { SpmbEvent } from "@/lib/types";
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

export default function OverlayPage() {
  const sceneRef = useRef<SpmbSceneHandle | null>(null);
  const [stage, setStage] = useState<StageStatusSnapshot>(INITIAL_STAGE);
  const [vipBannerEvent, setVipBannerEvent] = useState<SpmbEvent | null>(null);
  const [quotaBannerMajorName, setQuotaBannerMajorName] = useState<string | null>(
    null
  );
  const vipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const quotaTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const aiPromisesRef = useRef<Map<string, Promise<AiReplyResult>>>(new Map());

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

    return () => {
      audioEngine.setBgmEnabled(false);
      if (vipTimerRef.current) clearTimeout(vipTimerRef.current);
      if (quotaTimerRef.current) clearTimeout(quotaTimerRef.current);
    };
  }, []);

  const handleIncomingEvent = useCallback((event: SpmbEvent) => {
    sceneRef.current?.triggerEvent(event);

    if (event.type === "follow" || event.type === "gift") {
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
      if (event.type === "comment" && event.majorId) audioEngine.playCommentPop();
      else if (event.type === "like") audioEngine.playLikeSparkle();
      else if (event.type === "follow") audioEngine.playFollowArpeggio();
      else if (event.type === "gift") audioEngine.playGiftFanfare();
    }

    if (!event.majorId && event.type === "comment" && event.comment) {
      const cleanName = (event.nickname || event.uniqueId)
        .replace(/[@_]+/g, " ")
        .slice(0, 24)
        .trim();
      const viewerLine = `Kak ${cleanName} komen: ${event.comment.slice(0, 90)}`;
      const gender = resolveOfficerGender(event.officerName, event.officerIndex);
      void fetchAiOfficerReply(event).then((res) => {
        if (res.reply) {
          sceneRef.current?.showGeneralChatReply(event, res.reply, res.source);
          if (audioFlagsRef.current.tts) {
            ttsEngine.enqueueConversation(viewerLine, res.reply, gender);
          }
        } else if (audioFlagsRef.current.tts) {
          ttsEngine.speakUnmatchedComment(event);
        }
      });
    }
  }, []);

  const handleReset = useCallback(() => {
    sceneRef.current?.clearEntities();
    aiPromisesRef.current.clear();
    setStage(INITIAL_STAGE);
    setVipBannerEvent(null);
    setQuotaBannerMajorName(null);
  }, []);

  const { config, stats } = useSpmbStream({
    onEvent: handleIncomingEvent,
    onReset: handleReset,
  });

  // Pre-fetch AI Officer reply while student walks down the sidewalk so it's instant at the desk!
  const handleApplicantAppear = useCallback((event: SpmbEvent) => {
    const promise = fetchAiOfficerReply(event);
    aiPromisesRef.current.set(event.id, promise);
  }, []);

  // Right when student reaches desk -> read viewer comment FIRST, then speak AI Officer reply in gender-matched TTS!
  const handleReviewStart = useCallback(async (event: SpmbEvent) => {
    const pending = aiPromisesRef.current.get(event.id) ?? fetchAiOfficerReply(event);
    aiPromisesRef.current.delete(event.id);
    const result = await pending;
    const gender = resolveOfficerGender(event.officerName, event.officerIndex);
    const cleanName = (event.nickname || event.uniqueId)
      .replace(/[@_]+/g, " ")
      .slice(0, 24)
      .trim();
    const viewerLine =
      event.type === "comment" && event.comment
        ? `Kak ${cleanName} komen: ${event.comment.slice(0, 90)}`
        : null;
    if (result.reply) {
      sceneRef.current?.setActiveAiReply(event.id, result.reply, result.source);
      await ttsEngine.speakConversationAndWait(viewerLine, result.reply, gender);
    } else if (audioFlagsRef.current.tts) {
      ttsEngine.speakApplicantIntro(event);
    }
    sceneRef.current?.completeActiveAiReply(event.id);
  }, []);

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

  const handleFirework = useCallback(() => {
    if (!audioFlagsRef.current.sfx) return;
    audioEngine.playFireworkBurst();
  }, []);

  return (
    <main className="fixed inset-0 h-dvh w-screen overflow-hidden bg-sky-300">
      {/* 100% Full-Bleed Clean 3D Canvas */}
      <SpmbScene3D
        ref={sceneRef}
        config={config}
        stats={stats}
        onApplicantAppear={handleApplicantAppear}
        onReviewStart={handleReviewStart}
        onStamp={handleStamp}
        onTransform={handleTransform}
        onReject={handleReject}
        onKick={handleKick}
        onCageDrop={handleCageDrop}
        onUfoAbduct={handleUfoAbduct}
        onFirework={handleFirework}
        onStageChange={setStage}
        className="h-full w-full"
      />

      {/* Minimalist Reference-Style 1080×1920 HUD with Website Link & AI Bubble */}
      <OverlayHud
        config={config}
        stats={stats}
        stage={stage}
        vipBannerEvent={vipBannerEvent}
        quotaBannerMajorName={quotaBannerMajorName}
      />
    </main>
  );
}
