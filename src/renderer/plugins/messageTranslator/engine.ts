import workerSource from "./translatorWorker.source";
import { TRANSLATOR_FILES, TRANSLATOR_READ_CHUNK, type TranslatorBridge, type TranslatorStatus } from "../../../shared/translator";

const WASM_NAME = "ort-wasm-simd-threaded.wasm";
/** The worker holds ~1.5 GB once loaded; give it back when nobody translates. */
const IDLE_MS = 5 * 60_000;
const POLL_MS = 500;

export type Translation = { text: string; from: string; sure: boolean };

type Pending = { resolve: (value: Translation) => void; reject: (error: Error) => void };

export type Engine = {
  /** Download if needed and report progress until the model is ready or failed. */
  prepare(): Promise<TranslatorStatus>;
  /** `hints`: languages the user reads or writes, most likely first. */
  translate(text: string, to: string, hints: readonly string[]): Promise<Translation>;
  dispose(): void;
};

export function createEngine(bridge: TranslatorBridge, onStatus: (status: TranslatorStatus) => void): Engine {
  let disposed = false;
  let preparing: Promise<TranslatorStatus> | undefined;
  let worker: Worker | undefined;
  let loading: Promise<Worker> | undefined;
  let idle = 0;
  let nextId = 0;
  const pending = new Map<number, Pending>();

  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  const prepare = (): Promise<TranslatorStatus> => preparing ??= (async () => {
    let status = await bridge.status();
    if (status.phase === "missing" || status.phase === "error") status = await bridge.download();
    onStatus(status);
    while (!disposed && status.phase === "downloading") {
      await sleep(POLL_MS);
      status = await bridge.status();
      onStatus(status);
    }
    return status;
  })().finally(() => { preparing = undefined; });

  const readFile = async (index: number): Promise<ArrayBuffer> => {
    const size = TRANSLATOR_FILES[index]?.size ?? 0;
    const out = new Uint8Array(size);
    for (let offset = 0; offset < size;) {
      const chunk = new Uint8Array(await bridge.read(index, offset));
      if (!chunk.byteLength || chunk.byteLength > TRANSLATOR_READ_CHUNK) throw new Error("translator model read failed");
      out.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return out.buffer;
  };

  const stop = (): void => {
    worker?.terminate();
    worker = undefined;
    for (const job of pending.values()) job.reject(new Error("translator stopped"));
    pending.clear();
  };

  const load = (): Promise<Worker> => loading ??= (async () => {
    const status = await prepare();
    if (status.phase !== "ready") throw new Error(status.error ?? "translator model unavailable");
    const files: Record<string, ArrayBuffer> = {};
    let wasm: ArrayBuffer | undefined;
    for (const [index, file] of TRANSLATOR_FILES.entries()) {
      const bytes = await readFile(index);
      if (file.name === WASM_NAME) wasm = bytes; else files[file.name] = bytes;
    }
    if (!wasm || disposed) throw new Error("translator model unavailable");
    const url = URL.createObjectURL(new Blob([workerSource], { type: "text/javascript" }));
    const created = new Worker(url);
    URL.revokeObjectURL(url);
    await new Promise<void>((resolve, reject) => {
      created.onmessage = (event: MessageEvent<{ type: string; error?: string }>) => {
        if (event.data.type === "loaded") resolve();
        else if (event.data.type === "load-failed") reject(new Error(event.data.error ?? "model failed to load"));
      };
      created.onerror = (event) => reject(new Error(event.message || "translator worker failed"));
      created.postMessage({ type: "load", files, wasm }, [...Object.values(files), wasm as ArrayBuffer]);
    }).catch((error: unknown) => { created.terminate(); throw error; });
    created.onmessage = (event: MessageEvent<{ type: string; id: number; text?: string; from?: string; sure?: boolean; error?: string }>) => {
      const job = pending.get(event.data.id);
      if (!job) return;
      pending.delete(event.data.id);
      if (event.data.type === "result") job.resolve({ text: event.data.text ?? "", from: event.data.from ?? "", sure: event.data.sure === true });
      else job.reject(new Error(event.data.error ?? "translation failed"));
    };
    created.onerror = () => stop();
    worker = created;
    return created;
  })().finally(() => { loading = undefined; });

  return {
    prepare,
    async translate(text, to, hints) {
      const active = worker ?? await load();
      clearTimeout(idle);
      idle = window.setTimeout(stop, IDLE_MS);
      const id = ++nextId;
      return new Promise<Translation>((resolve, reject) => {
        pending.set(id, { resolve, reject });
        active.postMessage({ type: "translate", id, text, to, hints: [...hints] });
      });
    },
    dispose() {
      disposed = true;
      clearTimeout(idle);
      stop();
    },
  };
}
