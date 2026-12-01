/** `chat-messages-<channelId>-<messageId>` is the id Discord gives each row of the chat list. */
export function rowIds(id: string): { channelId: string; messageId: string } | undefined {
  const match = /^chat-messages-(\d+)-(\d+)$/.exec(id);
  return match?.[1] && match[2] ? { channelId: match[1], messageId: match[2] } : undefined;
}

export type MessageFacts = {
  own: boolean;
  type: number;
  flags: number;
  deleted: boolean;
  pending: boolean;
};

const EPHEMERAL = 64;
// Normal text, replies and slash-command results; system rows (joins, pins, boosts…) take neither action.
const EDITABLE = new Set([0, 19]);
const REPLYABLE = new Set([0, 19, 20, 23]);

/** What a double click on this message does: edit your own text, reply to anyone else's. */
export function decide(message: MessageFacts): "edit" | "reply" | undefined {
  if (message.deleted || message.pending || message.flags & EPHEMERAL) return undefined;
  if (message.own) return EDITABLE.has(message.type) ? "edit" : undefined;
  return REPLYABLE.has(message.type) ? "reply" : undefined;
}
