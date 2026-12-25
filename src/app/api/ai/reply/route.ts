import { getRawSchoolConfig } from "@/lib/spmb-store";
import type { RegistrationDecision, RejectionStyle } from "@/lib/types";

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
  testMode?: boolean;
  testApiKey?: string;
  testModel?: string;
  testSystemPrompt?: string;
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Extracts the most relevant fact line from the operator's custom school knowledge prompt
 * so even without a Gemini API key, viewer Q&A accurately uses the custom SMK Abdi Negara Tuban data!
 */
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

  // If viewer asks specifically about available majors/jurusan, collect the numbered/listed majors!
  if (/\b(jurusan|keahlian|prodi|kompetensi)\b/i.test(q)) {
    const majorLines = lines.filter((l) => /^\d+\.\s+/.test(l));
    if (majorLines.length > 0) {
      const names = majorLines
        .map((l) => l.replace(/^\d+\.\s+/, "").split(":")[0].trim())
        .join(", ");
      return `Di ${schoolName} ada ${majorLines.length} jurusan unggulan: ${names}`;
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

  return bestScore >= 2 && bestLine ? bestLine.slice(0, 160) : null;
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
    ? `- Karakter kustom dari admin: ${customPersonality}`
    : "";
  if (role === "galak") {
    return [
      `KARAKTER KAMU (${officerLabel}):`,
      customTrait || `- Sifat: Galak-galak lucu, posesif sama jabatan meja loket, gampang nyolot kocak tapi aslinya receh dan akrab sama anak muda!`,
      `- Gaya bahasa: Tegas tapi ngakak ("Enak aja!", "Lah!", "Waduh!", "Berani banget!", "Ayo berangkat!").`,
      `- Contoh respon khas ${officerLabel}:`,
      `  * Kalau ada yang bilang mau gantiin kamu -> "Enak aja mau gantiin! ${officerLabel} ini nunggu belasan tahun berdiri di sini sambil nahan pegel! Daftar dulu jadi siswa ketik kode jurusan!"`,
      `  * Kalau ada yang tanya seblak -> "Lah nanya seblak kok di meja ${officerLabel}! Ya udah ayo berangkat beli seblak, tapi kamu yang traktir ya!"`,
    ].join("\n");
  }
  if (role === "teliti") {
    return [
      `KARAKTER KAMU (${officerLabel}):`,
      customTrait || `- Sifat: Super perfeksionis, detail banget, suka ngecek berkas/aturan sampai hal receh tapi dengan gaya kocak dan santai anak SMK!`,
      `- Gaya bahasa: Kritis lucu & sok profesional ("Eits tahan dulu!", "Menurut catatan ${officerLabel}...", "Cek berkas dulu ya!").`,
      `- Contoh respon khas ${officerLabel}:`,
      `  * Kalau ada yang mau gantiin -> "Eits tahan dulu! Udah lolos tes ketelitian tujuh tahap dan hafal 5 jurusan belum? Coba ketik kode jurusanmu dulu!"`,
    ].join("\n");
  }
  return [
    `KARAKTER KAMU (${officerLabel}):`,
    customTrait || `- Sifat: Ramah banget, keibuan, hangat, gemes, suka nyemangatin penonton tapi tetap asyik diajak bercanda santai!`,
    `- Gaya bahasa: Lembut, ceria, penuh semangat ("Aduh gemes banget!", "Wah mantap Nak!", "Sini ngobrol sama ${officerLabel}!").`,
    `- Contoh respon khas ${officerLabel}:`,
    `  * Kalau ada yang mau gantiin -> "Aduh manis banget mau bantuin ${officerLabel} jaga meja! Boleh dong, tapi lulus dulu di SMK Abdi Negara Tuban ya, yuk ketik kode jurusanmu!"`,
  ].join("\n");
}

/**
 * Super relaxed, hilarious, character-faithful Indonesian TikTok Live banter engine!
 * Every officer (Pak Galak, Bu Ramah, Kak Teliti) reacts strictly IN CHARACTER.
 */
function buildFunnyCareerSuggestion(
  comment: string,
  name: string,
  officer: string,
  role: OfficerRoleKey,
  schoolName: string
): string | null {
  const c = comment.toLowerCase();

  // 0. Mau gantiin / rebut jabatan / jaga meja / pecat petugas!
  if (
    /\b(gantiin|gantikan|menggantikan|ganti|rebut|pecat|geser|kursi|jabatan|jadi petugas|jadi panitia|jaga meja|jaga loket|tuker|tukar|ambil alih)\b/i.test(
      c
    )
  ) {
    if (role === "galak") {
      return pick([
        `Enak aja mau gantiin Kak ${name}! ${officer} ini nunggu belasan tahun biar bisa berdiri gagah di sini sambil nahan pegel! Mending kamu daftar dulu ketik BD, AK, PH, RPL, atau FARMASI!`,
        `Waduh berani banget mau ngerebut meja ${officer} sih Kak ${name}! Ini posisi perjuangan belasan tahun tau! Coba ketik kode jurusanmu dulu sebelum kena tendang!`,
      ]);
    }
    if (role === "teliti") {
      return pick([
        `Eits tahan dulu Kak ${name}! Mau gantiin ${officer} kudu lulus tes cek berkas seribu halaman dulu! Yuk ketik BD, AK, PH, RPL, atau FARMASI dulu!`,
        `Menurut catatan ${officer}, syarat gantiin di meja ini minimal udah daftar jadi siswa ${schoolName} dulu Kak ${name}! Gas ketik kode jurusanmu yuk!`,
      ]);
    }
    return pick([
      `Aduh gemes banget Kak ${name} mau bantuin ${officer} jaga loket! Sini sekolah dulu di ${schoolName}, nanti boleh magang bareng ${officer}! Yuk ketik BD, AK, PH, RPL, atau FARMASI!`,
      `Wah baik banget mau gantiin ${officer} biar istirahat ya Kak ${name}! Tapi daftar dulu ya, ketik kode jurusan impianmu di komen!`,
    ]);
  }

  // 0b. Ngomentarin penampilan/sifat petugas (galak, kumis, kacamata, ramah, cantik, ganteng)
  if (
    /\b(galak amat|kok galak|jangan galak|kumis|kacamata|konde|sombong|jahat|pelit|serem|takut)\b/i.test(
      c
    )
  ) {
    if (role === "galak") {
      return pick([
        `Lah kumis Pak Galak ini simbol wibawa tau Kak ${name}, bukan galak beneran kok, cuma dikit doang! Kalau berani coba ketik kode jurusanmu sekarang!`,
        `Enak aja bilang Pak Galak serem Kak ${name}! Aslinya Pak Galak ini baik lho, apalagi kalau kamu follow biar auto VIP! Gas ketik jurusanmu yuk!`,
      ]);
    }
    if (role === "teliti") {
      return `Jelas dong Kak ${name}, kacamata emas Kak Teliti ini anti buram, salah ketik satu huruf langsung ketahuan! Yuk tes ketik BD, AK, PH, RPL, atau FARMASI!`;
    }
    return `Ih santai aja Kak ${name}, sama Bu Ramah mah aman dan ramah banget kok! Yuk buruan ketik jurusan favoritmu di komentar!`;
  }

  // 1. Jajanan / Makanan / Minuman (seblak, bakso, mie ayam, es teh, kopi, geprek, dll!)
  const foodMatch = c.match(
    /\b(seblak|bakso|mie ayam|mi ayam|cilok|cireng|es teh|kopi|geprek|ayam geprek|nasi padang|martabak|gorengan|sate|soto|nasgor|nasi goreng|boba|mixue|pentol|batagor|siomay|indomie|mie)\b/i
  );
  if (foodMatch || /\b(laper|lapar|jajan|makan|warung|kantin)\b/i.test(c)) {
    const food = foodMatch ? foodMatch[1].toLowerCase() : "jajanan enak";
    if (role === "galak") {
      return pick([
        `Lah nanya ${food} kok di sini sih Kak ${name}! Ya udah ayo berangkat beli ${food} sama Pak Galak, tapi kamu yang traktir ya! Habis makan ketik PH Perhotelan!`,
        `Waduh Kak ${name}, ini loket SPMB bukan warung ${food}! Tapi kebetulan Pak Galak lagi laper nih, ayo gas meluncur! Jangan lupa ketik PH atau BD ya!`,
      ]);
    }
    if (role === "teliti") {
      return `Hmm menurut daftar resmi Kak Teliti, belum ada menu ${food} di loket SPMB nih Kak ${name}! Tapi kalau hobi kuliner, PH Perhotelan cocok banget lho, ketik PH yuk!`;
    }
    return `Aduh Kak ${name} bikin Bu Ramah ikut ngiler pengen ${food} nih! Sambil ngemil, kalau suka masak dan kuliner cocok banget masuk PH Perhotelan, ketik PH ya!`;
  }

  // 2. Pinjem duit / Utang / Tanggal tua / Cuan
  if (/\b(pinjem|pinjam|seratus|utang|hutang|bokek|tanggal tua|miskin|duitnya)\b/i.test(c)) {
    if (role === "galak") {
      return `Enak aja pinjem seratus ke Pak Galak Kak ${name}! Dompet Pak Galak aja isinya cuma struk parkir! Mending masuk AK Akuntansi biar jago ngatur cuan, ketik AK yuk!`;
    }
    if (role === "teliti") {
      return `Eits Kak ${name}, pengajuan pinjem seratus ditolak karena berkas jaminannya belum ada! Mending belajar kelola keuangan di AK Akuntansi, ketik AK yuk!`;
    }
    return `Aduh sabar ya Kak ${name}, Bu Ramah juga lagi nunggu tanggal muda nih! Biar nanti sukses dan anti bokek, yuk pilih jurusan AK atau BD di komentar!`;
  }

  // 3. Jodoh / Pacar / Mantan / Jomblo / Bucin / Nikah
  if (/\b(jodoh|pacar|jomblo|mantan|galau|bucin|nikah|gebetan|crush|ganteng|cantik|sayang|cinta)\b/i.test(c)) {
    if (role === "galak") {
      return `Walah nyari jodoh kok di meja Pak Galak sih Kak ${name}! Ini loket SPMB bukan biro jodoh! Daftar dulu ketik BD, AK, PH, RPL, atau FARMASI biar masa depan cerah!`;
    }
    if (role === "teliti") {
      return `Menurut pengecekan Kak Teliti, status jodoh belum masuk syarat pendaftaran nih Kak ${name}! Yuk fokus pilih jurusan dulu, ketik BD, AK, PH, RPL, atau FARMASI!`;
    }
    return `Hahaha aduh gemes banget Kak ${name} curhat soal jodoh di sini! Sini masuk ${schoolName} dulu, siapa tau ketemu temen sekelas yang seru! Ketik kode jurusanmu yuk!`;
  }

  // 4. Kesehatan / Dokter / Perawat / Bidan -> FARMASI (LPKKK)
  if (
    /\b(dokter|perawat|bidan|suster|medis|kesehatan|rumah sakit|klinik|apoteker|stetoskop|bedah|mantri|suntik|pusing|sakit)\b/i.test(
      c
    )
  ) {
    if (role === "galak") {
      return `Wih mantap mau jadi dokter Kak ${name}! Biar gak salah kasih parasetamol ke Pak Galak, mulai dulu dari jurusan FARMASI! Gas ketik FARMASI di komentar!`;
    }
    if (role === "teliti") {
      return `Cek profil dulu nih Kak ${name}: cita-cita dokter cocok banget seratus persen mulai dari jurusan FARMASI di ${schoolName}! Yuk ketik FARMASI sekarang!`;
    }
    return `Wah keren banget cita-citanya Kak ${name} mau jadi dokter! Langkah awalnya pas banget masuk jurusan FARMASI bareng Bu Ramah, ketik FARMASI yuk!`;
  }

  // 5. Game / Mabar / Push Rank / Hacker / Coding -> RPL
  if (
    /\b(mabar|push rank|mobile legend|ml|ff|free fire|pubg|roblox|valorant|gamer|game|gaming|hacker|programmer|developer|aplikasi|website|komputer|laptop|robot|ai|ngoding|teknologi|esport|dark system)\b/i.test(
      c
    )
  ) {
    if (role === "galak") {
      return `Wuih anak push rank nongol nih Kak ${name}! Daripada emosi mulu ketemu dark system, mending bikin gamenya sendiri di jurusan RPL! Gas ketik RPL sekarang!`;
    }
    if (role === "teliti") {
      return `Catat ya Kak ${name}, bakat gaming dan ngoprek IT paling akurat diarahkan ke jurusan RPL! Coba ketik RPL di komentar biar masuk antrean!`;
    }
    return `Haha seru banget Kak ${name} suka game dan teknologi! Cocok banget masuk jurusan RPL di ${schoolName} biar jago bikin aplikasi, ketik RPL yuk!`;
  }

  // 6. Bisnis / Pengusaha / Konten Kreator / TikToker -> BD (Bisnis Digital)
  if (
    /\b(pengusaha|bos|kaya|sultan|jualan|dagang|olshop|shopee|tiktoker|selebgram|youtuber|konten|kreator|affiliator|ceo|viral|influencer|artis|fyp)\b/i.test(
      c
    )
  ) {
    if (role === "galak") {
      return `Aamiin calon sultan nih Kak ${name}! Biar gak cuma halu doang, pelajari ilmunya di jurusan BD Bisnis Digital! Gas ketik BD di komentar!`;
    }
    return `Wih aura calon pengusaha dan kreator suksesnya udah kerasa Kak ${name}! Jurusan BD Bisnis Digital pas banget buat kamu, ketik BD yuk!`;
  }

  // 7. Keuangan / Bank / Uang / Hitung -> AK (Akuntansi)
  if (
    /\b(bank|teller|duit|uang|cuan|hitung|matematika|pajak|bendahara|kasir|akuntan|gaji|finansial)\b/i.test(
      c
    )
  ) {
    if (role === "galak") {
      return `Haha ngomongin duit langsung semangat ya Kak ${name}! Kalau jago hitung cuan, gas masuk jurusan AK Akuntansi sekarang, ketik AK di komentar!`;
    }
    return `Keren Kak ${name}! Kalau suka dunia bank dan ngatur keuangan, jurusan AK Akuntansi di ${schoolName} cocok banget buat kamu! Yuk ketik AK!`;
  }

  // 8. Perhotelan / Chef / Masak / Kapal Pesiar / Travel -> PH (Perhotelan)
  if (
    /\b(chef|koki|masak|kuliner|pesiar|kapal|pramugari|wisata|travel|jalan|barista|restoran|kafe|cafe|liburan|bintang lima)\b/i.test(
      c
    )
  ) {
    if (role === "galak") {
      return `Wih gaya banget mau kerja di hotel bintang lima Kak ${name}! Boleh tuh, kalau udah jadi chef bikinin makanan buat Pak Galak ya! Gas ketik PH sekarang!`;
    }
    return `Keren banget Kak ${name}, siap kerja kece sambil keliling dunia! Cocok banget masuk jurusan PH Perhotelan, ayo ketik PH di komentar!`;
  }

  // 9. Rebahan / Gabut / Ngantuk / Cita-cita kocak lain
  if (
    /\b(polisi|tentara|tni|pilot|presiden|penyanyi|tidur|rebahan|gabut|ngantuk|bosan|bosen|astronot|superhero|wibu|anime|ngopi|nongkrong)\b/i.test(
      c
    )
  ) {
    if (role === "galak") {
      return `Waduh rebahan mulu nih Kak ${name}, bangun woy! Mending tes nyali di loket Pak Galak, ketik BD, AK, PH, RPL, atau FARMASI sekarang!`;
    }
    if (role === "teliti") {
      return `Hmm Kak Teliti deteksi kadar gabut kamu sudah seratus persen nih Kak ${name}! Yuk isi kegiatan seru dengan ketik BD, AK, PH, RPL, atau FARMASI!`;
    }
    return `Haha santai banget nih Kak ${name}! Biar gak gabut, yuk ikutan seru-seruan antre 3D bareng Bu Ramah, ketik BD, AK, PH, RPL, atau FARMASI ya!`;
  }

  return null;
}

function buildFallbackReply(
  req: AiReplyRequest,
  schoolName: string,
  website: string,
  systemPrompt: string
): string {
  const name = (req.nickname || "Sobat").replace(/[@_]+/g, " ").trim().slice(0, 20);
  const major = req.majorName || req.majorCode || "jurusan impian";
  const officer = (req.officerName || "Petugas").replace(/[^\p{L}\p{N}\s]/gu, "").trim();
  const role = detectOfficerRole(req.officerIndex, req.officerName);

  if (req.testMode) {
    const fact = req.comment
      ? findMatchingKnowledgeFact(req.comment, systemPrompt, schoolName)
      : null;
    if (fact) {
      return `Hai Kak ${name}, ${officer} bantu spill nih! ${fact}. Cek lengkapnya di ${website} ya!`;
    }
    return `Hai gaes dari ${officer} ${schoolName}! Siap nyautin komen kalian pake gaya santai nih, cek juga info di ${website} ya!`;
  }

  if (req.isVip && req.eventType === "gift") {
    return pick([
      `Wih gokil, makasih banget Kak ${name} buat ${req.giftName || "giftnya"}! Langsung auto lolos Beasiswa VIP ${major}, plus dua poin nih!`,
      `Sultan hadir nih gaes! Makasih banyak Kak ${name}! Auto masuk VIP ${major} plus petugas langsung joget!`,
    ]);
  }

  if (req.isVip && req.eventType === "follow") {
    return pick([
      `Mantul banget Kak ${name} udah follow! Jalur Prestasi VIP ${major} langsung kebuka lebar buat kamu nih!`,
      `Asikkk makasih udah follow Kak ${name}! Langsung sah jadi anak VIP ${major} dong!`,
    ]);
  }

  // Non-major / general banter / cita-cita comments -> ALWAYS answer hilariously/wisely in-character BEFORE escorting them out!
  const isGeneralGuest = !req.majorCode && !req.majorName && !req.isVip;
  if (isGeneralGuest) {
    if (req.comment) {
      const careerJoke = buildFunnyCareerSuggestion(
        req.comment,
        name,
        officer,
        role,
        schoolName
      );
      if (careerJoke) {
        return careerJoke;
      }
    }

    const matchedFact = req.comment
      ? findMatchingKnowledgeFact(req.comment, systemPrompt, schoolName)
      : null;
    if (matchedFact) {
      return `Siap Kak ${name}, ${officer} bantu spill ya! ${matchedFact}. Cek lengkapnya di ${website}, sekarang diantar keluar dulu ya!`;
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
      return `Gas Kak ${name}! Buat daftar asli ke ${schoolName}, langsung scan QR di layar atau buka ${website} ya! Sambil main, balik lagi ketik kode jurusanmu!`;
    }

    const shortComment = (req.comment || "").trim().slice(0, 38);
    if (role === "galak") {
      return pick([
        shortComment
          ? `Lah datang ke meja Pak Galak cuma bilang ${shortComment} nih Kak ${name}! Keluar dulu sana, balik lagi kalau udah ketik BD, AK, PH, RPL, atau FARMASI!`
          : `Heh Kak ${name}! Jangan cuma mampir doang, keluar dulu sana lalu balik ketik kode jurusanmu!`,
        `Waduh ada-ada aja nih Kak ${name}! Pak Galak antar keluar dulu ya, nanti balik lagi ketik BD, AK, PH, RPL, atau FARMASI!`,
      ]);
    }
    if (role === "teliti") {
      return pick([
        shortComment
          ? `Hmm Kak Teliti catat komen ${shortComment} dari Kak ${name}, tapi kode jurusannya belum ada nih! Diantar keluar dulu ya, balik lagi ketik BD, AK, PH, RPL, atau FARMASI!`
          : `Halo Kak ${name}, kode jurusanmu belum tertulis di berkas nih! Kak Teliti antar keluar dulu, balik lagi ketik jurusannya ya!`,
      ]);
    }
    return pick([
      shortComment
        ? `Haha asyik banget nih Kak ${name} bilang ${shortComment}! Sambil mikirin jurusan, Bu Ramah antar keluar dulu ya, balik lagi ketik BD, AK, PH, RPL, atau FARMASI!`
        : `Halo Kak ${name}! Makasih udah mampir ngobrol bareng Bu Ramah, balik lagi sambil ketik jurusan favoritmu ya!`,
      `Aduh seru banget sih Kak ${name}! Biar bisa resmi masuk, nanti balik lagi ketik BD, AK, PH, RPL, atau FARMASI ya, sekarang diantar keluar dulu!`,
    ]);
  }

  if (req.decision === "rejected") {
    if (req.rejectionStyle === "cage") {
      return pick([
        `Yah Kak ${name}, map berkasmu ketinggalan di rumah tuh! Masuk kurungan dulu deh, komen lagi atau follow biar bebas VIP!`,
        `Aduh Kak ${name}, kata ${officer} pas fotonya masih pake filter TikTok nih! Masuk penjara berkas dulu ya!`,
      ]);
    }
    if (req.rejectionStyle === "ufo") {
      return pick([
        `Waduh gawat Kak ${name}! ${officer} udah manggil UFO buat jemput kamu nih! Follow yuk biar langsung lolos VIP!`,
        `Haha Kak ${name}, kamu terlalu kece sampai dijemput UFO nih! Komen lagi atau cek daftarnya di ${website} ya!`,
      ]);
    }
    if (req.rejectionStyle === "ojol") {
      return pick([
        `Aduh maaf nih Kak ${name}, berkasmu belum lolos! Tuh Abang Ojol udah bunyiin klakson tin-tin siap bonceng kamu pulang, balik lagi sambil follow biar VIP ya!`,
        `Waduh Kak ${name}, ${officer} udah pesenin Go-Pulang buat kamu tuh! Pegangan yang kenceng di belakang Abang Ojol ya, komen lagi nanti!`,
      ]);
    }
    if (req.rejectionStyle === "ambulance") {
      return pick([
        `Waduh darurat banget Kak ${name}, ${officer} sampai panggilin ambulans wee-woo nih! Hati-hati di jalan, komen lagi atau follow biar langsung lolos VIP!`,
        `Aduh Kak ${name}, jantung aman gak nih habis ditolak ${officer}? Tuh mobil ambulans udah nyala sirinenya siap jemput kamu!`,
      ]);
    }
    if (req.rejectionStyle === "cannon") {
      return pick([
        `Waduh maaf Kak ${name}, berkas belum lengkap nih! Masuk meriam raksasa dulu ya, siap-siap meluncur ke awan! Balik lagi ketik jurusanmu!`,
        `Haha siap-siap Kak ${name}, ${officer} udah nyiapin meriam sirkus nih! Nanti balik lagi atau follow biar anti meledak ya!`,
      ]);
    }
    return pick([
      `Waduh Kak ${name}, ${officer} lagi gak mood nih! Terbang dulu ya ke langit, komen lagi atau follow biar anti tendang!`,
      `Yah maaf banget Kak ${name}, berkasnya belum cocok sama ${officer} nih! Meluncur dulu ke angkasa ya!`,
    ]);
  }

  if (req.decision === "accepted") {
    return pick([
      `Wih mantap banget Kak ${name}, lolos simulasi di ${major}! Langsung ganti Putih Abu-Abu, dan buat daftar aslinya cek ${website} ya!`,
      `Asikkk Kak ${name}, ${officer} langsung ACC kamu di ${major}! Buat daftar beneran ke ${schoolName}, tinggal scan QR atau buka ${website}!`,
      `Gokil Kak ${name}, lolos mulus di ${major}! Siap jadi anak SMK kece, jangan lupa lanjut daftar aslinya di ${website} ya!`,
    ]);
  }

  return `Hai Kak ${name}! Yuk gas pilih jurusan favoritmu di ${schoolName}, ketik BD, AK, PH, RPL, atau FARMASI di komen ya!`;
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
      {
        ok: true,
        source: "disabled",
        reply: null,
      },
      { status: 200, headers: CORS_HEADERS }
    );
  }

  // If no API key is configured, return crisp local smart reply immediately
  const apiKey = (
    (body.testMode && body.testApiKey !== undefined
      ? body.testApiKey
      : config.geminiApiKey) ||
    process.env.GEMINI_API_KEY ||
    ""
  ).trim();
  if (!apiKey) {
    return Response.json(
      {
        ok: true,
        source: "local",
        reply: fallbackText,
      },
      { status: 200, headers: CORS_HEADERS }
    );
  }

  const model =
    (body.testMode && body.testModel ? body.testModel : config.geminiModel) ||
    "gemini-2.5-flash";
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
  const officerCleanLabel = officer.replace(/[^\p{L}\p{N}\s]/gu, "").trim() || "Petugas";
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
      ? "dikurung penjara besi"
      : body.rejectionStyle === "ufo"
        ? "dijemput piring terbang UFO"
        : body.rejectionStyle === "ojol"
          ? "dijemput Abang Ojol naik motor matic"
          : body.rejectionStyle === "ambulance"
            ? "dijemput mobil ambulans bersirine"
            : body.rejectionStyle === "cannon"
              ? "ditembak pakai meriam sirkus raksasa"
              : "ditendang terbang keluar";
  const verdictDesc = body.testMode
    ? "Menjawab pertanyaan uji coba dari operator studio berdasarkan data resmi sekolah."
    : body.isVip
      ? `DITERIMA VIP (${body.eventType === "gift" ? `mengirim gift ${body.giftName || "hadiah"}` : "baru follow"}) untuk jurusan ${body.majorName || body.majorCode}.`
      : isGeneralGuestEvent
        ? `Penonton datang langsung ke meja loket dengan komentar bebas (belum memilih jurusan). Tanggapi dulu komentarnya dengan lucu/bijak/galak sesuai karakter ${officer} + beri saran jurusan yang cocok, lalu di akhir kalimat beri kode santai bahwa dia akan diantar keluar (${exitMethod}) supaya balik lagi sambil ketik kode jurusan!`
        : body.decision === "accepted"
          ? `DITERIMA masuk jurusan ${body.majorName || body.majorCode} dan seragamnya akan berubah jadi Putih Abu-Abu.`
          : `DITOLAK oleh ${officer} dan akan kena adegan kocak: ${exitMethod}.`;

  const prompt = [
    `Kamu adalah "${officer}", petugas panitia SPMB 3D di TikTok Live milik ${config.schoolName}.`,
    `Website resmi pendaftaran sekolah: ${config.schoolWebsite}.`,
    personaGuide,
    activeSystemPrompt
      ? `\n=== BASIS PENGETAHUAN & INSTRUKSI KHUSUS SEKOLAH (WAJIB DIIKUTI) ===\n${activeSystemPrompt}\n=== AKHIR DATA SEKOLAH ===\n`
      : "",
    `Nama penonton: ${body.nickname || "Penonton"}.`,
    `Komentar / pertanyaan penonton: "${body.comment || "(tidak ada komentar)"}"`,
    `Konteks adegan saat ini: ${verdictDesc}`,
    `Aturan balasan WAJIB:`,
    `- DILARANG KERAS memakai bahasa baku atau kaku! Jangan pernah pakai kata formal seperti "tidak", "sudah", "Anda", "silakan", "terima kasih banyak", "informasi", "apabila", "mengikuti", "memilih".`,
    `- WAJIB memakai bahasa obrolan sehari-hari yang akrab, santai, lucu, dan gaul sopan khas host TikTok Live Indonesia (pakai kata kayak: gak, udah, banget, nih, lho, dong, yuk, gas, deh, cuma, aja, emang, makasih, mantul, gokil, wih, lah, waduh) dan 100% SESUAI KARAKTER ${officer}!`,
    `- Jika penonton bertanya info sekolah atau cara daftar beneran/asli (jurusan, syarat, alamat, pendaftaran, beasiswa), jawab AKURAT sesuai Data Resmi Sekolah di atas dengan bahasa santai ngobrol, dan ingatkan bahwa game ini simulasi — untuk daftar asli tinggal scan QR di layar, buka ${config.schoolWebsite}, atau klik link di bio.`,
    `- Jika penonton DITERIMA di simulasi game, selain memberi selamat ganti seragam Putih Abu-Abu, sesekali selipkan ajakan santai untuk lanjut daftar aslinya di ${config.schoolWebsite}.`,
    `- Jika penonton bercanda, menggoda petugas, mau gantiin petugas, tanya makanan/seblak, curhat, mabar, atau sebut cita-cita tanpa menyebut jurusan, tanggapi dulu dengan sangat lucu sesuai sifat ${officer}, lalu selipkan saran jurusan yang cocok di ${config.schoolName} (dokter/kesehatan -> FARMASI, gamer/coding -> RPL, pengusaha/konten -> BD, bank/duit -> AK, chef/jajanan/travel -> PH) dan ajak ketik kode jurusannya!`,
    `- Maksimal 1-2 kalimat pendek (maks 28 kata) biar enak, cair, dan gak kepanjangan pas dibacain suara TTS.`,
    `- Tanpa emoji, tanpa tanda bintang markdown, tanpa tanda kutip.`,
    `- Jika ditolak, goda dengan alasan lucu singkat sesuai karakter ${officer} lalu sebutkan nasib kocaknya (${exitMethod}).`,
  ]
    .filter(Boolean)
    .join("\n");

  const invokeGemini = async (targetModel: string, timeoutMs: number) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    const generationConfig: Record<string, unknown> = {
      temperature: 0.88,
      maxOutputTokens: 160,
    };
    if (/gemini-2\.5/i.test(targetModel)) {
      generationConfig.thinkingConfig = { thinkingBudget: 0 };
    }
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          targetModel
        )}:generateContent?key=${encodeURIComponent(apiKey)}`,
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
      return res;
    } finally {
      clearTimeout(timeout);
    }
  };

  try {
    const timeoutMs = body.testMode ? 9000 : 5500;
    let res = await invokeGemini(model, timeoutMs);

    // If a deprecated/retired model returns 404, seamlessly retry with gemini-flash-lite-latest!
    if (res.status === 404 && model !== "gemini-flash-lite-latest") {
      res = await invokeGemini("gemini-flash-lite-latest", timeoutMs);
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return Response.json(
        {
          ok: true,
          source: "local-fallback",
          reply: fallbackText,
          geminiError: `HTTP ${res.status}: ${errText.slice(0, 140)}`,
        },
        { status: 200, headers: CORS_HEADERS }
      );
    }

    const data = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const rawReply =
      data.candidates?.[0]?.content?.parts?.[0]?.text
        ?.replace(/[*_`"#]/g, "")
        .replace(/\s+/g, " ")
        .trim() || "";

    return Response.json(
      {
        ok: true,
        source: rawReply ? "gemini" : "local-fallback",
        reply: rawReply ? rawReply.slice(0, 220) : fallbackText,
      },
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (err) {
    return Response.json(
      {
        ok: true,
        source: "local-fallback",
        reply: fallbackText,
        geminiError: err instanceof Error ? err.message : "Timeout",
      },
      { status: 200, headers: CORS_HEADERS }
    );
  }
}
