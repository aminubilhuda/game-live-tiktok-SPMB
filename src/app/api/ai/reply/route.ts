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
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function buildFallbackReply(req: AiReplyRequest, schoolName: string, website: string): string {
  const name = (req.nickname || "Sobat").replace(/[@_]+/g, " ").trim().slice(0, 20);
  const major = req.majorName || req.majorCode || "jurusan impian";
  const officer = (req.officerName || "Petugas").replace(/[^\p{L}\p{N}\s]/gu, "").trim();

  if (req.testMode) {
    return `Halo dari ${officer} ${schoolName}! Siap jawab komentar penonton secara otomatis, cek info di ${website}!`;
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

  // Unmatched general chat / Q&A
  const text = (req.comment || "").toLowerCase();
  if (text.includes("daftar") || text.includes("biaya") || text.includes("web") || text.includes("link") || text.includes("info") || text.includes("kapan")) {
    return `Halo Kak ${name}! Info pendaftaran resmi ${schoolName} bisa langsung dicek di ${website}. Mau coba simulasi? Ketik kode jurusanmu di komentar ya!`;
  }

  return pick([
    `Halo Kak ${name}! Makasih sudah mampir di live ${schoolName}. Ketik kode jurusanmu di komentar biar bisa ikut antrean 3D!`,
    `Hai Kak ${name}! Semangat terus ya, yuk pilih jurusan favoritmu di komentar sekarang juga!`,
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

  const fallbackText = buildFallbackReply(
    body,
    config.schoolName,
    config.schoolWebsite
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
  const verdictDesc =
    body.testMode
      ? "Sapaan tes koneksi AI untuk operator studio."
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
    `Kamu adalah "${officer}", petugas panitia SPMB 3D yang kocak, ekspresif, dan akrab di TikTok Live milik ${config.schoolName}.`,
    `Website resmi pendaftaran sekolah: ${config.schoolWebsite}.`,
    `Nama penonton: ${body.nickname || "Penonton"}.`,
    `Komentar penonton: "${body.comment || "(tidak ada komentar)"}"`,
    `Konteks adegan saat ini: ${verdictDesc}`,
    `Aturan balasan WAJIB:`,
    `- Bahasa Indonesia santai, lucu, ramah, gaya host TikTok Live anak SMK.`,
    `- Maksimal 1-2 kalimat pendek (maks 22 kata) agar enak langsung dibacakan suara TTS.`,
    `- Tanpa emoji, tanpa tanda bintang markdown, tanpa tanda kutip.`,
    `- Jika penonton bertanya soal pendaftaran/biaya/website, sebutkan alamat ${config.schoolWebsite}.`,
    `- Jika ditolak, goda dengan alasan lucu singkat sesuai karakter ${officer} lalu sebutkan nasib kocaknya (ditendang / masuk kurungan / dijemput UFO).`,
  ].join("\n");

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
            temperature: 0.9,
            maxOutputTokens: 90,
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
        reply: rawReply ? rawReply.slice(0, 190) : fallbackText,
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
