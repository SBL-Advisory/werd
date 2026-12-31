import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';

import { AppText } from '@/components/app-text';
import { NowBead } from '@/components/now-bead';
import { listSeparator } from '@/i18n/punctuation';
import { useSettings } from '@/state/settings-store';
import { contentMaxWidth, space } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';
import { fonts } from '@/theme/typography';

import {
  dayRing,
  labelAngles,
  labelLead,
  PRAYER_BEAD,
  ringLayout,
  ringPoint,
} from '../domain/day-ring';
import type { PrayerDay } from '../domain/schedule';
import { useCountdown } from '../use-countdown';
import { useFormatTime } from '../use-format-time';

type Props = { day: PrayerDay; now: Date; timeZone: string };

/** The bead of sunrise, which is not a prayer, is smaller than a prayer's. */
const SUNRISE_BEAD = 6.5;
/** How far the ring may reach into the screen's side padding. */
const BLEED = 10;
/**
 * The ring's text grows with the system text size only this far: there is
 * little room for its labels. The Prayer tab lists the same times at any size.
 */
const MAX_TEXT_SCALE = 1.2;

/**
 * The day as a ring of beads, like a 24-hour clock with noon at the top: a
 * bead for each of the day's times, small beads between them, and a live bead
 * for now. The middle names the next prayer and counts down to it.
 *
 * The ring is a clock, so it reads the same way round in Arabic and English.
 */
export function DayRing({ day, now, timeZone }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const language = useSettings((s) => s.language);
  const formatTime = useFormatTime(timeZone);
  const { width: windowWidth, fontScale } = useWindowDimensions();
  const ring = useMemo(
    () => dayRing(day.schedule.times, day.next, now, timeZone),
    [day.schedule.times, day.next, now, timeZone],
  );

  const textScale = Math.min(fontScale, MAX_TEXT_SCALE);
  // The width is known from the window before the first layout, so the ring does not
  // jump into place; the layout then corrects it where the two differ.
  const [measured, setMeasured] = useState<number | null>(null);
  const width = measured ?? Math.min(windowWidth, contentMaxWidth) - 2 * space.xl + 2 * BLEED;
  const layout = useMemo(() => ringLayout(width, textScale), [width, textScale]);
  const { radius, height } = layout;
  const labels = useMemo(
    () =>
      labelAngles(
        ring.markers.map((marker) => marker.angle),
        layout,
      ),
    [ring.markers, layout],
  );
  const cx = width / 2;
  const cy = height / 2;
  const nowBead = ringPoint(ring.nowAngle, radius);

  return (
    <View
      style={[styles.ring, { height }]}
      onLayout={(event) => {
        const laidOut = Math.round(event.nativeEvent.layout.width);
        if (laidOut > 0 && laidOut !== Math.round(width)) setMeasured(laidOut);
      }}
    >
      <Svg
        width={width}
        height={height}
        style={StyleSheet.absoluteFill}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Circle cx={cx} cy={cy} r={radius} stroke={colors.line} strokeWidth={1.5} fill="none" />
        {ring.seeds.map((seed) => {
          const at = ringPoint(seed.angle, radius);
          return (
            <Circle
              key={seed.minutes}
              cx={cx + at.x}
              cy={cy + at.y}
              r={seed.state === 'rest' ? 2 : 2.5}
              fill={
                seed.state === 'passed'
                  ? colors.ink
                  : seed.state === 'coming'
                    ? colors.beadSoft
                    : colors.thread
              }
            />
          );
        })}
        {ring.markers.map((marker, index) => {
          const lead = labelLead(marker.angle, labels[index] ?? marker.angle, layout);
          return lead ? (
            <Line
              key={marker.prayer}
              x1={cx + lead.from.x}
              y1={cy + lead.from.y}
              x2={cx + lead.to.x}
              y2={cy + lead.to.y}
              stroke={colors.muted}
              strokeWidth={1}
            />
          ) : null;
        })}
        {ring.markers.map((marker) => {
          const at = ringPoint(marker.angle, radius);
          const r = marker.prayer === 'sunrise' ? SUNRISE_BEAD : PRAYER_BEAD;
          return marker.state === 'next' ? (
            <Circle
              key={marker.prayer}
              cx={cx + at.x}
              cy={cy + at.y}
              r={r}
              fill={colors.bead}
              stroke={colors.bead}
              strokeOpacity={0.28}
              strokeWidth={9}
            />
          ) : (
            <Circle
              key={marker.prayer}
              cx={cx + at.x}
              cy={cy + at.y}
              r={marker.state === 'passed' ? r : r - 1}
              fill={marker.state === 'passed' ? colors.ink : colors.bg}
              stroke={marker.state === 'passed' ? colors.bg : colors.ink}
              strokeWidth={2}
            />
          );
        })}
      </Svg>

      <View
        style={[styles.slot, { transform: [{ translateX: nowBead.x }, { translateY: nowBead.y }] }]}
      >
        <NowBead size={11} />
      </View>

      {/*
        The labels around the ring are moved into place by transforms, which Android does not
        look at when it puts them in order for a screen reader. So the times are read from here,
        in the order of the day, wherever the ring is touched outside its middle.
      */}
      <View
        accessible
        accessibilityLabel={ring.markers
          .map(({ prayer, time }) => `${t(`prayers.${prayer}`)} ${formatTime(time)}`)
          .join(listSeparator(language))}
        style={StyleSheet.absoluteFill}
      />

      <View style={styles.slot}>
        <Centre
          day={day}
          now={now}
          timeZone={timeZone}
          width={2 * (radius - PRAYER_BEAD - 12)}
          large={radius >= 112}
          maxScale={MAX_TEXT_SCALE}
        />
      </View>

      {ring.markers.map((marker, index) => {
        const at = ringPoint(labels[index] ?? marker.angle, layout.labelsX, layout.labelsY);
        const color =
          marker.state === 'next' ? 'liveText' : marker.state === 'passed' ? 'muted' : 'ink';
        return (
          <View key={marker.prayer} style={styles.slot}>
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={[
                styles.label,
                {
                  width: layout.labelWidth,
                  transform: [{ translateX: at.x }, { translateY: at.y }],
                },
              ]}
            >
              <AppText
                color={color}
                numberOfLines={1}
                adjustsFontSizeToFit
                maxFontSizeMultiplier={MAX_TEXT_SCALE}
                style={[styles.labelName, marker.state === 'next' && styles.strong]}
              >
                {t(`prayers.${marker.prayer}`)}
              </AppText>
              <AppText
                color={color}
                numberOfLines={1}
                adjustsFontSizeToFit
                maxFontSizeMultiplier={MAX_TEXT_SCALE}
                style={styles.labelTime}
              >
                {formatTime(marker.time)}
              </AppText>
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** The middle of the ring: the next prayer and how long until it, and the time now. */
function Centre({
  day,
  now,
  timeZone,
  width,
  large,
  maxScale,
}: Props & { width: number; large: boolean; maxScale: number }) {
  const { t } = useTranslation();
  const formatTime = useFormatTime(timeZone);
  const nowText = t('prayer.nowAt', { time: formatTime(now) });
  if (!day.next) {
    return (
      <View style={[styles.centre, { width }]}>
        <AppText variant="small" color="muted" maxFontSizeMultiplier={maxScale}>
          {nowText}
        </AppText>
      </View>
    );
  }
  return (
    <NextInCentre
      next={day.next}
      now={now}
      timeZone={timeZone}
      width={width}
      large={large}
      maxScale={maxScale}
      nowText={nowText}
    />
  );
}

function NextInCentre({
  next,
  now,
  timeZone,
  width,
  large,
  maxScale,
  nowText,
}: {
  next: NonNullable<PrayerDay['next']>;
  now: Date;
  timeZone: string;
  width: number;
  large: boolean;
  maxScale: number;
  nowText: string;
}) {
  const { t } = useTranslation();
  const separator = listSeparator(useSettings((s) => s.language));
  const formatTime = useFormatTime(timeZone);
  const countdown = useCountdown(next.time, now);
  const name = t(`prayers.${next.prayer}`);
  const time = formatTime(next.time);
  return (
    <View
      accessible
      accessibilityLabel={`${t('prayer.nextAt', { prayer: name, time, duration: countdown.words })}${separator}${nowText}`}
      style={[styles.centre, { width }]}
    >
      <AppText variant="label" color="muted" maxFontSizeMultiplier={maxScale}>
        {t('prayer.next')}
      </AppText>
      <AppText
        numberOfLines={1}
        adjustsFontSizeToFit
        maxFontSizeMultiplier={maxScale}
        style={[styles.name, large ? styles.nameLarge : styles.nameSmall]}
      >
        {name}
      </AppText>
      <AppText color="liveText" maxFontSizeMultiplier={maxScale} style={styles.strong}>
        {t('prayer.inShort', { duration: countdown.short })}
      </AppText>
      <AppText variant="label" color="muted" maxFontSizeMultiplier={maxScale}>
        {nowText}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { marginHorizontal: -BLEED },
  // A layer over the ring with its content in the middle, moved from there by a transform.
  slot: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    end: 0,
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'box-none',
  },
  label: { alignItems: 'center' },
  labelName: { fontSize: 12, lineHeight: 16, fontWeight: '500', textAlign: 'center' },
  labelTime: { fontSize: 11, lineHeight: 15, textAlign: 'center' },
  strong: { fontWeight: '600' },
  centre: { alignItems: 'center' },
  name: { fontFamily: fonts.heading, fontWeight: '600', textAlign: 'center' },
  nameLarge: { fontSize: 40, lineHeight: 56 },
  nameSmall: { fontSize: 32, lineHeight: 46 },
});
