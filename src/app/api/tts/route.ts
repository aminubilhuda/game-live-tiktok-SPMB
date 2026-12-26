import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { checkProfanity } from "@/lib/profanity-filter";
import { getRawSchoolConfig } from "@/lib/spmb-store";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

interface TtsCacheEntry {
  audio: Uint8Array;
  contentType: string;
  voiceLabel: string;
  createdAt: number;
}

const MAX_CACHE = 80;
const CACHE_TTL_MS = 15 * 60 * 1000;

declare global {
  var __spmbTtsCache: Map<string, TtsCacheEntry> | undefined;
  var __spmbGeminiTtsCooldown: Map<string, number> | undefined;
  var __spmbGeminiTtsRr: number | undefined;
}

function getCache(): Map<string, TtsCacheEntry> {
  if (!globalThis.__spmbTtsCache) {
    globalThis.__spmbTtsCache = new Map();
  }
  return globalThis.__spmbTtsCache;
}

function getGeminiTtsCooldown(): Map<string, number> {
  if (!globalThis.__spmbGeminiTtsCooldown) {
    globalThis.__spmbGeminiTtsCooldown = new Map();
  }
  return globalThis.__spmbGeminiTtsCooldown;
}

function parseGeminiApiKeys(raw?: string, envFallback?: string): string[] {
  const combined = [raw || "", envFallback || ""].join("\n");
  return Array.from(
    new Set(
      combined
        .split(/[\r\n,;\s]+/)
        .map((k) => k.trim())
        .filter((k) => k.length >= 12)
    )
  );
}

function rotateGeminiKeys(keys: string[]): Array<{ key: string; slot: number }> {
  const indexed = keys.map((key, idx) => ({ key, slot: idx + 1 }));
  if (indexed.length <= 1) return indexed;
  const start = (globalThis.__spmbGeminiTtsRr ?? 0) % indexed.length;
  globalThis.__spmbGeminiTtsRr = start + 1;
  return [...indexed.slice(start), ...indexed.slice(0, start)];
}

/** Wraps raw 24kHz 16-bit signed LE mono PCM from Gemini TTS into a standard browser-playable RIFF WAV */
function pcm24kToWav(pcm: Buffer, sampleRate = 24000): Buffer {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);
  const header = Buffer.alloc(44);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8, "ascii");
  header.write("fmt ", 12, "ascii");
  header.writeUInt32LE(16, 16); // PCM subchunk size
  header.writeUInt16LE(1, 20); // AudioFormat = 1 (PCM)
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36, "ascii");
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

function resolveGeminiVoiceName(gender?: string, role?: string): string {
  const g = (gender || "").toLowerCase();
  const r = (role || "").toLowerCase();
  if (g === "male" || r === "galak") return "Fenrir";
  if (g === "viewer-male") return "Puck";
  if (g === "viewer-female") return "Zephyr";
  if (g === "neutral" || r === "teliti") return "Aoede";
  return "Kore";
}

async function synthesizeGeminiTtsWithFailover(
  text: string,
  voiceName: string,
  modelName: string,
  keys: string[]
): Promise<{ audio: Buffer; voiceLabel: string } | null> {
  if (keys.length === 0) return null;

  const cooldownMap = getGeminiTtsCooldown();
  const now = Date.now();
  const rotated = rotateGeminiKeys(keys);
  const modelsToTry = Array.from(
    new Set([modelName || "gemini-2.5-flash-preview-tts", "gemini-2.5-flash-preview-tts"])
  );

  let attempts = 0;
  const maxAttempts = Math.min(6, Math.max(2, rotated.length));

  for (const targetModel of modelsToTry) {
    for (const { key, slot } of rotated) {
      if (attempts >= maxAttempts) break;
      const keyFingerprint = key.slice(-8);
      const badKeyId = `bad:${keyFingerprint}`;
      const rateKeyId = `rl:${keyFingerprint}:${targetModel}`;
      if ((cooldownMap.get(badKeyId) ?? 0) > now || (cooldownMap.get(rateKeyId) ?? 0) > now) {
        continue;
      }

      attempts += 1;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7200);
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
              contents: [{ parts: [{ text }] }],
              generationConfig: {
                responseModalities: ["AUDIO"],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName },
                  },
                },
              },
            }),
          }
        );

        if (!res.ok) {
          const errText = await res.text().catch(() => "");
          if (res.status === 429) {
            // Daily/RPD quota -> 15 min cooldown; short RPM spike -> 75s cooldown!
            const isDaily = /day|daily|quota|limit:\s*0/i.test(errText);
            cooldownMap.set(rateKeyId, Date.now() + (isDaily ? 900_000 : 75_000));
            continue;
          }
          if (res.status === 401 || res.status === 403) {
            cooldownMap.set(badKeyId, Date.now() + 300_000);
            continue;
          }
          if (res.status === 404) {
            // Try next fallback TTS model
            break;
          }
          continue;
        }

        const data = (await res.json()) as {
          candidates?: Array<{
            content?: {
              parts?: Array<{
                inlineData?: { data?: string; mimeType?: string };
              }>;
            };
          }>;
        };

        const inline = data.candidates?.[0]?.content?.parts?.find(
          (p) => p.inlineData?.data
        )?.inlineData;

        if (!inline?.data) continue;

        const rawBuf = Buffer.from(inline.data, "base64");
        if (rawBuf.byteLength < 64) continue;

        const mime = (inline.mimeType || "").toLowerCase();
        // Extract sample rate if specified (e.g. "audio/L16;codec=pcm;rate=24000")
        const rateMatch = mime.match(/rate=(\d+)/);
        const sampleRate = rateMatch ? Number(rateMatch[1]) || 24000 : 24000;
        const wavBuf = mime.includes("wav") ? rawBuf : pcm24kToWav(rawBuf, sampleRate);

        return {
          audio: wavBuf,
          voiceLabel: `gemini-${voiceName}#${slot}`,
        };
      } catch {
        // Timeout or network hiccup on this key -> immediately failover to next key!
        continue;
      } finally {
        clearTimeout(timeout);
      }
    }
    if (attempts >= maxAttempts) break;
  }

  return null;
}

function sanitizeText(input: string): string {
  return input
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "")
    .replace(/[&<>"]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 340);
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

/**
 * Single clean Google ID TTS request (max ~190 chars) returning ONE pure, valid MP3 file
 * (never concatenating raw MP3 headers so Chrome/Safari NEVER cuts off the ending!).
 */
async function synthesizeGoogleFast(text: string): Promise<Buffer> {
  const safeChunk = text.slice(0, 195).trim();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3600);
  try {
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=id&client=tw-ob&q=${encodeURIComponent(
      safeChunk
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
    provider?: "fast" | "neural" | "gemini";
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

  const cfg = getRawSchoolConfig();
  const safeMode = cfg.tiktokSafeMode !== false;
  const isViewer = (body.gender || "").toLowerCase().startsWith("viewer");

  // Hard server-side safety gate: never synthesize dirty, judol, youth-unsafe, or PII viewer lines!
  if (
    isViewer &&
    (cfg.spamProtectionEnabled || safeMode) &&
    checkProfanity(body.text || "", cfg.blockedWords).flagged
  ) {
    return Response.json(
      { ok: false, error: "Blocked unsafe speech" },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  let rawSpeechInput = body.text || "";
  if (safeMode) {
    rawSpeechInput = rawSpeechInput
      .replace(/https?:\/\/\S+/gi, "profil resmi sekolah")
      .replace(
        /\b[a-z0-9-]+(?:\.[a-z0-9-]+)+\.(?:sch\.id|ac\.id|co\.id|or\.id|go\.id|id|com|net|org)\b/gi,
        "profil resmi sekolah"
      )
      .replace(/\b(?:\+?62|0)\d[\d\s.-]{6,}\d\b/g, "")
      .replace(/\bscan\s+qr(?:\s+di\s+layar)?\b/gi, "cek profil resmi")
      .replace(/\b(?:klik\s+)?link\s+di\s+bio\b/gi, "profil resmi sekolah")
      .replace(/\bpenjara\b/gi, "kurungan")
      .replace(/\bgacor\b/gi, "keren")
      .replace(/\bsultan\b/gi, "juara")
      .replace(/\bjalur\s+vip\b/gi, "jalur prestasi")
      .replace(/\bvip\b/gi, "prestasi");
  }

  const cleanText = casualizeForSpeech(rawSpeechInput, isViewer);
  if (!cleanText) {
    return Response.json(
      { ok: false, error: "Empty text" },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const provider: "fast" | "neural" | "gemini" =
    body.provider === "gemini"
      ? "gemini"
      : body.provider === "neural"
        ? "neural"
        : "fast";
  const { voiceName, pitch, rateOffset } = resolveNeuralVoice(
    body.gender,
    body.role
  );
  const geminiVoiceName = resolveGeminiVoiceName(body.gender, body.role);

  const userRate =
    typeof body.rate === "number" && Number.isFinite(body.rate)
      ? Math.max(0.7, Math.min(1.5, body.rate))
      : 1.05;
  const pct = Math.round((userRate - 1) * 100) + rateOffset;
  const rateStr = `${pct >= 0 ? "+" : ""}${Math.max(-35, Math.min(55, pct))}%`;

  const cacheKey =
    provider === "fast"
      ? `fast|${cleanText}`
      : provider === "gemini"
        ? `gemini|${geminiVoiceName}|${cleanText}`
        : `neural|${voiceName}|${pitch}|${rateStr}|${cleanText}`;

  const cache = getCache();
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.createdAt < CACHE_TTL_MS) {
    return new Response(new Uint8Array(cached.audio), {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        "Content-Type": cached.contentType,
        "Cache-Control": "public, max-age=900",
        "X-TTS-Voice": cached.voiceLabel,
      },
    });
  }

  try {
    let combined: Buffer;
    let voiceLabel: string;
    let contentType = "audio/mpeg";

    if (provider === "gemini") {
      const geminiKeys = parseGeminiApiKeys(
        cfg.geminiApiKey,
        process.env.GEMINI_API_KEY
      );
      const geminiRes = await synthesizeGeminiTtsWithFailover(
        cleanText,
        geminiVoiceName,
        cfg.geminiTtsModel || "gemini-2.5-flash-preview-tts",
        geminiKeys
      );
      if (geminiRes) {
        combined = geminiRes.audio;
        voiceLabel = geminiRes.voiceLabel;
        contentType = "audio/wav";
      } else {
        // Automatic seamless failover to Edge Neural -> Google Fast if all Gemini keys hit quota!
        try {
          combined = await synthesizeEdgeNeural(
            cleanText,
            voiceName,
            rateStr,
            pitch
          );
          voiceLabel = `${voiceName}-fallback`;
        } catch {
          combined = await synthesizeGoogleFast(cleanText);
          voiceLabel = "google-id-fast-fallback";
        }
      }
    } else if (provider === "fast") {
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
      contentType,
      voiceLabel,
      createdAt: Date.now(),
    });

    return new Response(new Uint8Array(combined), {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        "Content-Type": contentType,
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
