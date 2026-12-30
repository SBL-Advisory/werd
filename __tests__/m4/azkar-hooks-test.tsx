import { act, render } from '@testing-library/react-native';

import type { Database } from '@/db/types';
import { attachAzkarDatabase, useAzkar } from '@/features/azkar/azkar-store';
import { DAILY_LISTS } from '@/features/azkar/domain/lists';
import { roundAt } from '@/features/azkar/domain/rounds';
import { useAzkarDay, useListsProgress } from '@/features/azkar/use-azkar';
import { clockAt } from '@/features/azkar/use-rounds';
import { adhanProvider } from '@/features/prayer/domain/prayer-calculation';
import { useAzkarWidgetSync } from '@/features/widgets/use-widget-sync';
import { useSettings } from '@/state/settings-store';
import type { CalculationSettings, UserLocation } from '@/state/settings-types';

const mockSnapshot = jest.fn();
jest.mock('../../modules/werd-widgets', () => ({
  WerdWidgets: { setAzkarSnapshot: (json: string) => mockSnapshot(JSON.parse(json)) },
}));
jest.mock('@/features/azkar/content', () => {
  return jest.requireActual('../helpers/azkar-fixture').contentMock;
});

const CAIRO: UserLocation = {
  latitude: 30.0444,
  longitude: 31.2357,
  timeZone: 'Africa/Cairo',
  cityId: null,
  countryCode: 'EG',
  displayName: 'Cairo, Egypt',
  displayNameAr: null,
  source: 'manual',
};
const CALCULATION: CalculationSettings = {
  methodId: 'Egyptian',
  asrMethod: 'standard',
  highLatitudeRule: 'recommended',
  adjustmentsMinutes: {},
};

// Fajr in Cairo that day is at 5:05 and Asr at 14:36, two hours ahead of UTC.
const MORNING = new Date('2026-12-10T07:00:00Z');
const EVENING = new Date('2026-12-10T14:00:00Z');
const round = (list: string, now: Date) => roundAt(list, now, clockAt(now, CAIRO, CALCULATION));

const readable = {
  getAllAsync: async () => [],
  runAsync: async () => {},
} as unknown as Database;

/** Finishes both azkar of the made-up morning and evening list. */
const finish = (now: Date) => {
  const { count } = useAzkar.getState();
  for (let i = 0; i < 3; i++) count(round('morning-evening', now), 'dorar-1', 3);
  count(round('morning-evening', now), 'dorar-2', 1);
};

beforeEach(() => {
  mockSnapshot.mockReset();
  useSettings.setState({
    onboarded: true,
    language: 'en',
    location: CAIRO,
    calculation: CALCULATION,
  });
  attachAzkarDatabase({ ...readable });
  useAzkar.setState({ loaded: true, progress: {}, favorites: [], myWerd: [] });
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

it('renders the overview only when a zikr is finished', async () => {
  const seen: number[] = [];
  function Overview() {
    seen.push(useListsProgress(DAILY_LISTS, MORNING)['morning-evening']!.done);
    return null;
  }
  await render(<Overview />);
  const { count } = useAzkar.getState();
  const tap = () => act(async () => void count(round('morning-evening', MORNING), 'dorar-1', 3));
  await tap();
  await tap();
  expect(seen).toEqual([0]);
  await tap();
  expect(seen).toEqual([0, 1]);
});

it('shows the evening list as not begun after the morning was finished', async () => {
  const done: Record<string, number> = {};
  function Overview({ now }: { now: Date }) {
    done[now.toISOString()] = useListsProgress(DAILY_LISTS, now)['morning-evening']!.done;
    return null;
  }
  finish(MORNING);
  const { rerender } = await render(<Overview now={MORNING} />);
  await rerender(<Overview now={EVENING} />);
  expect(done).toEqual({ [MORNING.toISOString()]: 2, [EVENING.toISOString()]: 0 });
});

it('tries to read again the next minute, when it could not at the start', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  let broken = true;
  attachAzkarDatabase({
    ...readable,
    getAllAsync: async () => {
      if (broken) throw new Error('unreadable');
      return [];
    },
  });
  function Day({ now }: { now: Date }) {
    useAzkarDay(now);
    return null;
  }
  const { rerender } = await render(<Day now={MORNING} />);
  await act(async () => {});
  expect(useAzkar.getState().loaded).toBe(false);
  expect(warn).toHaveBeenCalledTimes(1);
  broken = false;
  await rerender(<Day now={new Date(MORNING.getTime() + 60_000)} />);
  await act(async () => {});
  expect(useAzkar.getState().loaded).toBe(true);
});

describe('the azkar widget', () => {
  function Widgets({ now }: { now: Date }) {
    useAzkarWidgetSync(now);
    return null;
  }
  const rounds = () =>
    mockSnapshot.mock.lastCall![0].lists.find((l: { id: string }) => l.id === 'morning-evening')
      .rounds;
  const asr = adhanProvider
    .daily(CAIRO, { year: 2026, month: 12, day: 10 }, CALCULATION)
    .times.find((t) => t.prayer === 'asr')!
    .time!.getTime();

  it('is told that the morning count ends at Asr', async () => {
    jest.useFakeTimers({ now: MORNING });
    await render(<Widgets now={MORNING} />);
    await act(async () => finish(MORNING));
    await act(async () => jest.advanceTimersByTimeAsync(2000));
    expect(rounds()).toEqual([expect.objectContaining({ until: asr, done: 2 })]);
  });

  it('knows the evening azkar that a reminder opened before Asr', async () => {
    jest.useFakeTimers({ now: MORNING });
    await render(<Widgets now={MORNING} />);
    await act(async () => finish(EVENING));
    await act(async () => jest.advanceTimersByTimeAsync(2000));
    expect(rounds()).toEqual([expect.objectContaining({ from: asr, done: 2 })]);
  });

  it('is not written again at every count', async () => {
    jest.useFakeTimers({ now: MORNING });
    await render(<Widgets now={MORNING} />);
    await act(async () => jest.advanceTimersByTimeAsync(2000));
    const before = mockSnapshot.mock.calls.length;
    await act(async () => void useAzkar.getState().count(round('sleep', MORNING), 'dorar-3', 3));
    await act(async () => jest.advanceTimersByTimeAsync(2000));
    expect(mockSnapshot).toHaveBeenCalledTimes(before);
  });
});
