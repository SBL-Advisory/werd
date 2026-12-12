export type Profile = { grams: Map<string, number>; size: number };

/** Character-bigram profile of a normalized string, spaces ignored. */
export function profile(text: string): Profile {
  const compact = text.replace(/\s+/g, '');
  const grams = new Map<string, number>();
  for (let i = 0; i < compact.length - 1; i++) {
    const gram = compact.slice(i, i + 2);
    grams.set(gram, (grams.get(gram) ?? 0) + 1);
  }
  return { grams, size: Math.max(0, compact.length - 1) };
}

/** Dice coefficient between two profiles, 0 to 1. */
export function diceOf(a: Profile, b: Profile): number {
  const total = a.size + b.size;
  if (total === 0) return 0;
  const [small, large] = a.grams.size <= b.grams.size ? [a, b] : [b, a];
  let shared = 0;
  for (const [gram, n] of small.grams) shared += Math.min(n, large.grams.get(gram) ?? 0);
  return (2 * shared) / total;
}

export function dice(a: string, b: string): number {
  return a === b ? 1 : diceOf(profile(a), profile(b));
}

/** Share of the shorter text's words that appear, in order, inside the longer text. */
export function containment(a: string, b: string): number {
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (short === '') return 0;
  if (long.includes(short)) return 1;
  const shortWords = short.split(' ');
  const longWords = long.split(' ');
  let j = 0;
  let found = 0;
  for (const word of shortWords) {
    const at = longWords.indexOf(word, j);
    if (at !== -1) {
      found++;
      j = at + 1;
    }
  }
  return found / shortWords.length;
}
