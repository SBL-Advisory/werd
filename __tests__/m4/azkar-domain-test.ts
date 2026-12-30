import {
  findNode,
  listItems,
  listProgress,
  libraryListId,
  nodeTitle,
} from '@/features/azkar/domain/lists';
import { suggestList } from '@/features/azkar/domain/suggestion';
import { displayParts, shareText, targetCount, textParts } from '@/features/azkar/domain/text';
import type { DailySchedule } from '@/features/prayer/domain/prayer-calculation';
import type { PrayerName } from '@/state/settings-types';
import { routeForNotification } from '@/features/notifications/domain/content';

import { fixtureBundle, zikr } from '../helpers/azkar-fixture';

describe('azkar text', () => {
  it('splits a zikr into parts that rejoin to the source', () => {
    const item = zikr('dorar-1');
    const parts = textParts(item);
    expect(parts.map((p) => p.kind)).toEqual(['label', 'wording', 'count']);
    const joined = item.segments.map((s) => item.arabic.slice(s.start, s.end)).join('');
    expect(joined).toBe(item.arabic);
    expect(parts[1]?.text).toBe('Wording of dorar-1.');
  });

  it('drops parts that are only spaces', () => {
    const item = zikr('dorar-1', {
      arabic: 'Wording   ',
      segments: [
        { kind: 'wording', start: 0, end: 7 },
        { kind: 'footnote', start: 7, end: 10 },
      ],
    });
    expect(textParts(item)).toEqual([{ kind: 'wording', text: 'Wording' }]);
  });

  it('leaves out the source item number when showing and sharing', () => {
    const item = zikr('dorar-1', {
      arabic: '5- Wording',
      segments: [
        { kind: 'label', start: 0, end: 3 },
        { kind: 'wording', start: 3, end: 10 },
      ],
      references: [],
    });
    expect(displayParts(item)).toEqual([{ kind: 'wording', text: 'Wording' }]);
    expect(shareText(item, 'en')).toBe('Wording');
    // Other labels stay.
    expect(displayParts(zikr('dorar-2')).map((p) => p.kind)).toEqual(['label', 'wording', 'count']);
  });

  it('counts once when the source gives no count', () => {
    expect(targetCount(zikr('dorar-1', { count: null }))).toBe(1);
    expect(targetCount(zikr('dorar-1', { count: 7 }))).toBe(7);
  });

  it('shares the text as supplied, then each reference named by its source', () => {
    const item = zikr('dorar-1', {
      references: [
        { source: 'dorar', sourceId: 'dorar-1', text: ' First ' },
        { source: 'hisn', sourceId: 'hisn-1-1', text: 'Second' },
      ],
    });
    expect(shareText(item, 'en')).toBe(`${item.arabic}\n\nDorar: First\n\nHisn al-Muslim: Second`);
    expect(shareText(item, 'ar')).toContain('حصن المسلم: Second');
  });
});

describe('azkar lists', () => {
  const bundle = fixtureBundle();
  const personal = { myWerd: ['dorar-3', 'dorar-1'], favorites: ['hisn-1-1'] };

  it('lists a daily collection in order and skips IDs the bundle no longer has', () => {
    expect(listItems(bundle, 'morning-evening', personal).map((i) => i.id)).toEqual([
      'dorar-1',
      'dorar-2',
    ]);
    expect(listItems(bundle, 'sleep', personal).map((i) => i.id)).toEqual(['dorar-3']);
  });

  it('lists My Werd in its own order, and favorites', () => {
    expect(listItems(bundle, 'my-werd', personal).map((i) => i.id)).toEqual(['dorar-3', 'dorar-1']);
    expect(listItems(bundle, 'favorites', personal).map((i) => i.id)).toEqual(['hisn-1-1']);
  });

  it('finds library sections at any depth and lists their azkar', () => {
    expect(findNode(bundle.library, 'sec-1')?.title).toBe('Section one');
    expect(findNode(bundle.library, 'missing')).toBeNull();
    expect(listItems(bundle, libraryListId('sec-1'), personal).map((i) => i.id)).toEqual([
      'dorar-3',
    ]);
    expect(listItems(bundle, 'library:missing', personal)).toEqual([]);
  });

  it('names the top library sections by their source', () => {
    const root = { id: 'hisn', title: 'hisn', itemIds: [], children: [] };
    expect(nodeTitle(root, 'en')).toBe('Hisn al-Muslim');
    expect(nodeTitle({ ...root, id: 'sec-1', title: 'Section one' }, 'ar')).toBe('Section one');
  });

  it('counts an item done only when it reaches its target', () => {
    const items = listItems(bundle, 'morning-evening', personal);
    expect(listProgress(items, {})).toEqual({ done: 0, total: 2 });
    expect(listProgress(items, { 'dorar-1': 2, 'dorar-2': 1 })).toEqual({ done: 1, total: 2 });
    expect(listProgress(items, { 'dorar-1': 3, 'dorar-2': 1 })).toEqual({ done: 2, total: 2 });
  });
});

describe('suggestList', () => {
  // A plain day in UTC: Fajr 05:00, Dhuhr 12:00, Asr 15:00, Maghrib 18:00, Isha 19:30.
  const at = (day: number, hour: number, minute = 0) =>
    new Date(Date.UTC(2026, 5, day, hour, minute));
  const schedule = (day: number): DailySchedule => {
    const times: [PrayerName, number, number][] = [
      ['fajr', 5, 0],
      ['sunrise', 6, 30],
      ['dhuhr', 12, 0],
      ['asr', 15, 0],
      ['maghrib', 18, 0],
      ['isha', 19, 30],
    ];
    return {
      date: { year: 2026, month: 6, day },
      times: times.map(([prayer, h, m]) => ({ prayer, time: at(day, h, m) })),
    };
  };
  const suggest = (hour: number, minute = 0) =>
    suggestList(at(10, hour, minute), [schedule(9), schedule(10), schedule(11)]);

  it.each([
    [3, 0, 'sleep'],
    [3, 30, 'waking'],
    [4, 59, 'waking'],
    [5, 0, 'afterPrayer'],
    [5, 39, 'afterPrayer'],
    [5, 40, 'morning'],
    [11, 59, 'morning'],
    [12, 10, 'afterPrayer'],
    [13, 0, null],
    [15, 39, 'afterPrayer'],
    [15, 40, 'evening'],
    [18, 5, 'afterPrayer'],
    [18, 40, 'evening'],
    [19, 30, 'afterPrayer'],
    [20, 9, 'afterPrayer'],
    [20, 10, 'sleep'],
    [23, 59, 'sleep'],
  ] as const)('at %i:%i suggests %s', (hour, minute, moment) => {
    expect(suggest(hour, minute)?.moment ?? null).toBe(moment);
  });

  it('suggests the waking azkar before tomorrow’s Fajr late at night', () => {
    // 04:00 on the 11th, still read against the 10th: the 11th's Fajr is near.
    expect(suggestList(at(11, 4), [schedule(9), schedule(10), schedule(11)])?.list).toBe('waking');
  });

  it('waits for an Isha that falls after midnight', () => {
    // Last night's Isha at 00:46 on the 10th, and Fajr so early that waking begins before it.
    const late = (day: number): DailySchedule => ({
      ...schedule(day),
      times: schedule(day).times.map(({ prayer, time }) => {
        if (prayer === 'isha') return { prayer, time: at(day + 1, 0, 46) };
        return { prayer, time: prayer === 'fajr' ? at(day, 2, 0) : time };
      }),
    });
    const night = (day: number, hour: number, minute: number) =>
      suggestList(at(day, hour, minute), [late(day - 1), late(day), late(day + 1)])?.moment;
    expect(night(9, 23, 59)).toBe('evening');
    expect(night(10, 0, 1)).toBe('evening');
    expect(night(10, 0, 45)).toBe('evening');
    expect(night(10, 0, 46)).toBe('afterPrayer');
    expect(night(10, 1, 25)).toBe('afterPrayer');
    expect(night(10, 1, 26)).toBe('waking');
    expect(night(10, 23, 30)).toBe('evening');
  });

  it('opens the right list for each moment', () => {
    expect(suggest(8)?.list).toBe('morning-evening');
    expect(suggest(16)?.list).toBe('morning-evening');
    expect(suggest(12, 5)?.list).toBe('after-prayer');
    expect(suggest(22)?.list).toBe('sleep');
  });
});

describe('routeForNotification', () => {
  it('opens the list a reminder is for, and the prayer times for a prayer alert', () => {
    expect(routeForNotification('reminder:morning:2026-06-10')).toBe(
      '/azkar/morning-evening?day=2026-06-10&part=morning',
    );
    expect(routeForNotification('reminder:evening:2026-06-10')).toBe(
      '/azkar/morning-evening?day=2026-06-10&part=evening',
    );
    expect(routeForNotification('reminder:sleep:2026-06-10')).toBe('/azkar/sleep');
    expect(routeForNotification('prayer:fajr:2026-06-10')).toBe('/prayer');
    expect(routeForNotification('test')).toBeNull();
  });
});
