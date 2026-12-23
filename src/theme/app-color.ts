// The colours a user can choose for Werd. One choice covers the app, the home
// screen widgets and the notification icon.

export const APP_COLORS = [
  'cobalt',
  'green',
  'teal',
  'ocean',
  'indigo',
  'plum',
  'maroon',
  'terracotta',
  'bronze',
  'olive',
  'slate',
] as const;

export type AppColor = (typeof APP_COLORS)[number];

export const DEFAULT_APP_COLOR: AppColor = 'cobalt';

export function isAppColor(value: unknown): value is AppColor {
  return typeof value === 'string' && (APP_COLORS as readonly string[]).includes(value);
}

/** The saved colour, or the default for one this version does not know. */
export function knownAppColor(value: unknown): AppColor {
  return isAppColor(value) ? value : DEFAULT_APP_COLOR;
}
