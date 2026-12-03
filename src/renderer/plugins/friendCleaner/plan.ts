export type Friend = { id: string; name: string; username: string };

/** Pause between removals so Discord's own rate limit is not what spaces them out. */
export const REMOVE_GAP_MS = 1500;

/** Everyone not kept, in list order. */
export function toRemove(friends: readonly Friend[], keep: ReadonlySet<string>): string[] {
  return friends.filter((f) => !keep.has(f.id)).map((f) => f.id);
}

/** Case- and accent-insensitive match on display name or username. */
export function matches(friend: Friend, query: string): boolean {
  const fold = (s: string): string => s.normalize("NFKD").replace(/\p{M}/gu, "").toLocaleLowerCase();
  const q = fold(query.trim());
  return !q || fold(friend.name).includes(q) || fold(friend.username).includes(q);
}

/** Kept friends first so they can be unticked after a new search, then the matches, by name. */
export function visible(friends: readonly Friend[], keep: ReadonlySet<string>, query: string, limit: number): Friend[] {
  const byName = (a: Friend, b: Friend): number => a.name.localeCompare(b.name);
  const kept = friends.filter((f) => keep.has(f.id)).sort(byName);
  const rest = friends.filter((f) => !keep.has(f.id) && matches(f, query)).sort(byName);
  return [...kept, ...rest].slice(0, limit);
}
