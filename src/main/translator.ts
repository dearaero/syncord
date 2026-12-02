import fs from "node:fs";
import path from "node:path";
import {
  TRANSLATOR_FILES, TRANSLATOR_HOST, TRANSLATOR_MODEL, TRANSLATOR_READ_CHUNK, TRANSLATOR_TOTAL,
  translatorFileIndex, translatorOffset, type TranslatorStatus,
} from "../shared/translator";
import { SyncordUserDataPath } from "./security/core";
import { isLockdown } from "./security/modes";
import { httpsGet, sha256File } from "./security/updater";

/**
 * Message Translator model store.
 *
 * The host and every file name and hash are compile-time constants, so the page
 * can only ask "download the model", "how far along is it" and "give me bytes
 * of file N at offset X". A file becomes readable only after each of its parts
 * matched its pinned sha256 and the joined file matched the whole-file hash.
 */

const dir = (): string => path.join(SyncordUserDataPath(), "translator", TRANSLATOR_MODEL);
const target = (index: number): string => path.join(dir(), `file-${index}.bin`);

let status: TranslatorStatus = { phase: "missing", received: 0, total: TRANSLATOR_TOTAL };
let running: Promise<void> | undefined;

function complete(): boolean {
  return TRANSLATOR_FILES.every((file, index) => {
    try { return fs.statSync(target(index)).size === file.size; } catch { return false; }
  });
}

export function translatorStatus(): TranslatorStatus {
  if (status.phase !== "downloading" && complete()) status = { phase: "ready", received: TRANSLATOR_TOTAL, total: TRANSLATOR_TOTAL };
  return { ...status };
}

async function downloadAll(): Promise<void> {
  fs.mkdirSync(dir(), { recursive: true, mode: 0o700 });
  let done = 0;
  for (const [index, file] of TRANSLATOR_FILES.entries()) {
    const final = target(index);
    if (fs.existsSync(final) && fs.statSync(final).size === file.size) { done += file.size; continue; }
    // shortcut: a half-finished file restarts from its first part; resume per part if users report slow links.
    const joined = `${final}.partial`;
    fs.rmSync(joined, { force: true });
    for (const [name, size, sha256] of file.parts) {
      if (isLockdown()) throw new Error("Syncord is in lockdown");
      const temp = `${final}.${name}`;
      const result = await httpsGet(`${TRANSLATOR_HOST}/${TRANSLATOR_MODEL}/${name}`, {
        maxBytes: size,
        sinkPath: temp,
        onProgress: (received) => { status = { phase: "downloading", received: done + received, total: TRANSLATOR_TOTAL }; },
      }, 3);
      try {
        if (!result.ok) throw new Error(result.reason);
        if (fs.statSync(temp).size !== size || (await sha256File(temp)) !== sha256) throw new Error("a downloaded part did not match its checksum");
        fs.appendFileSync(joined, fs.readFileSync(temp), { mode: 0o600 });
      } finally {
        fs.rmSync(temp, { force: true });
      }
      done += size;
      status = { phase: "downloading", received: done, total: TRANSLATOR_TOTAL };
    }
    if ((await sha256File(joined)) !== file.sha256) {
      fs.rmSync(joined, { force: true });
      throw new Error("a downloaded file did not match its checksum");
    }
    fs.renameSync(joined, final);
  }
}

export function startTranslatorDownload(): TranslatorStatus {
  if (running || translatorStatus().phase === "ready") return translatorStatus();
  if (isLockdown()) return { phase: "error", received: 0, total: TRANSLATOR_TOTAL, error: "lockdown" };
  status = { phase: "downloading", received: 0, total: TRANSLATOR_TOTAL };
  running = downloadAll().then(
    () => { status = { phase: "ready", received: TRANSLATOR_TOTAL, total: TRANSLATOR_TOTAL }; },
    (error: unknown) => {
      const reason = error instanceof Error ? error.message : String(error);
      status = { phase: "error", received: status.received, total: TRANSLATOR_TOTAL, error: reason };
    },
  ).finally(() => { running = undefined; });
  return { ...status };
}

export async function readTranslatorFile(fileArg: unknown, offsetArg: unknown): Promise<ArrayBuffer> {
  const file = translatorFileIndex(fileArg);
  const offset = translatorOffset(offsetArg, file);
  if (translatorStatus().phase !== "ready") throw new Error("translator model is not ready");
  const handle = await fs.promises.open(target(file), "r");
  try {
    const bytes = new Uint8Array(Math.min(TRANSLATOR_READ_CHUNK, (TRANSLATOR_FILES[file]?.size ?? 0) - offset));
    const { bytesRead } = await handle.read(bytes, 0, bytes.length, offset);
    return bytes.slice(0, bytesRead).buffer;
  } finally {
    await handle.close();
  }
}

export async function removeTranslatorModel(): Promise<TranslatorStatus> {
  if (running) return translatorStatus();
  await fs.promises.rm(dir(), { recursive: true, force: true });
  status = { phase: "missing", received: 0, total: TRANSLATOR_TOTAL };
  return { ...status };
}
