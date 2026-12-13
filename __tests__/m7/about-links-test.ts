import { PRIVACY_POLICY_URL, SOURCE_CODE_URL, SOURCES } from '@/features/about/links';
import { ar } from '@/i18n/ar';
import { en } from '@/i18n/en';

describe('about links', () => {
  it('are all https and distinct', () => {
    const urls = [PRIVACY_POLICY_URL, SOURCE_CODE_URL, ...SOURCES.map((s) => s.url)];
    for (const url of urls) expect(url).toMatch(/^https:\/\/[^\s]+$/);
    expect(new Set(urls).size).toBe(urls.length);
  });

  it('point the privacy policy at the file in this repository', () => {
    expect(PRIVACY_POLICY_URL).toBe(`${SOURCE_CODE_URL}/blob/main/docs/PRIVACY.md`);
  });

  it('name and describe every source in both languages', () => {
    for (const { key } of SOURCES) {
      for (const strings of [en, ar]) {
        expect(strings.about.sources[key].name.length).toBeGreaterThan(0);
        expect(strings.about.sources[key].detail.length).toBeGreaterThan(0);
      }
    }
  });
});
