"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  Camera,
  Crown,
  ExternalLink,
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
  UserPlus,
  Volume2,
  Radio,
  Gamepad2,
  Gift,
  Users,
  ChartNoAxesColumn,
  Sun,
  Sunset,
  Moon,
  CloudRain,
  Search,
  GraduationCap,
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
  SchoolConfig,
  SpmbEvent,
  StageSyncPayload,
} from "@/lib/types";
import { CoverageReport } from "@/components/CoverageReport";
import { spokenNames } from "@/lib/spoken-names";
import { useLineup } from "@/lib/use-lineup";
import { useSpmbStream } from "@/lib/use-spmb-stream";

type DemoMode = "off" | "santai" | "ramai" | "viral";
type LeftControlTab = "tests" | "comment";

const DEMO_INTERVAL_MS: Record<Exclude<DemoMode, "off">, number> = {
  santai: 2400,
  ramai: 1050,
  viral: 1200,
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
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [reportOpen, setReportOpen] = useState(false);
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
  const [adminAnnouncement, setAdminAnnouncement] = useState<string | null>(
    null,
  );
  const [adminBannerVariant, setAdminBannerVariant] = useState<
    "admin" | "promo"
  >("admin");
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
  const [quotaBannerMajorName, setQuotaBannerMajorName] = useState<
    string | null
  >(null);
  const vipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const quotaTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastFollowSfxAtRef = useRef(0);

  // Settings modal draft form + AI test state
  const [draftConfig, setDraftConfig] = useState<SchoolConfig | null>(null);
  const [keywordInputs, setKeywordInputs] = useState<Record<string, string>>(
    {},
  );
  const [blockedWordsInput, setBlockedWordsInput] = useState("");
  const [savingConfig, setSavingConfig] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [aiTestQuestion, setAiTestQuestion] = useState(
    "Jurusan apa saja yang ada di SMK Abdi Negara Tuban?",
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
        const idList = list.filter((v) =>
          v.lang.toLowerCase().startsWith("id"),
        );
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
    if (!event.majorId) sceneRef.current?.triggerEvent(event);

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
        5000,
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
    setDemoMode("off");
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
          sync.message,
        );
      }
    },
  });

  const { coverage, playing, offline } = useLineup(
    sceneRef,
    "studio",
    stagePaused,
    ttsEnabled,
  );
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
      payload: Record<string, unknown>,
    ): Promise<{ blocked?: boolean; blockReason?: string } | null> => {
      audioEngine.unlock();
      try {
        const res = await fetch("/api/tiktok/event", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) return null;
        return (await res.json()) as {
          blocked?: boolean;
          blockReason?: string;
        };
      } catch {
        return null;
      }
    },
    [],
  );

  // Auto-Demo Loop (Santai / Ramai / Viral)
  const majorsRef = useRef(config.majors);
  useEffect(() => {
    majorsRef.current = config.majors;
  }, [config.majors]);

  const serial = useRef(0);
  const demoBusy = useRef(false);
  const startViral = async () => {
    setDemoMode("viral");
    try {
      const response = await fetch("/api/stage", { method: "PUT" });
      if (!response.ok) throw Error();
      const { added } = await response.json();
      setError(
        added === 165
          ? ""
          : added === 0
            ? "Uji Viral masih berjalan."
            : "Sebagian data uji diblokir oleh filter.",
      );
    } catch {
      setError("Demo Viral gagal dimulai. Periksa koneksi.");
      setDemoMode("off");
    }
  };
  useEffect(() => {
    if (demoMode !== "viral" || !coverage.total || coverage.pending) return;
    const timer = setTimeout(() => setDemoMode("off"), 1500);
    return () => clearTimeout(timer);
  }, [demoMode, coverage.pending, coverage.total]);
  const demoHeld =
    stagePaused || !connected || offline || coverage.pending >= 180;
  useEffect(() => {
    if (demoMode === "off" || demoMode === "viral" || demoHeld) return;
    let stopped = false;
    const send = async () => {
      if (demoBusy.current) return;
      demoBusy.current = true;
      try {
        const payload = generateDemoPayload(majorsRef.current);
        const n = ++serial.current;
        const result = await postSimulatedEvent(
          demoMode === "santai"
            ? payload
            : {
                ...payload,
                uniqueId: "demo_" + Date.now() + "_" + n,
                nickname: payload.nickname + " " + n,
              },
        );
        if (!result && !stopped) {
          setDemoMode("off");
          setError("Demo berhenti. Periksa koneksi lalu coba lagi.");
        }
      } finally {
        demoBusy.current = false;
      }
    };
    const timer = setInterval(send, DEMO_INTERVAL_MS[demoMode]);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [demoMode, demoHeld, postSimulatedEvent]);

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
      event.officerGender,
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
          gurubk:
            "eh bajumu masih berantakan tuh! Awas dikejar Guru BK bawa sapu lidi!",
          lightning:
            "tapi awan mendung di atas kepalamu tuh! Awas kesamber petir gosong!",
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
    const replyPromise: Promise<PendingReplyPayload> = fetchAiOfficerReply(
      event,
    ).then((ai) => ({
      reply: ai.reply,
      source: ai.source,
      replyChunks:
        shouldSpeak && ai.reply
          ? ttsEngine.prefetchReplyAudio(ai.reply, gender)
          : null,
    }));

    return { viewerLine, gender, viewerChunks, replyPromise };
  }, []);

  const handleApplicantAppear = useCallback(
    (event: SpmbEvent) => {
      const prepared = prepareApplicantDialog(event);
      aiPromisesRef.current.set(event.id, prepared);
    },
    [prepareApplicantDialog],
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
          showReplyNow,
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
    [prepareApplicantDialog, sendStageSync],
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
    (names: string[]) => {
      if (sfxRef.current) {
        audioEngine.playStampChime();
      }
      if (
        !ttsRef.current ||
        adminSpeakingRef.current ||
        stageStatusRef.current !== "idle"
      ) {
        return;
      }
      if (!names.length) return;
      const line = `Terima kasih ${spokenNames(names)} sudah follow!`;
      ttsEngine.enqueueText(line, 2, false, "female");
    },
    [],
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
    [sendStageSync],
  );

  const sendControl = async (body: Record<string, unknown>) => {
    setError("");
    try {
      const response = await fetch("/api/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) throw new Error();
    } catch {
      setError("Perubahan gagal. Periksa koneksi server lalu coba lagi.");
    }
  };

  const handleQuickTest = async (
    type: "comment" | "like" | "follow" | "gift",
    majorId?: string,
    forceDecision?: "accepted" | "rejected",
    forceRejectionStyle?: RejectionStyle,
    forceGiftTier?: GiftTier,
  ) => {
    const payload = generateDemoPayload(
      config.majors,
      type,
      majorId,
      forceGiftTier,
    );
    const result = await postSimulatedEvent({
      ...payload,
      ...(forceDecision ? { forceDecision } : {}),
      ...(forceRejectionStyle ? { forceRejectionStyle } : {}),
    });
    setError(
      !result
        ? "Simulasi gagal dikirim."
        : result.blocked
          ? result.blockReason || "Simulasi diblokir."
          : "",
    );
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
    async (overrideMessage?: string, variant: "admin" | "promo" = "admin") => {
      const msg = (overrideMessage ?? adminText).trim();
      if (!msg || adminSpeakingRef.current) return;
      adminSpeakingRef.current = true;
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

      try {
        await ttsEngine.speakAdminAnnouncementAndWait(msg, adminVoice);
      } catch {
        setError("Pengumuman gagal dibacakan. Periksa audio dan TTS.");
      }

      await new Promise((r) => setTimeout(r, variant === "promo" ? 1400 : 650));

      setAdminAnnouncement(null);
      setAdminSpeaking(false);

      const stayPaused =
        stagePaused || (variant === "admin" && keepPausedRef.current);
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
    [adminText, adminVoice, sendStageSync, stagePaused],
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

  const handleQuickPatchConfig = (patch: Partial<SchoolConfig>) =>
    sendControl({ action: "update_config", config: patch });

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
    if (!config.autoPromoEnabled || stagePaused || !connected || playing)
      return;
    const intervalMs =
      Math.max(1, config.autoPromoIntervalMinutes || 4) * 60 * 1000;
    let waitIdleTimer: ReturnType<typeof setInterval> | null = null;

    const triggerWhenIdle = () => {
      const tryFire = () => {
        if (adminSpeakingRef.current || !connected || stagePaused) return false;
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
    stagePaused,
    connected,
    playing,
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
        displayName.length % 2 === 0,
      ),
      comment: customComment.trim(),
    });
    setCustomFeedback(
      !result
        ? "Gagal mengirim komentar."
        : result.blocked
          ? result.blockReason || "Komentar diblokir."
          : "Komentar terkirim. Lihat aktivitas sesi.",
    );
    setSending(false);
  };

  const handleResetSession = () => {
    if (
      !window.confirm(
        "Hapus statistik, aktivitas, dan antrean untuk semua layar? Demo juga akan berhenti.",
      )
    )
      return;
    setDemoMode("off");
    void sendControl({ action: "reset_session" });
  };

  const handleUpdateOfficerDraft = (
    idx: number,
    patch: Partial<OfficerProfile>,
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

  const handleUpdateMajorDraft = (idx: number, patch: Partial<MajorConfig>) => {
    setDraftConfig((prev) => {
      if (!prev) return prev;
      const majors = prev.majors.map((m, i) =>
        i === idx ? { ...m, ...patch } : m,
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
      if (!res.ok) throw new Error();
      setSaveNotice("Tersimpan & langsung tersinkron ke /overlay!");
      setTimeout(() => setSaveNotice(null), 3000);
    } catch {
      setSaveNotice("Gagal memperbarui pengaturan. Coba lagi.");
    } finally {
      setSavingConfig(false);
    }
  };

  const handleResetDefaults = async () => {
    if (
      !window.confirm(
        "Kembalikan seluruh konfigurasi sekolah dan AI ke setelan awal?",
      )
    )
      return;
    setSavingConfig(true);
    try {
      const res = await fetch("/api/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset_defaults" }),
      });
      if (!res.ok) throw new Error();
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
      setSaveNotice(
        "Konfigurasi dikembalikan ke default SMK Abdi Negara Tuban.",
      );
      setTimeout(() => setSaveNotice(null), 3000);
    } catch {
      setSaveNotice("Gagal memperbarui pengaturan. Coba lagi.");
    } finally {
      setSavingConfig(false);
    }
  };

  const activeOfficers =
    config.officers && config.officers.length >= 3
      ? config.officers
      : OFFICER_PROFILES;

  const logs = stats.recentLogs.filter((e) =>
    [
      e.nickname,
      e.uniqueId,
      e.comment,
      e.majorCode,
      e.giftName,
      e.type,
      e.rejectionStyle,
      e.decision === "accepted"
        ? "diterima"
        : e.decision === "rejected"
          ? "ditolak"
          : "",
    ]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const safe = config.tiktokSafeMode !== false;
  const wsLive = tikFinity.status === "connected";
  const modes: OfficerMode[] = ["baik", "normal", "galak"];
  return (
    <div className="studio">
      <header className="desk bar">
        <div className="brand">
          <span>
            <GraduationCap />
          </span>
          <div>
            <h1>
              SPMB <b>Studio</b>
            </h1>
            <small>{config.schoolName}</small>
          </div>
        </div>
        <div className="links">
          <span className="connection" data-on={connected}>
            {connected ? "Server aktif" : "Menghubungkan…"}
          </span>
          <button
            className="connection"
            data-on={wsLive}
            onClick={() => setSetupOpen(true)}
          >
            TikFinity{" "}
            {wsLive
              ? "· " + tikFinity.forwardedCount
              : tikFinity.status === "connecting"
                ? "…"
                : "offline"}
          </button>
        </div>
        <nav>
          <button
            aria-pressed={safe}
            onClick={() => handleQuickPatchConfig({ tiktokSafeMode: !safe })}
          >
            <ShieldCheck />
            Mode aman
          </button>
          <button onClick={() => setSetupOpen(true)}>
            <Radio />
            Setup OBS
          </button>
          <button
            onClick={() => {
              handleUnlockAudio();
              setAudioOpen(true);
            }}
          >
            <Volume2 />
            Audio
          </button>
          <button
            onClick={openSettingsModal}
            aria-label="Pengaturan"
            title="Pengaturan"
          >
            <Settings2 />
          </button>
          <a
            href="/overlay"
            target="_blank"
            rel="noreferrer"
            className="primary"
          >
            Buka overlay <ExternalLink />
          </a>
        </nav>
      </header>
      {error && (
        <button className="error" role="alert" onClick={() => setError("")}>
          {error} ×
        </button>
      )}
      <div className="desk workspace">
        <aside className="controls">
          <section>
            <h2>
              <Megaphone />
              Pengumuman
              <select
                aria-label="Suara admin"
                value={adminVoice}
                onChange={(e) => setAdminVoice(e.target.value as OfficerGender)}
              >
                <option value="female">Suara wanita</option>
                <option value="male">Suara pria</option>
              </select>
            </h2>
            <form
              className="row"
              onSubmit={(e) => {
                e.preventDefault();
                void handleAdminSpeak();
              }}
            >
              <input
                aria-label="Pesan admin"
                placeholder="Tulis pesan untuk dibacakan…"
                value={adminText}
                disabled={adminSpeaking}
                onChange={(e) => setAdminText(e.target.value)}
              />
              <button
                className="primary"
                aria-label="Bacakan"
                disabled={!adminText.trim() || adminSpeaking}
              >
                <Send />
              </button>
            </form>
            <div className="equal">
              <button
                disabled={adminSpeaking}
                onClick={() =>
                  handleAdminSpeak(
                    "Sebentar ya, admin mau kasih info penting nih!",
                  )
                }
              >
                Minta jeda
              </button>
              <button
                disabled={adminSpeaking}
                onClick={() =>
                  handleAdminSpeak(buildResolvedPromoText(config), "promo")
                }
              >
                {safe ? "Info sekolah" : "Promo web"}
              </button>
              <button
                disabled={adminSpeaking}
                onClick={() =>
                  handleAdminSpeak(
                    safe
                      ? "Halo semuanya, selamat datang di live sekolah kita!"
                      : "Yuk tap layar untuk dukung jurusan favorit kalian!",
                  )
                }
              >
                {safe ? "Sapa live" : "Tap layar"}
              </button>
            </div>
            <div className="row wrap">
              <label>
                <input
                  type="checkbox"
                  checked={keepPausedAfterAdmin}
                  onChange={(e) => setKeepPausedAfterAdmin(e.target.checked)}
                />
                Tetap jeda setelah bicara
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={config.autoPromoEnabled}
                  onChange={(e) =>
                    handleQuickPatchConfig({
                      autoPromoEnabled: e.target.checked,
                    })
                  }
                />
                Promo tiap {config.autoPromoIntervalMinutes} mnt
              </label>
              {!safe && (
                <label>
                  <input
                    type="checkbox"
                    checked={config.showQrCode}
                    onChange={(e) =>
                      handleQuickPatchConfig({ showQrCode: e.target.checked })
                    }
                  />
                  QR
                </label>
              )}
            </div>
          </section>
          <section>
            <h2>
              <Gamepad2 />
              Simulasi
              <div className="switch">
                <button
                  aria-pressed={leftTab === "tests"}
                  onClick={() => setLeftTab("tests")}
                >
                  Event
                </button>
                <button
                  aria-pressed={leftTab === "comment"}
                  onClick={() => setLeftTab("comment")}
                >
                  Komentar
                </button>
              </div>
            </h2>
            <div className="row">
              <small>Demo {demoHeld && demoMode !== "off" && "ditahan"}</small>
              <div className="switch grow">
                {(["off", "santai", "ramai", "viral"] as const).map((m) => (
                  <button
                    key={m}
                    aria-pressed={demoMode === m}
                    onClick={() => {
                      handleUnlockAudio();
                      if (m === "viral") void startViral();
                      else setDemoMode(m);
                    }}
                  >
                    {m === "off" ? "Mati" : m === "viral" ? "Viral 165" : m}
                  </button>
                ))}
              </div>
            </div>
            {demoMode === "viral" && (
              <small>
                165 akun simulasi · 1 dari 5 ditolak untuk menguji aksi. Jeda
                untuk menahan antrean.
              </small>
            )}
            {leftTab === "tests" ? (
              <>
                <div className="equal wrap">
                  {config.majors.map((m) => (
                    <button
                      key={m.id}
                      title={m.name}
                      onClick={() => handleQuickTest("comment", m.id)}
                    >
                      <i style={{ background: m.color }} />
                      {m.code}
                    </button>
                  ))}
                </div>
                <div className="actions">
                  <button onClick={() => handleQuickTest("comment")}>
                    <MessageSquare />
                    Acak
                  </button>
                  <button onClick={() => handleQuickTest("like")}>
                    <Heart />
                    Like
                  </button>
                  <button onClick={() => handleQuickTest("follow")}>
                    <UserPlus />
                    Follow
                  </button>
                  {(["small", "medium", "whale"] as const).map((tier, i) => (
                    <button
                      key={tier}
                      onClick={() =>
                        handleQuickTest(
                          "gift",
                          undefined,
                          undefined,
                          undefined,
                          tier,
                        )
                      }
                    >
                      <Gift />
                      {["Kecil", "Sedang", "Heli"][i]}
                    </button>
                  ))}
                </div>
                <div className="row">
                  <button
                    onClick={() =>
                      handleQuickTest(
                        "comment",
                        config.majors[0]?.id,
                        "accepted",
                      )
                    }
                  >
                    Tes diterima
                  </button>
                  <select
                    className="grow"
                    aria-label="Tes adegan ditolak"
                    value=""
                    onChange={(e) =>
                      handleQuickTest(
                        "comment",
                        config.majors[0]?.id,
                        "rejected",
                        e.target.value as RejectionStyle,
                      )
                    }
                  >
                    <option disabled value="">
                      Tes adegan ditolak
                    </option>
                    {Object.entries({
                      kick: "Tendang",
                      cage: "Penjara",
                      ufo: "UFO",
                      ojol: "Ojol",
                      ambulance: "Ambulans",
                      cannon: "Meriam",
                      gurubk: "Guru BK",
                      lightning: "Petir",
                      kinton: "Kinton",
                    }).map(([id, name]) => (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            ) : (
              <form className="stack" onSubmit={handleCustomCommentSubmit}>
                <input
                  aria-label="Nama pengirim"
                  value={customUser}
                  onChange={(e) => setCustomUser(e.target.value)}
                />
                <input
                  aria-label="Komentar"
                  value={customComment}
                  onChange={(e) => setCustomComment(e.target.value)}
                />
                <div className="equal wrap">
                  {config.majors.map((m) => (
                    <button
                      type="button"
                      key={m.id}
                      onClick={() =>
                        setCustomComment("Daftar " + m.code + " kak!")
                      }
                    >
                      {m.code}
                    </button>
                  ))}
                </div>
                <button
                  className="primary"
                  disabled={sending || !customComment.trim()}
                >
                  Kirim komentar
                </button>
                <small role="status">{customFeedback}</small>
              </form>
            )}
          </section>
          <section>
            <h2>
              <Users />
              Peluang diterima
              <div className="switch">
                {modes.map((m) => (
                  <button
                    key={m}
                    aria-pressed={stats.officerMode === m}
                    onClick={() =>
                      sendControl({
                        action: "set_officer_mode",
                        officerMode: m,
                      })
                    }
                  >
                    {m}
                  </button>
                ))}
              </div>
            </h2>
            <div className="rates">
              {activeOfficers.map((o) => (
                <div key={o.index}>
                  <small>{o.name}</small>
                  <strong>
                    {Math.round(
                      computeOfficerAcceptRate(
                        o,
                        stats.officerMode,
                        stats.spiritMeter,
                      ) * 100,
                    )}
                    %
                  </strong>
                </div>
              ))}
            </div>
          </section>
          <section>
            <div className="equal">
              <button
                aria-pressed={bgmEnabled}
                onClick={() => setBgmEnabled(!bgmEnabled)}
              >
                <Music />
                Musik
              </button>
              <button
                aria-pressed={sfxEnabled}
                onClick={() => setSfxEnabled(!sfxEnabled)}
              >
                Efek
              </button>
              <button
                aria-pressed={ttsEnabled}
                onClick={() => setTtsEnabled(!ttsEnabled)}
              >
                TTS
              </button>
              <button
                onClick={() => {
                  handleUnlockAudio();
                  setAudioOpen(true);
                }}
              >
                <SlidersHorizontal />
                {audioUnlocked ? "Atur" : "Aktifkan"}
              </button>
            </div>
          </section>
        </aside>
        <main>
          <div className="previewTop row">
            <span className="connection" data-on={!stagePaused && connected}>
              {stagePaused ? "Dijeda" : "Pratinjau"}
            </span>
            <small>{coverage.pending} belum tampil</small>
            <button disabled={adminSpeaking} onClick={handleTogglePause}>
              {stagePaused ? (
                <>
                  <Play />
                  Lanjut
                </>
              ) : (
                <>
                  <Pause />
                  Jeda
                </>
              )}
            </button>
            <button
              title="Muat ulang overlay"
              aria-label="Muat ulang overlay"
              onClick={() => {
                sendStageSync({
                  phase: "reload_overlay",
                  eventId: "reload_" + Date.now(),
                });
                setOverlaySyncedFlash(true);
                setTimeout(() => setOverlaySyncedFlash(false), 1800);
              }}
            >
              {overlaySyncedFlash ? "Terkirim" : <RefreshCw />}
            </button>
          </div>
          <div className="viewport">
            <div className="screen">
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
                    embedded
                  />
                </div>
              </div>
            </div>
          </div>
          <div className="row camera">
            <Camera />
            <div className="switch grow">
              {(["auto", "wide", "officer", "crowd"] as const).map((m, i) => (
                <button
                  key={m}
                  aria-pressed={cameraPreset === m}
                  onClick={() => handleSetCameraPreset(m)}
                >
                  {["Auto", "Luas", "Petugas", "Massa"][i]}
                </button>
              ))}
            </div>
          </div>
          <div className="equal weather">
            {(["day", "sunset", "night", "rain"] as const).map((m, i) => {
              const Icon = [Sun, Sunset, Moon, CloudRain][i];
              return (
                <button
                  key={m}
                  aria-pressed={config.sceneTheme === m}
                  onClick={() => handleQuickPatchConfig({ sceneTheme: m })}
                >
                  <Icon />
                  {["Siang", "Senja", "Malam", "Hujan"][i]}
                </button>
              );
            })}
          </div>
        </main>
        <aside className="monitor">
          <section>
            <h2>
              <ChartNoAxesColumn />
              Statistik sesi
              <button onClick={handleResetSession}>
                <RotateCcw />
                Reset
              </button>
            </h2>
            <div className="coverage" role="status">
              <div className="row">
                <b>
                  {offline
                    ? "Menyambung antrean…"
                    : playing?.mode || "Cakupan layar"}
                </b>
                <button onClick={() => setReportOpen(true)}>Riwayat</button>
              </div>
              <strong>
                {coverage.shown} / {coverage.total} tampil
              </strong>
              <small>{coverage.pending} belum terkonfirmasi</small>
              <progress
                aria-label="Giliran terkonfirmasi"
                value={coverage.shown}
                max={coverage.total || 1}
              />
            </div>
            <div className="score">
              <div>
                <small>Poin masuk</small>
                <strong>{stats.totalRegistered.toLocaleString("id-ID")}</strong>
              </div>
              <div>
                <small>Ditolak</small>
                <strong>{stats.totalRejected}</strong>
              </div>
              <div>
                <small>Semangat</small>
                <strong>{stats.spiritMeter}%</strong>
              </div>
            </div>
            <div className="metrics">
              {[MessageSquare, Heart, UserPlus, Gift].map((Icon, i) => (
                <span key={i} title={["Komentar", "Like", "Follow", "Gift"][i]}>
                  <Icon />
                  {[
                    stats.totalComments,
                    stats.totalLikes,
                    stats.totalFollows,
                    stats.totalGifts,
                  ][i].toLocaleString("id-ID")}
                </span>
              ))}
            </div>
          </section>
          <section>
            <h2>
              <GraduationCap />
              Target jurusan
              <button onClick={openSettingsModal}>
                <Settings2 />
                Atur
              </button>
            </h2>
            {config.majors.map((m) => {
              const count = stats.majorCounts[m.id] ?? 0;
              const pct = Math.round((count * 100) / Math.max(1, m.quota));
              return (
                <div className="major" key={m.id} title={m.name}>
                  <b>
                    {m.code}
                    {stats.leaderMajorId === m.id && count > 0 && <Crown />}
                  </b>
                  <div>
                    <div
                      style={{
                        width: Math.min(100, pct) + "%",
                        background: m.color,
                      }}
                    />
                  </div>
                  <span>
                    {count} <small>/ {m.quota}</small>
                  </span>
                </div>
              );
            })}
          </section>
          <section className="feed">
            <h2>
              <Activity />
              Aktivitas <small>{logs.length}</small>
              <button
                aria-pressed={config.onlyMajorComments}
                title="Filter komentar masuk di server"
                onClick={() =>
                  handleQuickPatchConfig({
                    onlyMajorComments: !config.onlyMajorComments,
                  })
                }
              >
                Hanya jurusan
              </button>
            </h2>
            <div className="search">
              <Search />
              <input
                type="search"
                aria-label="Cari aktivitas"
                placeholder="Cari nama, komentar, atau jurusan"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <div className="events">
              {logs.length === 0 && (
                <p>
                  {query
                    ? "Tidak ada hasil. Coba kata lain."
                    : "Belum ada aktivitas. Pilih jurusan di Simulasi untuk mencoba."}
                </p>
              )}
              {logs.map((e) => (
                <article key={e.id}>
                  <div className="initial" data-result={e.decision}>
                    {e.nickname.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="grow">
                    <b>{e.nickname}</b>
                    <small>
                      {e.comment ||
                        (e.type === "gift"
                          ? e.giftName + " ×" + (e.repeatCount ?? 1)
                          : e.type === "like"
                            ? "+" + e.likeCount + " like"
                            : "Follow")}
                      {e.matchedKeyword && " · " + e.matchedKeyword}
                    </small>
                  </div>
                  <div className="outcome" data-result={e.decision}>
                    {e.decision === "accepted"
                      ? "+" + e.pointsAwarded + " " + e.majorCode
                      : e.decision === "rejected"
                        ? "Ditolak"
                        : e.type}
                    <small>
                      {e.rejectionStyle}{" "}
                      {new Date(e.timestamp).toLocaleTimeString("id-ID")}
                    </small>
                  </div>
                </article>
              ))}
            </div>
            <small className="row wrap">
              <ShieldCheck />
              {stats.blockedSpamCount} diblokir{" "}
              {stats.lastBlockedReason && "· " + stats.lastBlockedReason}
            </small>
          </section>
        </aside>
      </div>
      {reportOpen && <CoverageReport onClose={() => setReportOpen(false)} />}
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
