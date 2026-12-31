import { fireEvent, render, screen } from '@testing-library/react-native';
import { Dimensions, StyleSheet } from 'react-native';

import { ZikrCard } from '@/features/azkar/components/zikr-card';
import type { Zikr } from '@/features/azkar/domain/schema';
import { ar } from '@/i18n/ar';
import { en } from '@/i18n/en';
import { readyI18n } from '@/i18n';
import { useSettings } from '@/state/settings-store';

import { zikr } from '../helpers/azkar-fixture';

const EVIDENCE = 'Evidence text';
const FIRST = /First reference/;
const SECOND = /Second reference/;

const both = zikr('dorar-1', {
  evidence: EVIDENCE,
  references: [
    { source: 'dorar', sourceId: 'dorar-1', text: 'First reference' },
    { source: 'hisn', sourceId: 'hisn-1-1', text: 'Second reference' },
  ],
});

async function show(...items: Zikr[]) {
  const nothing = () => {};
  await render(
    <>
      {items.map((item) => (
        <ZikrCard
          key={item.id}
          zikr={item}
          heading={`Heading of ${item.id}`}
          count={0}
          target={3}
          fontSize={24}
          favorite={false}
          inWerd={false}
          onCount={nothing}
          onFavorite={nothing}
          onWerd={nothing}
          onCopy={nothing}
          onShare={nothing}
        />
      ))}
    </>,
  );
}

describe.each([
  ['ar', ar],
  ['en', en],
] as const)('what the sources say about a zikr, in %s', (language, strings) => {
  const evidence = { name: strings.azkar.evidence };
  const references = { name: strings.azkar.references };

  beforeEach(async () => {
    useSettings.setState({ language });
    await readyI18n(language);
  });

  it('starts closed', async () => {
    await show(both);
    expect(screen.getByRole('button', { ...evidence, expanded: false })).toBeTruthy();
    expect(screen.getByRole('button', { ...references, expanded: false })).toBeTruthy();
    expect(screen.queryByText(EVIDENCE)).toBeNull();
    expect(screen.queryByText(FIRST)).toBeNull();
    expect(screen.queryByText(SECOND)).toBeNull();
  });

  it('opens and closes each part on its own', async () => {
    await show(both);

    await fireEvent.press(screen.getByRole('button', references));
    expect(screen.getByRole('button', { ...references, expanded: true })).toBeTruthy();
    expect(screen.getByText(FIRST)).toBeTruthy();
    expect(screen.getByText(SECOND)).toBeTruthy();
    expect(screen.queryByText(EVIDENCE)).toBeNull();

    await fireEvent.press(screen.getByRole('button', evidence));
    await fireEvent.press(screen.getByRole('button', references));
    expect(screen.getByText(EVIDENCE)).toBeTruthy();
    expect(screen.queryByText(FIRST)).toBeNull();
  });

  it('shows a toggle only for what the zikr has', async () => {
    await show(zikr('dorar-2'));
    expect(screen.queryByRole('button', evidence)).toBeNull();
    expect(screen.getByRole('button', references)).toBeTruthy();
  });

  it('shows no toggle when the sources say nothing', async () => {
    await show(zikr('dorar-3', { references: [] }));
    expect(screen.queryByRole('button', evidence)).toBeNull();
    expect(screen.queryByRole('button', references)).toBeNull();
  });

  it("opens and closes a part from TalkBack's menu of actions too", async () => {
    await show(both);
    const toggle = () => screen.getByRole('button', evidence);
    const act = (actionName: string) =>
      fireEvent(toggle(), 'accessibilityAction', { nativeEvent: { actionName } });
    expect(toggle().props.accessibilityActions).toEqual([
      { name: 'expand', label: strings.azkar.open },
    ]);
    await act('expand');
    expect(screen.getByText(EVIDENCE)).toBeTruthy();
    expect(toggle().props.accessibilityActions).toEqual([
      { name: 'collapse', label: strings.azkar.close },
    ]);
    await act('collapse');
    expect(screen.queryByText(EVIDENCE)).toBeNull();
  });

  it('leaves the other cards closed', async () => {
    await show(both, zikr('dorar-2'));
    await fireEvent.press(screen.getAllByRole('button', references)[0]!);
    expect(screen.getByText(FIRST)).toBeTruthy();
    expect(screen.queryByText(/Reference for dorar-2/)).toBeNull();
  });
});

describe('with large system text', () => {
  const styleOf = (text: string | RegExp) => StyleSheet.flatten(screen.getByText(text).props.style);

  beforeEach(async () => {
    useSettings.setState({ language: 'en' });
    await readyI18n('en');
  });

  // Left to Android, the letters grow by more than the lines and the lines run into each other.
  it('sizes the letters and the lines of every source text together', async () => {
    // The window that Jest's React Native preset stands in for.
    expect(Dimensions.get('window').fontScale).toBe(2);
    await show({ ...both, verses: [{ surah: 1, ayah: 1, text: 'Verse text' }] });
    await fireEvent.press(screen.getByRole('button', { name: en.azkar.evidence }));
    await fireEvent.press(screen.getByRole('button', { name: en.azkar.references }));

    const sizes: [string | RegExp, number, number][] = [
      [/^Wording of/, 48, 92],
      [/^Verse text/, 48, 92],
      [/Three times/, 26, 40],
      [EVIDENCE, 30, 48],
      [FIRST, 26, 40],
    ];
    for (const [text, fontSize, lineHeight] of sizes) {
      expect(screen.getByText(text).props.allowFontScaling).toBe(false);
      expect(screen.getByText(text).props.selectable).toBe(true);
      expect(styleOf(text)).toMatchObject({ fontSize, lineHeight });
    }
  });

  it('keeps the toggles above the texts they open, which reach up over them on iOS', async () => {
    await show(both);
    const toggles = screen.getByRole('button', { name: en.azkar.evidence }).parent!;
    expect(StyleSheet.flatten(toggles.props.style).zIndex).toBe(1);
  });
});
