import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { OptionRow } from '@/components/option-row';
import { HEADER_EDGES, Screen } from '@/components/screen';
import { Section } from '@/components/section';
import { Stepper } from '@/components/stepper';
import {
  clampTransparency,
  DEFAULT_WIDGET_COLOR,
  isWidgetColor,
  WIDGET_COLORS,
  WIDGET_PALETTES,
  WIDGET_TRANSPARENCY_MAX,
  WIDGET_TRANSPARENCY_STEP,
} from '@/features/widgets/domain/appearance';
import { useAsyncAction } from '@/hooks/use-async-action';
import { useSettings } from '@/state/settings-store';
import type { WidgetDate } from '@/state/settings-types';
import { space, touchTarget } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';

import { WerdWidgets } from '../../modules/werd-widgets';

const WIDGET_DATES: {
  value: WidgetDate;
  key: 'dateHijri' | 'dateGregorian' | 'dateBoth' | 'dateNone';
}[] = [
  { value: 'hijri', key: 'dateHijri' },
  { value: 'gregorian', key: 'dateGregorian' },
  { value: 'both', key: 'dateBoth' },
  { value: 'none', key: 'dateNone' },
];

/** The home screen widgets: adding them, the date they show, their colour and transparency. */
export default function WidgetSettingsScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const language = useSettings((s) => s.language);
  const setSetting = useSettings((s) => s.setSetting);
  const widgetDate = useSettings((s) => s.widgetDate);
  const savedColor = useSettings((s) => s.widgetColor);
  const widgetColor = isWidgetColor(savedColor) ? savedColor : DEFAULT_WIDGET_COLOR;
  const widgetTransparency = clampTransparency(useSettings((s) => s.widgetTransparency));
  const { failed, run } = useAsyncAction();

  // A failed change can come from anywhere on this page, so it is announced in an alert.
  useEffect(() => {
    if (failed) Alert.alert(t('common.saveFailed'));
  }, [failed, t]);

  const separator = language === 'ar' ? '، ' : ', ';

  return (
    <Screen edges={HEADER_EDGES}>
      <AppText color="muted">{t('widgets.body')}</AppText>
      <View style={styles.buttons}>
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
      </View>

      <Section title={t('widgets.date')}>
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

      <Section title={`${t('widgets.color')}${separator}${t(`widgets.colors.${widgetColor}`)}`}>
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel={t('widgets.color')}
          style={styles.swatches}
        >
          {WIDGET_COLORS.map((value) => {
            const selected = widgetColor === value;
            return (
              <Pressable
                key={value}
                accessibilityRole="radio"
                accessibilityLabel={t(`widgets.colors.${value}`)}
                accessibilityState={{ checked: selected }}
                onPress={() => void run(() => setSetting('widgetColor', value))}
                style={({ pressed }) => [
                  styles.swatch,
                  { borderColor: selected ? colors.ink : 'transparent' },
                  { opacity: pressed ? 0.85 : 1 },
                ]}
              >
                <View
                  style={[
                    styles.swatchFill,
                    { backgroundColor: WIDGET_PALETTES[value].light.accent },
                    { borderColor: colors.line },
                  ]}
                />
              </Pressable>
            );
          })}
        </View>
        <AppText variant="label" color="muted">
          {t('widgets.colorNote')}
        </AppText>
      </Section>

      <View style={styles.options}>
        <Stepper
          label={t('widgets.transparency')}
          value={Math.round(widgetTransparency / WIDGET_TRANSPARENCY_STEP)}
          min={0}
          max={WIDGET_TRANSPARENCY_MAX / WIDGET_TRANSPARENCY_STEP}
          display={`${widgetTransparency}%`}
          onChange={(_, step) =>
            // From the saved value, not this render's, and onto a whole step.
            void run(() =>
              setSetting(
                'widgetTransparency',
                clampTransparency(
                  (Math.round(
                    clampTransparency(useSettings.getState().widgetTransparency) /
                      WIDGET_TRANSPARENCY_STEP,
                  ) +
                    step) *
                    WIDGET_TRANSPARENCY_STEP,
                ),
              ),
            )
          }
        />
        <AppText variant="label" color="muted">
          {t('widgets.transparencyNote')}
        </AppText>
      </View>
    </Screen>
  );
}

const SWATCH_RING = 3;

const styles = StyleSheet.create({
  buttons: { gap: space.sm },
  options: { gap: space.sm },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  swatch: {
    width: touchTarget + 2 * SWATCH_RING,
    height: touchTarget + 2 * SWATCH_RING,
    borderRadius: (touchTarget + 2 * SWATCH_RING) / 2,
    borderWidth: SWATCH_RING,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchFill: {
    width: touchTarget - 6,
    height: touchTarget - 6,
    borderRadius: (touchTarget - 6) / 2,
    borderWidth: 1,
  },
});
