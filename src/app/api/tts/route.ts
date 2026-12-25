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

interface WarmVoiceSlot {
  tts: MsEdgeTTS | null;
  lastUsed: number;
  chain: Promise<unknown>;
}

const MAX_CACHE = 60;
const CACHE_TTL_MS = 10 * 60 * 1000;
const WARM_TTL_MS = 45 * 1000;

declare global {
  var __spmbTtsCache: Map<string, TtsCacheEntry> | undefined;
  var __spmbWarmTtsPool: Map<string, WarmVoiceSlot> | undefined;
}

function getCache(): Map<string, TtsCacheEntry> {
  if (!globalThis.__spmbTtsCache) {
    globalThis.__spmbTtsCache = new Map();
  }
  return globalThis.__spmbTtsCache;
}

function getPool(): Map<string, WarmVoiceSlot> {
  if (!globalThis.__spmbWarmTtsPool) {
    globalThis.__spmbWarmTtsPool = new Map();
  }
  return globalThis.__spmbWarmTtsPool;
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
    return { voiceName: "id-ID-ArdiNeural", pitch: "-2Hz", rateOffset: 4 };
  }
  // Viewer voice contrasting with officer (when officer is female, viewer uses Ardi; when male, Gadis!)
  if (g === "viewer-male") {
    return { voiceName: "id-ID-ArdiNeural", pitch: "+4Hz", rateOffset: 8 };
  }
  if (g === "viewer-female") {
    return { voiceName: "id-ID-GadisNeural", pitch: "+3Hz", rateOffset: 8 };
  }
  // Kak Teliti (neutral crisp tone)
  if (g === "neutral" || r === "teliti") {
    return { voiceName: "id-ID-GadisNeural", pitch: "-2Hz", rateOffset: 6 };
  }
  // Bu Ramah 😊 -> GadisNeural (warm, lively, ultra-fluent Indonesian female!)
  return { voiceName: "id-ID-GadisNeural", pitch: "+4Hz", rateOffset: 6 };
}

async function synthesizeOnce(
  slot: WarmVoiceSlot,
  voiceName: string,
  cleanText: string,
  rateStr: string,
  pitch: string,
  forceFresh: boolean
): Promise<Buffer> {
  const stale = Date.now() - slot.lastUsed > WARM_TTL_MS;
  if (forceFresh || !slot.tts || stale) {
    if (slot.tts) {
      try {
        slot.tts.close();
      } catch {
        // Ignore
      }
      slot.tts = null;
    }
    const fresh = new MsEdgeTTS({
      connectionTimeoutMs: 4200,
      synthesisTimeoutMs: 6500,
    });
    await fresh.setMetadata(
      voiceName,
      OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3
    );
    slot.tts = fresh;
  }

  const { audioStream } = slot.tts.toStream(cleanText, {
    rate: rateStr,
    pitch,
  });

  const chunks: Buffer[] = [];
  for await (const chunk of audioStream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  slot.lastUsed = Date.now();
  return Buffer.concat(chunks);
}

/**
 * Serializes synthesis per voice on a warm persistent socket with automatic 1-retry recovery
 * so we skip the ~350ms WebSocket handshake AND avoid Edge concurrent-burst throttling!
 */
function synthesizeWithWarmPool(
  voiceName: string,
  cleanText: string,
  rateStr: string,
  pitch: string
): Promise<Buffer> {
  const pool = getPool();
  let slot = pool.get(voiceName);
  if (!slot) {
    slot = { tts: null, lastUsed: 0, chain: Promise.resolve() };
    pool.set(voiceName, slot);
  }

  const run = async (): Promise<Buffer> => {
    try {
      const buf = await synthesizeOnce(slot!, voiceName, cleanText, rateStr, pitch, false);
      if (buf.byteLength > 0) return buf;
      throw new Error("Empty audio buffer");
    } catch {
      // Automatically reconnect once on a fresh socket if the warm socket went stale
      const retryBuf = await synthesizeOnce(
        slot!,
        voiceName,
        cleanText,
        rateStr,
        pitch,
        true
      );
      if (retryBuf.byteLength > 0) return retryBuf;
      throw new Error("Empty audio buffer after retry");
    }
  };

  const next = slot.chain.then(run, run);
  slot.chain = next.catch(() => undefined);
  return next;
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
        "Cache-Control": "public, max-age=600",
        "X-TTS-Voice": voiceName,
      },
    });
  }

  try {
    const combined = await synthesizeWithWarmPool(
      voiceName,
      cleanText,
      rateStr,
      pitch
    );

    if (cache.size >= MAX_CACHE) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey) cache.delete(oldestKey);
    }
    cache.set(cacheKey, {
      audio: new Uint8Array(combined),
      createdAt: Date.now(),
    });

    return new Response(new Uint8Array(combined), {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        "Content-Type": "audio/mpeg",
        "Cache-Control": "public, max-age=600",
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
  }
}
