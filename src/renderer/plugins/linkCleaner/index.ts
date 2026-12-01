import { definePlugin } from "../../api/plugin";
import { t } from "../../i18n";
import { showToast } from "../../ui/toast";
import { cleanLinks, parseExtra } from "./clean";
import { LINK_CLEANER_ID, linkCleanerSettings } from "./settings";

type Bag = Record<string, unknown>;
const record = (v: unknown): v is Bag => v !== null && typeof v === "object";

export const LinkCleanerPlugin = definePlugin({
  id: LINK_CLEANER_ID,
  get name() { return t("linkCleaner.name"); },
  get description() { return t("linkCleaner.description"); },
  enabledByDefault: false,
  permissions: { webpackPatch: true, userData: true },

  start(ctx) {
    const cfg = linkCleanerSettings.bind(ctx.plugin.id);
    const actions = window.Syncord?.common?.actions?.MessageActions;
    if (typeof actions?.sendMessage !== "function") {
      ctx.log.warn("MessageActions.sendMessage not found; links will not be cleaned");
      return;
    }
    /** Replaces `args[index].content` with its cleaned copy; Discord's object is never mutated. */
    const cleanArg = (args: unknown[], index: number): void => {
      const message = args[index];
      if (!record(message) || typeof message.content !== "string") return;
      const { content, count } = cleanLinks(message.content, parseExtra(cfg.store.extra));
      if (!count) return;
      args[index] = { ...message, content };
      if (cfg.store.notify) showToast(t("linkCleaner.toast", { count }), { duration: 2000 });
    };
    // sendMessage(channelId, message, ...) and editMessage(channelId, messageId, message).
    // sendMessage re-enters itself for threads; the second pass finds nothing to clean, so no second toast.
    ctx.patch.before(actions, "sendMessage", args => cleanArg(args, 1));
    if (typeof actions.editMessage === "function") ctx.patch.before(actions, "editMessage", args => cleanArg(args, 2));
  },
});
