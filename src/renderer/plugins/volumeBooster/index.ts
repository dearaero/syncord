import { definePlugin } from "../../api/plugin";
import { t } from "../../i18n";
import { NATIVE_MAX, setVolumeBoost, volumeBoosterReport } from "./factory";

type MediaEngineStore = {
  getLocalVolume?: (userId: string, context?: string) => number;
  getSettings?: (context?: string) => { localVolumes?: Record<string, number> } | undefined;
};
type Dispatcher = { dispatch?: (action: unknown) => unknown };

const CONTEXTS = ["default", "stream"] as const;
const store = (): MediaEngineStore | undefined =>
  window.Syncord?.webpack?.findByStoreName("MediaEngineStore") as MediaEngineStore | undefined;

export const VolumeBoosterPlugin = definePlugin({
  id: "volume-booster",
  get name() { return t("volumeBooster.name"); },
  get description() { return t("volumeBooster.description"); },
  enabledByDefault: false,

  /** No ctx.patch: the slider and sync adapters are installed at boot and stay native while disabled. */
  permissions: { discordStores: ["MediaEngineStore"], discordActions: ["AUDIO_SET_LOCAL_VOLUME"] },

  start(ctx) {
    const report = volumeBoosterReport();
    if (report.slider !== "installed") ctx.log.warn(`volume slider not adapted (${report.slider}); restart Discord`);
    if (report.sync !== "installed") ctx.log.warn(`volume sync not adapted (${report.sync}); boosts may reset after a settings sync`);
    setVolumeBoost(true, (userId, context) => store()?.getLocalVolume?.(userId, context));

    ctx.disposable(() => {
      // Bring boosted users back into Discord's range before the guard goes, so nothing is left above 200%.
      const flux = window.Syncord?.common?.flux?.FluxDispatcher as Dispatcher | undefined;
      for (const context of CONTEXTS) {
        let volumes: Record<string, number> = {};
        try { volumes = store()?.getSettings?.(context)?.localVolumes ?? {}; } catch { /* store gone: nothing to reset */ }
        for (const [userId, volume] of Object.entries(volumes)) {
          if (volume <= NATIVE_MAX) continue;
          try { void Promise.resolve(flux?.dispatch?.({ type: "AUDIO_SET_LOCAL_VOLUME", context, userId, volume: NATIVE_MAX })).catch(() => undefined); }
          catch (error) { ctx.log.warn("could not reset a boosted volume", error); }
        }
      }
      setVolumeBoost(false);
    });
  },
});
