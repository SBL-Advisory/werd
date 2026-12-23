import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { OptionRow } from '@/components/option-row';
import { HEADER_EDGES, Screen } from '@/components/screen';
import { Section } from '@/components/section';
import { Stepper } from '@/components/stepper';
import { ToggleRow } from '@/components/toggle-row';
import {
  clampTransparency,
  WIDGET_TRANSPARENCY_MAX,
  WIDGET_TRANSPARENCY_STEP,
} from '@/features/widgets/domain/appearance';
import { useAsyncAction } from '@/hooks/use-async-action';
import { useSettings } from '@/state/settings-store';
import type { WidgetDate } from '@/state/settings-types';
import { space } from '@/theme/theme';

import { WerdWidgets, type WidgetKind } from '../../modules/werd-widgets';

const WIDGET_KINDS: { kind: WidgetKind; key: 'addPrayer' | 'addPrayerRow' | 'addAzkar' }[] = [
  { kind: 'prayer', key: 'addPrayer' },
  { kind: 'prayerRow', key: 'addPrayerRow' },
  { kind: 'azkar', key: 'addAzkar' },
];

const WIDGET_DATES: {
  value: WidgetDate;
  key: 'dateHijri' | 'dateGregorian' | 'dateBoth' | 'dateNone';
}[] = [
  { value: 'hijri', key: 'dateHijri' },
  { value: 'gregorian', key: 'dateGregorian' },
  { value: 'both', key: 'dateBoth' },
  { value: 'none', key: 'dateNone' },
];

/** The home screen widgets: adding them, the date and times they show, and their transparency. */
export default function WidgetSettingsScreen() {
  const { t } = useTranslation();
  const setSetting = useSettings((s) => s.setSetting);
  const widgetDate = useSettings((s) => s.widgetDate);
  const widgetSunrise = useSettings((s) => s.widgetSunrise);
  const widgetTransparency = clampTransparency(useSettings((s) => s.widgetTransparency));
  const { failed, run } = useAsyncAction();

  // A failed change can come from anywhere on this page, so it is announced in an alert.
  useEffect(() => {
    if (failed) Alert.alert(t('common.saveFailed'));
  }, [failed, t]);

  return (
    <Screen edges={HEADER_EDGES}>
      <AppText color="muted">{t('widgets.body')}</AppText>
      <View style={styles.buttons}>
        {WIDGET_KINDS.map(({ kind, key }) => (
          <Button
            key={kind}
            label={t(`widgets.${key}`)}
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

      <ToggleRow
        label={t('widgets.sunrise')}
        detail={t('widgets.sunriseNote')}
        value={widgetSunrise}
        onChange={(value) => void run(() => setSetting('widgetSunrise', value))}
      />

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

      <AppText variant="label" color="muted">
        {t('widgets.colorNote')}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  buttons: { gap: space.sm },
  options: { gap: space.sm },
});
