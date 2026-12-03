import { definePlugin } from "../../api/plugin";
import { t } from "../../i18n";
import { BodyMutationObserver } from "../../ui/bodyObserver";
import { showToast, ToastType } from "../../ui/toast";
import { CHECK, CLOSE, el, MODAL_CSS, SEARCH, svgIcon } from "../bulkSend/modal";
import { mountCanvasDialog } from "../multiChatCanvas/dialog";
import { avatarUrl, getUser } from "../multiChatCanvas/discord";
import { findActions, relationshipType, store } from "../relationshipNotifier/discord";
import { REMOVE_GAP_MS, toRemove, visible, type Friend } from "./plan";

const BUTTON_ID = "Syncord-friend-cleaner-button";
const SHOWN = 100;
/** Discord's relationship type for an accepted friend. */
const FRIEND = 1;
const REMOVE_TIMEOUT_MS = 15_000;
// A person with a minus sign, on the 24-unit grid the client's own icons use.
const ICON = "M14 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM2 19a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-1ZM16 10a1 1 0 0 1 1-1h5a1 1 0 1 1 0 2h-5a1 1 0 0 1-1-1Z";

const CSS = `
#${BUTTON_ID}{display:grid;place-items:center;width:24px;height:24px;margin:0 8px;padding:0;border:0;background:none;cursor:pointer;color:var(--interactive-normal,#b5bac1);flex:none}
#${BUTTON_ID}:hover{color:var(--interactive-hover,#dbdee1)}
#${BUTTON_ID}:focus-visible{outline:2px solid var(--focus-primary,#00b0f4);outline-offset:2px;border-radius:4px}
#${BUTTON_ID} svg{display:block;width:24px;height:24px}
.sy-fc-intro{margin:0;color:var(--text-muted,#949ba4)}
.sy-fc-warn{margin:0;padding:12px;border-radius:8px;background:color-mix(in srgb,var(--status-danger,#f23f43) 12%,transparent);border:1px solid color-mix(in srgb,var(--status-danger,#f23f43) 40%,transparent)}
.sy-bulk-btn.danger{background:var(--button-danger-background,var(--status-danger,#da373c));color:var(--white-500,#fff)}
.sy-bulk-btn.danger:hover{background:var(--button-danger-background-hover,#a12829)}
${MODAL_CSS}`;

type Relationships = { getFriendIDs?: () => unknown };

function friends(): Friend[] {
  let ids: unknown;
  try { ids = store<Relationships>("RelationshipStore")?.getFriendIDs?.(); } catch { ids = undefined; }
  if (!Array.isArray(ids)) return [];
  return ids.filter((id): id is string => typeof id === "string" && /^\d{17,20}$/.test(id)).map((id) => {
    const user = getUser(id) as { username?: string; globalName?: string | null } | undefined;
    const username = user?.username ?? id;
    return { id, name: user?.globalName || username, username };
  });
}

/**
 * Discord's own unfriend action. Its promise is the HTTP request; the store
 * catches up from the gateway, so the store is the final word on success.
 */
async function removeFriend(id: string): Promise<void> {
  const module = findActions("removeRelationship", "addRelationship");
  const remove = module?.removeRelationship;
  if (typeof remove !== "function") throw new Error("Discord's remove friend action is not ready");
  let timer = 0;
  try {
    await Promise.race([
      Promise.resolve(remove.call(module, id, { location: "Friends" })),
      new Promise((_, reject) => { timer = window.setTimeout(() => reject(new Error("Discord did not answer in time")), REMOVE_TIMEOUT_MS); }),
    ]);
  } finally { window.clearTimeout(timer); }
  for (let i = 0; i < 10 && relationshipType(id) === FRIEND; i++) await new Promise((r) => setTimeout(r, 300));
  if (relationshipType(id) === FRIEND) throw new Error("still a friend");
}

/** The tab bar of the Friends page (Online, All, Pending…), only on the home route. */
function friendsTabBar(): HTMLElement | undefined {
  if (!/^\/channels\/@me\/?$/.test(location.pathname)) return undefined;
  for (const bar of document.querySelectorAll<HTMLElement>('[role="tablist"]')) {
    if (bar.closest("nav, [class*='sidebar'], [role='dialog']")) continue;
    if (bar.querySelectorAll('[role="tab"]').length >= 2) return bar;
  }
  return undefined;
}

export const FriendCleanerPlugin = definePlugin({
  id: "friend-cleaner",
  get name() { return t("friendCleaner.name"); },
  get description() { return t("friendCleaner.description"); },
  enabledByDefault: false,
  permissions: { media: true, discordStores: ["RelationshipStore", "UserStore"], discordActions: ["friend-remove"] },

  start(ctx) {
    ctx.css.inject(CSS);
    let closeDialog: (() => void) | undefined;
    let stopped = false;

    const openDialog = (): void => {
      if (closeDialog) return;
      const all = friends();
      const keep = new Set<string>();
      let busy = false;
      let cancelled = false;

      const title = el("h2", { id: "sy-fc-title", textContent: t("friendCleaner.title") });
      const search = el("input", { type: "text", placeholder: t("friendCleaner.search") });
      search.setAttribute("aria-label", t("friendCleaner.search"));
      const list = el("div", { className: "sy-bulk-list" });
      const body = el("div", { className: "sy-bulk-body" });
      const status = el("span", { className: "sy-bulk-status" });
      status.setAttribute("aria-live", "polite");
      const back = el("button", { type: "button", className: "sy-bulk-btn secondary" });
      const next = el("button", { type: "button", className: "sy-bulk-btn primary" });
      const close = el("button", { type: "button", className: "sy-bulk-x" }, svgIcon(CLOSE));
      close.setAttribute("aria-label", t("ui.close"));
      const dialog = el("div", { className: "sy-bulk" },
        el("header", { className: "sy-bulk-head" }, title, close),
        body,
        el("footer", { className: "sy-bulk-foot" }, status, back, next));
      dialog.setAttribute("role", "dialog");
      dialog.setAttribute("aria-modal", "true");
      dialog.setAttribute("aria-labelledby", "sy-fc-title");
      const backdrop = el("div", { className: "sy-bulk-backdrop" }, dialog);
      let onBack = (): void => closeDialog?.();
      let onNext = (): void => {};

      const counts = (): { kept: number; remove: number } => ({ kept: keep.size, remove: all.length - keep.size });

      const renderList = (): void => {
        const rows = visible(all, keep, search.value, SHOWN);
        list.replaceChildren(...(rows.length ? rows.map((f) => {
          const box = el("input", { type: "checkbox", checked: keep.has(f.id) });
          box.addEventListener("change", () => {
            if (box.checked) keep.add(f.id); else keep.delete(f.id);
            syncPick();
          });
          const icon = el("span", { className: "sy-bulk-icon" });
          const url = avatarUrl(getUser(f.id));
          if (url) icon.append(el("img", { src: url, alt: "", loading: "lazy" }));
          else icon.textContent = (f.name.trim()[0] ?? "?").toUpperCase();
          return el("label", { className: "sy-bulk-row" }, icon,
            el("span", { className: "sy-bulk-name" }, el("b", { textContent: f.name }), el("small", { textContent: f.username })),
            box, el("span", { className: "sy-bulk-box" }, svgIcon(CHECK)));
        }) : [el("div", { className: "sy-bulk-empty", textContent: t(all.length ? "friendCleaner.no_match" : "friendCleaner.empty") })]));
      };
      const syncPick = (): void => {
        const { kept, remove } = counts();
        status.textContent = t("friendCleaner.counts", { kept, remove });
        next.disabled = remove === 0;
      };

      // Step 1: tick who stays. Nothing ticked is fine: everyone is removed.
      const pick = (): void => {
        title.textContent = t("friendCleaner.title");
        body.replaceChildren(
          el("p", { className: "sy-fc-intro", textContent: t("friendCleaner.intro") }),
          el("div", { className: "sy-bulk-field" }, svgIcon(SEARCH), search),
          list);
        back.textContent = t("ui.cancel");
        next.className = "sy-bulk-btn primary";
        next.textContent = t("friendCleaner.continue");
        onBack = () => closeDialog?.();
        onNext = confirm;
        renderList();
        syncPick();
        search.focus();
      };

      // Step 2: say plainly what happens; removal cannot be undone.
      const confirm = (): void => {
        const { remove } = counts();
        title.textContent = t("friendCleaner.confirm_title");
        body.replaceChildren(el("p", { className: "sy-fc-warn", textContent: t("friendCleaner.confirm_text", { count: remove }) }));
        status.textContent = "";
        back.textContent = t("friendCleaner.back");
        next.className = "sy-bulk-btn danger";
        next.textContent = t("friendCleaner.remove", { count: remove });
        next.disabled = false;
        onBack = pick;
        onNext = () => { void run(); };
        next.focus();
      };

      // Step 3: one at a time, with a stop button.
      const run = async (): Promise<void> => {
        const ids = toRemove(all, keep);
        busy = true;
        back.textContent = t("friendCleaner.stop");
        next.disabled = true;
        close.disabled = true;
        onBack = () => { cancelled = true; back.disabled = true; };
        let ok = 0;
        const failed: string[] = [];
        for (const [i, id] of ids.entries()) {
          if (stopped || cancelled) break;
          status.textContent = t("friendCleaner.removing", { done: i + 1, total: ids.length });
          try { await removeFriend(id); ok++; } catch (err) { failed.push(id); ctx.log.warn(`removing friend ${id} failed`, err); }
          if (i < ids.length - 1 && !cancelled) await new Promise((r) => setTimeout(r, REMOVE_GAP_MS));
        }
        if (stopped) return;
        busy = false;
        if (cancelled) showToast(t("friendCleaner.stopped", { count: ok }), { type: ToastType.MESSAGE });
        else if (failed.length) showToast(t("friendCleaner.partial", { ok, failed: failed.length }), { type: ToastType.FAILURE });
        else showToast(t("friendCleaner.done", { count: ok }), { type: ToastType.SUCCESS });
        closeDialog?.();
      };

      const finish = mountCanvasDialog(document.body, backdrop, () => closeDialog?.());
      // Closing (Escape, or another Syncord dialog taking over) also stops a run after the current removal.
      closeDialog = () => { cancelled = true; finish(); closeDialog = undefined; };
      backdrop.addEventListener("mousedown", (e) => { if (e.target === backdrop && !busy) closeDialog?.(); });
      close.addEventListener("click", () => { if (!busy) closeDialog?.(); });
      back.addEventListener("click", () => onBack());
      next.addEventListener("click", () => { if (!next.disabled) onNext(); });
      search.addEventListener("input", renderList);
      pick();
    };

    let button: HTMLButtonElement | undefined;
    let frame = 0;
    const place = (): void => {
      const bar = friendsTabBar();
      if (!bar) return void button?.remove();
      if (button?.isConnected && button.previousElementSibling === bar) return;
      if (!button) {
        button = el("button", { type: "button", id: BUTTON_ID, title: t("friendCleaner.button") }, svgIcon(ICON));
        button.setAttribute("aria-label", t("friendCleaner.button"));
        button.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); openDialog(); });
      }
      bar.after(button);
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
