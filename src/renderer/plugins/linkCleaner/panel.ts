import { h, messageHtml as i18nHtml } from "../../i18n";
import { hideTooltip } from "../../ui/tooltip";
import { LINK_CLEANER_ID, linkCleanerSettings } from "./settings";

let expanded = false;
const cfg = linkCleanerSettings.bind(LINK_CLEANER_ID);
const esc = (value: string): string =>
  value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);

export const isLinkCleanerExpanded = (): boolean => expanded;

export function linkCleanerExpandHtml(): string {
  return `<button type="button" class="dion-icon-btn dion-expand" data-lc-expand aria-expanded="${expanded}" aria-label="${h("linkCleaner.options")}" data-si18n-aria-label="linkCleaner.options"><svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="m7.41 8.59 4.59 4.58 4.59-4.58L18 10l-6 6-6-6 1.41-1.41Z"/></svg></button>`;
}

export function linkCleanerSectionHtml(): string {
  return `<div class="dion-plugin-details dion-lc-options">
    <div class="dion-details-head"><div><span class="dion-eyebrow">${i18nHtml("linkCleaner.name")}</span><h4>${i18nHtml("linkCleaner.options")}</h4></div><span class="dion-details-note">${i18nHtml("ui.changes_are_saved_instantly")}</span></div>
    <div class="dion-settings-group">
      <label class="dion-setting-row">
        <span class="dion-setting-copy"><span class="dion-setting-title">${i18nHtml("linkCleaner.notify")}</span><span class="dion-setting-desc">${i18nHtml("linkCleaner.notify_desc")}</span></span>
        <span class="dion-switch"><input type="checkbox" role="switch" data-lc-notify aria-label="${h("linkCleaner.notify")}" ${cfg.store.notify ? "checked" : ""}><span class="dion-track" aria-hidden="true"></span></span>
      </label>
    </div>
    <div class="dion-settings-group dion-field-group">
      <label class="dion-field-row">
        <span class="dion-field-copy"><span class="dion-setting-title">${i18nHtml("linkCleaner.extra")}</span><span class="dion-setting-desc">${i18nHtml("linkCleaner.extra_desc")}</span></span>
        <input type="text" data-lc-extra value="${esc(cfg.store.extra)}" placeholder="ref, source, campaign" maxlength="1000" spellcheck="false" autocomplete="off">
      </label>
    </div>
  </div>`;
}

export function bindLinkCleanerPanel(root: HTMLElement): () => void {
  const click = (event: Event): void => {
    const expand = (event.target as Element | null)?.closest?.("[data-lc-expand]");
    if (!(expand instanceof HTMLButtonElement)) return;
    event.preventDefault();
    event.stopPropagation();
    hideTooltip();
    expanded = !expanded;
    expand.setAttribute("aria-expanded", String(expanded));
    expand.closest(".dion-plugin")?.classList.toggle("is-open", expanded);
  };
  const change = (event: Event): void => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    if (input.hasAttribute("data-lc-notify")) cfg.store.notify = input.checked;
    else if (input.hasAttribute("data-lc-extra")) cfg.store.extra = input.value.slice(0, 1000);
  };
  root.addEventListener("click", click);
  root.addEventListener("change", change);
  return () => {
    root.removeEventListener("click", click);
    root.removeEventListener("change", change);
  };
}
