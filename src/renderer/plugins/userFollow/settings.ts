import { settings } from "../../api/settings";
import { simplePanel } from "../../ui/simplePanel";
import { MAX_JOIN_DELAY_S, moved } from "./plan";

export const USER_FOLLOW_ID = "user-follow";

const DEFAULTS: Record<string, unknown> = { conflict: "priority", onLeave: "stay", joinDelay: 0, notifyJoin: false, notifyErrors: true, users: [] };
const key = (name: string): string => `plugins.${USER_FOLLOW_ID}.data.${name}`;
/** Same keys the plugin reads through ctx.settings. */
export const cfg = {
  get: (name: string): unknown => settings.get(key(name), DEFAULTS[name]),
  set: (name: string, value: unknown): void => settings.set(key(name), value),
};

function userName(id: string): string {
  const users = (window.Syncord?.common?.stores as unknown as Record<string, unknown> | undefined)?.UserStore as
    { getUser?: (id: string) => { username?: string; globalName?: string | null } | undefined } | undefined;
  try { const u = users?.getUser?.(id); return u?.globalName || u?.username || id; } catch { return id; }
}

export const userFollowPanel = simplePanel(USER_FOLLOW_ID, "userFollow.options", [
  { key: "users", kind: "order", label: "userFollow.priority", desc: "userFollow.priority_desc", empty: "userFollow.priority_empty", itemLabel: userName, move: moved, moveLabels: ["userFollow.move_up", "userFollow.move_down"] },
  { key: "conflict", kind: "select", label: "userFollow.conflict", desc: "userFollow.conflict_desc", options: [
    { value: "priority", label: "userFollow.conflict_priority" },
    { value: "stay", label: "userFollow.conflict_stay" },
    { value: "latest", label: "userFollow.conflict_latest" },
  ] },
  { key: "onLeave", kind: "select", label: "userFollow.on_leave", desc: "userFollow.on_leave_desc", options: [
    { value: "stay", label: "userFollow.on_leave_stay" },
    { value: "next", label: "userFollow.on_leave_next" },
    { value: "leave", label: "userFollow.on_leave_leave" },
  ] },
  { key: "joinDelay", kind: "number", label: "userFollow.delay", desc: "userFollow.delay_desc", min: 0, max: MAX_JOIN_DELAY_S },
  { key: "notifyJoin", kind: "switch", label: "userFollow.notify_join", desc: "userFollow.notify_join_desc" },
  { key: "notifyErrors", kind: "switch", label: "userFollow.notify_errors", desc: "userFollow.notify_errors_desc" },
], cfg);
