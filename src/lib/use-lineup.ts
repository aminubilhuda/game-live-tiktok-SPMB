"use client";
import { useEffect, useRef, useState, type RefObject } from "react";
import type { SpmbSceneHandle } from "@/components/SpmbScene3D";
import type { Coverage, Wave } from "./lineup";
import { ttsEngine } from "./tts-engine";

import { spokenNames } from "./spoken-names";

export function useLineup(
  scene: RefObject<SpmbSceneHandle | null>,
  screen: "studio" | "overlay",
  paused: boolean,
  voice: boolean,
) {
  const [coverage, setCoverage] = useState<Coverage>({
    total: 0,
    shown: 0,
    pending: 0,
    wave: null,
  });
  const [offline, setOffline] = useState(false);
  const [playing, setPlaying] = useState<Wave | null>(null);
  const flags = useRef({ paused, voice });
  useEffect(() => {
    flags.current = { paused, voice };
  }, [paused, voice]);
  useEffect(() => {
    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;
    let running: Wave | null = null;
    let receipt: { completed: string; shown: string[] } | null = null;
    const poll = async () => {
      try {
        const response = await fetch("/api/stage", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            screen,
            paused: flags.current.paused,
            ...receipt,
          }),
          signal: AbortSignal.timeout(5000),
        });
        if (!response.ok) throw Error();
        const data: Coverage = await response.json();
        if (disposed) return;
        setOffline(false);
        setCoverage((prev) =>
          prev.total === data.total &&
          prev.shown === data.shown &&
          prev.wave?.nextGift === data.wave?.nextGift &&
          prev.wave?.id === data.wave?.id
            ? prev
            : data,
        );
        const wave = data.wave;
        if (wave?.nextGift && wave.action === "parade") {
          scene.current?.finishRow(wave.id);
          if (running?.id === wave.id && running.nextGift !== wave.nextGift) {
            running = wave;
            setPlaying(wave);
          }
        }
        if (running && running.id !== wave?.id) {
          scene.current?.clearEntities();
          running = null;
          setPlaying(null);
        }
        if (
          !wave ||
          flags.current.paused ||
          running ||
          receipt?.completed === wave.id
        )
          return;
        // Warm the next line while the current trio walks in. Only speak rows
        // that actually reach the front, even when a gift ends a wave early.
        const prepare = (row: number) => {
          if (!flags.current.voice || screen !== "studio") return null;
          const names = wave.members
            .slice(row * 3, row * 3 + 3)
            .map((e) => e.nickname);
          if (!names.length) return null;
          const text = (row === 0 ? "Halo, " : "") + spokenNames(names) + "!";
          return {
            text,
            audio: ttsEngine.prefetchConversationAudio(null, text, "female"),
          };
        };
        let ready: ReturnType<typeof prepare> = null;
        const greetRow = (row: number) => {
          const line = ready ?? prepare(row);
          ready = null;
          if (!line || disposed || !flags.current.voice || flags.current.paused)
            return;
          if (!running?.nextGift) ready = prepare(row + 1);
          return ttsEngine.speakConversationAndWait(null, line.text, "female", {
            prefetched: line.audio,
          });
        };
        const started = scene.current?.playWave(
          wave,
          (shown) => {
            if (disposed || running?.id !== wave.id) return;
            receipt = { completed: wave.id, shown };
            running = null;
            setPlaying(null);
          },
          greetRow,
        );
        if (!started) return;
        running = wave;
        receipt = null;
        setPlaying(wave);
        if (wave.action === "parade") ready = prepare(0);
      } catch {
        if (!disposed) setOffline(true);
      } finally {
        if (!disposed) timer = setTimeout(poll, 400);
      }
    };
    void poll();
    return () => {
      disposed = true;
      clearTimeout(timer);
    };
  }, [scene, screen]);
  return { coverage, offline, playing };
}
