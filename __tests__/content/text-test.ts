/**
 * @jest-environment node
 */
// Tests use ordinary, non-religious Arabic sentences. No source text is used here.
import { isCountNote, parseCount } from '../../scripts/content/lib/counts';
import { normalizeArabic } from '../../scripts/content/lib/normalize';
import { assertSegmentsRejoin, segmentText, textOf } from '../../scripts/content/lib/segments';
import { containment, dice } from '../../scripts/content/lib/similarity';

describe('normalizeArabic', () => {
  it('drops diacritics, tatweel and punctuation, and unifies letter forms', () => {
    expect(normalizeArabic('ذَهَبَ  الوَلَـــدُ، إلى المَدرَسةِ!')).toBe('ذهب الولد الي المدرسه');
    expect(normalizeArabic('أحمد وإبراهيم وآمنة')).toBe('احمد وابراهيم وامنه');
    expect(normalizeArabic('مسؤول وقائم وءامن')).toBe('مسوول وقايم وامن');
  });

  it('removes digits and brackets', () => {
    expect(normalizeArabic('كتاب [12] (جديد) {3}')).toBe('كتاب جديد');
  });
});

describe('similarity', () => {
  it('scores identical strings 1 and unrelated strings low', () => {
    expect(dice('ذهب الولد', 'ذهب الولد')).toBe(1);
    expect(dice('ذهب الولد الي المدرسه', 'شرب القط الحليب')).toBeLessThan(0.3);
  });

  it('measures in-order word containment of the shorter text', () => {
    expect(containment('الولد الي المدرسه', 'ذهب الولد الي المدرسه صباحا')).toBe(1);
    expect(containment('المدرسه الولد', 'ذهب الولد الي المدرسه')).toBe(0.5);
  });
});

describe('counts', () => {
  it.each([
    ['(ثلاث مرات)', 3],
    ['(سَبعَ مَرَّاتٍ)', 7],
    ['(عشر مرات بعد العصر)', 10],
    ['(مِئةَ مَرَّةٍ)', 100],
    ['(مائة مرة)', 100],
    ['(ثلاثًا وثلاثين مرة)', 33],
    ['(مرتين)', 2],
    ['(مرة واحدة)', 1],
    ['(3 مرات)', 3],
  ])('reads %s as %i', (note, expected) => {
    expect(isCountNote(note)).toBe(true);
    expect(parseCount(note)).toBe(expected);
  });

  it('does not treat other notes as counts', () => {
    expect(isCountNote('(في الصباح)')).toBe(false);
    expect(parseCount('(كثيرا مرات)')).toBeNull();
  });
});

describe('segmentText', () => {
  const text = '3- ذهب الولد [12] الى المدرسة (ثلاث مرات)';

  it('marks the label, footnote and count, and keeps the rest as wording', () => {
    const segments = segmentText(text, { footnotes: true, label: true });
    expect(segments.map((s) => s.kind)).toEqual([
      'label',
      'wording',
      'footnote',
      'wording',
      'count',
    ]);
    expect(textOf(text, segments, 'count')).toBe('(ثلاث مرات)');
    expect(textOf(text, segments, 'label')).toBe('3- ');
  });

  it('produces ranges that rejoin to the exact original', () => {
    const segments = segmentText(text, { footnotes: true, label: true });
    expect(() => assertSegmentsRejoin(text, segments)).not.toThrow();
  });

  it('leaves double parentheses and non-count notes inside the wording', () => {
    const quoted = 'قال ((ذهب الولد)) (في الصباح)';
    const segments = segmentText(quoted, { footnotes: false, label: false });
    expect(segments).toEqual([{ kind: 'wording', start: 0, end: quoted.length }]);
  });

  it('rejects ranges with a gap or that do not reach the end', () => {
    expect(() => assertSegmentsRejoin('abcdef', [{ kind: 'wording', start: 0, end: 3 }])).toThrow();
    expect(() =>
      assertSegmentsRejoin('abcdef', [
        { kind: 'wording', start: 0, end: 2 },
        { kind: 'count', start: 3, end: 6 },
      ]),
    ).toThrow();
  });
});
