/**
 * @jest-environment node
 */
import { Linter } from 'eslint';

type Config = { files?: string[]; rules?: Linter.RulesRecord };
const config = jest.requireActual<Config[]>('../eslint.config.js');

/** How often the rules for these files report the code. */
function problems(code: string, files = 'src/**/*.{ts,tsx}'): number {
  const rules = config.find((c) => c.files?.[0] === files)?.rules;
  if (!rules) throw new Error(`No rules for ${files}`);
  return new Linter().verify(code, { rules }).length;
}

/** How often the start/end rule for app code reports a style. */
const reports = (style: string) => problems(`const isRTL = true; const style = { ${style} };`);

describe('the start/end layout rule', () => {
  it.each([
    "textAlign: 'left'",
    "textAlign: isRTL ? 'right' : 'left'",
    "'textAlign': isRTL ? 'right' : 'auto'",
    "alignSelf: isRTL && 'right'",
    "alignSelf: side === 'start' ? 'left' : 'auto'",
    "writingDirection: isRTL ? 'rtl' : 'ltr'",
    'marginLeft: 4',
    "'paddingRight': 4",
    'left: 0',
  ])('refuses %s', (style) => {
    expect(reports(style)).toBeGreaterThan(0);
  });

  it.each([
    "textAlign: 'center'",
    'marginStart: 4',
    "alignSelf: 'flex-end'",
    "side: 'left'",
    "textAlign: side === 'left' ? 'auto' : 'center'",
    "writingDirection: dir !== 'rtl' ? 'auto' : undefined",
  ])('allows %s', (style) => {
    expect(reports(style)).toBe(0);
  });
});

describe('the rule on flipping icons', () => {
  it.each([
    'const flip = { transform: [{ scaleX: -1 }] };',
    'const flip = { transform: [{ scaleX: isRTL ? -1 : 1 }] };',
    "const flip = { transform: 'scaleX(-1)' };",
  ])('refuses %s, except in icons.tsx', (code) => {
    expect(problems(code)).toBeGreaterThan(0);
    expect(problems(code, 'src/components/icons.tsx')).toBe(0);
  });

  it('leaves the other rules on in icons.tsx', () => {
    expect(problems('const style = { left: 0 };', 'src/components/icons.tsx')).toBe(1);
  });
});

describe('the rule on alerts', () => {
  it.each([
    "Alert.alert(t('failed'));",
    "Alert.alert(t('failed'), t('why'));",
    "Alert.alert(t('failed'), undefined, [{ text: t('ok') }]);",
  ])('refuses %s', (code) => {
    expect(problems(code)).toBe(1);
  });

  it.each([
    "Alert.alert(t('reset'), t('sure'), [{ text: t('ok') }]);",
    "showMessage(t('failed'));",
  ])('allows %s', (code) => {
    expect(problems(code)).toBe(0);
  });
});
