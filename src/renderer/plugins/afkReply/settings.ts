import { definePluginSettings } from "../../api/plugin/settingsDef";
import { simplePanel } from "../../ui/simplePanel";

export const AFK_ID = "afk-reply";

const settings = definePluginSettings({
  active: { type: "boolean", default: false },
  message: { type: "string", default: "" },
  mentions: { type: "boolean", default: false },
});
export const cfg = settings.bind(AFK_ID);

export const afkPanel = simplePanel(AFK_ID, "afk.options", [
  { key: "active", kind: "switch", label: "afk.active", desc: "afk.active_desc" },
  { key: "message", kind: "text", label: "afk.message", desc: "afk.message_desc", maxLength: 500 },
  { key: "mentions", kind: "switch", label: "afk.mentions", desc: "afk.mentions_desc" },
], cfg);
