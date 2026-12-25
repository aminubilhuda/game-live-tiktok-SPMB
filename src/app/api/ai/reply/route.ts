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
  officerName?: string | null;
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

/**
 * Super relaxed, hilarious, non-stiff Indonesian TikTok Live banter engine!
 * Reacts naturally to random jokes (seblak, bakso, pinjem seratus, mabar, jodoh, dokter, etc.)
 * and weaves in a fun major recommendation without sounding robotic.
 */
function buildFunnyCareerSuggestion(
  comment: string,
  name: string,
  officer: string,
  schoolName: string
): string | null {
  const c = comment.toLowerCase();

  // 1. Jajanan / Makanan / Minuman (seblak, bakso, mie ayam, es teh, kopi, geprek, dll!)
  const foodMatch = c.match(
    /\b(seblak|bakso|mie ayam|mi ayam|cilok|cireng|es teh|kopi|geprek|ayam geprek|nasi padang|martabak|gorengan|sate|soto|nasgor|nasi goreng|boba|mixue|pentol|batagor|siomay|indomie|mie)\b/i
  );
  if (foodMatch || /\b(laper|lapar|jajan|makan|warung|kantin)\b/i.test(c)) {
    const food = foodMatch ? foodMatch[1].toLowerCase() : "jajanan enak";
    return pick([
      `Lah nanya ${food} kok di sini sih Kak ${name}! Ya udah ayo berangkat beli ${food} bareng ${officer}, tapi kamu yang bayarin ya! Habis makan ketik PH Perhotelan yuk!`,
      `Waduh Kak ${name}, ini loket SPMB bukan warung ${food}! Tapi boleh juga tuh, ayo gas bareng ${officer} cari ${food} yang pedes! Jangan lupa ketik PH atau BD ya!`,
      `Hahaha lagi ngidam ${food} ya Kak ${name}? Bilang aja dari tadi, ${officer} juga laper nih, ayo meluncur! Kalau hobi kuliner cocok banget masuk PH Perhotelan lho!`,
    ]);
  }

  // 2. Pinjem duit / Utang / Tanggal tua / Cuan
  if (/\b(pinjem|pinjam|seratus|utang|hutang|bokek|tanggal tua|miskin|duitnya)\b/i.test(c)) {
    return pick([
      `Waduh pinjem seratus ke ${officer} nih Kak ${name}? Dompet ${officer} aja isinya cuma struk indomaret! Mending masuk AK Akuntansi biar jago ngatur cuan, ketik AK yuk!`,
      `Haha sabar dulu Kak ${name}, ${officer} juga lagi nunggu cair! Biar masa depan anti bokek, gas pilih jurusan AK atau BD di komentar yuk!`,
    ]);
  }

  // 3. Jodoh / Pacar / Mantan / Jomblo / Bucin / Nikah
  if (/\b(jodoh|pacar|jomblo|mantan|galau|bucin|nikah|gebetan|crush|ganteng|cantik|sayang|cinta)\b/i.test(c)) {
    return pick([
      `Walah nyari jodoh kok di loket pendaftaran sih Kak ${name}! Sini ikut antrean dulu sama ${officer}, siapa tau ketemu temen sekelas yang cocok! Ketik BD, AK, PH, RPL, atau FARMASI yuk!`,
      `Hahaha santai Kak ${name}, urusan hati nanti dulu, sekarang kejar masa depan kece bareng ${officer}! Coba ketik kode jurusanmu di komentar!`,
    ]);
  }

  // 4. Kesehatan / Dokter / Perawat / Bidan -> FARMASI (LPKKK)
  if (
    /\b(dokter|perawat|bidan|suster|medis|kesehatan|rumah sakit|klinik|apoteker|stetoskop|bedah|mantri|suntik|pusing|sakit)\b/i.test(
      c
    )
  ) {
    return pick([
      `Haha siap Dokter masa depan Kak ${name}! Biar gak salah kasih resep parasetamol, pemanasan dulu dong di jurusan FARMASI bareng ${officer}! Gas ketik FARMASI di komentar!`,
      `Wih keren banget Kak ${name} mau jadi dokter! Langkah awalnya cocok banget nih masuk FARMASI di ${schoolName}, yuk ketik FARMASI biar langsung maju ke loket!`,
    ]);
  }

  // 5. Game / Mabar / Push Rank / Hacker / Coding -> RPL
  if (
    /\b(mabar|push rank|mobile legend|ml|ff|free fire|pubg|roblox|valorant|gamer|game|gaming|hacker|programmer|developer|aplikasi|website|komputer|laptop|robot|ai|ngoding|teknologi|esport|dark system)\b/i.test(
      c
    )
  ) {
    return pick([
      `Wuih anak mabar hadir nih Kak ${name}! Daripada kalah mulu ketemu dark system, mending bikin gamenya sendiri di jurusan RPL bareng ${officer}! Gas ketik RPL yuk!`,
      `Haha siap calon suhu IT Kak ${name}! Kalau suka ngoprek game atau coding, RPL cocok banget buat kamu! Coba ketik RPL di komentar sekarang!`,
    ]);
  }

  // 6. Bisnis / Pengusaha / Konten Kreator / TikToker -> BD (Bisnis Digital)
  if (
    /\b(pengusaha|bos|kaya|sultan|jualan|dagang|olshop|shopee|tiktoker|selebgram|youtuber|konten|kreator|affiliator|ceo|viral|influencer|artis|fyp)\b/i.test(
      c
    )
  ) {
    return pick([
      `Aamiin calon sultan muda nih Kak ${name}! Biar kontennya FYP terus gak cuma lewat beranda sendiri, cocok banget masuk BD Bisnis Digital! Yuk ketik BD sekarang!`,
      `Wih aura bos besarnya udah berasa banget Kak ${name}! Ayo ngobrol bareng ${officer}, jurusan BD pas banget buat kamu, ketik BD yuk!`,
    ]);
  }

  // 7. Keuangan / Bank / Uang / Hitung -> AK (Akuntansi)
  if (
    /\b(bank|teller|duit|uang|cuan|hitung|matematika|pajak|bendahara|kasir|akuntan|gaji|finansial)\b/i.test(
      c
    )
  ) {
    return pick([
      `Haha yang penting cuannya ngalir terus ya Kak ${name}! Kalau hobi ngitung duit, jurusan AK Akuntansi cocok banget tuh! Gas ketik AK di komentar!`,
      `Wih calon bos bank hadir nih Kak ${name}! Langsung gas masuk jurusan AK Akuntansi bareng ${officer}, ketik AK yuk!`,
    ]);
  }

  // 8. Perhotelan / Chef / Masak / Kapal Pesiar / Travel -> PH (Perhotelan)
  if (
    /\b(chef|koki|masak|kuliner|pesiar|kapal|pramugari|wisata|travel|jalan|barista|restoran|kafe|cafe|liburan|bintang lima)\b/i.test(
      c
    )
  ) {
    return pick([
      `Wih keren banget Kak ${name}, siap jalan-jalan sambil kerja kece! Cocok banget masuk jurusan PH Perhotelan, ayo ketik PH di komentar!`,
      `Haha mantap Kak ${name}! Biar makin jago gaya pelayanan hotel bintang lima, langsung gas pilih PH Perhotelan ya, ketik PH sekarang!`,
    ]);
  }

  // 9. Rebahan / Gabut / Ngantuk / Cita-cita kocak lain
  if (
    /\b(polisi|tentara|tni|pilot|presiden|penyanyi|tidur|rebahan|gabut|ngantuk|bosan|bosen|astronot|superhero|wibu|anime|ngopi|nongkrong)\b/i.test(
      c
    )
  ) {
    return pick([
      `Haha santai banget nih Kak ${name}! Daripada rebahan doang, mending ikut seru-seruan di loket bareng ${officer}! Coba ketik BD, AK, PH, RPL, atau FARMASI yuk!`,
      `Waduh ada-ada aja nih Kak ${name}, ${officer} sampai ngakak bacanya! Ayo tes hoki kamu sekarang, ketik BD, AK, PH, RPL, atau FARMASI di komentar!`,
    ]);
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

  if (req.testMode) {
    const fact = req.comment
      ? findMatchingKnowledgeFact(req.comment, systemPrompt, schoolName)
      : null;
    if (fact) {
      return `Halo Kak ${name}, ${officer} bantu jawab ya! ${fact}. Info lengkap ada di ${website}!`;
    }
    return `Halo dari ${officer} ${schoolName}! Siap jawab komentar penonton berdasarkan data sekolah, cek info lengkap di ${website}!`;
  }

  if (req.isVip && req.eventType === "gift") {
    return pick([
      `Wah makasih banget Kak ${name} atas ${req.giftName || "hadiahnya"}! Langsung masuk jalur Beasiswa VIP ${major}, plus dua poin!`,
      `Sultan hadir! Terima kasih Kak ${name}! Auto lolos VIP ${major} plus petugas joget!`,
    ]);
  }

  if (req.isVip && req.eventType === "follow") {
    return pick([
      `Mantap Kak ${name} sudah follow! Jalur Prestasi VIP ${major} langsung kebuka lebar buat kamu!`,
      `Selamat datang Kak ${name}! Karena sudah follow, langsung resmi jadi siswa VIP ${major}!`,
    ]);
  }

  if (req.decision === "rejected") {
    if (req.rejectionStyle === "cage") {
      return pick([
        `Waduh Kak ${name}, map berkasnya ketinggalan di rumah! Masuk kurungan dulu ya, komen lagi atau follow biar bebas VIP!`,
        `Aduh Kak ${name}, ${officer} bilang pas fotonya masih pakai filter TikTok! Masuk penjara berkas dulu deh!`,
      ]);
    }
    if (req.rejectionStyle === "ufo") {
      return pick([
        `Gawat Kak ${name}! ${officer} manggil UFO buat jemput kamu karena berkas belum lengkap! Follow biar langsung VIP!`,
        `Waduh Kak ${name}, kamu terlalu keren sampai diculik UFO! Komen lagi atau daftar resmi di ${website}!`,
      ]);
    }
    return pick([
      `Waduh Kak ${name}, ${officer} lagi galak nih! Terbang dulu ke langit, komen lagi atau follow biar anti tendang!`,
      `Maaf Kak ${name}, berkasnya belum cocok sama ${officer}! Meluncur dulu ke angkasa ya!`,
    ]);
  }

  if (req.decision === "accepted") {
    return pick([
      `Keren Kak ${name}! Kamu resmi diterima di ${major}! Langsung ganti seragam Putih Abu-Abu sekarang!`,
      `Selamat Kak ${name}, ${officer} langsung ACC berkasmu untuk ${major}! Info daftar resmi ada di ${website}!`,
      `Mantap banget Kak ${name}! Selamat bergabung di ${major} ${schoolName}, siap jadi siswa kece!`,
    ]);
  }

  // Unmatched general chat / Q&A -> 1) funny banter/career suggestion, 2) custom school knowledge fact!
  if (req.comment) {
    const careerJoke = buildFunnyCareerSuggestion(
      req.comment,
      name,
      officer,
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
    return `Siap Kak ${name}, ${officer} bantu spill ya! ${matchedFact}. Cek lengkapnya di ${website}!`;
  }

  const text = (req.comment || "").toLowerCase();
  if (
    text.includes("daftar") ||
    text.includes("biaya") ||
    text.includes("web") ||
    text.includes("link") ||
    text.includes("info") ||
    text.includes("kapan") ||
    text.includes("alamat") ||
    text.includes("syarat")
  ) {
    return `Gas Kak ${name}! Info lengkap pendaftaran ${schoolName} ada di ${website}. Sambil kepo, yuk tes hoki ketik kode jurusanmu di komentar!`;
  }

  const shortComment = (req.comment || "").trim().slice(0, 38);
  return pick([
    shortComment
      ? `Haha santai banget nih Kak ${name} bilang ${shortComment}! Ayo ngobrol bareng ${officer}, sekalian tes hoki ketik BD, AK, PH, RPL, atau FARMASI yuk!`
      : `Halo Kak ${name}! Santai dulu di live bareng ${officer}, yuk ketik jurusan favoritmu di komentar biar karaktermu maju!`,
    `Waduh ada-ada aja nih Kak ${name}, ${officer} sampai senyum-senyum bacanya! Coba dong ketik BD, AK, PH, RPL, atau FARMASI di komentar!`,
  ]);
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
  const officer = (body.officerName || "Petugas SPMB").trim();
  const verdictDesc = body.testMode
    ? "Menjawab pertanyaan uji coba dari operator studio berdasarkan data resmi sekolah."
    : body.isVip
      ? `DITERIMA VIP (${body.eventType === "gift" ? `mengirim gift ${body.giftName || "hadiah"}` : "baru follow"}) untuk jurusan ${body.majorName || body.majorCode}.`
      : body.decision === "accepted"
        ? `DITERIMA masuk jurusan ${body.majorName || body.majorCode} dan seragamnya akan berubah jadi Putih Abu-Abu.`
        : body.decision === "rejected"
          ? `DITOLAK oleh ${officer} dan akan kena adegan kocak: ${
              body.rejectionStyle === "cage"
                ? "dikurung penjara besi"
                : body.rejectionStyle === "ufo"
                  ? "diculik piring terbang UFO"
                  : "ditendang terbang ke langit"
            }.`
          : "Komentar umum / pertanyaan penonton (belum menyebut jurusan).";

  const prompt = [
    `Kamu adalah "${officer}", petugas panitia SPMB 3D yang kocak, ekspresif, dan informatif di TikTok Live milik ${config.schoolName}.`,
    `Website resmi pendaftaran sekolah: ${config.schoolWebsite}.`,
    activeSystemPrompt
      ? `\n=== BASIS PENGETAHUAN & INSTRUKSI KHUSUS SEKOLAH (WAJIB DIIKUTI) ===\n${activeSystemPrompt}\n=== AKHIR DATA SEKOLAH ===\n`
      : "",
    `Nama penonton: ${body.nickname || "Penonton"}.`,
    `Komentar / pertanyaan penonton: "${body.comment || "(tidak ada komentar)"}"`,
    `Konteks adegan saat ini: ${verdictDesc}`,
    `Aturan balasan WAJIB:`,
    `- WAJIB santai, lucu, enjoy, akrab, dan TIDAK kaku! Jangan pernah pakai bahasa formal robot seperti "Terima kasih telah berkunjung" atau "Silakan mengunjungi tautan berikut".`,
    `- Pakai gaya obrolan TikTok Live Indonesia yang natural dan seru (misal pakai "Lah", "Waduh", "Haha", "Gas", "Ayo", "Yuk"), tetap sopan dan ramah anak SMK.`,
    `- Contoh gaya balasan yang disukai: kalau ada yang komen nyeleneh seperti "pak seblak ada?" -> balas santai kayak "Lah nanya seblak kok di sini sih Kak, ayo berangkat beli seblak sama Pak Galak! Tapi sambil jalan pilih jurusan dulu ya!".`,
    `- Jika penonton bertanya info sekolah (jurusan, syarat, alamat, pendaftaran, beasiswa), jawab AKURAT sesuai Data Resmi Sekolah di atas dengan nada santai; jangan mengarang data yang tidak tertulis — arahkan ke ${config.schoolWebsite}.`,
    `- Jika penonton berkomentar soal cita-cita, makanan, curhat, mabar, atau hal receh tanpa menyebut jurusan, ikutin candaannya dulu biar ngakak, lalu selipkan saran jurusan yang paling pas di ${config.schoolName} (dokter/kesehatan -> FARMASI, gamer/coding -> RPL, pengusaha/konten -> BD, bank/duit -> AK, chef/jajanan/travel -> PH) dan ajak ketik kode jurusannya!`,
    `- Maksimal 1-2 kalimat pendek (maks 30 kata) agar enak langsung dibacakan suara TTS.`,
    `- Tanpa emoji, tanpa tanda bintang markdown, tanpa tanda kutip.`,
    `- Jika ditolak, goda dengan alasan lucu singkat sesuai karakter ${officer} lalu sebutkan nasib kocaknya (ditendang / masuk kurungan / dijemput UFO).`,
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3800);

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.85,
            maxOutputTokens: 110,
          },
        }),
      }
    );
    clearTimeout(timeout);

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return Response.json(
        {
          ok: true,
          source: "local-fallback",
          reply: fallbackText,
          geminiError: `HTTP ${res.status}: ${errText.slice(0, 120)}`,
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
