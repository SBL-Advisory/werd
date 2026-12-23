import type { ReactNode } from 'react';
import type { ColorValue } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

// The five tab icons, drawn as a set on a 24 grid (docs/design/mock-green-ivory and,
// for the cog, docs/design/mock-subha).
// Each has an outline for the resting tab and a solid form for the selected one.

export type TabIconName = 'home' | 'prayer' | 'azkar' | 'qibla' | 'settings';

type Draw = (color: ColorValue, focused: boolean) => ReactNode;

const STROKE = 1.6;

/** One petal tip of the rosette for each eighth of a turn. */
const TIPS = [0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
  const a = (deg * Math.PI) / 180;
  return `${(12 + 9.6 * Math.sin(a)).toFixed(2)} ${(12 - 9.6 * Math.cos(a)).toFixed(2)}`;
});
const ARC = 'A6.14 6.14 0 0 1';
/** The eight petals, each drawn from the centre and back. */
const ROSETTE_SOLID = TIPS.map((tip) => `M12 12${ARC} ${tip}${ARC} 12 12Z`).join('');
/** The rosette's outer edge: from each notch between two petals, out to a tip and in again. */
const NOTCHES = [337.5, 22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5].map((deg) => {
  const a = (deg * Math.PI) / 180;
  return `${(12 + 5.93 * Math.sin(a)).toFixed(2)} ${(12 - 5.93 * Math.cos(a)).toFixed(2)}`;
});
const ROSETTE_OUTLINE =
  `M${NOTCHES[0]}` +
  TIPS.map((tip, i) => `${ARC} ${tip}${ARC} ${NOTCHES[(i + 1) % 8]}`).join('') +
  'Z';

const DOME = 'M5.5 20.5v-6c0-3.6 3.9-4.6 6.5-8.3 2.6 3.7 6.5 4.7 6.5 8.3v6';
const DOOR = 'M10 20.5v-3.3c0-1.3 1.1-1.7 2-2.9.9 1.2 2 1.6 2 2.9v3.3';
const CRESCENT = 'M13.03 1.7A1.9 1.9 0 1 0 13.03 4.9 1.6 1.6 0 1 1 13.03 1.7z';

/** Eleven beads on a ring, open at the bottom where the larger bead and tassel hang. */
const BEADS = [0, 30, 60, 90, 120, 150, 210, 240, 270, 300, 330].map((deg) => {
  const a = (deg * Math.PI) / 180;
  return { x: 12 + 6.4 * Math.sin(a), y: 9.9 - 6.4 * Math.cos(a) };
});

/** A cog of eight teeth: a point on the outer and inner radius by turns, each held for a short arc. */
const COG = (() => {
  const points: string[] = [];
  for (let tooth = 0; tooth < 8; tooth++) {
    for (const [offset, r] of [
      [-17, 7.1],
      [-10, 9.6],
      [10, 9.6],
      [17, 7.1],
    ] as const) {
      const a = ((tooth * 45 + offset) * Math.PI) / 180;
      points.push(`${(12 + r * Math.sin(a)).toFixed(2)} ${(12 - r * Math.cos(a)).toFixed(2)}`);
    }
  }
  return `M${points.join('L')}Z`;
})();
const COG_HOLE = 'M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6Z';

const DRAW: Record<TabIconName, Draw> = {
  home: (color, focused) =>
    focused ? (
      <Path d={ROSETTE_SOLID} fill={color} fillRule="evenodd" />
    ) : (
      <>
        <Path
          d={ROSETTE_OUTLINE}
          stroke={color}
          strokeWidth={STROKE}
          strokeLinejoin="miter"
          strokeMiterlimit={6}
        />
        <Circle cx={12} cy={12} r={1.3} fill={color} />
      </>
    ),
  prayer: (color, focused) => (
    <>
      {focused ? (
        <Path d={`${DOME}z${DOOR}z`} fill={color} fillRule="evenodd" />
      ) : (
        <>
          <Path d={DOME} stroke={color} strokeWidth={STROKE} strokeLinejoin="round" />
          <Path d={DOOR} stroke={color} strokeWidth={STROKE} strokeLinejoin="round" />
        </>
      )}
      <Path d="M3.5 20.5h17" stroke={color} strokeWidth={STROKE} strokeLinecap="round" />
      <Path d={CRESCENT} fill={color} />
    </>
  ),
  azkar: (color, focused) => (
    <>
      {BEADS.map(({ x, y }) => (
        <Circle key={`${x},${y}`} cx={x} cy={y} r={focused ? 1.4 : 1.05} fill={color} />
      ))}
      <Circle cx={12} cy={16.3} r={focused ? 1.9 : 1.5} fill={color} />
      <Path
        d="M12 17.8v2.2M10.4 22l1.6-2 1.6 2"
        stroke={color}
        strokeWidth={focused ? 1.9 : STROKE}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  qibla: (color, focused) =>
    focused ? (
      <Path
        d="M5.7 3.7h12.6a1.5 1.5 0 0 1 1.5 1.5v14.6a1.5 1.5 0 0 1-1.5 1.5H5.7a1.5 1.5 0 0 1-1.5-1.5V5.2a1.5 1.5 0 0 1 1.5-1.5zM4.2 8.6v2.3h15.6V8.6zM12.6 21.3h3.2v-5h-3.2z"
        fill={color}
        fillRule="evenodd"
      />
    ) : (
      <>
        <Rect x={5} y={4.5} width={14} height={16} rx={1.5} stroke={color} strokeWidth={STROKE} />
        <Rect x={5} y={8.5} width={14} height={2.6} fill={color} />
        <Path
          d="M12.9 20.5v-4.5h3v4.5"
          stroke={color}
          strokeWidth={STROKE}
          strokeLinejoin="round"
        />
      </>
    ),
  settings: (color, focused) =>
    focused ? (
      <Path d={`${COG}${COG_HOLE}`} fill={color} fillRule="evenodd" />
    ) : (
      <>
        <Path d={COG} stroke={color} strokeWidth={STROKE} strokeLinejoin="round" />
        <Circle cx={12} cy={12} r={3} stroke={color} strokeWidth={STROKE} />
      </>
    ),
};

export function TabIcon({
  name,
  color,
  focused,
  size = 22,
}: {
  name: TabIconName;
  color: ColorValue;
  focused: boolean;
  size?: number;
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
      {DRAW[name](color, focused)}
    </Svg>
  );
}
