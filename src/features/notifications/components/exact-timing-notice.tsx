import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';

import { useNotificationActions } from '../use-notification-actions';
import { FailureNote } from './failure-note';

/** Says that alerts may come late, with the button to fix it. For a phone that does not allow exact alarms. */
export function ExactTimingNotice() {
  const { t } = useTranslation();
  const { failure, allowExact } = useNotificationActions();
  return (
    <Card>
      <AppText>{t('notifications.exactOff')}</AppText>
      <Button
        label={t('notifications.allowExact')}
        kind="secondary"
        onPress={() => void allowExact()}
      />
      <FailureNote failure={failure} place="exact" />
    </Card>
  );
}
