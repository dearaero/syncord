/** Pure rules for User Follow; no Discord access, so they can be tested in Node. */

const SNOWFLAKE = /^\d{17,20}$/;
/** Guild voice and stage channels. DM/group calls are not followed. */
export const VOICE_CHANNEL_TYPES: ReadonlySet<number> = new Set([2, 13]);
/** The same target is not retried sooner than this, so a burst of identical updates joins once. */
export const RETRY_GAP_MS = 5000;

/** Stored value back to a clean id list; anything malformed is dropped. */
export function followedIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter((id): id is string => typeof id === "string" && SNOWFLAKE.test(id)))];
}

export function toggled(list: readonly string[], id: string, on: boolean): string[] {
  const rest = list.filter((other) => other !== id);
  return on ? [...rest, id] : rest;
}

export type Move = {
  userId: string;
  /** Where the user was last seen; undefined when not known yet. */
  previous: string | null | undefined;
  next: string | null;
  me: string | undefined;
  /** My current voice channel. */
  mine: string | null | undefined;
  followed: ReadonlySet<string>;
};

/**
 * Join only when a followed user arrives in a channel I am not already in.
 * Mute/deafen updates keep the same channel and do nothing, and a leave never
 * drags me out, so leaving by hand is respected until they move again.
 */
export function shouldFollow({ userId, previous, next, me, mine, followed }: Move): boolean {
  return userId !== me && followed.has(userId) && next !== null && next !== previous && next !== mine;
}

export type BlockReason = "noAccess" | "noPermission" | "full";
export type JoinFacts = {
  /** The channel is in my ChannelStore, so I share its server. */
  known: boolean;
  canConnect: boolean;
  /** 0 means no limit. */
  userLimit: number;
  occupants: number;
  /** Move Members lets Discord's own client join a full channel. */
  canBypassLimit: boolean;
};

export function blockReason(f: JoinFacts): BlockReason | undefined {
  if (!f.known) return "noAccess";
  if (!f.canConnect) return "noPermission";
  if (f.userLimit > 0 && f.occupants >= f.userLimit && !f.canBypassLimit) return "full";
  return undefined;
}

/** What wins when two followed users go to different channels. */
export const CONFLICT_MODES = ["priority", "stay", "latest"] as const;
export type ConflictMode = (typeof CONFLICT_MODES)[number];
/** What happens when the user I am with leaves voice entirely. */
export const LEAVE_MODES = ["stay", "next", "leave"] as const;
export type LeaveMode = (typeof LEAVE_MODES)[number];
export const MAX_JOIN_DELAY_S = 30;

export const conflictMode = (raw: unknown): ConflictMode => (CONFLICT_MODES as readonly unknown[]).includes(raw) ? raw as ConflictMode : "priority";
export const leaveMode = (raw: unknown): LeaveMode => (LEAVE_MODES as readonly unknown[]).includes(raw) ? raw as LeaveMode : "stay";
export const joinDelayMs = (raw: unknown): number =>
  typeof raw === "number" && Number.isFinite(raw) ? Math.min(MAX_JOIN_DELAY_S, Math.max(0, Math.round(raw))) * 1000 : 0;

export type Scene = {
  /** Followed ids, highest priority first. */
  order: readonly string[];
  /** Voice channel of a followed user right now, null when not in voice. */
  where: (userId: string) => string | null;
  mine: string | null | undefined;
  /** The user whose move last brought me to my channel. */
  leader: string | undefined;
};

/**
 * The followed user who keeps me in my channel instead of following `mover`, if any.
 * priority: anyone above the mover who is with me. stay: the one who brought me here, while
 * still with me. latest: nobody. Leaving their channel by hand frees me in every mode.
 */
export function heldBy(mode: ConflictMode, mover: string, s: Scene): string | undefined {
  if (mode === "latest" || !s.mine) return undefined;
  const holders = mode === "stay" ? (s.leader ? [s.leader] : []) : s.order.slice(0, Math.max(0, s.order.indexOf(mover)));
  return holders.find((id) => id !== mover && s.where(id) === s.mine);
}

export type AfterLeave = { kind: "stay" } | { kind: "leave" } | { kind: "join"; userId: string; channelId: string };

/** `left` was in my channel and has just left voice. */
export function afterLeave(mode: LeaveMode, left: string, s: Scene): AfterLeave {
  const others = s.order.filter((id) => id !== left);
  // Another followed user still with me keeps me here whatever the mode.
  if (mode === "stay" || !s.mine || others.some((id) => s.where(id) === s.mine)) return { kind: "stay" };
  if (mode === "leave") return { kind: "leave" };
  for (const id of others) {
    const channelId = s.where(id);
    if (channelId) return { kind: "join", userId: id, channelId };
  }
  return { kind: "stay" };
}

/** The list with one id moved up (-1) or down (+1); unchanged at the edges. */
export function moved(list: readonly string[], id: string, step: -1 | 1): string[] {
  const out = [...list], from = out.indexOf(id), to = from + step;
  if (from < 0 || to < 0 || to >= out.length) return out;
  [out[from], out[to]] = [out[to]!, out[from]!];
  return out;
}
