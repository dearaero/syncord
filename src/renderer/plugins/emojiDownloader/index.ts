import { definePlugin } from "../../api/plugin";
import { t } from "../../i18n";
import { appendNativeMenuAction, watchNativeMenus } from "../../ui/nativeMenus";
import { showToast, ToastType } from "../../ui/toast";
import { menuGuild } from "../serverCloner/menu";
import { uniqueName, zip, type ZipEntry } from "./zip";

type Bag = Record<string, unknown>;
type Emoji = { id?: string; name?: string; animated?: boolean };
type Sticker = { id?: string; name?: string; format_type?: number };
type Item = { folder: "emojis" | "stickers"; name: string; ext: string; url: string };

const MENU_ID = "Syncord-download-emojis";
const FILE_CAP = 8 * 1024 * 1024;
const PARALLEL = 4;

const store = <T,>(name: string): T | undefined =>
  ((window.Syncord?.common?.stores as unknown as Bag | undefined)?.[name] as T | undefined) ??
  (window.Syncord?.webpack.findByStoreName(name) as T | undefined);
const list = <T,>(value: unknown): T[] => (Array.isArray(value) ? value : []) as T[];
const snowflake = (id: unknown): id is string => typeof id === "string" && /^\d{5,25}$/.test(id);

/** Everything the server owns, as Discord's own stores already hold it. */
export function collect(guildId: string): Item[] {
  const emojis = store<{ getGuildEmoji?: (id: string) => unknown }>("EmojiStore")?.getGuildEmoji?.(guildId);
  const stickers = store<{ getStickersByGuildId?: (id: string) => unknown }>("StickersStore")?.getStickersByGuildId?.(guildId);
  const items: Item[] = [];
  for (const emoji of list<Emoji>(emojis)) {
    if (!snowflake(emoji.id)) continue;
    const ext = emoji.animated ? "gif" : "png";
    items.push({ folder: "emojis", name: emoji.name || emoji.id, ext, url: `https://cdn.discordapp.com/emojis/${emoji.id}.${ext}` });
  }
  for (const sticker of list<Sticker>(stickers)) {
    if (!snowflake(sticker.id)) continue;
    const name = sticker.name || sticker.id;
    // 1 PNG, 2 APNG, 3 Lottie animation (JSON), 4 GIF.
    if (sticker.format_type === 3) items.push({ folder: "stickers", name, ext: "json", url: `https://discord.com/stickers/${sticker.id}.json` });
    else if (sticker.format_type === 4) items.push({ folder: "stickers", name, ext: "gif", url: `https://media.discordapp.net/stickers/${sticker.id}.gif` });
    else items.push({ folder: "stickers", name, ext: "png", url: `https://cdn.discordapp.com/stickers/${sticker.id}.png` });
  }
  return items;
}

async function fetchBytes(url: string, signal: AbortSignal): Promise<Uint8Array> {
  const response = await fetch(url, { signal, credentials: "omit", referrerPolicy: "no-referrer", redirect: "error" });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = new Uint8Array(await response.arrayBuffer());
  if (data.length > FILE_CAP) throw new Error("file too large");
  return data;
}

function save(data: Uint8Array<ArrayBuffer>, fileName: string): void {
  const url = URL.createObjectURL(new Blob([data], { type: "application/zip" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export const EmojiDownloaderPlugin = definePlugin({
  id: "emoji-downloader",
  get name() { return t("emojiDownloader.name"); },
  get description() { return t("emojiDownloader.description"); },
  enabledByDefault: false,
  permissions: { media: true, discordStores: ["EmojiStore", "StickersStore", "GuildStore"] },

  start(ctx) {
    const stop = new AbortController();
    let busy = false;

    const download = async (guildId: string): Promise<void> => {
      if (busy) return;
      const items = collect(guildId);
      if (!items.length) return;
      busy = true;
      showToast(t("emojiDownloader.working", { count: items.length }));
      try {
        const entries: ZipEntry[] = [];
        const taken = new Set<string>();
        let failed = 0;
        let next = 0;
        const worker = async (): Promise<void> => {
          while (next < items.length && !stop.signal.aborted) {
            const item = items[next++] as Item;
            try {
              const data = await fetchBytes(item.url, stop.signal);
              entries.push({ name: `${item.folder}/${uniqueName(item.name, item.ext, taken)}`, data });
            } catch (error) {
              if (stop.signal.aborted) return;
              failed++;
              ctx.log.warn(`could not download ${item.url}`, error);
            }
          }
        };
        await Promise.all(Array.from({ length: PARALLEL }, worker));
        if (stop.signal.aborted) return;
        if (!entries.length) return void showToast(t("emojiDownloader.failed"), { type: ToastType.FAILURE });
        entries.sort((a, b) => a.name.localeCompare(b.name));
        const guild = store<{ getGuild?: (id: string) => { name?: string } | undefined }>("GuildStore")?.getGuild?.(guildId);
        save(zip(entries), uniqueName(`${guild?.name || guildId} emojis`, "zip", new Set()));
        showToast(
          failed ? t("emojiDownloader.partial", { ok: entries.length, failed }) : t("emojiDownloader.done", { count: entries.length }),
          { type: failed ? ToastType.MESSAGE : ToastType.SUCCESS },
        );
      } finally {
        busy = false;
      }
    };

    const reset = (): void => { for (const row of document.querySelectorAll(`[id="${MENU_ID}"]`)) row.remove(); };
    const unwatch = watchNativeMenus({
      log: ctx.log,
      reset,
      menu: (menu, target) => {
        const guildId = menuGuild(menu, target);
        if (!guildId || !collect(guildId).length) return;
        appendNativeMenuAction(menu, MENU_ID, t("emojiDownloader.action"), () => {
          download(guildId).catch(error => {
            ctx.log.error("emoji download failed", error);
            showToast(t("emojiDownloader.failed"), { type: ToastType.FAILURE });
          });
        }, "download");
      },
    });
    ctx.disposable(() => { stop.abort(); unwatch(); });
  },
});
