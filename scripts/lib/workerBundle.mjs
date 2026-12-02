import path from "node:path";
import fs from "node:fs";
import * as esbuild from "esbuild";

/**
 * ONNX Runtime's single-file build: the WASM factory is embedded, so nothing is
 * imported from a URL at run time. The default `onnxruntime-web/webgpu` entry
 * imports its factory from a path next to the script, which a blob worker does
 * not have, and transformers.js would point that path at a CDN.
 */
function ortBundle() {
  // transformers.js pins its own onnxruntime-web; resolve the one it imports.
  const transformers = fs.realpathSync(path.resolve("node_modules/@huggingface/transformers"));
  const ort = fs.realpathSync(path.join(transformers, "..", "..", "onnxruntime-web"));
  return path.join(ort, "dist", "ort.wasm.bundle.min.mjs");
}

/** Bundle a `*.worker.ts` entry into one self-contained script string. */
export async function bundleWorker(entry) {
  const ort = ortBundle();
  const result = await esbuild.build({
    entryPoints: [entry],
    bundle: true,
    format: "iife",
    platform: "browser",
    target: "es2022",
    minify: true,
    write: false,
    legalComments: "none",
    alias: { "onnxruntime-web/webgpu": ort, "onnxruntime-web": ort },
    logLevel: "warning",
  });
  return result.outputFiles[0].text;
}

/** esbuild plugin: `import source from "./x.source"` yields x.ts bundled as a worker script string. */
export const workerPlugin = {
  name: "worker-source",
  setup(build) {
    build.onResolve({ filter: /\.source$/ }, (args) => ({
      path: path.resolve(args.resolveDir, args.path.replace(/\.source$/, ".ts")),
      namespace: "worker-source",
    }));
    build.onLoad({ filter: /.*/, namespace: "worker-source" }, async (args) => ({
      contents: `export default ${JSON.stringify(await bundleWorker(args.path))};`,
      loader: "js",
    }));
  },
};
