"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  Camera,
  Crown,
  ExternalLink,
  Flame,
  Heart,
  Megaphone,
  MessageSquare,
  Music,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Send,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Square,
  Tv,
  UserPlus,
  Volume2,
  VolumeX,
} from "lucide-react";
import { AudioModal } from "@/components/AudioModal";
import { OverlayHud } from "@/components/OverlayHud";
import { SettingsModal } from "@/components/SettingsModal";
import { SetupModal } from "@/components/SetupModal";
import {
  SpmbScene3D,
  type SpmbSceneHandle,
  type StageStatusSnapshot,
} from "@/components/SpmbScene3D";
import { fetchAiOfficerReply } from "@/lib/ai-client";
import { audioEngine } from "@/lib/audio-engine";
import { buildDemoAvatarDataUri } from "@/lib/avatar";
import { computeOfficerAcceptRate, OFFICER_PROFILES } from "@/lib/defaults";
import { generateDemoPayload } from "@/lib/demo-data";
import { buildOverlayUrl } from "@/lib/host";
import { useTikFinityWebSocket } from "@/lib/tikfinity-ws";
import {
  resolveOfficerGender,
  ttsEngine,
  type PendingReplyPayload,
  type PrefetchedAudio,
  type TtsEngineMode,
  type TtsGender,
  type TtsVoiceInfo,
} from "@/lib/tts-engine";
import type {
  CameraPreset,
  GiftTier,
  MajorConfig,
  OfficerGender,
  OfficerMode,
  OfficerProfile,
  RejectionStyle,
  SceneTheme,
  SchoolConfig,
  SpmbEvent,
  StageSyncPayload,
} from "@/lib/types";
import { useSpmbStream } from "@/lib/use-spmb-stream";

type DemoMode = "off" | "santai" | "ramai" | "viral";
type LeftControlTab = "tests" | "comment";

const DEMO_INTERVAL_MS: Record<Exclude<DemoMode, "off">, number> = {
  santai: 2400,
  ramai: 1050,
  viral: 450,
};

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

export default function StudioControlPage() {
  const sceneRef = useRef<SpmbSceneHandle | null>(null);
  const [stage, setStage] = useState<StageStatusSnapshot>(INITIAL_STAGE);
  const [setupOpen, setSetupOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [audioOpen, setAudioOpen] = useState(false);
  const [overlaySyncedFlash, setOverlaySyncedFlash] = useState(false);
  const [leftTab, setLeftTab] = useState<LeftControlTab>("tests");
  const [demoMode, setDemoMode] = useState<DemoMode>("off");

  // Audio, BGM & TTS Controls (Default ON in Studio Control `/` per preference)
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [bgmEnabled, setBgmEnabled] = useState(true);
  const [bgmVolume, setBgmVolume] = useState(0.42);
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [ttsEngineMode, setTtsEngineMode] = useState<TtsEngineMode>("fast");
  const [ttsRate, setTtsRate] = useState(1.08);
  const [ttsAutoGender, setTtsAutoGender] = useState(true);
  const [ttsFemaleVoiceURI, setTtsFemaleVoiceURI] = useState("");
  const [ttsMaleVoiceURI, setTtsMaleVoiceURI] = useState("");
  const [readUnmatched, setReadUnmatched] = useState(true);
  const [voices, setVoices] = useState<TtsVoiceInfo[]>([]);

  // Custom comment test form
  const [customUser, setCustomUser] = useState("Rani Tuban");
  const [customComment, setCustomComment] = useState("Daftar RPL kak!");
  const [customFeedback, setCustomFeedback] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  // Admin Priority Live Talk (Interrupt & Pause Queue!)
  const [adminText, setAdminText] = useState("");
  const [adminVoice, setAdminVoice] = useState<OfficerGender>("female");
  const [adminSpeaking, setAdminSpeaking] = useState(false);
  const [adminAnnouncement, setAdminAnnouncement] = useState<string | null>(null);
  const [adminBannerVariant, setAdminBannerVariant] = useState<"admin" | "promo">(
    "admin"
  );
  const [stagePaused, setStagePaused] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>("auto");
  const [keepPausedAfterAdmin, setKeepPausedAfterAdmin] = useState(false);
  const keepPausedRef = useRef(keepPausedAfterAdmin);
  const adminSpeakingRef = useRef(adminSpeaking);
  const stageStatusRef = useRef(stage.status);
  useEffect(() => {
    keepPausedRef.current = keepPausedAfterAdmin;
  }, [keepPausedAfterAdmin]);
  useEffect(() => {
    adminSpeakingRef.current = adminSpeaking;
  }, [adminSpeaking]);
  useEffect(() => {
    stageStatusRef.current = stage.status;
  }, [stage.status]);

  // Live HUD banners in preview
  const [vipBannerEvent, setVipBannerEvent] = useState<SpmbEvent | null>(null);
  const [quotaBannerMajorName, setQuotaBannerMajorName] = useState<string | null>(
    null
  );
  const vipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const quotaTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastFollowSfxAtRef = useRef(0);

  // Settings modal draft form + AI test state
  const [draftConfig, setDraftConfig] = useState<SchoolConfig | null>(null);
  const [keywordInputs, setKeywordInputs] = useState<Record<string, string>>({});
  const [blockedWordsInput, setBlockedWordsInput] = useState("");
  const [savingConfig, setSavingConfig] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [aiTestQuestion, setAiTestQuestion] = useState(
    "Jurusan apa saja yang ada di SMK Abdi Negara Tuban?"
  );
  const [testingAi, setTestingAi] = useState(false);
  const [aiTestResult, setAiTestResult] = useState<string | null>(null);

  const aiPromisesRef = useRef<
    Map<
      string,
      {
        viewerLine: string | null;
        gender: TtsGender;
        viewerChunks: Array<Promise<PrefetchedAudio | null>> | null;
        replyPromise: Promise<PendingReplyPayload>;
      }
    >
  >(new Map());

  const sfxRef = useRef(sfxEnabled);
  const ttsRef = useRef(ttsEnabled);
  const readUnmatchedRef = useRef(readUnmatched);

  useEffect(() => {
    sfxRef.current = sfxEnabled;
    audioEngine.setEnabled(sfxEnabled);
  }, [sfxEnabled]);

  useEffect(() => {
    audioEngine.setBgmEnabled(bgmEnabled);
    return () => {
      audioEngine.setBgmEnabled(false);
    };
  }, [bgmEnabled]);

  useEffect(() => {
    audioEngine.setBgmVolume(bgmVolume);
  }, [bgmVolume]);

  useEffect(() => {
    ttsRef.current = ttsEnabled;
    ttsEngine.setEnabled(ttsEnabled);
  }, [ttsEnabled]);

  useEffect(() => {
    ttsEngine.setEngineMode(ttsEngineMode);
  }, [ttsEngineMode]);

  useEffect(() => {
    ttsEngine.setRate(ttsRate);
  }, [ttsRate]);

  useEffect(() => {
    ttsEngine.setAutoGender(ttsAutoGender);
  }, [ttsAutoGender]);

  useEffect(() => {
    ttsEngine.setFemaleVoiceURI(ttsFemaleVoiceURI);
  }, [ttsFemaleVoiceURI]);

  useEffect(() => {
    ttsEngine.setMaleVoiceURI(ttsMaleVoiceURI);
  }, [ttsMaleVoiceURI]);

  useEffect(() => {
    readUnmatchedRef.current = readUnmatched;
    ttsEngine.setReadUnmatchedComments(readUnmatched);
  }, [readUnmatched]);

  // Close open modals with Escape key
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSettingsOpen(false);
        setAudioOpen(false);
        setSetupOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Populate Web Speech API voices (auto-picking female & male Indonesian voices when available!)
  useEffect(() => {
    const loadVoices = () => {
      const list = ttsEngine.listVoices();
      setVoices(list);
      if (list.length > 0) {
        const idList = list.filter((v) => v.lang.toLowerCase().startsWith("id"));
        const pool = idList.length > 0 ? idList : list;

        if (!ttsFemaleVoiceURI) {
          const prefFemale =
            pool.find((v) => v.genderHint === "female") ?? pool[0];
          if (prefFemale) setTtsFemaleVoiceURI(prefFemale.voiceURI);
        }
        if (!ttsMaleVoiceURI) {
          const prefMale =
            pool.find((v) => v.genderHint === "male") ??
            pool.find((v) => v.genderHint !== "female") ??
            pool[0];
          if (prefMale) setTtsMaleVoiceURI(prefMale.voiceURI);
        }
      }
    };
    loadVoices();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
      return () => {
        window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
      };
    }
  }, [ttsFemaleVoiceURI, ttsMaleVoiceURI]);

  const handleUnlockAudio = useCallback(() => {
    audioEngine.unlock();
    setAudioUnlocked(true);
  }, []);

  // Unlock Web Audio (SFX + Chill BGM) on first click anywhere in studio
  useEffect(() => {
    const unlock = () => {
      audioEngine.unlock();
      setAudioUnlocked(true);
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);

  const handleIncomingEvent = useCallback((event: SpmbEvent) => {
    sceneRef.current?.triggerEvent(event);

    if (event.type === "gift") {
      setVipBannerEvent(event);
      if (vipTimerRef.current) clearTimeout(vipTimerRef.current);
      vipTimerRef.current = setTimeout(() => setVipBannerEvent(null), 5200);
    }

    if (event.quotaReachedMajorId && event.majorName) {
      setQuotaBannerMajorName(event.majorName);
      if (quotaTimerRef.current) clearTimeout(quotaTimerRef.current);
      quotaTimerRef.current = setTimeout(
        () => setQuotaBannerMajorName(null),
        5000
      );
      if (sfxRef.current) audioEngine.playQuotaCelebration();
    }

    if (sfxRef.current) {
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

  const handleReset = useCallback(() => {
    sceneRef.current?.clearEntities();
    aiPromisesRef.current.clear();
    setStage(INITIAL_STAGE);
    setVipBannerEvent(null);
    setQuotaBannerMajorName(null);
  }, []);

  const { config, stats, connected } = useSpmbStream({
    onEvent: handleIncomingEvent,
    onReset: handleReset,
    onStageSync: (sync: StageSyncPayload) => {
      if (sync.phase === "alumni_wave") {
        sceneRef.current?.triggerAlumniWave(
          sync.uniqueId || "",
          sync.nickname || "Alumni",
          sync.message
        );
      }
    },
  });

  const openSettingsModal = () => {
    const officersSource =
      config.officers && config.officers.length >= 3
        ? config.officers
        : OFFICER_PROFILES;
    setDraftConfig({
      ...config,
      officers: officersSource.map((o) => ({
        ...o,
        laneIndices: [...o.laneIndices],
      })),
      majors: config.majors.map((m) => ({ ...m, keywords: [...m.keywords] })),
    });
    const kwMap: Record<string, string> = {};
    for (const m of config.majors) {
      kwMap[m.id] = m.keywords.join(", ");
    }
    setKeywordInputs(kwMap);
    setBlockedWordsInput((config.blockedWords ?? []).join(", "));
    setSaveNotice(null);
    setSettingsOpen(true);
  };

  const tikFinity = useTikFinityWebSocket();

  const postSimulatedEvent = useCallback(
    async (
      payload: Record<string, unknown>
    ): Promise<{ blocked?: boolean; blockReason?: string } | null> => {
      audioEngine.unlock();
      try {
        const res = await fetch("/api/tiktok/event", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) return null;
        return (await res.json()) as { blocked?: boolean; blockReason?: string };
      } catch {
        return null;
      }
    },
    []
  );

  // Auto-Demo Loop (Santai / Ramai / Viral)
  const majorsRef = useRef(config.majors);
  useEffect(() => {
    majorsRef.current = config.majors;
  }, [config.majors]);

  useEffect(() => {
    if (demoMode === "off") return;
    const interval = DEMO_INTERVAL_MS[demoMode];
    void postSimulatedEvent(generateDemoPayload(majorsRef.current));
    const timer = setInterval(() => {
      void postSimulatedEvent(generateDemoPayload(majorsRef.current));
    }, interval);
    return () => clearInterval(timer);
  }, [demoMode, postSimulatedEvent]);

  const sendStageSync = useCallback((sync: StageSyncPayload) => {
    void fetch("/api/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "stage_sync", sync }),
    }).catch(() => {});
  }, []);

  const prepareApplicantDialog = useCallback((event: SpmbEvent) => {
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
    const shouldSpeak =
      ttsRef.current &&
      (Boolean(event.majorId) || event.isVip || readUnmatchedRef.current);

    // Follow stays clean & direct (zero AI quota spent!), and matches exit when rejected!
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
      const followChunks = shouldSpeak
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

    // 1. IMMEDIATELY start fetching viewerLine MP3 at t=0ms (zero waiting on AI!)
    const viewerChunks =
      shouldSpeak && viewerLine
        ? ttsEngine.prefetchViewerAudio(viewerLine, gender)
        : null;

    // 2. IN PARALLEL, fetch AI Officer reply & pre-fetch Officer MP3 chunks the instant AI returns!
    const replyPromise: Promise<PendingReplyPayload> = fetchAiOfficerReply(event).then(
      (ai) => ({
        reply: ai.reply,
        source: ai.source,
        replyChunks:
          shouldSpeak && ai.reply
            ? ttsEngine.prefetchReplyAudio(ai.reply, gender)
            : null,
      })
    );

    return { viewerLine, gender, viewerChunks, replyPromise };
  }, []);

  const handleApplicantAppear = useCallback(
    (event: SpmbEvent) => {
      const prepared = prepareApplicantDialog(event);
      aiPromisesRef.current.set(event.id, prepared);
    },
    [prepareApplicantDialog]
  );

  const handleReviewStart = useCallback(
    async (event: SpmbEvent) => {
      const prepared =
        aiPromisesRef.current.get(event.id) ?? prepareApplicantDialog(event);
      aiPromisesRef.current.delete(event.id);
      const { viewerLine, gender, viewerChunks, replyPromise } = prepared;

      const shouldSpeak =
        ttsRef.current &&
        (Boolean(event.majorId) || event.isVip || readUnmatchedRef.current);

      const showReplyNow = (reply: string, source: string) => {
        sceneRef.current?.setActiveAiReply(event.id, reply, source);
        sendStageSync({
          phase: "show_reply",
          eventId: event.id,
          reply,
          source,
        });
      };

      if (shouldSpeak) {
        // Start viewer speech IMMEDIATELY at t=0ms on desk arrival (zero wait for AI!)
        sendStageSync({ phase: "start_viewer", eventId: event.id });
        await ttsEngine.speakViewerThenReplyAndWait(
          viewerLine,
          viewerChunks,
          replyPromise,
          gender,
          showReplyNow
        );
      } else {
        const resolved = await replyPromise;
        if (resolved.reply) {
          showReplyNow(resolved.reply, resolved.source);
          await new Promise((r) => setTimeout(r, 2100));
        }
      }

      sceneRef.current?.completeActiveAiReply(event.id);
      sendStageSync({ phase: "ai_done", eventId: event.id });
    },
    [prepareApplicantDialog, sendStageSync]
  );

  const handleStamp = useCallback((isVip: boolean) => {
    if (!sfxRef.current) return;
    if (isVip) audioEngine.playFollowArpeggio();
    else audioEngine.playStampChime();
  }, []);

  const handleTransform = useCallback(() => {
    if (sfxRef.current) audioEngine.playUniformTransform();
  }, []);

  const handleReject = useCallback(() => {
    if (sfxRef.current) audioEngine.playRejectBuzzer();
  }, []);

  const handleKick = useCallback(() => {
    if (!sfxRef.current) return;
    audioEngine.playCartoonKick();
  }, []);

  const handleCageDrop = useCallback(() => {
    if (!sfxRef.current) return;
    audioEngine.playCageDrop();
  }, []);

  const handleUfoAbduct = useCallback(() => {
    if (!sfxRef.current) return;
    audioEngine.playUfoAbduct();
  }, []);

  const handleOjolPickup = useCallback(() => {
    if (!sfxRef.current) return;
    audioEngine.playOjolHornAndRev();
  }, []);

  const handleAmbulancePickup = useCallback(() => {
    if (!sfxRef.current) return;
    audioEngine.playAmbulanceSiren();
  }, []);

  const handleCannonFire = useCallback(() => {
    if (!sfxRef.current) return;
    audioEngine.playCannonBlast();
  }, []);

  const handleFireworkLaunch = useCallback(() => {
    if (!sfxRef.current) return;
    audioEngine.playFireworkRocketLaunch();
  }, []);

  const handleFirework = useCallback(() => {
    if (!sfxRef.current) return;
    audioEngine.playFireworkBurst();
  }, []);

  const handleRedCarpetStart = useCallback(() => {
    if (!sfxRef.current) return;
    audioEngine.playRedCarpetCheer();
  }, []);

  const handleFollowVipStart = useCallback(() => {
    if (!sfxRef.current) return;
    audioEngine.playFollowVipShow();
  }, []);

  const handleFollowParadeSpeak = useCallback(
    (names: string[], remaining: number) => {
      if (sfxRef.current) {
        audioEngine.playStampChime();
      }
      if (!ttsRef.current || adminSpeakingRef.current || stageStatusRef.current !== "idle") {
        return;
      }
      const picked = names.slice(0, 3);
      if (picked.length === 0) return;
      const extra = Math.max(0, remaining - picked.length);
      const line =
        extra > 0
          ? `Jalur prestasi terbuka! Terima kasih Kak ${picked.join(", ")} dan teman-teman yang sedang berjalan di karpet sudah follow!`
          : `Jalur prestasi terbuka! Terima kasih Kak ${picked.join(", ")} sudah follow!`;
      ttsEngine.enqueueText(line, 2, false, "female");
    },
    []
  );

  const handleGuruBkChase = useCallback(() => {
    if (!sfxRef.current) return;
    audioEngine.playGuruBkChase();
  }, []);

  const handleLightningStrike = useCallback(() => {
    if (!sfxRef.current) return;
    audioEngine.playLightningStrike();
  }, []);

  const handleKintonPickup = useCallback(() => {
    if (!sfxRef.current) return;
    audioEngine.playKintonWhoosh();
  }, []);

  const handleSmallGift = useCallback(() => {
    if (!sfxRef.current) return;
    audioEngine.playSmallGiftPop();
  }, []);

  const handleHelicopterStart = useCallback(() => {
    if (!sfxRef.current) return;
    audioEngine.playHelicopterLanding();
  }, []);

  const handleAlumniWave = useCallback(() => {
    if (!sfxRef.current) return;
    audioEngine.playAlumniWave();
  }, []);

  const handleSetCameraPreset = useCallback(
    (preset: CameraPreset) => {
      setCameraPreset(preset);
      sceneRef.current?.setCameraPreset(preset);
      sendStageSync({
        phase: "set_camera",
        eventId: `cam_${Date.now()}`,
        cameraPreset: preset,
      });
    },
    [sendStageSync]
  );

  const handleSetOfficerMode = async (mode: OfficerMode) => {
    audioEngine.unlock();
    await fetch("/api/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "set_officer_mode", officerMode: mode }),
    });
  };

  const handleQuickTest = async (
    type: "comment" | "like" | "follow" | "gift",
    majorId?: string,
    forceDecision?: "accepted" | "rejected",
    forceRejectionStyle?: RejectionStyle,
    forceGiftTier?: GiftTier
  ) => {
    const payload = generateDemoPayload(
      config.majors,
      type,
      majorId,
      forceGiftTier
    );
    await postSimulatedEvent({
      ...payload,
      ...(forceDecision ? { forceDecision } : {}),
      ...(forceRejectionStyle ? { forceRejectionStyle } : {}),
    });
  };

  const handleTestAiConnection = async () => {
    setTestingAi(true);
    setAiTestResult(null);
    try {
      const res = await fetch("/api/ai/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          testMode: true,
          nickname: "Calon Siswa",
          comment: aiTestQuestion.trim() || "Jurusan apa saja yang ada?",
          officerName: "Bu Ramah 😊",
          testProvider: draftConfig?.aiProvider,
          testGroqApiKey: draftConfig?.groqApiKey,
          testGroqModel: draftConfig?.groqModel,
          testApiKey: draftConfig?.geminiApiKey,
          testModel: draftConfig?.geminiModel,
          testSystemPrompt: draftConfig?.aiSystemPrompt,
        }),
      });
      const data = (await res.json()) as {
        source?: string;
        activeModel?: string;
        reply?: string;
        providerError?: string;
        geminiError?: string;
      };
      const errDetail = data.providerError || data.geminiError;
      const tag =
        data.source === "groq"
          ? `✅ Groq AI Aktif (${data.activeModel || "Groq"})`
          : data.source === "gemini"
            ? `✅ Gemini AI Aktif (${data.activeModel || "Gemini"})`
            : errDetail
              ? `⚠️ Fallback Lokal (${errDetail})`
              : "ℹ️ Mode Balasan Lokal (API Key kosong)";
      setAiTestResult(`${tag}: “${data.reply || ""}”`);
    } catch {
      setAiTestResult("Gagal menghubungi endpoint /api/ai/reply");
    } finally {
      setTestingAi(false);
    }
  };

  const handleTogglePause = () => {
    const next = !stagePaused;
    setStagePaused(next);
    sceneRef.current?.setPaused(next);
    sendStageSync({
      phase: "set_paused",
      eventId: `pause_${Date.now()}`,
      paused: next,
    });
  };

  const handleAdminSpeak = useCallback(
    async (
      overrideMessage?: string,
      variant: "admin" | "promo" = "admin"
    ) => {
      const msg = (overrideMessage ?? adminText).trim();
      if (!msg) return;
      audioEngine.unlock();
      setAudioUnlocked(true);

      const announceId = `${variant}_${Date.now()}`;
      setAdminSpeaking(true);
      setAdminBannerVariant(variant);
      setAdminAnnouncement(msg);
      setStagePaused(true);
      sceneRef.current?.setPaused(true);

      sendStageSync({
        phase: "admin_speak",
        eventId: announceId,
        message: msg,
        voice: adminVoice,
        variant,
        paused: true,
      });

      if (sfxRef.current) {
        audioEngine.playAdminChime();
        await new Promise((r) => setTimeout(r, 260));
      }

      await ttsEngine.speakAdminAnnouncementAndWait(msg, adminVoice);

      await new Promise((r) => setTimeout(r, variant === "promo" ? 1400 : 650));

      setAdminAnnouncement(null);
      setAdminSpeaking(false);

      const stayPaused = variant === "admin" && keepPausedRef.current;
      setStagePaused(stayPaused);
      sceneRef.current?.setPaused(stayPaused);
      sendStageSync({
        phase: "admin_done",
        eventId: announceId,
        paused: stayPaused,
      });

      if (!overrideMessage) {
        setAdminText("");
      }
    },
    [adminText, adminVoice, sendStageSync]
  );

  const buildResolvedPromoText = useCallback((cfg: SchoolConfig) => {
    if (cfg.tiktokSafeMode !== false) {
      return `Halo teman-teman! Game ini simulasi seru-seruan SPMB 2026 ${cfg.schoolName || "sekolah kami"}. Yuk langsung ketik jurusan favoritmu di kolom komentar!`;
    }
    const raw =
      cfg.autoPromoText ||
      "Eh gaes, yang di game ini simulasi seru-seruan ya! Buat daftar asli ke {schoolName}, langsung scan QR di layar, buka {website}, atau klik link di bio!";
    return raw
      .replace(/\{website\}/gi, cfg.schoolWebsite || "website sekolah")
      .replace(/\{schoolName\}/gi, cfg.schoolName || "sekolah kami");
  }, []);

  const handleQuickPatchConfig = useCallback(
    async (patch: Partial<SchoolConfig>) => {
      const nextConfig: SchoolConfig = {
        ...config,
        ...patch,
      };
      await fetch("/api/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_config", config: nextConfig }),
      });
    },
    [config]
  );

  // Smart Periodic Auto-Promo Reminder (waits politely until stage is idle)
  const configLatestRef = useRef(config);
  useEffect(() => {
    configLatestRef.current = config;
  }, [config]);

  const handleAdminSpeakRef = useRef(handleAdminSpeak);
  useEffect(() => {
    handleAdminSpeakRef.current = handleAdminSpeak;
  }, [handleAdminSpeak]);

  useEffect(() => {
    if (!config.autoPromoEnabled) return;
    const intervalMs = Math.max(1, config.autoPromoIntervalMinutes || 4) * 60 * 1000;
    let waitIdleTimer: ReturnType<typeof setInterval> | null = null;

    const triggerWhenIdle = () => {
      const tryFire = () => {
        if (adminSpeakingRef.current) return false;
        if (stageStatusRef.current !== "idle") return false;
        const msg = buildResolvedPromoText(configLatestRef.current);
        void handleAdminSpeakRef.current(msg, "promo");
        return true;
      };
      if (tryFire()) return;
      let retries = 0;
      waitIdleTimer = setInterval(() => {
        retries += 1;
        if (tryFire() || retries >= 12) {
          if (waitIdleTimer) {
            clearInterval(waitIdleTimer);
            waitIdleTimer = null;
          }
        }
      }, 1500);
    };

    const timer = setInterval(triggerWhenIdle, intervalMs);
    return () => {
      clearInterval(timer);
      if (waitIdleTimer) clearInterval(waitIdleTimer);
    };
  }, [
    config.autoPromoEnabled,
    config.autoPromoIntervalMinutes,
    buildResolvedPromoText,
  ]);

  const handleCustomCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customComment.trim() || sending) return;
    setSending(true);
    setCustomFeedback(null);
    const displayName = customUser.trim() || "Siswa Baru";
    const result = await postSimulatedEvent({
      type: "comment",
      uniqueId: displayName.toLowerCase().replace(/\s+/g, "_"),
      nickname: displayName,
      avatarUrl: buildDemoAvatarDataUri(
        displayName,
        "#38bdf8",
        "#7c3aed",
        "#1e293b",
        "#ffdfc4",
        displayName.length % 2 === 0
      ),
      comment: customComment.trim(),
    });
    if (result?.blocked) {
      setCustomFeedback(`🛡️ Diblokir Anti-Spam: ${result.blockReason || "Spam"}`);
    }
    setSending(false);
  };

  const handleResetSession = async () => {
    await fetch("/api/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reset_session" }),
    });
  };

  const handleUpdateOfficerDraft = (
    idx: number,
    patch: Partial<OfficerProfile>
  ) => {
    setDraftConfig((prev) => {
      if (!prev) return prev;
      const base =
        prev.officers && prev.officers.length >= 3
          ? prev.officers
          : OFFICER_PROFILES;
      const officers = base.map((o, i) => (i === idx ? { ...o, ...patch } : o));
      return { ...prev, officers };
    });
  };

  const handleUpdateMajorDraft = (
    idx: number,
    patch: Partial<MajorConfig>
  ) => {
    setDraftConfig((prev) => {
      if (!prev) return prev;
      const majors = prev.majors.map((m, i) =>
        i === idx ? { ...m, ...patch } : m
      );
      return { ...prev, majors };
    });
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftConfig || savingConfig) return;
    setSavingConfig(true);
    setSaveNotice(null);

    const prepared: SchoolConfig = {
      ...draftConfig,
      blockedWords: blockedWordsInput
        .split(",")
        .map((w) => w.trim().toLowerCase())
        .filter(Boolean),
      majors: draftConfig.majors.map((m) => ({
        ...m,
        keywords: (keywordInputs[m.id] ?? m.keywords.join(", "))
          .split(",")
          .map((k) => k.trim().toLowerCase())
          .filter(Boolean),
      })),
    };

    try {
      const res = await fetch("/api/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_config", config: prepared }),
      });
      if (res.ok) {
        setSaveNotice("Tersimpan & langsung tersinkron ke /overlay!");
        setTimeout(() => setSaveNotice(null), 3000);
      }
    } finally {
      setSavingConfig(false);
    }
  };

  const handleResetDefaults = async () => {
    setSavingConfig(true);
    try {
      const res = await fetch("/api/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset_defaults" }),
      });
      if (res.ok) {
        const data = (await res.json()) as { config?: SchoolConfig };
        if (data.config) {
          setDraftConfig({
            ...data.config,
            officers: (data.config.officers ?? OFFICER_PROFILES).map((o) => ({
              ...o,
              laneIndices: [...o.laneIndices],
            })),
            majors: data.config.majors.map((m) => ({
              ...m,
              keywords: [...m.keywords],
            })),
          });
          const kwMap: Record<string, string> = {};
          for (const m of data.config.majors) {
            kwMap[m.id] = m.keywords.join(", ");
          }
          setKeywordInputs(kwMap);
          setBlockedWordsInput((data.config.blockedWords ?? []).join(", "));
        }
      }
      setSaveNotice("Konfigurasi dikembalikan ke default SMK Abdi Negara Tuban.");
      setTimeout(() => setSaveNotice(null), 3000);
    } finally {
      setSavingConfig(false);
    }
  };

  const overlayUrl = buildOverlayUrl();
  const activeOfficers =
    config.officers && config.officers.length >= 3
      ? config.officers
      : OFFICER_PROFILES;

  return (
    <div className="flex min-h-dvh flex-col bg-slate-950 text-slate-100 lg:h-dvh lg:overflow-hidden">
      {/* Compact Broadcast Studio Header */}
      <header className="z-30 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 bg-slate-950/95 px-4 py-2 backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-rose-500 text-stone-950 shadow-lg">
            <Crown className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-extrabold tracking-tight text-white">
              {config.schoolName} — Studio Live SPMB 3D
            </h1>
            <p className="truncate text-[10px] text-slate-400">
              {config.boardTitle} •{" "}
              <span className="font-mono text-sky-300">@{config.tiktokHandle}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* SSE Status */}
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-[10px] font-bold ${
              connected
                ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-300"
                : "border-rose-500/30 bg-rose-500/15 text-rose-300"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                connected ? "animate-pulse bg-emerald-400" : "bg-rose-400"
              }`}
            />
            {connected ? "SSE Aktif" : "SSE Putus"}
          </span>

          {/* TikFinity WS Indicator */}
          <button
            type="button"
            onClick={() => setSetupOpen(true)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-[10px] font-bold transition ${
              tikFinity.status === "connected"
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                : "border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                tikFinity.status === "connected"
                  ? "bg-emerald-400"
                  : tikFinity.status === "connecting"
                    ? "animate-pulse bg-amber-400"
                    : "bg-slate-500"
              }`}
            />
            <span>
              TikFinity:{" "}
              {tikFinity.status === "connected"
                ? `Live (${tikFinity.forwardedCount})`
                : "Off"}
            </span>
          </button>

          {/* 1-Click TikTok Safe Mode Toggle (Hides QR, URL & Engagement Bait on /overlay!) */}
          <button
            type="button"
            onClick={() =>
              void handleQuickPatchConfig({
                tiktokSafeMode: !(config.tiktokSafeMode !== false),
              })
            }
            title="Mode Aman TikTok: otomatis menyembunyikan QR Code, link website luar, dan teks ajakan Follow/Gift/Tap Layar di overlay agar bebas pembatasan LIVE"
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-extrabold transition ${
              config.tiktokSafeMode !== false
                ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200 shadow hover:bg-emerald-500/30"
                : "border-rose-500/45 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25"
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>
              Mode Aman: {config.tiktokSafeMode !== false ? "ON" : "OFF"}
            </span>
          </button>

          {/* Audio & TTS Modal Button */}
          <button
            type="button"
            onClick={() => {
              handleUnlockAudio();
              setAudioOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/25"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Audio &amp; TTS</span>
          </button>

          {/* Settings Modal Button */}
          <button
            type="button"
            onClick={openSettingsModal}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-400/15 px-2.5 py-1.5 text-xs font-extrabold text-amber-200 transition hover:bg-amber-400/25"
          >
            <Settings2 className="h-3.5 w-3.5" />
            <span>Pengaturan</span>
          </button>

          {/* Open Clean Overlay + 1-Click Remote Reload Overlay */}
          <div className="inline-flex items-center overflow-hidden rounded-xl border border-sky-500/40 bg-sky-500/15">
            <a
              href={overlayUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-sky-300 transition hover:bg-sky-500/25"
            >
              <span>/overlay</span>
              <ExternalLink className="h-3 w-3" />
            </a>
            <button
              type="button"
              onClick={() => {
                sendStageSync({
                  phase: "reload_overlay",
                  eventId: `reload_${Date.now()}`,
                });
                setOverlaySyncedFlash(true);
                setTimeout(() => setOverlaySyncedFlash(false), 1800);
              }}
              title="Refresh halaman /overlay di OBS / TikTok LIVE Studio dari jarak jauh (skor tetap aman tersimpan!)"
              className={`inline-flex items-center gap-1 border-l border-sky-500/35 px-2 py-1.5 text-[11px] font-extrabold transition ${
                overlaySyncedFlash
                  ? "bg-emerald-500/30 text-emerald-200"
                  : "text-sky-200 hover:bg-sky-500/30"
              }`}
            >
              <RefreshCw
                className={`h-3 w-3 ${overlaySyncedFlash ? "animate-spin" : ""}`}
              />
              <span>{overlaySyncedFlash ? "Synced!" : "Sync"}</span>
            </button>
          </div>

          {/* Setup Modal Button */}
          <button
            type="button"
            onClick={() => setSetupOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-black text-stone-950 shadow-md transition hover:bg-amber-300"
          >
            <Tv className="h-3.5 w-3.5" />
            <span>Setup OBS</span>
          </button>
        </div>
      </header>

      {/* Main 3-Column Zero-Page-Scroll Studio Cockpit */}
      <div className="mx-auto grid w-full max-w-[1720px] flex-1 grid-cols-1 gap-3 p-3 lg:min-h-0 lg:grid-cols-[340px_minmax(0,1fr)_350px] lg:overflow-hidden">
        {/* === LEFT COLUMN: Compact Live Controls (Zero Scroll on Desktop) === */}
        <aside className="flex flex-col gap-2.5 lg:min-h-0 lg:overflow-y-auto">
          {/* 1. Admin Priority Live Announcement (Interrupt & Pause!) */}
          <section className="shrink-0 rounded-2xl border border-rose-500/45 bg-gradient-to-b from-rose-950/60 to-slate-900/90 p-2.5 shadow-lg">
            <div className="mb-1.5 flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-rose-200">
                <Megaphone className="h-3.5 w-3.5 text-amber-300" />
                Admin Bicara Live
              </h2>
              <button
                type="button"
                onClick={handleTogglePause}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[10px] font-extrabold transition ${
                  stagePaused
                    ? "border-emerald-400 bg-emerald-500 text-slate-950 shadow"
                    : "border-amber-400/50 bg-amber-400/15 text-amber-200 hover:bg-amber-400/25"
                }`}
              >
                {stagePaused ? (
                  <>
                    <Play className="h-2.5 w-2.5" />
                    <span>Lanjut</span>
                  </>
                ) : (
                  <>
                    <Pause className="h-2.5 w-2.5" />
                    <span>Jeda</span>
                  </>
                )}
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleAdminSpeak();
              }}
              className="space-y-1.5"
            >
              <input
                type="text"
                value={adminText}
                onChange={(e) => setAdminText(e.target.value)}
                placeholder="Ketik pesan admin lalu Enter (otomatis jeda antrean)..."
                className="w-full rounded-xl border border-rose-400/35 bg-slate-950/90 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAdminVoice("female")}
                  className={`rounded-lg border px-2 py-1 text-[10px] font-bold transition ${
                    adminVoice === "female"
                      ? "border-pink-400 bg-pink-500/25 text-pink-100"
                      : "border-slate-700 bg-slate-950 text-slate-400"
                  }`}
                >
                  👩
                </button>
                <button
                  type="button"
                  onClick={() => setAdminVoice("male")}
                  className={`rounded-lg border px-2 py-1 text-[10px] font-bold transition ${
                    adminVoice === "male"
                      ? "border-sky-400 bg-sky-500/25 text-sky-100"
                      : "border-slate-700 bg-slate-950 text-slate-400"
                  }`}
                >
                  👨
                </button>
                <button
                  type="submit"
                  disabled={!adminText.trim() || adminSpeaking}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-rose-500 to-amber-400 px-3 py-1.5 text-[11px] font-black text-slate-950 shadow transition hover:brightness-105 disabled:opacity-50"
                >
                  <Megaphone className="h-3 w-3" />
                  <span>{adminSpeaking ? "Sedang Bicara..." : "Bicara Sekarang"}</span>
                </button>
              </div>

              {/* 1-Click Shoutouts & Official Registration Promo */}
              <div className="grid grid-cols-3 gap-1">
                <button
                  type="button"
                  disabled={adminSpeaking}
                  onClick={() =>
                    void handleAdminSpeak(
                      "Stop dulu yaa gaes, sebentar admin mau kasih info penting nih!",
                      "admin"
                    )
                  }
                  className="rounded-lg border border-slate-700/80 bg-slate-950/70 px-1.5 py-1 text-[10px] font-bold text-slate-200 transition hover:border-amber-400/50 hover:text-amber-200 disabled:opacity-50"
                >
                  ✋ Stop dulu
                </button>
                <button
                  type="button"
                  disabled={adminSpeaking}
                  onClick={() =>
                    void handleAdminSpeak(buildResolvedPromoText(config), "promo")
                  }
                  className="rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-1.5 py-1 text-[10px] font-extrabold text-emerald-200 transition hover:bg-emerald-500/35 disabled:opacity-50"
                >
                  {config.tiktokSafeMode !== false ? "🎓 Info Live" : "🎓 Promo Web"}
                </button>
                <button
                  type="button"
                  disabled={adminSpeaking}
                  onClick={() =>
                    void handleAdminSpeak(
                      config.tiktokSafeMode !== false
                        ? "Halo teman-teman yang baru gabung! Yuk langsung ketik jurusan favoritmu di kolom komentar buat nyobain antrean!"
                        : "Ayo gaes bantu tap-tap layarnya biar mood petugas makin bagus dan cepet diterima!",
                      "admin"
                    )
                  }
                  className="rounded-lg border border-slate-700/80 bg-slate-950/70 px-1.5 py-1 text-[10px] font-bold text-slate-200 transition hover:border-amber-400/50 hover:text-amber-200 disabled:opacity-50"
                >
                  {config.tiktokSafeMode !== false ? "👋 Sapa Live" : "❤️ Tap Layar"}
                </button>
              </div>

              {/* TikTok Safe Mode / QR & Auto-Promo Quick Toggles */}
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    void handleQuickPatchConfig(
                      config.tiktokSafeMode !== false
                        ? { tiktokSafeMode: false, showQrCode: true }
                        : { showQrCode: !(config.showQrCode ?? false) }
                    )
                  }
                  className={`rounded-lg border px-2 py-1 text-[10px] font-extrabold transition ${
                    config.tiktokSafeMode !== false
                      ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                      : config.showQrCode !== false
                        ? "border-amber-400/50 bg-amber-500/20 text-amber-200"
                        : "border-slate-700 bg-slate-950 text-slate-400"
                  }`}
                  title={
                    config.tiktokSafeMode !== false
                      ? "QR & URL disembunyikan otomatis karena Mode Aman TikTok aktif (klik untuk matikan Mode Aman & tampilkan QR)"
                      : "Tampilkan/sembunyikan QR Code di overlay"
                  }
                >
                  {config.tiktokSafeMode !== false
                    ? "🛡️ QR/URL: Disembunyikan"
                    : `📱 QR Layar: ${config.showQrCode !== false ? "ON" : "OFF"}`}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void handleQuickPatchConfig({
                      autoPromoEnabled: !(config.autoPromoEnabled ?? false),
                    })
                  }
                  className={`rounded-lg border px-2 py-1 text-[10px] font-extrabold transition ${
                    config.autoPromoEnabled
                      ? "border-amber-400/50 bg-amber-400/15 text-amber-200"
                      : "border-slate-700 bg-slate-950 text-slate-400"
                  }`}
                >
                  ⏱️ Auto-Promo ({config.autoPromoIntervalMinutes || 4}m):{" "}
                  {config.autoPromoEnabled ? "ON" : "OFF"}
                </button>
              </div>

              <label className="flex cursor-pointer items-center justify-between text-[10px] text-slate-300">
                <span>Tahan jeda setelah admin bicara</span>
                <input
                  type="checkbox"
                  checked={keepPausedAfterAdmin}
                  onChange={(e) => setKeepPausedAfterAdmin(e.target.checked)}
                  className="h-3.5 w-3.5 accent-amber-400"
                />
              </label>
            </form>
          </section>

          {/* 2. Compact Tabbed Live Simulator (Tes & Demo | Uji Komen) */}
          <section className="shrink-0 rounded-2xl border border-slate-800 bg-slate-900/75 p-2.5">
            <div className="mb-2 grid grid-cols-2 gap-1 rounded-xl bg-slate-950/80 p-1">
              <button
                type="button"
                onClick={() => setLeftTab("tests")}
                className={`flex items-center justify-center gap-1 rounded-lg py-1 text-[11px] font-extrabold transition ${
                  leftTab === "tests"
                    ? "bg-amber-400 text-stone-950 shadow"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <Play className="h-3 w-3" />
                <span>
                  Tes &amp; Demo{demoMode !== "off" ? ` (${demoMode})` : ""}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setLeftTab("comment")}
                className={`flex items-center justify-center gap-1 rounded-lg py-1 text-[11px] font-extrabold transition ${
                  leftTab === "comment"
                    ? "bg-sky-400 text-slate-950 shadow"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <MessageSquare className="h-3 w-3" />
                <span>Uji Komen</span>
              </button>
            </div>

            {leftTab === "tests" ? (
              <div className="space-y-2">
                {/* Auto Demo Speed Bar */}
                <div className="grid grid-cols-4 gap-1">
                  {(
                    [
                      { id: "off", label: "Stop", icon: Square },
                      { id: "santai", label: "Santai", icon: Play },
                      { id: "ramai", label: "Ramai", icon: Flame },
                      { id: "viral", label: "Viral", icon: Sparkles },
                    ] as const
                  ).map((m) => {
                    const active = demoMode === m.id;
                    const Icon = m.icon;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          handleUnlockAudio();
                          setDemoMode(m.id);
                        }}
                        className={`flex items-center justify-center gap-1 rounded-lg border px-1.5 py-1.5 text-[10px] font-extrabold transition ${
                          active
                            ? m.id === "off"
                              ? "border-slate-500 bg-slate-700 text-white"
                              : "border-amber-300 bg-amber-400 text-stone-950 shadow"
                            : "border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-600"
                        }`}
                      >
                        <Icon className="h-3 w-3" />
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* 5 Major Quick Comment Buttons */}
                <div className="grid grid-cols-5 gap-1">
                  {config.majors.slice(0, 5).map((major) => (
                    <button
                      key={major.id}
                      type="button"
                      onClick={() => handleQuickTest("comment", major.id)}
                      className={`rounded-lg px-0.5 py-1.5 font-black text-white shadow transition hover:brightness-110 active:scale-95 ${
                        major.code.length > 4 ? "text-[8.5px]" : "text-[10px]"
                      }`}
                      style={{ backgroundColor: major.color }}
                      title={`Simulasi komentar daftar ${major.name}`}
                    >
                      +{major.code}
                    </button>
                  ))}
                </div>

                {/* 3x3 Compact Scene & TikTok Event Triggers */}
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleQuickTest("comment")}
                    className="flex items-center justify-center gap-1 rounded-lg border border-sky-500/35 bg-sky-500/15 py-1.5 text-[10px] font-bold text-sky-200 transition hover:bg-sky-500/25"
                  >
                    <MessageSquare className="h-3 w-3" />
                    <span>Komen</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickTest("like")}
                    className="flex items-center justify-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/15 py-1.5 text-[10px] font-bold text-rose-200 transition hover:bg-rose-500/25"
                  >
                    <Heart className="h-3 w-3" />
                    <span>Like</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickTest("follow")}
                    className="flex items-center justify-center gap-1 rounded-lg border border-amber-400/50 bg-amber-400/15 py-1.5 text-[10px] font-extrabold text-amber-200 transition hover:bg-amber-400/25"
                  >
                    <UserPlus className="h-3 w-3" />
                    <span>Follow ★</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleQuickTest("gift", undefined, undefined, undefined, "small")
                    }
                    title="Gift Kecil (1–9 koin): Mawar + Joget Cepat (+1 poin)"
                    className="rounded-lg border border-pink-400/50 bg-pink-500/20 py-1 text-[10px] font-extrabold text-pink-200 transition hover:bg-pink-500/35"
                  >
                    🌹 Kecil
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleQuickTest("gift", undefined, undefined, undefined, "medium")
                    }
                    title="Gift Sedang (10–99 koin): Karpet Merah Prestasi + 10 Penonton (+2 poin)"
                    className="rounded-lg bg-gradient-to-r from-rose-500 via-amber-400 to-yellow-300 py-1 text-[10px] font-black text-stone-950 shadow transition hover:brightness-105"
                  >
                    🎁 Karpet
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleQuickTest("gift", undefined, undefined, undefined, "whale")
                    }
                    title="Gift Besar (100+ koin): Helikopter Emas Mendarat + Kembang Api (+5 poin)"
                    className="rounded-lg bg-gradient-to-r from-amber-300 via-yellow-400 to-emerald-400 py-1 text-[10px] font-black text-stone-950 shadow transition hover:brightness-105"
                  >
                    🚁 Helikopter
                  </button>

                  <button
                    type="button"
                    onClick={() => handleQuickTest("comment", "bd", "accepted")}
                    className="rounded-lg border border-emerald-500/50 bg-emerald-600/20 py-1 text-[10px] font-extrabold text-emerald-200 transition hover:bg-emerald-600/35"
                  >
                    👔 Terima
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleUnlockAudio();
                      sceneRef.current?.triggerFireworks();
                    }}
                    className="rounded-lg border border-purple-400/50 bg-purple-600/20 py-1 text-[10px] font-extrabold text-purple-200 transition hover:bg-purple-600/35"
                  >
                    🎆 Api 3D
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleUnlockAudio();
                      sceneRef.current?.triggerAlumniWave(
                        "",
                        "Alumni",
                        "Sudah keterima! 🎉"
                      );
                    }}
                    title="Tes reaksi lambaian & balon kata Alumni di kerumunan Putih Abu-Abu"
                    className="rounded-lg border border-emerald-400/40 bg-emerald-500/15 py-1 text-[10px] font-extrabold text-emerald-200 transition hover:bg-emerald-500/30"
                  >
                    👋 Alumni
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleQuickTest("comment", "rpl", "rejected", "kick")
                    }
                    className="rounded-lg border border-rose-500/50 bg-rose-600/20 py-1 text-[10px] font-extrabold text-rose-200 transition hover:bg-rose-600/35"
                  >
                    🥾 Tendang
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleQuickTest("comment", "ph", "rejected", "cage")
                    }
                    className="rounded-lg border border-orange-500/50 bg-orange-600/20 py-1 text-[10px] font-extrabold text-orange-200 transition hover:bg-orange-600/35"
                  >
                    ⛓️ Penjara
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleQuickTest("comment", "farmasi", "rejected", "ufo")
                    }
                    className="rounded-lg border border-teal-500/50 bg-teal-600/20 py-1 text-[10px] font-extrabold text-teal-200 transition hover:bg-teal-600/35"
                  >
                    🛸 UFO
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleQuickTest("comment", "bd", "rejected", "ojol")
                    }
                    className="rounded-lg border border-green-500/50 bg-green-600/20 py-1 text-[10px] font-extrabold text-green-200 transition hover:bg-green-600/35"
                  >
                    🏍️ Ojol
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleQuickTest("comment", "ak", "rejected", "ambulance")
                    }
                    className="rounded-lg border border-red-400/50 bg-red-600/20 py-1 text-[10px] font-extrabold text-red-200 transition hover:bg-red-600/35"
                  >
                    🚑 Ambulans
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleQuickTest("comment", "rpl", "rejected", "cannon")
                    }
                    className="rounded-lg border border-amber-500/50 bg-amber-600/20 py-1 text-[10px] font-extrabold text-amber-200 transition hover:bg-amber-600/35"
                  >
                    💥 Meriam
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleQuickTest("comment", "bd", "rejected", "gurubk")
                    }
                    className="rounded-lg border border-amber-700/60 bg-amber-900/35 py-1 text-[10px] font-extrabold text-amber-200 transition hover:bg-amber-800/50"
                  >
                    🧹 Guru BK
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleQuickTest("comment", "rpl", "rejected", "lightning")
                    }
                    className="rounded-lg border border-yellow-400/50 bg-yellow-500/20 py-1 text-[10px] font-extrabold text-yellow-200 transition hover:bg-yellow-500/35"
                  >
                    ⚡ Petir
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleQuickTest("comment", "ph", "rejected", "kinton")
                    }
                    className="rounded-lg border border-sky-400/50 bg-sky-500/20 py-1 text-[10px] font-extrabold text-sky-200 transition hover:bg-sky-500/35"
                  >
                    ☁️ Kinton
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleCustomCommentSubmit} className="space-y-2">
                <input
                  type="text"
                  value={customUser}
                  onChange={(e) => setCustomUser(e.target.value)}
                  placeholder="Nama penonton..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-sky-400 focus:outline-none"
                />
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={customComment}
                    onChange={(e) => setCustomComment(e.target.value)}
                    placeholder="Daftar RPL kak! / Pak seblak ada?"
                    className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-sky-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sending}
                    className="inline-flex items-center justify-center rounded-xl bg-sky-500 px-3 text-slate-950 transition hover:bg-sky-400 disabled:opacity-50"
                    aria-label="Kirim komentar"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="flex flex-wrap gap-1">
                  {[
                    "Daftar farmasi kak!",
                    "Pak seblak ada?",
                    "Mau jadi dokter kak",
                    "Gantiin Pak Galak ah",
                  ].map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => setCustomComment(sample)}
                      className="rounded-md border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[10px] text-slate-300 transition hover:border-sky-400 hover:text-sky-200"
                    >
                      {sample}
                    </button>
                  ))}
                </div>
                {customFeedback && (
                  <p className="rounded-lg border border-amber-400/40 bg-amber-400/10 px-2 py-1 text-[10px] font-bold text-amber-200">
                    {customFeedback}
                  </p>
                )}
              </form>
            )}
          </section>

          {/* 3. Compact Officer Mode & Live Acceptance % */}
          <section className="shrink-0 rounded-2xl border border-slate-800 bg-slate-900/75 p-2.5">
            <div className="mb-1.5 flex items-center justify-between">
              <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-200">
                Mode Petugas Panitia
              </h2>
              <span className="text-[10px] font-bold text-amber-300">
                Like Boost +{Math.round((stats.spiritMeter / 100) * 18)}%
              </span>
            </div>

            <div className="mb-2 grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: "normal", label: "Normal ⚖️" },
                  { id: "galak", label: "Galak 😡" },
                  { id: "baik", label: "Baik 😊" },
                ] as const
              ).map((m) => {
                const active = stats.officerMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleSetOfficerMode(m.id)}
                    className={`rounded-lg border px-2 py-1 text-[10px] font-extrabold transition ${
                      active
                        ? m.id === "galak"
                          ? "border-rose-400 bg-rose-600 text-white shadow"
                          : m.id === "baik"
                            ? "border-emerald-400 bg-emerald-500 text-slate-950 shadow"
                            : "border-amber-300 bg-amber-400 text-stone-950 shadow"
                        : "border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-600"
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-center">
              {activeOfficers.map((o) => {
                const pct = Math.round(
                  computeOfficerAcceptRate(o, stats.officerMode, stats.spiritMeter) *
                    100
                );
                return (
                  <div
                    key={o.index}
                    className="rounded-lg border border-slate-800 bg-slate-950/70 px-1 py-1"
                  >
                    <p className="truncate text-[10px] font-bold text-slate-200">
                      {o.emoji} {o.name}
                    </p>
                    <p
                      className={`font-mono text-[11px] font-black ${
                        pct >= 75
                          ? "text-emerald-400"
                          : pct >= 55
                            ? "text-amber-300"
                            : "text-rose-400"
                      }`}
                    >
                      {pct}%
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 4. Compact 1-Click Audio Quick-Bar (Full Controls in AudioModal) */}
          <section className="mt-auto shrink-0 rounded-2xl border border-slate-800 bg-slate-900/75 p-2.5">
            {bgmEnabled && !audioUnlocked && (
              <button
                type="button"
                onClick={handleUnlockAudio}
                className="mb-1.5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-400/15 px-2 py-1 text-[10px] font-extrabold text-amber-200 transition hover:bg-amber-400/25"
              >
                <Music className="h-3 w-3" />
                <span>Klik nyalakan Musik Santai (BGM)</span>
              </button>
            )}
            <div className="grid grid-cols-4 gap-1">
              <button
                type="button"
                onClick={() => {
                  handleUnlockAudio();
                  setBgmEnabled((v) => !v);
                }}
                className={`flex items-center justify-center gap-1 rounded-lg border py-1.5 text-[10px] font-bold transition ${
                  bgmEnabled
                    ? "border-amber-400/50 bg-amber-400/15 text-amber-300"
                    : "border-slate-700 bg-slate-950 text-slate-400"
                }`}
              >
                <Music className="h-3 w-3" />
                <span>BGM</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  handleUnlockAudio();
                  setSfxEnabled((v) => !v);
                }}
                className={`flex items-center justify-center gap-1 rounded-lg border py-1.5 text-[10px] font-bold transition ${
                  sfxEnabled
                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                    : "border-slate-700 bg-slate-950 text-slate-400"
                }`}
              >
                {sfxEnabled ? (
                  <Volume2 className="h-3 w-3" />
                ) : (
                  <VolumeX className="h-3 w-3" />
                )}
                <span>SFX</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  handleUnlockAudio();
                  setTtsEnabled((v) => !v);
                }}
                className={`flex items-center justify-center gap-1 rounded-lg border py-1.5 text-[10px] font-bold transition ${
                  ttsEnabled
                    ? "border-sky-500/40 bg-sky-500/15 text-sky-300"
                    : "border-slate-700 bg-slate-950 text-slate-400"
                }`}
              >
                {ttsEnabled ? (
                  <Volume2 className="h-3 w-3" />
                ) : (
                  <VolumeX className="h-3 w-3" />
                )}
                <span>TTS</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  handleUnlockAudio();
                  setAudioOpen(true);
                }}
                className="flex items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-800 py-1.5 text-[10px] font-extrabold text-slate-200 transition hover:border-emerald-400 hover:text-white"
              >
                <SlidersHorizontal className="h-3 w-3" />
                <span>Atur</span>
              </button>
            </div>
          </section>
        </aside>

        {/* === CENTER COLUMN: Broadcast Quick-Toolbar (Camera + Theme) + Full-Height 9:16 Live Preview === */}
        <main className="flex flex-col items-center justify-center gap-1.5 lg:min-h-0 lg:overflow-hidden">
          <div className="flex flex-nowrap items-center justify-center gap-1 rounded-xl border border-slate-800/90 bg-slate-900/80 px-1.5 py-1 backdrop-blur-md">
            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-slate-400">
              <Camera className="h-3 w-3 shrink-0 text-sky-400" />
            </span>
            {(
              [
                { id: "auto", label: "Auto" },
                { id: "wide", label: "Wide" },
                { id: "officer", label: "Petugas" },
                { id: "crowd", label: "Crowd" },
              ] as const
            ).map((cam) => {
              const active = cameraPreset === cam.id;
              return (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => handleSetCameraPreset(cam.id)}
                  title={`Pindah sudut kamera Preview & /overlay ke mode ${cam.label}`}
                  className={`shrink-0 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[10px] font-extrabold transition ${
                    active
                      ? "bg-sky-400 text-slate-950 shadow"
                      : "bg-slate-950/70 text-slate-300 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  {cam.label}
                </button>
              );
            })}

            <div className="mx-0.5 h-3.5 w-px shrink-0 bg-slate-700" />

            {(
              [
                { id: "day", label: "☀️", title: "Pagi Cerah" },
                { id: "sunset", label: "🌅", title: "Sore Senja" },
                { id: "night", label: "🌙", title: "Malam Lampu Taman" },
                { id: "rain", label: "🌧️", title: "Hujan Gerimis" },
              ] as const
            ).map((tm) => {
              const active = (config.sceneTheme ?? "day") === tm.id;
              return (
                <button
                  key={tm.id}
                  type="button"
                  onClick={() =>
                    void handleQuickPatchConfig({
                      sceneTheme: tm.id as SceneTheme,
                    })
                  }
                  title={`Ubah suasana kampus (sinkron ke /overlay): ${tm.title}`}
                  className={`shrink-0 rounded-md px-1 py-0.5 text-[11px] transition ${
                    active
                      ? "bg-amber-400 shadow ring-1 ring-amber-200"
                      : "bg-slate-950/70 opacity-75 hover:opacity-100"
                  }`}
                >
                  {tm.label}
                </button>
              );
            })}
          </div>

          <div className="relative aspect-[9/16] w-full max-w-[390px] overflow-hidden rounded-[1.75rem] border-4 border-slate-800 bg-sky-300 shadow-[0_20px_70px_rgba(0,0,0,0.65)] lg:h-[calc(100%-38px)] lg:w-auto lg:max-w-full">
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
              onFollowParadeSpeak={handleFollowParadeSpeak}
              onStageChange={setStage}
              className="h-full w-full"
            />
            <div className="pointer-events-none absolute inset-0">
              <div className="relative h-full w-full">
                <OverlayHud
                  config={config}
                  stats={stats}
                  stage={stage}
                  vipBannerEvent={vipBannerEvent}
                  quotaBannerMajorName={quotaBannerMajorName}
                  adminAnnouncement={adminAnnouncement}
                  adminBannerVariant={adminBannerVariant}
                  stagePaused={stagePaused}
                  embedded
                />
              </div>
            </div>
          </div>
        </main>

        {/* === RIGHT COLUMN: Stats + Compact 5-Major Quotas + Internally Scrolling Log === */}
        <aside className="flex flex-col gap-2.5 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/75 p-3 lg:min-h-0">
          <div className="flex shrink-0 items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-200">
              <Activity className="h-3.5 w-3.5 text-amber-400" />
              <span>Statistik &amp; Log Live</span>
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={openSettingsModal}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-400/15 px-2 py-1 text-[10px] font-extrabold text-amber-200 transition hover:bg-amber-400/25"
              >
                <Settings2 className="h-3 w-3" />
                <span>Edit</span>
              </button>
              <button
                type="button"
                onClick={handleResetSession}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/10 px-2 py-1 text-[10px] font-bold text-rose-300 transition hover:bg-rose-500/20"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* 5 Summary Counters */}
          <div className="grid shrink-0 grid-cols-5 gap-1.5">
            <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-1.5 text-center">
              <p className="text-[9px] font-bold text-emerald-300">Masuk</p>
              <p className="text-sm font-black tabular-nums text-white">
                {stats.totalRegistered}
              </p>
            </div>
            <div className="rounded-xl border border-rose-500/30 bg-rose-950/40 p-1.5 text-center">
              <p className="text-[9px] font-bold text-rose-300">Tendang</p>
              <p className="text-sm font-black tabular-nums text-rose-200">
                {stats.totalRejected ?? 0}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-1.5 text-center">
              <p className="text-[9px] font-bold text-pink-300">Likes</p>
              <p className="text-sm font-black tabular-nums text-pink-200">
                {stats.totalLikes}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-1.5 text-center">
              <p className="text-[9px] font-bold text-amber-300">Prestasi ★</p>
              <p className="text-sm font-black tabular-nums text-amber-200">
                {stats.totalFollows}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-1.5 text-center">
              <p className="text-[9px] font-bold text-yellow-300">Gift 🏆</p>
              <p className="text-sm font-black tabular-nums text-yellow-200">
                {stats.totalGifts}
              </p>
            </div>
          </div>

          {/* Compact 5 Major Progress Bars */}
          <div className="shrink-0 space-y-1.5">
            {config.majors.slice(0, 5).map((major) => {
              const count = stats.majorCounts[major.id] ?? 0;
              const pct = Math.min(
                100,
                Math.round((count / Math.max(1, major.quota)) * 100)
              );
              const isLeader = stats.leaderMajorId === major.id && count > 0;
              const isFull = count >= major.quota;

              return (
                <div
                  key={major.id}
                  className={`rounded-xl border px-2 py-1.5 transition ${
                    isLeader
                      ? "border-amber-400/70 bg-amber-400/10"
                      : "border-slate-800 bg-slate-950/70"
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span
                        className="shrink-0 rounded px-1.5 py-0.5 text-[9px] font-black text-white"
                        style={{ backgroundColor: major.color }}
                      >
                        {major.code}
                      </span>
                      <span className="truncate text-[11px] font-bold text-slate-100">
                        {major.name}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {isLeader && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-stone-950">
                          <Crown className="h-2.5 w-2.5 fill-stone-950 text-stone-950" />
                          #1
                        </span>
                      )}
                      <span className="font-mono text-[11px] font-extrabold text-white">
                        {count}/{major.quota}
                      </span>
                    </div>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: isFull ? "#facc15" : major.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Compact Anti-Spam Live Bar (1-click Only-Major toggle + Blocked Spam Counter) */}
          <div className="flex shrink-0 items-center justify-between gap-1.5 rounded-xl border border-emerald-500/30 bg-slate-950/75 px-2.5 py-1.5">
            <div
              className="flex min-w-0 items-center gap-1.5 text-[10px]"
              title={stats.lastBlockedReason || "Proteksi anti-spam aktif"}
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span className="truncate font-bold text-slate-300">
                Spam diblokir:{" "}
                <strong className="font-mono text-amber-300">
                  {stats.blockedSpamCount ?? 0}
                </strong>
                {stats.lastBlockedReason ? (
                  <span className="ml-1 text-[9px] text-slate-400">
                    ({stats.lastBlockedReason})
                  </span>
                ) : null}
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                void handleQuickPatchConfig({
                  onlyMajorComments: !(config.onlyMajorComments ?? false),
                })
              }
              className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[9.5px] font-extrabold transition ${
                config.onlyMajorComments
                  ? "border-amber-400 bg-amber-400 text-stone-950"
                  : "border-slate-700 bg-slate-900 text-slate-300 hover:border-amber-400/50"
              }`}
              title="Aktifkan saat Live super ramai agar hanya komentar 5 jurusan, Follow & Gift yang diproses"
            >
              Hanya Jurusan: {config.onlyMajorComments ? "ON" : "OFF"}
            </button>
          </div>

          {/* Real-Time Activity Log (ONLY this box scrolls internally) */}
          <div className="flex min-h-[160px] flex-1 flex-col lg:min-h-0">
            <h3 className="mb-1.5 shrink-0 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              Log Aktivitas Real-Time ({stats.recentLogs.length})
            </h3>
            <div className="flex-1 space-y-1.5 overflow-y-auto pr-1">
              {stats.recentLogs.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-800 p-4 text-center text-xs text-slate-500">
                  Belum ada event masuk. Jalankan Mode Demo atau klik tombol tes di
                  sebelah kiri.
                </div>
              ) : (
                stats.recentLogs.map((evt) => (
                  <div
                    key={evt.id}
                    className="rounded-xl border border-slate-800/90 bg-slate-950/75 px-2.5 py-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-bold text-white">
                        {evt.nickname}
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-extrabold ${
                          evt.type === "gift"
                            ? "bg-amber-400 text-stone-950"
                            : evt.type === "follow"
                              ? evt.decision === "rejected"
                                ? "bg-rose-600 text-white"
                                : "bg-yellow-400/25 text-amber-300"
                              : evt.type === "like"
                                ? "bg-rose-500/20 text-rose-300"
                                : evt.majorCode && evt.decision === "rejected"
                                  ? "bg-rose-600 text-white"
                                  : evt.majorCode
                                    ? "bg-emerald-500/20 text-emerald-300"
                                    : "bg-slate-800 text-slate-400"
                        }`}
                      >
                        {evt.type === "gift"
                          ? evt.giftTier === "whale"
                            ? `🚁 HELI ${evt.majorCode ?? ""} +${evt.pointsAwarded || 5}`
                            : evt.giftTier === "small"
                              ? `🌹 GIFT ${evt.majorCode ?? ""} +${evt.pointsAwarded || 1}`
                              : `GIFT 🏆 ${evt.majorCode ?? ""} +${evt.pointsAwarded || 2}`
                          : evt.type === "follow"
                            ? evt.decision === "rejected"
                              ? `FOLLOW • ${
                                  evt.rejectionStyle === "cage"
                                    ? "📦 KURUNGAN"
                                    : evt.rejectionStyle === "ufo"
                                      ? "🛸 UFO"
                                      : evt.rejectionStyle === "ojol"
                                        ? "🏍️ OJOL"
                                        : evt.rejectionStyle === "ambulance"
                                          ? "🚑 AMBULANS"
                                          : evt.rejectionStyle === "cannon"
                                            ? "💥 MERIAM"
                                            : evt.rejectionStyle === "gurubk"
                                              ? "🧹 GURU BK"
                                              : evt.rejectionStyle === "lightning"
                                                ? "⚡ PETIR"
                                                : evt.rejectionStyle === "kinton"
                                                  ? "☁️ KINTON"
                                                  : "🚀 KELUAR"
                                }`
                              : `PRESTASI ★ ${evt.majorCode ?? ""}`
                            : evt.type === "like"
                              ? `❤️ +${evt.likeCount ?? 1}`
                              : evt.majorCode && evt.decision === "rejected"
                                ? evt.rejectionStyle === "cage"
                                  ? `⛓️ PENJARA ${evt.majorCode}`
                                  : evt.rejectionStyle === "ufo"
                                    ? `🛸 UFO ${evt.majorCode}`
                                    : evt.rejectionStyle === "ojol"
                                      ? `🏍️ OJOL ${evt.majorCode}`
                                      : evt.rejectionStyle === "ambulance"
                                        ? `🚑 AMBULANS ${evt.majorCode}`
                                        : evt.rejectionStyle === "cannon"
                                          ? `💥 MERIAM ${evt.majorCode}`
                                          : evt.rejectionStyle === "gurubk"
                                            ? `🧹 GURU BK ${evt.majorCode}`
                                            : evt.rejectionStyle === "lightning"
                                              ? `⚡ PETIR ${evt.majorCode}`
                                              : evt.rejectionStyle === "kinton"
                                                ? `☁️ KINTON ${evt.majorCode}`
                                                : `🥾 TENDANG ${evt.majorCode}`
                                : evt.majorCode
                                  ? `✅ MASUK ${evt.majorCode}`
                                  : evt.rejectionStyle === "cage"
                                    ? "💬 TAMU • ⛓️ PENJARA"
                                    : evt.rejectionStyle === "ufo"
                                      ? "💬 TAMU • 🛸 UFO"
                                      : evt.rejectionStyle === "ojol"
                                        ? "💬 TAMU • 🏍️ OJOL"
                                        : evt.rejectionStyle === "ambulance"
                                          ? "💬 TAMU • 🚑 AMBULANS"
                                          : evt.rejectionStyle === "cannon"
                                            ? "💬 TAMU • 💥 MERIAM"
                                            : evt.rejectionStyle === "gurubk"
                                              ? "💬 TAMU • 🧹 GURU BK"
                                              : evt.rejectionStyle === "lightning"
                                                ? "💬 TAMU • ⚡ PETIR"
                                                : evt.rejectionStyle === "kinton"
                                                  ? "💬 TAMU • ☁️ KINTON"
                                                  : "💬 TAMU • 🥾 KELUAR"}
                      </span>
                    </div>
                    {evt.comment && (
                      <p className="mt-0.5 break-words text-[11px] text-slate-300">
                        “{evt.comment}”
                        {evt.matchedKeyword && (
                          <span className="ml-1 font-mono text-[10px] text-emerald-400">
                            [{evt.matchedKeyword}]
                          </span>
                        )}
                      </p>
                    )}
                    {evt.type === "gift" && evt.giftName && (
                      <p className="mt-0.5 text-[11px] text-amber-200">
                        Mengirim {evt.giftName} ×{evt.repeatCount ?? 1}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Settings Modal (5 Tabs: Sekolah & QR, AI & Prompt, 3 Petugas, 5 Jurusan, Anti-Spam) */}
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        draftConfig={draftConfig}
        setDraftConfig={setDraftConfig}
        keywordInputs={keywordInputs}
        setKeywordInputs={setKeywordInputs}
        blockedWordsInput={blockedWordsInput}
        setBlockedWordsInput={setBlockedWordsInput}
        savingConfig={savingConfig}
        saveNotice={saveNotice}
        onSaveConfig={handleSaveConfig}
        onResetDefaults={handleResetDefaults}
        onUpdateOfficerDraft={handleUpdateOfficerDraft}
        onUpdateMajorDraft={handleUpdateMajorDraft}
        aiTestQuestion={aiTestQuestion}
        setAiTestQuestion={setAiTestQuestion}
        testingAi={testingAi}
        aiTestResult={aiTestResult}
        onTestAiConnection={handleTestAiConnection}
      />

      {/* Audio & TTS Modal */}
      <AudioModal
        open={audioOpen}
        onClose={() => setAudioOpen(false)}
        schoolName={config.schoolName}
        bgmEnabled={bgmEnabled}
        setBgmEnabled={setBgmEnabled}
        bgmVolume={bgmVolume}
        setBgmVolume={setBgmVolume}
        sfxEnabled={sfxEnabled}
        setSfxEnabled={setSfxEnabled}
        ttsEnabled={ttsEnabled}
        setTtsEnabled={setTtsEnabled}
        ttsEngineMode={ttsEngineMode}
        setTtsEngineMode={setTtsEngineMode}
        ttsAutoGender={ttsAutoGender}
        setTtsAutoGender={setTtsAutoGender}
        ttsRate={ttsRate}
        setTtsRate={setTtsRate}
        readUnmatched={readUnmatched}
        setReadUnmatched={setReadUnmatched}
        ttsFemaleVoiceURI={ttsFemaleVoiceURI}
        setTtsFemaleVoiceURI={setTtsFemaleVoiceURI}
        ttsMaleVoiceURI={ttsMaleVoiceURI}
        setTtsMaleVoiceURI={setTtsMaleVoiceURI}
        voices={voices}
        geminiKeyCount={
          (config.geminiApiKey || "")
            .split(/[\r\n,;\s]+/)
            .map((k) => k.trim())
            .filter((k) => k.length >= 12).length
        }
        onOpenAiSettings={openSettingsModal}
        onUnlockAudio={handleUnlockAudio}
      />

      {/* Setup TikFinity & OBS Modal */}
      <SetupModal
        open={setupOpen}
        onClose={() => setSetupOpen(false)}
        wsUrl={tikFinity.url}
        onWsUrlChange={tikFinity.setUrl}
        wsStatus={tikFinity.status}
        wsError={tikFinity.lastError}
        wsForwardedCount={tikFinity.forwardedCount}
        onWsConnect={tikFinity.connect}
        onWsDisconnect={tikFinity.disconnect}
      />
    </div>
  );
}
