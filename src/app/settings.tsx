import { useEffect, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { MethodPicker } from '@/components/method-picker';
import { OptionRow } from '@/components/option-row';
import { HEADER_EDGES, Screen } from '@/components/screen';
import { LocateMessage, useDeviceLocate } from '@/features/location/use-device-locate';
import { defaultCalculation } from '@/features/prayer/domain/default-calculation';
import { useAsyncAction } from '@/hooks/use-async-action';
import { applyDirection, directionMismatch } from '@/i18n/direction';
import { initI18n } from '@/i18n';
import { useSettings } from '@/state/settings-store';
import type { Language } from '@/state/settings-types';
import type { ThemePreference } from '@/theme/theme';
import { space } from '@/theme/theme';

const THEMES: { value: ThemePreference; key: 'themeSystem' | 'themeLight' | 'themeDark' }[] = [
  { value: 'system', key: 'themeSystem' },
  { value: 'light', key: 'themeLight' },
  { value: 'dark', key: 'themeDark' },
];

export default function SettingsScreen() {
  const { t } = useTranslation();
  const { language, theme, location, calculation, setSetting, setCalculation } = useSettings();
  const { status, locate } = useDeviceLocate();
  const { failed, run } = useAsyncAction();
  const suggestion = defaultCalculation();
  const current = calculation ?? suggestion;
  const locating = status === 'locating';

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
        <AppText color="muted">
          {location
            ? `${location.latitude.toFixed(4)}, ${location.longitude.toFixed(4)} · ${location.timeZone}`
            : t('settings.noLocation')}
        </AppText>
        <Button
          label={locating ? t('onboarding.locating') : t('onboarding.useDeviceLocation')}
          kind="secondary"
          busy={locating}
          onPress={locate}
        />
        <LocateMessage status={status} />
      </Section>

      <Section title={t('settings.method')}>
        <MethodPicker
          value={current.methodId}
          suggested={suggestion.methodId}
          onChange={(methodId) => void run(() => setCalculation({ ...current, methodId }))}
        />
      </Section>

      <Section title={t('onboarding.asrTitle')}>
        {(['standard', 'hanafi'] as const).map((asr) => (
          <OptionRow
            key={asr}
            label={t(`asr.${asr}`)}
            selected={current.asrMethod === asr}
            onPress={() => void run(() => setCalculation({ ...current, asrMethod: asr }))}
          />
        ))}
      </Section>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText variant="heading" accessibilityRole="header">
        {title}
      </AppText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ section: { gap: space.sm } });
