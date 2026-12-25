import type { MajorConfig } from "./types";

const DEMO_USERS = [
  { uniqueId: "nabila.tuban", nickname: "Nabila Putri" },
  { uniqueId: "rafi_pratama09", nickname: "Rafi Pratama" },
  { uniqueId: "aisyah.zahra", nickname: "Aisyah Zahra" },
  { uniqueId: "dimas.kurniawan", nickname: "Dimas Kurniawan" },
  { uniqueId: "siti_rahmawati", nickname: "Siti Rahma" },
  { uniqueId: "fajar_nugroho", nickname: "Fajar Nugroho" },
  { uniqueId: "cinta.amelia", nickname: "Cinta Amelia" },
  { uniqueId: "bagas_satria", nickname: "Bagas Satria" },
  { uniqueId: "putri_ayu99", nickname: "Putri Ayu" },
  { uniqueId: "rizky_hidayat", nickname: "Rizky Hidayat" },
  { uniqueId: "devi.lestari", nickname: "Devi Lestari" },
  { uniqueId: "aldi_setiawan", nickname: "Aldi Setiawan" },
  { uniqueId: "syifa.maulida", nickname: "Syifa Maulida" },
  { uniqueId: "bima.sakti26", nickname: "Bima Sakti" },
  { uniqueId: "nadia_khairani", nickname: "Nadia Khairani" },
  { uniqueId: "hendra.wijaya", nickname: "Hendra Wijaya" },
];

const DEMO_GIFTS = [
  { giftName: "Mawar", diamonds: 1 },
  { giftName: "TikTok", diamonds: 1 },
  { giftName: "Finger Heart", diamonds: 5 },
  { giftName: "Donat Emas", diamonds: 30 },
  { giftName: "Topi Wisuda", diamonds: 99 },
  { giftName: "Piala Bintang", diamonds: 199 },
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

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function generateDemoPayload(
  majors: MajorConfig[],
  forcedType?: "comment" | "like" | "follow" | "gift",
  forcedMajorId?: string
) {
  const user = pick(DEMO_USERS);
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
      likeCount: Math.floor(Math.random() * 14) + 3,
    };
  }

  if (type === "follow") {
    return {
      type: "follow",
      uniqueId: user.uniqueId,
      nickname: user.nickname,
      majorId: forcedMajorId,
    };
  }

  if (type === "gift") {
    const gift = pick(DEMO_GIFTS);
    return {
      type: "gift",
      uniqueId: user.uniqueId,
      nickname: user.nickname,
      giftName: gift.giftName,
      repeatCount: 1,
      diamonds: gift.diamonds,
      majorId: forcedMajorId,
    };
  }

  // Comment
  if (!forcedMajorId && Math.random() < 0.1) {
    return {
      type: "comment",
      uniqueId: user.uniqueId,
      nickname: user.nickname,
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
    comment,
  };
}
