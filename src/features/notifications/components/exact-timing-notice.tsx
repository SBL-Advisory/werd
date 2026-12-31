import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ErrorText } from '@/components/error-text';

import { useNotificationActions } from '../use-notification-actions';

/**
 * Says that alerts may come late, with the button to fix it, while the phone
 * does not allow exact alarms. Shows nothing once they are allowed, or where
 * the phone has no such setting.
 */
export function ExactTimingNotice() {
  const { t } = useTranslation();
  const { exact, failed, allowExact } = useNotificationActions();
  if (exact !== false) return null;
  return (
    <Card>
      <AppText>{t('notifications.exactOff')}</AppText>
      <Button
        label={t('notifications.allowExact')}
        kind="secondary"
        onPress={() => void allowExact()}
      />
      {failed ? <ErrorText>{t('notifications.actionFailed')}</ErrorText> : null}
    </Card>
  );
}
