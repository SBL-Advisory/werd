import { I18nManager, StyleSheet, View, type ColorValue } from 'react-native';
import Svg, { Path } from 'react-native-svg';

// Line icons from the design mocks (docs/design/mock-canvas and mock-subha). The
// tab bar's own icons are in tab-icons.tsx.
const PATHS = {
  azkar: 'M4 5h6a2 2 0 0 1 2 2v12H6a2 2 0 0 1-2-2zM20 5h-6a2 2 0 0 0-2 2v12h6a2 2 0 0 0 2-2z',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0',
  bellOff: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0M4 4l16 16',
  star: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z',
  copy: 'M9 9h10v11H9zM5 15V4h10',
  share: 'M12 15V4M8 8l4-4 4 4M5 13v6h14v-6',
  plus: 'M12 5v14M5 12h14',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  chevronDown: 'M6 9l6 6 6-6',
  chevronUp: 'M6 15l6-6 6 6',
  chevronEnd: 'M9 6l6 6-6 6',
  chevronStart: 'M15 6l-6 6 6 6',
  close: 'M6 6l12 12M18 6 6 18',
  refresh: 'M19 12a7 7 0 1 1-2.1-5M19 4v4h-4',
  undo: 'M8 5L4 9l4 4M4 9h10.5a5 5 0 0 1 0 10H8',
  library: 'M5 4h3v16H5zM10 4h3v16h-3zM15 5l3-.8 3.4 15.6-3 .8z',
  /** Two sliders, for settings that tune something. */
  sliders:
    'M4 8h8M16 8h4M14 6a2 2 0 1 0 0 4a2 2 0 1 0 0-4zM4 16h4M12 16h8M10 14a2 2 0 1 0 0 4a2 2 0 1 0 0-4z',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  info: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 11v6M12 7.5v.5',
  arrowEnd: 'M5 12h14M13 6l6 6-6 6',
} as const;

export type IconName = keyof typeof PATHS;

/** Drawn for left to right. `Icon` turns them around in a right-to-left layout. */
const ALONG_THE_LINE: readonly IconName[] = ['chevronEnd', 'chevronStart', 'arrowEnd', 'undo'];

export function Icon({
  name,
  color,
  size = 24,
  filled = false,
}: {
  name: IconName;
  color: ColorValue;
  size?: number;
  /** Fills the shape too, for a chosen state such as a favorite. */
  filled?: boolean;
}) {
  const icon = (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      accessibilityElementsHidden
      importantForAccessibility="no"
    >
      <Path
        d={PATHS[name]}
        fill={filled ? color : 'none'}
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
  const flipped = I18nManager.isRTL && ALONG_THE_LINE.includes(name);
  return flipped ? <View style={styles.flip}>{icon}</View> : icon;
}

const styles = StyleSheet.create({ flip: { transform: [{ scaleX: -1 }] } });
