import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Dimensions, StyleSheet, type StyleProp } from 'react-native';

import { SPEAK_PAUSE, Stepper } from '@/components/stepper';
import { readyI18n } from '@/i18n';
import { en } from '@/i18n/en';

type Node = ReturnType<typeof screen.getByText>;

const flat = (node: Node) =>
  (StyleSheet.flatten(node.props.style as StyleProp<object>) ?? {}) as Record<string, unknown>;
const button = (kind: 'increase' | 'decrease') =>
  screen.getByRole('button', { name: en.prayerSettings[kind].replace('{{name}}', 'Label') });
const plus = () => fireEvent.press(button('increase'));
const minus = () => fireEvent.press(button('decrease'));

/** Saves that wait until they are told how they went. */
function slowSaves() {
  const waiting: ((saved: boolean) => void)[] = [];
  const save = jest.fn((_: number) => new Promise<boolean>((resolve) => waiting.push(resolve)));
  const finish = (saved: boolean) => act(async () => waiting.shift()!(saved));
  return { save, finish };
}

// Each test has a setting of its own, as some never finish saving.
let setting = 0;
const stepper = (
  value: number,
  save: (value: number) => Promise<boolean>,
  max = 10,
  wrap = false,
) => (
  <Stepper
    id={`setting-${setting}`}
    label="Label"
    value={value}
    min={0}
    max={max}
    wrap={wrap}
    display={(n) => `${n} min`}
    spoken={(n) => `${n} minutes`}
    onChange={save}
  />
);

const initial = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
const setWindow = (width: number, fontScale: number) =>
  Dimensions.set({ ...initial, window: { ...initial.window, width, fontScale } });

beforeEach(async () => {
  setting++;
  await readyI18n('en');
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
  Dimensions.set(initial);
});

describe('taps while an earlier one is being saved', () => {
  it('all count and show at once, and are saved together', async () => {
    const { save, finish } = slowSaves();
    await render(stepper(0, save));
    for (let tap = 0; tap < 5; tap++) await plus();
    expect(screen.getByText('5 min')).toBeTruthy();
    expect(save.mock.calls).toEqual([[1]]);

    // The store changes just before the save is done. The number must not go back to 1.
    await screen.rerender(stepper(1, save));
    expect(screen.getByText('5 min')).toBeTruthy();
    await finish(true);
    expect(screen.getByText('5 min')).toBeTruthy();
    expect(save.mock.calls).toEqual([[1], [5]]);
    await screen.rerender(stepper(5, save));
    await finish(true);
    expect(screen.getByText('5 min')).toBeTruthy();
    expect(save).toHaveBeenCalledTimes(2);
  });

  it('count when they come before the screen is drawn again', async () => {
    const { save } = slowSaves();
    await render(stepper(0, save));
    const { onClick } = button('increase').props as { onClick(event: object): void };
    await act(async () => {
      for (let tap = 0; tap < 3; tap++) onClick({ stopPropagation: () => {} });
    });
    expect(screen.getByText('3 min')).toBeTruthy();
  });

  it('stop at the limits', async () => {
    const { save } = slowSaves();
    await render(stepper(0, save, 2));
    for (let tap = 0; tap < 4; tap++) await plus();
    expect(screen.getByText('2 min')).toBeTruthy();
    expect(button('increase').props.accessibilityState).toMatchObject({ disabled: true });
    for (let tap = 0; tap < 4; tap++) await minus();
    expect(screen.getByText('0 min')).toBeTruthy();
  });

  it('go round the limits where the values do', async () => {
    const { save, finish } = slowSaves();
    await render(stepper(1, save, 2, true));
    await plus();
    await plus();
    expect(screen.getByText('0 min')).toBeTruthy();
    await minus();
    expect(screen.getByText('2 min')).toBeTruthy();
    expect(button('increase').props.accessibilityState).toMatchObject({ disabled: false });
    await finish(true);
    expect(save.mock.calls).toEqual([[2]]);
  });

  it('go back to the saved number when a save fails', async () => {
    const { save, finish } = slowSaves();
    await render(stepper(0, save));
    for (let tap = 0; tap < 3; tap++) await plus();
    await screen.rerender(stepper(1, save));
    await finish(true);
    await finish(false);
    expect(screen.getByText('1 min')).toBeTruthy();
    expect(save).toHaveBeenCalledTimes(2);
    // The next tap starts from the number shown.
    await plus();
    expect(save).toHaveBeenLastCalledWith(2);
  });
});

it('goes on from the taps when the screen is left and opened again', async () => {
  const { save, finish } = slowSaves();
  await render(stepper(0, save));
  for (let tap = 0; tap < 5; tap++) await plus();
  await screen.unmount();
  await render(stepper(0, save));
  expect(screen.getByText('5 min')).toBeTruthy();
  await plus();
  expect(screen.getByText('6 min')).toBeTruthy();
  await finish(true);
  await screen.rerender(stepper(6, save));
  await finish(true);
  expect(save.mock.calls).toEqual([[1], [6]]);
  expect(screen.getByText('6 min')).toBeTruthy();
});

describe('a screen reader', () => {
  let announce: jest.SpyInstance;
  const wait = (ms: number) => act(async () => jest.advanceTimersByTime(ms));

  beforeEach(() => {
    jest.useFakeTimers();
    announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockReturnValue(undefined);
    // React Native's own test setup has replaced it already, so its calls outlive a test.
    announce.mockClear();
  });

  it('says the new value once after ten quick taps, in full words', async () => {
    await render(stepper(0, async () => new Promise(() => {})));
    for (let tap = 0; tap < 10; tap++) {
      await plus();
      await wait(SPEAK_PAUSE / 2);
    }
    expect(announce).not.toHaveBeenCalled();
    await wait(SPEAK_PAUSE);
    expect(announce.mock.calls).toEqual([['10 minutes']]);
  });

  it('says nothing about a value that did not change by a tap', async () => {
    await render(stepper(0, async () => true));
    await wait(SPEAK_PAUSE * 2);
    await screen.rerender(stepper(4, async () => true));
    await wait(SPEAK_PAUSE * 2);
    expect(announce).not.toHaveBeenCalled();
  });

  it('reads the name and the value in full words, and stops there once', async () => {
    await render(stepper(3, async () => true));
    expect(screen.getAllByLabelText(/3 minutes/)).toEqual([screen.getByText('3 min')]);
    expect(screen.getByText('3 min').props.accessibilityLabel).toBe('Label: 3 minutes');
  });
});

describe('the label', () => {
  /** Whether the label is in one row with the minus button. */
  const beside = () => {
    const box = screen.getByText('Label').parent!.parent!;
    return flat(box).flexDirection === 'row';
  };

  // The widths were worked out with the fonts of the app: see `fitsOneLine`.
  it.each([
    [360, 1, true],
    [411, 1, true],
    [411, 1.15, true],
    [800, 2, true],
    [320, 0.85, false],
    [320, 1, false],
    [360, 1.15, false],
    [360, 1.3, false],
    [411, 1.3, false],
    [411, 2, false],
  ])('on %i dp at %f times the text size is beside the value: %s', async (width, scale, row) => {
    setWindow(width, scale);
    await render(stepper(3, async () => true));
    expect(beside()).toBe(row);
  });

  it('does not move when the value changes', async () => {
    setWindow(360, 1);
    await render(stepper(0, async () => true));
    await screen.rerender(stepper(10, async () => true));
    expect(beside()).toBe(true);
  });

  it('leaves the buttons their size and lets the value give way', async () => {
    setWindow(320, 2);
    await render(stepper(3, async () => true));
    for (const kind of ['increase', 'decrease'] as const) {
      const style = flat(button(kind));
      expect(style).toMatchObject({ width: 48, height: 48 });
      expect(style.flexShrink).toBeUndefined();
    }
    expect(flat(screen.getByText('3 min').parent!).flex).toBe(1);
  });
});
