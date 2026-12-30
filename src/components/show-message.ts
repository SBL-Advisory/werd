import { Alert, type AlertButton } from 'react-native';

import { i18n } from '@/i18n';

/**
 * Says something in a dialog, closed with OK or with the buttons given. The text is the dialog's
 * message, because Android cuts a title after two lines; and the button is named here, because
 * Android would call it OK in Arabic too.
 */
export function showMessage(message: string, buttons?: AlertButton[]): void {
  Alert.alert(i18n.t('app.name'), message, buttons ?? [{ text: i18n.t('common.ok') }]);
}
