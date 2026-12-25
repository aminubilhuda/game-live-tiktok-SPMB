"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  Bot,
  Crown,
  ExternalLink,
  Eye,
  EyeOff,
  Flame,
  Gift,
  Globe,
  Heart,
  Megaphone,
  MessageSquare,
  Music,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  Settings2,
  Sliders,
  Sparkles,
  Square,
  Tv,
  UserCheck,
  UserPlus,
  Volume2,
  VolumeX,
} from "lucide-react";
import { OverlayHud } from "@/components/OverlayHud";
import { SetupModal } from "@/components/SetupModal";
import {
  SpmbScene3D,
  type SpmbSceneHandle,
  type StageStatusSnapshot,
} from "@/components/SpmbScene3D";
import { fetchAiOfficerReply, type AiReplyResult } from "@/lib/ai-client";
import { audioEngine } from "@/lib/audio-engine";
import { buildDemoAvatarDataUri } from "@/lib/avatar";
import {
  computeOfficerAcceptRate,
  DEFAULT_AI_SYSTEM_PROMPT,
  OFFICER_PROFILES,
} from "@/lib/defaults";
import { generateDemoPayload } from "@/lib/demo-data";
import { buildOverlayUrl } from "@/lib/host";
import { useTikFinityWebSocket } from "@/lib/tikfinity-ws";
import {
  resolveOfficerGender,
  ttsEngine,
  type PrefetchedConversation,
  type TtsEngineMode,
  type TtsGender,
  type TtsVoiceInfo,
} from "@/lib/tts-engine";
import type {
  MajorConfig,
  OfficerGender,
  OfficerMode,
  OfficerProfile,
  RejectionStyle,
  SchoolConfig,
  SpmbEvent,
  StageSyncPayload,
} from "@/lib/types";
import { useSpmbStream } from "@/lib/use-spmb-stream";

type DemoMode = "off" | "santai" | "ramai" | "viral";
type RightTab = "stats" | "customize";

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
  const [rightTab, setRightTab] = useState<RightTab>("stats");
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

  // Customization draft form + AI test state
  const [draftConfig, setDraftConfig] = useState<SchoolConfig | null>(null);
  const [keywordInputs, setKeywordInputs] = useState<Record<string, string>>({});
  const [savingConfig, setSavingConfig] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [showApiKey, setShowApiKey] = useState(false);
  const [aiTestQuestion, setAiTestQuestion] = useState(
    "Jurusan apa saja yang ada di SMK Abdi Negara Tuban?"
  );
  const [testingAi, setTestingAi] = useState(false);
  const [aiTestResult, setAiTestResult] = useState<string | null>(null);

  const aiPromisesRef = useRef<
    Map<
      string,
      Promise<{
        ai: AiReplyResult;
        viewerLine: string | null;
        gender: TtsGender;
        prefetched: PrefetchedConversation | null;
      }>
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

    if (event.type === "follow" || event.type === "gift") {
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
      else if (event.type === "follow") audioEngine.playFollowArpeggio();
      else if (event.type === "gift") audioEngine.playGiftFanfare();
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
  });

  const openCustomizeTab = () => {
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
    setRightTab("customize");
  };

  const tikFinity = useTikFinityWebSocket();

  const postSimulatedEvent = useCallback(
    async (payload: Record<string, unknown>) => {
      audioEngine.unlock();
      try {
        await fetch("/api/tiktok/event", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      } catch {
        // Ignore transient network error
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
    // Fire one immediately so operator sees instant action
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
        ? `Nih kata Kak ${cleanName}, ${event.comment.slice(0, 90)}`
        : null;
    const shouldSpeak =
      ttsRef.current &&
      (Boolean(event.majorId) || event.isVip || readUnmatchedRef.current);

    return fetchAiOfficerReply(event).then((ai) => {
      const prefetched =
        shouldSpeak && ai.reply
          ? ttsEngine.prefetchConversationAudio(viewerLine, ai.reply, gender)
          : null;
      return { ai, viewerLine, gender, prefetched };
    });
  }, []);

  // Pre-fetch AI Officer reply AND Neural TTS MP3 audio during the 1.5s walk-in for 0ms delay at desk!
  const handleApplicantAppear = useCallback(
    (event: SpmbEvent) => {
      const promise = prepareApplicantDialog(event);
      aiPromisesRef.current.set(event.id, promise);
    },
    [prepareApplicantDialog]
  );

  // Right when ANY 3D character arrives at desk: play pre-fetched comment FIRST, pop AI bubble + reply SECOND, then sync verdict!
  const handleReviewStart = useCallback(
    async (event: SpmbEvent) => {
      const pending =
        aiPromisesRef.current.get(event.id) ?? prepareApplicantDialog(event);
      aiPromisesRef.current.delete(event.id);
      const { ai, viewerLine, gender, prefetched } = await pending;

      const shouldSpeak =
        ttsRef.current &&
        (Boolean(event.majorId) || event.isVip || readUnmatchedRef.current);

      if (ai.reply) {
        const showReplyNow = () => {
          sceneRef.current?.setActiveAiReply(event.id, ai.reply!, ai.source);
          sendStageSync({
            phase: "show_reply",
            eventId: event.id,
            reply: ai.reply!,
            source: ai.source,
          });
        };

        if (shouldSpeak) {
          sendStageSync({ phase: "start_viewer", eventId: event.id });
          await ttsEngine.speakConversationAndWait(viewerLine, ai.reply, gender, {
            prefetched,
            onReplyStart: showReplyNow,
          });
        } else {
          showReplyNow();
          await new Promise((r) => setTimeout(r, 2100));
        }
      } else if (shouldSpeak) {
        ttsEngine.speakApplicantIntro(event);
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

  const handleFirework = useCallback(() => {
    if (!sfxRef.current) return;
    audioEngine.playFireworkBurst();
  }, []);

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
    forceRejectionStyle?: RejectionStyle
  ) => {
    const payload = generateDemoPayload(config.majors, type, majorId);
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
          testApiKey: draftConfig?.geminiApiKey,
          testModel: draftConfig?.geminiModel,
          testSystemPrompt: draftConfig?.aiSystemPrompt,
        }),
      });
      const data = (await res.json()) as {
        source?: string;
        reply?: string;
        geminiError?: string;
      };
      const tag =
        data.source === "gemini"
          ? "✅ Gemini API Aktif"
          : data.geminiError
            ? `⚠️ Fallback Lokal (${data.geminiError})`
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

      // Broadcast immediate pause + announcement/promo banner to /overlay (~4ms)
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

      // Interrupt any active TTS and speak message completely!
      await ttsEngine.speakAdminAnnouncementAndWait(msg, adminVoice);

      // Brief visual hold so viewers finish reading & scanning QR cleanly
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

  // Smart Periodic Auto-Promo Reminder (waits politely until stage is idle so it NEVER cuts off an active student!)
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
    const displayName = customUser.trim() || "Siswa Baru";
    await postSimulatedEvent({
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
        }
      }
      setSaveNotice("Konfigurasi dikembalikan ke default SMK Abdi Negara Tuban.");
      setTimeout(() => setSaveNotice(null), 3000);
    } finally {
      setSavingConfig(false);
    }
  };

  const overlayUrl = buildOverlayUrl();

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      {/* Top Studio Header */}
      <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/90 bg-slate-950/90 px-4 py-2.5 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-rose-500 text-stone-950 shadow-lg">
            <Crown className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-sm font-extrabold tracking-tight text-white sm:text-base">
              {config.schoolName} — Studio Live SPMB 3D
            </h1>
            <p className="text-[11px] text-slate-400">
              {config.boardTitle} •{" "}
              <span className="font-mono text-sky-300">@{config.tiktokHandle}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* SSE Status */}
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
              connected
                ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-300"
                : "border-rose-500/30 bg-rose-500/15 text-rose-300"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                connected ? "animate-pulse bg-emerald-400" : "bg-rose-400"
              }`}
            />
            {connected ? "SSE Aktif" : "SSE Putus"}
          </span>

          {/* TikFinity WS Indicator */}
          <button
            type="button"
            onClick={() => setSetupOpen(true)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
              tikFinity.status === "connected"
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                : "border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                tikFinity.status === "connected"
                  ? "bg-emerald-400"
                  : tikFinity.status === "connecting"
                    ? "animate-pulse bg-amber-400"
                    : "bg-slate-500"
              }`}
            />
            <span>
              TikFinity WS:{" "}
              {tikFinity.status === "connected"
                ? `Live (${tikFinity.forwardedCount})`
                : "Off"}
            </span>
          </button>

          {/* Open Clean Overlay */}
          <a
            href={overlayUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-bold text-sky-300 transition hover:bg-sky-500/25"
          >
            <span>Buka /overlay</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>

          {/* Setup Modal Button */}
          <button
            type="button"
            onClick={() => setSetupOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-1.5 text-xs font-extrabold text-stone-950 shadow-md transition hover:bg-amber-300"
          >
            <Tv className="h-3.5 w-3.5" />
            <span>Setup TikFinity &amp; OBS</span>
          </button>
        </div>
      </header>

      {/* Main 3-Column Studio Workspace */}
      <div className="mx-auto grid w-full max-w-[1680px] flex-1 grid-cols-1 gap-4 p-4 lg:grid-cols-[330px_minmax(0,1fr)_370px]">
        {/* === LEFT COLUMN: Admin Talk, Simulator, Quick Tests, Custom Comment, Audio & TTS === */}
        <aside className="flex flex-col gap-3.5">
          {/* Admin Priority Live Announcement (Interrupt & Pause!) */}
          <section className="rounded-2xl border-2 border-rose-500/45 bg-gradient-to-b from-rose-950/60 to-slate-900/90 p-3.5 shadow-lg">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-rose-200">
                <Megaphone className="h-3.5 w-3.5 text-amber-300" />
                Admin Bicara Live (Interupsi)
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
                    <Play className="h-3 w-3" />
                    <span>Lanjut</span>
                  </>
                ) : (
                  <>
                    <Pause className="h-3 w-3" />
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
              className="space-y-2"
            >
              <textarea
                rows={2}
                value={adminText}
                onChange={(e) => setAdminText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void handleAdminSpeak();
                  }
                }}
                placeholder="Ketik pesan admin (misal: Stop dulu yaa, jangan lupa cek website sekolah!)"
                className="w-full resize-none rounded-xl border border-rose-400/35 bg-slate-950/90 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAdminVoice("female")}
                  className={`rounded-lg border px-2 py-1.5 text-[10px] font-bold transition ${
                    adminVoice === "female"
                      ? "border-pink-400 bg-pink-500/25 text-pink-100"
                      : "border-slate-700 bg-slate-950 text-slate-400"
                  }`}
                >
                  👩 Cewek
                </button>
                <button
                  type="button"
                  onClick={() => setAdminVoice("male")}
                  className={`rounded-lg border px-2 py-1.5 text-[10px] font-bold transition ${
                    adminVoice === "male"
                      ? "border-sky-400 bg-sky-500/25 text-sky-100"
                      : "border-slate-700 bg-slate-950 text-slate-400"
                  }`}
                >
                  👨 Cowok
                </button>
                <button
                  type="submit"
                  disabled={!adminText.trim() || adminSpeaking}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-rose-500 to-amber-400 px-3 py-1.5 text-xs font-black text-slate-950 shadow transition hover:brightness-105 disabled:opacity-50"
                >
                  <Megaphone className="h-3.5 w-3.5" />
                  <span>{adminSpeaking ? "Sedang Bicara..." : "Bicara Sekarang"}</span>
                </button>
              </div>

              {/* Quick 1-click live host shoutouts & Official Registration Promo */}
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
                  🎓 Promo Web
                </button>
                <button
                  type="button"
                  disabled={adminSpeaking}
                  onClick={() =>
                    void handleAdminSpeak(
                      "Ayo gaes bantu tap-tap layarnya biar mood petugas makin bagus dan cepet diterima!",
                      "admin"
                    )
                  }
                  className="rounded-lg border border-slate-700/80 bg-slate-950/70 px-1.5 py-1 text-[10px] font-bold text-slate-200 transition hover:border-amber-400/50 hover:text-amber-200 disabled:opacity-50"
                >
                  ❤️ Tap Layar
                </button>
              </div>

              {/* 1-Click QR Code & Periodic Auto-Promo Toggles */}
              <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() =>
                    void handleQuickPatchConfig({
                      showQrCode: !(config.showQrCode ?? true),
                    })
                  }
                  className={`rounded-lg border px-2 py-1 text-[10px] font-extrabold transition ${
                    config.showQrCode !== false
                      ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                      : "border-slate-700 bg-slate-950 text-slate-400"
                  }`}
                >
                  📱 QR Layar: {config.showQrCode !== false ? "ON" : "OFF"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void handleQuickPatchConfig({
                      autoPromoEnabled: !(config.autoPromoEnabled ?? true),
                    })
                  }
                  className={`rounded-lg border px-2 py-1 text-[10px] font-extrabold transition ${
                    config.autoPromoEnabled !== false
                      ? "border-amber-400/50 bg-amber-400/15 text-amber-200"
                      : "border-slate-700 bg-slate-950 text-slate-400"
                  }`}
                >
                  ⏱️ Auto-Promo ({config.autoPromoIntervalMinutes || 4}m):{" "}
                  {config.autoPromoEnabled !== false ? "ON" : "OFF"}
                </button>
              </div>

              <label className="flex cursor-pointer items-center justify-between text-[10px] text-slate-300">
                <span>Tahan jeda antrean setelah admin selesai bicara</span>
                <input
                  type="checkbox"
                  checked={keepPausedAfterAdmin}
                  onChange={(e) => setKeepPausedAfterAdmin(e.target.checked)}
                  className="h-3.5 w-3.5 accent-amber-400"
                />
              </label>
            </form>
          </section>

          {/* Auto Demo Simulator */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900/75 p-3.5">
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-200">
                <Play className="h-3.5 w-3.5 text-amber-400" />
                Mode Demo Otomatis
              </h2>
              {demoMode !== "off" && (
                <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                  Berjalan: {demoMode}
                </span>
              )}
            </div>
            <div className="grid grid-cols-4 gap-1.5">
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
                      audioEngine.unlock();
                      setDemoMode(m.id);
                    }}
                    className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-[11px] font-extrabold transition ${
                      active
                        ? m.id === "off"
                          ? "border-slate-500 bg-slate-700 text-white"
                          : "border-amber-300 bg-amber-400 text-stone-950 shadow"
                        : "border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-600"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Quick Event Testers */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900/75 p-3.5">
            <h2 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-200">
              Tombol Tes Interaksi Live
            </h2>

            {/* Per-Major Comment Buttons */}
            <div className="mb-2.5 grid grid-cols-5 gap-1">
              {config.majors.slice(0, 5).map((major) => (
                <button
                  key={major.id}
                  type="button"
                  onClick={() => handleQuickTest("comment", major.id)}
                  className={`rounded-lg px-0.5 py-2 font-black text-white shadow transition hover:brightness-110 active:scale-95 ${
                    major.code.length > 4 ? "text-[9px]" : "text-[10px]"
                  }`}
                  style={{ backgroundColor: major.color }}
                  title={`Simulasi komentar daftar ${major.name}`}
                >
                  +{major.code}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleQuickTest("comment")}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-sky-500/35 bg-sky-500/15 px-3 py-2 text-xs font-bold text-sky-200 transition hover:bg-sky-500/25"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                <span>Komen Acak</span>
              </button>
              <button
                type="button"
                onClick={() => handleQuickTest("like")}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/15 px-3 py-2 text-xs font-bold text-rose-200 transition hover:bg-rose-500/25"
              >
                <Heart className="h-3.5 w-3.5" />
                <span>Burst Like</span>
              </button>
              <button
                type="button"
                onClick={() => handleQuickTest("follow")}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-400/15 px-3 py-2 text-xs font-extrabold text-amber-200 transition hover:bg-amber-400/25"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Follow VIP ★</span>
              </button>
              <button
                type="button"
                onClick={() => handleQuickTest("gift")}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 px-3 py-2 text-xs font-black text-stone-950 shadow transition hover:brightness-105"
              >
                <Gift className="h-3.5 w-3.5" />
                <span>Gift VIP 🏆 +2</span>
              </button>
              <button
                type="button"
                onClick={() => handleQuickTest("comment", "bd", "accepted")}
                className="flex items-center justify-center gap-1 rounded-xl border border-emerald-500/50 bg-emerald-600/20 px-2 py-2 text-[11px] font-extrabold text-emerald-200 transition hover:bg-emerald-600/35"
              >
                <span>👔 Diterima</span>
              </button>
              <button
                type="button"
                onClick={() => handleQuickTest("comment", "rpl", "rejected", "kick")}
                className="flex items-center justify-center gap-1 rounded-xl border border-rose-500/50 bg-rose-600/20 px-2 py-2 text-[11px] font-extrabold text-rose-200 transition hover:bg-rose-600/35"
              >
                <span>🥾 Tendang</span>
              </button>
              <button
                type="button"
                onClick={() => handleQuickTest("comment", "ph", "rejected", "cage")}
                className="flex items-center justify-center gap-1 rounded-xl border border-orange-500/50 bg-orange-600/20 px-2 py-2 text-[11px] font-extrabold text-orange-200 transition hover:bg-orange-600/35"
              >
                <span>⛓️ Penjara</span>
              </button>
              <button
                type="button"
                onClick={() => handleQuickTest("comment", "farmasi", "rejected", "ufo")}
                className="flex items-center justify-center gap-1 rounded-xl border border-teal-500/50 bg-teal-600/20 px-2 py-2 text-[11px] font-extrabold text-teal-200 transition hover:bg-teal-600/35"
              >
                <span>🛸 UFO Alien</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  audioEngine.unlock();
                  setAudioUnlocked(true);
                  sceneRef.current?.triggerFireworks();
                }}
                className="col-span-2 flex items-center justify-center gap-1.5 rounded-xl border border-purple-400/50 bg-purple-600/20 px-3 py-1.5 text-[11px] font-extrabold text-purple-200 transition hover:bg-purple-600/35"
              >
                <span>🎆 Nyalakan Kembang Api 3D!</span>
              </button>
            </div>
          </section>

          {/* Officer Personality & Mode Panel */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900/75 p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-200">
                Mode Petugas Panitia
              </h2>
              <span className="text-[10px] font-bold text-amber-300">
                Like Boost +{Math.round((stats.spiritMeter / 100) * 18)}%
              </span>
            </div>

            <div className="mb-2.5 grid grid-cols-3 gap-1.5">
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
                    className={`rounded-xl border px-2 py-1.5 text-[11px] font-extrabold transition ${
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
              {(config.officers && config.officers.length >= 3
                ? config.officers
                : OFFICER_PROFILES
              ).map((o) => {
                const pct = Math.round(
                  computeOfficerAcceptRate(o, stats.officerMode, stats.spiritMeter) *
                    100
                );
                return (
                  <div
                    key={o.index}
                    className="rounded-xl border border-slate-800 bg-slate-950/70 px-1.5 py-1.5"
                  >
                    <p className="truncate text-[10px] font-bold text-slate-200">
                      {o.emoji} {o.name}
                    </p>
                    <p
                      className={`font-mono text-xs font-black ${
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

          {/* Custom Comment Tester */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900/75 p-3.5">
            <h2 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-200">
              Uji Komentar Kustom
            </h2>
            <form onSubmit={handleCustomCommentSubmit} className="space-y-2">
              <input
                type="text"
                value={customUser}
                onChange={(e) => setCustomUser(e.target.value)}
                placeholder="Nama penonton..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
              />
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={customComment}
                  onChange={(e) => setCustomComment(e.target.value)}
                  placeholder="Contoh: Daftar farmasi kak! / Halo min"
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending}
                  className="inline-flex items-center justify-center rounded-xl bg-sky-500 px-3 text-slate-950 transition hover:bg-sky-400 disabled:opacity-50"
                  aria-label="Kirim komentar"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
              <p className="text-[11px] leading-snug text-slate-400">
                Semua komentar memunculkan karakter 3D! Komen bebas (seblak, dokter,
                gantiin Pak Galak, dll.) dijawab kocak lalu diantar keluar!
              </p>
            </form>
          </section>

          {/* Audio BGM, SFX & Indonesian TTS Controls */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900/75 p-3.5">
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-200">
                <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
                Audio BGM, SFX &amp; TTS
              </h2>
              <span className="text-[10px] font-semibold text-slate-400">
                Bebas Copyright
              </span>
            </div>

            <div className="mb-3 grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  audioEngine.unlock();
                  setAudioUnlocked(true);
                  setBgmEnabled((v) => !v);
                }}
                className={`flex items-center justify-center gap-1 rounded-xl border px-2 py-2 text-[11px] font-bold transition ${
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
                  audioEngine.unlock();
                  setAudioUnlocked(true);
                  setSfxEnabled((v) => !v);
                }}
                className={`flex items-center justify-center gap-1 rounded-xl border px-2 py-2 text-[11px] font-bold transition ${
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
                  audioEngine.unlock();
                  setAudioUnlocked(true);
                  setTtsEnabled((v) => !v);
                }}
                className={`flex items-center justify-center gap-1 rounded-xl border px-2 py-2 text-[11px] font-bold transition ${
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

            {bgmEnabled && !audioUnlocked && (
              <button
                type="button"
                onClick={() => {
                  audioEngine.unlock();
                  setAudioUnlocked(true);
                }}
                className="mb-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-400/15 px-3 py-1.5 text-[11px] font-extrabold text-amber-200 transition hover:bg-amber-400/25"
              >
                <Music className="h-3.5 w-3.5" />
                <span>Klik untuk mulai putar Musik Santai (BGM)</span>
              </button>
            )}

            <div className="space-y-2.5">
              <div>
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-slate-400">
                    Volume Musik Santai (Auto-Duck TTS)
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
                    audioEngine.unlock();
                    setAudioUnlocked(true);
                    setBgmVolume(Number(e.target.value));
                  }}
                  className="w-full accent-amber-400"
                />
              </div>
              {/* Fast / Neural Indonesian TTS Engine Selector */}
              <div className="space-y-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold text-emerald-300">
                    ✨ Mesin Suara Bahasa Indonesia
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <button
                    type="button"
                    onClick={() => setTtsEngineMode("fast")}
                    className={`rounded-lg border px-1.5 py-1.5 text-[10px] font-extrabold transition ${
                      ttsEngineMode === "fast"
                        ? "border-emerald-400 bg-emerald-500/25 text-white"
                        : "border-slate-700 bg-slate-950 text-slate-400 hover:text-white"
                    }`}
                  >
                    ⚡ Instan (0,3s)
                  </button>
                  <button
                    type="button"
                    onClick={() => setTtsEngineMode("neural")}
                    className={`rounded-lg border px-1.5 py-1.5 text-[10px] font-bold transition ${
                      ttsEngineMode === "neural"
                        ? "border-amber-400 bg-amber-500/25 text-white"
                        : "border-slate-700 bg-slate-950 text-slate-400 hover:text-white"
                    }`}
                  >
                    🎙️ Gadis/Ardi
                  </button>
                  <button
                    type="button"
                    onClick={() => setTtsEngineMode("browser")}
                    className={`rounded-lg border px-1.5 py-1.5 text-[10px] font-bold transition ${
                      ttsEngineMode === "browser"
                        ? "border-sky-400 bg-sky-500/25 text-white"
                        : "border-slate-700 bg-slate-950 text-slate-400 hover:text-white"
                    }`}
                  >
                    Offline
                  </button>
                </div>
                {ttsEngineMode === "fast" && (
                  <p className="text-[10px] leading-snug text-emerald-200/90">
                    <strong>Google ID Instan (~0,3 detik)</strong> — super fasih, 0 delay!
                    Bu Ramah cerah • Pak Galak suara lebih berat otomatis.
                  </p>
                )}
                {ttsEngineMode === "neural" && (
                  <p className="text-[10px] leading-snug text-amber-200/90">
                    👩 Bu Ramah: <strong>GadisNeural</strong> • 👨 Pak Galak:{" "}
                    <strong>ArdiNeural</strong> (suara asli cowok/cewek, jeda ~2–4 dtk).
                  </p>
                )}
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-[11px]">
                <span className="font-bold text-amber-200">
                  Suara Otomatis Cewek/Cowok (Bu / Pak)
                </span>
                <input
                  type="checkbox"
                  checked={ttsAutoGender}
                  onChange={(e) => setTtsAutoGender(e.target.checked)}
                  className="h-4 w-4 accent-amber-400"
                />
              </label>

              {ttsEngineMode === "browser" && (
                <>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-pink-300">
                      👩 Suara Cewek (Browser Offline)
                    </label>
                    <select
                      value={ttsFemaleVoiceURI}
                      onChange={(e) => setTtsFemaleVoiceURI(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-amber-400 focus:outline-none"
                    >
                      {voices.length === 0 && (
                        <option value="">Default Browser (id-ID Cewek)</option>
                      )}
                      {voices.map((v) => (
                        <option key={`f-${v.voiceURI}`} value={v.voiceURI}>
                          {v.name} ({v.lang})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-sky-300">
                      👨 Suara Cowok (Browser Offline)
                    </label>
                    <select
                      value={ttsMaleVoiceURI}
                      onChange={(e) => setTtsMaleVoiceURI(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-amber-400 focus:outline-none"
                    >
                      {voices.length === 0 && (
                        <option value="">Default Browser (id-ID Cowok)</option>
                      )}
                      {voices.map((v) => (
                        <option key={`m-${v.voiceURI}`} value={v.voiceURI}>
                          {v.name} ({v.lang})
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              <div>
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-slate-400">Kecepatan Bicara</span>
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

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 text-[11px]">
                <span className="text-slate-300">Baca komen non-jurusan di TTS</span>
                <input
                  type="checkbox"
                  checked={readUnmatched}
                  onChange={(e) => setReadUnmatched(e.target.checked)}
                  className="h-4 w-4 accent-amber-400"
                />
              </label>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.unlock();
                    if (sfxEnabled) audioEngine.playStampChime();
                    ttsEngine.enqueueText(
                      `Hai gaes! Bareng Bu Ramah nih di ${config.schoolName}! Yuk cepetan ketik jurusan favoritmu di komen, seru banget lho!`,
                      2,
                      true,
                      "female"
                    );
                  }}
                  className="rounded-xl border border-pink-500/40 bg-pink-500/15 py-1.5 text-[11px] font-bold text-pink-200 transition hover:bg-pink-500/25"
                >
                  👩 Tes Bu Ramah
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.unlock();
                    if (sfxEnabled) audioEngine.playRejectBuzzer();
                    ttsEngine.enqueueText(
                      `Woy dengerin nih! Pak Galak lagi jaga meja di ${config.schoolName}! Berkasmu udah beres belum? Kalau belum, siap-siap masuk kurungan ya!`,
                      2,
                      true,
                      "male"
                    );
                  }}
                  className="rounded-xl border border-sky-500/40 bg-sky-500/15 py-1.5 text-[11px] font-bold text-sky-200 transition hover:bg-sky-500/25"
                >
                  👨 Tes Pak Galak
                </button>
              </div>
            </div>
          </section>
        </aside>

        {/* === CENTER COLUMN: Interactive 9:16 Live Preview === */}
        <main className="flex flex-col items-center justify-start">
          <div className="relative flex w-full max-w-[430px] flex-col items-center">
            <div className="mb-2 flex w-full items-center justify-between px-1 text-[11px] text-slate-400">
              <span className="font-bold text-slate-200">
                Preview Live 9:16 (1080×1920)
              </span>
              <span className="font-mono text-[10px] text-slate-400">
                Zona Aman TikTok LIVE
              </span>
            </div>

            {/* 9:16 Phone / TikTok Frame */}
            <div className="relative aspect-[9/16] w-full overflow-hidden rounded-[2rem] border-4 border-slate-800 bg-sky-300 shadow-[0_20px_70px_rgba(0,0,0,0.65)]">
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
              {/* Embedded minimalist 1080×1920 HUD inside the 9:16 preview container */}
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
          </div>
        </main>

        {/* === RIGHT COLUMN: Stats + Quota + Real-Time Log | School & Major Customization === */}
        <aside className="flex flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/75">
          {/* Tabs */}
          <div className="grid grid-cols-2 border-b border-slate-800 bg-slate-950/60 p-1.5">
            <button
              type="button"
              onClick={() => setRightTab("stats")}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition ${
                rightTab === "stats"
                  ? "bg-amber-400 text-stone-950 shadow"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Activity className="h-3.5 w-3.5" />
              <span>Statistik &amp; Log</span>
            </button>
            <button
              type="button"
              onClick={openCustomizeTab}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition ${
                rightTab === "customize"
                  ? "bg-amber-400 text-stone-950 shadow"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Sliders className="h-3.5 w-3.5" />
              <span>Kustomisasi</span>
            </button>
          </div>

          {rightTab === "stats" ? (
            <div className="flex flex-1 flex-col gap-3.5 overflow-y-auto p-3.5">
              {/* Summary Counters */}
              <div className="grid grid-cols-5 gap-1.5">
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
                  <p className="text-[9px] font-bold text-amber-300">VIP ★</p>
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

              {/* 5 Major Quota Progress Bars with #1 Crown */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
                    Kuota &amp; Peringkat Jurusan
                  </h3>
                  <button
                    type="button"
                    onClick={handleResetSession}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/10 px-2 py-1 text-[11px] font-bold text-rose-300 transition hover:bg-rose-500/20"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Reset Sesi</span>
                  </button>
                </div>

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
                      className={`rounded-xl border p-2.5 transition ${
                        isLeader
                          ? "border-amber-400/70 bg-amber-400/10"
                          : "border-slate-800 bg-slate-950/70"
                      }`}
                    >
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span
                            className="shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-black text-white"
                            style={{ backgroundColor: major.color }}
                          >
                            {major.code}
                          </span>
                          <span className="truncate text-xs font-bold text-slate-100">
                            {major.name}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {isLeader && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-stone-950">
                              <Crown className="h-2.5 w-2.5 fill-stone-950 text-stone-950" />
                              #1
                            </span>
                          )}
                          <span className="font-mono text-xs font-extrabold text-white">
                            {count}/{major.quota}
                          </span>
                        </div>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: isFull ? "#facc15" : major.color,
                          }}
                        />
                      </div>
                      {isFull && (
                        <p className="mt-1 text-[10px] font-bold text-amber-300">
                          🎉 Kuota 100% tercapai! Tetap menerima pendaftar tambahan.
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Real-Time Activity Log */}
              <div className="flex min-h-[220px] flex-1 flex-col">
                <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-300">
                  Log Aktivitas Real-Time ({stats.recentLogs.length})
                </h3>
                <div className="flex-1 space-y-1.5 overflow-y-auto pr-1 max-h-[340px]">
                  {stats.recentLogs.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-800 p-4 text-center text-xs text-slate-500">
                      Belum ada event masuk. Jalankan Mode Demo atau klik tombol tes di
                      sebelah kiri.
                    </div>
                  ) : (
                    stats.recentLogs.map((evt) => (
                      <div
                        key={evt.id}
                        className="rounded-xl border border-slate-800/90 bg-slate-950/75 px-2.5 py-2 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-bold text-white">
                            {evt.nickname}
                          </span>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                              evt.type === "gift"
                                ? "bg-amber-400 text-stone-950"
                                : evt.type === "follow"
                                  ? "bg-yellow-400/25 text-amber-300"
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
                              ? `GIFT 🏆 ${evt.majorCode ?? ""} +2`
                              : evt.type === "follow"
                                ? `VIP ★ ${evt.majorCode ?? ""}`
                                : evt.type === "like"
                                  ? `❤️ +${evt.likeCount ?? 1}`
                                  : evt.majorCode && evt.decision === "rejected"
                                    ? evt.rejectionStyle === "cage"
                                      ? `⛓️ PENJARA ${evt.majorCode}`
                                      : evt.rejectionStyle === "ufo"
                                        ? `🛸 UFO ${evt.majorCode}`
                                        : `🥾 TENDANG ${evt.majorCode}`
                                    : evt.majorCode
                                      ? `✅ MASUK ${evt.majorCode}`
                                      : evt.rejectionStyle === "cage"
                                        ? "💬 TAMU • ⛓️ PENJARA"
                                        : evt.rejectionStyle === "ufo"
                                          ? "💬 TAMU • 🛸 UFO"
                                          : "💬 TAMU • 🥾 KELUAR"}
                          </span>
                        </div>
                        {evt.comment && (
                          <p className="mt-0.5 break-words text-[11px] text-slate-300">
                            “{evt.comment}”
                            {evt.matchedKeyword && (
                              <span className="ml-1.5 font-mono text-[10px] text-emerald-400">
                                [kw: {evt.matchedKeyword}]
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
            </div>
          ) : (
            /* === CUSTOMIZATION TAB === */
            <form
              onSubmit={handleSaveConfig}
              className="flex flex-1 flex-col gap-3 overflow-y-auto p-3.5"
            >
              {draftConfig && (
                <>
                  <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                    <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-300">
                      <Settings2 className="h-3.5 w-3.5" />
                      Identitas Sekolah
                    </h3>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                        Nama Sekolah (Papan 3D)
                      </label>
                      <input
                        type="text"
                        value={draftConfig.schoolName}
                        onChange={(e) =>
                          setDraftConfig({
                            ...draftConfig,
                            schoolName: e.target.value,
                          })
                        }
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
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
                          setDraftConfig({
                            ...draftConfig,
                            boardTitle: e.target.value,
                          })
                        }
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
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
                          setDraftConfig({
                            ...draftConfig,
                            tiktokHandle: e.target.value,
                          })
                        }
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-sky-300">
                        <Globe className="h-3 w-3" />
                        <span>Link Website Sekolah (Tampil di Overlay &amp; Kartu)</span>
                      </label>
                      <input
                        type="text"
                        value={draftConfig.schoolWebsite ?? ""}
                        onChange={(e) =>
                          setDraftConfig({
                            ...draftConfig,
                            schoolWebsite: e.target.value,
                          })
                        }
                        placeholder="spmb.smkabdinegaratuban.sch.id"
                        className="w-full rounded-lg border border-sky-500/40 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-sky-200 focus:border-sky-400 focus:outline-none"
                      />
                    </div>
                    <div className="space-y-2 rounded-lg border border-emerald-500/30 bg-emerald-950/25 p-2.5">
                      <label className="flex cursor-pointer items-center justify-between text-[11px] font-bold text-emerald-200">
                        <span>📱 Tampilkan QR Code Daftar Asli di Overlay</span>
                        <input
                          type="checkbox"
                          checked={draftConfig.showQrCode ?? true}
                          onChange={(e) =>
                            setDraftConfig({
                              ...draftConfig,
                              showQrCode: e.target.checked,
                            })
                          }
                          className="h-4 w-4 accent-emerald-400"
                        />
                      </label>
                      <div className="flex items-center justify-between gap-2">
                        <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-bold text-amber-200">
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
                        <div className="flex items-center gap-1">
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
                            className="w-12 rounded-md border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-center font-mono text-xs font-bold text-amber-300"
                          />
                          <span className="text-[10px] text-slate-400">menit</span>
                        </div>
                      </div>
                      <textarea
                        rows={2}
                        value={draftConfig.autoPromoText ?? ""}
                        onChange={(e) =>
                          setDraftConfig({
                            ...draftConfig,
                            autoPromoText: e.target.value,
                          })
                        }
                        placeholder="Gunakan {schoolName} dan {website}..."
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] text-slate-100 focus:border-emerald-400 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* AI Petugas Otomatis (Gemini API) */}
                  <div className="space-y-2 rounded-xl border border-amber-400/30 bg-slate-950/75 p-3">
                    <div className="flex items-center justify-between">
                      <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-300">
                        <Bot className="h-3.5 w-3.5" />
                        AI Petugas Jawab Komen (Gemini)
                      </h3>
                      <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-bold text-slate-200">
                        <input
                          type="checkbox"
                          checked={draftConfig.aiEnabled ?? true}
                          onChange={(e) =>
                            setDraftConfig({
                              ...draftConfig,
                              aiEnabled: e.target.checked,
                            })
                          }
                          className="h-4 w-4 accent-amber-400"
                        />
                        <span>{draftConfig.aiEnabled ? "ON" : "OFF"}</span>
                      </label>
                    </div>
                    <p className="text-[10px] leading-snug text-slate-400">
                      Petugas otomatis membalas komentar penonton sebelum eksekusi adegan.
                      Isi Gemini API Key agar balasan makin cerdas (tersimpan lokal, aman
                      tidak ikut push ke GitHub). Kosongkan untuk memakai balasan lokal.
                    </p>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                        Gemini API Key (Opsional)
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          type={showApiKey ? "text" : "password"}
                          value={draftConfig.geminiApiKey ?? ""}
                          onChange={(e) =>
                            setDraftConfig({
                              ...draftConfig,
                              geminiApiKey: e.target.value,
                            })
                          }
                          placeholder="AIzaSy... (opsional)"
                          className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowApiKey((v) => !v)}
                          className="rounded-lg border border-slate-700 bg-slate-800 px-2 text-slate-300 hover:text-white"
                          title={showApiKey ? "Sembunyikan API Key" : "Tampilkan API Key"}
                        >
                          {showApiKey ? (
                            <EyeOff className="h-3.5 w-3.5" />
                          ) : (
                            <Eye className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <label className="text-[11px] font-semibold text-amber-200">
                          Custom Prompt &amp; Data Sekolah (SMK Abdi Negara Tuban)
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setDraftConfig({
                              ...draftConfig,
                              aiSystemPrompt: DEFAULT_AI_SYSTEM_PROMPT,
                            })
                          }
                          className="text-[10px] font-bold text-sky-400 hover:underline"
                        >
                          Reset Template
                        </button>
                      </div>
                      <textarea
                        rows={7}
                        value={draftConfig.aiSystemPrompt ?? DEFAULT_AI_SYSTEM_PROMPT}
                        onChange={(e) =>
                          setDraftConfig({
                            ...draftConfig,
                            aiSystemPrompt: e.target.value,
                          })
                        }
                        placeholder="Isi alamat sekolah, biaya, syarat daftar, jadwal gelombang SPMB, kontak WA panitia, keunggulan 5 jurusan..."
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-[11px] leading-relaxed text-slate-100 focus:border-amber-400 focus:outline-none"
                      />
                      <p className="mt-1 text-[10px] text-slate-400">
                        AI akan menjawab pertanyaan penonton (biaya, syarat, alamat,
                        jurusan, jadwal) berdasarkan data di atas — aktif di Gemini
                        maupun mode lokal!
                      </p>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                        Pertanyaan Uji Coba AI
                      </label>
                      <input
                        type="text"
                        value={aiTestQuestion}
                        onChange={(e) => setAiTestQuestion(e.target.value)}
                        placeholder="Contoh: Syarat daftar atau jurusan apa saja kak?"
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                    <div className="flex gap-2">
                      <select
                        value={draftConfig.geminiModel || "gemini-flash-lite-latest"}
                        onChange={(e) =>
                          setDraftConfig({
                            ...draftConfig,
                            geminiModel: e.target.value,
                          })
                        }
                        className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 font-mono text-[11px] text-slate-100 focus:border-amber-400 focus:outline-none"
                      >
                        <option value="gemini-flash-lite-latest">gemini-flash-lite-latest (Tercepat ~1,2s)</option>
                        <option value="gemini-3.1-flash-lite">gemini-3.1-flash-lite (Ultra Cepat ~1,1s)</option>
                        <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Cepat &amp; Cerdas)</option>
                        <option value="gemini-2.5-flash">gemini-2.5-flash (Standar)</option>
                      </select>
                      <button
                        type="button"
                        onClick={handleTestAiConnection}
                        disabled={testingAi}
                        className="rounded-lg border border-amber-400/50 bg-amber-400/15 px-2.5 py-1.5 text-[11px] font-extrabold text-amber-200 transition hover:bg-amber-400/25 disabled:opacity-50"
                      >
                        {testingAi ? "Mengetes..." : "Tes AI"}
                      </button>
                    </div>
                    {aiTestResult && (
                      <p className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] leading-snug text-slate-200">
                        {aiTestResult}
                      </p>
                    )}
                  </div>

                  {/* Custom 3 Officers Editor (Nama, Emoji, Gender Suara, Warna Baju 3D, Peluang & Karakter AI) */}
                  <div className="space-y-2.5 rounded-xl border border-emerald-500/30 bg-slate-950/75 p-3">
                    <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                      <UserCheck className="h-3.5 w-3.5" />
                      Kustomisasi 3 Petugas Panitia
                    </h3>
                    <p className="text-[10px] leading-snug text-slate-400">
                      Nama, warna baju 3D, gender suara TTS, peluang terima, dan gaya
                      bicara AI langsung tersinkron ke papan meja 3D &amp; `/overlay`.
                    </p>
                    {(draftConfig.officers && draftConfig.officers.length >= 3
                      ? draftConfig.officers
                      : OFFICER_PROFILES
                    ).map((off, idx) => (
                      <div
                        key={off.index}
                        className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-900/80 p-2.5"
                      >
                        <div className="flex items-center gap-1.5">
                          <input
                            type="color"
                            value={off.shirtColor}
                            onChange={(e) =>
                              handleUpdateOfficerDraft(idx, {
                                shirtColor: e.target.value,
                              })
                            }
                            className="h-7 w-8 shrink-0 cursor-pointer rounded border border-slate-700 bg-transparent"
                            title="Warna baju petugas 3D"
                          />
                          <input
                            type="text"
                            value={off.emoji}
                            onChange={(e) =>
                              handleUpdateOfficerDraft(idx, {
                                emoji: e.target.value,
                              })
                            }
                            placeholder="😊"
                            className="w-10 rounded-lg border border-slate-700 bg-slate-950 px-1.5 py-1 text-center text-xs text-white focus:border-emerald-400 focus:outline-none"
                            title="Emoji petugas"
                          />
                          <input
                            type="text"
                            value={off.name}
                            onChange={(e) =>
                              handleUpdateOfficerDraft(idx, {
                                name: e.target.value,
                              })
                            }
                            placeholder="Nama petugas..."
                            className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs font-bold text-white focus:border-emerald-400 focus:outline-none"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          <select
                            value={off.gender}
                            onChange={(e) =>
                              handleUpdateOfficerDraft(idx, {
                                gender: e.target.value as OfficerGender,
                              })
                            }
                            className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] font-semibold text-slate-200 focus:border-emerald-400 focus:outline-none"
                          >
                            <option value="female">👩 Suara Cewek</option>
                            <option value="male">👨 Suara Cowok</option>
                            <option value="neutral">🧑 Suara Netral</option>
                          </select>
                          <div className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1">
                            <span className="text-[10px] text-slate-400">Terima</span>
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
                                handleUpdateOfficerDraft(idx, {
                                  baseAcceptRate: pct / 100,
                                });
                              }}
                              className="w-full bg-transparent text-right font-mono text-xs font-bold text-emerald-300 focus:outline-none"
                            />
                            <span className="text-[10px] text-slate-400">%</span>
                          </div>
                        </div>

                        <input
                          type="text"
                          value={off.personality}
                          onChange={(e) =>
                            handleUpdateOfficerDraft(idx, {
                              personality: e.target.value,
                            })
                          }
                          placeholder="Karakter / gaya bicara AI petugas..."
                          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-200 focus:border-emerald-400 focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>

                  {/* 5 Majors Editor */}
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
                      5 Jurusan, Warna, Kuota &amp; Kata Kunci
                    </h3>
                    {draftConfig.majors.slice(0, 5).map((major, idx) => (
                      <div
                        key={major.id}
                        className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-2.5"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={major.color}
                            onChange={(e) =>
                              handleUpdateMajorDraft(idx, { color: e.target.value })
                            }
                            className="h-7 w-9 cursor-pointer rounded border border-slate-700 bg-transparent"
                            title="Warna seragam & karpet"
                          />
                          <input
                            type="text"
                            value={major.code}
                            onChange={(e) =>
                              handleUpdateMajorDraft(idx, {
                                code: e.target.value.toUpperCase(),
                              })
                            }
                            placeholder="Kode"
                            className="w-24 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs font-extrabold uppercase text-white focus:border-amber-400 focus:outline-none"
                          />
                          <input
                            type="number"
                            min={1}
                            max={9999}
                            value={major.quota}
                            onChange={(e) =>
                              handleUpdateMajorDraft(idx, {
                                quota: Math.max(1, Number(e.target.value) || 50),
                              })
                            }
                            className="w-20 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
                            title="Kuota jurusan"
                          />
                        </div>
                        <input
                          type="text"
                          value={major.name}
                          onChange={(e) =>
                            handleUpdateMajorDraft(idx, { name: e.target.value })
                          }
                          placeholder="Nama lengkap jurusan"
                          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-white focus:border-amber-400 focus:outline-none"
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
                          placeholder="Kata kunci pisah koma: bd, bisnis, 1"
                          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-[11px] text-sky-300 focus:border-amber-400 focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>

                  {saveNotice && (
                    <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-300">
                      {saveNotice}
                    </div>
                  )}

                  <div className="sticky bottom-0 flex gap-2 bg-slate-900/95 pt-2">
                    <button
                      type="submit"
                      disabled={savingConfig}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-400 py-2.5 text-xs font-black text-stone-950 shadow transition hover:bg-amber-300 disabled:opacity-50"
                    >
                      <Save className="h-4 w-4" />
                      <span>{savingConfig ? "Menyimpan..." : "Simpan & Sinkron"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleResetDefaults}
                      disabled={savingConfig}
                      className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs font-bold text-slate-300 transition hover:bg-slate-700"
                      title="Kembalikan default SMK Abdi Negara Tuban"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </>
              )}
            </form>
          )}
        </aside>
      </div>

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
