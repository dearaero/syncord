import { createLogger } from "../../api/logger";
import { beforeWebpackReady, type WebpackRequire } from "../../webpack";

const log = createLogger("volume-booster");
type Factory = NonNullable<NonNullable<WebpackRequire["m"]>[string]>;
type Fn = (...args: unknown[]) => unknown;
type Kind = "slider" | "sync";
type Status = "pending" | "installed" | "missing" | "late";
type VolumeReader = (userId: string, context: string) => number | undefined;

/** Discord's own user-volume maximum on desktop (slider and settings sync). */
export const NATIVE_MAX = 200;
/** Slider value. Discord's curve maps it to amplitude, so 400 is about 8x (+18 dB). */
export const BOOSTED_MAX = 400;

const record = (v: unknown): v is Record<PropertyKey, unknown> => v !== null && typeof v === "object";
const source = (fn: unknown): string => {
  try { return Function.prototype.toString.call(fn); } catch { return ""; }
};

let enabled = false;
let readVolume: VolumeReader = () => undefined;
const status: Record<Kind, Status> = { slider: "pending", sync: "pending" };
const wrappers = new WeakMap<Factory, Kind>();
const wrapped = new WeakMap<Fn, Fn>();

/** Turns the adapters on (with a MediaEngineStore reader) or back to Discord's native behavior. */
export function setVolumeBoost(on: boolean, reader?: VolumeReader): void {
  enabled = on;
  if (reader) readVolume = reader;
}
export const volumeBoosterReport = (): Readonly<Record<Kind, Status>> => ({ ...status });

/**
 * The user/stream volume menu item renders the shared menu slider with
 * `maxValue: 200` and an onChange that calls `setLocalVolume`. Output volume
 * uses the same slider at 200 but calls `setOutputVolume`, so it is left alone.
 */
export function isUserVolumeSlider(props: unknown): props is Record<string, unknown> {
  return record(props) && props.maxValue === NATIVE_MAX && typeof props.onChange === "function" && source(props.onChange).includes("setLocalVolume");
}

/** Values above Discord's maximum stay local; the synced copy is capped so the server keeps accepting it. */
export function capSyncedVolume(patch: unknown): unknown {
  return record(patch) && typeof patch.volume === "number" && patch.volume > NATIVE_MAX ? { ...patch, volume: NATIVE_MAX } : patch;
}

function boosted(context: unknown, userId: unknown): boolean {
  if (typeof context !== "string" || typeof userId !== "string") return false;
  try { return (readVolume(userId, context) ?? 0) > NATIVE_MAX; } catch { return false; }
}

function once(original: Fn, make: (fn: Fn) => Fn): Fn {
  let fn = wrapped.get(original);
  if (!fn) { fn = make(original); wrapped.set(original, fn); }
  return fn;
}

/** Same component identity on every render, so React never remounts the slider. */
export function boostSlider(component: Fn): Fn {
  return once(component, original => function (this: unknown, props: unknown, ...rest: unknown[]) {
    const next = enabled && isUserVolumeSlider(props) ? { ...props, maxValue: BOOSTED_MAX } : props;
    return Reflect.apply(original, this, [next, ...rest]);
  });
}

/**
 * The pending-sync map behind audioContextSettings: a setter (`{...map[key], ...patch}`),
 * a flush, and a lookup MediaEngineStore uses to skip users with unsent local changes.
 * Capping the setter keeps the server copy at 200; reporting boosted users as
 * pending stops the server's 200 from overwriting the local boost.
 */
function boostSync(fn: Fn): Fn {
  const code = source(fn);
  if (/\{\.\.\.[\w$]+\[[\w$]+\],\.\.\.[\w$]+\}/.test(code)) {
    return once(fn, original => function (this: unknown, context: unknown, userId: unknown, patch: unknown, ...rest: unknown[]) {
      return Reflect.apply(original, this, [context, userId, enabled ? capSyncedVolume(patch) : patch, ...rest]);
    });
  }
  if (/return [\w$]+\[`\$\{[\w$]+\}:\$\{[\w$]+\}`\]/.test(code)) {
    return once(fn, original => function (this: unknown, context: unknown, userId: unknown, ...rest: unknown[]) {
      const pending = Reflect.apply(original, this, [context, userId, ...rest]);
      return pending ?? (enabled && boosted(context, userId) ? { volume: NATIVE_MAX } : pending);
    });
  }
  return fn;
}

export function kindOf(factorySource: string): Kind | undefined {
  if (factorySource.includes("passThroughVerticalArrowKeys") && /maxValue:[\w$]+=100/.test(factorySource) && factorySource.includes("formatValue")) return "slider";
  if (factorySource.length < 1200 && factorySource.includes('.split(":")') && /`\$\{[\w$]+\}:\$\{[\w$]+\}`/.test(factorySource) && /\{\.\.\.[\w$]+\[[\w$]+\],\.\.\.[\w$]+\}/.test(factorySource)) return "sync";
  return undefined;
}

/** Rebuilds an ESM export object (read-only getters) with chosen functions swapped. */
export function wrapExports(exports: unknown, kind: Kind): unknown {
  if (!record(exports)) return exports;
  const descriptors = Object.getOwnPropertyDescriptors(exports);
  let changed = false;
  for (const key of Reflect.ownKeys(descriptors)) {
    const d = descriptors[key as string];
    if (!d) continue;
    let value: unknown;
    try { value = d.get ? d.get.call(exports) : d.value; } catch { continue; }
    if (typeof value !== "function") continue;
    const next = kind === "slider"
      ? (source(value).includes("passThroughVerticalArrowKeys") ? boostSlider(value as Fn) : value)
      : boostSync(value as Fn);
    if (next === value) continue;
    descriptors[key as string] = { enumerable: d.enumerable, configurable: true, get: () => next };
    changed = true;
  }
  return changed ? Object.defineProperties(Object.create(Object.getPrototypeOf(exports)), descriptors) : exports;
}

/** Wraps the two factories before Discord runs them; never force-loads anything. Idempotent. */
export function installVolumeBoosterFactories(req: WebpackRequire): void {
  const modules = req.m;
  if (!modules) return;
  const found: Record<Kind, Status> = { slider: "missing", sync: "missing" };
  for (const [id, factory] of Object.entries(modules)) {
    if (typeof factory !== "function") continue;
    const known = wrappers.get(factory);
    if (known) { found[known] = "installed"; continue; }
    const kind = kindOf(source(factory));
    if (!kind) continue;
    if (req.c?.[id]) { if (found[kind] !== "installed") found[kind] = "late"; continue; }
    const wrapper: Factory = function (this: unknown, module, exports, localRequire) {
      factory.call(this, module, exports, localRequire);
      try {
        if (record(module)) module.exports = wrapExports(module.exports, kind);
      } catch (error) {
        log.warn(`Could not adapt the ${kind} module`, error);
      }
    };
    wrappers.set(wrapper, kind);
    modules[id] = wrapper;
    found[kind] = "installed";
  }
  status.slider = found.slider;
  status.sync = found.sync;
}

beforeWebpackReady(installVolumeBoosterFactories);
