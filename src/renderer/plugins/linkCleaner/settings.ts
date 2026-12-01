import { definePluginSettings } from "../../api/plugin/settingsDef";
import { t } from "../../i18n";

export const LINK_CLEANER_ID = "link-cleaner";
export const linkCleanerSettings = definePluginSettings({
  notify: { type: "boolean", default: true, get title() { return t("linkCleaner.notify"); } },
  extra: { type: "string", default: "", get title() { return t("linkCleaner.extra"); } },
});
