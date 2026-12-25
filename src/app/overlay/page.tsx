"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { OverlayHud } from "@/components/OverlayHud";
import {
  SpmbScene3D,
  type SpmbSceneHandle,
  type StageStatusSnapshot,
} from "@/components/SpmbScene3D";
import { audioEngine } from "@/lib/audio-engine";
import { ttsEngine } from "@/lib/tts-engine";
import type { SpmbEvent } from "@/lib/types";
import { useSpmbStream } from "@/lib/use-spmb-stream";

const INITIAL_STAGE: StageStatusSnapshot = {
  applicant: null,
  status: "idle",
  queueCount: 0,
  acceptedPassEvent: null,
  acceptedPassNumber: 0,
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
    if (audioFlagsRef.current.tts && !event.majorId) {
      ttsEngine.speakUnmatchedComment(event);
    }
  }, []);

  const handleReset = useCallback(() => {
    sceneRef.current?.clearEntities();
    setStage(INITIAL_STAGE);
    setVipBannerEvent(null);
    setQuotaBannerMajorName(null);
  }, []);

  const { config, stats } = useSpmbStream({
    onEvent: handleIncomingEvent,
    onReset: handleReset,
  });

  const handleApplicantAppear = useCallback((event: SpmbEvent) => {
    if (audioFlagsRef.current.tts) {
      ttsEngine.speakApplicantIntro(event);
    }
  }, []);

  const handleStamp = useCallback((isVip: boolean) => {
    if (!audioFlagsRef.current.sfx) return;
    if (isVip) audioEngine.playFollowArpeggio();
    else audioEngine.playStampChime();
  }, []);

  const handleTransform = useCallback((event: SpmbEvent) => {
    if (audioFlagsRef.current.sfx) audioEngine.playUniformTransform();
    if (audioFlagsRef.current.tts) ttsEngine.speakApplicantAccepted(event);
  }, []);

  const handleReject = useCallback((event: SpmbEvent) => {
    if (audioFlagsRef.current.sfx) audioEngine.playRejectBuzzer();
    if (audioFlagsRef.current.tts) ttsEngine.speakApplicantRejected(event);
  }, []);

  const handleKick = useCallback(() => {
    if (!audioFlagsRef.current.sfx) return;
    audioEngine.playCartoonKick();
  }, []);

  return (
    <main className="fixed inset-0 h-dvh w-screen overflow-hidden bg-sky-300">
      {/* 100% Full-Bleed Clean 3D Canvas */}
      <SpmbScene3D
        ref={sceneRef}
        config={config}
        stats={stats}
        onApplicantAppear={handleApplicantAppear}
        onStamp={handleStamp}
        onTransform={handleTransform}
        onReject={handleReject}
        onKick={handleKick}
        onStageChange={setStage}
        className="h-full w-full"
      />

      {/* Minimalist Reference-Style 1080×1920 HUD */}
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
