import type { OfficerProfile, SchoolConfig } from "./types";

export const OFFICER_PROFILES: OfficerProfile[] = [
  {
    index: 0,
    name: "Bu Ramah",
    emoji: "😊",
    baseAcceptRate: 0.8,
    laneIndices: [0, 1],
  },
  {
    index: 1,
    name: "Kak Teliti",
    emoji: "🧐",
    baseAcceptRate: 0.65,
    laneIndices: [2],
  },
  {
    index: 2,
    name: "Pak Galak",
    emoji: "😡",
    baseAcceptRate: 0.45,
    laneIndices: [3, 4],
  },
];

export function getOfficerForLane(laneIndex: number): OfficerProfile {
  return (
    OFFICER_PROFILES.find((o) => o.laneIndices.includes(laneIndex)) ??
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

export const DEFAULT_SCHOOL_CONFIG: SchoolConfig = {
  schoolName: "SMK Abdi Negara Tuban",
  boardTitle: "SPMB 2026 — 5 JALUR JURUSAN",
  tiktokHandle: "smkabdinegaratuban",
  schoolWebsite: "spmb.smkabdinegaratuban.sch.id",
  aiEnabled: true,
  geminiApiKey: "",
  geminiModel: "gemini-2.5-flash",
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
    majors: DEFAULT_SCHOOL_CONFIG.majors.map((m) => ({
      ...m,
      keywords: [...m.keywords],
    })),
  };
}
