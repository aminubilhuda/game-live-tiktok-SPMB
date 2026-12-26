"use client";

import type { SpmbEvent } from "./types";

export interface AiReplyResult {
  reply: string;
  source: string;
  geminiError?: string;
}

export async function fetchAiOfficerReply(
  event: SpmbEvent
): Promise<AiReplyResult> {
  try {
    const res = await fetch("/api/ai/reply", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nickname: event.nickname,
        comment: event.comment,
        majorCode: event.majorCode,
        majorName: event.majorName,
        decision: event.decision,
        rejectionStyle: event.rejectionStyle,
        officerIndex: event.officerIndex,
        officerName: event.officerName,
        officerGender: event.officerGender,
        isVip: event.isVip,
        eventType: event.type,
        giftName: event.giftName,
        giftTier: event.giftTier,
        pointsAwarded: event.pointsAwarded,
      }),
    });
    if (!res.ok) {
      return { reply: "", source: "error" };
    }
    const data = (await res.json()) as {
      reply?: string;
      source?: string;
      geminiError?: string;
    };
    return {
      reply: data.reply || "",
      source: data.source || "local",
      geminiError: data.geminiError,
    };
  } catch {
    return { reply: "", source: "error" };
  }
}
