import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';

import { AppText } from '@/components/app-text';
import { useTheme } from '@/theme/theme-provider';
import { fonts } from '@/theme/typography';

import { signedDegrees } from '../domain/qibla';

type Props = {
  size: number;
  /**
   * Where the top of the screen points, from true north. Null while unknown: the
   * ring is then dimmed, with north drawn up and no pointer.
   */
  heading: number | null;
  /** The Qibla bearing from true north. */
  bearing: number;
  /** The bearing as written in the middle of the dial, such as "136°". */
  degrees: string;
  aligned: boolean;
  label: string;
};

// Drawing units: the dial is drawn on a 320 by 320 square and scaled.
const C = 160;
const RING = 128;
const BEAD = 17;
const HUB = 56;
/** A small bead every 5 degrees, except under the four lettered beads. */
const SEEDS = Array.from({ length: 72 }, (_, i) => i * 5).filter((angle) => angle % 90 !== 0);
/** A lettered bead this close to the Qibla bead gives way to it. */
const CLEAR_DEGREES = 17;

/**
 * A compass as a ring of beads that turns with the phone, so its north stays
 * on true north, with the Qibla as the live bead on it. The pointer at
 * the top is the phone's direction: the Qibla bead under the pointer means
 * the phone faces the Qibla.
 *
 * The letters are React Native text, laid out by the platform like the rest
 * of the interface.
 */
export function CompassDial({ size, heading, bearing, degrees, aligned, label }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const scale = size / 320;

  return (
    <View
      style={{ width: size, height: size }}
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
    >
      {/* Everything fixed to the earth turns together, against the phone's heading. */}
      <View
        style={[
          StyleSheet.absoluteFill,
          { transform: [{ rotate: `${-(heading ?? 0)}deg` }] },
          heading === null ? styles.still : null,
        ]}
      >
        <Card size={size} bearing={bearing} aligned={aligned} />
      </View>

      <Svg width={size} height={size} viewBox="0 0 320 320" style={StyleSheet.absoluteFill}>
        <Circle
          cx={C}
          cy={C}
          r={HUB}
          fill={colors.surface}
          stroke={colors.line}
          strokeWidth={1.5}
        />
        {heading === null ? null : (
          <Path
            d={`M${C - 9} 0 L${C + 9} 0 L${C} 13 Z`}
            fill={aligned ? colors.bead : colors.muted}
          />
        )}
      </Svg>

      <View style={styles.slot}>
        <Text
          allowFontScaling={false}
          style={[styles.degrees, { color: colors.ink, fontSize: 34 * scale }]}
        >
          {degrees}
        </Text>
        <AppText variant="label" color="muted" allowFontScaling={false}>
          {t('qibla.fromNorth')}
        </AppText>
      </View>
    </View>
  );
}

/**
 * The turning card: the ring of beads, the letters and the Qibla bead. It does
 * not depend on the heading, so the many heading updates only change the
 * rotation above.
 */
const Card = memo(function Card({
  size,
  bearing,
  aligned,
}: {
  size: number;
  bearing: number;
  aligned: boolean;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const scale = size / 320;
  const cardinal = [
    { angle: 0, text: t('qibla.north') },
    { angle: 90, text: t('qibla.east') },
    { angle: 180, text: t('qibla.south') },
    { angle: 270, text: t('qibla.west') },
  ].filter(({ angle }) => Math.abs(signedDegrees(angle - bearing)) >= CLEAR_DEGREES);

  return (
    <>
      <Svg width={size} height={size} viewBox="0 0 320 320">
        <Circle cx={C} cy={C} r={RING} stroke={colors.line} strokeWidth={1.5} fill="none" />
        {SEEDS.map((angle) => (
          <Circle
            key={angle}
            cx={C}
            cy={C - RING}
            r={angle % 30 === 0 ? 3.4 : 2.2}
            fill={angle % 30 === 0 ? colors.muted : colors.thread}
            rotation={angle}
            origin={`${C}, ${C}`}
          />
        ))}
        {cardinal.map(({ angle }) => (
          <Circle
            key={angle}
            cx={C}
            cy={C - RING}
            r={BEAD}
            fill={angle === 0 ? colors.accent : colors.surface}
            stroke={angle === 0 ? colors.accent : colors.thread}
            strokeWidth={1.5}
            rotation={angle}
            origin={`${C}, ${C}`}
          />
        ))}
        <G rotation={bearing} origin={`${C}, ${C}`}>
          <Line
            x1={C}
            y1={C - HUB + 4}
            x2={C}
            y2={C - RING + BEAD + 5}
            stroke={aligned ? colors.bead : colors.muted}
            strokeWidth={3}
            strokeLinecap="round"
          />
          {aligned ? (
            <Circle cx={C} cy={C - RING} r={BEAD + 8} fill={colors.bead} fillOpacity={0.28} />
          ) : null}
          <Circle
            cx={C}
            cy={C - RING}
            r={BEAD}
            fill={colors.bead}
            stroke={colors.bg}
            strokeWidth={2}
          />
          {/* The Kaaba, drawn in the ground colour with its band left in the live colour. */}
          <Rect x={C - 8} y={C - RING - 8} width={16} height={16} rx={2} fill={colors.bg} />
          <Rect x={C - 8} y={C - RING - 4} width={16} height={2.6} fill={colors.bead} />
        </G>
      </Svg>
      {cardinal.map(({ angle, text }) => (
        // Centred, moved out along the radius, then turned to its angle.
        <View
          key={angle}
          style={[
            styles.slot,
            { transform: [{ rotate: `${angle}deg` }, { translateY: -RING * scale }] },
          ]}
        >
          <Text
            allowFontScaling={false}
            style={[
              styles.letter,
              { color: angle === 0 ? colors.onAccent : colors.ink, fontSize: 15 * scale },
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
  slot: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    end: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  still: { opacity: 0.4 },
  letter: { fontFamily: fonts.ui, fontWeight: '600', includeFontPadding: false },
  degrees: { fontFamily: fonts.heading, fontWeight: '600', includeFontPadding: false },
});
