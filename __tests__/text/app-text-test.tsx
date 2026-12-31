import { act, render, screen } from '@testing-library/react-native';
import { Dimensions, Platform, StyleSheet, type StyleProp, type TextStyle } from 'react-native';

import { AppText } from '@/components/app-text';
import { LinkRow } from '@/components/link-row';
import { StartupError } from '@/components/startup-error';
import { Stepper } from '@/components/stepper';
import { readyI18n } from '@/i18n';
import { ar } from '@/i18n/ar';
import { light } from '@/theme/colors';
import { fonts, inkRoom, type, type TypeVariant } from '@/theme/typography';

type Node = ReturnType<typeof screen.getByTestId>;

const flat = (node: { props: Record<string, unknown> }) =>
  (StyleSheet.flatten(node.props.style as StyleProp<TextStyle>) ?? {}) as Record<string, unknown>;
const number = (value: unknown) => (typeof value === 'number' ? value : 0);

/** The nodes from the outermost to the one given. */
function path(node: Node): Node[] {
  return node.parent ? [...path(node.parent), node] : [node];
}

const initial = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
const setFontScale = (fontScale: number) =>
  Dimensions.set({ ...initial, window: { ...initial.window, fontScale } });

beforeAll(() => readyI18n);
beforeEach(() => setFontScale(1));
afterEach(() => {
  jest.restoreAllMocks();
  Dimensions.set(initial);
});

describe('on Android', () => {
  beforeEach(() => {
    jest.replaceProperty(Platform, 'OS', 'android');
  });

  it.each(Object.keys(type) as TypeVariant[])('does not cut the ink of %s', async (variant) => {
    await render(<AppText variant={variant}>Text</AppText>);
    expect(flat(screen.getByText('Text')).overflow).toBe('visible');
  });

  describe('selectable text', () => {
    const text = () => screen.getByTestId('text');

    beforeEach(async () => {
      await render(
        <AppText variant="zikr" selectable testID="text" nativeID="text" onLayout={() => {}}>
          Text
        </AppText>,
      );
    });

    // The clipboard keeps the colour of what is copied, so a clear one is pasted unseen.
    it('is selected from a text in its real colour', () => {
      expect(text().props.selectable).toBe(true);
      expect(flat(text()).color).toBe(light.ink);
      expect(flat(text()).opacity).toBeUndefined();
    });

    it('is seen in a copy that nothing cuts, touches or reads out', () => {
      // A query finds only what a screen reader does.
      expect(screen.getAllByText('Text').every((node) => path(node).includes(text()))).toBe(true);

      const texts = screen.getAllByText('Text', { includeHiddenElements: true });
      const under = texts.filter((node) => path(node).includes(text()));
      const copies = texts.filter((node) => !under.includes(node));

      expect(under).toEqual([text()]);
      expect(copies).toHaveLength(1);
      const copy = copies[0]!;
      expect(copy.props.selectable).toBeFalsy();
      expect(flat(copy)).toEqual(flat(text()));
      expect(flat(copy).overflow).toBe('visible');
      for (const own of ['testID', 'nativeID', 'onLayout']) {
        expect(copy.props[own]).toBeUndefined();
      }

      const layer = copy.parent!;
      expect(layer.props.pointerEvents ?? flat(layer).pointerEvents).toBe('none');
      expect(layer.props.importantForAccessibility).toBe('no-hide-descendants');
      expect(flat(layer)).toMatchObject({ position: 'absolute', top: 0, bottom: 0 });
      expect(flat(layer).overflow).toBeUndefined();
    });
  });
});

describe('on iOS', () => {
  beforeEach(() => {
    jest.replaceProperty(Platform, 'OS', 'ios');
  });

  it('gives a text a view larger than its lines, and moves nothing', async () => {
    setFontScale(2);
    await render(
      <AppText variant="small" selectable style={{ paddingVertical: 28, marginTop: 16 }}>
        Text
      </AppText>,
    );
    const style = flat(screen.getByText('Text'));
    expect(screen.getByText('Text').props.selectable).toBe(true);
    const outer = (side: string) =>
      number(style[`padding${side}`]) + number(style[`margin${side}`]);
    expect(outer('Top')).toBe(28 + 16);
    expect(outer('Bottom')).toBe(28);
    expect(outer('Start')).toBe(0);
    expect(outer('End')).toBe(0);
    // 13 points at twice the size.
    expect(number(style.paddingTop) - 28).toBeGreaterThanOrEqual(26 * 0.4);
  });

  it('follows the system text size while the app runs', async () => {
    await render(<AppText>Text</AppText>);
    expect(flat(screen.getByText('Text'))).toMatchObject(inkRoom(type.body, 1));
    await act(async () => setFontScale(3));
    expect(flat(screen.getByText('Text'))).toMatchObject(inkRoom(type.body, 3));
  });

  it.each([
    ['a limit on the size', { maxFontSizeMultiplier: 1.2 }, 1.2],
    ['a limit that is none', { maxFontSizeMultiplier: 0 }, 3],
    ['a size that does not change', { allowFontScaling: false }, 1],
  ])('scales as the text does with %s', async (_, props, scale) => {
    setFontScale(3);
    await render(<AppText {...props}>Text</AppText>);
    expect(flat(screen.getByText('Text'))).toMatchObject(inkRoom(type.body, scale));
  });

  it('gives the error page, which is outside the theme, the same room', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await render(<StartupError error={new Error('Broken')} />);
    expect(flat(screen.getByText(ar.startup.title))).toMatchObject(inkRoom(type.title, 1));
  });

  it('leaves a text the width it was given', async () => {
    await render(
      <Stepper
        id="test"
        label="Label"
        value={1}
        min={0}
        max={2}
        display={() => 'Value'}
        onChange={async () => true}
      />,
    );
    const style = flat(screen.getByText('Value'));
    const sides = ['Start', 'End'].reduce((sum, side) => sum + number(style[`padding${side}`]), 0);
    expect(sides).toBeGreaterThan(0);
    expect(number(style.minWidth) - sides).toBe(72);
  });

  it('keeps a width limit in percent off the text', async () => {
    await render(<LinkRow label="Label" value="Value" onPress={() => {}} />);
    expect(flat(screen.getByText('Value')).maxWidth).toBeUndefined();
    const limited = path(screen.getByText('Value')).filter((n) => flat(n).maxWidth === '75%');
    expect(limited).toHaveLength(1);
  });
});

// Ascent and descent as the font files state them, and the furthest ink above and below the baseline
// of any word of the azkar bundle (Amiri, Readex Pro) or the Arabic strings (all three), in em.
const FONTS = {
  [fonts.text]: { ascent: 1.124, descent: 0.634, up: 1.82, down: 1.02 },
  [fonts.ui]: { ascent: 1, descent: 0.25, up: 1.33, down: 0.78 },
  [fonts.heading]: { ascent: 1.1, descent: 0.4, up: 1.43, down: 0.49 },
};

it.each(Object.entries(type))('leaves room for the furthest ink of %s', (_, style) => {
  const font = FONTS[style.fontFamily]!;
  const lead = (style.lineHeight / style.fontSize - font.ascent - font.descent) / 2;
  const room = inkRoom(style, 1);
  expect(room.paddingTop).toBeGreaterThanOrEqual((font.up - font.ascent - lead) * style.fontSize);
  expect(room.paddingBottom).toBeGreaterThanOrEqual(
    (font.down - font.descent - lead) * style.fontSize,
  );
});
