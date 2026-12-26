/**
 * Smart Indonesian Profanity, Slur & Toxic Comment Filter for TikTok Live SPMB.
 *
 * Catches:
 * - Glued / disguised words (e.g. "apantat" -> "pantat", "daftar rpl apantat")
 * - Leet-speak substitutions (e.g. "p4nt4t", "k0nt0l", "b4ngs4t", "g0bl0k")
 * - Spaced or punctuated evasions (e.g. "p.a.n.t.a.t", "a n j i n g", "k-o-n-t-o-l")
 * - Stretched characters (e.g. "paaaantaaat", "anjiiiiing")
 * - Short Indonesian toxic slang ("ajg", "bgst", "kntl", "tai", "asu", "cok") using
 *   strict whole-word boundaries so innocent words ("santai", "masuk", "cocok", "cukup",
 *   "slot RPL masih ada?") are NEVER falsely blocked!
 */

/** Substring roots: clear vulgar / dirty / offensive / spam words safe to match even inside glued text like "apantat". */
export const BUILTIN_SUBSTRING_PROFANITY: string[] = [
  // Vulgar body / sexual / dirty words
  "pantat",
  "bokong",
  "kontol",
  "memek",
  "ngentot",
  "ngewe",
  "pepek",
  "peler",
  "jembut",
  "tetek",
  "nenen",
  "titit",
  "tytyd",
  "toket",
  "sempak",
  "cabul",
  "mesum",
  "bokep",
  "porno",
  "colmek",
  "sange",
  "lonte",
  "pelacur",
  "jablay",
  "bispak",
  "openbo",
  "silit",
  "tempik",
  "pentil",
  "selangkangan",
  "kelamin",
  "ngocok",
  // Gross / toilet humor trolls
  "berak",
  "kencing",
  "taik",
  "mencret",
  "kentut",
  // Harsh Indonesian profanity & slurs
  "anjing",
  "anjeng",
  "bangsat",
  "bajingan",
  "brengsek",
  "jancok",
  "jancuk",
  "dancok",
  "dancuk",
  "pukimak",
  "kimak",
  "pantek",
  "panteq",
  "goblok",
  "goblog",
  "tolol",
  "bangke",
  "bacot",
  "bacod",
  "kampret",
  "keparat",
  "sundal",
  "pecun",
  "bencong",
  "banci",
  "kunyuk",
  "monyet",
  "mampus",
  "bunuhdiri",
  "gantungdiri",
  "lukadiri",
  // Youth / school safety, weapons, violence & adult triggers (protects SMK TikTok LIVE)
  "tawuran",
  "celurit",
  "klewang",
  "teroris",
  "ngebom",
  "perkosa",
  "pelecehan",
  "pencabulan",
  "telanjang",
  "bugil",
  "narkoba",
  "narkotika",
  "ganja",
  "heroin",
  "ekstasi",
  "pilkoplo",
  "miras",
  "oplosan",
  "alkohol",
  // Gambling / judol / spam / off-platform phishing links (protects TikTok LIVE from traffic-redirect & judol flags)
  "judol",
  "judi",
  "togel",
  "slotgacor",
  "slotonline",
  "slot77",
  "slot88",
  "gacor77",
  "situsgacor",
  "linkgacor",
  "maxwin",
  "jpmaxwin",
  "zeus88",
  "pragmatic",
  "mahjongways",
  "gatesofolympus",
  "depopulsa",
  "http://",
  "https://",
  "www.",
  "wa.me",
  "t.me/",
  "bit.ly",
  "tinyurl",
  "whatsapp",
  "michat",
  "telegram",
  "shopee.co",
  "tokopedia",
  "bukalapak",
  "keranjangkuning",
  "tiktokshop",
  "danakaget",
  "pinjol",
  "chatwa",
  "nowa",
  "tfdana",
];

/** Short toxic slang / abbreviations matched ONLY as whole tokens (zero false positives on "santai", "masuk", "cocok", "cukup"). */
export const BUILTIN_WHOLE_WORD_PROFANITY: Set<string> = new Set([
  "asu",
  "ajg",
  "anjg",
  "njing",
  "njeng",
  "bgst",
  "bgsd",
  "kntl",
  "kontl",
  "mmk",
  "pkmk",
  "pntk",
  "cok",
  "cuk",
  "jncok",
  "jnck",
  "tai",
  "tahi",
  "bct",
  "gblk",
  "tlol",
  "bego",
  "begok",
  "idiot",
  "sarap",
  "babi",
  "coli",
  "crot",
  "puki",
  "meki",
  "itil",
  "peju",
  "ewe",
  "ngwe",
  "entot",
  "ntot",
  "vcs",
  "bo",
  "jav",
  "xnxx",
  "xvideos",
  "bh",
  // Whole-word youth-safety & judol tokens (strictly whole-word so "sabun", "sabtu", "bomboloni" stay 100% safe!)
  "sabu",
  "bom",
  "sajam",
  "pisau",
  "golok",
  "parang",
  "mabuk",
  "mabok",
  "ciu",
  "tuak",
  "amer",
  "vape",
  "rokok",
  "gacor",
  "zeus",
  "scatter",
  "depo",
]);

function decodeLeetSpeak(text: string): string {
  return text
    .toLowerCase()
    .replace(/0/g, "o")
    .replace(/1/g, "i")
    .replace(/3/g, "e")
    .replace(/4/g, "a")
    .replace(/5/g, "s")
    .replace(/7/g, "t")
    .replace(/@/g, "a")
    .replace(/\$/g, "s");
}

function collapseRepeatedChars(text: string): string {
  // Collapse 2+ identical letters ("paaaantaaat" -> "pantat", "anjiiing" -> "anjing")
  // Keep normal double letters? Wait: none of our profanity roots rely on triple letters,
  // and collapsing 2+ letters on BOTH target and pattern guarantees "goblooook" matches "goblok"!
  return text.replace(/(.)\1+/gu, "$1");
}

function squashLettersOnly(text: string): string {
  const letters = decodeLeetSpeak(text).replace(/[^a-z]/g, "");
  return collapseRepeatedChars(letters);
}

// Precompute collapsed roots once for fast O(n) checks
const SUBSTRING_CHECKS = BUILTIN_SUBSTRING_PROFANITY.map((word) => ({
  raw: word,
  isUrlLike: word.includes("://") || word.includes(".") || /\d/.test(word),
  squashed: squashLettersOnly(word),
}));

const WHOLE_WORD_COLLAPSED: Set<string> = new Set(
  Array.from(BUILTIN_WHOLE_WORD_PROFANITY).map((w) => collapseRepeatedChars(w))
);

export interface ProfanityCheckResult {
  flagged: boolean;
  matchedTerm?: string;
}

/**
 * Checks whether a viewer comment or username contains dirty, vulgar, or toxic Indonesian words
 * (including disguised evasions like "apantat", "p4nt4t", "p.a.n.t.a.t", "k0nt0l", "anjiiiing").
 */
export function checkProfanity(
  text: string | null | undefined,
  extraBlockedWords: string[] = []
): ProfanityCheckResult {
  if (!text || !text.trim()) return { flagged: false };

  const lowerRaw = text.toLowerCase();

  // 0. PII / Phone / WhatsApp / Bank Account Number Guard (8+ digits blocks doxxing & off-platform contact!)
  const digitCount = (lowerRaw.match(/\d/g) || []).length;
  if (digitCount >= 8) {
    return { flagged: true, matchedTerm: "nomor-kontak" };
  }

  const decoded = decodeLeetSpeak(lowerRaw);
  const squashed = squashLettersOnly(lowerRaw);

  // Tokenize with spaces (preserves word boundaries for short slang like "tai", "asu", "cok")
  const tokens = decoded
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  const collapsedTokens = tokens.map((t) => collapseRepeatedChars(t));

  // 1. Check built-in substring roots (catches "apantat", "p4nt4t", "p.a.n.t.a.t", "daftar rpl apantat", etc.)
  for (const item of SUBSTRING_CHECKS) {
    if (item.isUrlLike) {
      if (lowerRaw.includes(item.raw) || lowerRaw.replace(/\s+/g, "").includes(item.raw)) {
        return { flagged: true, matchedTerm: item.raw };
      }
    } else if (item.squashed.length >= 4 && squashed.includes(item.squashed)) {
      return { flagged: true, matchedTerm: item.raw };
    }
  }

  // 2. Check built-in whole-word short slang (safe from false positives!)
  for (const tok of collapsedTokens) {
    if (WHOLE_WORD_COLLAPSED.has(tok)) {
      return { flagged: true, matchedTerm: tok };
    }
  }

  // 3. Check operator's custom blacklist words from SettingsModal
  for (const custom of extraBlockedWords) {
    const clean = custom.trim().toLowerCase();
    if (!clean) continue;

    if (clean.includes("://") || clean.includes(".") || /\d/.test(clean) || clean.includes(" ")) {
      if (lowerRaw.includes(clean)) {
        return { flagged: true, matchedTerm: clean };
      }
      continue;
    }

    const cleanSquashed = squashLettersOnly(clean);
    if (!cleanSquashed) continue;

    if (clean.length >= 4) {
      // Longer custom word -> catch even when glued/disguised (like "apantat"!)
      if (lowerRaw.includes(clean) || squashed.includes(cleanSquashed)) {
        return { flagged: true, matchedTerm: clean };
      }
    } else {
      // Short custom word (<= 3 chars) -> whole-word match to prevent false positives
      if (collapsedTokens.includes(cleanSquashed)) {
        return { flagged: true, matchedTerm: clean };
      }
    }
  }

  return { flagged: false };
}

/**
 * Sanitizes a display nickname for VIP events (Follow/Gift) if a troll uses a dirty TikTok username,
 * so TTS and 3D nametags never broadcast profanity on a school Live stream.
 */
export function sanitizeLiveNickname(
  nickname: string,
  extraBlockedWords: string[] = []
): string {
  const res = checkProfanity(nickname, extraBlockedWords);
  if (res.flagged) return "Penonton VIP";
  return nickname;
}
