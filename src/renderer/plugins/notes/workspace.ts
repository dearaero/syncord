import { getDirection, getLocale, localizeError, messageKeyForLabel, onLocaleChange, setLocalizedAttribute, setLocalizedText, t as i18nText } from "../../i18n";
import type { PluginContext } from "../../api/plugin";
import { createNote, LIMITS, NotesStore, summarize, validateNote, type Note, type NoteSummary } from "./store";
import { EditHistory, formatSelection, type Edit } from "./editor";
import { renderMarkdown } from "./markdown";
import { kit, openNativeMenu, scanKit, type MenuViewProps, type ReactNs } from "../../discordKit";
function noteTemplate(kind: string): string {
  if(kind==='meeting')return '# '+i18nText('notes.meeting_title')+'\n\n## '+i18nText('notes.agenda')+'\n- \n\n## '+i18nText('ui.notes')+'\n\n## '+i18nText('notes.decisions')+'\n\n## '+i18nText('notes.action_items')+'\n- [ ] \n';
  if(kind==='tasks')return '# '+i18nText('ui.to_do_list')+'\n\n## '+i18nText('notes.today')+'\n- [ ] \n\n## '+i18nText('ui.later')+'\n- [ ] \n\n## '+i18nText('ui.completed')+'\n- [x] \n';
  return '';
}
function welcomeNote(): string {
  return '# '+i18nText('notes.welcome_title')+'\n\n'+i18nText('notes.welcome_intro')+'\n\n## '+i18nText('ui.getting_started')+'\n'+['notes.welcome_create','notes.welcome_autosave','notes.welcome_views','notes.welcome_shortcuts'].map(key=>'- '+i18nText(key)).join('\n')+'\n\n## '+i18nText('ui.checklist')+'\n'+['notes.welcome_first_note','notes.welcome_export','notes.welcome_backup'].map(key=>'- [ ] '+i18nText(key)).join('\n')+'\n\n## '+i18nText('ui.table')+'\n| '+i18nText('notes.feature')+' | '+i18nText('ui.status')+' |\n| --- | --- |\n| '+i18nText('notes.local_storage')+' | '+i18nText('ui.ready')+' |\n| Markdown | '+i18nText('ui.ready')+' |\n\n> '+i18nText('notes.welcome_no_cloud')+'\n\n```js\nconst idea = \'Build something new\';\n```\n';
}
function element<K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = ""): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag); el.className = cls; el.textContent = text; return el;
}
function localizedElement<K extends keyof HTMLElementTagNameMap>(tag:K,cls:string,key:string):HTMLElementTagNameMap[K] {const el=element(tag,cls);setLocalizedText(el,key);return el;}
function button(label: string, action: () => void, cls = ""): HTMLButtonElement {
  const el = element("button", cls, label); const key = messageKeyForLabel(label); if(key) setLocalizedText(el,key); el.type = "button"; el.addEventListener("click", action); return el;
}
/** 24px outline icons in the client's stroke style. */
const ICONS: Record<string, string> = {
  note: "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4",
  plus: "M12 5v14M5 12h14", pin: "M12 16v5M9 3h6l-1 6 3 3v2H7v-2l3-3z", eye: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  more: "M5 12h.01M12 12h.01M19 12h.01", close: "M6 6l12 12M18 6 6 18", list: "M4 6h16M4 12h16M4 18h16",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13", back: "M15 18l-6-6 6-6", undo: "M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3", redo: "M15 14l5-5-5-5M20 9H9a5 5 0 0 0 0 10h3",
};
function icon(name: string): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path"); path.setAttribute("d", ICONS[name] ?? "");
  path.setAttribute("fill", "none"); path.setAttribute("stroke", "currentColor"); path.setAttribute("stroke-width", name === "more" ? "3.2" : "2"); path.setAttribute("stroke-linecap", "round"); path.setAttribute("stroke-linejoin", "round");
  svg.appendChild(path); return svg;
}
/** Icon-only control; the label lives in aria-label/title so it is still announced and hoverable. */
function iconButton(name: string, key: string, action: (event: MouseEvent) => void, cls = "sn-icon"): HTMLButtonElement {
  const el = element("button", cls); el.type = "button"; el.appendChild(icon(name));
  setLocalizedAttribute(el, "aria-label", key); setLocalizedAttribute(el, "title", key); el.addEventListener("click", action); return el;
}
function select(values: [string, string][], label: string): HTMLSelectElement {
  const el = element("select"); el.setAttribute("aria-label", label); const labelKey=messageKeyForLabel(label); if(labelKey)setLocalizedAttribute(el,"aria-label",labelKey);
  values.forEach(([value, text]) => { const option = element("option", "", text); const key=messageKeyForLabel(text); if(key)setLocalizedText(option,key); option.value = value; el.appendChild(option); }); return el;
}
function errorMessage(error: unknown): string { return error instanceof Error ? localizeError(error) : i18nText("notes.save_failed"); }
type MenuEntry = { id: string; label: string; action: () => void; group?: string; checked?: boolean; danger?: boolean };
type MenuGroups = MenuEntry[][];
export class NotesWorkspace {
  readonly root = element("section", "sn-workspace");
  private notes: NoteSummary[] = [];
  private current?: Note;
  private revision = 0;
  private savedRevision = 0;
  private saving?: Promise<boolean>;
  private saveTimer?: ReturnType<typeof setTimeout>;
  private previewTimer?: ReturnType<typeof setTimeout>;
  private searchTimer?: ReturnType<typeof setTimeout>;
  private countTimer?: ReturnType<typeof setTimeout>;
  private disposed = false;
  private busy = false;
  private trashView = false;
  private sortBy: "updated" | "title";
  private history = new EditHistory();
  private readonly list = element("div", "sn-list");
  private readonly sectionTitle = localizedElement("h2", "sn-section-title", "ui.notes");
  private readonly trashToggle = element("button", "sn-trash-toggle");
  private readonly document = element("div", "sn-document");
  private readonly content = element("div", "sn-document-content");
  private readonly empty = element("div", "sn-empty");
  private readonly heading = localizedElement("strong", "sn-heading", "ui.notes");
  private readonly source = element("textarea", "sn-source");
  private readonly preview = element("article", "sn-preview");
  private readonly title = element("input", "sn-title");
  private readonly status = localizedElement("span", "sn-save-status", "ui.saved_local");
  private readonly saveButton: HTMLButtonElement;
  private readonly banner = element("p", "sn-banner");
  private readonly trashBar = element("div", "sn-trash-bar");
  private readonly toolbar = element("div", "sn-toolbar");
  private readonly count = element("span");
  private readonly search = element("input", "sn-search");
  private readonly outline = select([["", i18nText("ui.jump_to_heading")]], i18nText("ui.document_headings"));
  private readonly pin: HTMLButtonElement;
  private readonly eye: HTMLButtonElement;
  private dialogs = new Set<HTMLDialogElement>();
  private downloads = new Map<string, ReturnType<typeof setTimeout>>();
  private fileInput = element("input");
  private closeMenu?: () => void;
  private stopLocale: (()=>void) | undefined;
  private readonly beforeUnload = (): void => { void this.flush(); };
  constructor(private readonly ctx: PluginContext, private readonly store: NotesStore, private readonly onClose: () => void) {
    setLocalizedAttribute(this.root, "aria-label", "ui.local_markdown_notes");
    this.root.dataset.mode = "edit"; this.root.dataset.list = "closed";
    this.sortBy = ctx.settings.get<string>("sort", "updated") === "title" ? "title" : "updated";
    // ── Left: the note list, laid out like Discord's DM list ──
    const sidebar = element("nav", "sn-sidebar"); setLocalizedAttribute(sidebar, "aria-label", "ui.notes");
    this.search.type = "search"; setLocalizedAttribute(this.search, "placeholder", "ui.search_notes"); setLocalizedAttribute(this.search, "aria-label", "ui.search_notes");
    this.search.addEventListener("input", () => { clearTimeout(this.searchTimer); this.searchTimer = setTimeout(() => this.renderList(), 100); });
    const searchBar = element("div", "sn-search-bar"); searchBar.appendChild(this.search);
    const section = element("div", "sn-section");
    section.append(this.sectionTitle, iconButton("plus", "ui.create_a_note", () => { void this.run(() => this.create("blank")); }, "sn-icon sn-new"));
    this.list.setAttribute("role", "tablist"); this.list.setAttribute("aria-orientation", "vertical"); setLocalizedAttribute(this.list, "aria-label", "ui.notes");
    this.list.addEventListener("keydown", event => {
      if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      const rows = [...this.list.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
      const index = rows.findIndex(row => row === event.target); if (index < 0) return;
      event.preventDefault();
      const forward = event.key === "ArrowDown" || event.key === "ArrowRight";
      const next = event.key === "Home" ? 0 : event.key === "End" ? rows.length - 1 : (index + (forward ? 1 : -1) + rows.length) % rows.length;
      rows[next]?.focus(); rows[next]?.click();
    });
    this.trashToggle.type = "button"; this.trashToggle.addEventListener("click", () => { this.trashView = !this.trashView; this.search.value = ""; this.renderList(); });
    sidebar.append(searchBar, section, this.list, this.trashToggle);
    // ── Right: header bar like a channel header, then the editor ──
    const header = element("header", "sn-header");
    const listToggle = iconButton("list", "notes.show_list", () => { this.root.dataset.list = this.root.dataset.list === "open" ? "closed" : "open"; }, "sn-icon sn-list-toggle");
    const glyph = icon("note"); glyph.classList.add("sn-header-glyph");
    this.title.maxLength = 200; setLocalizedAttribute(this.title, "aria-label", "ui.note_title"); setLocalizedAttribute(this.title, "placeholder", "ui.untitled_note");
    this.title.addEventListener("input", () => { if (!this.current || this.busy) return; this.current.title = this.title.value; this.changed(false); this.updateTabTitle(); });
    this.pin = iconButton("pin", "ui.pin", () => { if (this.current && !this.busy && !this.current.deletedAt) { this.current.pinned = !this.current.pinned; this.changed(false); this.updateActions(); this.renderList(); } });
    this.eye = iconButton("eye", "ui.preview", () => this.setMode(this.root.dataset.mode === "preview" ? "edit" : "preview"));
    const more = iconButton("more", "notes.more", event => this.openMenu(event, more, () => this.moreMenu(), "syncord-notes-more", "notes.more"));
    const close = iconButton("close", "ui.close", () => onClose(), "sn-icon sn-close");
    const tools = element("div", "sn-header-tools"); tools.append(this.pin, this.eye, more, element("span", "sn-divider"), close);
    header.append(listToggle, glyph, this.heading, this.title, tools);
    // Trashed notes are read-only; their two actions sit in a notice bar instead of a menu.
    this.trashBar.setAttribute("role", "status");
    this.trashBar.append(localizedElement("span", "", "notes.in_trash"), button(i18nText("ui.restore"), () => { void this.run(() => this.restoreNote()); }, "sn-button"), button(i18nText("ui.delete_permanently"), () => { void this.run(() => this.deletePermanently()); }, "sn-button sn-danger"));
    this.toolbar.setAttribute("role", "toolbar"); setLocalizedAttribute(this.toolbar, "aria-label", "ui.markdown_formatting");
    const formats: [string, string, string][] = [["B", "bold", i18nText("ui.bold_ctrl_cmd_b")], ["I", "italic", i18nText("ui.italic_ctrl_cmd_i")], ["S", "strike", i18nText("ui.strikethrough")], ["H", "heading", i18nText("ui.heading")], ["•", "bullet", i18nText("ui.bullet_list")], ["☑", "task", i18nText("ui.checklist")], ["❝", "quote", i18nText("ui.quote")], ["</>", "code", i18nText("ui.inline_code")], ["🔗", "link", i18nText("ui.link_ctrl_cmd_k")]];
    for (const [label, action, tooltip] of formats) this.toolbar.appendChild(this.formatButton(label, tooltip, () => this.apply(action), `sn-format sn-format-${action}`));
    const insert = this.formatButton("", i18nText("notes.insert"), event => this.openMenu(event, insert, () => [[
      { id: "fence", label: i18nText("ui.code_block"), action: () => this.apply("fence") }, { id: "table", label: i18nText("ui.table"), action: () => this.apply("table") },
      { id: "rule", label: i18nText("ui.divider"), action: () => this.apply("rule") }, { id: "date", label: i18nText("ui.today_s_date"), action: () => this.apply("date") },
    ]], "syncord-notes-insert", "notes.insert"), "sn-format sn-insert");
    insert.append(icon("plus"), localizedElement("span", "", "notes.insert"));
    const undo = this.formatButton("", i18nText("ui.undo_ctrl_cmd_z"), () => this.undo(-1), "sn-format sn-undo"); undo.appendChild(icon("undo"));
    const redo = this.formatButton("", i18nText("ui.redo_ctrl_cmd_shift_z"), () => this.undo(1), "sn-format sn-redo"); redo.appendChild(icon("redo"));
    this.toolbar.append(element("span", "sn-divider"), insert, element("span", "sn-spacer"), undo, redo);
    setLocalizedAttribute(this.source, "aria-label", "ui.markdown_editor"); this.source.spellcheck = false; this.source.maxLength = LIMITS.documentBytes;
    setLocalizedAttribute(this.preview, "aria-label", "ui.markdown_preview"); this.preview.tabIndex = 0;
    this.source.addEventListener("input", () => { if (!this.current || this.busy) return; this.current.content = this.source.value; this.history.record(this.snapshot(), true); this.changed(); });
    this.source.addEventListener("keydown", e => this.keydown(e));
    this.source.addEventListener("click", () => this.updateCount()); this.source.addEventListener("keyup", () => this.updateCount());
    const area = element("div", "sn-editor-area"); area.append(this.source, this.preview);
    const footer = element("footer", "sn-status"); this.status.setAttribute("role", "status"); this.status.setAttribute("aria-live", "polite");
    this.outline.className = "sn-outline"; this.outline.addEventListener("change", () => {
      this.preview.querySelector(`#${this.outline.value}`)?.scrollIntoView({ block: "start", behavior: "smooth" });
    });
    this.saveButton = button(i18nText("ui.save"), () => { void this.flush(); }, "sn-link");
    footer.append(this.count, this.outline, this.status, this.saveButton);
    this.content.append(this.toolbar, area, footer);
    this.empty.append(icon("note"), localizedElement("p", "", "notes.empty"), button(i18nText("ui.create_a_note"), () => { void this.run(() => this.create("blank")); }, "sn-button"));
    this.fileInput.type = "file"; this.fileInput.accept = ".md,.markdown,.txt,.json"; this.fileInput.multiple = true; this.fileInput.hidden = true;
    this.fileInput.addEventListener("change", () => { const files = [...(this.fileInput.files ?? [])]; this.fileInput.value = ""; void this.run(() => this.importFiles(files)); });
    this.document.append(header, this.trashBar, this.content, this.empty);
    const body = element("div", "sn-body"); body.append(sidebar, this.document);
    const scrim = element("div", "sn-scrim"); scrim.addEventListener("click", () => { this.root.dataset.list = "closed"; });
    this.banner.hidden = true; this.banner.setAttribute("role", "alert"); this.root.append(this.banner, body, scrim, this.fileInput);
    this.root.addEventListener("keydown", e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); void this.flush(); }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "f") { e.preventDefault(); this.root.dataset.list = "open"; this.search.focus(); }
      if (e.key === "Escape" && !e.isComposing) {
        e.stopPropagation();
        if (this.closeMenu) this.closeMenu(); else if (this.root.dataset.list === "open") this.root.dataset.list = "closed"; else onClose();
      }
    });
    const mode = ctx.settings.get("mode", "edit"); this.setMode(typeof mode === "string" ? mode : "edit");
    this.content.hidden = true; this.trashBar.hidden = true;
    window.addEventListener("beforeunload", this.beforeUnload);
    const relocalize = ():void => { this.root.dir=getDirection();this.root.lang=getLocale();this.updateCount();this.renderList();this.updateTabTitle(); };
    this.stopLocale=onLocaleChange(relocalize);relocalize();
  }
  private formatButton(label: string, tooltip: string, action: (event: MouseEvent) => void, cls: string): HTMLButtonElement {
    const control = button(label, () => {}, cls); control.addEventListener("click", action); control.title = tooltip; control.setAttribute("aria-label", tooltip);
    const key = messageKeyForLabel(tooltip); if (key) { setLocalizedAttribute(control, "title", key); setLocalizedAttribute(control, "aria-label", key); }
    control.addEventListener("mousedown", e => e.preventDefault()); return control;
  }
  /** Everything used less often than typing, in one place. */
  private moreMenu(): MenuGroups {
    const note = this.current, live = !!note && !note.deletedAt;
    const groups: MenuGroups = [[
      { id: "new", label: i18nText("ui.create_a_note"), action: () => { void this.run(() => this.create("blank")); } },
      { id: "meeting", label: i18nText("notes.new_meeting"), action: () => { void this.run(() => this.create("meeting")); } },
      { id: "tasks", label: i18nText("notes.new_tasks"), action: () => { void this.run(() => this.create("tasks")); } },
    ]];
    if (live) groups.push([
      { id: "duplicate", label: i18nText("ui.duplicate"), action: () => { void this.run(() => this.duplicate()); } },
      { id: "export", label: i18nText("notes.export_markdown"), action: () => { if (this.current) this.download(this.current.content, `${this.current.title || "note"}.md`, "text/markdown;charset=utf-8"); } },
    ]);
    groups.push([
      { id: "import", label: i18nText("ui.import"), action: () => this.fileInput.click() },
      { id: "backup", label: i18nText("ui.back_up"), action: () => { void this.run(() => this.backup()); } },
    ]);
    if (live) groups.push((["edit", "split", "preview"] as const).map(mode => ({ id: `mode-${mode}`, group: "syncord-notes-mode", checked: this.root.dataset.mode === mode, label: i18nText(`ui.${mode}`), action: () => this.setMode(mode) })));
    groups.push([["updated", "ui.last_updated"], ["title", "ui.title_a_z"]].map(([value, key]) => ({ id: `sort-${value}`, group: "syncord-notes-sort", checked: this.sortBy === value, label: i18nText(key!), action: () => { this.sortBy = value as "updated" | "title"; this.ctx.settings.set("sort", value); this.renderList(); } })));
    if (live) groups.push([{ id: "trash", label: i18nText("ui.move_to_trash"), danger: true, action: () => { void this.run(() => this.moveToTrash()); } }]);
    return groups;
  }
  /** Discord's own menu when it can be found; otherwise the same entries in a small local list. */
  private openMenu(event: MouseEvent, anchor: HTMLElement, groups: () => MenuGroups, navId: string, labelKey: string): void {
    if (this.closeMenu) { this.closeMenu(); return; }
    scanKit();
    if (kit.menu && kit.menuItem) {
      const view = ({ navId: id, label, onClose }: MenuViewProps): unknown => {
        const react = kit.react as ReactNs;
        // Discord keeps the menu open on a radio pick; the bump re-reads the entries so the tick moves.
        const [, bump] = react.useState(0);
        const item = (entry: MenuEntry): unknown => entry.checked !== undefined && kit.menuRadio
          ? react.createElement(kit.menuRadio, { key: entry.id, id: `${navId}-${entry.id}`, label: entry.label, group: entry.group, checked: entry.checked, action: () => { entry.action(); bump(n => n + 1); } })
          : react.createElement(kit.menuItem, { key: entry.id, id: `${navId}-${entry.id}`, label: entry.label, color: entry.danger ? "danger" : undefined, action: entry.action });
        const body = groups().map((group, index) => kit.menuGroup ? react.createElement(kit.menuGroup, { key: index }, ...group.map(item)) : group.map(item)).flat();
        return react.createElement(kit.menu, { navId: id, "aria-label": label, onClose }, ...body);
      };
      if (openNativeMenu(event, view, navId, i18nText(labelKey))) return;
    }
    const menu = element("div", "sn-menu"); menu.setAttribute("role", "menu"); setLocalizedAttribute(menu, "aria-label", labelKey);
    // Same as Discord's: an action closes the menu, a radio pick keeps it open and moves the tick.
    const render = (): void => {
      menu.replaceChildren();
      groups().forEach((group, index) => {
        if (index) menu.appendChild(element("div", "sn-menu-separator")).setAttribute("role", "separator");
        for (const entry of group) {
          const radio = entry.checked !== undefined;
          const row = button(entry.label, () => {
            if (!radio) { this.closeMenu?.(); entry.action(); return; }
            entry.action(); render(); menu.querySelector<HTMLElement>(`[data-entry="${entry.id}"]`)?.focus();
          }, entry.danger ? "sn-menu-item sn-danger" : "sn-menu-item");
          row.dataset.entry = entry.id; row.setAttribute("role", radio ? "menuitemradio" : "menuitem");
          if (radio) row.setAttribute("aria-checked", String(entry.checked));
          menu.appendChild(row);
        }
      });
    };
    render();
    const box = this.root.getBoundingClientRect(), at = anchor.getBoundingClientRect();
    menu.style.top = `${at.bottom - box.top + 4}px`;
    menu.style.insetInlineEnd = `${Math.max(8, box.right - at.right)}px`;
    if (getDirection() === "rtl") menu.style.insetInlineEnd = `${Math.max(8, at.left - box.left)}px`;
    const outside = (e: PointerEvent): void => { if (!menu.contains(e.target as Node) && !anchor.contains(e.target as Node)) this.closeMenu?.(); };
    this.closeMenu = () => { document.removeEventListener("pointerdown", outside, true); menu.remove(); this.closeMenu = undefined; };
    document.addEventListener("pointerdown", outside, true);
    this.root.appendChild(menu); menu.querySelector<HTMLElement>("button")?.focus();
  }
  draft(): Note | undefined { return this.current ? { ...this.current, tags: [...this.current.tags] } : undefined; }
  recover(note: Note): void {
    if (this.disposed) return;
    this.current = { ...note, tags: [...note.tags] };
    if (!this.notes.some(n => n.id === note.id)) this.notes.push(summarize(note));
    this.source.value = note.content; this.title.value = note.title;
    this.revision = 1; this.savedRevision = 0; this.history.reset({ text: note.content, start: 0, end: 0 });
    this.showDocument(); this.updateActions(); this.renderList(); this.renderPreview(); this.updateCount();
    setLocalizedText(this.status, "ui.unsaved_draft_recovered_save_it_or_export_it_as_md"); this.status.dataset.error = "true"; this.saveButton.hidden = false;
  }
  async initialize(): Promise<void> {
    this.notes = await this.store.list();
    if (this.disposed) return;
    if (!this.notes.length) { const welcome = createNote(i18nText("ui.getting_started"), welcomeNote()); await this.store.save(welcome); this.notes = [summarize(welcome)]; }
    if (this.disposed) return;
    const saved = this.ctx.settings.get<string>("selectedId");
    const note = this.notes.find(n => n.id === saved && !n.deletedAt) ?? this.notes.find(n => !n.deletedAt);
    if (note) await this.choose(note.id);
    else this.showEmpty();
    this.renderList();
  }
  private async run(action: () => Promise<void>): Promise<void> {
    if (this.busy || this.disposed) return;
    this.busy = true; this.source.disabled = true; this.title.disabled = true;
    try { await action(); } catch (error) { this.fail(error); }
    finally { this.busy = false; this.updateActions(); }
  }
  private fail(error: unknown): void { this.status.textContent = errorMessage(error); this.status.dataset.error = "true"; this.saveButton.hidden = false; this.banner.textContent = errorMessage(error); this.banner.hidden = false; this.ctx.log.warn("notes:", error); }
  private async add(note: Note): Promise<void> {
    if (!await this.flush()) return;
    await this.store.save(note); this.notes.push(summarize(note)); this.trashView = false; this.search.value = ""; await this.choose(note.id);
    this.title.focus(); this.title.select();
  }
  private create(kind: "blank" | "meeting" | "tasks"): Promise<void> {
    return this.add(createNote(kind === "meeting" ? i18nText("ui.meeting") : kind === "tasks" ? i18nText("ui.to_do_list") : i18nText("ui.new_note"), noteTemplate(kind)));
  }
  private async duplicate(): Promise<void> {
    if (!this.current || !await this.flush()) return;
    const note = createNote(i18nText("ui.value_copy", {v0: this.current.title.slice(0, 180)}), this.current.content); note.tags = [...this.current.tags]; await this.add(note);
  }
  private showDocument(): void { this.content.hidden = false; this.empty.hidden = true; this.title.hidden = false; this.heading.hidden = true; this.root.dataset.list = "closed"; }
  private async choose(id: string): Promise<void> {
    if (!await this.flush() || this.disposed) return;
    const note = await this.store.get(id);
    if (!note || this.disposed) return;
    this.current = note; this.revision = this.savedRevision = 0;
    this.source.value = note.content; this.title.value = note.title;
    this.history.reset({ text: note.content, start: 0, end: 0 });
    this.ctx.settings.set("selectedId", id); this.showDocument();
    setLocalizedText(this.status,"ui.saved_local"); this.status.dataset.error = "false"; this.saveButton.hidden = true; this.banner.hidden = true;
    this.updateActions(); this.renderList(); this.updateCount(); this.renderPreview();
  }
  private showEmpty(): void { this.current = undefined; this.content.hidden = true; this.trashBar.hidden = true; this.empty.hidden = false; this.title.hidden = true; this.heading.hidden = false; this.updateActions(); this.renderList(); }
  private updateActions(): void {
    const deleted = !!this.current?.deletedAt, live = !!this.current && !deleted;
    setLocalizedAttribute(this.pin, "aria-label", this.current?.pinned ? "ui.pinned" : "ui.pin"); setLocalizedAttribute(this.pin, "title", this.current?.pinned ? "ui.pinned" : "ui.pin");
    this.pin.setAttribute("aria-pressed", String(!!this.current?.pinned));
    this.pin.hidden = this.eye.hidden = this.toolbar.hidden = !live; this.trashBar.hidden = !deleted;
    this.source.disabled = this.title.disabled = deleted || this.busy;
  }
  private changed(bodyChanged = true): void {
    if (!this.current) return;
    this.current.updatedAt = Date.now(); this.revision++;
    setLocalizedText(this.status, "ui.unsaved_changes"); this.status.dataset.error = "false"; this.saveButton.hidden = false;
    clearTimeout(this.saveTimer); this.saveTimer = setTimeout(() => { void this.flush(); }, 600);
    clearTimeout(this.previewTimer);
    if (bodyChanged && this.root.dataset.mode !== "edit") this.previewTimer = setTimeout(() => this.renderPreview(), 200);
    clearTimeout(this.countTimer); this.countTimer = setTimeout(() => this.updateCount(), 150);
  }
  async flush(): Promise<boolean> {
    clearTimeout(this.saveTimer);
    if (this.saving) { if (!await this.saving) return false; return this.flush(); }
    if (!this.current || this.savedRevision === this.revision) return true;
    const id = this.current.id; const revision = this.revision;
    setLocalizedText(this.status, "ui.saving");
    let snapshot: Note;
    try { snapshot = validateNote(this.current); } catch (error) { this.fail(error); return false; }
    this.saving = this.store.save(snapshot).then(() => {
      const index = this.notes.findIndex(n => n.id === id); if (index >= 0) this.notes[index] = summarize(snapshot);
      if (this.current?.id === id) {
        this.savedRevision = revision;
        setLocalizedText(this.status,this.revision===revision?"ui.saved_local":"ui.unsaved_changes");
        this.status.dataset.error = "false"; this.saveButton.hidden = this.revision === revision; this.banner.hidden = true;
      }
      if (!this.disposed) this.renderList(); return true;
    }).catch(error => { this.fail(error); return false; });
    const result = await this.saving; this.saving = undefined;
    if (result && this.revision !== this.savedRevision) return this.flush();
    return result;
  }
  private renderList(): void {
    const query = this.search.value.trim().toLocaleLowerCase("en-US");
    const all = this.notes.map(n => this.current?.id === n.id ? { ...n, title: this.current.title, pinned: this.current.pinned, updatedAt: this.current.updatedAt, deletedAt: this.current.deletedAt } : n);
    const trashed = all.filter(n => n.deletedAt).length;
    const notes = all.filter(n => (this.trashView ? !!n.deletedAt : !n.deletedAt) && (!query || n.title.toLocaleLowerCase("en-US").includes(query)))
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || (this.sortBy === "title" ? a.title.localeCompare(b.title, "en-US") : b.updatedAt - a.updatedAt));
    setLocalizedText(this.sectionTitle, this.trashView ? "ui.trash" : "ui.notes");
    this.trashToggle.replaceChildren(icon(this.trashView ? "back" : "trash"), localizedElement("span", "", this.trashView ? "ui.all_notes" : "ui.trash"));
    if (!this.trashView && trashed) this.trashToggle.appendChild(element("span", "sn-badge", String(trashed)));
    const fragment = document.createDocumentFragment();
    const focused = document.activeElement instanceof HTMLElement && this.list.contains(document.activeElement) ? document.activeElement.dataset.noteId : undefined;
    const selected = notes.some(note => note.id === this.current?.id) ? this.current?.id : notes[0]?.id;
    for (const note of notes) {
      const row = button("", () => { void this.run(() => this.choose(note.id)); }, "sn-note-row");
      row.setAttribute("role", "tab"); row.setAttribute("aria-selected", String(note.id === this.current?.id));
      row.id = `sn-note-${note.id}`; row.dataset.noteId = note.id; row.tabIndex = note.id === selected ? 0 : -1;
      const text = element("span", "sn-note-text");
      text.append(element("strong", "", note.title || i18nText("ui.untitled_note")), element("small", "", new Date(note.updatedAt).toLocaleDateString(getLocale(), { day: "numeric", month: "short", year: "numeric" })));
      row.append(icon(note.pinned ? "pin" : "note"), text); row.title = note.title || i18nText("ui.untitled_note");
      fragment.appendChild(row);
    }
    if (!notes.length) fragment.appendChild(element("p", "sn-list-empty", this.trashView ? i18nText("ui.trash_is_empty") : i18nText("ui.no_notes_found")));
    this.list.replaceChildren(fragment);
    const rows = [...this.list.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
    rows.find(row => row.dataset.noteId === focused)?.focus({ preventScroll: true });
    rows.find(row => row.dataset.noteId === this.current?.id)?.scrollIntoView?.({ block: "nearest" });
  }
  private updateTabTitle(): void {
    if (!this.current) return;
    const row = this.list.querySelector<HTMLElement>('[aria-selected="true"]');
    const label = row?.querySelector("strong");
    if (label) label.textContent = this.current.title || i18nText("ui.untitled_note");
    if (row) row.title = this.current.title || i18nText("ui.untitled_note");
  }
  private setMode(mode: string): void {
    if (!["edit", "split", "preview"].includes(mode)) mode = "edit";
    this.root.dataset.mode = mode; this.ctx.settings.set("mode", mode);
    this.eye.setAttribute("aria-pressed", String(mode === "preview"));
    if (mode !== "edit") this.renderPreview();
    else this.outline.hidden = true;
  }
  private renderPreview(): void {
    if (!this.current || this.root.dataset.mode === "edit" || this.disposed) return;
    const headings = renderMarkdown(this.current.content, this.preview);
    const choice = localizedElement("option", "", "ui.jump_to_heading"); choice.value = ""; this.outline.replaceChildren(choice);
    headings.slice(0, 200).forEach(h => { const option = element("option", "", "· ".repeat(h.depth - 1) + h.title); option.value = h.id; this.outline.appendChild(option); });
    this.outline.hidden = headings.length === 0;
  }
  private updateCount(): void {
    if (!this.current) return;
    const text = this.source.value; const before = text.slice(0, this.source.selectionStart);
    const lines = before.split("\n");
    const words = text.trim() ? text.trim().split(/\s+/u).length : 0;
    this.count.textContent = i18nText('count.words',{count:words})+' · '+i18nText('count.characters',{count:text.length})+' · '+i18nText('notes.cursor',{line:lines.length,column:lines.at(-1)!.length+1});
  }
  private snapshot(): Edit { return { text: this.source.value, start: this.source.selectionStart, end: this.source.selectionEnd }; }
  private apply(action: string): void {
    if (!this.current || this.current.deletedAt || this.busy) return;
    if (this.root.dataset.mode === "preview") this.setMode("edit");
    const edit = formatSelection(this.source.value, this.source.selectionStart, this.source.selectionEnd, action);
    this.history.record(edit); this.applyEdit(edit);
  }
  private applyEdit(edit: Edit): void {
    if (!this.current) return;
    this.source.value = this.current.content = edit.text; this.source.focus(); this.source.setSelectionRange(edit.start, edit.end); this.changed();
  }
  private undo(delta: -1 | 1): void { if (!this.current || this.current.deletedAt || this.busy) return; const edit = this.history.move(delta); if (edit) this.applyEdit(edit); }
  private keydown(event: KeyboardEvent): void {
    if (event.isComposing || !this.current || this.current.deletedAt) return;
    const command = event.ctrlKey || event.metaKey;
    if (command && ["b", "i", "k"].includes(event.key.toLowerCase())) { event.preventDefault(); this.apply(({ b: "bold", i: "italic", k: "link" } as Record<string, string>)[event.key.toLowerCase()]); }
    else if (command && event.key.toLowerCase() === "z") { event.preventDefault(); this.undo(event.shiftKey ? 1 : -1); }
    else if (command && event.key.toLowerCase() === "y") { event.preventDefault(); this.undo(1); }
    else if (event.key === "Tab") { event.preventDefault(); this.apply(event.shiftKey ? "outdent" : "indent"); }
  }
  private async moveToTrash(): Promise<void> {
    if (!this.current || !await this.flush()) return;
    this.current.deletedAt = Date.now(); this.changed(false); if (!await this.flush()) return;
    const next = this.notes.find(n => !n.deletedAt && n.id !== this.current?.id);
    if (next) await this.choose(next.id); else this.showEmpty();
  }
  private async restoreNote(): Promise<void> { if (!this.current) return; this.current.deletedAt = null; this.changed(false); if (await this.flush()) { this.trashView = false; this.updateActions(); this.renderList(); } }
  private confirm(message: string): Promise<boolean> {
    return new Promise(resolve => {
      const dialog = element("dialog", "sn-confirm"); this.dialogs.add(dialog); dialog.append(localizedElement("h2", "", "ui.delete_permanently"), element("p", "", message));
      const actions = element("div", "sn-confirm-actions");
      const close = (answer: boolean): void => { dialog.close(); dialog.remove(); this.dialogs.delete(dialog); resolve(answer); };
      actions.append(button(i18nText("ui.cancel"), () => close(false), "sn-link"), button(i18nText("ui.delete_permanently"), () => close(true), "sn-button sn-danger")); dialog.appendChild(actions);
      dialog.addEventListener("cancel", e => { e.preventDefault(); close(false); });
      dialog.addEventListener("close", () => { dialog.remove(); this.dialogs.delete(dialog); resolve(false); }, { once: true });
      document.body.appendChild(dialog); dialog.showModal();
    });
  }
  private async deletePermanently(): Promise<void> {
    if (!this.current?.deletedAt || !await this.confirm(i18nText("ui.this_note_will_be_permanently_deleted_this_cannot_be_undone_continue")) || this.disposed) return;
    const id = this.current.id; await this.store.remove(id); this.notes = this.notes.filter(n => n.id !== id);
    const next = this.notes.find(n => n.deletedAt); if (next) await this.choose(next.id); else this.showEmpty();
  }
  private download(text: string, name: string, type: string): void {
    const url = URL.createObjectURL(new Blob([text], { type })); const link = element("a");
    link.href = url; link.download = name.replace(/[\\/:*?"<>|\x00-\x1f]/g, "_").slice(0, 210); link.hidden = true;
    this.root.appendChild(link); link.click(); link.remove();
    const timer = setTimeout(() => { URL.revokeObjectURL(url); this.downloads.delete(url); }, 3000); this.downloads.set(url, timer);
  }
  private async backup(): Promise<void> {
    if (!await this.flush()) return;
    const documents: Note[] = [];
    for (const note of this.notes) { const document = await this.store.get(note.id); if (document) documents.push(document); }
    this.download(JSON.stringify({ format: "syncord-notes", version: 1, documents }, null, 2), `Syncord-notes-${new Date().toISOString().slice(0, 10)}.json`, "application/json");
  }
  private async importFiles(files: File[]): Promise<void> {
    if (!files.length || !await this.flush()) return;
    if (files.reduce((bytes, file) => bytes + file.size, 0) > LIMITS.totalBytes + 1024 * 1024) throw new Error("You can import up to 21 MB at a time.");
    if (files.length > 20) throw new Error("Select up to 20 files at a time.");
    const imported: Note[] = [];
    for (const file of files) {
      const backup = file.name.toLowerCase().endsWith(".json");
      if (file.size > (backup ? LIMITS.totalBytes + 1024 * 1024 : LIMITS.documentBytes)) throw new Error(`${file.name}: file is too large.`);
      const text = await file.text();
      if (backup) {
        const data = JSON.parse(text);
        if (data?.format !== "syncord-notes" || data?.version !== 1 || !Array.isArray(data.documents) || data.documents.length > LIMITS.documents) throw new Error("This file is not a Syncord notes backup.");
        for (const value of data.documents) { const note = validateNote(value); note.id = crypto.randomUUID(); imported.push(note); }
      } else {
        if (!/\.(md|markdown|txt)$/i.test(file.name)) throw new Error("Select .md, .markdown, .txt files or a Syncord .json backup.");
        imported.push(validateNote(createNote(file.name.replace(/\.[^.]+$/, "").slice(0, 200), text)));
      }
    }
    await this.store.importNotes(imported);
    this.notes = await this.store.list(); this.trashView = false; this.search.value = "";
    const first = imported.find(n => !n.deletedAt); if (first) await this.choose(first.id); else this.renderList();
  }
  /** Used only when Discord removes the entire host or the plugin is stopped. */
  destroy(): void {
    this.disposed = true; this.stopLocale?.(); this.stopLocale=undefined; clearTimeout(this.saveTimer); clearTimeout(this.searchTimer); clearTimeout(this.previewTimer); clearTimeout(this.countTimer);
    this.closeMenu?.(); window.removeEventListener("beforeunload", this.beforeUnload);
    for (const dialog of this.dialogs) { dialog.close(); dialog.remove(); } this.dialogs.clear();
    for (const [url, timer] of this.downloads) { clearTimeout(timer); URL.revokeObjectURL(url); } this.downloads.clear();
    this.root.remove();
  }
}
