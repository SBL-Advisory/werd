/**
 * @jest-environment node
 */
import { placeholderBundle } from '../../scripts/content/placeholder';
import { loadQuran } from '../../scripts/content/lib/quran';
import { validateBundle } from '../../scripts/content/lib/validate';

describe('committed Tanzil files', () => {
  it('load, match their recorded hashes and hold the whole Quran', () => {
    const quran = loadQuran();
    expect(quran.uthmani.size).toBe(6236);
    expect(quran.normalized.size).toBe(6236);
    expect(quran.surahs).toHaveLength(114);
    expect(quran.surahs.reduce((sum, s) => sum + s.ayahs, 0)).toBe(6236);
  });
});

describe('placeholder bundle', () => {
  it('is valid and marked as a placeholder', () => {
    const bundle = placeholderBundle();
    expect(bundle.placeholder).toBe(true);
    expect(validateBundle(bundle)).toEqual([]);
  });
});
