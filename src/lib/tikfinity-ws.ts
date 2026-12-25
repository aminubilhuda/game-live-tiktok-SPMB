"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_TIKFINITY_WS_URL } from "./host";

export type TikFinityStatus =
  | "disconnected"
  | "connecting"
  | "connected"
  | "error";

interface TikFinityMessage {
  event?: string;
  type?: string;
  data?: Record<string, unknown>;
}

/**
 * Connects to TikFinity Desktop WebSocket (default ws://localtest.me:21213/)
 * and forwards TikTok Live events (chat/comment, like, follow, gift) into /api/tiktok/event.
 */
export function useTikFinityWebSocket() {
  const [url, setUrl] = useState(DEFAULT_TIKFINITY_WS_URL);
  const [status, setStatus] = useState<TikFinityStatus>("disconnected");
  const [lastError, setLastError] = useState<string | null>(null);
  const [forwardedCount, setForwardedCount] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const manualDisconnectRef = useRef(true);
  const connectRef = useRef<((targetUrl?: string) => void) | null>(null);

  const forwardEvent = useCallback(async (msg: TikFinityMessage) => {
    const rawEvent = String(msg.event || msg.type || "").toLowerCase();
    const data = msg.data ?? (msg as unknown as Record<string, unknown>);

    let mappedType: "comment" | "like" | "follow" | "gift" | null = null;
    if (rawEvent === "chat" || rawEvent === "comment") mappedType = "comment";
    else if (rawEvent === "like") mappedType = "like";
    else if (rawEvent === "follow" || rawEvent === "social") {
      // TikFinity sometimes emits social with displayType containing follow
      const displayType = String(data.displayType || "").toLowerCase();
      if (rawEvent === "follow" || displayType.includes("follow")) {
        mappedType = "follow";
      }
    } else if (rawEvent === "gift") {
      // Avoid double counting streak intermediate ticks if repeatEnd === false on streakable gifts
      if (data.giftType === 1 && data.repeatEnd === false) {
        return;
      }
      mappedType = "gift";
    }

    if (!mappedType) return;

    try {
      const userDetails =
        data.userDetails && typeof data.userDetails === "object"
          ? (data.userDetails as Record<string, unknown>)
          : null;
      const picUrls = Array.isArray(userDetails?.profilePictureUrls)
        ? (userDetails.profilePictureUrls as unknown[])
        : null;
      const avatarUrl =
        data.profilePictureUrl ??
        data.avatarUrl ??
        data.avatar ??
        (picUrls && typeof picUrls[0] === "string" ? picUrls[0] : undefined);

      await fetch("/api/tiktok/event", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: mappedType,
          uniqueId: data.uniqueId ?? data.userId,
          nickname: data.nickname ?? data.uniqueId,
          avatarUrl,
          comment: data.comment,
          likeCount: data.likeCount,
          giftName: data.giftName,
          repeatCount: data.repeatCount,
          diamonds: data.diamondCount ?? data.diamonds,
        }),
      });
      setForwardedCount((c) => c + 1);
    } catch {
      // Ignore single transient forward failure
    }
  }, []);

  const disconnect = useCallback(() => {
    manualDisconnectRef.current = true;
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // Ignore
      }
      wsRef.current = null;
    }
    setStatus("disconnected");
    setLastError(null);
  }, []);

  const connect = useCallback(
    (targetUrl?: string) => {
      const wsUrl = (targetUrl ?? url).trim();
      if (!wsUrl) return;
      if (targetUrl) setUrl(wsUrl);

      // Clean up existing socket without toggling manualDisconnect
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // Ignore
        }
        wsRef.current = null;
      }

      manualDisconnectRef.current = false;
      setStatus("connecting");
      setLastError(null);

      try {
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          setStatus("connected");
          setLastError(null);
        };

        ws.onmessage = (evt) => {
          try {
            const parsed = JSON.parse(String(evt.data)) as TikFinityMessage;
            void forwardEvent(parsed);
          } catch {
            // Non-JSON keepalive frame
          }
        };

        ws.onerror = () => {
          setStatus("error");
          setLastError(
            "Tidak dapat terhubung ke TikFinity Desktop. Pastikan aplikasi TikFinity berjalan dan WebSocket Server aktif."
          );
        };

        ws.onclose = () => {
          wsRef.current = null;
          if (!manualDisconnectRef.current) {
            setStatus("connecting");
            reconnectTimerRef.current = setTimeout(() => {
              connectRef.current?.(wsUrl);
            }, 4000);
          } else {
            setStatus("disconnected");
          }
        };
      } catch (err) {
        setStatus("error");
        setLastError(
          err instanceof Error ? err.message : "URL WebSocket tidak valid"
        );
      }
    },
    [forwardEvent, url]
  );

  useEffect(() => {
    connectRef.current = connect;
  }, [connect]);

  useEffect(() => {
    return () => {
      manualDisconnectRef.current = true;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // Ignore
        }
      }
    };
  }, []);

  return {
    url,
    setUrl,
    status,
    lastError,
    forwardedCount,
    connect,
    disconnect,
  };
}
