/** Most chats one bulk send may reach; each one is a separate message on the account. */
export const MAX_TARGETS = 25;
/** Pause between sends so Discord's own rate limit is not what spaces them out. */
export const SEND_GAP_MS = 1200;

/** Adds or removes a chat, keeping the order chosen and refusing past the limit. */
export function toggle(selected: readonly string[], id: string, max = MAX_TARGETS): string[] {
  if (selected.includes(id)) return selected.filter((x) => x !== id);
  return selected.length >= max ? [...selected] : [...selected, id];
}
