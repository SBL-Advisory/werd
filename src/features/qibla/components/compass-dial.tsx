import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';

import { useTheme } from '@/theme/theme-provider';
import { fonts } from '@/theme/typography';

type Props = {
  size: number;
  /** Where the top of the phone points, from true north; null while unknown (north drawn up). */
  heading: number | null;
  /** The Qibla bearing from true north. */
  bearing: number;
  aligned: boolean;
  label: string;
};

// Drawing units: the dial is drawn on a 320 by 320 square and scaled.
const C = 160;
const RING = 140;
const LETTER_RADIUS = 106;
const TICKS = Array.from({ length: 72 }, (_, i) => i * 5);

/**
 * A compass card that turns with the phone, so its north stays on true north,
 * with the Qibla marked on it. The pointer at the top is the phone's direction:
 * the Qibla mark under the pointer means the phone faces the Qibla.
 *
 * The letters are React Native text, laid out by the platform like the rest
 * of the interface.
 */
export function CompassDial({ size, heading, bearing, aligned, label }: Props) {
  const { colors } = useTheme();
  const accent = aligned ? colors.accent : colors.muted;

  return (
    <View
      style={{ width: size, height: size }}
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
    >
      <Svg width={size} height={size} viewBox="0 0 320 320" style={StyleSheet.absoluteFill}>
        <Circle
          cx={C}
          cy={C}
          r={RING + 12}
          fill={colors.surface}
          stroke={colors.line}
          strokeWidth={2}
        />
      </Svg>

      {/* Everything fixed to the earth turns together, against the phone's heading. */}
      <View style={[StyleSheet.absoluteFill, { transform: [{ rotate: `${-(heading ?? 0)}deg` }] }]}>
        <Card size={size} bearing={bearing} accent={accent} />
      </View>

      <Svg width={size} height={size} viewBox="0 0 320 320" style={StyleSheet.absoluteFill}>
        <Circle cx={C} cy={C} r={7} fill={accent} />
        <Path d={`M${C} 2 L${C - 11} 22 L${C + 11} 22 Z`} fill={accent} />
      </Svg>
    </View>
  );
}

/**
 * The turning card: ticks, letters and the Qibla mark. It does not depend on
 * the heading, so the many heading updates only change the rotation above.
 */
const Card = memo(function Card({
  size,
  bearing,
  accent,
}: {
  size: number;
  bearing: number;
  accent: string;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const scale = size / 320;
  const cardinal = [
    { angle: 0, text: t('qibla.north') },
    { angle: 90, text: t('qibla.east') },
    { angle: 180, text: t('qibla.south') },
    { angle: 270, text: t('qibla.west') },
  ];

  return (
    <>
      <Svg width={size} height={size} viewBox="0 0 320 320">
        {TICKS.map((angle) => (
          <Line
            key={angle}
            x1={C}
            y1={C - RING}
            x2={C}
            y2={C - RING + (angle % 30 === 0 ? 14 : 7)}
            stroke={angle === 0 ? colors.accent : colors.muted}
            strokeWidth={angle % 30 === 0 ? 2.5 : 1}
            rotation={angle}
            origin={`${C}, ${C}`}
          />
        ))}
        <G rotation={bearing} origin={`${C}, ${C}`}>
          <Line
            x1={C}
            y1={C}
            x2={C}
            y2={C - RING + 46}
            stroke={accent}
            strokeWidth={4}
            strokeLinecap="round"
          />
          <Rect x={C - 13} y={C - RING + 22} width={26} height={26} rx={3} fill={colors.ink} />
          <Rect x={C - 13} y={C - RING + 29} width={26} height={4} fill={colors.surface} />
        </G>
      </Svg>
      {cardinal.map(({ angle, text }) => (
        // Centred, moved out along the radius, then turned to its angle.
        <View
          key={angle}
          style={[
            styles.letterSlot,
            { transform: [{ rotate: `${angle}deg` }, { translateY: -LETTER_RADIUS * scale }] },
          ]}
        >
          <Text
            style={[
              styles.letter,
              { color: angle === 0 ? colors.accent : colors.ink, fontSize: 20 * scale },
            ]}
          >
            {text}
          </Text>
        </View>
      ))}
    </>
  );
});

const styles = StyleSheet.create({
  letterSlot: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    end: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  letter: { fontFamily: fonts.ui, fontWeight: '700', includeFontPadding: false },
});
