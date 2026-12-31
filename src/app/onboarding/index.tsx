import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { OptionRow } from '@/components/option-row';
import { Rosette } from '@/components/rosette';
import { Screen } from '@/components/screen';
import { useAsyncAction } from '@/hooks/use-async-action';
import { applyDirection } from '@/i18n/direction';
import { initI18n } from '@/i18n';
import { useSettings } from '@/state/settings-store';
import { LANGUAGES, type Language } from '@/state/settings-types';
import { space } from '@/theme/theme';

/** Welcome and language. A language that changes the layout direction restarts the app here. */
export default function Welcome() {
  const { t } = useTranslation();
  const router = useRouter();
  const language = useSettings((s) => s.language);
  const setSetting = useSettings((s) => s.setSetting);
  // One runner for both actions, so Continue cannot start while a language is still saving.
  const { busy, failed, run } = useAsyncAction();

  const choose = (next: Language) =>
    run(async () => {
      await setSetting('language', next);
      initI18n(next);
    });

  const proceed = () =>
    run(async () => {
      // Until now it may be the phone's language, which can change later.
      const chosen = useSettings.getState().language;
      await setSetting('language', chosen);
      await setSetting('languageConfirmed', true);
      if (await applyDirection(chosen)) return; // the app reloads and resumes at the next step
      router.push('/onboarding/location');
    });

  return (
    <Screen>
      <View style={styles.hero}>
        <Rosette size={88} />
        <AppText variant="display" color="accent">
          {t('app.name')}
        </AppText>
      </View>
      <AppText variant="title" accessibilityRole="header">
        {t('onboarding.welcomeTitle')}
      </AppText>
      <AppText color="muted">{t('onboarding.welcomeBody')}</AppText>
      <AppText variant="heading" accessibilityRole="header">
        {t('onboarding.chooseLanguage')}
      </AppText>
      <View style={styles.options}>
        {LANGUAGES.map((code) => (
          <OptionRow
            key={code}
            label={t(`languages.${code}`)}
            selected={language === code}
            onPress={() => void choose(code)}
          />
        ))}
      </View>
      {failed ? <ErrorText>{t('common.saveFailed')}</ErrorText> : null}
      <Button label={t('onboarding.continue')} busy={busy} onPress={() => void proceed()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: space.sm, paddingVertical: space.xl },
  options: { gap: space.sm },
});
