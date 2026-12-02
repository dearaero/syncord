import { eld } from "eld/small";
import { isM2mLanguage } from "./languages";

/**
 * Guesses the source language of a chat message. Short messages ("Naber dostum")
 * score almost equally for several languages, so a language the user is known to
 * read or write wins when it is close to the top guess. The target language is
 * never a candidate otherwise: translating text into the language it is already in is the
 * failure that produced "by Naber Dostum".
 */
export function detect(text: string, to: string, hints: readonly string[]): { from: string; sure: boolean } {
  const result = eld.detect(text);
  // Clearly already in the target language: the caller shows it unchanged.
  if (result.language === to && result.isReliable()) return { from: to, sure: true };
  const scores = Object.entries(result.getScores() as Record<string, number>)
    .filter(([code]) => code !== to && isM2mLanguage(code))
    .sort((a, b) => b[1] - a[1]);
  const familiar = hints.filter((code) => code !== to && isM2mLanguage(code));
  const top = scores[0];
  if (!top) return { from: familiar[0] ?? (to === "en" ? "tr" : "en"), sure: false };
  const sure = top[0] === result.language && result.isReliable();
  const best = Object.fromEntries(scores);
  // A familiar language needs to be nearly as likely as the top guess when that guess is reliable.
  const near = sure ? 0.9 : 0.6;
  const pick = familiar.find((code) => (best[code] ?? 0) >= top[1] * near);
  return { from: pick ?? top[0], sure: sure && (!pick || pick === top[0]) };
}
