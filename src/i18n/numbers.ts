import type { Language } from '@/state/settings-types';

const ARABIC_INDIC = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

/** Arabic text uses Arabic-Indic digits, as in the approved design. */
export function localDigits(text: string, language: Language): string {
  return language === 'ar' ? text.replace(/[0-9]/g, (d) => ARABIC_INDIC[Number(d)] ?? d) : text;
}

type Unit = 'hour' | 'minute';

// Arabic counted nouns: 1 and 2 have their own forms, 3 to 10 take the plural,
// 11 and above take the singular.
const ARABIC_UNITS: Record<Unit, { one: string; two: string; few: string; many: string }> = {
  hour: { one: 'ساعة واحدة', two: 'ساعتان', few: 'ساعات', many: 'ساعة' },
  minute: { one: 'دقيقة واحدة', two: 'دقيقتان', few: 'دقائق', many: 'دقيقة' },
};

function arabicCount(n: number, unit: Unit): string {
  const forms = ARABIC_UNITS[unit];
  if (n === 1) return forms.one;
  if (n === 2) return forms.two;
  const noun = n % 100 >= 3 && n % 100 <= 10 ? forms.few : forms.many;
  return `${localDigits(String(n), 'ar')} ${noun}`;
}

function englishCount(n: number, unit: Unit): string {
  return `${n} ${unit}${n === 1 ? '' : 's'}`;
}

/** A duration spelled out for screen readers, such as "2 hours and 5 minutes". */
export function durationWords(hours: number, minutes: number, language: Language): string {
  const count = language === 'ar' ? arabicCount : englishCount;
  const parts = [
    ...(hours > 0 ? [count(hours, 'hour')] : []),
    ...(minutes > 0 || hours === 0 ? [count(minutes, 'minute')] : []),
  ];
  return parts.join(language === 'ar' ? ' و' : ' and ');
}

/** A short duration for display, such as "1 h 24 min". */
export function durationShort(hours: number, minutes: number, language: Language): string {
  const [h, m] = language === 'ar' ? ['س', 'د'] : ['h', 'min'];
  const text = hours > 0 ? `${hours} ${h} ${minutes} ${m}` : `${minutes} ${m}`;
  return localDigits(text, language);
}
