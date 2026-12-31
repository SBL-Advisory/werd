import type { Language } from '@/state/settings-types';

/**
 * Numbers in the interface use Arabic numerals (0-9) in both languages, never
 * Hindi numerals (the owner's choice). Converts any Hindi or Persian digits a
 * formatter produces, and the Arabic decimal and thousands separators.
 * For interface text only: religious text is shown exactly as in its source.
 */
export function arabicNumerals(text: string): string {
  return text
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\u066b/g, '.')
    .replace(/\u066c/g, ',');
}

/**
 * A number with the sign that belongs to it, such as "-1", "45°" or "100%", kept
 * together and in this order. Without the marks, the sign lands on the other
 * side of the number in a line of Arabic.
 */
export function signedNumber(text: string, language: Language): string {
  return language === 'ar' ? `\u2066${text}\u2069` : text;
}

/** An adjustment with its sign, such as "+2" or "-1", or "0". */
export function adjustmentText(value: number, language: Language): string {
  return signedNumber(value > 0 ? `+${value}` : String(value), language);
}

type Unit = 'day' | 'hour' | 'minute';

// Arabic counted nouns: 1 and 2 have their own forms, 3 to 10 take the plural,
// 11 and above take the singular. The form for 2 is the one that follows بعد (in, after)
// and زيادة (adding), as wherever a count of 2 is written.
const ARABIC_UNITS: Record<Unit, { one: string; two: string; few: string; many: string }> = {
  day: { one: 'يوم واحد', two: 'يومين', few: 'أيام', many: 'يومًا' },
  hour: { one: 'ساعة واحدة', two: 'ساعتين', few: 'ساعات', many: 'ساعة' },
  minute: { one: 'دقيقة واحدة', two: 'دقيقتين', few: 'دقائق', many: 'دقيقة' },
};

function arabicCount(n: number, unit: Unit): string {
  const forms = ARABIC_UNITS[unit];
  if (n === 1) return forms.one;
  if (n === 2) return forms.two;
  const noun = n % 100 >= 3 && n % 100 <= 10 ? forms.few : forms.many;
  return `${n} ${noun}`;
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

/** A number of days spelled out for screen readers, such as "2 days". */
export function daysWords(days: number, language: Language): string {
  return (language === 'ar' ? arabicCount : englishCount)(days, 'day');
}

/** A formatted time for screen readers: Arabic marks the half of the day with one letter, spelled out here. */
export function timeWords(time: string, language: Language): string {
  if (language !== 'ar') return time;
  return time.replace(/ص$/, 'صباحًا').replace(/م$/, 'مساءً');
}

/** The short hour and minute units, such as "h" and "min". */
export function durationUnits(language: Language): [hour: string, minute: string] {
  return language === 'ar' ? ['س', 'د'] : ['h', 'min'];
}

/** A short duration for display, such as "1 h 24 min". */
export function durationShort(hours: number, minutes: number, language: Language): string {
  const [h, m] = durationUnits(language);
  const text = hours > 0 ? `${hours} ${h} ${minutes} ${m}` : `${minutes} ${m}`;
  return text;
}
