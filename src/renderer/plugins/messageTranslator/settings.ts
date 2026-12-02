import { definePluginSettings } from "../../api/plugin/settingsDef";

export const TRANSLATOR_ID = "message-translator";

const settings = definePluginSettings({
  /** Language the composer button translated into last; offered first next time. */
  outgoing: { type: "string", default: "en" },
  /** Language incoming messages are translated into; empty follows Discord's language. */
  incoming: { type: "string", default: "" },
  /** Languages the user's own drafts were confidently written in, most recent first, comma separated. */
  written: { type: "string", default: "" },
});
export const cfg = settings.bind(TRANSLATOR_ID);
