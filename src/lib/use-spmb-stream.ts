"use client";

import { useEffect, useRef, useState } from "react";
import { cloneDefaultConfig } from "./defaults";
import type {
  SchoolConfig,
  SessionStats,
  SpmbEvent,
  SseSnapshot,
  StageSyncPayload,
} from "./types";

const INITIAL_CONFIG = cloneDefaultConfig();

function createInitialStats(): SessionStats {
  const majorCounts: Record<string, number> = {};
  for (const m of INITIAL_CONFIG.majors) {
    majorCounts[m.id] = 0;
  }
  return {
    totalRegistered: 0,
    totalRejected: 0,
    totalComments: 0,
    totalLikes: 0,
    totalFollows: 0,
    totalGifts: 0,
    spiritMeter: 0,
    spiritLevel: 1,
    officerMode: "normal",
    majorCounts,
    leaderMajorId: null,
    blockedSpamCount: 0,
    lastBlockedReason: null,
    recentLogs: [],
  };
}

interface UseSpmbStreamOptions {
  onEvent?: (event: SpmbEvent) => void;
  onReset?: () => void;
  onStageSync?: (sync: StageSyncPayload) => void;
}

export function useSpmbStream(options?: UseSpmbStreamOptions) {
  const [config, setConfig] = useState<SchoolConfig>(INITIAL_CONFIG);
  const [stats, setStats] = useState<SessionStats>(() => createInitialStats());
  const [connected, setConnected] = useState(false);

  const onEventRef = useRef(options?.onEvent);
  const onResetRef = useRef(options?.onReset);
  const onStageSyncRef = useRef(options?.onStageSync);

  useEffect(() => {
    onEventRef.current = options?.onEvent;
    onResetRef.current = options?.onReset;
    onStageSyncRef.current = options?.onStageSync;
  }, [options?.onEvent, options?.onReset, options?.onStageSync]);

  useEffect(() => {
    let es: EventSource | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      es = new EventSource("/api/events");

      es.onopen = () => {
        if (!disposed) setConnected(true);
      };

      es.addEventListener("snapshot", (e) => {
        try {
          const payload = JSON.parse((e as MessageEvent).data) as SseSnapshot;
          setConfig(payload.config);
          setStats(payload.stats);
          setConnected(true);
        } catch {
          // Ignore malformed snapshot
        }
      });

      es.addEventListener("event", (e) => {
        try {
          const payload = JSON.parse((e as MessageEvent).data) as {
            event: SpmbEvent;
            stats: SessionStats;
          };
          setStats(payload.stats);
          onEventRef.current?.(payload.event);
        } catch {
          // Ignore
        }
      });

      es.addEventListener("config", (e) => {
        try {
          const payload = JSON.parse((e as MessageEvent).data) as {
            config: SchoolConfig;
            stats: SessionStats;
          };
          setConfig(payload.config);
          setStats(payload.stats);
        } catch {
          // Ignore
        }
      });

      es.addEventListener("stats", (e) => {
        try {
          const payload = JSON.parse((e as MessageEvent).data) as {
            stats: SessionStats;
          };
          setStats(payload.stats);
        } catch {
          // Ignore
        }
      });

      es.addEventListener("reset", (e) => {
        try {
          const payload = JSON.parse((e as MessageEvent).data) as {
            stats: SessionStats;
          };
          setStats(payload.stats);
          onResetRef.current?.();
        } catch {
          // Ignore
        }
      });

      es.addEventListener("stage_sync", (e) => {
        try {
          const payload = JSON.parse((e as MessageEvent).data) as StageSyncPayload;
          onStageSyncRef.current?.(payload);
        } catch {
          // Ignore
        }
      });

      es.onerror = () => {
        setConnected(false);
        if (es) {
          es.close();
          es = null;
        }
        if (!disposed) {
          retryTimer = setTimeout(connect, 1500);
        }
      };
    };

    connect();

    return () => {
      disposed = true;
      if (retryTimer) clearTimeout(retryTimer);
      if (es) es.close();
    };
  }, []);

  return { config, stats, connected };
}
