import { definePlugin } from "../../api/plugin";
import { kit, openNativeMenu, scanKit, ensureReact, type MenuViewProps, type ReactNs } from "../../discordKit";
import { getLocale } from "../../i18n/core";
import { t } from "../../i18n";
import { BodyMutationObserver } from "../../ui/bodyObserver";
import { appendNativeMenuAction, watchNativeMenus } from "../../ui/nativeMenus";
import { showToast, ToastType } from "../../ui/toast";
import { getMessage } from "../multiChatCanvas/discord";
import { replaceLongDraft } from "../longMessages/draft";
import { BAR, placeButton, readChrome } from "../scheduledMessages/composer";
import type { TranslatorStatus } from "../../../shared/translator";
import { createEngine } from "./engine";
import { isM2mLanguage, languageName, localeToM2m } from "./languages";
import { cfg, TRANSLATOR_ID } from "./settings";

const MENU_ID = "Syncord-translate-message";
const TOOL_ID = "Syncord-translate-tool";
const COMPOSER_ID = "Syncord-translate-composer";
const PROGRESS_ID = "Syncord-translator-progress";
/** Offered in the language menus; the current choice is moved to the top. */
const LANGUAGES = ["en", "tr", "de", "fr", "es", "pt", "it", "ru", "uk", "pl", "nl", "ar", "fa", "ja", "ko", "zh", "hi", "id", "vi"];
// Material "translate", 24-unit grid like Discord's own icons.
const ICON = "M12.87 15.07l-2.54-2.51.03-.03A17.52 17.52 0 0 0 14.07 6H17V4h-7V2H8v2H1v1.99h11.17C11.5 7.92 10.44 9.75 9 11.35 8.07 10.32 7.3 9.19 6.69 8h-2c.73 1.63 1.73 3.17 2.98 4.56l-5.09 5.02L4 19l5-5 3.11 3.11.76-2.04zM18.5 10h-2L12 22h2l1.12-3h4.75L21 22h2l-4.5-12zm-2.62 7l1.62-4.33L19.12 17h-3.24z";

const CSS = `
#${COMPOSER_ID}{color:var(--interactive-normal,#b5bac1);cursor:pointer}
#${COMPOSER_ID}:hover{color:var(--interactive-hover,#dbdee1)}
#${COMPOSER_ID}[aria-busy="true"]{opacity:.5;pointer-events:none}
#${COMPOSER_ID} svg,#${TOOL_ID} svg{display:block;width:20px;height:20px}
.sy-tr{margin:4px 0 2px;padding:6px 10px;border-left:3px solid var(--brand-500,#5865f2);border-radius:0 6px 6px 0;background:var(--background-modifier-hover,rgba(78,80,88,.16));max-width:fit-content}
.sy-tr-head{display:flex;align-items:center;gap:6px;font-size:12px;line-height:16px;color:var(--text-muted,#949ba4)}
.sy-tr-head svg{width:14px;height:14px;flex:none}
.sy-tr-head button{font:inherit;color:var(--text-link,#00a8fc);background:none;border:0;padding:0;cursor:pointer}
.sy-tr-head button:hover{text-decoration:underline}
.sy-tr-text{margin-top:2px;white-space:pre-wrap;word-break:break-word;color:var(--text-default,var(--text-normal,#dbdee1));font-size:inherit}
.sy-tr[data-state="busy"] .sy-tr-text{color:var(--text-muted,#949ba4);font-style:italic}
#${PROGRESS_ID}{position:fixed;right:20px;bottom:20px;z-index:1003;width:300px;padding:14px 16px;border-radius:12px;background:var(--modal-background,var(--background-base-low,#313338));
  border:1px solid var(--border-subtle,rgba(255,255,255,.06));box-shadow:var(--shadow-high,0 8px 16px rgba(0,0,0,.24));color:var(--text-default,#dbdee1);font:400 14px/1.3 var(--font-primary,"gg sans",sans-serif)}
#${PROGRESS_ID} b{display:block;font-weight:600;color:var(--header-primary,#f2f3f5)}
#${PROGRESS_ID} small{display:block;margin-top:2px;color:var(--text-muted,#949ba4);font-size:12px}
#${PROGRESS_ID} [role="progressbar"]{margin-top:10px;height:6px;border-radius:3px;background:var(--background-base-lowest,#1e1f22);overflow:hidden}
#${PROGRESS_ID} [role="progressbar"] i{display:block;height:100%;width:0;border-radius:3px;background:var(--brand-500,#5865f2);transition:width .3s}
@media (prefers-reduced-motion:reduce){#${PROGRESS_ID} [role="progressbar"] i{transition:none}}
`;

const svg = (d: string): SVGSVGElement => {
  const node = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  node.setAttribute("viewBox", "0 0 24 24");
  node.setAttribute("aria-hidden", "true");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("fill", "currentColor");
  path.setAttribute("d", d);
  node.append(path);
  return node;
};

/** "chat-messages-<channel>-<message>" on the row Discord renders for every message. */
function messageIds(node: Element | null): { channelId: string; messageId: string } | undefined {
  const row = node?.closest('[id^="chat-messages-"]');
  const match = row?.id.match(/^chat-messages-(\d{17,20})-(\d{17,20})$/);
  return match?.[1] && match[2] ? { channelId: match[1], messageId: match[2] } : undefined;
}

const MB = (bytes: number): string => String(Math.round(bytes / 1048576));

export const MessageTranslatorPlugin = definePlugin({
  id: TRANSLATOR_ID,
  get name() { return t("translator.name"); },
  get description() { return t("translator.description"); },
  enabledByDefault: false,
  permissions: { media: true, userData: true, native: ["translator-model"], discordStores: ["MessageStore", "ChannelStore"], discordActions: [] },

  start(ctx) {
    ctx.css.inject(CSS);
    let progress: HTMLElement | undefined;
    let lastPhase: TranslatorStatus["phase"] | undefined;

    const showProgress = (status: TranslatorStatus): void => {
      if (status.phase === "downloading") {
        if (!progress?.isConnected) {
          progress = document.createElement("div");
          progress.id = PROGRESS_ID;
          progress.setAttribute("role", "status");
          const bar = document.createElement("div");
          bar.setAttribute("role", "progressbar");
          bar.setAttribute("aria-valuemin", "0");
          bar.setAttribute("aria-valuemax", "100");
          bar.append(document.createElement("i"));
          progress.append(document.createElement("b"), document.createElement("small"), bar);
          document.body.append(progress);
        }
        const percent = status.total ? Math.floor((status.received / status.total) * 100) : 0;
        progress.querySelector("b")!.textContent = t("translator.downloading");
        progress.querySelector("small")!.textContent = t("translator.progress", { done: MB(status.received), total: MB(status.total), percent });
        const bar = progress.querySelector<HTMLElement>('[role="progressbar"]')!;
        bar.setAttribute("aria-valuenow", String(percent));
        bar.querySelector("i")!.style.width = `${percent}%`;
      } else {
        progress?.remove();
        progress = undefined;
        if (lastPhase === "downloading" && status.phase === "ready") showToast(t("translator.ready"), { type: ToastType.SUCCESS });
        if (lastPhase !== "error" && status.phase === "error") showToast(t("translator.download_failed"), { type: ToastType.FAILURE, duration: 6000 });
      }
      lastPhase = status.phase;
    };

    const engine = createEngine(ctx.translator, showProgress);
    // The model is fetched as soon as the plugin is on, so the first translation does not wait for 650 MB.
    engine.prepare().catch((error: unknown) => ctx.log.warn("translator model download failed", error));

    const reader = (): string => (isM2mLanguage(cfg.store.incoming) ? cfg.store.incoming : localeToM2m(getLocale()));
    /** Languages the user writes or reads, for telling apart short messages. */
    const hints = (): string[] => [...new Set([...cfg.store.written.split(","), cfg.store.incoming, localeToM2m(getLocale())].filter(isM2mLanguage))];

    /** Native menu listing languages, the current one first. */
    const languageMenu = (first: string, pick: (code: string) => void) => ({ navId, label, onClose }: MenuViewProps): unknown => {
      const react = kit.react as ReactNs;
      const order = [first, ...LANGUAGES.filter((code) => code !== first)];
      return react.createElement(kit.menu, { navId, "aria-label": label, onClose },
        ...order.map((code) => react.createElement(kit.menuItem, {
          key: code,
          id: `Syncord-translate-to-${code}`,
          label: t("translator.into", { language: languageName(code, getLocale()) }),
          action: () => pick(code),
        })));
    };

    // ── Incoming: translation shown under the message ──────────────────────
    type Shown = { state: "busy" | "done"; text: string; from?: string; to?: string; channelId: string };
    const shown = new Map<string, Shown>();
    const drawn = new WeakMap<HTMLElement, Shown>();

    const render = (messageId: string): void => {
      const entry = shown.get(messageId);
      const content = document.getElementById(`message-content-${messageId}`);
      const existing = document.querySelector<HTMLElement>(`[data-sy-tr="${messageId}"]`);
      if (!entry || !content) return void existing?.remove();
      const box = existing ?? document.createElement("div");
      if (!existing) {
        box.className = "sy-tr";
        box.dataset.syTr = messageId;
        content.after(box);
      } else if (box.previousElementSibling !== content) content.after(box);
      // Rebuilding on every sweep swapped the buttons between mousedown and mouseup, so clicks never landed.
      if (drawn.get(box) === entry) return;
      drawn.set(box, entry);
      box.dataset.state = entry.state;
      const head = document.createElement("div");
      head.className = "sy-tr-head";
      const hide = document.createElement("button");
      hide.type = "button";
      hide.textContent = t("translator.hide");
      hide.addEventListener("click", () => { shown.delete(messageId); render(messageId); });
      const label = entry.from && entry.to ? t("translator.label", { from: languageName(entry.from, getLocale()), to: languageName(entry.to, getLocale()) }) : t("translator.title");
      head.append(svg(ICON), document.createTextNode(label));
      if (entry.state === "done") {
        const change = document.createElement("button");
        change.type = "button";
        change.textContent = t("translator.change_language");
        change.setAttribute("aria-haspopup", "menu");
        change.addEventListener("click", (event) => {
          event.preventDefault();
          event.stopPropagation();
          // The choice re-translates this message and becomes the default for the next ones.
          openNativeMenu(event, languageMenu(entry.to ?? reader(), (code) => { cfg.store.incoming = code; translateMessage(entry.channelId, messageId, true); }), "syncord-translate-incoming", t("translator.change_language"));
        });
        head.append(document.createTextNode("·"), change);
      }
      head.append(document.createTextNode("·"), hide);
      const body = document.createElement("div");
      body.className = "sy-tr-text";
      body.textContent = entry.text;
      box.replaceChildren(head, body);
    };

    const translateMessage = (channelId: string, messageId: string, again = false): void => {
      // Read the original from the store: the DOM text would include our own translation box.
      const text = getMessage(channelId, messageId)?.content?.trim() || (again ? "" : document.getElementById(`message-content-${messageId}`)?.textContent?.trim()) || "";
      if (!text) return void showToast(t("translator.nothing"), { type: ToastType.MESSAGE });
      if (shown.get(messageId)?.state === "busy") return;
      const to = reader();
      shown.set(messageId, { state: "busy", text: t("translator.translating"), channelId });
      render(messageId);
      engine.translate(text, to, hints()).then(
        (result) => { if (shown.has(messageId)) { shown.set(messageId, { state: "done", text: result.text || text, from: result.from, to, channelId }); render(messageId); } },
        (error: unknown) => {
          ctx.log.warn("translation failed", error);
          shown.delete(messageId);
          render(messageId);
          showToast(t("translator.failed"), { type: ToastType.FAILURE });
        },
      );
    };

    const unwatch = watchNativeMenus({
      log: ctx.log,
      reset: () => { for (const row of document.querySelectorAll(`[id="${MENU_ID}"]`)) row.remove(); },
      menu: (menu, target) => {
        const ids = messageIds(target);
        if (!ids || (menu.id && menu.id !== "message")) return;
        appendNativeMenuAction(menu, MENU_ID, t("translator.translate"), () => translateMessage(ids.channelId, ids.messageId));
      },
    });

    // ── Hover toolbar button, and re-attaching translations React removed ──
    const addTool = (toolbar: Element): void => {
      if (toolbar.querySelector(`#${TOOL_ID}`)) return;
      const ids = messageIds(toolbar);
      const sample = toolbar.querySelector<HTMLElement>('[role="button"]');
      if (!ids || !sample) return;
      const button = document.createElement("div");
      button.id = TOOL_ID;
      button.className = sample.className;
      button.tabIndex = 0;
      button.setAttribute("role", "button");
      button.setAttribute("aria-label", t("translator.translate"));
      button.title = t("translator.translate");
      button.append(svg(ICON));
      const run = (event: Event): void => { event.preventDefault(); event.stopPropagation(); translateMessage(ids.channelId, ids.messageId); };
      button.addEventListener("click", run);
      button.addEventListener("keydown", (event) => { if (event.key === "Enter" || event.key === " ") run(event); });
      toolbar.prepend(button);
    };

    // ── Outgoing: translate the draft in place, the user still presses Enter ──
    let composer: HTMLElement | undefined;
    const editorOf = (): unknown => {
      const editable = document.querySelector<HTMLElement>(`${BAR} [data-slate-editor="true"]`) ?? document.querySelector<HTMLElement>('[data-slate-editor="true"]');
      if (!editable) return undefined;
      const key = Object.keys(editable).find((name) => name.startsWith("__reactFiber$"));
      let fiber = key ? (editable as unknown as Record<string, { return?: unknown; memoizedProps?: { editor?: unknown } }>)[key] : undefined;
      for (let step = 0; fiber && step < 48; step += 1) {
        const editor = fiber.memoizedProps?.editor;
        if (editor && typeof editor === "object" && Array.isArray((editor as { children?: unknown }).children)) return editor;
        fiber = fiber.return as typeof fiber;
      }
      return undefined;
    };
    const plainText = (editor: unknown): string => {
      const walk = (node: unknown): string => {
        if (!node || typeof node !== "object") return "";
        const value = node as { text?: unknown; children?: unknown[] };
        if (typeof value.text === "string") return value.text;
        return Array.isArray(value.children) ? value.children.map(walk).join("") : "";
      };
      const blocks = (editor as { children?: unknown[] }).children ?? [];
      return blocks.map(walk).join("\n");
    };

    const translateDraft = async (to: string): Promise<void> => {
      const editor = editorOf();
      const text = editor ? plainText(editor).trim() : "";
      if (!editor || !text) return void showToast(t("translator.empty_draft"), { type: ToastType.MESSAGE });
      cfg.store.outgoing = to;
      composer?.setAttribute("aria-busy", "true");
      try {
        const result = await engine.translate(text, to, hints());
        // Remember what the user writes in; long drafts are detected reliably.
        if (result.sure && result.from !== to && text.length >= 12) cfg.store.written = [result.from, ...cfg.store.written.split(",").filter((code) => code && code !== result.from)].slice(0, 3).join(",");
        // The draft may have changed while the model was busy; never overwrite newer typing.
        if (editorOf() !== editor || plainText(editor).trim() !== text) return;
        if (!replaceLongDraft(editor, result.text)) showToast(t("translator.failed"), { type: ToastType.FAILURE });
      } catch (error) {
        ctx.log.warn("draft translation failed", error);
        showToast(t("translator.failed"), { type: ToastType.FAILURE });
      } finally {
        composer?.removeAttribute("aria-busy");
      }
    };

    const outgoingMenu = (): ReturnType<typeof languageMenu> => languageMenu(isM2mLanguage(cfg.store.outgoing) ? cfg.store.outgoing : "en", (code) => { void translateDraft(code); });

    const placeComposer = (): void => {
      const bar = document.querySelector(BAR);
      if (!bar || composer?.isConnected) return;
      const chrome = readChrome(bar);
      const holder = document.createElement("div");
      holder.className = chrome.iconClass;
      holder.style.cssText = "display:flex;align-items:center;justify-content:center;width:20px;height:20px";
      holder.append(svg(ICON));
      const wrapper = document.createElement("div");
      wrapper.className = chrome.wrapperClass;
      if (!chrome.wrapperClass) wrapper.style.display = "flex";
      wrapper.append(holder);
      composer = document.createElement("div");
      composer.id = COMPOSER_ID;
      composer.className = chrome.buttonClass;
      composer.tabIndex = 0;
      composer.setAttribute("role", "button");
      composer.setAttribute("aria-haspopup", "menu");
      composer.setAttribute("aria-label", t("translator.outgoing"));
      composer.title = t("translator.outgoing");
      composer.append(wrapper);
      const open = (event: Event): void => {
        event.preventDefault();
        event.stopPropagation();
        ensureReact();
        scanKit();
        if (!kit.menu || !kit.menuItem || !openNativeMenu(event, outgoingMenu(), "syncord-translate", t("translator.outgoing"))) {
          void translateDraft(isM2mLanguage(cfg.store.outgoing) ? cfg.store.outgoing : "en");
        }
      };
      composer.addEventListener("click", open);
      composer.addEventListener("keydown", (event) => { if (event.key === "Enter" || event.key === " ") open(event); });
      placeButton(composer, bar);
    };

    let frame = 0;
    const sweep = (): void => {
      frame = 0;
      placeComposer();
      for (const toolbar of document.querySelectorAll('[id^="chat-messages-"] [class*="buttonsInner"]')) addTool(toolbar);
      for (const id of shown.keys()) render(id);
    };
    const observer = new BodyMutationObserver(() => { if (!frame) frame = requestAnimationFrame(sweep); });
    observer.observe(document.body, { childList: true, subtree: true });
    sweep();

    ctx.disposable(() => {
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
      unwatch();
      engine.dispose();
      progress?.remove();
      composer?.remove();
      for (const node of document.querySelectorAll(`#${TOOL_ID}, [data-sy-tr]`)) node.remove();
      shown.clear();
    });
  },
});
