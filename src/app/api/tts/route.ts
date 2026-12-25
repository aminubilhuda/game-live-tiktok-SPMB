import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

interface TtsCacheEntry {
  audio: Uint8Array;
  createdAt: number;
}

const MAX_CACHE = 45;
const CACHE_TTL_MS = 5 * 60 * 1000;

declare global {
  var __spmbTtsCache: Map<string, TtsCacheEntry> | undefined;
}

function getCache(): Map<string, TtsCacheEntry> {
  if (!globalThis.__spmbTtsCache) {
    globalThis.__spmbTtsCache = new Map();
  }
  return globalThis.__spmbTtsCache;
}

/**
 * Escapes XML special characters so Edge SSML never chokes on viewer symbols like "&" or "<".
 */
function sanitizeForSsml(input: string): string {
  return input
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "")
    .replace(/[&<>"]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 260);
}

function resolveNeuralVoice(
  gender?: string,
  role?: string
): { voiceName: string; pitch: string; rateOffset: number } {
  const g = (gender || "").toLowerCase();
  const r = (role || "").toLowerCase();

  // Explicit male (Pak Galak 😡) -> ArdiNeural (super fluent, natural Indonesian male!)
  if (g === "male" || r === "galak") {
    return { voiceName: "id-ID-ArdiNeural", pitch: "-2Hz", rateOffset: 2 };
  }
  // Viewer voice contrasting with officer (when officer is female, viewer uses Ardi; when male, Gadis!)
  if (g === "viewer-male") {
    return { voiceName: "id-ID-ArdiNeural", pitch: "+4Hz", rateOffset: 6 };
  }
  if (g === "viewer-female") {
    return { voiceName: "id-ID-GadisNeural", pitch: "+3Hz", rateOffset: 6 };
  }
  // Kak Teliti (neutral crisp tone)
  if (g === "neutral" || r === "teliti") {
    return { voiceName: "id-ID-GadisNeural", pitch: "-2Hz", rateOffset: 4 };
  }
  // Bu Ramah 😊 -> GadisNeural (warm, lively, ultra-fluent Indonesian female!)
  return { voiceName: "id-ID-GadisNeural", pitch: "+4Hz", rateOffset: 4 };
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: Request) {
  let body: {
    text?: string;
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

  const cleanText = sanitizeForSsml(body.text || "");
  if (!cleanText) {
    return Response.json(
      { ok: false, error: "Empty text" },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const { voiceName, pitch, rateOffset } = resolveNeuralVoice(
    body.gender,
    body.role
  );

  // Convert numeric speed multiplier (0.7 .. 1.5) to SSML percentage (-30% .. +50%)
  const userRate =
    typeof body.rate === "number" && Number.isFinite(body.rate)
      ? Math.max(0.7, Math.min(1.5, body.rate))
      : 1.05;
  const pct = Math.round((userRate - 1) * 100) + rateOffset;
  const rateStr = `${pct >= 0 ? "+" : ""}${Math.max(-35, Math.min(55, pct))}%`;

  const cacheKey = `${voiceName}|${pitch}|${rateStr}|${cleanText}`;
  const cache = getCache();
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.createdAt < CACHE_TTL_MS) {
    return new Response(Buffer.from(cached.audio), {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        "Content-Type": "audio/mpeg",
        "Cache-Control": "public, max-age=300",
        "X-TTS-Voice": voiceName,
      },
    });
  }

  const tts = new MsEdgeTTS({
    connectionTimeoutMs: 4200,
    synthesisTimeoutMs: 6500,
  });

  try {
    await tts.setMetadata(
      voiceName,
      OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3
    );

    const { audioStream } = tts.toStream(cleanText, {
      rate: rateStr,
      pitch,
    });

    const chunks: Buffer[] = [];
    for await (const chunk of audioStream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }

    const combined = Buffer.concat(chunks);
    if (combined.byteLength === 0) {
      return Response.json(
        { ok: false, error: "Empty audio stream" },
        { status: 502, headers: CORS_HEADERS }
      );
    }

    // Store in tiny LRU cache
    if (cache.size >= MAX_CACHE) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey) cache.delete(oldestKey);
    }
    cache.set(cacheKey, {
      audio: new Uint8Array(combined),
      createdAt: Date.now(),
    });

    return new Response(combined, {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        "Content-Type": "audio/mpeg",
        "Cache-Control": "public, max-age=300",
        "X-TTS-Voice": voiceName,
      },
    });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Neural TTS failed",
      },
      { status: 502, headers: CORS_HEADERS }
    );
  } finally {
    try {
      tts.close();
    } catch {
      // Ignore cleanup error
    }
  }
}
