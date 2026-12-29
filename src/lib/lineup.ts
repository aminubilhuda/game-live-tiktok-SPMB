import type { SpmbEvent } from "./types";

export interface Wave {
  id: string;
  mode: string;
  members: SpmbEvent[];
  action: "solo" | "parade";
  photo: number;
  nextGift?: string;
}

export interface Lineup {
  waiting: SpmbEvent[];
  current: Wave | null;
  seen: Array<Pick<SpmbEvent, "id" | "uniqueId" | "nickname"> & { at: number }>;
  groups: number;
  retry: boolean;
  giftStreak?: number;
}

export interface Coverage {
  total: number;
  shown: number;
  pending: number;
  wave: Wave | null;
}

export function newLineup(): Lineup {
  return { waiting: [], current: null, seen: [], groups: 0, retry: false };
}

// Preserve arrival order within each tier, matching the scene's solo queue.
export function nextGift(events: SpmbEvent[]) {
  let best: SpmbEvent | undefined;
  let priority = 0;
  for (const event of events) {
    if (event.type !== "gift") continue;
    const rank =
      event.giftTier === "whale" ? 3 : event.giftTier === "medium" ? 2 : 1;
    if (rank > priority) {
      best = event;
      priority = rank;
      if (rank === 3) break;
    }
  }
  return best;
}

export function enqueueApplicant(line: Lineup, event: SpmbEvent) {
  line.waiting.push(event);
  if (event.type === "gift" && line.current?.action === "parade") {
    line.current.nextGift = nextGift(line.waiting)?.nickname;
  }
}

export function planWave(line: Lineup): Wave | null {
  if (line.current || !line.waiting.length) return line.current;
  const count = line.waiting.length;
  const [mode, limit] =
    count > 150
      ? (["Super Ramai", 15] as const)
      : count > 50
        ? (["Festival", 12] as const)
        : count > 15
          ? (["Rombongan", 8] as const)
          : count > 5
            ? (["Ramai", 3] as const)
            : (["Normal", 1] as const);
  const gift = nextGift(line.waiting);
  const regular = line.waiting.filter((e) => e.type !== "gift");
  const giveFloor = !!gift && regular.length > 0 && (line.giftStreak ?? 0) >= 2;
  const priority = gift && !giveFloor;
  const members: SpmbEvent[] = [];
  if (priority) {
    members.push(gift);
  } else {
    const previous = new Set(line.seen.map((e) => e.uniqueId.toLowerCase()));
    const firstTimers: SpmbEvent[] = [],
      returning: SpmbEvent[] = [];
    for (const e of regular) {
      const key = e.uniqueId.toLowerCase();
      (previous.has(key) ? returning : firstTimers).push(e);
      previous.add(key);
    }
    members.push(regular[0]);
    for (const e of firstTimers.concat(returning)) {
      if (members.length >= (giveFloor ? 3 : limit)) break;
      if (!members.includes(e)) members.push(e);
    }
  }
  const photo = Math.floor((line.seen.length + members.length) / 50) * 50;
  const milestone = photo > line.seen.length ? photo : 0;
  const solo = priority
    ? !line.retry
    : !giveFloor && limit === 1 && !line.retry && !milestone;
  line.groups++;
  line.current = {
    id: members[0].id + "-" + line.groups,
    members,
    mode: priority ? "Prioritas gift" : mode,
    nextGift: giveFloor ? gift?.nickname : undefined,
    photo: milestone,
    action: solo ? "solo" : "parade",
  };
  line.retry = false;
  return line.current;
}

export function finishWave(line: Lineup, shown: string[]) {
  if (!line.current) return;
  const verified = line.current.members.filter((e) => shown.includes(e.id));
  const ids = new Set(verified.map((e) => e.id));
  for (const { id, uniqueId, nickname } of verified) {
    line.seen.push({ id, uniqueId, nickname, at: Date.now() });
  }
  if (verified.length) {
    line.giftStreak = line.waiting.some(e => e.type !== "gift") && verified.every((e) => e.type === "gift")
      ? (line.giftStreak ?? 0) + 1
      : 0;
  }
  // A planned handover leaves the remaining rows in waiting, not in error recovery.
  line.retry =
    !line.current.nextGift && verified.length < line.current.members.length;
  line.waiting = line.waiting.filter((e) => !ids.has(e.id));
  line.current = null;
}
