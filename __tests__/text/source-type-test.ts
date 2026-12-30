import { AZKAR_TEXT_SIZES } from '@/features/azkar/components/zikr-card';
import { sourceType, wordingType } from '@/features/azkar/components/source-type';
import { type } from '@/theme/typography';

const SCALES = [0.85, 1, 1.15, 1.3, 1.5, 1.8, 2, 3.1];
const WIDTHS = [320, 360, 411, 800];
const ratio = (size: { fontSize: number; lineHeight: number }) => size.lineHeight / size.fontSize;

it('leaves the default size as designed', () => {
  expect(wordingType(24, 1, 360)).toEqual({ fontSize: 24, lineHeight: 46 });
  expect(sourceType('body', 1)).toEqual({ fontSize: 15, lineHeight: 24 });
  expect(sourceType('small', 1)).toEqual({ fontSize: 13, lineHeight: 20 });
  expect(sourceType('label', 1)).toEqual({ fontSize: 12, lineHeight: 18 });
});

describe.each(SCALES)('at %s times the system text size', (scale) => {
  it.each(WIDTHS)('keeps the lines of the wording apart on a window of %s', (width) => {
    for (const step of AZKAR_TEXT_SIZES) {
      const size = wordingType(step, scale, width);
      expect(ratio(size)).toBeGreaterThanOrEqual(ratio(type.zikr) - 1e-9);
      // Grows with the setting, up to the size at which the longest word (5.3 em) fills the line.
      expect(size.fontSize).toBeLessThanOrEqual(step * scale);
      if (size.fontSize < step * scale) {
        expect(size.fontSize).toBeGreaterThanOrEqual(step);
        expect(size.fontSize).toBeGreaterThan((Math.min(width, 680) - 66) / 5.5);
      }
      expect(size.fontSize * 5.3).toBeLessThanOrEqual(Math.max(width - 66, step * 5.3));
    }
  });

  it('grows the lines of the small texts with their letters', () => {
    for (const variant of ['body', 'small', 'label'] as const) {
      const size = sourceType(variant, scale);
      expect(size.fontSize).toBeCloseTo(type[variant].fontSize * scale);
      expect(ratio(size)).toBeCloseTo(ratio(type[variant]));
    }
  });
});
