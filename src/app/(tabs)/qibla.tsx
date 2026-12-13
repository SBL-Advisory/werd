import { router } from 'expo-router';
import { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Screen, TAB_EDGES } from '@/components/screen';
import { placeLabel } from '@/features/location/place';
import { CompassDial } from '@/features/qibla/components/compass-dial';
import { ALIGNED_DEGREES, turnTo } from '@/features/qibla/domain/compass';
import { distanceToKaabaKm, qiblaBearing } from '@/features/qibla/domain/qibla';
import { useHeading } from '@/features/qibla/use-heading';
import { arabicNumerals } from '@/i18n/numbers';
import { useSettings } from '@/state/settings-store';
import { space } from '@/theme/theme';

/** The shortest gap between two spoken directions, so turning slowly is not read out every degree. */
const ANNOUNCE_GAP_MS = 1500;

/**
 * Reads the direction aloud for screen readers when it changes kind (turn
 * right, turn left, facing), at most once per gap, never on every degree.
 */
function useSpokenDirection(kind: string | null, text: string) {
  const latest = useRef(text);
  const last = useRef(0);
  useEffect(() => {
    latest.current = text;
  }, [text]);
  useEffect(() => {
    if (kind === null) return;
    const wait = Math.max(0, last.current + ANNOUNCE_GAP_MS - Date.now());
    const timer = setTimeout(() => {
      last.current = Date.now();
      AccessibilityInfo.announceForAccessibility(latest.current);
    }, wait);
    return () => clearTimeout(timer);
  }, [kind]);
}

export default function QiblaScreen() {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const language = useSettings((s) => s.language);
  const location = useSettings((s) => s.location);
  const { status, heading, calibrate, allow, openSettings } = useHeading();
  const format = useMemo(() => new Intl.NumberFormat(`${language}-u-nu-latn`), [language]);
  const number = (value: number) => arabicNumerals(format.format(value));

  const bearing = location ? (qiblaBearing(location.latitude, location.longitude) ?? 0) : 0;
  const degrees = number(Math.round(bearing));
  const live = status === 'live' && heading !== null;
  const turn = live ? turnTo(heading, bearing) : 0;
  const aligned = live && Math.abs(turn) <= ALIGNED_DEGREES;
  const kind = !live ? null : aligned ? 'facing' : turn > 0 ? 'right' : 'left';
  const direction =
    kind === null
      ? t('qibla.bearing', { degrees })
      : kind === 'facing'
        ? t('qibla.facing')
        : t(kind === 'right' ? 'qibla.turnRight' : 'qibla.turnLeft', {
            degrees: number(Math.round(Math.abs(turn))),
          });
  useSpokenDirection(kind, direction);

  if (!location) {
    return (
      <Screen edges={TAB_EDGES}>
        <AppText variant="title" accessibilityRole="header">
          {t('qibla.title')}
        </AppText>
        <AppText color="muted">{t('qibla.noLocationBody')}</AppText>
        <Button label={t('prayer.noLocationTitle')} onPress={() => router.push('/settings')} />
      </Screen>
    );
  }

  const dialSize = Math.min(width - space.xl * 2, 340);

  return (
    <Screen edges={TAB_EDGES}>
      <AppText variant="title" accessibilityRole="header">
        {t('qibla.title')}
      </AppText>
      <View>
        <AppText variant="heading">{t('qibla.bearing', { degrees })}</AppText>
        <AppText color="muted">
          {placeLabel(location, language)}
          {language === 'ar' ? '، ' : ', '}
          {t('qibla.distance', {
            km: number(Math.round(distanceToKaabaKm(location.latitude, location.longitude))),
          })}
        </AppText>
      </View>

      <View style={styles.dial}>
        <CompassDial
          size={dialSize}
          heading={live ? heading : null}
          bearing={bearing}
          aligned={aligned}
          label={t('qibla.dial', { direction: t('qibla.bearing', { degrees }) })}
        />
        {live ? (
          <AppText variant="heading" color={aligned ? 'accent' : 'ink'} style={styles.direction}>
            {direction}
          </AppText>
        ) : null}
      </View>

      {status === 'askable' ? (
        <Card>
          <AppText>{t('qibla.askBody')}</AppText>
          <Button label={t('qibla.allow')} onPress={() => void allow()} />
        </Card>
      ) : null}
      {status === 'blocked' ? (
        <Card>
          <AppText>{t('qibla.blockedBody')}</AppText>
          <Button label={t('qibla.openSettings')} onPress={openSettings} />
        </Card>
      ) : null}
      {status === 'unavailable' ? (
        <Card>
          <AppText>{t('qibla.noCompass', { degrees })}</AppText>
        </Card>
      ) : null}
      {live && calibrate ? (
        <Card>
          <AppText color="gold">{t('qibla.calibrate')}</AppText>
        </Card>
      ) : null}
      <AppText variant="small" color="muted">
        {t('qibla.tips')}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  dial: { alignItems: 'center', gap: space.md },
  direction: { textAlign: 'center' },
});
