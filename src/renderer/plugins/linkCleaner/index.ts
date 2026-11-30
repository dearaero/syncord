import { definePlugin } from "../../api/plugin";
import { t } from "../../i18n";
import { cleanContent } from "./clean";

type Bag = Record<string, unknown>;
const record = (v: unknown): v is Bag => v !== null && typeof v === "object";

/** Replaces `args[index].content` with its cleaned copy; Discord's object is never mutated. */
function cleanArg(args: unknown[], index: number): void {
  const message = args[index];
  if (!record(message) || typeof message.content !== "string") return;
  const content = cleanContent(message.content);
  if (content !== message.content) args[index] = { ...message, content };
}

export const LinkCleanerPlugin = definePlugin({
  id: "link-cleaner",
  get name() { return t("linkCleaner.name"); },
  get description() { return t("linkCleaner.description"); },
  enabledByDefault: false,
  permissions: { webpackPatch: true },

  start(ctx) {
    const actions = window.Syncord?.common?.actions?.MessageActions;
    if (typeof actions?.sendMessage !== "function") {
      ctx.log.warn("MessageActions.sendMessage not found; links will not be cleaned");
      return;
    }
    // sendMessage(channelId, message, ...) and editMessage(channelId, messageId, message)
    ctx.patch.before(actions, "sendMessage", args => cleanArg(args, 1));
    if (typeof actions.editMessage === "function") ctx.patch.before(actions, "editMessage", args => cleanArg(args, 2));
  },
});
