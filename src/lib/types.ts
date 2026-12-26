export interface MajorConfig {
  id: string;
  code: string;
  name: string;
  color: string;
  keywords: string[];
  quota: number;
}

export type AiProviderMode = "auto" | "groq" | "gemini";

export type SceneTheme = "day" | "sunset" | "night" | "rain";

export type CameraPreset = "auto" | "wide" | "officer" | "crowd";

export type GiftTier = "small" | "medium" | "whale";

export interface SchoolConfig {
  schoolName: string;
  boardTitle: string;
  tiktokHandle: string;
  schoolWebsite: string;
  tiktokSafeMode?: boolean;
  showQrCode: boolean;
  sceneTheme: SceneTheme;
  autoPromoEnabled: boolean;
  autoPromoIntervalMinutes: number;
  autoPromoText: string;
  aiEnabled: boolean;
  aiProvider: AiProviderMode;
  groqApiKey: string;
  groqModel: string;
  geminiApiKey: string;
  geminiModel: string;
  geminiTtsModel?: string;
  aiSystemPrompt: string;
  spamProtectionEnabled: boolean;
  commentCooldownSeconds: number;
  oneAcceptedPerUser: boolean;
  oneFollowVipPerUser?: boolean;
  onlyMajorComments: boolean;
  blockedWords: string[];
  officers: OfficerProfile[];
  majors: MajorConfig[];
}

export type TikTokEventType = "comment" | "like" | "follow" | "gift";

export type VipLaneType = "prestasi" | "beasiswa" | null;

export type OfficerMode = "normal" | "galak" | "baik";

export type RegistrationDecision = "accepted" | "rejected" | null;

export type RejectionStyle =
  | "kick"
  | "cage"
  | "ufo"
  | "ojol"
  | "ambulance"
  | "cannon"
  | "gurubk"
  | "lightning"
  | "kinton";

export type OfficerGender = "female" | "male" | "neutral";

export interface OfficerProfile {
  index: number;
  name: string;
  emoji: string;
  gender: OfficerGender;
  shirtColor: string;
  personality: string;
  baseAcceptRate: number; // 0..1
  laneIndices: number[];
}

export interface SpmbEvent {
  id: string;
  type: TikTokEventType;
  uniqueId: string;
  nickname: string;
  avatarUrl?: string;
  comment?: string;
  majorId: string | null;
  majorCode?: string | null;
  majorName?: string | null;
  majorColor?: string | null;
  matchedKeyword?: string | null;
  isVip: boolean;
  vipType: VipLaneType;
  decision: RegistrationDecision;
  rejectionStyle?: RejectionStyle | null;
  officerIndex?: number | null;
  officerName?: string | null;
  officerGender?: OfficerGender | null;
  pointsAwarded: number;
  likeCount?: number;
  giftName?: string;
  giftTier?: GiftTier | null;
  repeatCount?: number;
  diamonds?: number;
  quotaReachedMajorId?: string | null;
  timestamp: number;
}

export interface SessionStats {
  totalRegistered: number;
  totalRejected: number;
  totalComments: number;
  totalLikes: number;
  totalFollows: number;
  totalGifts: number;
  spiritMeter: number; // 0 - 100
  spiritLevel: number; // increments every 100 spirit
  officerMode: OfficerMode;
  majorCounts: Record<string, number>;
  leaderMajorId: string | null;
  blockedSpamCount: number;
  lastBlockedReason: string | null;
  recentLogs: SpmbEvent[];
}

export interface SseSnapshot {
  config: SchoolConfig;
  stats: SessionStats;
  serverTime: number;
}

export interface StageSyncPayload {
  phase:
    | "start_viewer"
    | "show_reply"
    | "ai_done"
    | "admin_speak"
    | "admin_done"
    | "set_paused"
    | "set_camera"
    | "alumni_wave"
    | "reload_overlay";
  eventId: string;
  reply?: string;
  source?: string;
  message?: string;
  voice?: OfficerGender;
  variant?: "admin" | "promo";
  paused?: boolean;
  cameraPreset?: CameraPreset;
  uniqueId?: string;
  nickname?: string;
}

export type SsePayload =
  | { kind: "snapshot"; data: SseSnapshot }
  | { kind: "event"; data: { event: SpmbEvent; stats: SessionStats } }
  | { kind: "config"; data: { config: SchoolConfig; stats: SessionStats } }
  | { kind: "stats"; data: { stats: SessionStats } }
  | { kind: "reset"; data: { stats: SessionStats } }
  | { kind: "stage_sync"; data: StageSyncPayload };

export interface IncomingTikTokPayload {
  type?: string;
  event?: string;
  uniqueId?: string;
  nickname?: string;
  avatarUrl?: string;
  profilePictureUrl?: string;
  user?: string;
  comment?: string;
  text?: string;
  likeCount?: number | string;
  giftName?: string;
  repeatCount?: number | string;
  diamonds?: number | string;
  majorId?: string;
  forceDecision?: "accepted" | "rejected";
  forceRejectionStyle?: RejectionStyle;
  forceGiftTier?: GiftTier;
  forceAllowDuplicateFollow?: boolean;
  source?: string;
}
