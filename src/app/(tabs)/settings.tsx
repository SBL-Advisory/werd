import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { ColorPicker } from '@/components/color-picker';
import { NavGroup, type NavRow } from '@/components/nav-group';
import { Screen, TAB_EDGES } from '@/components/screen';
import { Section } from '@/components/section';
import { Segmented } from '@/components/segmented';
import { ToggleRow } from '@/components/toggle-row';
import { LocationActions } from '@/features/location/components/location-actions';
import { PhoneZoneChoice } from '@/features/location/components/phone-zone-choice';
import { placeLabel } from '@/features/location/place';
import { useAlertState, useAlertStateText } from '@/features/notifications/use-alert-state';
import { useCalculationSettings } from '@/features/prayer/use-prayer-day';
import { applyDirection } from '@/i18n/direction';
import { initI18n } from '@/i18n';
import { listSeparator } from '@/i18n/punctuation';
import { saveInTurn } from '@/state/save-in-turn';
import { useSettings } from '@/state/settings-store';
import type { Language } from '@/state/settings-types';
import { knownAppColor } from '@/theme/app-color';
import { radius, space, type ThemePreference } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';

import { WerdWidgets } from '../../../modules/werd-widgets';

const LANGUAGES = ['ar', 'en'] as const;

const THEMES: { value: ThemePreference; key: 'themeSystem' | 'themeLight' | 'themeDark' }[] = [
  { value: 'system', key: 'themeSystem' },
  { value: 'light', key: 'themeLight' },
  { value: 'dark', key: 'themeDark' },
];

export default function SettingsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const language = useSettings((s) => s.language);
  const theme = useSettings((s) => s.theme);
  const color = knownAppColor(useSettings((s) => s.color));
  const location = useSettings((s) => s.location);
  const setSetting = useSettings((s) => s.setSetting);
  const calculation = useCalculationSettings();
  const azkarVibration = useSettings((s) => s.azkarVibration);
  const alertText = useAlertStateText(useAlertState().state);

  const changeLanguage = (next: Language) =>
    saveInTurn(async () => {
      if (next === useSettings.getState().language) return;
      await setSetting('language', next);
      initI18n(next);
      await applyDirection(next);
    });

  const appRows: NavRow[] = [
    {
      key: 'notifications',
      icon: 'bell',
      title: t('notifications.title'),
      detail: alertText,
      onPress: () => router.push('/notification-settings'),
    },
    // The widgets are Android's; without them there is nothing to set.
    ...(WerdWidgets
      ? [
          {
            key: 'widgets',
            icon: 'grid',
            title: t('widgets.title'),
            detail: t('widgets.detail'),
            onPress: () => router.push('/widget-settings'),
          } satisfies NavRow,
        ]
      : []),
    {
      key: 'about',
      icon: 'info',
      title: t('about.title'),
      detail: t('about.detail'),
      onPress: () => router.push('/about'),
    },
  ];

  return (
    <Screen edges={TAB_EDGES}>
      <AppText variant="title" accessibilityRole="header">
        {t('settings.title')}
      </AppText>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
        <View style={styles.choice}>
          <AppText variant="small" color="muted" accessibilityRole="header">
            {t('settings.language')}
          </AppText>
          <Segmented
            label={t('settings.language')}
            options={LANGUAGES.map((code) => ({ value: code, label: t(`languages.${code}`) }))}
            value={language}
            onChange={(code) => void changeLanguage(code)}
          />
          <AppText variant="label" color="muted">
            {t('settings.restartNote')}
          </AppText>
        </View>
        <View style={styles.choice}>
          <AppText variant="small" color="muted" accessibilityRole="header">
            {t('settings.theme')}
          </AppText>
          <Segmented
            label={t('settings.theme')}
            options={THEMES.map(({ value, key }) => ({ value, label: t(`settings.${key}`) }))}
            value={theme}
            onChange={(value) => void saveInTurn(() => setSetting('theme', value))}
          />
        </View>
        <View style={styles.choice}>
          <AppText variant="small" color="muted" accessibilityRole="header">
            {`${t('settings.color')}${listSeparator(language)}${t(`settings.colors.${color}`)}`}
          </AppText>
          <ColorPicker
            label={t('settings.color')}
            value={color}
            onChange={(value) => void saveInTurn(() => setSetting('color', value))}
          />
          {WerdWidgets ? (
            <AppText variant="label" color="muted">
              {t('settings.colorNote')}
            </AppText>
          ) : null}
        </View>
      </View>

      <Section title={t('settings.location')}>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <View>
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
          </View>
          <LocationActions primary={location ? 'city' : 'device'} />
          {location ? (
            <View style={styles.choice}>
              <AppText variant="small" color="muted">
                {t('location.wrongHours')}
              </AppText>
              <PhoneZoneChoice />
            </View>
          ) : null}
          <AppText variant="label" color="muted">
            {t('location.credit')}
          </AppText>
        </View>
      </Section>

      <Section title={t('tabs.prayer')}>
        <NavGroup
          rows={[
            {
              key: 'method',
              icon: 'sliders',
              title: t('prayer.method'),
              detail: t(`methods.${calculation.methodId}`),
              onPress: () => router.push('/prayer-settings'),
            },
            {
              key: 'asr',
              icon: 'sliders',
              title: t('prayer.asr'),
              detail: t(`asr.${calculation.asrMethod}`),
              onPress: () => router.push('/prayer-settings'),
            },
          ]}
        />
      </Section>

      <Section title={t('tabs.azkar')}>
        <ToggleRow
          label={t('azkar.vibration')}
          detail={t('azkar.vibrationDetail')}
          value={azkarVibration}
          onChange={(on) => void saveInTurn(() => setSetting('azkarVibration', on))}
        />
      </Section>

      <Section title={t('about.appTitle')}>
        <NavGroup rows={appRows} />
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.md, padding: space.lg, gap: space.lg },
  choice: { gap: space.sm },
});
