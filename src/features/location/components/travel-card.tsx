import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ErrorText } from '@/components/error-text';
import { Icon } from '@/components/icons';
import { useAsyncAction } from '@/hooks/use-async-action';
import { useSettings } from '@/state/settings-store';
import type { UserLocation } from '@/state/settings-types';
import { space, touchTarget } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';

import { readsDifferently } from '../phone-zone';
import { isZoneNearby, ownZoneToRestore, placeLabel } from '../place';
import { useZoneToAskAbout } from '../use-phone-zone';
import { LocationActions } from './location-actions';

type Props = {
  /** Shows one line that opens the question, where the screen has no room above its content. */
  folded?: boolean;
};

/**
 * Asks where the user is once the phone's time zone has changed since the place
 * was saved. The place is never changed without an answer. Shown on Home,
 * Prayer and Qibla, and an answer on one removes them all. Shows nothing when
 * there is nothing to ask.
 */
export function TravelCard({ folded = false }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const location = useSettings((s) => s.location);
  const zone = useZoneToAskAbout();
  const [openFor, setOpenFor] = useState<string | null>(null);
  // On the city's own zone again, "keep" would leave its times in the other one for good.
  const ownZone = useMemo(
    () => (location && zone ? ownZoneToRestore(location, zone) : null),
    [location, zone],
  );
  if (!location || !zone) return null;

  const open = !folded || openFor === zone;
  return (
    <Card>
      {folded ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          onPress={() => setOpenFor(open ? null : zone)}
          style={({ pressed }) => [styles.fold, { opacity: pressed ? 0.7 : 1 }]}
        >
          <View style={styles.foldLabel}>
            <AppText>{ownZone ? t('travel.ownZoneTitle') : t('travel.short')}</AppText>
          </View>
          <Icon name={open ? 'chevronUp' : 'chevronDown'} color={colors.accent} size={18} />
        </Pressable>
      ) : null}
      {open ? <Question {...{ location, zone, ownZone }} titled={!folded} /> : null}
    </Card>
  );
}

type QuestionProps = {
  location: UserLocation;
  zone: string;
  /** The city's own zone, when the phone is back on it and the times are not. */
  ownZone: string | null;
  titled: boolean;
};

function Question({ location, zone, ownZone, titled }: QuestionProps) {
  const { t } = useTranslation();
  const language = useSettings((s) => s.language);
  const keepLocation = useSettings((s) => s.keepLocation);
  const setLocation = useSettings((s) => s.setLocation);
  const { busy, failed, run } = useAsyncAction();
  const names = { zone, place: placeLabel(location, language), shown: location.timeZone };
  const title = ownZone ? t('travel.ownZoneTitle') : t('travel.title');
  const restore = (timeZone: string) =>
    run(() => setLocation({ ...location, timeZone, phoneTimeZone: zone }));

  return (
    <>
      {titled ? (
        <AppText variant="heading" accessibilityRole="header">
          {title}
        </AppText>
      ) : null}
      <AppText>{ownZone ? t('travel.ownZoneBody', names) : t('travel.body', names)}</AppText>
      {ownZone ? (
        <Button
          label={t('travel.useOwnZone')}
          disabled={busy}
          onPress={() => void restore(ownZone)}
        />
      ) : (
        <>
          <LocationActions />
          <Button
            label={t('travel.keep')}
            kind="secondary"
            disabled={busy}
            onPress={() => void run(() => keepLocation(zone, isZoneNearby(location, zone)))}
          />
        </>
      )}
      {failed ? <ErrorText>{t('common.saveFailed')}</ErrorText> : null}
      {!ownZone && readsDifferently(location, zone) ? (
        <AppText variant="small" color="muted">
          {t('travel.wrongClock')}
        </AppText>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  // The card's own padding is part of the row, so that it takes little height.
  fold: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: touchTarget,
    marginVertical: -space.md,
  },
  foldLabel: { flex: 1 },
});
