import type { OfficerProfile, SchoolConfig } from "./types";

export const OFFICER_PROFILES: OfficerProfile[] = [
  {
    index: 0,
    name: "Bu Ramah",
    emoji: "😊",
    gender: "female",
    shirtColor: "#059669",
    personality:
      "Ramah banget, keibuan, hangat, gemes, suka nyemangatin penonton tapi tetap asyik diajak bercanda santai.",
    baseAcceptRate: 0.8,
    laneIndices: [0, 1],
  },
  {
    index: 1,
    name: "Kak Teliti",
    emoji: "🧐",
    gender: "neutral",
    shirtColor: "#1d4ed8",
    personality:
      "Super perfeksionis, detail banget, suka ngecek berkas dan aturan sampai hal receh tapi dengan gaya kocak dan santai.",
    baseAcceptRate: 0.65,
    laneIndices: [2],
  },
  {
    index: 2,
    name: "Pak Galak",
    emoji: "😡",
    gender: "male",
    shirtColor: "#be123c",
    personality:
      "Galak-galak lucu, posesif sama jabatan meja loket, gampang nyolot kocak tapi aslinya receh dan akrab sama anak muda.",
    baseAcceptRate: 0.45,
    laneIndices: [3, 4],
  },
];

export function getOfficerForLane(
  laneIndex: number,
  officers: OfficerProfile[] = OFFICER_PROFILES
): OfficerProfile {
  const list = officers && officers.length >= 3 ? officers : OFFICER_PROFILES;
  return (
    list.find((o) => o.laneIndices.includes(laneIndex)) ??
    list[1] ??
    OFFICER_PROFILES[1]
  );
}

export function computeOfficerAcceptRate(
  officer: OfficerProfile,
  mode: "normal" | "galak" | "baik",
  spiritMeter: number
): number {
  if (mode === "baik") return 1;
  const moodBonus = (Math.max(0, Math.min(100, spiritMeter)) / 100) * 0.18;
  if (mode === "galak") {
    return Math.min(0.55, Math.max(0.15, officer.baseAcceptRate * 0.45 + moodBonus * 0.4));
  }
  return Math.min(0.96, Math.max(0.25, officer.baseAcceptRate + moodBonus));
}

export const DEFAULT_AI_SYSTEM_PROMPT = `DATA RESMI SMK ABDI NEGARA TUBAN (SPMB 2026):
- Nama Sekolah: SMK Abdi Negara Tuban
- Website Pendaftaran Resmi: spmb.smkabdinegaratuban.sch.id
- Akun TikTok Resmi: @smkabdinegaratuban
- 5 Konsentrasi Keahlian / Jurusan Unggulan:
  1. BD (Bisnis Digital): pemasaran digital, konten kreator, e-commerce, bisnis online.
  2. AK (Akuntansi): keuangan, pembukuan, perpajakan, akuntansi komputer.
  3. PH (Perhotelan): perhotelan, pariwisata, front office, housekeeping, food & beverage.
  4. RPL (Rekayasa Perangkat Lunak): coding, pembuatan website, aplikasi mobile, game, dan IT.
  5. FARMASI / LPKKK (Layanan Penunjang Kefarmasian Klinis & Komunitas): kefarmasian, apotek, kesehatan, pelayanan obat.
- Pendaftaran: Sudah dibuka untuk SPMB 2026! Daftar online melalui website spmb.smkabdinegaratuban.sch.id atau datang langsung ke sekretariat panitia SPMB SMK Abdi Negara Tuban.
- Syarat Umum: Lulusan SMP/MTs/sederajat, menyiapkan berkas KK, Akta Kelahiran, dan rapor/SKL.
- Beasiswa & Prestasi: Tersedia jalur prestasi akademik/non-akademik dan jalur beasiswa untuk siswa berprestasi.
- Gaya Jawab: Pakai bahasa obrolan santai sehari-hari (non-baku), kocak, ceplas-ceplos, dan boleh nge-roasting santai penonton (1–2 kalimat lepas biar bisa bercanda seru, bukan kaku). JANGAN sering memulai kalimat dengan "Wah", "Waduh", "Wih", atau "Aduh". Kalau penonton ngetik singkat banget/malas (cuma "ak", "bd", "rpl"), ledek dengan lucu soal malas ngetik. Kalau penonton bercanda atau tanya hal nyeleneh (misal "pak seblak ada?"), ikutin candaannya lalu arahkan ke jurusan terkait atau website resmi.`;

export const DEFAULT_BLOCKED_WORDS: string[] = [
  "pantat",
  "bokong",
  "kontol",
  "memek",
  "ngentot",
  "anjing",
  "bangsat",
  "bajingan",
  "jancok",
  "jancuk",
  "pukimak",
  "pantek",
  "goblok",
  "tolol",
  "bacot",
  "bokep",
  "colmek",
  "sange",
  "lonte",
  "judol",
  "judi",
  "togel",
  "slot gacor",
  "gacor77",
  "maxwin",
  "http://",
  "https://",
  "wa.me",
  "bit.ly",
];

export const DEFAULT_SCHOOL_CONFIG: SchoolConfig = {
  schoolName: "SMK Abdi Negara Tuban",
  boardTitle: "SPMB 2026 — 5 JALUR JURUSAN",
  tiktokHandle: "smkabdinegaratuban",
  schoolWebsite: "spmb.smkabdinegaratuban.sch.id",
  showQrCode: true,
  sceneTheme: "day",
  autoPromoEnabled: true,
  autoPromoIntervalMinutes: 4,
  autoPromoText:
    "Eh gaes, yang di game ini simulasi seru-seruan ya! Buat kamu yang mau daftar asli ke {schoolName}, langsung scan QR di layar, buka {website}, atau klik link di bio!",
  aiEnabled: true,
  aiProvider: "auto",
  groqApiKey: "",
  groqModel: "llama-3.3-70b-versatile",
  geminiApiKey: "",
  geminiModel: "gemini-flash-lite-latest",
  geminiTtsModel: "gemini-2.5-flash-preview-tts",
  aiSystemPrompt: DEFAULT_AI_SYSTEM_PROMPT,
  spamProtectionEnabled: true,
  commentCooldownSeconds: 25,
  oneAcceptedPerUser: true,
  oneFollowVipPerUser: true,
  onlyMajorComments: false,
  blockedWords: [...DEFAULT_BLOCKED_WORDS],
  officers: OFFICER_PROFILES.map((o) => ({
    ...o,
    laneIndices: [...o.laneIndices],
  })),
  majors: [
    {
      id: "bd",
      code: "BD",
      name: "Bisnis Digital",
      color: "#2563eb",
      keywords: ["bd", "bisnis", "digital", "bisdig", "marketing", "1"],
      quota: 50,
    },
    {
      id: "ak",
      code: "AK",
      name: "Akuntansi",
      color: "#d97706",
      keywords: ["ak", "akl", "akuntansi", "keuangan", "2"],
      quota: 50,
    },
    {
      id: "ph",
      code: "PH",
      name: "Perhotelan",
      color: "#e11d48",
      keywords: ["ph", "hotel", "perhotelan", "pariwisata", "3"],
      quota: 50,
    },
    {
      id: "rpl",
      code: "RPL",
      name: "Rekayasa Perangkat Lunak",
      color: "#7c3aed",
      keywords: ["rpl", "pplg", "coding", "software", "4"],
      quota: 50,
    },
    {
      id: "farmasi",
      code: "FARMASI",
      name: "Layanan Penunjang Kefarmasian Klinis & Komunitas",
      color: "#059669",
      keywords: ["farmasi", "kefarmasian", "lpkk", "lpkkk", "apotek", "obat", "5"],
      quota: 50,
    },
  ],
};

export function cloneDefaultConfig(): SchoolConfig {
  return {
    ...DEFAULT_SCHOOL_CONFIG,
    blockedWords: [...DEFAULT_SCHOOL_CONFIG.blockedWords],
    officers: DEFAULT_SCHOOL_CONFIG.officers.map((o) => ({
      ...o,
      laneIndices: [...o.laneIndices],
    })),
    majors: DEFAULT_SCHOOL_CONFIG.majors.map((m) => ({
      ...m,
      keywords: [...m.keywords],
    })),
  };
}
