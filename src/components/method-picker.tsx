import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { CALCULATION_METHODS, type CalculationMethodId } from '@/features/prayer/domain/methods';
import { space } from '@/theme/theme';

import { OptionRow } from './option-row';

type Props = {
  value: CalculationMethodId;
  suggested: CalculationMethodId;
  onChange: (method: CalculationMethodId) => void;
};

export function MethodPicker({ value, suggested, onChange }: Props) {
  const { t } = useTranslation();
  // The suggestion is listed first; the rest keep their order.
  const ordered = [suggested, ...CALCULATION_METHODS.filter((m) => m !== suggested)];
  return (
    <View style={styles.list}>
      {ordered.map((method) => (
        <OptionRow
          key={method}
          label={t(`methods.${method}`)}
          detail={method === suggested ? t('onboarding.suggested') : undefined}
          selected={value === method}
          onPress={() => onChange(method)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ list: { gap: space.sm } });
