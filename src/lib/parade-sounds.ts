import type { RejectionStyle, SpmbEvent } from "./types";

export const EXIT_START = 1.17;
export const IMPACT = { kick: 0.6, cage: 0.48, ufo: 0.47 };

export type ParadeSounds = Record<
  RejectionStyle | "transform",
  (event: SpmbEvent) => void
>;

// Vehicle, storm and cannon sounds already include the approach or fuse.
// Other effects start on contact. Use scene time so pauses and VIP cuts work.
export function rowSounds(members: SpmbEvent[], sounds: ParadeSounds) {
  const cues = new Map<keyof ParadeSounds, { at: number; event: SpmbEvent }>();
  for (const event of members) {
    if (!event.decision) continue;
    const key =
      event.decision === "accepted"
        ? "transform"
        : (event.rejectionStyle ?? "kick");
    if (cues.has(key)) continue;
    const delay =
      key === "kick" || key === "cage" || key === "ufo" ? IMPACT[key] : 0;
    cues.set(key, {
      at: key === "transform" ? 0.55 : EXIT_START + delay,
      event,
    });
  }
  return (localTime: number) => {
    for (const [key, cue] of cues) {
      if (localTime < cue.at) continue;
      cues.delete(key);
      sounds[key](cue.event);
    }
  };
}
