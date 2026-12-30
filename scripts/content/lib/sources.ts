import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { parse } from 'csv-parse/sync';

import { SOURCE_FILES, contentDir } from './paths';

export type HisnRow = {
  /**
   * Stable ID: hisn-<chapter>-<position in chapter, from 1>. It is saved on the
   * phones, so a row never changes place: see "Changing the sources" in
   * docs/CONTENT_SOURCES.md. checkHisnIds stops the build when one did.
   */
  id: string;
  /** 1-based position in the file. The source's own # column repeats 75, so it is not used. */
  position: number;
  sourceNumber: string;
  chapter: number;
  chapterEnglish: string;
  chapterArabic: string;
  arabic: string;
  english: string;
  reference: string;
};

export type DorarRow = {
  /** Stable ID: dorar-<row_id>. */
  id: string;
  rowId: number;
  pageId: number;
  chapter: string;
  section: string;
  subsection: string;
  topic: string;
  itemNo: string;
  title: string;
  text: string;
  references: string;
  referencesCount: number;
  sourceUrl: string;
};

export type LoadedSource<T> = { file: string; sha256: string; rows: T[] };

export type LoadedHisn = LoadedSource<HisnRow> & {
  /** IDs of rows taken out: their Arabic is empty, and they only keep their place. */
  retired: string[];
};

export function sha256(data: string | Buffer): string {
  return createHash('sha256').update(data).digest('hex');
}

/** Parses sha256sum output: "<hash> *<path>" or "<hash>  <path>" per line. */
export function parseSums(sums: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const line of sums.split(/\r?\n/)) {
    const match = /^([0-9a-f]{64}) [ *](.+)$/.exec(line.trim());
    if (match?.[1] && match[2]) map.set(match[2], match[1]);
  }
  return map;
}

/** Reads sources/SHA256SUMS from the content repo. */
export function expectedHashes(dir = contentDir()): Map<string, string> {
  return parseSums(readFileSync(path.join(dir, 'sources', 'SHA256SUMS'), 'utf8'));
}

function readVerified(relative: string, dir: string): { raw: Buffer; sha256: string } {
  const raw = readFileSync(path.join(dir, relative));
  const actual = sha256(raw);
  const expected = expectedHashes(dir).get(relative);
  if (!expected) throw new Error(`${relative} is not listed in sources/SHA256SUMS`);
  if (actual !== expected) {
    throw new Error(`${relative} does not match sources/SHA256SUMS (got ${actual})`);
  }
  return { raw, sha256: actual };
}

function parseCsv(raw: Buffer): Record<string, string>[] {
  return parse(raw, { bom: true, columns: true, skip_empty_lines: true, relax_quotes: false });
}

function requireColumns(rows: Record<string, string>[], columns: string[], file: string): void {
  const first = rows[0];
  if (!first) throw new Error(`${file} has no data rows`);
  const missing = columns.filter((c) => !(c in first));
  if (missing.length > 0) throw new Error(`${file} is missing columns: ${missing.join(', ')}`);
}

export function parseHisn(records: Record<string, string>[]): HisnRow[] {
  const perChapter = new Map<number, number>();
  return records.map((r, index) => {
    const chapter = Number(r['Category number']);
    if (!Number.isInteger(chapter)) throw new Error(`Hisn row ${index + 1} has no chapter number`);
    const inChapter = (perChapter.get(chapter) ?? 0) + 1;
    perChapter.set(chapter, inChapter);
    return {
      id: `hisn-${chapter}-${inChapter}`,
      position: index + 1,
      sourceNumber: r['#'] ?? '',
      chapter,
      chapterEnglish: r['Category (English)'] ?? '',
      chapterArabic: r['Category (Arabic)'] ?? '',
      arabic: r['Arabic'] ?? '',
      english: r['English'] ?? '',
      reference: r['Reference'] ?? '',
    };
  });
}

/** Sets apart the rows that were taken out and only keep their place in the chapter. */
export function splitRetired(all: HisnRow[]): { rows: HisnRow[]; retired: string[] } {
  const isRetired = (r: HisnRow) => r.arabic.trim() === '';
  return {
    rows: all.filter((r) => !isRetired(r)),
    retired: all.filter(isRetired).map((r) => r.id),
  };
}

export function parseDorar(records: Record<string, string>[]): DorarRow[] {
  return records.map((r, index) => {
    const rowId = Number(r['row_id']);
    if (!Number.isInteger(rowId)) throw new Error(`Dorar row ${index + 1} has no row_id`);
    return {
      id: `dorar-${rowId}`,
      rowId,
      pageId: Number(r['page_id']),
      chapter: r['chapter_bab'] ?? '',
      section: r['section_fasl'] ?? '',
      subsection: r['subsection'] ?? '',
      topic: r['topic'] ?? '',
      itemNo: r['item_no'] ?? '',
      title: r['zikr_title'] ?? '',
      text: r['text'] ?? '',
      references: r['references'] ?? '',
      referencesCount: Number(r['references_count'] ?? 0),
      sourceUrl: r['source_url'] ?? '',
    };
  });
}

export function loadHisn(dir = contentDir()): LoadedHisn {
  const { raw, sha256: hash } = readVerified(SOURCE_FILES.hisn, dir);
  const records = parseCsv(raw);
  requireColumns(records, ['#', 'Category number', 'Arabic', 'English', 'Reference'], 'Hisn');
  return { file: SOURCE_FILES.hisn, sha256: hash, ...splitRetired(parseHisn(records)) };
}

export function loadDorar(dir = contentDir()): LoadedSource<DorarRow> {
  const { raw, sha256: hash } = readVerified(SOURCE_FILES.dorar, dir);
  const records = parseCsv(raw);
  requireColumns(records, ['row_id', 'page_id', 'zikr_title', 'text', 'references'], 'Dorar');
  const rows = parseDorar(records);
  const ids = new Set(rows.map((r) => r.rowId));
  if (ids.size !== rows.length) throw new Error('Dorar row_id values are not unique');
  return { file: SOURCE_FILES.dorar, sha256: hash, rows };
}
