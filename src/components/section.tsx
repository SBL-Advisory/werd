import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { space } from '@/theme/theme';

import { AppText } from './app-text';

/** A titled group of settings, with an optional explanation under the title. */
export function Section({
  title,
  body,
  children,
}: {
  title: string;
  body?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.section}>
      <AppText variant="heading" accessibilityRole="header">
        {title}
      </AppText>
      {body ? <AppText color="muted">{body}</AppText> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ section: { gap: space.sm } });
