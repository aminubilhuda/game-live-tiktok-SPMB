import { getRawSchoolConfig } from "@/lib/spmb-store";
import type {
  AiProviderMode,
  GiftTier,
  RegistrationDecision,
  RejectionStyle,
} from "@/lib/types";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

interface AiReplyRequest {
  nickname?: string;
  comment?: string;
  majorCode?: string | null;
  majorName?: string | null;
  decision?: RegistrationDecision;
  rejectionStyle?: RejectionStyle | null;
  officerIndex?: number | null;
  officerName?: string | null;
  officerGender?: "female" | "male" | "neutral" | null;
  isVip?: boolean;
  eventType?: string;
  giftName?: string;
  giftTier?: GiftTier | null;
  pointsAwarded?: number;
  testMode?: boolean;
  testProvider?: AiProviderMode;
  testGroqApiKey?: string;
  testGroqModel?: string;
  testApiKey?: string;
  testModel?: string;
  testSystemPrompt?: string;
}

// Tracks recent template picks per bucket so consecutive viewers never hear the exact same reply twice!
const recentPickMap = new Map<string, number>();

// Short-lived 35s cooldown for rate-limited (HTTP 429) key+model combos so live comments skip straight to healthy keys!
const rateLimitedUntil = new Map<string, number>();
let keyRoundRobin = 0;

function parseApiKeys(raw?: string, envFallback?: string): string[] {
  const combined = [raw || "", envFallback || ""].join("\n");
  return Array.from(
    new Set(
      combined
        .split(/[\r\n,;]+/)
        .map((k) => k.trim())
        .filter((k) => k.length >= 8)
    )
  );
}

function rotateKeys(keys: string[]): string[] {
  if (keys.length <= 1) return keys;
  const start = keyRoundRobin % keys.length;
  keyRoundRobin += 1;
  return [...keys.slice(start), ...keys.slice(0, start)];
}

function pickFresh<T>(bucket: string, arr: T[]): T {
  if (arr.length <= 1) return arr[0];
  const lastIdx = recentPickMap.get(bucket) ?? -1;
  let idx = Math.floor(Math.random() * arr.length);
  if (idx === lastIdx) {
    idx = (idx + 1 + Math.floor(Math.random() * (arr.length - 1))) % arr.length;
  }
  recentPickMap.set(bucket, idx);
  return arr[idx];
}

function findMatchingKnowledgeFact(
  question: string,
  systemPrompt: string,
  schoolName: string
): string | null {
  const q = question.toLowerCase().trim();
  if (!q || !systemPrompt.trim()) return null;

  const lines = systemPrompt
    .split(/\r?\n/)
    .map((l) => l.replace(/^[-*•\s]+/, "").trim())
    .filter((l) => l.length > 6);

  if (/\b(jurusan|keahlian|prodi|kompetensi)\b/i.test(q)) {
    const majorLines = lines.filter((l) => /^\d+\.\s+/.test(l));
    if (majorLines.length > 0) {
      const names = majorLines
        .map((l) => l.replace(/^\d+\.\s+/, "").split(":")[0].trim())
        .join(", ");
      return `Di ${schoolName} ada ${names}`;
    }
  }

  const schoolWords = new Set(
    schoolName
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .split(/\s+/)
      .filter(Boolean)
  );

  const stopWords = new Set([
    "apa",
    "yang",
    "ada",
    "di",
    "ke",
    "dari",
    "dan",
    "atau",
    "kak",
    "min",
    "dong",
    "ya",
    "nih",
    "sih",
    "untuk",
    "buat",
    "saja",
    "aja",
    "mau",
    "tanya",
    "bisa",
    "itu",
    "ini",
    "bagaimana",
    "gimana",
    "tolong",
    "halo",
    "hai",
    "sekolah",
    "smk",
    ...schoolWords,
  ]);

  const tokens = q
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !stopWords.has(w));

  if (tokens.length === 0) return null;

  const factLines = lines
    .map((l) => l.replace(/^\d+\.\s+/, "").trim())
    .filter((l) => l.length > 10 && !l.endsWith(":"));

  let bestLine: string | null = null;
  let bestScore = 0;

  for (const line of factLines) {
    const low = line.toLowerCase();
    let score = 0;
    for (const token of tokens) {
      if (low.includes(token)) score += token.length >= 4 ? 2 : 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestLine = line;
    }
  }

  return bestScore >= 2 && bestLine ? bestLine.slice(0, 110) : null;
}

type OfficerRoleKey = "galak" | "ramah" | "teliti";

function detectOfficerRole(
  officerIndex?: number | null,
  officerName?: string | null
): OfficerRoleKey {
  if (officerIndex === 2) return "galak";
  if (officerIndex === 1) return "teliti";
  if (officerIndex === 0) return "ramah";
  const low = (officerName || "").toLowerCase();
  if (low.includes("galak") || /\b(pak|bapak)\b/i.test(low)) return "galak";
  if (low.includes("teliti") || /\bkak\b/i.test(low)) return "teliti";
  return "ramah";
}

function getOfficerPersonaPrompt(
  role: OfficerRoleKey,
  officerLabel: string,
  customPersonality?: string
): string {
  const customTrait = customPersonality
    ? `- Karakter kustom: ${customPersonality}`
    : "";
  if (role === "galak") {
    return [
      `KARAKTER (${officerLabel}):`,
      customTrait || `- Galak-galak lucu, ceplas-ceplos, suka nge-roasting santai penonton yang males ngetik atau iseng, tapi aslinya akrab & bikin ngakak!`,
      `- Contoh gaya ${officerLabel}:`,
      `  * Kalau penonton cuma ketik kode singkat "AK" lalu ditolak -> "AK, AK! Panjang dikit lah ngetiknya, males bener jadi orang! Tendang ke langit dulu sana, habis itu balik lagi ketik yang niat!"`,
      `  * Kalau mau gantiin -> "Enak aja mau gantiin! Ini nunggu belasan tahun berdiri di sini sambil nahan pegel, daftar dulu jadi siswa sana!"`,
    ].join("\n");
  }
  if (role === "teliti") {
    return [
      `KARAKTER (${officerLabel}):`,
      customTrait || `- Super perfeksionis, sok detail, suka nyindir kocak soal kerapian ketikan & berkas penonton tapi tetap santai asyik!`,
      `- Contoh gaya ${officerLabel}:`,
      `  * Kalau penonton cuma ketik singkat "BD" lalu ditolak -> "Cuma ngetik BD doang? Minimal kasih salam kek biar rapi berkasnya! Masuk kurungan bentar dulu biar mikir!"`,
    ].join("\n");
  }
  return [
    `KARAKTER (${officerLabel}):`,
    customTrait || `- Ramah, hangat, gemes, suka bercanda & godain penonton dengan gaya lembut tapi tetep lucu!`,
    `- Contoh gaya ${officerLabel}:`,
    `  * Kalau penonton cuma ketik singkat "RPL" lalu diterima -> "Irit banget ngetiknya cuma RPL doang nih! Untung ${officerLabel} lagi baik hati, ya udah lolos deh, langsung ganti Putih Abu-Abu!"`,
  ].join("\n");
}

/**
 * Rich, warm, hilarious, human-like Indonesian TikTok Live conversation engine!
 * ALWAYS reacts genuinely to what the viewer actually said (never spits out dry major lists!)
 * and stays strictly in-character for Pak Galak, Kak Teliti, and Bu Ramah.
 */
function buildFunnyCareerSuggestion(
  comment: string,
  name: string,
  officer: string,
  role: OfficerRoleKey,
  schoolName: string,
  website: string
): string | null {
  const c = comment.toLowerCase();

  // 0a. Mau bersekolah / mau daftar / mau masuk sini! (e.g. "bu saya mau bersekolah di sini")
  if (
    /\b(bersekolah|sekolah di sini|sekolah disini|masuk sini|masuk di sini|daftar di sini|daftar disini|pengen masuk|mau masuk|ingin masuk|mau sekolah|ingin sekolah|pengen sekolah|mau gabung|mau daftar)\b/i.test(
      c
    )
  ) {
    if (role === "galak") {
      return pickFresh("want_school_galak", [
        `Nah gitu dong semangat mau sekolah di ${schoolName} Kak ${name}! Tapi jangan cuma ngomong doang, buruan ketik jurusan incaranmu — BD, AK, PH, RPL, atau FARMASI!`,
        `Boleh banget Kak ${name}, ${officer} suka nih yang niat sekolah di sini! Sekarang buktiin dulu dengan ketik kode jurusanmu di komen ya!`,
      ]);
    }
    if (role === "teliti") {
      return pickFresh("want_school_teliti", [
        `Siap Kak ${name}, niat sekolah di ${schoolName} udah masuk catatan ${officer}! Tinggal satu langkah lagi, ketik jurusan favoritmu ya — BD, AK, PH, RPL, atau FARMASI!`,
        `Mantap semangatnya Kak ${name}! Biar berkasmu bisa langsung diproses, ketik dulu mau pilih jurusan apa di komen ya!`,
      ]);
    }
    return pickFresh("want_school_ramah", [
      `Boleh banget dong Kak ${name}, ${officer} seneng banget dengernya! Tinggal pilih jurusan impianmu aja nih, ketik BD, AK, PH, RPL, atau FARMASI di komen ya!`,
      `Yuk sini sekolah bareng ${officer} di ${schoolName} Kak ${name}! Kamu paling tertarik jurusan apa nih? Ketik kodenya di komen, buat daftar aslinya juga bisa cek ${website}!`,
    ]);
  }

  // 0b. Salam / Assalamualaikum
  if (/\b(assalamualaikum|asalamualaikum|assalamu|samlekum|salam)\b/i.test(c)) {
    if (role === "galak") {
      return `Waalaikumsalam Kak ${name}! Sopan banget nih, ${officer} suka! Langsung ketik jurusan pilihanmu ya — BD, AK, PH, RPL, atau FARMASI!`;
    }
    return `Waalaikumsalam warahmatullahi wabarakatuh Kak ${name}! Seneng banget disapa, yuk coba pilih jurusan favoritmu di komen ya!`;
  }

  // 0c. Masih SMP / kelas 7 / kelas 8 / masih SD / bingung pilih jurusan
  if (/\b(masih smp|kelas 7|kelas 8|kelas 9|masih sd|masih kecil|belum lulus)\b/i.test(c)) {
    return role === "galak"
      ? `Semangat banget masih sekolah udah ngincar ${schoolName} Kak ${name}! Sambil latihan dulu, coba ketik jurusan impianmu di komen biar tahu lolos apa gak!`
      : `Gemes banget udah punya rencana masuk ${schoolName} dari sekarang Kak ${name}! Yuk latihan antre dulu, ketik jurusan yang paling kamu suka ya!`;
  }

  if (/\b(bingung|enaknya jurusan apa|jurusan apa yang bagus|rekomendasi jurusan|saran jurusan)\b/i.test(c)) {
    return `Santai gak usah bingung Kak ${name}! Kamu lebih suka ngoding di RPL, bisnis di BD, keuangan di AK, perhotelan di PH, atau kesehatan di FARMASI? Ketik aja salah satunya!`;
  }

  // 0d. Pujian / reaksi seru / sapaan akrab
  if (/\b(keren|lucu|seru|bagus|mantap|gokil|cakep|cantik|ganteng|semangat|halo bu|halo pak|halo kak|hai bu|hai pak|selamat pagi|selamat siang|selamat sore|selamat malam)\b/i.test(c)) {
    if (role === "galak") {
      return pickFresh("greet_galak", [
        `Bisa aja ngerayu ${officer} nih Kak ${name}! Kalau emang seru, buktiin dengan ketik kode jurusanmu sekarang, jangan cuma nonton doang!`,
        `Makasih udah nyapa Kak ${name}! Biar gak cuma jadi penonton setia, yuk tes nyali ketik BD, AK, PH, RPL, atau FARMASI!`,
      ]);
    }
    return pickFresh("greet_ramah", [
      `Makasih banyak Kak ${name}, jadi makin semangat nih ${officer} jaga loket! Yuk ikutan seru-seruan antre, tinggal ketik jurusan favoritmu ya!`,
      `Hai juga Kak ${name}, seneng banget kamu mampir ke live ${schoolName}! Yuk cobain ketik kode jurusan impianmu di komen!`,
    ]);
  }

  // 0e. Mau gantiin / rebut jabatan petugas
  if (
    /\b(gantiin|gantikan|menggantikan|ganti|rebut|pecat|geser|kursi|jabatan|jadi petugas|jadi panitia|jaga meja|jaga loket|tuker|tukar|ambil alih)\b/i.test(
      c
    )
  ) {
    if (role === "galak") {
      return pickFresh("swap_galak", [
        `Enak aja mau gantiin ${name}! Nunggu belasan tahun berdiri di sini, daftar dulu sana!`,
        `Berani juga mau rebut meja ${officer}! Ketik kode jurusanmu dulu sebelum diantar keluar!`,
      ]);
    }
    if (role === "teliti") {
      return `Eits tahan dulu ${name}, lulus tes cek berkas dulu ya! Ketik BD, AK, PH, RPL, atau FARMASI.`;
    }
    return `Gemes banget mau bantuin ${officer} jaga loket! Daftar jadi siswa dulu yuk, ketik kode jurusanmu!`;
  }

  // 0b. Ngomentarin penampilan/sifat petugas
  if (
    /\b(galak amat|kok galak|jangan galak|kumis|kacamata|konde|sombong|jahat|pelit|serem|takut)\b/i.test(
      c
    )
  ) {
    if (role === "galak") {
      return `Kumis ini simbol wibawa lho ${name}! Kalau berani coba ketik jurusanmu sekarang!`;
    }
    if (role === "teliti") {
      return `Kacamata emas anti buram nih ${name}, coba tes ketik kode jurusanmu!`;
    }
    return `Santai aja ${name}, sama ${officer} aman kok! Langsung ketik jurusan favoritmu ya.`;
  }

  // 1. Jajanan / Makanan / Minuman (seblak, bakso, es teh, dll.)
  const foodMatch = c.match(
    /\b(seblak|bakso|mie ayam|mi ayam|cilok|cireng|es teh|kopi|geprek|ayam geprek|nasi padang|martabak|gorengan|sate|soto|nasgor|nasi goreng|boba|mixue|pentol|batagor|siomay|indomie|mie)\b/i
  );
  if (foodMatch || /\b(laper|lapar|jajan|makan|warung|kantin)\b/i.test(c)) {
    const food = foodMatch ? foodMatch[1].toLowerCase() : "jajanan";
    if (role === "galak") {
      return pickFresh("food_galak", [
        `Bukan warung ${food} nih ${name}! Ayo berangkat bareng, tapi kamu yang traktir ya!`,
        `Nanya ${food} kok di loket SPMB! Kalau hobi kuliner, ketik PH aja!`,
      ]);
    }
    return `Jadi ikut ngiler ${food} nih ${name}! Kalau suka kuliner cocok masuk PH, ketik PH ya.`;
  }

  // 2. Pinjem duit / Utang
  if (/\b(pinjem|pinjam|seratus|utang|hutang|bokek|tanggal tua|miskin|duitnya)\b/i.test(c)) {
    return role === "galak"
      ? `Dompet ${officer} cuma isi struk parkir ${name}! Masuk AK Akuntansi aja biar jago ngatur cuan.`
      : `Biar anti bokek mending masuk AK Akuntansi aja ${name}, ketik AK yuk!`;
  }

  // 3. Jodoh / Pacar / Jomblo
  if (/\b(jodoh|pacar|jomblo|mantan|galau|bucin|nikah|gebetan|crush|ganteng|cantik|sayang|cinta)\b/i.test(c)) {
    return role === "galak"
      ? `Ini loket SPMB bukan biro jodoh ${name}! Fokus ketik kode jurusanmu dulu sana!`
      : `Curhat jodoh dulu boleh ${name}, tapi sambil ketik kode jurusanmu di komen ya!`;
  }

  // 4. Kesehatan / Dokter -> FARMASI
  if (
    /\b(dokter|perawat|bidan|suster|medis|kesehatan|rumah sakit|klinik|apoteker|stetoskop|bedah|mantri|suntik|pusing|sakit)\b/i.test(
      c
    )
  ) {
    return pickFresh("dokter", [
      `Cocok banget ke Farmasi tuh ${name}! Ketik FARMASI biar langsung masuk antrean.`,
      `Cita-cita dokter pas mulai dari FARMASI ${name}, gas ketik FARMASI di komen!`,
    ]);
  }

  // 5. Game / Mabar / Coding -> RPL
  if (
    /\b(mabar|push rank|mobile legend|ml|ff|free fire|pubg|roblox|valorant|gamer|game|gaming|hacker|programmer|developer|aplikasi|website|komputer|laptop|robot|ai|ngoding|teknologi|esport|dark system)\b/i.test(
      c
    )
  ) {
    return pickFresh("rpl_tip", [
      `Daripada kena dark system terus, bikin gamenya sendiri di RPL ${name}! Ketik RPL ya.`,
      `Hobi game dan IT pas banget ke RPL ${name}, gas ketik RPL di komen!`,
    ]);
  }

  // 6. Bisnis / Konten Kreator -> BD
  if (
    /\b(pengusaha|bos|kaya|sultan|jualan|dagang|olshop|shopee|tiktoker|selebgram|youtuber|konten|kreator|affiliator|ceo|viral|influencer|artis|fyp)\b/i.test(
      c
    )
  ) {
    return `Calon bos nih ${name}! Ilmu bisnis dan kontennya ada di BD, ketik BD yuk!`;
  }

  // 7. Keuangan / Bank -> AK
  if (
    /\b(bank|teller|duit|uang|cuan|hitung|matematika|pajak|bendahara|kasir|akuntan|gaji|finansial)\b/i.test(
      c
    )
  ) {
    return `Jago hitung cuan cocoknya ke AK Akuntansi ${name}, langsung ketik AK ya!`;
  }

  // 8. Perhotelan / Chef / Travel -> PH
  if (
    /\b(chef|koki|masak|kuliner|pesiar|kapal|pramugari|wisata|travel|jalan|barista|restoran|kafe|cafe|liburan|bintang lima)\b/i.test(
      c
    )
  ) {
    return `Kerja kece sambil keliling dunia pas masuk PH Perhotelan ${name}, ketik PH yuk!`;
  }

  // 9. Rebahan / Gabut / Ngantuk
  if (
    /\b(polisi|tentara|tni|pilot|presiden|penyanyi|tidur|rebahan|gabut|ngantuk|bosan|bosen|astronot|superhero|wibu|anime|ngopi|nongkrong)\b/i.test(
      c
    )
  ) {
    return `Biar gak gabut, tes keberuntunganmu di sini ${name}! Ketik BD, AK, PH, RPL, atau FARMASI.`;
  }

  return null;
}

function buildFallbackReply(
  req: AiReplyRequest,
  schoolName: string,
  website: string,
  systemPrompt: string
): string {
  const name = (req.nickname || "Sobat").replace(/[@_]+/g, " ").trim().slice(0, 18);
  const major = req.majorCode || req.majorName || "jurusanmu";
  const officer = (req.officerName || "Petugas").replace(/[^\p{L}\p{N}\s]/gu, "").trim();
  const role = detectOfficerRole(req.officerIndex, req.officerName);

  if (req.testMode) {
    const fact = req.comment
      ? findMatchingKnowledgeFact(req.comment, systemPrompt, schoolName)
      : null;
    if (fact) {
      return `${fact}. Info lengkap cek ${website} ya!`;
    }
    return `Siap dari ${officer} ${schoolName}! Cek info daftar di ${website} ya.`;
  }

  if (req.isVip && req.eventType === "gift") {
    if (req.giftTier === "whale") {
      return pickFresh("gift_whale", [
        `Luar biasa Sultan ${name}, sampai turun pakai Helikopter Emas! Auto ACC Beasiswa VIP ${major} plus ${req.pointsAwarded || 5} poin langsung!`,
        `Kelas berat nih Sultan ${name}, makasih ${req.giftName || "gift sultannya"}! Helikopter Emas mendarat, langsung borong ${req.pointsAwarded || 5} poin di ${major}!`,
      ]);
    }
    if (req.giftTier === "small") {
      return pickFresh("gift_small", [
        `Makasih ${req.giftName || "mawarnya"} Kak ${name}! Auto lolos VIP ${major} plus satu poin ya!`,
        `Asyik dapat ${req.giftName || "gift"} dari Kak ${name}! Langsung diterima di ${major} tanpa antre!`,
      ]);
    }
    return pickFresh("gift", [
      `Makasih ${req.giftName || "giftnya"} Sultan ${name}! Karpet merah terbentang, auto lolos VIP ${major} plus dua poin!`,
      `Mantap Sultan ${name}, terima kasih giftnya! Penonton bersorak di karpet merah, langsung masuk ${major}!`,
      `Gokil ${name}, langsung ACC Beasiswa VIP ${major} plus dua poin di karpet merah!`,
    ]);
  }

  if (req.isVip && req.eventType === "follow") {
    return pickFresh("follow", [
      `Makasih udah follow ${name}! Jalur Prestasi VIP ${major} langsung kebuka!`,
      `Siap ${name}, bonus follow bikin kamu auto lolos VIP ${major}!`,
      `Mantap ${name}, selamat datang di jalur VIP ${major}!`,
    ]);
  }

  // General non-major comment
  const isGeneralGuest = !req.majorCode && !req.majorName && !req.isVip;
  if (isGeneralGuest) {
    if (req.comment) {
      const careerJoke = buildFunnyCareerSuggestion(
        req.comment,
        name,
        officer,
        role,
        schoolName,
        website
      );
      if (careerJoke) return careerJoke;
    }

    const matchedFact = req.comment
      ? findMatchingKnowledgeFact(req.comment, systemPrompt, schoolName)
      : null;
    if (matchedFact) {
      return `Siap Kak ${name}, ${officer} bantu jawab ya! ${matchedFact}. Info lengkapnya bisa cek di ${website} atau langsung ketik jurusan favoritmu di komen!`;
    }

    const text = (req.comment || "").toLowerCase();
    if (
      text.includes("daftar") ||
      text.includes("asli") ||
      text.includes("beneran") ||
      text.includes("biaya") ||
      text.includes("web") ||
      text.includes("link") ||
      text.includes("info") ||
      text.includes("kapan") ||
      text.includes("alamat") ||
      text.includes("syarat")
    ) {
      return `Siap Kak ${name}, buat pendaftaran asli ke ${schoolName} gampang banget — tinggal scan QR di layar atau buka ${website} ya! Sambil main, ketik jurusan favoritmu di komen!`;
    }

    const shortEcho = (req.comment || "").trim().slice(0, 42);
    if (role === "galak") {
      return pickFresh("guest_galak", [
        shortEcho
          ? `Datang ke meja ${officer} malah bilang ${shortEcho} nih Kak ${name}! Kode jurusannya mana? Keluar dulu, balik lagi ketik BD, AK, PH, RPL, atau FARMASI!`
          : `Jangan cuma mampir doang Kak ${name}, buruan ketik kode jurusanmu biar bisa masuk!`,
        `Ada-ada aja nih Kak ${name}! ${officer} anterin keluar dulu ya, nanti balik lagi sambil sebut jurusan favoritmu!`,
      ]);
    }
    if (role === "teliti") {
      return pickFresh("guest_teliti", [
        shortEcho
          ? `Catatan ${officer} baca komen ${shortEcho} dari Kak ${name}, tapi kode jurusannya belum tertulis nih! Nanti balik lagi ketik BD, AK, PH, RPL, atau FARMASI ya!`
          : `Belum pilih jurusan ya Kak ${name}? Balik lagi sambil ketik BD, AK, PH, RPL, atau FARMASI.`,
      ]);
    }
    return pickFresh("guest_ramah", [
      shortEcho
        ? `Asyik banget sih Kak ${name} bilang ${shortEcho}! Biar bisa langsung resmi masuk bareng ${officer}, nanti balik lagi ketik jurusan favoritmu ya!`
        : `Seneng banget kamu mampir Kak ${name}! Nanti balik lagi sambil ketik kode jurusan favoritmu ya.`,
      `Makasih udah ngobrol sama ${officer} Kak ${name}! Habis ini coba ketik BD, AK, PH, RPL, atau FARMASI biar bisa ganti seragam SMK!`,
    ]);
  }

  // Detect super-short / "lazy typing" major comments like "ak", "bd", "ph", "rpl", "1", "2"
  const rawCommentTrim = (req.comment || "").trim();
  const isLazyShortComment =
    rawCommentTrim.length > 0 && rawCommentTrim.length <= 7 && !rawCommentTrim.includes(" ");
  const lazyWord = rawCommentTrim.toUpperCase() || major;

  // Rejected — hilarious, playful roasting, zero "Waduh" spam!
  if (req.decision === "rejected") {
    if (isLazyShortComment) {
      if (req.rejectionStyle === "ojol") {
        return pickFresh("lazy_ojol", [
          `${lazyWord}, ${lazyWord}! Panjang dikit lah ngetiknya Kak ${name}, males bener jadi orang! Udah sana pulang dulu naik Abang Ojol, nanti balik lagi!`,
          `Cuma ngetik ${lazyWord} doang Kak ${name}, lagi hemat huruf ya? Tuh Abang Ojol udah bunyiin klakson jemput kamu!`,
        ]);
      }
      if (req.rejectionStyle === "cage") {
        return pickFresh("lazy_cage", [
          `${lazyWord} doang nih Kak ${name}? Minimal kasih salam kek biar sopan! Masuk kurungan bentar dulu biar niat ngetiknya!`,
          `Singkat amat ketiknya cuma ${lazyWord} Kak ${name}, keyboardnya lagi rusak ya? Masuk penjara berkas dulu sana!`,
        ]);
      }
      if (req.rejectionStyle === "ufo") {
        return pickFresh("lazy_ufo", [
          `${lazyWord}, ${lazyWord}! Pelit banget hurufnya sih Kak ${name}! Langsung aku panggilin UFO deh biar diangkut jalan-jalan dulu!`,
          `Cuma ngetik ${lazyWord} doang Kak ${name}, males banget sih! Ikut alien naik UFO dulu sana, nanti balik ketik yang panjang!`,
        ]);
      }
      if (req.rejectionStyle === "ambulance") {
        return pickFresh("lazy_amb", [
          `${lazyWord} doang Kak ${name}, jarinya lagi kram ya sampai gak kuat ngetik panjang? Tuh aku panggilin ambulans biar langsung dievakuasi!`,
          `Irit banget ngetiknya cuma ${lazyWord} Kak ${name}! Sini naik ambulans dulu biar seger, habis itu balik lagi ya!`,
        ]);
      }
      if (req.rejectionStyle === "cannon") {
        return pickFresh("lazy_cannon", [
          `${lazyWord}, ${lazyWord}! Panjang dikit lah ngetiknya Kak ${name}, males bener jadi orang! Masuk meriam dulu biar meledak semangatnya!`,
          `Cuma modal ketik ${lazyWord} doang mau masuk SMK Kak ${name}? Siap-siap meluncur pakai meriam sirkus dulu ya!`,
        ]);
      }
      if (req.rejectionStyle === "gurubk") {
        return pickFresh("lazy_gurubk", [
          `${lazyWord} doang Kak ${name}? Gak sopan amat ngetik singkat gitu! Panggil Guru BK bawa sapu lidi nih, mending lari sekarang!`,
          `Irit banget hurufnya cuma ${lazyWord} Kak ${name}! Tuh Guru BK udah tiup peluit sambil angkat sapu lidi, kabur sana!`,
        ]);
      }
      if (req.rejectionStyle === "lightning") {
        return pickFresh("lazy_lightning", [
          `${lazyWord} doang Kak ${name}, malas amat ngetiknya sampai awan mendung ikutan kesel! Awas kesamber petir gosong tuh di atas kepala!`,
          `Cuma ngetik ${lazyWord} doang nih Kak ${name}? Siap-siap kesetrum petir sampai kelihatan tengkorak, habis itu balik ketik yang panjang!`,
        ]);
      }
      if (req.rejectionStyle === "kinton") {
        return pickFresh("lazy_kinton", [
          `${lazyWord} doang Kak ${name}, kayaknya lagi ngantuk berat ya? Tuh aku panggilin Awan Kinton emas biar terbang pulang istirahat dulu!`,
          `Singkat banget cuma ${lazyWord} Kak ${name}! Naik Awan Kinton dulu sana muter-muter langit biar seger, nanti balik ketik yang niat!`,
        ]);
      }
      return pickFresh("lazy_kick", [
        `${lazyWord}, ${lazyWord}! Panjang dikit lah ngetiknya Kak ${name}, males bener jadi orang! Tendang ke langit dulu sana, habis itu ketik lagi yang niat!`,
        `Cuma ketik ${lazyWord} doang nih Kak ${name}? Irit amat hurufnya kayak lagi diskon keyboard! Terbang dulu ke awan sana, balik lagi nanti!`,
      ]);
    }

    if (req.rejectionStyle === "cage") {
      return pickFresh("rej_cage", [
        `Map berkasmu ketinggalan di rumah tuh Kak ${name}! Masuk kurungan bentar dulu ya, komen lagi atau follow biar langsung bebas VIP!`,
        `Pas fotonya masih pakai filter TikTok nih Kak ${name}, gak bisa nipu ${officer}! Masuk penjara berkas dulu sana!`,
        `Tulisannya miring semua kayak lagi ngantuk Kak ${name}! Istirahat di kurungan dulu ya, nanti daftar lagi!`,
      ]);
    }
    if (req.rejectionStyle === "ufo") {
      return pickFresh("rej_ufo", [
        `Berkasmu belum cocok di bumi nih Kak ${name}, tuh UFO udah datang siap jemput kamu jalan-jalan ke Mars!`,
        `Kelewatan kece sih Kak ${name} sampai alien ikut ngejar! Naik UFO dulu ya, habis itu balik lagi atau follow biar VIP!`,
        `Nilai kerapiannya kurang dikit Kak ${name}, langsung dijemput piring terbang dulu deh!`,
      ]);
    }
    if (req.rejectionStyle === "ojol") {
      return pickFresh("rej_ojol", [
        `Belum lolos nih Kak ${name}, berkasnya kurang rapi! Tuh Abang Ojol udah bunyiin klakson tin-tin siap bonceng kamu pulang!`,
        `Maaf ya Kak ${name}, ${officer} udah pesenin Go-Pulang buat kamu tuh! Pegangan yang kenceng di belakang Abang Ojol, nanti balik lagi ya!`,
        `Baru datang mukanya udah kelihatan belum mandi Kak ${name}! Pulang naik ojol dulu sana, habis itu komen lagi!`,
      ]);
    }
    if (req.rejectionStyle === "ambulance") {
      return pickFresh("rej_amb", [
        `Jantung aman gak nih Kak ${name} habis ditolak ${officer}? Tuh mobil ambulans udah nyala sirinenya siap evakuasi kamu!`,
        `Ditolak dulu ya Kak ${name}, jangan sampai pingsan! Langsung dijemput ambulans wee-woo dulu, nanti balik lagi biar lolos!`,
        `Skornya kurang dikit banget Kak ${name}, kayaknya butuh oksigen nih! Ikut ambulans dulu lalu coba lagi ya!`,
      ]);
    }
    if (req.rejectionStyle === "cannon") {
      return pickFresh("rej_cannon", [
        `Belum rezeki kali ini Kak ${name}, berkasnya masih lecek! Masuk meriam raksasa dulu ya, tiga dua satu meluncur ke awan!`,
        `Kurang meyakinkan nih Kak ${name}! Sini ${officer} bantuin terbang cepat pakai meriam sirkus, balik lagi atau follow biar aman!`,
        `Berkasnya belum cocok sama selera ${officer} Kak ${name}! Tahan napas, siap-siap meluncur dari meriam!`,
      ]);
    }
    if (req.rejectionStyle === "gurubk") {
      return pickFresh("rej_gurubk", [
        `Bajumu masih berantakan banget pas daftar Kak ${name}! ${officer} panggilin Guru BK bawa sapu lidi nih, mending langsung lari!`,
        `Berkas belum rapi malah nekat maju Kak ${name}! Tuh Guru BK udah niup peluit siap ngejar kamu pakai sapu lidi, kabur sana!`,
        `Ketahuan belum potong rambut rapi nih Kak ${name}! Awas di belakangmu ada Guru BK ngamuk bawa sapu, lari dulu lalu coba lagi ya!`,
      ]);
    }
    if (req.rejectionStyle === "lightning") {
      return pickFresh("rej_lightning", [
        `Langit aja ikutan gelap lihat berkasmu belum lengkap Kak ${name}! Awas awan mendung di atas kepala, siap-siap kesamber petir gosong!`,
        `Belum lolos kali ini Kak ${name}, coba lihat ke atas kepalamu tuh! Awas kesetrum petir sampai gosong, nanti balik lagi atau follow biar aman!`,
        `Auranya lagi kurang hoki banget nih Kak ${name}! Hati-hati ada petir nyamber dari atas bikin rambut jabrik gosong!`,
      ]);
    }
    if (req.rejectionStyle === "kinton") {
      return pickFresh("rej_kinton", [
        `Belum cocok kali ini Kak ${name}, tapi tenang ${officer} kasih jemputan spesial nih! Tuh Awan Kinton emas udah datang jemput kamu terbang pulang santai!`,
        `Berkasmu kurang dikit lagi nih Kak ${name}! Naik Awan Kinton dulu ya muter-muter di atas awan biar hoki, habis itu balik lagi!`,
        `Santai aja Kak ${name}, biar pulangnya estetik ${officer} panggilin Awan Kinton emas nih! Pegangan erat, siap terbang ke langit!`,
      ]);
    }
    return pickFresh("rej_kick", [
      `Maaf nih Kak ${name}, berkasmu masih berantakan! Tendang ke langit dulu biar seger, habis itu balik lagi ketik jurusanmu!`,
      `Belum lolos kali ini Kak ${name}, ${officer} lagi pengen olahraga kaki nih! Terbang dulu ke awan ya, follow biar anti tendang!`,
      `Kurang dikit lagi Kak ${name}, mukanya kurang senyum pas daftar! Meluncur ke angkasa dulu sana, nanti coba lagi!`,
    ]);
  }

  // Accepted — celebratory & playful (teases lazy typers playfully too!)
  if (req.decision === "accepted") {
    if (isLazyShortComment) {
      return pickFresh("lazy_acc", [
        `Irit banget ngetiknya cuma ${lazyWord} doang Kak ${name}! Untung ${officer} lagi baik hati, ya udah lolos deh, langsung ganti Putih Abu-Abu!`,
        `${lazyWord} doang nih Kak ${name}? Singkat padat jelas ya! Oke langsung aku ACC, lanjut ganti seragam SMK!`,
      ]);
    }
    return pickFresh("acc", [
      `Beres Kak ${name}, berkas ${major} mantap banget! Langsung ACC dan ganti seragam Putih Abu-Abu!`,
      `Siap Kak ${name}, ${officer} cocok banget sama semangatmu di ${major}! Lanjut ganti Putih Abu-Abu ya.`,
      `Cakep Kak ${name}, lolos mulus di ${major} tanpa drama! Buat daftar aslinya jangan lupa cek ${website} ya.`,
      `Mantap Kak ${name}, resmi diterima jadi anak ${major}! Langsung ganti seragam SMK sekarang.`,
      `Oke sip Kak ${name}, wajahnya udah cocok banget jadi anak ${major}! Langsung ACC, ganti Putih Abu-Abu!`,
    ]);
  }

  return `Langsung ketik BD, AK, PH, RPL, atau FARMASI di komen ya ${name}!`;
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: Request) {
  const config = getRawSchoolConfig();
  let body: AiReplyRequest = {};

  try {
    body = (await request.json()) as AiReplyRequest;
  } catch {
    return Response.json(
      { ok: false, error: "Invalid JSON" },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const activeSystemPrompt = (
    (body.testMode && typeof body.testSystemPrompt === "string"
      ? body.testSystemPrompt
      : config.aiSystemPrompt) || ""
  ).trim();

  const fallbackText = buildFallbackReply(
    body,
    config.schoolName,
    config.schoolWebsite,
    activeSystemPrompt
  );

  if (!config.aiEnabled && !body.testMode) {
    return Response.json(
      { ok: true, source: "disabled", reply: null },
      { status: 200, headers: CORS_HEADERS }
    );
  }

  const providerMode: AiProviderMode =
    (body.testMode && body.testProvider ? body.testProvider : config.aiProvider) ||
    "auto";

  const groqKeys = parseApiKeys(
    body.testMode && body.testGroqApiKey !== undefined
      ? body.testGroqApiKey
      : config.groqApiKey,
    body.testMode ? "" : process.env.GROQ_API_KEY
  );
  const geminiKeys = parseApiKeys(
    body.testMode && body.testApiKey !== undefined
      ? body.testApiKey
      : config.geminiApiKey,
    body.testMode ? "" : process.env.GEMINI_API_KEY
  );

  if (groqKeys.length === 0 && geminiKeys.length === 0) {
    return Response.json(
      { ok: true, source: "local", reply: fallbackText },
      { status: 200, headers: CORS_HEADERS }
    );
  }

  const primaryGroqModel =
    (body.testMode && body.testGroqModel ? body.testGroqModel : config.groqModel) ||
    "llama-3.3-70b-versatile";
  const primaryGeminiModel =
    (body.testMode && body.testModel ? body.testModel : config.geminiModel) ||
    "gemini-flash-lite-latest";

  const groqModels = Array.from(
    new Set([
      primaryGroqModel,
      "llama-3.1-8b-instant",
      "llama-3.3-70b-versatile",
      "meta-llama/llama-4-scout-17b-16e-instruct",
    ])
  );
  const geminiModels = Array.from(
    new Set([
      primaryGeminiModel,
      "gemini-flash-lite-latest",
      "gemini-2.5-flash",
      "gemini-3.1-flash-lite",
    ])
  );
  const matchedConfigOfficer =
    typeof body.officerIndex === "number"
      ? config.officers[body.officerIndex]
      : config.officers.find(
          (o) =>
            body.officerName &&
            body.officerName.toLowerCase().includes(o.name.toLowerCase())
        );
  const officer = (
    body.officerName ||
    (matchedConfigOfficer
      ? `${matchedConfigOfficer.name} ${matchedConfigOfficer.emoji}`
      : "Petugas SPMB")
  ).trim();
  const officerCleanLabel =
    officer.replace(/[^\p{L}\p{N}\s]/gu, "").trim() || "Petugas";
  const officerRole = detectOfficerRole(
    matchedConfigOfficer?.index ?? body.officerIndex,
    officer
  );
  const personaGuide = getOfficerPersonaPrompt(
    officerRole,
    officerCleanLabel,
    matchedConfigOfficer?.personality
  );
  const isGeneralGuestEvent = !body.majorCode && !body.majorName && !body.isVip;
  const exitMethod =
    body.rejectionStyle === "cage"
      ? "masuk kurungan penjara besi"
      : body.rejectionStyle === "ufo"
        ? "disedot dan dijemput UFO alien"
        : body.rejectionStyle === "ojol"
          ? "dijemput pulang naik Abang Ojol"
          : body.rejectionStyle === "ambulance"
            ? "dievakuasi naik mobil ambulans"
            : body.rejectionStyle === "cannon"
              ? "ditembak meluncur dari meriam sirkus"
              : body.rejectionStyle === "gurubk"
                ? "dikejar Guru BK bawa sapu lidi"
                : body.rejectionStyle === "lightning"
                  ? "disambar petir dari awan mendung sampai kesetrum gosong"
                  : body.rejectionStyle === "kinton"
                    ? "dijemput terbang santai naik Awan Kinton emas"
                    : "ditendang terbang ke langit";

  const giftTierDesc =
    body.giftTier === "whale"
      ? `gift Sultan (${body.giftName || "Helikopter"}, turun naik Helikopter Emas, +${body.pointsAwarded || 5} poin)`
      : body.giftTier === "small"
        ? `gift manis (${body.giftName || "Mawar"}, +${body.pointsAwarded || 1} poin)`
        : `gift Karpet Merah (${body.giftName || "hadiah"}, +${body.pointsAwarded || 2} poin)`;

  const verdictDesc = body.testMode
    ? "Menjawab pertanyaan uji coba singkat berdasarkan data sekolah."
    : body.isVip
      ? `DITERIMA VIP (${body.eventType === "gift" ? giftTierDesc : "follow jalur prestasi gerbang emas"}) di ${body.majorCode || body.majorName}.`
      : isGeneralGuestEvent
        ? `Komentar bebas (belum pilih jurusan). Balas kocak/singkat sesuai karakter ${officer} + sarankan 1 jurusan cocok (jika nyambung), lalu dia akan ${exitMethod}.`
        : body.decision === "accepted"
          ? `DITERIMA di ${body.majorCode || body.majorName} & langsung ganti Putih Abu-Abu.`
          : `DITOLAK & adegan keluar yang PASTI terjadi setelah kalimatmu adalah: ${exitMethod}. WAJIB cocokkan kalimatmu dengan adegan "${exitMethod}" dan DILARANG menyebut tendang jika adegannya bukan tendang!`;

  // Give Gemini a rotating fresh comedy angle so every reply feels spontaneous & alive!
  const trimmedUserComment = (body.comment || "").trim();
  const isShortComment =
    trimmedUserComment.length > 0 &&
    trimmedUserComment.length <= 7 &&
    !trimmedUserComment.includes(" ");

  const styleHint = isShortComment
    ? `Komentar penonton SUPER SINGKAT ("${trimmedUserComment}")! Ledek/roasting kocak soal malas ngetik atau irit huruf (misal: "${trimmedUserComment}, ${trimmedUserComment}! Panjang dikit lah ngetiknya, males bener jadi orang...") lalu sebut nasibnya (${verdictDesc})!`
    : pickFresh("gemini_style", [
        "Bercanda lepas dan nyelekit lucu menanggapi komentar penonton sesuai sifatmu.",
        "Goda penonton dengan gaya akrab anak muda/SMK, ceplas-ceplos, bikin yang nonton ketawa.",
        "Buat reaksi spontan yang kocak dan tak terduga (hindari kalimat template kaku).",
        "Beri komentar jenaka soal gaya ketikan/alasan penonton lalu langsung masuk ke keputusannya.",
      ]);

  const prompt = [
    `Kamu "${officer}", petugas SPMB 3D TikTok Live ${config.schoolName} (web: ${config.schoolWebsite}).`,
    personaGuide,
    activeSystemPrompt
      ? `\nDATA SEKOLAH:\n${activeSystemPrompt}\n`
      : "",
    `Nama penonton: Kak ${body.nickname || "Sobat"} | Komentar: "${body.comment || "-"}"`,
    `Situasi: ${verdictDesc}`,
    `ATURAN GAYA BICARA:`,
    `1. WAJIB TANGGAPI DULU ISI/MAKSUD KOMENTAR PENONTON secara hangat, manusiawi, atau kocak! DILARANG KERAS menjawab kaku atau cuma menyebut daftar kode jurusan (contoh SALAH: "AK, BD, PH, RPL, FARMASI"). Contoh BENAR kalau ada yang bilang "bu saya mau bersekolah di sini": "Boleh banget dong Kak, Bu Ramah seneng dengernya! Kamu paling tertarik jurusan apa nih, tinggal ketik BD, AK, PH, RPL, atau FARMASI ya!"`,
    `2. BEBAS BERCANDA & ROASTING SANTAI (1–2 kalimat lepas, sekitar 14–30 kata) supaya seru dan hidup saat live — tidak kaku tapi juga tidak berpidato panjang.`,
    `3. DILARANG memulai kalimat dengan kata klise: "Wah", "Waduh", "Wih", "Aduh", "Halo", "Hai", "Asik". ${styleHint}`,
    `4. Wajib bahasa ngobrol sehari-hari (gak, udah, bener, nih, lah, deh, yuk, gas) — bukan bahasa baku/formal.`,
    `5. Tanpa emoji, tanpa tanda bintang markdown, tanpa tanda kutip.`,
    `6. Jika penonton tanya info sekolah / cara daftar beneran, jawab ramah & akurat sesuai DATA SEKOLAH + sebut ${config.schoolWebsite}.`,
  ]
    .filter(Boolean)
    .join("\n");

  const sanitizeAiOutput = (text: string): string | null => {
    let cleaned = text
      .replace(/[*_`"#]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    cleaned = cleaned.replace(/^(wah+|waduh+|wih+|aduh+)[,!.\s]+/i, "").trim();
    if (cleaned) {
      cleaned = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
    }
    const strippedMajorOnly = cleaned
      .replace(/\b(bd|ak|ph|rpl|farmasi|dan|atau)\b/gi, "")
      .replace(/[^a-zA-Z]/g, "");
    if (!cleaned || cleaned.length < 18 || strippedMajorOnly.length < 10) {
      return null;
    }
    return cleaned.slice(0, 220);
  };

  const invokeGroq = async (
    key: string,
    targetModel: string,
    timeoutMs: number
  ): Promise<{ status: number; reply?: string; error?: string }> => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${key}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: targetModel,
          messages: [{ role: "user", content: prompt }],
          temperature: 0.92,
          max_tokens: 145,
        }),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        return {
          status: res.status,
          error: `Groq HTTP ${res.status}: ${errText.slice(0, 120)}`,
        };
      }
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const rawReply = data.choices?.[0]?.message?.content || "";
      const safe = sanitizeAiOutput(rawReply);
      return { status: 200, reply: safe || undefined };
    } catch (err) {
      return {
        status: 0,
        error: `Groq ${err instanceof Error ? err.message : "Timeout"}`,
      };
    } finally {
      clearTimeout(timeout);
    }
  };

  const invokeGemini = async (
    key: string,
    targetModel: string,
    timeoutMs: number
  ): Promise<{ status: number; reply?: string; error?: string }> => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    const generationConfig: Record<string, unknown> = {
      temperature: 0.95,
      maxOutputTokens: 150,
    };
    if (/gemini-2\.5/i.test(targetModel)) {
      generationConfig.thinkingConfig = { thinkingBudget: 0 };
    }
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          targetModel
        )}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig,
          }),
        }
      );
      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        return {
          status: res.status,
          error: `Gemini HTTP ${res.status}: ${errText.slice(0, 120)}`,
        };
      }
      const data = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };
      const rawReply = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
      const safe = sanitizeAiOutput(rawReply);
      return { status: 200, reply: safe || undefined };
    } catch (err) {
      return {
        status: 0,
        error: `Gemini ${err instanceof Error ? err.message : "Timeout"}`,
      };
    } finally {
      clearTimeout(timeout);
    }
  };

  // Build ordered failover attempts:
  // "auto" & "groq" -> Groq first (ultra fast ~0.3s, 14.4k/day), failover to Gemini if filled!
  // "gemini" -> Gemini first, failover to Groq if filled!
  const providerOrder: Array<"groq" | "gemini"> =
    providerMode === "gemini" ? ["gemini", "groq"] : ["groq", "gemini"];

  const now = Date.now();
  const timeoutMs = body.testMode ? 7500 : 2600;
  const maxAttempts = body.testMode ? 5 : 2;
  let attempts = 0;
  let lastError = "";

  for (const prov of providerOrder) {
    const keys = prov === "groq" ? rotateKeys(groqKeys) : rotateKeys(geminiKeys);
    const models = prov === "groq" ? groqModels : geminiModels;
    if (keys.length === 0) continue;

    for (const modelName of models) {
      for (const key of keys) {
        if (attempts >= maxAttempts) break;
        const keyBanId = `${prov}:badkey:${key.slice(-6)}`;
        const cacheId = `${prov}:${key.slice(-6)}:${modelName}`;
        if (
          !body.testMode &&
          ((rateLimitedUntil.get(keyBanId) ?? 0) > now ||
            (rateLimitedUntil.get(cacheId) ?? 0) > now)
        ) {
          continue;
        }

        attempts += 1;
        const result =
          prov === "groq"
            ? await invokeGroq(key, modelName, timeoutMs)
            : await invokeGemini(key, modelName, timeoutMs);

        if (result.status === 200 && result.reply) {
          return Response.json(
            {
              ok: true,
              source: prov,
              activeModel: modelName,
              reply: result.reply,
            },
            { status: 200, headers: CORS_HEADERS }
          );
        }

        if (result.error) lastError = result.error;

        if (result.status === 429) {
          // Put this key+model on a 45s cooldown and immediately try next key or fallback model!
          rateLimitedUntil.set(cacheId, Date.now() + 45_000);
          continue;
        }
        if (result.status === 401 || result.status === 403) {
          // Invalid/revoked key -> cool down ENTIRE key across ALL models for 5 minutes!
          rateLimitedUntil.set(keyBanId, Date.now() + 300_000);
          continue;
        }
        if (result.status === 404) {
          // Model deprecated/unavailable -> break inner key loop to try next fallback model!
          break;
        }
      }
      if (attempts >= maxAttempts) break;
    }
    if (attempts >= maxAttempts) break;
  }

  return Response.json(
    {
      ok: true,
      source: "local-fallback",
      reply: fallbackText,
      providerError: lastError || "Semua kuota AI sedang limit",
      geminiError: lastError || "Semua kuota AI sedang limit",
    },
    { status: 200, headers: CORS_HEADERS }
  );
}
