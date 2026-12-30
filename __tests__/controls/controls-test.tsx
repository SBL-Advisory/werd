import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Alert, I18nManager, StyleSheet, type StyleProp } from 'react-native';

import { Button } from '@/components/button';
import { ColorPicker } from '@/components/color-picker';
import { IconButton } from '@/components/icon-button';
import { Icon, type IconName } from '@/components/icons';
import { LinkRow } from '@/components/link-row';
import { showMessage } from '@/components/show-message';
import { ToggleRow } from '@/components/toggle-row';
import { changePreferences } from '@/features/notifications/change-preferences';
import { useNotificationPreferences } from '@/features/notifications/use-notification-preferences';
import { readyI18n } from '@/i18n';
import { ar } from '@/i18n/ar';
import { en } from '@/i18n/en';
import { daysWords, timeWords } from '@/i18n/numbers';
import { APP_COLORS } from '@/theme/app-color';
import { light } from '@/theme/colors';
import { APP_PALETTES } from '@/theme/palettes';

jest.mock('@/features/notifications/change-preferences', () => ({ changePreferences: jest.fn() }));
jest.mock('@/features/notifications/platform', () => ({}));

type Node = ReturnType<typeof screen.getByText>;

const flat = (node: Node) =>
  (StyleSheet.flatten(node.props.style as StyleProp<object>) ?? {}) as Record<string, unknown>;
const all = (test: (node: Node) => boolean) => screen.container.queryAll(test);

afterEach(() => jest.restoreAllMocks());

describe('a message', () => {
  it.each([
    ['ar', ar],
    ['en', en],
  ] as const)('is not a title, and its button is named in %s', async (language, strings) => {
    await readyI18n(language);
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    showMessage(strings.widgets.manual);
    expect(alert.mock.calls).toEqual([
      [strings.app.name, strings.widgets.manual, [{ text: strings.common.ok }]],
    ]);
  });

  it('comes each time notification preferences cannot be saved', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    jest.mocked(changePreferences).mockResolvedValue(false);
    let update: ReturnType<typeof useNotificationPreferences>['update'];
    const Probe = () => {
      update = useNotificationPreferences().update;
      return null;
    };
    await render(<Probe />);
    for (const times of [1, 2]) {
      await act(async () => expect(await update((p) => p)).toBe(false));
      expect(alert).toHaveBeenCalledTimes(times);
    }
  });
});

describe('a switch', () => {
  const thumb = () => {
    const [view] = all((node) => node.type === 'AndroidSwitch');
    return view!.props.thumbTintColor;
  };

  it('has a thumb that stands out when it is off', async () => {
    await render(<ToggleRow label="Label" value={false} onChange={() => {}} />);
    expect(thumb()).toBe(light.muted);
    await screen.rerender(<ToggleRow label="Label" value onChange={() => {}} />);
    expect(thumb()).toBe(light.surface);
  });
});

it('draws an edge that is seen in dark mode around every swatch', async () => {
  await render(<ColorPicker label="Colour" value="cobalt" onChange={() => {}} />);
  for (const color of APP_COLORS) {
    const fill = APP_PALETTES[color].light.accent;
    const [swatch] = all((node) => flat(node).backgroundColor === fill);
    expect(flat(swatch!).borderColor).toBe(light.muted);
  }
});

it('keeps a button label of two lines centred and off the edges', async () => {
  await render(<Button label="Label" onPress={() => {}} />);
  expect(flat(screen.getByText('Label')).textAlign).toBe('center');
  expect(flat(screen.getByRole('button'))).toMatchObject({ paddingVertical: 8, minHeight: 48 });
});

it('shortens the value of a link row, not its label', async () => {
  await render(<LinkRow label="Label" value="Value" onPress={() => {}} />);
  const label = flat(screen.getByText('Label').parent!);
  expect(label.flex).toBeUndefined();
  expect(label.flexShrink).toBeUndefined();
  expect(label.maxWidth).toBe('60%');
  expect(flat(screen.getByText('Value').parent!)).toMatchObject({
    flexShrink: 1,
    marginStart: 'auto',
  });
});

describe('an icon', () => {
  const flips = () => all((node) => JSON.stringify(flat(node).transform ?? '').includes('scaleX'));

  it.each([
    ['chevronEnd', 1],
    ['chevronStart', 1],
    ['arrowEnd', 1],
    ['refresh', 0],
    ['check', 0],
  ] as [IconName, number][])('%s is turned %i times from right to left', async (name, times) => {
    jest.replaceProperty(I18nManager, 'isRTL', false);
    await render(<Icon name={name} color="#000000" />);
    expect(flips()).toHaveLength(0);
    // Drawn anew, as the direction of the app only changes when it is loaded again.
    await screen.unmount();
    jest.replaceProperty(I18nManager, 'isRTL', true);
    await render(<Icon name={name} color="#000000" />);
    expect(flips()).toHaveLength(times);
  });

  it('in a link row is turned once', async () => {
    jest.replaceProperty(I18nManager, 'isRTL', true);
    await render(<LinkRow label="Label" value="Value" onPress={() => {}} />);
    expect(flips()).toHaveLength(1);
  });

  it('button that is off cannot be pressed, and says so', async () => {
    const press = jest.fn();
    await render(<IconButton icon="close" label="Remove" disabled onPress={press} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Remove', disabled: true }));
    expect(press).not.toHaveBeenCalled();
  });
});

describe('words for screen readers', () => {
  it('spell out the half of the day in Arabic', () => {
    expect(timeWords('5:15 ص', 'ar')).toBe('5:15 صباحًا');
    expect(timeWords('5:15 م', 'ar')).toBe('5:15 مساءً');
    expect(timeWords('5:15 AM', 'en')).toBe('5:15 AM');
  });

  it('count days', () => {
    expect([1, 2, 3, 11].map((n) => daysWords(n, 'ar'))).toEqual([
      'يوم واحد',
      'يومين',
      '3 أيام',
      '11 يومًا',
    ]);
    expect([1, 2].map((n) => daysWords(n, 'en'))).toEqual(['1 day', '2 days']);
  });
});
