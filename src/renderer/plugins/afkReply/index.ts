import { definePlugin } from "../../api/plugin";
import { sharedDispatcher } from "../../api/discordEvents";
import { t } from "../../i18n";
import { currentUserId, getChannel, sendCanvasMessage } from "../multiChatCanvas/discord";
import { afkTarget } from "./decide";
import { AFK_ID, cfg } from "./settings";

type Incoming = {
  optimistic?: boolean;
  channelId?: string;
  message?: { id?: string; type?: number; channel_id?: string; author?: { id?: string; bot?: boolean }; mentions?: Array<{ id?: string } | string> };
};

export const AfkReplyPlugin = definePlugin({
  id: AFK_ID,
  get name() { return t("afk.name"); },
  get description() { return t("afk.description"); },
  enabledByDefault: false,
  permissions: { userData: true, discordStores: ["UserStore", "ChannelStore"], discordActions: ["MESSAGE_CREATE", "sendMessage"] },

  start(ctx) {
    const dispatcher = sharedDispatcher();
    if (!dispatcher) return void ctx.log.warn("Discord dispatcher unavailable; away replies are off");
    // Everyone gets one answer per away period; turning AFK off starts a new period.
    const answered = new Set<string>();

    const onMessage = (raw: unknown): void => {
      if (!cfg.store.active) return void answered.clear();
      const { optimistic, message, channelId: actionChannel } = raw as Incoming;
      const channelId = actionChannel ?? message?.channel_id;
      const me = currentUserId();
      if (optimistic || !message?.id || !channelId || !me) return;
      const kind = afkTarget({
        me,
        authorId: message.author?.id,
        bot: message.author?.bot === true,
        type: message.type,
        channelType: getChannel(channelId)?.type,
        mentionIds: (message.mentions ?? []).map((m) => (typeof m === "string" ? m : m.id ?? "")),
        replyMentions: cfg.store.mentions === true,
      });
      const author = message.author?.id;
      if (!kind || !author || answered.has(author)) return;
      answered.add(author);
      const text = String(cfg.store.message || "").trim() || t("afk.default_reply");
      const reply = kind === "mention" ? { messageId: message.id, authorName: "", preview: "" } : undefined;
      sendCanvasMessage(channelId, text, reply).catch((err: unknown) => ctx.log.warn("away reply failed", err));
    };

    dispatcher.subscribe("MESSAGE_CREATE", onMessage);
    ctx.disposable(() => dispatcher.unsubscribe("MESSAGE_CREATE", onMessage));
  },
});
