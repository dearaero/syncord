import { normalize, retryDelay } from "../messageCleaner/engine";

export type Friend = { id: string; name: string; username: string };

/** A 429 that names no retry time still needs some pause before the same request. */
export const NO_HINT_MS = 1000;
/** How long the store may lag behind the last removals before they count as failed. */
export const SETTLE_MS = 3000;

export type Progress = { done: number; total: number; ok: number; failed: number; waitMs: number; stopped: boolean };
export type RemovePort = {
  /** Discord's own unfriend action; rejects with its HTTP error. */
  remove(id: string): Promise<void>;
  isFriend(id: string): boolean;
  sleep(ms: number, signal: AbortSignal): Promise<void>;
};

/**
 * Removes one after another with no fixed gap. Only a 429 pauses, for exactly
 * its retry time, then the same friend is tried again. Stop takes effect after
 * the request in flight, or at once during a rate-limit wait.
 */
export async function removeAll(ids: readonly string[], port: RemovePort, signal: AbortSignal, onProgress: (p: Progress) => void): Promise<Progress> {
  const p: Progress = { done: 0, total: ids.length, ok: 0, failed: 0, waitMs: 0, stopped: false };
  const removed: string[] = [];
  const report = (): void => onProgress({ ...p });
  next: for (const id of ids) {
    for (;;) {
      if (signal.aborted) break next;
      try { await port.remove(id); removed.push(id); p.ok++; break; }
      catch (err) {
        const response = normalize(err);
        if (response.status !== 429) { p.failed++; break; }
        p.waitMs = retryDelay(response) || NO_HINT_MS;
        report();
        try { await port.sleep(p.waitMs, signal); } catch { break next; } finally { p.waitMs = 0; }
      }
    }
    p.done++;
    report();
  }
  // Discord's promise is the HTTP request; the store, fed by the gateway, is the final word.
  for (let waited = 0; waited < SETTLE_MS && removed.some((id) => port.isFriend(id)); waited += 250) {
    try { await port.sleep(250, signal); } catch { break; }
  }
  const stuck = removed.filter((id) => port.isFriend(id)).length;
  p.ok -= stuck;
  p.failed += stuck;
  p.stopped = signal.aborted;
  report();
  return p;
}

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
