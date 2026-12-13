import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { OptionRow } from '@/components/option-row';
import { HEADER_EDGES, Screen } from '@/components/screen';
import { Section } from '@/components/section';
import { LocationActions } from '@/features/location/components/location-actions';
import { placeLabel } from '@/features/location/place';
import { useCalculationSettings } from '@/features/prayer/use-prayer-day';
import { useAsyncAction } from '@/hooks/use-async-action';
import { applyDirection, directionMismatch } from '@/i18n/direction';
import { initI18n } from '@/i18n';
import { useSettings } from '@/state/settings-store';
import { WerdWidgets } from '../../modules/werd-widgets';
import type { Language, WidgetDate } from '@/state/settings-types';
import type { ThemePreference } from '@/theme/theme';

const WIDGET_DATES: {
  value: WidgetDate;
  key: 'dateHijri' | 'dateGregorian' | 'dateBoth' | 'dateNone';
}[] = [
  { value: 'hijri', key: 'dateHijri' },
  { value: 'gregorian', key: 'dateGregorian' },
  { value: 'both', key: 'dateBoth' },
  { value: 'none', key: 'dateNone' },
];

const THEMES: { value: ThemePreference; key: 'themeSystem' | 'themeLight' | 'themeDark' }[] = [
  { value: 'system', key: 'themeSystem' },
  { value: 'light', key: 'themeLight' },
  { value: 'dark', key: 'themeDark' },
];

export default function SettingsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const language = useSettings((s) => s.language);
  const theme = useSettings((s) => s.theme);
  const location = useSettings((s) => s.location);
  const setSetting = useSettings((s) => s.setSetting);
  const calculation = useCalculationSettings();
  const notificationsOn = useSettings((s) => s.notifications.enabled);
  const widgetDate = useSettings((s) => s.widgetDate);
  const { failed, run } = useAsyncAction();

  // A failed change can come from anywhere on this long page, so it is announced in an alert.
  useEffect(() => {
    if (failed) Alert.alert(t('common.saveFailed'));
  }, [failed, t]);

  const changeLanguage = (next: Language) =>
    run(async () => {
      if (next === language) return;
      await setSetting('language', next);
      initI18n(next);
      if (directionMismatch(next)) await applyDirection(next);
    });

  const separator = language === 'ar' ? '، ' : ', ';

  return (
    <Screen edges={HEADER_EDGES}>
      <Section title={t('settings.language')}>
        {(['ar', 'en'] as const).map((code) => (
          <OptionRow
            key={code}
            label={t(`languages.${code}`)}
            selected={language === code}
            onPress={() => void changeLanguage(code)}
          />
        ))}
        <AppText variant="label" color="muted">
          {t('settings.restartNote')}
        </AppText>
      </Section>

      <Section title={t('settings.theme')}>
        {THEMES.map(({ value, key }) => (
          <OptionRow
            key={value}
            label={t(`settings.${key}`)}
            selected={theme === value}
            onPress={() => void run(() => setSetting('theme', value))}
          />
        ))}
      </Section>

      <Section title={t('settings.location')}>
        {location ? (
          <>
            <AppText>{placeLabel(location, language)}</AppText>
            <AppText variant="small" color="muted">
              {t('location.timeZone', { zone: location.timeZone })}
            </AppText>
          </>
        ) : (
          <AppText color="muted">{t('settings.noLocation')}</AppText>
        )}
        <LocationActions primary={location ? 'city' : 'device'} />
        <AppText variant="label" color="muted">
          {t('location.credit')}
        </AppText>
      </Section>

      <Section title={t('notifications.title')}>
        <AppText color="muted">
          {notificationsOn ? t('notifications.turnedOn') : t('notifications.turnedOff')}
        </AppText>
        <Button
          label={t('notifications.title')}
          kind="secondary"
          onPress={() => router.push('/notification-settings')}
        />
      </Section>

      <Section title={t('prayerSettings.title')}>
        <AppText color="muted">
          {t(`methods.${calculation.methodId}`)}
          {separator}
          {t(`asr.${calculation.asrMethod}`)}
        </AppText>
        <Button
          label={t('prayer.settings')}
          kind="secondary"
          onPress={() => router.push('/prayer-settings')}
        />
      </Section>

      {WerdWidgets ? (
        <Section title={t('widgets.title')}>
          <AppText color="muted">{t('widgets.body')}</AppText>
          {(['prayer', 'azkar'] as const).map((kind) => (
            <Button
              key={kind}
              label={t(kind === 'prayer' ? 'widgets.addPrayer' : 'widgets.addAzkar')}
              kind="secondary"
              onPress={() => {
                if (!WerdWidgets?.requestPinWidget(kind)) Alert.alert(t('widgets.manual'));
              }}
            />
          ))}
          <AppText variant="small" color="muted" accessibilityRole="header">
            {t('widgets.date')}
          </AppText>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel={t('widgets.date')}
            style={styles.options}
          >
            {WIDGET_DATES.map(({ value, key }) => (
              <OptionRow
                key={value}
                label={t(`widgets.${key}`)}
                selected={widgetDate === value}
                onPress={() => void run(() => setSetting('widgetDate', value))}
              />
            ))}
          </View>
        </Section>
      ) : null}

      <Section title={t('about.title')}>
        <Button label={t('about.open')} kind="secondary" onPress={() => router.push('/about')} />
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({ options: { gap: 8 } });
