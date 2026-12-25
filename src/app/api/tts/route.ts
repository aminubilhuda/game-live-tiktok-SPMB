import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

interface TtsCacheEntry {
  audio: Uint8Array;
  voiceLabel: string;
  createdAt: number;
}

const MAX_CACHE = 80;
const CACHE_TTL_MS = 15 * 60 * 1000;

declare global {
  var __spmbTtsCache: Map<string, TtsCacheEntry> | undefined;
}

function getCache(): Map<string, TtsCacheEntry> {
  if (!globalThis.__spmbTtsCache) {
    globalThis.__spmbTtsCache = new Map();
  }
  return globalThis.__spmbTtsCache;
}

function sanitizeText(input: string): string {
  return input
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "")
    .replace(/[&<>"]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 260);
}

/**
 * Converts formal/baku Indonesian words into warm, casual everyday spoken Indonesian
 * and clarifies acronyms so Google ID / Neural TTS sounds natural, friendly & akrab!
 */
function casualizeForSpeech(input: string, isViewerComment: boolean): string {
  let out = sanitizeText(input);

  // Clean natural Indonesian pronunciation for common school/live acronyms
  out = out
    .replace(/\bVIP\b/gi, "vi ai pi")
    .replace(/\bACC\b/g, "a ce ce")
    .replace(/\bSPMB\b/gi, "es pe em be")
    .replace(/\bSMK\b/gi, "es em ka")
    .replace(/\bLPKKK\b/gi, "el pe ka")
    .replace(/\bLPKK\b/gi, "el pe ka")
    .replace(/\bRPL\b/g, "er pe el")
    .replace(/\bBD\b/g, "be de")
    .replace(/\bAK\b/g, "a ka")
    .replace(/\bPH\b/g, "pe ha")
    .replace(/\bIT\b/g, "ai ti")
    .replace(/\bUFO\b/gi, "yu ef o")
    .replace(/\bFYP\b/gi, "ef ye pe");

  // Keep viewer's own words intact; only casualize Officer / host replies!
  if (isViewerComment) {
    return out;
  }

  const replacements: Array<[RegExp, string]> = [
    [/\bterima kasih banyak\b/gi, "makasih banyak"],
    [/\bterima kasih\b/gi, "makasih"],
    [/\bterlebih dahulu\b/gi, "dulu"],
    [/\bapabila\b/gi, "kalau"],
    [/\bjika\b/gi, "kalau"],
    [/\btidak\b/gi, "gak"],
    [/\bsudah\b/gi, "udah"],
    [/\btetapi\b/gi, "tapi"],
    [/\bnamun\b/gi, "tapi"],
    [/\bmengapa\b/gi, "kenapa"],
    [/\bbagaimana\b/gi, "gimana"],
    [/\bapakah\b/gi, "apa"],
    [/\bsaja\b/gi, "aja"],
    [/\bhanya\b/gi, "cuma"],
    [/\bseperti\b/gi, "kayak"],
    [/\bmemang\b/gi, "emang"],
    [/\bbegini\b/gi, "gini"],
    [/\bbegitu\b/gi, "gitu"],
    [/\bsedikit\b/gi, "dikit"],
    [/\bsilakan\b/gi, "yuk"],
    [/\bsilahkan\b/gi, "yuk"],
    [/\bsegera\b/gi, "cepetan"],
    [/\banda\b/gi, "kamu"],
    [/\binformasi\b/gi, "info"],
    [/\bdapat\b/gi, "bisa"],
    [/\bsangat\b/gi, "bener-bener"],
    [/\bharus\b/gi, "kudu"],
    [/\bberikut\b/gi, "ini"],
    [/\bmelihat\b/gi, "liat"],
    [/\bmemberi\b/gi, "ngasih"],
    [/\bmemberikan\b/gi, "ngasih"],
    [/\bmemilih\b/gi, "milih"],
    [/\bmendaftar\b/gi, "daftar"],
    [/\bmengikuti\b/gi, "ngikutin"],
  ];

  for (const [pattern, replacement] of replacements) {
    out = out.replace(pattern, replacement);
  }

  return out.replace(/\s+/g, " ").trim();
}

/** Splits text into natural chunks <= 175 chars for Google ID TTS without breaking words. */
function splitChunks(text: string, maxLen = 175): string[] {
  if (text.length <= maxLen) return [text];
  const parts = text.split(/(?<=[.!?,\s])\s*/);
  const chunks: string[] = [];
  let current = "";
  for (const part of parts) {
    if (!part) continue;
    if ((current + " " + part).trim().length <= maxLen) {
      current = (current + " " + part).trim();
    } else {
      if (current) chunks.push(current);
      if (part.length > maxLen) {
        chunks.push(part.slice(0, maxLen));
        current = part.slice(maxLen).trim();
      } else {
        current = part.trim();
      }
    }
  }
  if (current) chunks.push(current);
  return chunks.slice(0, 3);
}

/** Ultra-fast (~250-450ms) fluent Indonesian MP3 via Google ID TTS! */
async function synthesizeGoogleFast(text: string): Promise<Buffer> {
  const chunks = splitChunks(text, 175);
  const buffers = await Promise.all(
    chunks.map(async (chunk) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3200);
      try {
        const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=id&client=tw-ob&q=${encodeURIComponent(
          chunk
        )}`;
        const res = await fetch(url, {
          signal: controller.signal,
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
            Referer: "https://translate.google.com/",
          },
        });
        if (!res.ok) throw new Error(`Google TTS HTTP ${res.status}`);
        const arr = await res.arrayBuffer();
        if (arr.byteLength === 0) throw new Error("Empty Google TTS audio");
        return Buffer.from(arr);
      } finally {
        clearTimeout(timer);
      }
    })
  );
  return Buffer.concat(buffers);
}

function resolveNeuralVoice(
  gender?: string,
  role?: string
): { voiceName: string; pitch: string; rateOffset: number } {
  const g = (gender || "").toLowerCase();
  const r = (role || "").toLowerCase();

  if (g === "male" || r === "galak") {
    return { voiceName: "id-ID-ArdiNeural", pitch: "-2Hz", rateOffset: 4 };
  }
  if (g === "viewer-male") {
    return { voiceName: "id-ID-ArdiNeural", pitch: "+4Hz", rateOffset: 8 };
  }
  if (g === "viewer-female") {
    return { voiceName: "id-ID-GadisNeural", pitch: "+3Hz", rateOffset: 8 };
  }
  if (g === "neutral" || r === "teliti") {
    return { voiceName: "id-ID-GadisNeural", pitch: "-2Hz", rateOffset: 6 };
  }
  return { voiceName: "id-ID-GadisNeural", pitch: "+4Hz", rateOffset: 6 };
}

/** Fresh-socket Edge Neural synthesis (no stale-socket 6.5s hang!) */
async function synthesizeEdgeNeural(
  text: string,
  voiceName: string,
  rateStr: string,
  pitch: string
): Promise<Buffer> {
  const tts = new MsEdgeTTS({
    connectionTimeoutMs: 3200,
    synthesisTimeoutMs: 4500,
  });
  try {
    await tts.setMetadata(
      voiceName,
      OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3
    );
    const { audioStream } = tts.toStream(text, { rate: rateStr, pitch });
    const chunks: Buffer[] = [];
    for await (const chunk of audioStream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const combined = Buffer.concat(chunks);
    if (combined.byteLength === 0) throw new Error("Empty Edge Neural audio");
    return combined;
  } finally {
    try {
      tts.close();
    } catch {
      // Ignore
    }
  }
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: Request) {
  let body: {
    text?: string;
    provider?: "fast" | "neural";
    gender?: string;
    role?: string;
    rate?: number;
  } = {};

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json(
      { ok: false, error: "Invalid JSON" },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const isViewer = (body.gender || "").toLowerCase().startsWith("viewer");
  const cleanText = casualizeForSpeech(body.text || "", isViewer);
  if (!cleanText) {
    return Response.json(
      { ok: false, error: "Empty text" },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const provider = body.provider === "neural" ? "neural" : "fast";
  const { voiceName, pitch, rateOffset } = resolveNeuralVoice(
    body.gender,
    body.role
  );

  const userRate =
    typeof body.rate === "number" && Number.isFinite(body.rate)
      ? Math.max(0.7, Math.min(1.5, body.rate))
      : 1.05;
  const pct = Math.round((userRate - 1) * 100) + rateOffset;
  const rateStr = `${pct >= 0 ? "+" : ""}${Math.max(-35, Math.min(55, pct))}%`;

  const cacheKey =
    provider === "fast"
      ? `fast|${cleanText}`
      : `neural|${voiceName}|${pitch}|${rateStr}|${cleanText}`;

  const cache = getCache();
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.createdAt < CACHE_TTL_MS) {
    return new Response(new Uint8Array(cached.audio), {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        "Content-Type": "audio/mpeg",
        "Cache-Control": "public, max-age=900",
        "X-TTS-Voice": cached.voiceLabel,
      },
    });
  }

  try {
    let combined: Buffer;
    let voiceLabel: string;

    if (provider === "fast") {
      try {
        combined = await synthesizeGoogleFast(cleanText);
        voiceLabel = "google-id-fast";
      } catch {
        // Automatic fallback to Edge Neural if Google TTS ever rejects
        combined = await synthesizeEdgeNeural(
          cleanText,
          voiceName,
          rateStr,
          pitch
        );
        voiceLabel = voiceName;
      }
    } else {
      try {
        combined = await synthesizeEdgeNeural(
          cleanText,
          voiceName,
          rateStr,
          pitch
        );
        voiceLabel = voiceName;
      } catch {
        // Automatic fast fallback to Google ID if Edge Neural times out
        combined = await synthesizeGoogleFast(cleanText);
        voiceLabel = "google-id-fast";
      }
    }

    if (cache.size >= MAX_CACHE) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey) cache.delete(oldestKey);
    }
    cache.set(cacheKey, {
      audio: new Uint8Array(combined),
      voiceLabel,
      createdAt: Date.now(),
    });

    return new Response(new Uint8Array(combined), {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        "Content-Type": "audio/mpeg",
        "Cache-Control": "public, max-age=900",
        "X-TTS-Voice": voiceLabel,
      },
    });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "TTS synthesis failed",
      },
      { status: 502, headers: CORS_HEADERS }
    );
  }
}
