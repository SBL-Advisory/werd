import type { ColorValue } from 'react-native';
import Svg, { Path } from 'react-native-svg';

// Line icons from the design mock (docs/design/mock-canvas/Home.dc.html).
const PATHS = {
  home: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z',
  prayer: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4l3 2',
  azkar: 'M4 5h6a2 2 0 0 1 2 2v12H6a2 2 0 0 1-2-2zM20 5h-6a2 2 0 0 0-2 2v12h6a2 2 0 0 0 2-2z',
  qibla: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM15 9l-2 4-4 2 2-4z',
  settings:
    'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0',
  bellOff: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0M4 4l16 16',
  star: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z',
  copy: 'M9 9h10v11H9zM5 15V4h10',
  share: 'M12 15V4M8 8l4-4 4 4M5 13v6h14v-6',
  plus: 'M12 5v14M5 12h14',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  chevronDown: 'M6 9l6 6 6-6',
  chevronUp: 'M6 15l6-6 6 6',
  /** Points right; flip it in right-to-left layouts. */
  chevronEnd: 'M9 6l6 6-6 6',
  /** Points left; flip it in right-to-left layouts. */
  chevronStart: 'M15 6l-6 6 6 6',
  close: 'M6 6l12 12M18 6 6 18',
  refresh: 'M19 12a7 7 0 1 1-2.1-5M19 4v4h-4',
  library: 'M5 4h3v16H5zM10 4h3v16h-3zM15 5l3-.8 3.4 15.6-3 .8z',
} as const;

export type IconName = keyof typeof PATHS;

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
  return (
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
}
