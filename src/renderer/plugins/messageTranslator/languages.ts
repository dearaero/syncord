/** The language codes M2M100 418M was trained on. */
export const M2M_LANGUAGES = [
  "af", "am", "ar", "ast", "az", "ba", "be", "bg", "bn", "br", "bs", "ca", "ceb", "cs", "cy", "da", "de", "el", "en", "es",
  "et", "fa", "ff", "fi", "fr", "fy", "ga", "gd", "gl", "gu", "ha", "he", "hi", "hr", "ht", "hu", "hy", "id", "ig", "ilo",
  "is", "it", "ja", "jv", "ka", "kk", "km", "kn", "ko", "lb", "lg", "ln", "lo", "lt", "lv", "mg", "mk", "ml", "mn", "mr",
  "ms", "my", "ne", "nl", "no", "ns", "oc", "or", "pa", "pl", "ps", "pt", "ro", "ru", "sd", "si", "sk", "sl", "so", "sq",
  "sr", "ss", "su", "sv", "sw", "ta", "th", "tl", "tn", "tr", "uk", "ur", "uz", "vi", "wo", "xh", "yi", "yo", "zh", "zu",
] as const;
export type M2mLanguage = typeof M2M_LANGUAGES[number];

const SUPPORTED = new Set<string>(M2M_LANGUAGES);
export const isM2mLanguage = (code: unknown): code is M2mLanguage => typeof code === "string" && SUPPORTED.has(code);

/** Discord's locale ("tr", "en-US", "zh-CN", "pt-BR") to a model language, English when unknown. */
export function localeToM2m(locale: string | undefined): M2mLanguage {
  const base = String(locale ?? "").toLowerCase().split(/[-_]/)[0] ?? "";
  if (base === "nb" || base === "nn") return "no";
  return isM2mLanguage(base) ? base : "en";
}

/** "Türkçe", "English" … in the reader's own language, falling back to the code. */
export function languageName(code: string, locale: string): string {
  try {
    return new Intl.DisplayNames([locale], { type: "language" }).of(code) ?? code;
  } catch {
    return code;
  }
}
