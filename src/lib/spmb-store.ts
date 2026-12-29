import { generateDemoPayload } from "./demo-data";
import { enqueueApplicant, finishWave, newLineup, planWave, type Lineup } from "./lineup";
import fs from "node:fs";
import path from "node:path";
import {
  cloneDefaultConfig,
  computeOfficerAcceptRate,
  getOfficerForLane,
} from "./defaults";
import { checkProfanity, sanitizeLiveNickname } from "./profanity-filter";
import type {
  GiftTier,
  IncomingTikTokPayload,
  MajorConfig,
  OfficerGender,
  OfficerMode,
  OfficerProfile,
  RegistrationDecision,
  RejectionStyle,
  SceneTheme,
  SchoolConfig,
  SessionStats,
  SpmbEvent,
  SsePayload,
  SseSnapshot,
  StageSyncPayload,
  TikTokEventType,
} from "./types";

const CONFIG_DIR = path.join(process.cwd(), "data");
const CONFIG_FILE = path.join(CONFIG_DIR, "spmb-config.json");
const SESSION_FILE = path.join(CONFIG_DIR, "spmb-session.json");
const MAX_LOGS = 80;

type Listener = (payload: SsePayload) => void;

interface StoreState {
  lineup: Lineup;
  screens: Map<string,{last:number; wave?:string; shown?:string[]}>;
  config: SchoolConfig;
  stats: SessionStats;
  userLastMajor: Map<string, string>;
  userLastCommentAt: Map<string, number>;
  userLastCommentText: Map<string, { text: string; at: number }>;
  alumniLastWaveAt: Map<string, number>;
  acceptedUsers: Set<string>;
  followedUsers: Set<string>;
  listeners: Set<Listener>;
  eventSeq: number;
}

declare global {
  var __spmbStoreState: StoreState | undefined;
}

function createInitialStats(
  config: SchoolConfig,
  officerMode: OfficerMode = "normal"
): SessionStats {
  const majorCounts: Record<string, number> = {};
  for (const major of config.majors) {
    majorCounts[major.id] = 0;
  }
  return {
    totalRegistered: 0,
    totalRejected: 0,
    totalComments: 0,
    totalLikes: 0,
    totalFollows: 0,
    totalGifts: 0,
    spiritMeter: 0,
    spiritLevel: 1,
    officerMode,
    majorCounts,
    leaderMajorId: null,
    blockedSpamCount: 0,
    lastBlockedReason: null,
    recentLogs: [],
  };
}

function sanitizeConfig(raw: Partial<SchoolConfig> | null | undefined): SchoolConfig {
  const fallback = cloneDefaultConfig();
  if (!raw || typeof raw !== "object") return fallback;

  const majors: MajorConfig[] =
    Array.isArray(raw.majors) && raw.majors.length > 0
      ? raw.majors.slice(0, 5).map((m, idx) => {
          const def = fallback.majors[idx] ?? fallback.majors[0];
          const cleanCode = String(m?.code ?? def.code)
            .trim()
            .toUpperCase()
            .slice(0, 12);
          const cleanKeywords = Array.isArray(m?.keywords)
            ? m.keywords
                .map((k) => String(k).trim().toLowerCase())
                .filter(Boolean)
            : def.keywords;
          const cleanQuota = Math.max(
            1,
            Math.min(9999, Number.parseInt(String(m?.quota ?? def.quota), 10) || def.quota)
          );
          const cleanColor =
            typeof m?.color === "string" && /^#[0-9a-fA-F]{6}$/.test(m.color.trim())
              ? m.color.trim()
              : def.color;

          return {
            id: String(m?.id || def.id).trim().toLowerCase() || def.id,
            code: cleanCode || def.code,
            name: String(m?.name ?? def.name).trim().slice(0, 80) || def.name,
            color: cleanColor,
            keywords: cleanKeywords.length > 0 ? cleanKeywords : [...def.keywords],
            quota: cleanQuota,
          };
        })
      : fallback.majors;

  // Ensure exactly 5 majors (fill missing from defaults)
  while (majors.length < 5) {
    const def = fallback.majors[majors.length];
    majors.push({ ...def, keywords: [...def.keywords] });
  }

  // Sanitize 3 customizable Officers (Bu Ramah, Kak Teliti, Pak Galak — or custom names/personas!)
  const officers: OfficerProfile[] = fallback.officers.map((def, idx) => {
    const rawOff = Array.isArray(raw.officers) ? raw.officers[idx] : undefined;
    const cleanName = String(rawOff?.name ?? def.name).trim().slice(0, 28) || def.name;
    const cleanEmoji = String(rawOff?.emoji ?? def.emoji).trim().slice(0, 6) || def.emoji;
    const cleanGender: OfficerGender =
      rawOff?.gender === "female" ||
      rawOff?.gender === "male" ||
      rawOff?.gender === "neutral"
        ? rawOff.gender
        : def.gender;
    const cleanShirt =
      typeof rawOff?.shirtColor === "string" &&
      /^#[0-9a-fA-F]{6}$/.test(rawOff.shirtColor.trim())
        ? rawOff.shirtColor.trim()
        : def.shirtColor;
    const cleanPersonality =
      String(rawOff?.personality ?? def.personality).trim().slice(0, 260) ||
      def.personality;
    const rawRate = Number(rawOff?.baseAcceptRate);
    const cleanRate = Number.isFinite(rawRate)
      ? Math.max(0.1, Math.min(1, rawRate))
      : def.baseAcceptRate;

    return {
      index: idx,
      name: cleanName,
      emoji: cleanEmoji,
      gender: cleanGender,
      shirtColor: cleanShirt,
      personality: cleanPersonality,
      baseAcceptRate: cleanRate,
      laneIndices: [...def.laneIndices],
    };
  });

  return {
    schoolName:
      String(raw.schoolName ?? fallback.schoolName).trim().slice(0, 80) ||
      fallback.schoolName,
    boardTitle:
      String(raw.boardTitle ?? fallback.boardTitle).trim().slice(0, 80) ||
      fallback.boardTitle,
    tiktokHandle:
      String(raw.tiktokHandle ?? fallback.tiktokHandle)
        .trim()
        .replace(/^@+/, "")
        .slice(0, 40) || fallback.tiktokHandle,
    schoolWebsite:
      String(raw.schoolWebsite ?? fallback.schoolWebsite)
        .trim()
        .replace(/^https?:\/\//i, "")
        .slice(0, 90) || fallback.schoolWebsite,
    tiktokSafeMode:
      typeof raw.tiktokSafeMode === "boolean"
        ? raw.tiktokSafeMode
        : (fallback.tiktokSafeMode ?? true),
    showQrCode:
      typeof raw.showQrCode === "boolean" ? raw.showQrCode : fallback.showQrCode,
    sceneTheme: (
      raw.sceneTheme === "day" ||
      raw.sceneTheme === "sunset" ||
      raw.sceneTheme === "night" ||
      raw.sceneTheme === "rain"
        ? raw.sceneTheme
        : fallback.sceneTheme
    ) as SceneTheme,
    autoPromoEnabled:
      typeof raw.autoPromoEnabled === "boolean"
        ? raw.autoPromoEnabled
        : fallback.autoPromoEnabled,
    autoPromoIntervalMinutes: Math.max(
      1,
      Math.min(
        30,
        Number.parseInt(
          String(raw.autoPromoIntervalMinutes ?? fallback.autoPromoIntervalMinutes),
          10
        ) || fallback.autoPromoIntervalMinutes
      )
    ),
    autoPromoText:
      String(raw.autoPromoText ?? fallback.autoPromoText)
        .trim()
        .slice(0, 260) || fallback.autoPromoText,
    aiEnabled:
      typeof raw.aiEnabled === "boolean" ? raw.aiEnabled : fallback.aiEnabled,
    aiProvider:
      raw.aiProvider === "groq" ||
      raw.aiProvider === "gemini" ||
      raw.aiProvider === "auto"
        ? raw.aiProvider
        : fallback.aiProvider,
    groqApiKey: String(raw.groqApiKey ?? "").trim().slice(0, 4000),
    groqModel:
      String(raw.groqModel ?? fallback.groqModel).trim().slice(0, 80) ||
      fallback.groqModel,
    geminiApiKey: String(raw.geminiApiKey ?? "").trim().slice(0, 4000),
    geminiModel:
      String(raw.geminiModel ?? fallback.geminiModel).trim().slice(0, 60) ||
      fallback.geminiModel,
    geminiTtsModel:
      String(raw.geminiTtsModel ?? fallback.geminiTtsModel ?? "gemini-2.5-flash-preview-tts")
        .trim()
        .slice(0, 80) || "gemini-2.5-flash-preview-tts",
    aiSystemPrompt:
      String(raw.aiSystemPrompt ?? fallback.aiSystemPrompt)
        .trim()
        .slice(0, 4000) || fallback.aiSystemPrompt,
    spamProtectionEnabled:
      typeof raw.spamProtectionEnabled === "boolean"
        ? raw.spamProtectionEnabled
        : fallback.spamProtectionEnabled,
    commentCooldownSeconds: Math.max(
      0,
      Math.min(
        300,
        Number.parseInt(
          String(raw.commentCooldownSeconds ?? fallback.commentCooldownSeconds),
          10
        ) || (raw.commentCooldownSeconds === 0 ? 0 : fallback.commentCooldownSeconds)
      )
    ),
    oneAcceptedPerUser:
      typeof raw.oneAcceptedPerUser === "boolean"
        ? raw.oneAcceptedPerUser
        : fallback.oneAcceptedPerUser,
    oneFollowVipPerUser:
      typeof raw.oneFollowVipPerUser === "boolean"
        ? raw.oneFollowVipPerUser
        : (fallback.oneFollowVipPerUser ?? true),
    onlyMajorComments:
      typeof raw.onlyMajorComments === "boolean"
        ? raw.onlyMajorComments
        : fallback.onlyMajorComments,
    blockedWords: Array.isArray(raw.blockedWords)
      ? Array.from(
          new Set(
            raw.blockedWords
              .map((w) => String(w).trim().toLowerCase())
              .map((w) => (w === "slot" ? "slot gacor" : w))
              .filter(Boolean)
          )
        ).slice(0, 120)
      : [...fallback.blockedWords],
    officers,
    majors,
  };
}

function loadConfigFromDisk(): SchoolConfig {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const text = fs.readFileSync(CONFIG_FILE, "utf8");
      const parsed = JSON.parse(text) as Partial<SchoolConfig>;
      return sanitizeConfig(parsed);
    }
  } catch (err) {
    console.warn("[SPMB Store] Failed to load config from disk, using defaults:", err);
  }
  return cloneDefaultConfig();
}

function saveConfigToDisk(config: SchoolConfig): void {
  try {
    if (!fs.existsSync(CONFIG_DIR)) {
      fs.mkdirSync(CONFIG_DIR, { recursive: true });
    }
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), "utf8");
  } catch (err) {
    console.warn("[SPMB Store] Failed to save config to disk:", err);
  }
}

interface PersistedSession {
  lineup?: Lineup;
  stats: Partial<SessionStats>;
  acceptedUsers?: string[];
  followedUsers?: string[];
  userLastMajor?: Array<[string, string]>;
  eventSeq?: number;
  savedAt?: number;
}

let sessionSaveTimer: ReturnType<typeof setTimeout> | null = null;

function writeSessionToDiskNow(store: StoreState): void {
  try {
    if (!fs.existsSync(CONFIG_DIR)) {
      fs.mkdirSync(CONFIG_DIR, { recursive: true });
    }
    const payload: PersistedSession = {
      lineup: store.lineup,
      stats: {
        ...store.stats,
        majorCounts: { ...store.stats.majorCounts },
        recentLogs: store.stats.recentLogs.slice(0, MAX_LOGS),
      },
      acceptedUsers: Array.from(store.acceptedUsers).slice(-500),
      followedUsers: Array.from(store.followedUsers).slice(-3000),
      userLastMajor: Array.from(store.userLastMajor.entries()).slice(-500),
      eventSeq: store.eventSeq,
      savedAt: Date.now(),
    };
    const tmpFile = `${SESSION_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(payload), "utf8");
    fs.renameSync(tmpFile, SESSION_FILE);
  } catch (err) {
    console.warn("[SPMB Store] Failed to save session to disk:", err);
  }
}

function scheduleSaveSession(store: StoreState, immediate = false): void {
  if (immediate) {
    if (sessionSaveTimer) {
      clearTimeout(sessionSaveTimer);
      sessionSaveTimer = null;
    }
    writeSessionToDiskNow(store);
    return;
  }
  if (sessionSaveTimer) return;
  sessionSaveTimer = setTimeout(() => {
    sessionSaveTimer = null;
    writeSessionToDiskNow(store);
  }, 250);
}

function loadSessionFromDisk(config: SchoolConfig): {
  lineup?: Lineup;
  stats: SessionStats;
  acceptedUsers: Set<string>;
  followedUsers: Set<string>;
  userLastMajor: Map<string, string>;
  eventSeq: number;
} {
  const baseStats = createInitialStats(config);
  const acceptedUsers = new Set<string>();
  const followedUsers = new Set<string>();
  const userLastMajor = new Map<string, string>();
  let eventSeq = 1;

  try {
    if (!fs.existsSync(SESSION_FILE)) {
      return { stats: baseStats, acceptedUsers, followedUsers, userLastMajor, eventSeq };
    }
    const text = fs.readFileSync(SESSION_FILE, "utf8");
    const parsed = JSON.parse(text) as PersistedSession;
    const rawStats = parsed?.stats;
    if (rawStats && typeof rawStats === "object") {
      const majorCounts: Record<string, number> = {};
      for (const m of config.majors) {
        const val = Number(rawStats.majorCounts?.[m.id]);
        majorCounts[m.id] = Number.isFinite(val) && val > 0 ? Math.floor(val) : 0;
      }

      const safeInt = (v: unknown, fallback = 0) => {
        const n = Number(v);
        return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
      };

      const officerMode: OfficerMode =
        rawStats.officerMode === "galak" || rawStats.officerMode === "baik"
          ? rawStats.officerMode
          : "normal";

      const stats: SessionStats = {
        totalRegistered: safeInt(rawStats.totalRegistered),
        totalRejected: safeInt(rawStats.totalRejected),
        totalComments: safeInt(rawStats.totalComments),
        totalLikes: safeInt(rawStats.totalLikes),
        totalFollows: safeInt(rawStats.totalFollows),
        totalGifts: safeInt(rawStats.totalGifts),
        spiritMeter: Math.min(99, safeInt(rawStats.spiritMeter)),
        spiritLevel: Math.max(1, safeInt(rawStats.spiritLevel, 1)),
        officerMode,
        majorCounts,
        leaderMajorId: null,
        blockedSpamCount: safeInt(rawStats.blockedSpamCount),
        lastBlockedReason:
          typeof rawStats.lastBlockedReason === "string"
            ? rawStats.lastBlockedReason
            : null,
        recentLogs: Array.isArray(rawStats.recentLogs)
          ? rawStats.recentLogs.slice(0, MAX_LOGS)
          : [],
      };
      stats.leaderMajorId = recomputeLeader(stats, config.majors);

      if (Array.isArray(parsed.acceptedUsers)) {
        for (const u of parsed.acceptedUsers) {
          if (typeof u === "string" && u) acceptedUsers.add(u);
        }
      }
      if (Array.isArray(parsed.followedUsers)) {
        for (const u of parsed.followedUsers) {
          if (typeof u === "string" && u) followedUsers.add(u);
        }
      }
      if (Array.isArray(parsed.userLastMajor)) {
        for (const entry of parsed.userLastMajor) {
          if (
            Array.isArray(entry) &&
            typeof entry[0] === "string" &&
            typeof entry[1] === "string"
          ) {
            userLastMajor.set(entry[0], entry[1]);
          }
        }
      }
      if (Number.isFinite(Number(parsed.eventSeq)) && Number(parsed.eventSeq) > 1) {
        eventSeq = Math.floor(Number(parsed.eventSeq));
      }

      return { stats, acceptedUsers, followedUsers, userLastMajor, eventSeq, lineup: parsed.lineup };
    }
  } catch (err) {
    console.warn("[SPMB Store] Failed to restore session from disk:", err);
  }

  return { stats: baseStats, acceptedUsers, followedUsers, userLastMajor, eventSeq };
}

function getStore(): StoreState {
  if (!globalThis.__spmbStoreState) {
    const config = loadConfigFromDisk();
    const restored = loadSessionFromDisk(config);
    globalThis.__spmbStoreState = {
      config,
      stats: restored.stats,
      lineup: restored.lineup ?? newLineup(),
      screens: new Map(),
      userLastMajor: restored.userLastMajor,
      userLastCommentAt: new Map(),
      userLastCommentText: new Map(),
      alumniLastWaveAt: new Map(),
      acceptedUsers: restored.acceptedUsers,
      followedUsers: restored.followedUsers,
      listeners: new Set(),
      eventSeq: restored.eventSeq,
    };
  }
  // Ensure hot-reloaded dev instances always have spam tracking maps initialized
  const st = globalThis.__spmbStoreState;
  st.lineup ??= newLineup();
  st.screens ??= new Map();
  if (!st.userLastCommentAt) st.userLastCommentAt = new Map();
  if (!st.userLastCommentText) st.userLastCommentText = new Map();
  if (!st.alumniLastWaveAt) st.alumniLastWaveAt = new Map();
  if (!st.acceptedUsers) st.acceptedUsers = new Set();
  if (!st.followedUsers) st.followedUsers = new Set();
  if (typeof st.stats.blockedSpamCount !== "number") st.stats.blockedSpamCount = 0;
  if (st.stats.lastBlockedReason === undefined) st.stats.lastBlockedReason = null;
  return st;
}

function broadcast(payload: SsePayload): void {
  const store = getStore();
  for (const listener of store.listeners) {
    try {
      listener(payload);
    } catch {
      store.listeners.delete(listener);
    }
  }
}

/**
 * Strips unresolved TikFinity template placeholders like "{comment}" or "{giftName}".
 */
function cleanField(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = String(value).trim();
  if (/^\{[a-zA-Z0-9_]+\}$/.test(str)) return "";
  return str;
}

function cleanPositiveInt(value: unknown, fallback: number): number {
  const cleaned = cleanField(value);
  if (!cleaned) return fallback;
  const parsed = Number.parseInt(cleaned, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return parsed;
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function detectMajorFromComment(
  comment: string,
  majors: MajorConfig[]
): { major: MajorConfig; keyword: string } | null {
  const normalized = comment
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!normalized) return null;

  // Build candidate pairs sorted by keyword length descending so specific terms win
  const candidates: Array<{ major: MajorConfig; keyword: string }> = [];
  for (const major of majors) {
    const kwSet = new Set<string>([
      major.code.toLowerCase(),
      ...major.keywords.map((k) => k.toLowerCase().trim()).filter(Boolean),
    ]);
    for (const keyword of kwSet) {
      candidates.push({ major, keyword });
    }
  }

  candidates.sort((a, b) => b.keyword.length - a.keyword.length);

  for (const candidate of candidates) {
    const kw = candidate.keyword;
    if (!kw) continue;
    // Match whole word/token boundary so "1" doesn't match "2026" and "ak" doesn't match "kakak"
    const pattern = new RegExp(`(?:^|\\s)${escapeRegex(kw)}(?:\\s|$)`, "i");
    if (pattern.test(normalized)) {
      return candidate;
    }
  }

  // Secondary relaxed check for longer descriptive keywords (>= 5 chars) inside compound words (e.g. "perhotelannya", "farmasinya")
  for (const candidate of candidates) {
    if (candidate.keyword.length >= 5 && normalized.includes(candidate.keyword)) {
      return candidate;
    }
  }

  return null;
}

function recomputeLeader(stats: SessionStats, majors: MajorConfig[]): string | null {
  let leaderId: string | null = stats.leaderMajorId;
  let maxCount = leaderId ? stats.majorCounts[leaderId] ?? 0 : 0;

  // Verify existing leader still exists in config
  if (leaderId && !majors.some((m) => m.id === leaderId)) {
    leaderId = null;
    maxCount = 0;
  }

  for (const major of majors) {
    const count = stats.majorCounts[major.id] ?? 0;
    if (count > maxCount) {
      maxCount = count;
      leaderId = major.id;
    }
  }

  return maxCount > 0 ? leaderId : null;
}

function addSpirit(stats: SessionStats, delta: number): void {
  let total = stats.spiritMeter + delta;
  while (total >= 100) {
    total -= 100;
    stats.spiritLevel += 1;
  }
  stats.spiritMeter = Math.max(0, Math.min(99, Math.round(total)));
}

function inferEventType(raw: IncomingTikTokPayload): TikTokEventType {
  const explicit = cleanField(raw.type || raw.event).toLowerCase();
  if (explicit === "comment" || explicit === "chat") return "comment";
  if (explicit === "like" || explicit === "likes") return "like";
  if (explicit === "follow" || explicit === "follower" || explicit === "social") {
    return "follow";
  }
  if (explicit === "gift" || explicit === "gifts") return "gift";

  if (cleanField(raw.giftName) || cleanField(raw.diamonds)) return "gift";
  if (cleanField(raw.comment) || cleanField(raw.text)) return "comment";
  if (cleanField(raw.likeCount)) return "like";
  return "comment";
}

function resolveMajorForVip(
  store: StoreState,
  uniqueId: string,
  explicitMajorId?: string
): MajorConfig {
  const { majors } = store.config;
  if (explicitMajorId) {
    const found = majors.find(
      (m) =>
        m.id.toLowerCase() === explicitMajorId.toLowerCase() ||
        m.code.toLowerCase() === explicitMajorId.toLowerCase()
    );
    if (found) return found;
  }

  const key = uniqueId.toLowerCase();
  const rememberedId = store.userLastMajor.get(key);
  if (rememberedId) {
    const remembered = majors.find((m) => m.id === rememberedId);
    if (remembered) return remembered;
  }

  // Fallback: random major
  const idx = Math.floor(Math.random() * majors.length);
  return majors[idx];
}

export function getPublicConfig(config: SchoolConfig): SchoolConfig {
  // Keep API key available locally on localhost dashboard, or mask if needed; since this is a strictly local studio tool, return config cleanly
  return config;
}

export function getRawSchoolConfig(): SchoolConfig {
  return getStore().config;
}

export function getSnapshot(): SseSnapshot {
  const store = getStore();
  return {
    config: store.config,
    stats: {
      ...store.stats,
      majorCounts: { ...store.stats.majorCounts },
      recentLogs: [...store.stats.recentLogs],
    },
    serverTime: Date.now(),
  };
}

export function updateSchoolConfig(partial: Partial<SchoolConfig>): SchoolConfig {
  const store = getStore();
  const nextConfig = sanitizeConfig({ ...store.config, ...partial });
  store.config = nextConfig;
  saveConfigToDisk(nextConfig);

  // Preserve counts for matching major IDs, initialize new IDs to 0
  const nextCounts: Record<string, number> = {};
  for (const m of nextConfig.majors) {
    nextCounts[m.id] = store.stats.majorCounts[m.id] ?? 0;
  }
  store.stats.majorCounts = nextCounts;
  store.stats.leaderMajorId = recomputeLeader(store.stats, nextConfig.majors);
  scheduleSaveSession(store);

  const snapshot = getSnapshot();
  broadcast({
    kind: "config",
    data: { config: snapshot.config, stats: snapshot.stats },
  });

  return nextConfig;
}

export function resetToDefaultConfig(): SchoolConfig {
  return updateSchoolConfig(cloneDefaultConfig());
}

export function resetSessionStats(): SessionStats {
  const store = getStore();
  store.stats = createInitialStats(store.config, store.stats.officerMode);
  store.lineup = newLineup();
  store.screens.clear();
  store.userLastMajor.clear();
  store.userLastCommentAt.clear();
  store.userLastCommentText.clear();
  store.alumniLastWaveAt.clear();
  store.acceptedUsers.clear();
  store.followedUsers.clear();
  scheduleSaveSession(store, true);
  const snapshot = getSnapshot();
  broadcast({
    kind: "reset",
    data: { stats: snapshot.stats },
  });
  return snapshot.stats;
}

export function setOfficerMode(mode: OfficerMode): SessionStats {
  const store = getStore();
  const validMode: OfficerMode =
    mode === "galak" || mode === "baik" ? mode : "normal";
  store.stats.officerMode = validMode;
  scheduleSaveSession(store);
  const snapshot = getSnapshot();
  broadcast({
    kind: "config",
    data: { config: snapshot.config, stats: snapshot.stats },
  });
  return snapshot.stats;
}

export function subscribeSse(listener: Listener): () => void {
  const store = getStore();
  store.listeners.add(listener);
  return () => {
    store.listeners.delete(listener);
  };
}

/**
 * Broadcasts exact dialogue/verdict timing cues between Studio Control (`/`) and
 * TikTok LIVE Overlay (`/overlay`) so audio & 3D action stay 100% locked frame-for-frame!
 */
export function broadcastStageSync(sync: StageSyncPayload): void {
  if (!sync.eventId) return;
  broadcast({ kind: "stage_sync", data: sync });
}

function normalizeForSpamCheck(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isGibberishOrTooShortNonMajor(comment: string): boolean {
  const stripped = comment.replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();
  if (stripped.length < 3) return true;
  // Pure repeated character spam like "aaaaaaa", "ppppp", "hhhhh"
  if (/^(.)\1{2,}$/u.test(stripped)) return true;
  // Very short filler-only spam words like "aku", "tes", "cek", "yaa", "wkwk"
  const low = normalizeForSpamCheck(comment);
  if (
    /^(p+|tes+|cek+|aku|saya|gue|gw|ya+|ok+|oke+|hal+o+|hai+|min|kak|pak|bu|wkwk+|haha+)$/i.test(
      low
    )
  ) {
    return true;
  }
  return false;
}

export function ingestTikTokEvent(raw: IncomingTikTokPayload, batch = false): {
  event: SpmbEvent | null;
  stats: SessionStats;
  blocked?: boolean;
  blockReason?: string;
} {
  const store = getStore();
  const { config, stats } = store;

  const type = inferEventType(raw);
  const uniqueIdRaw = cleanField(raw.uniqueId || raw.user) || `tamu_${store.eventSeq}`;
  const nicknameRaw = cleanField(raw.nickname) || uniqueIdRaw;
  const userKey = uniqueIdRaw.toLowerCase();
  const rawAvatar = cleanField(raw.avatarUrl || raw.profilePictureUrl);
  const avatarUrl =
    rawAvatar &&
    (/^(https?:\/\/|data:image\/)/i.test(rawAvatar) && rawAvatar.length <= 4096)
      ? rawAvatar
      : undefined;
  const commentText = cleanField(raw.comment || raw.text);
  const explicitMajorId = cleanField(raw.majorId);

  const blockSpam = (reason: string) => {
    stats.blockedSpamCount = (stats.blockedSpamCount ?? 0) + 1;
    stats.lastBlockedReason = reason;
    scheduleSaveSession(store);
    const snapshotStats: SessionStats = {
      ...stats,
      majorCounts: { ...stats.majorCounts },
      recentLogs: [...stats.recentLogs],
    };
    broadcast({ kind: "stats", data: { stats: snapshotStats } });
    return {
      event: null,
      stats: snapshotStats,
      blocked: true,
      blockReason: reason,
    };
  };

  // === SERVER-SIDE ANTI-SPAM, PII & SMART PROFANITY FILTER ===
  // 1. Always sanitize dirty/PII troll nicknames across ALL event types so TTS, logs & 3D nametags stay 100% clean!
  const safeNickname = sanitizeLiveNickname(nicknameRaw, config.blockedWords);

  // 2. For comments: ALWAYS block dirty/vulgar/judol/PII/youth-unsafe words whenever Anti-Spam OR TikTok Safe Mode is active!
  // Note: explicit studio force-test buttons bypass cooldown so operator tests always work.
  const isForcedStudioTest = Boolean(raw.forceDecision || raw.forceRejectionStyle);
  if (type === "comment" && !isForcedStudioTest &&
      store.lineup.waiting.some(e=>e.type==="comment" && e.uniqueId.toLowerCase()===userKey)) {
    return blockSpam("Sudah dalam antrean tampil");
  }
  const enforceSafetyFilter =
    config.spamProtectionEnabled || config.tiktokSafeMode !== false;
  if (type === "comment" && !isForcedStudioTest && enforceSafetyFilter) {
    const commentCheck = checkProfanity(commentText, config.blockedWords);
    if (commentCheck.flagged) {
      return blockSpam(`Konten sensitif/diblokir (@${safeNickname})`);
    }
    const nameCheck = checkProfanity(`${nicknameRaw} ${uniqueIdRaw}`, config.blockedWords);
    if (nameCheck.flagged) {
      return blockSpam(`Nama akun tidak pantas`);
    }
  }

  if (type === "comment" && config.spamProtectionEnabled && !isForcedStudioTest) {
    const now = Date.now();

    // Pre-detect if this comment mentions a valid major
    const detectedMajor = explicitMajorId
      ? config.majors.find(
          (m) =>
            m.id.toLowerCase() === explicitMajorId.toLowerCase() ||
            m.code.toLowerCase() === explicitMajorId.toLowerCase()
        ) ?? null
      : commentText
        ? detectMajorFromComment(commentText, config.majors)?.major ?? null
        : null;

    // 2. One Accepted Registration Per Account (anti score-farming spam!)
    // Bonus: trigger a cute Alumni crowd wave & speech bubble in 3D (6s cooldown per user)!
    if (config.oneAcceptedPerUser && store.acceptedUsers.has(userKey)) {
      const lastWave = store.alumniLastWaveAt.get(userKey) ?? 0;
      if (now - lastWave >= 6000) {
        store.alumniLastWaveAt.set(userKey, now);
        const alumniMsgs = [
          "Sudah keterima! 🎉",
          "Alumni hadir! 👋",
          "Udah punya kartu! 😎",
          "Semangat daftar! ✨",
        ];
        broadcastStageSync({
          phase: "alumni_wave",
          eventId: `alumni_${now}_${store.eventSeq++}`,
          uniqueId: uniqueIdRaw,
          nickname: nicknameRaw,
          message: alumniMsgs[Math.floor(Math.random() * alumniMsgs.length)],
        });
      }
      return blockSpam(`@${nicknameRaw} sudah diterima sebelumnya`);
    }

    // 3. Per-User Comment Cooldown (stops bursts like "aku mau jurusan ak", "aku", "ph", "bd", "aku ak"!)
    const cooldownMs = Math.max(0, config.commentCooldownSeconds) * 1000;
    if (cooldownMs > 0) {
      const lastAt = store.userLastCommentAt.get(userKey);
      if (lastAt && now - lastAt < cooldownMs) {
        const remainSec = Math.max(1, Math.ceil((cooldownMs - (now - lastAt)) / 1000));
        return blockSpam(`Cooldown @${nicknameRaw} (${remainSec}d)`);
      }
    }

    // 4. Duplicate Identical Comment Check (within 2 minutes)
    const normalizedText = normalizeForSpamCheck(commentText);
    if (normalizedText) {
      const prev = store.userLastCommentText.get(userKey);
      if (prev && prev.text === normalizedText && now - prev.at < 120_000) {
        return blockSpam(`Komen duplikat (@${nicknameRaw})`);
      }
    }

    // 5. Non-Major Filter: Strict "Only Major" mode OR tiny filler spam ("aku", "p", "aaaa")
    if (!detectedMajor) {
      if (config.onlyMajorComments) {
        return blockSpam(`Hanya jurusan (@${nicknameRaw})`);
      }
      if (!commentText || isGibberishOrTooShortNonMajor(commentText)) {
        return blockSpam(`Komen terlalu singkat/spam (@${nicknameRaw})`);
      }
    }

    // Passed all Anti-Spam checks -> record timestamp & text!
    store.userLastCommentAt.set(userKey, now);
    if (normalizedText) {
      store.userLastCommentText.set(userKey, { text: normalizedText, at: now });
    }
  }

  let selectedMajor: MajorConfig | null = null;
  let matchedKeyword: string | null = null;
  let isVip = false;
  let vipType: "prestasi" | "beasiswa" | null = null;
  let decision: RegistrationDecision = null;
  let rejectionStyle: RejectionStyle | null = null;
  let officerIndex: number | null = null;
  let officerName: string | null = null;
  let officerGender: OfficerGender | null = null;
  let pointsAwarded = 0;
  let likeCount: number | undefined;
  let giftName: string | undefined;
  let giftTier: GiftTier | null = null;
  let repeatCount: number | undefined;
  let diamonds: number | undefined;
  let quotaReachedMajorId: string | null = null;

  if (type === "comment") {
    stats.totalComments += 1;

    if (explicitMajorId) {
      selectedMajor =
        config.majors.find(
          (m) =>
            m.id.toLowerCase() === explicitMajorId.toLowerCase() ||
            m.code.toLowerCase() === explicitMajorId.toLowerCase()
        ) ?? null;
      if (selectedMajor) matchedKeyword = selectedMajor.code.toLowerCase();
    } else if (commentText) {
      const detected = detectMajorFromComment(commentText, config.majors);
      if (detected) {
        selectedMajor = detected.major;
        matchedKeyword = detected.keyword;
      }
    }

    if (!selectedMajor && commentText) {
      // Every commenter STILL spawns a 3D character! Match custom officer names OR Pak/Bu/Kak!
      const low = commentText.toLowerCase();
      const customOfficers = config.officers;

      // 1) Try matching a custom officer's distinctive name word directly (e.g. "pak budi", "bu rina")
      let chosenOfficer: OfficerProfile | null = null;
      for (const off of customOfficers) {
        const nameWords = off.name
          .toLowerCase()
          .split(/\s+/)
          .filter((w) => w.length >= 3 && !["pak", "bu", "ibu", "kak", "mas", "mbak"].includes(w));
        if (nameWords.some((w) => low.includes(w))) {
          chosenOfficer = off;
          break;
        }
      }

      // 2) Fallback to addressing by title/gender ("pak"/"bu"/"kak")
      if (!chosenOfficer) {
        if (/\b(pak|bapak|galak|galah|om|mas|bang|kumis)\b/i.test(low)) {
          chosenOfficer =
            customOfficers.find((o) => o.gender === "male") ?? customOfficers[2];
        } else if (/\b(bu|ibu|ramah|mbak|konde)\b/i.test(low)) {
          chosenOfficer =
            customOfficers.find((o) => o.gender === "female") ?? customOfficers[0];
        } else if (/\b(teliti|kacamata)\b/i.test(low)) {
          chosenOfficer = customOfficers[1];
        } else {
          chosenOfficer = customOfficers[store.eventSeq % customOfficers.length];
        }
      }

      officerIndex = chosenOfficer.index;
      officerName = `${chosenOfficer.name} ${chosenOfficer.emoji}`;
      officerGender = chosenOfficer.gender;

      decision = "rejected";
      stats.totalRejected += 1;
      pointsAwarded = 0;
      const styles: RejectionStyle[] = [
        "kick",
        "cage",
        "ufo",
        "ojol",
        "ambulance",
        "cannon",
        "gurubk",
        "lightning",
        "kinton",
      ];
      if (
        raw.forceRejectionStyle &&
        styles.includes(raw.forceRejectionStyle)
      ) {
        rejectionStyle = raw.forceRejectionStyle;
      } else {
        rejectionStyle = styles[Math.floor(Math.random() * styles.length)];
      }
    }

    if (selectedMajor) {
      const laneIdx = Math.max(
        0,
        config.majors.findIndex((m) => m.id === selectedMajor!.id)
      );
      const officer = getOfficerForLane(laneIdx, config.officers);
      officerIndex = officer.index;
      officerName = `${officer.name} ${officer.emoji}`;
      officerGender = officer.gender;

      // Save user's preferred major even if rejected so they can come back via VIP!
      store.userLastMajor.set(uniqueIdRaw.toLowerCase(), selectedMajor.id);

      const forced = raw.forceDecision;
      if (forced === "accepted" || forced === "rejected") {
        decision = forced;
      } else {
        const acceptRate = computeOfficerAcceptRate(
          officer,
          stats.officerMode,
          stats.spiritMeter
        );
        decision = Math.random() < acceptRate ? "accepted" : "rejected";
      }

      if (decision === "accepted") {
        const prev = stats.majorCounts[selectedMajor.id] ?? 0;
        const next = prev + 1;
        stats.majorCounts[selectedMajor.id] = next;
        stats.totalRegistered += 1;
        pointsAwarded = 1;
        if (!isForcedStudioTest) {
          store.acceptedUsers.add(userKey);
        }
        addSpirit(stats, 3);
        if (prev < selectedMajor.quota && next >= selectedMajor.quota) {
          quotaReachedMajorId = selectedMajor.id;
        }
      } else {
        // Rejected! Pick hilarious rejection scene (9 viral Indonesian styles!)
        stats.totalRejected += 1;
        pointsAwarded = 0;
        const styles: RejectionStyle[] = [
          "kick",
          "cage",
          "ufo",
          "ojol",
          "ambulance",
          "cannon",
          "gurubk",
          "lightning",
          "kinton",
        ];
        if (
          raw.forceRejectionStyle &&
          styles.includes(raw.forceRejectionStyle)
        ) {
          rejectionStyle = raw.forceRejectionStyle;
        } else {
          rejectionStyle = styles[Math.floor(Math.random() * styles.length)];
        }
      }
    }
  } else if (type === "like") {
    likeCount = Math.min(500, cleanPositiveInt(raw.likeCount, 5));
    stats.totalLikes += likeCount;
    addSpirit(stats, Math.max(2, Math.min(25, Math.ceil(likeCount * 1.4))));
  } else if (type === "follow") {
    // === ANTI UNFOLLOW -> RE-FOLLOW VIP ABUSE (1 AKUN = 1× FOLLOW VIP, PERSISTED!) ===
    const enforceOneFollow = config.oneFollowVipPerUser !== false;
    const followTrackKey =
      uniqueIdRaw.startsWith("tamu_") && nicknameRaw
        ? `nick:${nicknameRaw.toLowerCase()}`
        : userKey;

    if (
      enforceOneFollow &&
      !raw.forceAllowDuplicateFollow &&
      store.followedUsers.has(followTrackKey)
    ) {
      return blockSpam(
        `Duplikat Follow VIP (@${safeNickname}) — anti unfollow-follow ulang`
      );
    }

    if (!raw.forceAllowDuplicateFollow) {
      store.followedUsers.add(followTrackKey);
    }

    isVip = true;
    vipType = "prestasi";
    selectedMajor = resolveMajorForVip(store, uniqueIdRaw, explicitMajorId);
    const laneIdx = Math.max(
      0,
      config.majors.findIndex((m) => m.id === selectedMajor!.id)
    );
    const officer = getOfficerForLane(laneIdx, config.officers);
    officerIndex = officer.index;
    officerName = `${officer.name} ${officer.emoji}`;
    officerGender = officer.gender;

    stats.totalFollows += 1;
    store.userLastMajor.set(uniqueIdRaw.toLowerCase(), selectedMajor.id);
    addSpirit(stats, 12);

    // Follow no longer guarantees auto-accept! Follows still go through Officer review
    // and can hilariously be kicked, caged, cannon-blasted, chased by Guru BK, etc.!
    const forced = raw.forceDecision;
    if (forced === "accepted" || forced === "rejected") {
      decision = forced;
    } else {
      const baseRate = computeOfficerAcceptRate(
        officer,
        stats.officerMode,
        stats.spiritMeter
      );
      decision = Math.random() < baseRate ? "accepted" : "rejected";
    }

    if (decision === "accepted") {
      const prev = stats.majorCounts[selectedMajor.id] ?? 0;
      const next = prev + 1;
      stats.majorCounts[selectedMajor.id] = next;
      stats.totalRegistered += 1;
      pointsAwarded = 1;
      if (!raw.forceAllowDuplicateFollow) {
        store.acceptedUsers.add(userKey);
      }
      if (prev < selectedMajor.quota && next >= selectedMajor.quota) {
        quotaReachedMajorId = selectedMajor.id;
      }
    } else {
      stats.totalRejected += 1;
      pointsAwarded = 0;
      const styles: RejectionStyle[] = [
        "kick",
        "cage",
        "ufo",
        "ojol",
        "ambulance",
        "cannon",
        "gurubk",
        "lightning",
        "kinton",
      ];
      if (raw.forceRejectionStyle && styles.includes(raw.forceRejectionStyle)) {
        rejectionStyle = raw.forceRejectionStyle;
      } else {
        rejectionStyle = styles[Math.floor(Math.random() * styles.length)];
      }
    }
  } else if (type === "gift") {
    isVip = true;
    vipType = "beasiswa";
    decision = "accepted";
    giftName = cleanField(raw.giftName) || "Mawar Emas";
    repeatCount = Math.min(999, cleanPositiveInt(raw.repeatCount, 1));
    diamonds = Math.min(100000, cleanPositiveInt(raw.diamonds, 1));
    const totalCoins = diamonds * repeatCount;
    giftTier =
      raw.forceGiftTier === "small" ||
      raw.forceGiftTier === "medium" ||
      raw.forceGiftTier === "whale"
        ? raw.forceGiftTier
        : totalCoins >= 100
          ? "whale"
          : totalCoins >= 10
            ? "medium"
            : "small";
    selectedMajor = resolveMajorForVip(store, uniqueIdRaw, explicitMajorId);
    const prev = stats.majorCounts[selectedMajor.id] ?? 0;
    const bonusPoints = giftTier === "whale" ? 5 : giftTier === "medium" ? 2 : 1;
    const next = prev + bonusPoints;
    stats.majorCounts[selectedMajor.id] = next;
    stats.totalGifts += repeatCount;
    stats.totalRegistered += bonusPoints;
    pointsAwarded = bonusPoints;
    store.userLastMajor.set(uniqueIdRaw.toLowerCase(), selectedMajor.id);
    addSpirit(
      stats,
      giftTier === "whale"
        ? 45
        : Math.min(35, 12 + Math.floor(totalCoins / 4))
    );
    if (prev < selectedMajor.quota && next >= selectedMajor.quota) {
      quotaReachedMajorId = selectedMajor.id;
    }
  }

  stats.leaderMajorId = recomputeLeader(stats, config.majors);

  const event: SpmbEvent = {
    id: `evt_${Date.now()}_${store.eventSeq++}`,
    type,
    uniqueId: uniqueIdRaw,
    nickname: safeNickname,
    avatarUrl,
    comment: commentText || undefined,
    majorId: selectedMajor?.id ?? null,
    majorCode: selectedMajor?.code ?? null,
    majorName: selectedMajor?.name ?? null,
    majorColor: selectedMajor?.color ?? null,
    matchedKeyword,
    isVip,
    vipType,
    decision,
    rejectionStyle,
    officerIndex,
    officerName,
    officerGender,
    pointsAwarded,
    likeCount,
    giftName,
    giftTier,
    repeatCount,
    diamonds,
    quotaReachedMajorId,
    timestamp: Date.now(),
  };

  if (event.majorId) enqueueApplicant(store.lineup, event);
  stats.recentLogs = [event, ...stats.recentLogs].slice(0, MAX_LOGS);
  scheduleSaveSession(store);

  const snapshotStats: SessionStats = {
    ...stats,
    majorCounts: { ...stats.majorCounts },
    recentLogs: [...stats.recentLogs],
  };

  if (!batch) broadcast({
    kind: "event",
    data: { event, stats: snapshotStats },
  });

  return { event, stats: snapshotStats };
}

// Studio and OBS share a wave. A disconnected surface cannot stall the other one.
export function pollLineup(screen:"studio"|"overlay", completed?:string, shown?:string[], paused=false) {
  const store=getStore();
  const {lineup:line,screens}=store;
  const now=Date.now();
  for(const [id,entry] of screens) if(now-entry.last>8000) screens.delete(id);
  const client=screens.get(screen) ?? {last:now};
  client.last=now;
  screens.set(screen,client);
  if (line.current && completed===line.current.id && Array.isArray(shown)) {
    client.wave=completed;
    client.shown=shown;
  }
  if (line.current && [...screens.values()].every(c=>c.wave===line.current?.id)) {
    const verified=line.current.members.filter(e=>[...screens.values()].every(c=>c.shown?.includes(e.id)));
    finishWave(line,verified.map(e=>e.id));
    scheduleSaveSession(store);
  }
  if (!paused && !line.current && line.waiting.length) {
    planWave(line);
    scheduleSaveSession(store);
  }
  return {total:line.seen.length+line.waiting.length,shown:line.seen.length,pending:line.waiting.length,
    wave:line.current && client.wave!==line.current.id ? line.current : null};
}

export function lineupReport() {
  const {seen,waiting}=getStore().lineup;
  return {shown:seen,pending:waiting.map(({id,uniqueId,nickname})=>({id,uniqueId,nickname}))};
}

// One bounded load test, using the same scoring and persistent queue as live events.
export function viralDemo(){
  const store=getStore();
  if(store.lineup.waiting.some(e=>e.uniqueId.startsWith("viral_")))return 0;
  const run=Date.now();
  const actions: RejectionStyle[] = ["gurubk", "lightning", "cannon", "kick", "cage", "ojol", "ambulance", "kinton", "ufo"];
  let rejected=0;
  let count=0;
  for(let i=0;i<165;i++){
    const major=store.config.majors[i%store.config.majors.length];
    const gift=i%49===0;
    const sample=generateDemoPayload(store.config.majors,gift?"gift":"comment",major.id,"whale");
    const result=ingestTikTokEvent({...sample,majorId:major.id,
      nickname:sample.nickname.split(" ")[0]+" "+String(i+1).padStart(3,"0"),
      uniqueId:"viral_"+run+"_"+i,
      forceDecision:!gift && i%5===1 ? "rejected":"accepted",
      forceRejectionStyle:!gift && i%5===1 ? actions[rejected++ % actions.length] : undefined
    } as IncomingTikTokPayload,true);
    if(result.event?.majorId) count++;
  }
  scheduleSaveSession(store,true);
  broadcast({kind:"stats",data:{stats:getSnapshot().stats}});
  return count;
}
