import { existsSync, readFileSync, writeFileSync } from 'node:fs';

import { z } from 'zod';

import { HISN_IDS_PATH } from './paths';
import type { HisnRow } from './sources';

/**
 * The SHA-256 of the Arabic text behind every Hisn ID, retired rows included
 * (src/content/hisn-ids.json). Favourites, My Werd and the review decisions
 * name azkar by ID only, so an ID that starts to mean another text would move
 * them all without a word.
 */
export type HisnIds = Record<string, string>;

export type HisnIdCheck = {
  /** Texts found under another ID than the recorded one: a row was put in, taken out or moved. */
  moved: { from: string; to: string }[];
  /** Recorded IDs with no row left. */
  missing: string[];
  /** IDs whose text was edited in place. */
  changed: string[];
  /** IDs not recorded yet. */
  added: string[];
};

export function checkHisnIds(
  rows: Pick<HisnRow, 'id' | 'arabic'>[],
  retired: string[],
  recorded: HisnIds,
  hash: (text: string) => string,
): HisnIdCheck {
  const current = new Map(rows.map((r) => [r.id, hash(r.arabic)]));
  // Two IDs may hold the same text, so a text has moved only when an ID that
  // had it lost it and another ID, which did not have it, now does.
  const lostBy = new Map<string, string>();
  for (const [id, sha] of Object.entries(recorded)) {
    if (current.get(id) !== sha) lostBy.set(sha, id);
  }
  const moved: HisnIdCheck['moved'] = [];
  for (const [id, sha] of current) {
    const from = lostBy.get(sha);
    if (recorded[id] !== sha && from) moved.push({ from, to: id });
  }
  return {
    moved,
    missing: Object.keys(recorded).filter((id) => !current.has(id) && !retired.includes(id)),
    changed: [...current]
      .filter(([id, sha]) => recorded[id] && recorded[id] !== sha)
      .map(([id]) => id),
    added: [...current.keys()].filter((id) => !recorded[id]),
  };
}

export function readHisnIds(path = HISN_IDS_PATH): HisnIds {
  if (!existsSync(path)) return {};
  return z.record(z.string(), z.string().length(64)).parse(JSON.parse(readFileSync(path, 'utf8')));
}

/** Records the current texts. A retired ID keeps the hash of its last text. */
export function writeHisnIds(
  rows: Pick<HisnRow, 'id' | 'arabic'>[],
  recorded: HisnIds,
  hash: (text: string) => string,
  path = HISN_IDS_PATH,
): void {
  const ids = { ...recorded, ...Object.fromEntries(rows.map((r) => [r.id, hash(r.arabic)])) };
  writeFileSync(path, `${JSON.stringify(ids, null, 2)}\n`);
}
