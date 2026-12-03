import { h, messageHtml as i18nHtml } from "../i18n";
import { hideTooltip } from "./tooltip";

/** One row of a plugin's options; labels are i18n keys. */
export type PanelField = {
  key: string;
  kind: "switch" | "text" | "textarea" | "number" | "select" | "order";
  label: string;
  desc: string;
  min?: number;
  max?: number;
  maxLength?: number;
  placeholder?: string;
  /** select: the choices, labels are i18n keys. */
  options?: { value: string; label: string }[];
  /** order: an id list reordered with up/down buttons; `empty` is an i18n key. */
  itemLabel?: (id: string) => string;
  move?: (list: readonly string[], id: string, step: -1 | 1) => string[];
  empty?: string;
  /** order: i18n keys for the up and down buttons. */
  moveLabels?: [string, string];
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

  const ids = (f: PanelField): string[] => { const v = get(f.key); return Array.isArray(v) ? v.filter((id): id is string => typeof id === "string") : []; };
  const orderItems = (f: PanelField): string => {
    const list = ids(f);
    if (!list.length) return `<li class="dion-sp-order-empty">${i18nHtml(f.empty ?? "")}</li>`;
    const button = (id: string, step: -1 | 1, off: boolean, label: string, d: string): string =>
      `<button type="button" class="dion-icon-btn" ${attr}-move="${step}" data-id="${esc(id)}" aria-label="${h(label)}"${off ? " disabled" : ""}><svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${d}"/></svg></button>`;
    return list.map((id, i) => `<li><span class="dion-sp-order-rank">${i + 1}</span><span class="dion-sp-order-name">${esc(f.itemLabel?.(id) ?? id)}</span>${button(id, -1, i === 0, f.moveLabels?.[0] ?? "", "M7.41 15.41 12 10.83l4.59 4.58L18 14l-6-6-6 6z")}${button(id, 1, i === list.length - 1, f.moveLabels?.[1] ?? "", "M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6z")}</li>`).join("");
  };

  const control = (f: PanelField): string => {
    const value = get(f.key);
    const common = `${attr}="${f.key}" aria-label="${h(f.label)}"`;
    if (f.kind === "switch") return `<span class="dion-switch"><input type="checkbox" role="switch" ${common} ${value === true ? "checked" : ""}><span class="dion-track" aria-hidden="true"></span></span>`;
    const ph = f.placeholder ? ` placeholder="${esc(f.placeholder)}"` : "";
    if (f.kind === "textarea") return `<textarea class="dion-sp-area" rows="4" ${common} maxlength="${f.maxLength ?? 2000}" spellcheck="false"${ph}>${esc(String(value ?? ""))}</textarea>`;
    if (f.kind === "select") return `<span class="dion-select-wrap"><select class="dion-select" ${common}>${(f.options ?? []).map((o) => `<option value="${esc(o.value)}"${o.value === value ? " selected" : ""}>${i18nHtml(o.label)}</option>`).join("")}</select></span>`;
    if (f.kind === "order") return `<ol class="dion-sp-order" ${common}>${orderItems(f)}</ol>`;
    if (f.kind === "number") return `<input type="number" ${common} value="${Number(value)}" min="${f.min ?? 0}" max="${f.max ?? 999999}" step="1">`;
    return `<input type="text" ${common} value="${esc(String(value ?? ""))}" maxlength="${f.maxLength ?? 500}" spellcheck="false" autocomplete="off"${ph}>`;
  };

  const row = (f: PanelField): string => {
    const copy = `<span class="${f.kind === "switch" ? "dion-setting-copy" : "dion-field-copy"}"><span class="dion-setting-title">${i18nHtml(f.label)}</span><span class="dion-setting-desc">${i18nHtml(f.desc)}</span></span>`;
    if (f.kind === "switch") return `<label class="dion-setting-row">${copy}${control(f)}</label>`;
    if (f.kind === "order") return `<div class="dion-field-row dion-sp-stack">${copy}${control(f)}</div>`;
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
        const mover = (event.target as Element | null)?.closest?.(`[${attr}-move]`);
        if (mover instanceof HTMLButtonElement) {
          const list = mover.closest(`[${attr}]`);
          const field = fields.find((f) => f.kind === "order" && f.key === list?.getAttribute(attr));
          const id = mover.dataset.id;
          if (!field?.move || !list || !id) return;
          event.preventDefault();
          set(field.key, field.move(ids(field), id, mover.getAttribute(`${attr}-move`) === "-1" ? -1 : 1));
          list.innerHTML = orderItems(field);
          list.querySelector<HTMLButtonElement>(`[data-id="${CSS.escape(id)}"]:not([disabled])`)?.focus();
          return;
        }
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
        if (input instanceof HTMLSelectElement) {
          const field = fields.find((f) => f.kind === "select" && f.key === input.getAttribute(attr));
          if (field?.options?.some((o) => o.value === input.value)) set(field.key, input.value);
          return;
        }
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
