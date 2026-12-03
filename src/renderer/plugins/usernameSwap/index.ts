import { definePlugin } from "../../api/plugin";
import { t } from "../../i18n";
import { cached, memberWithNick, swappedUser } from "./plan";

type User = { id?: string; username?: string; globalName?: string | null };
type Store = { emitChange?: () => void } & Record<string, unknown>;
type GetUser = (id: string) => User | undefined;

function store(name: string): Store | undefined {
  return (window.Syncord?.common?.stores as unknown as Record<string, Store | undefined> | undefined)?.[name]
    ?? (window.Syncord?.webpack?.findByStoreName?.(name) as Store | undefined);
}
const refresh = (...stores: (Store | undefined)[]): void => {
  for (const s of stores) { try { s?.emitChange?.(); } catch { /* next change repaints */ } }
};

export const UsernameSwapPlugin = definePlugin({
  id: "username-swap",
  get name() { return t("usernameSwap.name"); },
  get description() { return t("usernameSwap.description"); },
  enabledByDefault: false,
  permissions: { webpackPatch: true, discordStores: ["UserStore", "GuildMemberStore"] },
  start(ctx) {
    const users = store("UserStore");
    const members = store("GuildMemberStore");
    if (typeof users?.getUser !== "function") { ctx.log.warn("UserStore.getUser not found; names stay as they are"); return; }
    // Captured before patching: always the account's real record.
    const rawGetUser = users.getUser as GetUser;
    const realUser = (id: unknown): User | undefined => typeof id === "string" ? rawGetUser.call(users, id) : undefined;
    const originals = new WeakMap<object, User>();
    const swap = cached((user: User): User => { const copy = swappedUser(user); if (copy !== user) originals.set(copy, user); return copy; });
    const isUser = (value: unknown): value is User => typeof value === "object" && value !== null && typeof (value as User).username === "string";

    // getCurrentUser is left alone: account settings prefill their edit form from it.
    ctx.patch.after(users, "getUser", (_args, result) => isUser(result) ? swap(result) : undefined);

    const nicks = new WeakMap<object, { name: string; copy: object }>();
    const withNick = (member: object, name: string): object => {
      const hit = nicks.get(member);
      if (hit?.name === name) return hit.copy;
      const copy = memberWithNick(member, name);
      nicks.set(member, { name, copy });
      return copy;
    };
    const tryPatch = (target: Store | undefined, method: string, hook: (args: unknown[], result: unknown) => unknown): void => {
      if (typeof target?.[method] !== "function") { ctx.log.warn(`${method} not found; skipped`); return; }
      try { ctx.patch.after(target, method, hook); } catch (error) { ctx.log.warn(`${method} could not be patched`, error); }
    };
    tryPatch(members, "getMember", ([, userId], member) => {
      const name = realUser(userId)?.username;
      return member && typeof member === "object" && name ? withNick(member, name) : undefined;
    });
    tryPatch(members, "getNick", ([, userId], nick) => realUser(userId)?.username ?? nick);

    // Best effort: webpack exports are usually read-only getters, so this often cannot apply.
    const utils = window.Syncord?.common?.utils?.UsernameUtils as Store | undefined;
    const accountName = ([user]: unknown[]): string | undefined => isUser(user) ? (originals.get(user) ?? user).username : undefined;
    for (const method of ["getName", "getGlobalName", "useName"]) {
      if (typeof utils?.[method] !== "function") continue;
      try { ctx.patch.after(utils, method, (args, result) => accountName(args) ?? result); } catch { ctx.log.info(`UsernameUtils.${method} is read-only; store patches cover names`); }
    }

    refresh(users, members);
    ctx.disposable(() => queueMicrotask(() => refresh(users, members)));
  },
});
