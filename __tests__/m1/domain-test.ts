/**
 * @jest-environment node
 */
import { CalculationMethod, HighLatitudeRule } from 'adhan';

import {
  CALCULATION_METHODS,
  HIGH_LATITUDE_RULES,
  suggestedMethod,
} from '@/features/prayer/domain/methods';
import { ar } from '@/i18n/ar';
import { en } from '@/i18n/en';
import { directionMismatch, isRtlLanguage } from '@/i18n/direction';
import { resolveScheme } from '@/theme/theme';

jest.mock('expo', () => ({ reloadAppAsync: jest.fn() }));
jest.mock('react-native', () => ({
  I18nManager: { isRTL: false, allowRTL: jest.fn(), forceRTL: jest.fn() },
}));

describe('calculation methods', () => {
  it('are all methods adhan provides', () => {
    for (const id of CALCULATION_METHODS) expect(typeof CalculationMethod[id]).toBe('function');
    for (const rule of HIGH_LATITUDE_RULES) expect(Object.keys(HighLatitudeRule)).toContain(rule);
  });

  it('have a name in both languages', () => {
    for (const id of CALCULATION_METHODS) {
      expect(ar.methods[id]).toBeTruthy();
      expect(en.methods[id]).toBeTruthy();
    }
  });

  it('suggest a regional method where one is set nationally, otherwise Muslim World League', () => {
    expect(suggestedMethod('SA')).toBe('UmmAlQura');
    expect(suggestedMethod('eg')).toBe('Egyptian');
    expect(suggestedMethod('FR')).toBe('MuslimWorldLeague');
    expect(suggestedMethod(null)).toBe('MuslimWorldLeague');
  });
});

describe('theme', () => {
  it('follows the device unless the user chose', () => {
    expect(resolveScheme('system', 'dark')).toBe('dark');
    expect(resolveScheme('system', null)).toBe('light');
    expect(resolveScheme('light', 'dark')).toBe('light');
  });
});

describe('direction', () => {
  it('is right to left for Arabic only', () => {
    expect(isRtlLanguage('ar')).toBe(true);
    expect(isRtlLanguage('en')).toBe(false);
    expect(directionMismatch('ar', false)).toBe(true);
    expect(directionMismatch('en', false)).toBe(false);
  });
});

describe('strings', () => {
  const strings = (o: object, prefix = ''): [key: string, text: string][] =>
    Object.entries(o).flatMap(([k, v]) =>
      typeof v === 'string' ? [[prefix + k, v]] : strings(v as object, `${prefix}${k}.`),
    );

  it('have the same keys in Arabic and English', () => {
    const keys = (o: object) => strings(o).map(([key]) => key);
    expect(keys(en).sort()).toEqual(keys(ar).sort());
  });

  it('leave degrees and percent signs to signedNumber, which keeps them on the right side', () => {
    expect(JSON.stringify(ar)).not.toMatch(/(\}\}|\d)\s?[°%]/);
  });

  it('have the same placeholders in Arabic and English', () => {
    const placeholders = (o: object) =>
      Object.fromEntries(
        strings(o).map(([key, text]) => [key, (text.match(/\{\{.*?\}\}/g) ?? []).sort()]),
      );
    expect(placeholders(en)).toEqual(placeholders(ar));
  });
});
