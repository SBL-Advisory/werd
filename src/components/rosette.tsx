import Svg, { Circle, Path } from 'react-native-svg';

import { useTheme } from '@/theme/theme-provider';

// Eight vesica petals around a gold centre: the Werd mark (docs/design/logos/a-rosette.svg).
const PETALS = [0, 45, 90, 135, 180, 225, 270, 315]
  .map((deg) => {
    const a = (deg * Math.PI) / 180;
    const x = (128 + 100 * Math.sin(a)).toFixed(2);
    const y = (128 - 100 * Math.cos(a)).toFixed(2);
    return `M128 128 A64 64 0 0 1 ${x} ${y} A64 64 0 0 1 128 128 Z`;
  })
  .join(' ');

export function Rosette({ size = 30 }: { size?: number }) {
  const { colors } = useTheme();
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 256 256"
      accessibilityElementsHidden
      importantForAccessibility="no"
    >
      <Path d={PETALS} fill={colors.accent} fillRule="evenodd" />
      <Circle cx={128} cy={128} r={9} fill={colors.gold} />
    </Svg>
  );
}
