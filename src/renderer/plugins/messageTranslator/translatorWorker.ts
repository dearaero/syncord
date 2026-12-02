/**
 * Runs M2M100 off the page's main thread. Built as its own bundle and started
 * from a blob, so it has no URL to fetch from: every model file and the ONNX
 * Runtime binary arrive as bytes in the `load` message, after main verified
 * each one against a sha256 compiled into the signed bundle.
 */
import { env, pipeline, type TranslationPipeline } from "@huggingface/transformers";
import { detect } from "./detect";

type Load = { type: "load"; files: Record<string, ArrayBuffer>; wasm: ArrayBuffer };
type Translate = { type: "translate"; id: number; text: string; to: string; hints: string[] };
type Incoming = Load | Translate;

const scope = self as unknown as { postMessage(message: unknown): void; onmessage: ((event: MessageEvent<Incoming>) => void) | null };
let translator: TranslationPipeline | undefined;
let queue: Promise<unknown> = Promise.resolve();

const MODEL = "syncord/m2m100";

async function load(message: Load): Promise<void> {
  const files = new Map(Object.entries(message.files).map(([name, bytes]) => [name, bytes]));
  env.allowRemoteModels = false;
  env.allowLocalModels = true;
  env.useBrowserCache = false;
  env.useWasmCache = false;
  env.localModelPath = "/";
  // Served from memory; any name that was not handed over is a miss, never a fetch.
  env.useCustomCache = true;
  env.customCache = {
    match: async (key: string) => {
      const name = [...files.keys()].find((file) => String(key).endsWith(`/${file}`));
      return name ? new Response(files.get(name)) : undefined;
    },
    put: async () => undefined,
  } as unknown as typeof env.customCache;
  const wasm = env.backends.onnx.wasm;
  if (wasm) {
    // transformers.js points this at a CDN on import; the embedded factory and
    // the verified binary make a fetch unnecessary, so clear it.
    wasm.wasmPaths = undefined as unknown as string;
    wasm.wasmBinary = message.wasm;
    // Discord's page is not cross-origin isolated, so threads are unavailable.
    wasm.numThreads = 1;
    wasm.proxy = false;
  }
  translator = (await pipeline("translation", MODEL, { dtype: "q8", device: "wasm" })) as TranslationPipeline;
  // The sessions hold their own copies now; dropping ours frees ~640 MB.
  files.clear();
}

async function translate(message: Translate): Promise<{ text: string; from: string; sure: boolean }> {
  if (!translator) throw new Error("model not loaded");
  const { from, sure } = detect(message.text, message.to, message.hints);
  if (from === message.to) return { text: message.text, from, sure };
  const out = (await translator(message.text, { src_lang: from, tgt_lang: message.to, max_new_tokens: 512, num_beams: 4, no_repeat_ngram_size: 3 } as never)) as Array<{ translation_text?: string }>;
  return { text: String(out[0]?.translation_text ?? "").trim(), from, sure };
}

scope.onmessage = (event) => {
  const message = event.data;
  if (message.type === "load") {
    queue = queue.then(() => load(message)).then(
      () => scope.postMessage({ type: "loaded" }),
      (error: unknown) => scope.postMessage({ type: "load-failed", error: String(error) }),
    );
    return;
  }
  queue = queue.then(() => translate(message)).then(
    (result) => scope.postMessage({ type: "result", id: message.id, ...result }),
    (error: unknown) => scope.postMessage({ type: "error", id: message.id, error: String(error) }),
  );
};
