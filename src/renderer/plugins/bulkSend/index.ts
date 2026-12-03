import { definePlugin } from "../../api/plugin";
import { sharedDispatcher } from "../../api/discordEvents";
import { t } from "../../i18n";
import { BodyMutationObserver } from "../../ui/bodyObserver";
import { showToast, ToastType } from "../../ui/toast";
import { mountCanvasDialog } from "../multiChatCanvas/dialog";
import { channelAvatarUrl, currentUserId, fetchInitialMessages, listChannelChoices, sendCanvasMessage } from "../multiChatCanvas/discord";
import type { ChannelChoice } from "../multiChatCanvas/types";
import { BAR, placeButton, readChrome } from "../scheduledMessages/composer";
import { clearDraft, currentTarget, readDraft } from "../scheduledMessages/discord";
import { CHECK, CLOSE, el, MODAL_CSS, SEARCH, svgIcon } from "./modal";
import { MAX_TARGETS, SEND_GAP_MS, toggle } from "./select";

const BUTTON_ID = "Syncord-bulk-send-button";
const SHOWN = 80;
// A filled megaphone on the 24-unit grid the client's own icons use.
const ICON = "M19 4.5a1 1 0 0 0-1.45-.9L10.76 7H6a3 3 0 0 0-3 3v2a3 3 0 0 0 2.3 2.92l.86 4.3a1 1 0 0 0 .98.78h1.72a1 1 0 0 0 .98-1.2L9.06 15h1.7l6.79 3.4a1 1 0 0 0 1.45-.9v-13ZM21.25 9a.75.75 0 0 1 .75.75v2.5a.75.75 0 0 1-1.5 0v-2.5a.75.75 0 0 1 .75-.75Z";

const CSS = `
#${BUTTON_ID}{color:var(--interactive-normal,#b5bac1);cursor:pointer}
#${BUTTON_ID}:hover{color:var(--interactive-hover,#dbdee1)}
#${BUTTON_ID} svg{display:block;width:20px;height:20px}
${MODAL_CSS}`;


/** DM and group rows show the person's avatar; server channels show a "#" tile. */
const rowIcon = (c: ChannelChoice): HTMLElement => {
  const holder = el("span", { className: "sy-bulk-icon" });
  const url = c.kind === "dm" ? channelAvatarUrl(c.id) : undefined;
  if (url) holder.append(el("img", { src: url, alt: "", loading: "lazy" }));
  else holder.textContent = c.kind === "dm" ? (c.label.trim()[0] ?? "?").toUpperCase() : "#";
  return holder;
};

/** Longest wait for one chat before it counts as failed and the queue moves on. */
const SEND_TIMEOUT_MS = 15_000;

type Created = { optimistic?: boolean; channelId?: string; message?: { channel_id?: string; content?: string; author?: { id?: string } } };

/**
 * Discord's sendMessage promise does not always settle, so the server echo of our own message counts as
 * delivery too, and a timeout keeps one silent chat from stalling the rest.
 */
async function sendConfirmed(channelId: string, content: string): Promise<void> {
  // Discord holds a send for a chat whose history was never loaded and only
  // flushes it when that chat is opened; loading it first, as the Multi-Chat
  // Canvas does, lets the message go out now.
  try { await fetchInitialMessages(channelId); } catch { /* The send reports its own failure. */ }
  return new Promise<void>((resolve, reject) => {
    const dispatcher = sharedDispatcher();
    const me = currentUserId();
    let done = false;
    const finish = (err?: unknown): void => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      dispatcher?.unsubscribe("MESSAGE_CREATE", onCreate);
      if (err === undefined) resolve(); else reject(err);
    };
    const onCreate = (raw: unknown): void => {
      const { optimistic, channelId: action, message } = raw as Created;
      if (optimistic || (action ?? message?.channel_id) !== channelId) return;
      if (message?.author?.id === me && message?.content?.trim() === content) finish();
    };
    const timer = setTimeout(() => finish(new Error("Discord did not confirm the message in time")), SEND_TIMEOUT_MS);
    dispatcher?.subscribe("MESSAGE_CREATE", onCreate);
    sendCanvasMessage(channelId, content).then(() => finish(), (err: unknown) => finish(err ?? new Error("send failed")));
  });
}

export const BulkSendPlugin = definePlugin({
  id: "bulk-send",
  get name() { return t("bulkSend.name"); },
  get description() { return t("bulkSend.description"); },
  enabledByDefault: false,
  permissions: { media: true, discordStores: ["ChannelStore", "GuildStore", "DraftStore", "SelectedChannelStore"], discordActions: ["sendMessage", "fetchMessages", "DRAFT_SAVE"] },

  start(ctx) {
    ctx.css.inject(CSS);
    let closeDialog: (() => void) | undefined;
    let stopped = false;

    const openDialog = (): void => {
      if (closeDialog) return;
      const origin = currentTarget()?.channelId;
      const draft = origin ? readDraft(origin) : "";
      let selected: string[] = [];
      let busy = false;

      const text = el("textarea", { maxLength: 4000, value: draft, placeholder: t("bulkSend.message") });
      text.setAttribute("aria-label", t("bulkSend.message"));
      const search = el("input", { type: "text", placeholder: t("bulkSend.search") });
      search.setAttribute("aria-label", t("bulkSend.search"));
      const list = el("div", { className: "sy-bulk-list" });
      const status = el("span", { className: "sy-bulk-status" });
      status.setAttribute("aria-live", "polite");
      const send = el("button", { type: "button", className: "sy-bulk-btn primary", textContent: t("bulkSend.send") });
      const cancel = el("button", { type: "button", className: "sy-bulk-btn secondary", textContent: t("ui.cancel") });
      const close = el("button", { type: "button", className: "sy-bulk-x" }, svgIcon(CLOSE));
      close.setAttribute("aria-label", t("ui.close"));
      const dialog = el("div", { className: "sy-bulk" },
        el("header", { className: "sy-bulk-head" }, el("h2", { id: "sy-bulk-title", textContent: t("bulkSend.title") }), close),
        el("div", { className: "sy-bulk-body" },
          el("div", { className: "sy-bulk-field" }, text),
          el("div", { className: "sy-bulk-field" }, svgIcon(SEARCH), search),
          list),
        el("footer", { className: "sy-bulk-foot" }, status, cancel, send));
      dialog.setAttribute("role", "dialog");
      dialog.setAttribute("aria-modal", "true");
      dialog.setAttribute("aria-labelledby", "sy-bulk-title");
      const backdrop = el("div", { className: "sy-bulk-backdrop" }, dialog);

      const sync = (): void => {
        status.textContent = t("bulkSend.selected", { count: selected.length, max: MAX_TARGETS });
        send.disabled = busy || !selected.length || !text.value.trim();
        cancel.disabled = busy;
      };
      const empty = (): HTMLElement => el("div", { className: "sy-bulk-empty", textContent: t("bulkSend.empty") });
      const render = (): void => {
        const choices = listChannelChoices(search.value);
        // Chosen chats stay on top so they can be unticked after a new search.
        const byId = new Map(listChannelChoices().map((c) => [c.id, c]));
        const rows = [...selected.map((id) => byId.get(id)).filter((c) => c !== undefined), ...choices.filter((c) => !selected.includes(c.id))].slice(0, SHOWN);
        list.replaceChildren(...(rows.length ? rows.map((c) => {
          const box = el("input", { type: "checkbox", checked: selected.includes(c.id), disabled: busy });
          box.addEventListener("change", () => { selected = toggle(selected, c.id); box.checked = selected.includes(c.id); sync(); });
          return el("label", { className: "sy-bulk-row" }, rowIcon(c),
            el("span", { className: "sy-bulk-name" }, el("b", { textContent: c.label }), el("small", { textContent: c.sublabel })),
            box, el("span", { className: "sy-bulk-box" }, svgIcon(CHECK)));
        }) : [empty()]));
        sync();
      };

      const finish = mountCanvasDialog(document.body, backdrop, () => closeDialog?.());
      closeDialog = () => { finish(); closeDialog = undefined; };
      backdrop.addEventListener("mousedown", (e) => { if (e.target === backdrop && !busy) closeDialog?.(); });
      close.addEventListener("click", () => { if (!busy) closeDialog?.(); });
      cancel.addEventListener("click", () => { if (!busy) closeDialog?.(); });
      search.addEventListener("input", render);
      text.addEventListener("input", sync);
      send.addEventListener("click", async () => {
        const content = text.value.trim();
        if (busy || !content || !selected.length) return;
        busy = true;
        render();
        const failed: string[] = [];
        for (const [i, id] of selected.entries()) {
          if (stopped) return;
          status.textContent = t("bulkSend.sending", { done: i + 1, total: selected.length });
          try { await sendConfirmed(id, content); } catch (err) { failed.push(id); ctx.log.warn(`bulk send to ${id} failed`, err); }
          if (i < selected.length - 1) await new Promise((r) => setTimeout(r, SEND_GAP_MS));
        }
        if (stopped) return;
        const ok = selected.length - failed.length;
        if (ok && origin && text.value.trim() === draft.trim() && draft.trim()) clearDraft(origin);
        busy = false;
        if (!failed.length) {
          showToast(t("bulkSend.done", { count: ok }), { type: ToastType.SUCCESS });
          return closeDialog?.();
        }
        // Keep only what failed ticked, so a retry is one click.
        selected = failed;
        showToast(t("bulkSend.partial", { ok, failed: failed.length }), { type: ToastType.FAILURE });
        render();
      });
      render();
      text.focus();
    };

    let button: HTMLElement | undefined;
    let frame = 0;
    const place = (): void => {
      const bar = document.querySelector(BAR);
      if (!bar || button?.isConnected) return;
      const chrome = readChrome(bar);
      // Borrowed classes give the spacing; the size is pinned so a lottie holder
      // without its own animation cannot stretch the icon.
      const holder = el("div", { className: chrome.iconClass }, svgIcon(ICON));
      holder.style.cssText = "display:flex;align-items:center;justify-content:center;width:20px;height:20px";
      const wrapper = el("div", { className: chrome.wrapperClass }, holder);
      if (!chrome.wrapperClass) wrapper.style.display = "flex";
      button = el("div", { id: BUTTON_ID, className: chrome.buttonClass, tabIndex: 0, title: t("bulkSend.button") }, wrapper);
      button.setAttribute("role", "button");
      button.setAttribute("aria-label", t("bulkSend.button"));
      button.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); openDialog(); });
      button.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openDialog(); } });
      placeButton(button, bar);
    };
    const observer = new BodyMutationObserver(() => {
      if (!frame) frame = requestAnimationFrame(() => { frame = 0; place(); });
    });
    observer.observe(document.body, { childList: true, subtree: true });
    place();

    ctx.disposable(() => {
      stopped = true;
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
      closeDialog?.();
      button?.remove();
    });
  },
});
