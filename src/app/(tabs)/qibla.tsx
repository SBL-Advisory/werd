import Constants from 'expo-constants';
import { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Screen, TAB_EDGES } from '@/components/screen';
import { LocationActions } from '@/features/location/components/location-actions';
import { TravelCard } from '@/features/location/components/travel-card';
import { placeLabel } from '@/features/location/place';
import { useIsPlaceInDoubt } from '@/features/location/use-phone-zone';
import { CompassDial } from '@/features/qibla/components/compass-dial';
import { ALIGNED_DEGREES, compassFollowsScreen, turnTo } from '@/features/qibla/domain/compass';
import { decimalYear, magneticDeclination } from '@/features/qibla/domain/declination';
import {
  needsPhonePosition,
  qiblaOrigin,
  type PhonePosition,
} from '@/features/qibla/domain/origin';
import { distanceToKaabaKm, normalizeDegrees, qiblaBearing } from '@/features/qibla/domain/qibla';
import { useHeading } from '@/features/qibla/use-heading';
import { useLocationAccess } from '@/features/qibla/use-location-access';
import { usePhonePosition } from '@/features/qibla/use-phone-position';
import { useAppReturns } from '@/hooks/use-app-returns';
import { useSpokenOnIos } from '@/hooks/use-spoken-on-ios';
import { arabicNumerals, signedNumber } from '@/i18n/numbers';
import { useSettings } from '@/state/settings-store';
import type { UserLocation } from '@/state/settings-types';
import { radius, space } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';
import { fonts } from '@/theme/typography';

/** The shortest gap between two spoken directions, so turning slowly is not read out every degree. */
const ANNOUNCE_GAP_MS = 1500;

/**
 * Reads the direction aloud for screen readers when it changes kind (turn
 * right, turn left, facing), at most once per gap, never on every degree. What
 * makes it doubtful is said before it, once, when it starts or changes.
 */
function useSpokenDirection(kind: string | null, direction: string, doubt: string | null) {
  const latest = useRef(direction);
  const last = useRef(0);
  const spokenDoubt = useRef<string | null>(null);
  useEffect(() => {
    latest.current = direction;
  }, [direction]);
  useEffect(() => {
    if (kind === null) {
      spokenDoubt.current = null;
      return;
    }
    const wait = Math.max(0, last.current + ANNOUNCE_GAP_MS - Date.now());
    const timer = setTimeout(() => {
      last.current = Date.now();
      const news = doubt !== spokenDoubt.current ? doubt : null;
      spokenDoubt.current = doubt;
      AccessibilityInfo.announceForAccessibility(
        news === null ? latest.current : `${news}\n${latest.current}`,
      );
    }, wait);
    return () => clearTimeout(timer);
  }, [kind, doubt]);
}

/** Whether the compass can be read against the top of the screen on this device. */
function useCompassFollowsScreen(): boolean {
  const { width, height } = useWindowDimensions();
  // An iPhone app on an iPad can be told that it is on a phone, so the names of
  // the system and of the device are looked at too. From iOS 16 the device name
  // is not the user's own but "iPad" or "iPhone".
  const isPad =
    Platform.OS === 'ios' &&
    (Platform.isPad ||
      Platform.constants.systemName === 'iPadOS' ||
      /ipad/i.test(Constants.deviceName ?? ''));
  return compassFollowsScreen({
    os: Platform.OS === 'ios' ? 'ios' : 'android',
    isPad,
    width,
    height,
  });
}

/** The point the Qibla is worked out from, with its bearing and the declination there. */
function useQiblaFrom(location: UserLocation | null, phone: PhonePosition | null) {
  return useMemo(() => {
    if (!location) return null;
    const { latitude, longitude, trust } = qiblaOrigin(location, phone);
    return {
      // Null where no direction can be given.
      bearing: trust === 'unknown' ? null : qiblaBearing(latitude, longitude),
      sure: trust === 'sure',
      saved: latitude === location.latitude && longitude === location.longitude,
      distanceKm: distanceToKaabaKm(latitude, longitude),
      declination: magneticDeclination(latitude, longitude, decimalYear(new Date())),
    };
  }, [location, phone]);
}

export default function QiblaScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const language = useSettings((s) => s.language);
  const location = useSettings((s) => s.location);
  const returns = useAppReturns();
  const followsScreen = useCompassFollowsScreen();
  const nearKaaba = location !== null && needsPhonePosition(location);
  // On Android the compass itself needs no permission.
  const compassNeedsAccess = Platform.OS === 'ios' && location !== null && followsScreen;
  const { access, allow, openSettings } = useLocationAccess(
    nearKaaba || compassNeedsAccess,
    returns,
  );
  const phone = usePhonePosition(nearKaaba && access === 'granted', returns);
  const compass = useHeading(
    location !== null && followsScreen && (!compassNeedsAccess || access === 'granted'),
    returns,
  );
  const from = useQiblaFrom(location, phone.position);
  const format = useMemo(() => new Intl.NumberFormat(`${language}-u-nu-latn`), [language]);
  const number = (value: number) => arabicNumerals(format.format(Math.round(value)));
  const inDegrees = (value: number) => signedNumber(`${number(value)}°`, language);

  const bearing = from?.bearing ?? null;
  const heading =
    from === null || compass.status !== 'live' || compass.heading === null
      ? null
      : normalizeDegrees(compass.heading + from.declination);
  const live = heading !== null && bearing !== null;
  const calibrate = live && compass.calibrate;
  const rough = from !== null && !from.sure;
  // The user may be far from the saved place, where its direction is a wrong one,
  // also after an answer that the place stays, or for a city saved from afar.
  const elsewhere = useIsPlaceInDoubt() && from !== null && from.saved;
  const turn = live ? turnTo(heading, bearing) : 0;
  const ahead = Math.abs(turn) <= ALIGNED_DEGREES;
  // Only a compass and a position that can both be relied on say "facing".
  const aligned = live && ahead && !calibrate && !rough && !elsewhere;
  const kind = !live ? null : aligned ? 'facing' : ahead ? 'ahead' : turn > 0 ? 'right' : 'left';
  const degrees = inDegrees(bearing ?? 0);
  const direction =
    kind === null
      ? t('qibla.bearing', { degrees })
      : kind === 'facing'
        ? t('qibla.facing')
        : kind === 'ahead'
          ? t('qibla.maybeAhead')
          : t(kind === 'right' ? 'qibla.turnRight' : 'qibla.turnLeft', {
              degrees: inDegrees(Math.abs(turn)),
            });
  // What keeps the direction from being relied on, said before it.
  const placeDoubt =
    elsewhere && location
      ? t('qibla.fromPlace', { place: placeLabel(location, language) })
      : rough
        ? t('qibla.approximate')
        : null;
  // Both are said: calibrating the compass does not bring the place back.
  const doubts = [calibrate ? t('qibla.calibrate') : null, placeDoubt].filter((d) => d !== null);
  const doubt = doubts.length > 0 ? doubts.join('\n') : null;
  useSpokenDirection(kind, direction, doubt);
  const positionFailed = access === 'granted' && rough && phone.overdue;
  useSpokenOnIos(positionFailed ? t('qibla.nearFailed') : null);

  if (!location) {
    return (
      <Screen edges={TAB_EDGES}>
        <AppText variant="title" accessibilityRole="header">
          {t('qibla.title')}
        </AppText>
        <AppText color="muted">{t('qibla.noLocationBody')}</AppText>
        <LocationActions />
      </Screen>
    );
  }

  const dialSize = Math.min(width - space.xl * 2, 340);

  return (
    <Screen edges={TAB_EDGES}>
      <View style={styles.header}>
        <AppText variant="title" accessibilityRole="header">
          {t('qibla.title')}
        </AppText>
        <AppText color="muted">{placeLabel(location, language)}</AppText>
      </View>

      <TravelCard folded />

      {/* What is missing comes before the dial, where it is seen without scrolling. */}
      {access === 'askable' && (nearKaaba || compassNeedsAccess) ? (
        <Card>
          <AppText>{t(nearKaaba ? 'qibla.nearAsk' : 'qibla.askBody')}</AppText>
          <Button
            // Apple asks that a button before its own prompt does not say "Allow".
            label={t(Platform.OS === 'ios' ? 'onboarding.continue' : 'qibla.allow')}
            onPress={() => void allow()}
          />
        </Card>
      ) : null}
      {access === 'blocked' && (nearKaaba || compassNeedsAccess) ? (
        <Card>
          <AppText>{t(nearKaaba ? 'qibla.nearBlocked' : 'qibla.blockedBody')}</AppText>
          <Button label={t('qibla.openSettings')} onPress={openSettings} />
        </Card>
      ) : null}
      {access === 'granted' && rough && !phone.overdue ? (
        <AppText color="muted" accessibilityLiveRegion="polite">
          {t('qibla.nearLocating')}
        </AppText>
      ) : null}
      {positionFailed ? (
        <Card>
          <AppText accessibilityLiveRegion="polite">{t('qibla.nearFailed')}</AppText>
          <Button label={t('startup.retry')} onPress={phone.retry} />
          <Button label={t('qibla.openSettings')} kind="secondary" onPress={openSettings} />
        </Card>
      ) : null}
      {bearing !== null && (!followsScreen || compass.status === 'unavailable') ? (
        <Card>
          <AppText>
            {t(followsScreen ? 'qibla.noCompass' : 'qibla.noLiveCompass', { degrees })}
          </AppText>
        </Card>
      ) : null}

      {bearing !== null ? (
        <>
          <View style={styles.dial}>
            <CompassDial
              size={dialSize}
              heading={heading}
              bearing={bearing}
              degrees={degrees}
              aligned={aligned}
              label={t('qibla.dial', {
                direction: [placeDoubt, t('qibla.bearing', { degrees })].filter(Boolean).join(': '),
              })}
            />
          </View>

          <View style={[styles.card, { backgroundColor: colors.accent }]}>
            {doubt !== null ? (
              <AppText color="onAccent" style={styles.direction}>
                {doubt}
              </AppText>
            ) : null}
            <AppText color="onAccent" style={doubt === null ? styles.direction : null}>
              {direction}
            </AppText>
            <AppText variant="small" color="onAccentMuted">
              {t('qibla.distance', { km: number(from?.distanceKm ?? 0) })}
            </AppText>
          </View>
        </>
      ) : null}
      <AppText variant="small" color="muted">
        {t('qibla.tips')}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: space.xs },
  dial: { alignItems: 'center' },
  card: { borderRadius: radius.lg, padding: space.xl, gap: space.xs },
  direction: { fontFamily: fonts.heading, fontWeight: '600', fontSize: 22, lineHeight: 36 },
});
