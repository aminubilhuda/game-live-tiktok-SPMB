import { buildDemoAvatarDataUri } from "./avatar";
import type { MajorConfig } from "./types";

const DEMO_USERS = [
  { uniqueId: "nabila.tuban", nickname: "Nabila Putri", bg: "#38bdf8", shirt: "#2563eb", hair: "#1e293b", skin: "#ffdfc4", female: true },
  { uniqueId: "rafi_pratama09", nickname: "Rafi Pratama", bg: "#fbbf24", shirt: "#d97706", hair: "#0f172a", skin: "#f7cfa9", female: false },
  { uniqueId: "aisyah.zahra", nickname: "Aisyah Zahra", bg: "#fb7185", shirt: "#e11d48", hair: "#3b2314", skin: "#fad7bc", female: true },
  { uniqueId: "dimas.kurniawan", nickname: "Dimas Kurniawan", bg: "#a78bfa", shirt: "#7c3aed", hair: "#1e293b", skin: "#ebba8e", female: false },
  { uniqueId: "siti_rahmawati", nickname: "Siti Rahma", bg: "#34d399", shirt: "#059669", hair: "#0f172a", skin: "#ffdfc4", female: true },
  { uniqueId: "fajar_nugroho", nickname: "Fajar Nugroho", bg: "#60a5fa", shirt: "#1d4ed8", hair: "#451a03", skin: "#f7cfa9", female: false },
  { uniqueId: "cinta.amelia", nickname: "Cinta Amelia", bg: "#f472b6", shirt: "#db2777", hair: "#3b2314", skin: "#fad7bc", female: true },
  { uniqueId: "bagas_satria", nickname: "Bagas Satria", bg: "#f59e0b", shirt: "#b45309", hair: "#1e293b", skin: "#ebba8e", female: false },
  { uniqueId: "putri_ayu99", nickname: "Putri Ayu", bg: "#c084fc", shirt: "#9333ea", hair: "#0f172a", skin: "#ffdfc4", female: true },
  { uniqueId: "rizky_hidayat", nickname: "Rizky Hidayat", bg: "#2dd4bf", shirt: "#0d9488", hair: "#1e293b", skin: "#f7cfa9", female: false },
  { uniqueId: "devi.lestari", nickname: "Devi Lestari", bg: "#fda4af", shirt: "#e11d48", hair: "#3b2314", skin: "#fad7bc", female: true },
  { uniqueId: "aldi_setiawan", nickname: "Aldi Setiawan", bg: "#818cf8", shirt: "#4f46e5", hair: "#0f172a", skin: "#ebba8e", female: false },
  { uniqueId: "syifa.maulida", nickname: "Syifa Maulida", bg: "#6ee7b7", shirt: "#059669", hair: "#1e293b", skin: "#ffdfc4", female: true },
  { uniqueId: "bima.sakti26", nickname: "Bima Sakti", bg: "#f97316", shirt: "#c2410c", hair: "#3b2314", skin: "#f7cfa9", female: false },
  { uniqueId: "nadia_khairani", nickname: "Nadia Khairani", bg: "#38bdf8", shirt: "#0284c7", hair: "#0f172a", skin: "#fad7bc", female: true },
  { uniqueId: "hendra.wijaya", nickname: "Hendra Wijaya", bg: "#a3e635", shirt: "#4d7c0f", hair: "#1e293b", skin: "#ebba8e", female: false },
].map((u) => ({
  uniqueId: u.uniqueId,
  nickname: u.nickname,
  avatarUrl: buildDemoAvatarDataUri(u.nickname, u.bg, u.shirt, u.hair, u.skin, u.female),
}));

const DEMO_GIFTS = [
  { giftName: "Mawar", diamonds: 1 },
  { giftName: "TikTok", diamonds: 1 },
  { giftName: "Finger Heart", diamonds: 5 },
  { giftName: "Donat Emas", diamonds: 30 },
  { giftName: "Topi Wisuda", diamonds: 75 },
  { giftName: "Helikopter Sultan", diamonds: 199 },
];

const COMMENT_TEMPLATES = [
  (kw: string) => `Daftar ${kw} kak!`,
  (kw: string) => `Gas pilih ${kw} buat 2026`,
  (kw: string) => `Bismillah masuk ${kw}`,
  (kw: string) => `Aku mau jurusan ${kw} min!`,
  (kw: string) => `${kw} menyalaa!`,
  (kw: string) => `Otw daftar ${kw} nih`,
];

const UNMATCHED_COMMENTS = [
  "Halo min, semangat live-nya!",
  "Keren banget sekolahnya!",
  "Tuban hadir kak!",
  "Pendaftaran sampai kapan min?",
];

let demoUserCursor = 0;

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function nextDemoUser() {
  const user = DEMO_USERS[demoUserCursor % DEMO_USERS.length];
  demoUserCursor += 1;
  return user;
}

export function generateDemoPayload(
  majors: MajorConfig[],
  forcedType?: "comment" | "like" | "follow" | "gift",
  forcedMajorId?: string,
  forcedGiftTier?: "small" | "medium" | "whale"
) {
  const user = forcedType === "follow" ? nextDemoUser() : pick(DEMO_USERS);
  let type = forcedType;

  if (!type) {
    const r = Math.random();
    if (r < 0.62) type = "comment";
    else if (r < 0.82) type = "like";
    else if (r < 0.93) type = "follow";
    else type = "gift";
  }

  if (type === "like") {
    return {
      type: "like",
      uniqueId: user.uniqueId,
      nickname: user.nickname,
      avatarUrl: user.avatarUrl,
      likeCount: Math.floor(Math.random() * 14) + 3,
    };
  }

  if (type === "follow") {
    return {
      type: "follow",
      uniqueId: user.uniqueId,
      nickname: user.nickname,
      avatarUrl: user.avatarUrl,
      majorId: forcedMajorId,
    };
  }

  if (type === "gift") {
    const gift =
      forcedGiftTier === "small"
        ? { giftName: "Mawar", diamonds: 1 }
        : forcedGiftTier === "medium"
          ? { giftName: "Donat Emas", diamonds: 30 }
          : forcedGiftTier === "whale"
            ? { giftName: "Helikopter Sultan", diamonds: 199 }
            : pick(DEMO_GIFTS);
    return {
      type: "gift",
      uniqueId: user.uniqueId,
      nickname: user.nickname,
      avatarUrl: user.avatarUrl,
      giftName: gift.giftName,
      repeatCount: 1,
      diamonds: gift.diamonds,
      majorId: forcedMajorId,
      ...(forcedGiftTier ? { forceGiftTier: forcedGiftTier } : {}),
    };
  }

  // Comment
  if (!forcedMajorId && Math.random() < 0.1) {
    return {
      type: "comment",
      uniqueId: user.uniqueId,
      nickname: user.nickname,
      avatarUrl: user.avatarUrl,
      comment: pick(UNMATCHED_COMMENTS),
    };
  }

  const targetMajor =
    (forcedMajorId && majors.find((m) => m.id === forcedMajorId)) ||
    pick(majors);
  const kw =
    targetMajor.keywords.length > 0
      ? pick(targetMajor.keywords)
      : targetMajor.code;
  const comment = pick(COMMENT_TEMPLATES)(kw.toUpperCase());

  return {
    type: "comment",
    uniqueId: user.uniqueId,
    nickname: user.nickname,
    avatarUrl: user.avatarUrl,
    comment,
  };
}
