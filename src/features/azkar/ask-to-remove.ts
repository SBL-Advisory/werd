import { Alert } from 'react-native';

import { i18n } from '@/i18n';

/** Asks before a zikr leaves one of the reader's own lists, where one tap would lose its place. */
export function askToRemove(title: string, question: string, remove: () => void): void {
  Alert.alert(title, question, [
    { text: i18n.t('azkar.cancel'), style: 'cancel' },
    { text: i18n.t('azkar.remove'), style: 'destructive', onPress: remove },
  ]);
}
