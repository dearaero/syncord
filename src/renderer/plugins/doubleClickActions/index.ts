import { definePlugin } from "../../api/plugin";
import { t } from "../../i18n";
import { decide, rowIds } from "./decide";

type Bag = Record<string, unknown>;
type Message = { id: string; content?: string; type?: number; flags?: number; deleted?: boolean; state?: string; author?: { id?: string } };

const store = <T,>(name: string): T | undefined =>
  ((window.Syncord?.common?.stores as unknown as Bag | undefined)?.[name] as T | undefined) ??
  (window.Syncord?.webpack.findByStoreName(name) as T | undefined);

// Clicks on these keep their own meaning: links, buttons, media, embeds, reactions, the edit box.
const INTERACTIVE = 'a,button,input,textarea,video,audio,img,[role="button"],[role="link"],[role="textbox"],[contenteditable="true"],[class*="reaction"],[class*="embed"]';

// The search box is a Slate editor too, so the message box is picked by its text-area wrapper.
const COMPOSER = '[class*="channelTextArea_"] [data-slate-editor="true"], [class*="channelTextArea__"] [data-slate-editor="true"]';

export const DoubleClickActionsPlugin = definePlugin({
  id: "double-click-actions",
  get name() { return t("doubleClick.name"); },
  get description() { return t("doubleClick.description"); },
  enabledByDefault: false,
  permissions: {
    discordStores: ["MessageStore", "ChannelStore", "UserStore"],
    discordActions: ["CREATE_PENDING_REPLY", "startEditMessage"],
  },

  start(ctx) {
    const onDoubleClick = (event: MouseEvent): void => {
      const target = event.target instanceof Element ? event.target : null;
      const row = target?.closest<HTMLElement>('li[id^="chat-messages-"]');
      if (!target || !row || target.closest(INTERACTIVE) || row.querySelector('[data-slate-editor="true"]')) return;
      const ids = rowIds(row.id);
      if (!ids || row.classList.contains("dion-ml-deleted")) return;
      const message = store<{ getMessage?: (c: string, m: string) => Message | undefined }>("MessageStore")?.getMessage?.(ids.channelId, ids.messageId);
      const me = store<{ getCurrentUser?: () => { id?: string } | undefined }>("UserStore")?.getCurrentUser?.()?.id;
      if (!message || !me) return;
      const action = decide({
        own: message.author?.id === me,
        type: message.type ?? 0,
        flags: message.flags ?? 0,
        deleted: message.deleted === true,
        pending: message.state === "SENDING" || message.state === "SEND_FAILED",
      });
      if (!action) return;
      if (action === "edit") {
        const actions = window.Syncord?.common?.actions?.MessageActions as { startEditMessage?: (c: string, m: string, text: string) => void } | undefined;
        if (typeof actions?.startEditMessage !== "function") return void ctx.log.warn("startEditMessage not found");
        actions.startEditMessage(ids.channelId, message.id, message.content ?? "");
      } else {
        // A read-only channel has no message box, so there is nothing to reply from.
        const composer = document.querySelector<HTMLElement>(COMPOSER);
        const channel = store<{ getChannel?: (id: string) => { guild_id?: string | null } | undefined }>("ChannelStore")?.getChannel?.(ids.channelId);
        const flux = window.Syncord?.common?.flux.FluxDispatcher as { dispatch?: (action: unknown) => unknown } | undefined;
        if (!composer || !channel || typeof flux?.dispatch !== "function") return;
        // Same payload Discord's own Reply button sends; Shift replies without pinging.
        flux.dispatch({ type: "CREATE_PENDING_REPLY", channel, message, shouldMention: !event.shiftKey, showMentionToggle: channel.guild_id != null });
        requestAnimationFrame(() => document.querySelector<HTMLElement>(COMPOSER)?.focus());
      }
      // The double click also selected a word; that selection is not what the user wanted.
      window.getSelection()?.removeAllRanges();
    };
    document.addEventListener("dblclick", onDoubleClick);
    ctx.disposable(() => document.removeEventListener("dblclick", onDoubleClick));
  },
});
