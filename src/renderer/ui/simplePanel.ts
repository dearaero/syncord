import { h, messageHtml as i18nHtml } from "../i18n";
import { hideTooltip } from "./tooltip";

/** One row of a plugin's options; labels are i18n keys. */
export type PanelField = {
  key: string;
  kind: "switch" | "text" | "textarea" | "number";
  label: string;
  desc: string;
  min?: number;
  max?: number;
  maxLength?: number;
  placeholder?: string;
};

type Store = { get: (key: never) => unknown; set: (key: never, value: never) => void };

const esc = (value: string): string =>
  value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);

/**
 * The expandable options block for plugins whose settings are a few switches and
 * text fields. Rendered and bound the same way as the hand-written panels.
 */
export function simplePanel(pluginId: string, title: string, fields: PanelField[], store: Store) {
  let expanded = false;
  const get = (key: string): unknown => store.get(key as never);
  const set = (key: string, value: unknown): void => store.set(key as never, value as never);
  const attr = `data-sp-${pluginId}`;

  const control = (f: PanelField): string => {
    const value = get(f.key);
    const common = `${attr}="${f.key}" aria-label="${h(f.label)}"`;
    if (f.kind === "switch") return `<span class="dion-switch"><input type="checkbox" role="switch" ${common} ${value === true ? "checked" : ""}><span class="dion-track" aria-hidden="true"></span></span>`;
    const ph = f.placeholder ? ` placeholder="${esc(f.placeholder)}"` : "";
    if (f.kind === "textarea") return `<textarea class="dion-sp-area" rows="4" ${common} maxlength="${f.maxLength ?? 2000}" spellcheck="false"${ph}>${esc(String(value ?? ""))}</textarea>`;
    if (f.kind === "number") return `<input type="number" ${common} value="${Number(value)}" min="${f.min ?? 0}" max="${f.max ?? 999999}" step="1">`;
    return `<input type="text" ${common} value="${esc(String(value ?? ""))}" maxlength="${f.maxLength ?? 500}" spellcheck="false" autocomplete="off"${ph}>`;
  };

  const row = (f: PanelField): string => {
    const copy = `<span class="${f.kind === "switch" ? "dion-setting-copy" : "dion-field-copy"}"><span class="dion-setting-title">${i18nHtml(f.label)}</span><span class="dion-setting-desc">${i18nHtml(f.desc)}</span></span>`;
    if (f.kind === "switch") return `<label class="dion-setting-row">${copy}${control(f)}</label>`;
    return `<label class="dion-field-row${f.kind === "textarea" ? " dion-sp-stack" : ""}">${copy}${control(f)}</label>`;
  };

  return {
    isExpanded: (): boolean => expanded,
    expandHtml: (): string =>
      `<button type="button" class="dion-icon-btn dion-expand" ${attr}-expand aria-expanded="${expanded}" aria-label="${h(title)}"><svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="m7.41 8.59 4.59 4.58 4.59-4.58L18 10l-6 6-6-6 1.41-1.41Z"/></svg></button>`,
    sectionHtml: (): string => `<div class="dion-plugin-details">
    <div class="dion-details-head"><div><h4>${i18nHtml(title)}</h4></div><span class="dion-details-note">${i18nHtml("ui.changes_are_saved_instantly")}</span></div>
    <div class="dion-settings-group dion-field-group">${fields.map(row).join("")}</div>
  </div>`,
    bind(root: HTMLElement): () => void {
      const click = (event: Event): void => {
        const button = (event.target as Element | null)?.closest?.(`[${attr}-expand]`);
        if (!(button instanceof HTMLButtonElement)) return;
        event.preventDefault();
        event.stopPropagation();
        hideTooltip();
        expanded = !expanded;
        button.setAttribute("aria-expanded", String(expanded));
        button.closest(".dion-plugin")?.classList.toggle("is-open", expanded);
      };
      const change = (event: Event): void => {
        const input = event.target;
        if (!(input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement)) return;
        const field = fields.find((f) => f.key === input.getAttribute(attr));
        if (!field) return;
        if (field.kind === "switch") return set(field.key, (input as HTMLInputElement).checked);
        if (field.kind === "number") {
          const n = Math.round(Number(input.value));
          const clamped = Math.min(field.max ?? 999999, Math.max(field.min ?? 0, Number.isFinite(n) ? n : field.min ?? 0));
          input.value = String(clamped);
          return set(field.key, clamped);
        }
        set(field.key, input.value.slice(0, field.maxLength ?? 2000));
      };
      root.addEventListener("click", click);
      root.addEventListener("change", change);
      return () => {
        root.removeEventListener("click", click);
        root.removeEventListener("change", change);
      };
    },
  };
}

export type SimplePanel = ReturnType<typeof simplePanel>;
