import { connection } from "next/server";
import { ingestTikTokEvent } from "@/lib/spmb-store";
import type { GiftTier, IncomingTikTokPayload, RejectionStyle } from "@/lib/types";

const VALID_REJECTION_STYLES = new Set<RejectionStyle>([
  "kick",
  "cage",
  "ufo",
  "ojol",
  "ambulance",
  "cannon",
  "gurubk",
  "lightning",
  "kinton",
]);

const VALID_GIFT_TIERS = new Set<GiftTier>(["small", "medium", "whale"]);

function parseGiftTier(value: unknown): GiftTier | undefined {
  if (typeof value !== "string") return undefined;
  return VALID_GIFT_TIERS.has(value as GiftTier) ? (value as GiftTier) : undefined;
}

function parseRejectionStyle(value: unknown): RejectionStyle | undefined {
  if (typeof value !== "string") return undefined;
  return VALID_REJECTION_STYLES.has(value as RejectionStyle)
    ? (value as RejectionStyle)
    : undefined;
}

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Requested-With",
};

function normalizeEnvelope(raw: Record<string, unknown>): IncomingTikTokPayload {
  // Handle TikFinity WebSocket / webhook envelope: { event: "chat"|"gift"|"like"|"follow", data: {...} }
  if (raw.data && typeof raw.data === "object" && !Array.isArray(raw.data)) {
    const inner = raw.data as Record<string, unknown>;
    return {
      type: String(raw.type ?? raw.event ?? inner.type ?? ""),
      uniqueId:
        (inner.uniqueId as string) ??
        (inner.userId as string) ??
        (raw.uniqueId as string),
      nickname:
        (inner.nickname as string) ??
        (inner.uniqueId as string) ??
        (raw.nickname as string),
      avatarUrl:
        (inner.profilePictureUrl as string) ??
        (inner.avatarUrl as string) ??
        (inner.avatar as string) ??
        (raw.profilePictureUrl as string) ??
        (raw.avatarUrl as string),
      comment: (inner.comment as string) ?? (raw.comment as string),
      likeCount:
        (inner.likeCount as number | string) ??
        (raw.likeCount as number | string),
      giftName: (inner.giftName as string) ?? (raw.giftName as string),
      repeatCount:
        (inner.repeatCount as number | string) ??
        (raw.repeatCount as number | string),
      diamonds:
        (inner.diamondCount as number | string) ??
        (inner.diamonds as number | string) ??
        (raw.diamonds as number | string),
      majorId: (inner.majorId as string) ?? (raw.majorId as string),
    };
  }

  return {
    type: (raw.type as string) ?? (raw.event as string),
    uniqueId: (raw.uniqueId as string) ?? (raw.user as string),
    nickname: (raw.nickname as string) ?? (raw.user as string),
    avatarUrl:
      (raw.avatarUrl as string) ??
      (raw.profilePictureUrl as string) ??
      (raw.avatar as string),
    comment: (raw.comment as string) ?? (raw.text as string),
    likeCount: raw.likeCount as number | string | undefined,
    giftName: raw.giftName as string | undefined,
    repeatCount: raw.repeatCount as number | string | undefined,
    diamonds:
      (raw.diamonds as number | string | undefined) ??
      (raw.diamondCount as number | string | undefined),
    majorId: raw.majorId as string | undefined,
    forceDecision:
      raw.forceDecision === "accepted" || raw.forceDecision === "rejected"
        ? raw.forceDecision
        : undefined,
    forceRejectionStyle: parseRejectionStyle(raw.forceRejectionStyle),
    forceGiftTier: parseGiftTier(raw.forceGiftTier),
  };
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(request: Request) {
  await connection();
  const url = new URL(request.url);
  const sp = url.searchParams;

  const payload: IncomingTikTokPayload = {
    type: sp.get("type") ?? sp.get("event") ?? undefined,
    uniqueId: sp.get("uniqueId") ?? sp.get("user") ?? undefined,
    nickname: sp.get("nickname") ?? undefined,
    avatarUrl:
      sp.get("avatarUrl") ??
      sp.get("profilePictureUrl") ??
      sp.get("avatar") ??
      undefined,
    comment: sp.get("comment") ?? sp.get("text") ?? undefined,
    likeCount: sp.get("likeCount") ?? undefined,
    giftName: sp.get("giftName") ?? undefined,
    repeatCount: sp.get("repeatCount") ?? undefined,
    diamonds: sp.get("diamonds") ?? sp.get("diamondCount") ?? undefined,
    majorId: sp.get("majorId") ?? undefined,
    forceDecision:
      sp.get("forceDecision") === "accepted" ||
      sp.get("forceDecision") === "rejected"
        ? (sp.get("forceDecision") as "accepted" | "rejected")
        : undefined,
    forceRejectionStyle: parseRejectionStyle(sp.get("forceRejectionStyle")),
    forceGiftTier: parseGiftTier(sp.get("forceGiftTier")),
  };

  const result = ingestTikTokEvent(payload);

  return Response.json(
    { ok: true, ...result },
    { status: 200, headers: CORS_HEADERS }
  );
}

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") ?? "";
    let raw: Record<string, unknown> = {};

    if (contentType.includes("application/json")) {
      const body = await request.json();
      if (body && typeof body === "object") {
        raw = body as Record<string, unknown>;
      }
    } else if (contentType.includes("application/x-www-form-urlencoded")) {
      const text = await request.text();
      const params = new URLSearchParams(text);
      for (const [k, v] of params.entries()) {
        raw[k] = v;
      }
    } else {
      // Fallback: try parsing JSON anyway or read query params
      const text = await request.text();
      if (text.trim().startsWith("{")) {
        raw = JSON.parse(text) as Record<string, unknown>;
      } else {
        const url = new URL(request.url);
        for (const [k, v] of url.searchParams.entries()) {
          raw[k] = v;
        }
      }
    }

    const payload = normalizeEnvelope(raw);
    const result = ingestTikTokEvent(payload);

    return Response.json(
      { ok: true, ...result },
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (err) {
    return Response.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Invalid payload",
      },
      { status: 400, headers: CORS_HEADERS }
    );
  }
}
