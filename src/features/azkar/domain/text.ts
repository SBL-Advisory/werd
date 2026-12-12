import type { Segment, Zikr } from './schema';

export type TextPart = { kind: Segment['kind']; text: string };

/**
 * The zikr's text in source order, split by the reviewed annotations: the
 * wording to recite, the count note, and the source's own labels and
 * footnotes. Joined in order, the parts are the source string exactly.
 */
export function textParts(zikr: Zikr): TextPart[] {
  return zikr.segments
    .map((s) => ({ kind: s.kind, text: zikr.arabic.slice(s.start, s.end).trim() }))
    .filter((p) => p.text.length > 0);
}

/** A label that is only the source's own item number, such as "5-". */
const NUMBERING = /^[0-9\u0660-\u0669]+\s*-$/;

/**
 * The parts shown to the reader. The source's item numbers are left out: they
 * count within the source's own section, so in a list drawn from several
 * sections they would read as gaps or repeats.
 */
export function displayParts(zikr: Zikr): TextPart[] {
  return textParts(zikr).filter((p) => !(p.kind === 'label' && NUMBERING.test(p.text)));
}

/** The source string without a leading item number, otherwise exactly as supplied. */
function withoutNumbering(zikr: Zikr): string {
  const first = zikr.segments[0];
  if (first?.kind === 'label' && NUMBERING.test(zikr.arabic.slice(first.start, first.end).trim())) {
    return zikr.arabic.slice(first.end).trim();
  }
  return zikr.arabic.trim();
}

/** How many times the zikr is said. One when the source gives no count. */
export function targetCount(zikr: Zikr): number {
  return zikr.count ?? 1;
}

const SOURCE_NAMES = {
  ar: { dorar: 'الدرر السنية', hisn: 'حصن المسلم' },
  en: { dorar: 'Dorar', hisn: 'Hisn al-Muslim' },
} as const;

export function sourceName(source: 'dorar' | 'hisn', language: 'ar' | 'en'): string {
  return SOURCE_NAMES[language][source];
}

/**
 * The text for copy and share: the zikr as supplied, without the source's item
 * number, then its references, each named by its source. Nothing is rewritten.
 */
export function shareText(zikr: Zikr, language: 'ar' | 'en'): string {
  const references = zikr.references.map(
    (r) => `${sourceName(r.source, language)}: ${r.text.trim()}`,
  );
  return [withoutNumbering(zikr), ...references].join('\n\n');
}
