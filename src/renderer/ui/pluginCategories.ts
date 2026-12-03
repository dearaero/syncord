/** Groups the plugin list so 40+ rows can be scanned by topic. Unknown ids fall into "tools". */
export const PLUGIN_CATEGORIES = ["all", "messages", "privacy", "media", "appearance", "tools"] as const;
export type PluginCategory = (typeof PLUGIN_CATEGORIES)[number];

const MAP: Record<string, Exclude<PluginCategory, "all">> = {};
const add = (category: Exclude<PluginCategory, "all">, ids: string): void => { for (const id of ids.split(" ")) MAP[id] = category; };
add("messages", "message-logger message-cleaner scheduled-messages shortcut-messages long-messages link-cleaner global-message-search smart-upload emoji-freedom notes mark-all-as-read time-machine fake-dm dm-filters dm-closer multichat-canvas popout-chats double-click-actions bulk-send afk-reply message-translator");
add("privacy", "hide-typing hidden-items show-hidden-channels platform-spoofer relationship-notifier safe-voice-join fake-voice");
add("tools", "user-follow");
add("media", "volume-booster screen-recorder spotify-controls image-zoom emoji-downloader");
add("appearance", "client-themes show-badges platform-indicators copy-avatar notification-island custom-game-presence user-activity dynamic-status username-swap");

export const categoryOf = (id: string): Exclude<PluginCategory, "all"> => MAP[id] ?? "tools";
export const inCategory = (id: string, category: PluginCategory): boolean => category === "all" || categoryOf(id) === category;
