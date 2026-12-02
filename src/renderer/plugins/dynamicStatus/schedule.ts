/** Discord's custom status text limit. */
export const STATUS_MAX = 128;
/** Fastest rotation offered; each change is one settings write to Discord. */
export const MIN_INTERVAL = 10;

export type Rule = { from: number; to: number; text: string };

/** One status per non-empty line, at most 20. */
export function parseLines(text: unknown): string[] {
  if (typeof text !== "string") return [];
  return text.split(/\r?\n/).map((line) => line.trim().slice(0, STATUS_MAX)).filter(Boolean).slice(0, 20);
}

/** `HH:MM-HH:MM text` per line, minutes of the day. Lines that do not parse are skipped. */
export function parseRules(text: unknown): Rule[] {
  const rules: Rule[] = [];
  for (const line of parseLines(text)) {
    const match = /^(\d{1,2})[:.](\d{2})\s*-\s*(\d{1,2})[:.](\d{2})\s+(.+)$/.exec(line);
    if (!match) continue;
    const [h1, m1, h2, m2] = match.slice(1, 5).map(Number) as [number, number, number, number];
    if (h1 > 24 || h2 > 24 || m1 > 59 || m2 > 59) continue;
    rules.push({ from: (h1 % 24) * 60 + m1, to: (h2 % 24) * 60 + m2, text: (match[5] as string).trim() });
  }
  return rules;
}

/** The first rule covering `minute`; a range can run past midnight, equal ends mean all day. */
export function ruleAt(rules: Rule[], minute: number): Rule | undefined {
  return rules.find(({ from, to }) => (from === to ? true : from < to ? minute >= from && minute < to : minute >= from || minute < to));
}
