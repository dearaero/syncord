import { definePlugin } from "../../api/plugin";
import { sharedDispatcher } from "../../api/discordEvents";
import { t } from "../../i18n";
import { appendNativeMenuCheckbox, inspectMenuContext, watchNativeMenus } from "../../ui/nativeMenus";
import { showToast, ToastType } from "../../ui/toast";
import { afterLeave, blockReason, conflictMode, followedIds, heldBy, joinDelayMs, leaveMode, RETRY_GAP_MS, type Scene, shouldFollow, toggled, VOICE_CHANNEL_TYPES } from "./plan";
import { cfg } from "./settings";

const ROW_ID = "Syncord-user-follow";
/** How long Discord gets to put me in the channel before the join counts as failed. */
const CONFIRM_MS = 6000;
const CONFIRM_POLL_MS = 250;
// Discord permission bits.
const CONNECT = 1n << 20n;
const MOVE_MEMBERS = 1n << 24n;

type Channel = { id: string; type?: number; userLimit?: number };
type VoiceState = { userId?: string; channelId?: string | null };
const stores = (): Record<string, unknown> | undefined =>
  window.Syncord?.common?.stores as unknown as Record<string, unknown> | undefined;
function store<T>(name: string): T | undefined {
  return (stores()?.[name] ?? window.Syncord?.webpack?.findByStoreName?.(name)) as T | undefined;
}
const safe = <T>(read: () => T, fallback: T): T => { try { return read(); } catch { return fallback; } };

const myId = (): string | undefined => safe(() => store<{ getCurrentUser?: () => { id?: string } | undefined }>("UserStore")?.getCurrentUser?.()?.id, undefined);
const myVoice = (): string | null => safe(() => store<{ getVoiceChannelId?: () => string | null }>("SelectedChannelStore")?.getVoiceChannelId?.() ?? null, null);
const channel = (id: string): Channel | undefined => safe(() => store<{ getChannel?: (id: string) => Channel | undefined }>("ChannelStore")?.getChannel?.(id), undefined);
const voiceOf = (userId: string): string | null =>
  safe(() => store<{ getVoiceStateForUser?: (id: string) => VoiceState | undefined }>("VoiceStateStore")?.getVoiceStateForUser?.(userId)?.channelId ?? null, null);
const occupants = (channelId: string): number =>
  safe(() => Object.keys(store<{ getVoiceStatesForChannel?: (id: string) => object | undefined }>("VoiceStateStore")?.getVoiceStatesForChannel?.(channelId) ?? {}).length, 0);
const can = (bits: bigint, target: Channel): boolean =>
  safe(() => store<{ can?: (bits: bigint, channel: unknown) => boolean }>("PermissionStore")?.can?.(bits, target) === true, false);
function displayName(userId: string): string {
  const user = safe(() => store<{ getUser?: (id: string) => { username?: string; globalName?: string | null } | undefined }>("UserStore")?.getUser?.(userId), undefined);
  return user?.globalName || user?.username || userId;
}
/** Discord's own join action, the one its channel list calls. */
function selectVoiceChannel(): ((id: string | null) => unknown) | undefined {
  const actions = window.Syncord?.webpack?.findByProps?.("selectVoiceChannel") as { selectVoiceChannel?: (id: string | null) => unknown } | undefined;
  const fn = actions?.selectVoiceChannel;
  return typeof fn === "function" ? fn.bind(actions) : undefined;
}

export const UserFollowPlugin = definePlugin({
  id: "user-follow",
  get name() { return t("userFollow.name"); },
  get description() { return t("userFollow.description"); },
  enabledByDefault: false,
  permissions: {
    userData: true,
    discordStores: ["UserStore", "ChannelStore", "SelectedChannelStore", "VoiceStateStore", "PermissionStore"],
    discordActions: ["voice-join"],
  },
  start(ctx) {
    // Read on every use so the settings panel applies without a restart.
    const order = (): string[] => followedIds(ctx.settings.get("users", []));
    const lastSeen = new Map<string, string | null>();
    let pending: { channelId: string; at: number; timer: number } | undefined;
    let delayed: number | undefined;
    /** Who brought me to my current channel; "stay" mode keeps me with them. */
    let leader: string | undefined;
    const fail = (key: string, userId: string): void => {
      if (cfg.get("notifyErrors") !== false) showToast(t(key, { name: displayName(userId) }), { type: ToastType.FAILURE, duration: 5000 });
    };
    const scene = (mover?: string, next?: string | null): Scene => ({
      order: order(),
      where: (id) => (id === mover && next !== undefined ? next : voiceOf(id)),
      mine: myVoice(),
      leader,
    });

    const join = (userId: string, channelId: string): void => {
      if (myVoice() === channelId) return;
      if (pending?.channelId === channelId && Date.now() - pending.at < RETRY_GAP_MS) return;
      const target = channel(channelId);
      if (target && !VOICE_CHANNEL_TYPES.has(target.type ?? -1)) return;
      const reason = blockReason({
        known: !!target,
        canConnect: !!target && can(CONNECT, target),
        userLimit: target?.userLimit ?? 0,
        occupants: occupants(channelId),
        canBypassLimit: !!target && can(MOVE_MEMBERS, target),
      });
      if (reason) { fail(`userFollow.${reason}`, userId); return; }
      const select = selectVoiceChannel();
      if (!select) { ctx.log.warn("selectVoiceChannel not found"); fail("userFollow.failed", userId); return; }
      if (pending) window.clearTimeout(pending.timer);
      // Discord's action does not report refusals, so the store is the proof the join happened.
      // Polled briefly so the toast lands as soon as it does, not after the whole window.
      const started = Date.now();
      const check = (): void => {
        if (pending?.channelId !== channelId) return;
        if (myVoice() === channelId) {
          pending = undefined;
          ctx.log.info("joined followed user's channel", channelId);
          if (cfg.get("notifyJoin") === true) showToast(t("userFollow.joined", { name: displayName(userId) }), { type: ToastType.SUCCESS, duration: 3000 });
          return;
        }
        if (Date.now() - started >= CONFIRM_MS) {
          pending = undefined;
          if (voiceOf(userId) === channelId) fail("userFollow.failed", userId);
          return;
        }
        pending.timer = window.setTimeout(check, CONFIRM_POLL_MS);
      };
      pending = { channelId, at: started, timer: window.setTimeout(check, CONFIRM_POLL_MS) };
      leader = userId;
      try { select(channelId); } catch (error) { ctx.log.warn("voice join failed", error); fail("userFollow.failed", userId); }
    };

    /** Joins after the configured delay, only if they are still there, so brief hops are skipped. */
    const follow = (userId: string, channelId: string): void => {
      window.clearTimeout(delayed);
      delayed = undefined;
      const wait = joinDelayMs(cfg.get("joinDelay"));
      if (!wait) { join(userId, channelId); return; }
      delayed = window.setTimeout(() => {
        delayed = undefined;
        if (voiceOf(userId) === channelId && !heldBy(conflictMode(cfg.get("conflict")), userId, scene())) join(userId, channelId);
      }, wait);
    };

    const leaveVoice = (): void => {
      const select = selectVoiceChannel();
      leader = undefined;
      try { select?.(null); } catch (error) { ctx.log.warn("voice leave failed", error); }
    };

    const followNow = (userId: string): void => {
      const where = voiceOf(userId);
      lastSeen.set(userId, where);
      if (where && !heldBy(conflictMode(cfg.get("conflict")), userId, scene())) follow(userId, where);
    };
    // Lowest priority first, so the top of the list is joined last and wins.
    const syncAll = (): void => { for (const id of [...order()].reverse()) followNow(id); };

    const dispatcher = sharedDispatcher();
    if (!dispatcher) ctx.log.warn("Discord dispatcher unavailable; following is off");
    const onVoice = (raw: unknown): void => {
      const list = (raw as { voiceStates?: unknown }).voiceStates;
      if (!Array.isArray(list)) return;
      const followed = new Set(order());
      for (const state of list as VoiceState[]) {
        const userId = state?.userId;
        if (typeof userId !== "string" || !followed.has(userId)) continue;
        const next = state.channelId ?? null, previous = lastSeen.get(userId);
        lastSeen.set(userId, next);
        const mine = myVoice();
        if (next === null && previous && previous === mine) {
          const s = scene(userId, next);
          const plan = afterLeave(leaveMode(cfg.get("onLeave")), userId, s);
          if (plan.kind === "leave") leaveVoice();
          else if (plan.kind === "join") follow(plan.userId, plan.channelId);
          continue;
        }
        if (!shouldFollow({ userId, previous, next, me: myId(), mine, followed }) || !next) continue;
        if (heldBy(conflictMode(cfg.get("conflict")), userId, scene(userId, next))) continue;
        follow(userId, next);
      }
    };
    // After start the store may still be empty; the first connection fills it, then sync once.
    let synced = false;
    const onConnect = (): void => { if (synced) return; synced = true; syncAll(); };
    if (dispatcher) {
      dispatcher.subscribe("VOICE_STATE_UPDATES", onVoice);
      dispatcher.subscribe("CONNECTION_OPEN", onConnect);
      ctx.disposable(() => { dispatcher.unsubscribe("VOICE_STATE_UPDATES", onVoice); dispatcher.unsubscribe("CONNECTION_OPEN", onConnect); });
    }
    if (myId()) { synced = true; syncAll(); }

    const setFollowed = (userId: string, on: boolean): void => {
      ctx.settings.set("users", toggled(order(), userId, on));
      if (on) followNow(userId); else { lastSeen.delete(userId); if (leader === userId) leader = undefined; }
    };

    const reset = (): void => { for (const row of document.querySelectorAll(`[id="${ROW_ID}"]`)) row.remove(); };
    ctx.disposable(reset);
    ctx.disposable(watchNativeMenus({
      log: ctx.log,
      reset,
      menu: (menu) => {
        if (menu.id !== "user-context") return;
        const userId = inspectMenuContext(menu)?.userId;
        if (!userId || userId === myId()) return;
        // Below Discord's mute rows when the menu has them.
        const mutes = [...menu.querySelectorAll('[role^="menuitem"][id*="mute" i]')].filter((row) => row.id !== ROW_ID);
        appendNativeMenuCheckbox(menu, ROW_ID, t("userFollow.follow"), order().includes(userId), (on) => setFollowed(userId, on), mutes[mutes.length - 1]);
      },
    }));
    ctx.disposable(() => { if (pending) window.clearTimeout(pending.timer); pending = undefined; window.clearTimeout(delayed); delayed = undefined; });
  },
});
