import { definePlugin } from "../../api/plugin";
import { t } from "../../i18n";
import { MIN_INTERVAL, parseLines, parseRules, ruleAt } from "./schedule";
import { cfg, DYNAMIC_STATUS_ID } from "./settings";

type Bag = Record<string, unknown>;
type CustomStatus = Bag | undefined;
type SettingsActions = {
  updateAsync: (group: string, update: (value: Bag) => void, delaySeconds: number) => unknown;
  getCurrentValue: () => { status?: { customStatus?: CustomStatus } } | undefined;
};
const record = (v: unknown): v is Bag => v !== null && typeof v === "object";

/** Discord's own action creators for the synced user settings (the same path its status picker uses). */
function settingsActions(): SettingsActions | undefined {
  const found = window.Syncord?.webpack.find((m) => {
    if (!record(m) || typeof m.updateAsync !== "function" || typeof m.getCurrentValue !== "function") return false;
    const proto = m.ProtoClass;
    return record(proto) || typeof proto === "function" ? String((proto as Bag).typeName ?? "").endsWith(".PreloadedUserSettings") : false;
  });
  return found as SettingsActions | undefined;
}

export const DynamicStatusPlugin = definePlugin({
  id: DYNAMIC_STATUS_ID,
  get name() { return t("dynamicStatus.name"); },
  get description() { return t("dynamicStatus.description"); },
  enabledByDefault: false,
  permissions: { userData: true, discordStores: ["UserSettingsProtoStore"], discordActions: ["PreloadedUserSettings.updateAsync"] },

  start(ctx) {
    const actions = settingsActions();
    if (!actions) return void ctx.log.warn("Discord's user settings actions were not found; status will not change");
    // Put back whatever the user had when the plugin turns off or runs out of statuses.
    const original = structuredClone(actions.getCurrentValue()?.status?.customStatus);
    let shown: string | undefined; // undefined = the original status is in place
    let index = 0;
    let rotatedAt = 0;

    const apply = (text: string | undefined): void => {
      if (text === shown) return;
      shown = text;
      try {
        const write = actions.updateAsync("status", (status) => {
          status.customStatus = text === undefined
            ? structuredClone(original)
            : { text, emojiId: "0", emojiName: "", expiresAtMs: "0", createdAtMs: String(Date.now()) };
        }, 0);
        Promise.resolve(write).catch((err: unknown) => ctx.log.warn("status update failed", err));
      } catch (err) {
        ctx.log.warn("status update failed", err);
      }
    };

    const tick = (): void => {
      const now = new Date();
      const rule = ruleAt(parseRules(cfg.store.schedule), now.getHours() * 60 + now.getMinutes());
      if (rule) return apply(rule.text);
      const lines = parseLines(cfg.store.rotate);
      if (!lines.length) return apply(undefined);
      const every = Math.max(MIN_INTERVAL, Number(cfg.store.interval) || 60) * 1000;
      if (shown !== undefined && lines.includes(shown) && Date.now() - rotatedAt < every) return;
      rotatedAt = Date.now();
      apply(lines[index++ % lines.length]);
    };

    tick();
    const timer = window.setInterval(tick, 1000);
    ctx.disposable(() => {
      window.clearInterval(timer);
      apply(undefined);
    });
  },
});
