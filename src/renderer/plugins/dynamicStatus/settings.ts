import { definePluginSettings } from "../../api/plugin/settingsDef";
import { simplePanel } from "../../ui/simplePanel";
import { MIN_INTERVAL } from "./schedule";

export const DYNAMIC_STATUS_ID = "dynamic-status";

const settings = definePluginSettings({
  rotate: { type: "string", default: "" },
  interval: { type: "number", default: 60 },
  schedule: { type: "string", default: "" },
});
export const cfg = settings.bind(DYNAMIC_STATUS_ID);

export const dynamicStatusPanel = simplePanel(DYNAMIC_STATUS_ID, "dynamicStatus.options", [
  { key: "rotate", kind: "textarea", label: "dynamicStatus.rotate", desc: "dynamicStatus.rotate_desc", maxLength: 3000 },
  { key: "interval", kind: "number", label: "dynamicStatus.interval", desc: "dynamicStatus.interval_desc", min: MIN_INTERVAL, max: 86400 },
  { key: "schedule", kind: "textarea", label: "dynamicStatus.schedule", desc: "dynamicStatus.schedule_desc", maxLength: 3000, placeholder: "00:00-08:00 💤\n08:00-18:00 ..." },
], cfg);
