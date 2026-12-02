/** `import source from "./x.source"`: x.ts bundled into one worker script string by scripts/lib/workerBundle.mjs. */
declare module "*.source" {
  const source: string;
  export default source;
}
