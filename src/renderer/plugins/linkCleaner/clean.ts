/** Tracking parameters removed on every host. */
const GLOBAL = new Set([
  "fbclid", "gclid", "gclsrc", "dclid", "gbraid", "wbraid", "msclkid", "yclid", "twclid", "ttclid", "li_fat_id",
  "igshid", "igsh", "mc_cid", "mc_eid", "_hsenc", "_hsmi", "mkt_tok", "oly_anon_id", "oly_enc_id", "vero_id", "wickedid",
]);
/** Parameters that only mean tracking on these hosts (elsewhere they can be real, e.g. `t` = timestamp). */
const BY_HOST: [RegExp, Set<string>][] = [
  [/(^|\.)(youtube\.com|youtu\.be)$/, new Set(["si", "feature", "pp"])],
  [/(^|\.)spotify\.(com|link)$/, new Set(["si", "context", "nd"])],
  [/(^|\.)(twitter\.com|x\.com)$/, new Set(["s", "t", "ref_src", "ref_url"])],
  [/(^|\.)instagram\.com$/, new Set(["utm_source", "igshid", "igsh", "img_index"])],
  [/(^|\.)tiktok\.com$/, new Set(["_t", "_r", "is_from_webapp", "sender_device", "sender_web_id", "share_app_id", "share_link_id"])],
  [/(^|\.)reddit\.com$/, new Set(["share_id", "rdt"])],
  [/(^|\.)amazon\.[a-z.]+$/, new Set(["ref_", "pd_rd_r", "pd_rd_w", "pd_rd_wg", "pf_rd_p", "pf_rd_r", "content-id", "crid", "sprefix", "qid"])],
];

function tracking(key: string, host: string): boolean {
  let name = key;
  try { name = decodeURIComponent(key); } catch { /* keep raw */ }
  name = name.toLowerCase();
  if (name.startsWith("utm_") || GLOBAL.has(name)) return true;
  return BY_HOST.some(([pattern, keys]) => pattern.test(host) && keys.has(name));
}

/** Removes tracking parameters from one URL; everything else is kept byte for byte. */
export function cleanUrl(url: string): string {
  const hash = url.indexOf("#");
  const base = hash < 0 ? url : url.slice(0, hash);
  const fragment = hash < 0 ? "" : url.slice(hash);
  const q = base.indexOf("?");
  if (q < 0) return url;
  let host: string;
  try { host = new URL(base).hostname.toLowerCase(); } catch { return url; }
  const parts = base.slice(q + 1).split("&");
  const kept = parts.filter(part => part === "" || !tracking(part.split("=")[0] ?? "", host));
  if (kept.length === parts.length) return url;
  const query = kept.filter(Boolean).join("&");
  return base.slice(0, q) + (query ? "?" + query : "") + fragment;
}

const CODE = /```[\s\S]*?```|`[^`\n]*`/g;
const LINK = /https?:\/\/[^\s<>"'`]+/g;

/** Cleans every link in a message, leaving code blocks and inline code untouched. */
export function cleanContent(content: string): string {
  let out = "", last = 0;
  const clean = (text: string) => text.replace(LINK, cleanUrl);
  for (const match of content.matchAll(CODE)) {
    out += clean(content.slice(last, match.index)) + match[0];
    last = match.index + match[0].length;
  }
  return out + clean(content.slice(last));
}
