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
import { MAX_TARGETS, SEND_GAP_MS, toggle } from "./select";

const BUTTON_ID = "Syncord-bulk-send-button";
const SHOWN = 80;
// A filled megaphone on the 24-unit grid the client's own icons use.
const ICON = "M19 4.5a1 1 0 0 0-1.45-.9L10.76 7H6a3 3 0 0 0-3 3v2a3 3 0 0 0 2.3 2.92l.86 4.3a1 1 0 0 0 .98.78h1.72a1 1 0 0 0 .98-1.2L9.06 15h1.7l6.79 3.4a1 1 0 0 0 1.45-.9v-13ZM21.25 9a.75.75 0 0 1 .75.75v2.5a.75.75 0 0 1-1.5 0v-2.5a.75.75 0 0 1 .75-.75Z";
const CLOSE = "M17.3 18.7a1 1 0 0 0 1.4-1.4L13.42 12l5.3-5.3a1 1 0 0 0-1.42-1.4L12 10.58l-5.3-5.3a1 1 0 0 0-1.4 1.42L10.58 12l-5.3 5.3a1 1 0 1 0 1.42 1.4L12 13.42l5.3 5.3Z";
const SEARCH = "M15.62 17.03a9 9 0 1 1 1.41-1.41l4.68 4.67a1 1 0 0 1-1.42 1.42l-4.67-4.68ZM17 10a7 7 0 1 0-14 0 7 7 0 0 0 14 0Z";
const CHECK = "M8.99 16.55 4.7 12.26a1 1 0 0 0-1.41 1.41l5 5a1 1 0 0 0 1.41 0l11-11a1 1 0 1 0-1.41-1.41L8.99 16.55Z";

// Discord's own theme variables, so the dialog follows every theme and the
// light/dark switch; the fallbacks are the dark theme's values.
const CSS = `
#${BUTTON_ID}{color:var(--interactive-normal,#b5bac1);cursor:pointer}
#${BUTTON_ID}:hover{color:var(--interactive-hover,#dbdee1)}
#${BUTTON_ID} svg{display:block;width:20px;height:20px}
.sy-bulk-backdrop{position:fixed;inset:0;z-index:1002;display:grid;place-items:center;background:radial-gradient(circle at 50% 38%,rgba(88,101,242,.08),transparent 34%),rgba(0,0,0,.7);backdrop-filter:blur(7px) saturate(.9);animation:sy-bulk-fade .15s ease-out}
.sy-bulk{width:min(480px,calc(100vw - 32px));max-height:min(680px,calc(100vh - 64px));display:flex;flex-direction:column;overflow:hidden;border-radius:12px;
  background:var(--modal-background,var(--background-base-low,#313338));color:var(--text-default,var(--text-normal,#dbdee1));
  border:1px solid var(--border-subtle,rgba(255,255,255,.06));box-shadow:var(--shadow-high,0 8px 16px rgba(0,0,0,.24));
  font:400 14px/1.375 var(--font-primary,"gg sans","Noto Sans",sans-serif);animation:sy-bulk-pop .2s cubic-bezier(.3,1.3,.5,1)}
@keyframes sy-bulk-fade{from{opacity:0}}
@keyframes sy-bulk-pop{from{opacity:0;transform:scale(.94)}}
@media (prefers-reduced-motion:reduce){.sy-bulk,.sy-bulk-backdrop{animation:none}}
.sy-bulk svg{display:block;flex:none}
.sy-bulk-head{position:relative;padding:24px 56px 16px 24px}
.sy-bulk-head h2{margin:0;font-size:20px;line-height:24px;font-weight:600;color:var(--header-primary,var(--text-strong,#f2f3f5))}
.sy-bulk-x{position:absolute;top:16px;right:16px;display:grid;place-items:center;width:32px;height:32px;padding:0;border:0;border-radius:8px;background:none;cursor:pointer;color:var(--interactive-normal,#b5bac1)}
.sy-bulk-x svg{width:24px;height:24px}
.sy-bulk-x:hover{color:var(--interactive-hover,#dbdee1);background:var(--background-modifier-hover,rgba(78,80,88,.3))}
.sy-bulk-body{display:flex;flex-direction:column;gap:12px;padding:0 24px;min-height:0;flex:1}
.sy-bulk-field{display:flex;align-items:center;gap:8px;border-radius:8px;background:var(--input-background,var(--background-base-lowest,#1e1f22));border:1px solid var(--input-border,transparent);transition:border-color .15s}
.sy-bulk-field:focus-within{border-color:var(--text-link,#00a8fc)}
.sy-bulk-field textarea,.sy-bulk-field input{flex:1;min-width:0;font:inherit;color:inherit;background:none;border:0;outline:0;padding:10px 12px}
.sy-bulk-field textarea{min-height:64px;max-height:180px;resize:vertical}
.sy-bulk-field input{padding-left:0}
.sy-bulk-field svg{width:16px;height:16px;margin-left:12px;color:var(--text-muted,#949ba4)}
.sy-bulk-field ::placeholder{color:var(--text-muted,#949ba4)}
.sy-bulk-list{flex:1;min-height:160px;overflow:auto;margin:0 -8px;padding:0 8px 8px;scrollbar-width:thin}
.sy-bulk-row{position:relative;display:flex;align-items:center;gap:12px;height:44px;padding:0 8px;border-radius:8px;cursor:pointer;user-select:none}
.sy-bulk-row:hover{background:var(--background-modifier-hover,rgba(78,80,88,.3))}
.sy-bulk-row input{position:absolute;opacity:0;pointer-events:none}
.sy-bulk-row:has(input:focus-visible){outline:2px solid var(--focus-primary,#00b0f4);outline-offset:-2px}
.sy-bulk-icon{display:grid;place-items:center;width:32px;height:32px;border-radius:50%;flex:none;overflow:hidden;background:var(--background-base-lowest,var(--background-tertiary,#1e1f22));color:var(--channel-icon,#80848e);font-size:18px;font-weight:600}
.sy-bulk-icon img{width:100%;height:100%;object-fit:cover}
.sy-bulk-name{flex:1;min-width:0;display:flex;flex-direction:column}
.sy-bulk-name b,.sy-bulk-name small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sy-bulk-name b{font-weight:500;color:var(--interactive-active,var(--text-strong,#f2f3f5))}
.sy-bulk-name small{font-size:12px;line-height:16px;color:var(--text-muted,#949ba4)}
.sy-bulk-box{display:grid;place-items:center;width:20px;height:20px;border-radius:6px;flex:none;border:1px solid var(--interactive-muted,#4e5058);color:#fff;transition:background .1s,border-color .1s}
.sy-bulk-box svg{width:14px;height:14px;opacity:0}
.sy-bulk-row input:checked~.sy-bulk-box{background:var(--brand-500,#5865f2);border-color:var(--brand-500,#5865f2)}
.sy-bulk-row input:checked~.sy-bulk-box svg{opacity:1}
.sy-bulk-row:has(input:disabled){cursor:default;opacity:.6}
.sy-bulk-empty{padding:32px 16px;text-align:center;color:var(--text-muted,#949ba4)}
.sy-bulk-foot{display:flex;align-items:center;gap:8px;padding:16px 24px;background:var(--modal-footer-background,var(--background-base-lower,#2b2d31));border-top:1px solid var(--border-subtle,rgba(255,255,255,.06))}
.sy-bulk-status{flex:1;font-size:12px;color:var(--text-muted,#949ba4)}
.sy-bulk-btn{min-width:96px;height:38px;padding:2px 16px;border:0;border-radius:8px;font:500 14px/16px inherit;font-family:inherit;cursor:pointer;transition:background .15s}
.sy-bulk-btn.secondary{background:var(--button-secondary-background,#4e5058);color:var(--white-500,#fff)}
.sy-bulk-btn.secondary:hover{background:var(--button-secondary-background-hover,#6d6f78)}
.sy-bulk-btn.primary{background:var(--button-filled-brand-background,var(--brand-500,#5865f2));color:var(--white-500,#fff)}
.sy-bulk-btn.primary:hover{background:var(--button-filled-brand-background-hover,var(--brand-560,#4752c4))}
.sy-bulk-btn:disabled{opacity:.5;cursor:not-allowed}
.sy-bulk-btn:focus-visible,.sy-bulk-x:focus-visible{outline:2px solid var(--focus-primary,#00b0f4);outline-offset:2px}
`;

const svgIcon = (d: string): SVGSVGElement => {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("fill", "currentColor");
  path.setAttribute("d", d);
  svg.append(path);
  return svg;
};

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
};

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
