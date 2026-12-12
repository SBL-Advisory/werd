import { containment, diceOf, profile, type Profile } from './similarity';

export type MatchKind = 'exact' | 'near' | 'containment' | 'uncertain' | 'none';

export type Candidate = { id: string; key: string };

export type Match = {
  id: string;
  kind: MatchKind;
  /** Best candidate, absent when kind is none. */
  otherId?: string;
  dice: number;
  containment: number;
  /** True when each side is the other's best candidate. */
  mutual: boolean;
};

export const THRESHOLDS = {
  near: 0.9,
  containment: 0.9,
  containmentMinWords: 3,
  uncertainDice: 0.6,
  uncertainContainment: 0.7,
} as const;

export function classifyPair(
  a: string,
  b: string,
  d: number,
): Omit<Match, 'id' | 'otherId' | 'mutual'> {
  if (a === b) return { kind: 'exact', dice: 1, containment: 1 };
  const c = containment(a, b);
  const shorterWords = Math.min(a.split(' ').length, b.split(' ').length);
  if (d >= THRESHOLDS.near) return { kind: 'near', dice: d, containment: c };
  if (c >= THRESHOLDS.containment && shorterWords >= THRESHOLDS.containmentMinWords) {
    return { kind: 'containment', dice: d, containment: c };
  }
  if (d >= THRESHOLDS.uncertainDice || c >= THRESHOLDS.uncertainContainment) {
    return { kind: 'uncertain', dice: d, containment: c };
  }
  return { kind: 'none', dice: d, containment: c };
}

type Profiled = Candidate & { profile: Profile };

function withProfiles(list: Candidate[]): Profiled[] {
  return list.map((c) => ({ ...c, profile: profile(c.key) }));
}

function best(item: Profiled, pool: Profiled[]): { other?: Profiled; dice: number } {
  let other: Profiled | undefined;
  let top = -1;
  for (const candidate of pool) {
    if (candidate.id === item.id || candidate.key === '') continue;
    const d = candidate.key === item.key ? 1 : diceOf(item.profile, candidate.profile);
    if (d > top) {
      top = d;
      other = candidate;
    }
  }
  return { other, dice: Math.max(top, 0) };
}

/** Finds each left item's best right candidate and grades the pair. */
export function matchAll(left: Candidate[], right: Candidate[]): Match[] {
  const l = withProfiles(left);
  const r = withProfiles(right);
  const bestOfRight = new Map<string, string | undefined>();
  for (const item of r) bestOfRight.set(item.id, best(item, l).other?.id);

  return l.map((item) => {
    const { other, dice } = best(item, r);
    if (!other || item.key === '') {
      return { id: item.id, kind: 'none', dice: 0, containment: 0, mutual: false };
    }
    const graded = classifyPair(item.key, other.key, dice);
    return {
      id: item.id,
      otherId: graded.kind === 'none' ? undefined : other.id,
      ...graded,
      mutual: bestOfRight.get(other.id) === item.id,
    };
  });
}

export type Pair = { a: string; b: string; dice: number };

/** Pairs inside one list whose keys are equal (exact) or close (near). */
export function duplicatePairs(list: Candidate[]): { exact: Pair[]; near: Pair[] } {
  const p = withProfiles(list.filter((c) => c.key !== ''));
  const exact: Pair[] = [];
  const near: Pair[] = [];
  for (let i = 0; i < p.length; i++) {
    for (let j = i + 1; j < p.length; j++) {
      const a = p[i]!;
      const b = p[j]!;
      if (a.key === b.key) {
        exact.push({ a: a.id, b: b.id, dice: 1 });
        continue;
      }
      // Cheap length bound: Dice cannot reach the threshold when sizes differ too much.
      const sizes = [a.profile.size, b.profile.size].sort((x, y) => x - y) as [number, number];
      if ((2 * sizes[0]) / (sizes[0] + sizes[1]) < THRESHOLDS.near) continue;
      const d = diceOf(a.profile, b.profile);
      if (d >= THRESHOLDS.near) near.push({ a: a.id, b: b.id, dice: d });
    }
  }
  return { exact, near };
}
