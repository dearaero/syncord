import {onPerformanceModeChange, performanceModeEnabled} from './state';

/**
 * Runs `work` in a task right after the next frame is drawn. Inside requestAnimationFrame the
 * page's own DOM changes are not laid out yet, so any rect or computed-style read there forces
 * a full layout that the frame then repeats; after the frame, the same reads are nearly free.
 */
export function afterFrame(work: () => void): () => void {
  let timer = 0;
  let frame = requestAnimationFrame(() => { frame = 0; timer = window.setTimeout(() => { timer = 0; work(); }, 0); });
  return () => {
    if (frame) cancelAnimationFrame(frame);
    if (timer) clearTimeout(timer);
    frame = timer = 0;
  };
}

type Job = () => void | (() => void);
const due = new Set<Job>();
let flushPending: (() => void) | undefined;

/**
 * Every decorator due in this tick reads first, then all of them write. Run one after
 * another, one decorator's badge insertions made the next one's rect reads force a
 * layout of the whole chat.
 */
function flush(): void {
  flushPending = undefined;
  const jobs = [...due];
  due.clear();
  const writes: (() => void)[] = [];
  const guard = (step: () => void): void => {
    try { step(); } catch (error) { queueMicrotask(() => { throw error; }); }
  };
  for (const job of jobs) guard(() => { const write = job(); if (typeof write === 'function') writes.push(write); });
  for (const write of writes) guard(write);
}
function enqueue(job: Job): void {
  due.add(job);
  if (flushPending) return;
  if (performanceModeEnabled()) {
    const timer = window.setTimeout(flush, 120);
    flushPending = () => clearTimeout(timer);
  } else flushPending = afterFrame(flush);
}
function dequeue(job: Job): void {
  due.delete(job);
  if (!due.size && flushPending) { flushPending(); flushPending = undefined; }
}

/**
 * Non-critical name decorations yield to input/scroll; messages never use this.
 * `work` does its DOM reads and may return its writes, which run after every other due decorator has read.
 */
export function decorationScheduler(work: () => void | (() => void)): {schedule: () => void; settle: () => void; cancel: () => void; dispose: () => void} {
  let dirty = false, closed = false, quiet = 0;
  const run = (): void | (() => void) => {
    if (closed || !dirty) return;
    if (performanceModeEnabled() && document.hidden) return;
    dirty = false;
    return work();
  };
  const queue = (): void => {
    if (closed || !dirty) return;
    if (performanceModeEnabled() && document.hidden) return;
    enqueue(run);
  };
  const change = (): void => { dequeue(run); queue(); };
  const off = onPerformanceModeChange(change);
  document.addEventListener('visibilitychange', change);
  return {
    schedule() { if (!closed) { dirty = true; queue(); } },
    /** For scroll: one scan once scrolling pauses instead of a full scan every frame while it runs. */
    settle() {
      if (closed) return;
      if (quiet) clearTimeout(quiet);
      quiet = window.setTimeout(() => { quiet = 0; if (!closed) { dirty = true; queue(); } }, 150);
    },
    cancel() { dirty = false; dequeue(run); clearTimeout(quiet); quiet = 0; },
    dispose() { closed = true; dirty = false; dequeue(run); clearTimeout(quiet); quiet = 0; off(); document.removeEventListener('visibilitychange', change); },
  };
}
