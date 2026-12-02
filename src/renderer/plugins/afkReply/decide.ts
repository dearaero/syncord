export type AfkFacts = {
  me: string;
  authorId?: string;
  bot?: boolean;
  type?: number;
  channelType?: number;
  mentionIds: string[];
  replyMentions: boolean;
};

/** Normal text and replies; joins, pins, calls and other system rows never get an answer. */
const TEXT_TYPES = new Set([0, 19]);
const DM = 1;

/**
 * Whether an incoming message gets the away reply, and how: a plain answer in a
 * one-to-one DM, or a reply to a message that mentions you elsewhere.
 */
export function afkTarget(m: AfkFacts): "dm" | "mention" | undefined {
  if (!m.authorId || m.authorId === m.me || m.bot || !TEXT_TYPES.has(m.type ?? 0)) return undefined;
  if (m.channelType === DM) return "dm";
  return m.replyMentions && m.mentionIds.includes(m.me) ? "mention" : undefined;
}
