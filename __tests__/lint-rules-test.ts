/**
 * @jest-environment node
 */
import { Linter } from 'eslint';

type Config = { files?: string[]; rules?: Linter.RulesRecord };
const config = jest.requireActual<Config[]>('../eslint.config.js');

/** How often the start/end rule for app code reports a style. */
function reports(style: string): number {
  const rule = config.find((c) => c.files?.[0]?.startsWith('src/'))?.rules;
  if (!rule) throw new Error('No rules for src/');
  return new Linter().verify(`const isRTL = true; const style = { ${style} };`, { rules: rule })
    .length;
}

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
