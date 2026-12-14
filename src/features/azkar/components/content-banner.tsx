import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { radius, space } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';

import { azkarBundle } from '../content';

/**
 * Says when the Azkar shown are a placeholder or not yet signed off. A release
 * build cannot be made with such content (see app.config.ts), so only
 * development builds ever show it.
 */
export function ContentBanner() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const bundle = azkarBundle();
  if (bundle.signedOff && !bundle.placeholder) return null;
  return (
    <View style={[styles.banner, { borderColor: colors.accent }]} accessibilityRole="alert">
      <AppText variant="small">
        {bundle.placeholder ? t('azkar.placeholder') : t('azkar.unreviewed')}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { borderWidth: 1, borderRadius: radius.sm, padding: space.md },
});
