import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ErrorText } from '@/components/error-text';
import { Screen } from '@/components/screen';
import { FailureNote } from '@/features/notifications/components/failure-note';
import { NeedsLocation } from '@/features/notifications/components/needs-location';
import { stopAwaitingPermission } from '@/features/notifications/phone-state';
import { useAlertState } from '@/features/notifications/use-alert-state';
import { useNotificationActions } from '@/features/notifications/use-notification-actions';
import { useAsyncAction } from '@/hooks/use-async-action';
import { useSettings } from '@/state/settings-store';
import { space } from '@/theme/theme';

export default function NotificationsStep() {
  const { t } = useTranslation();
  const router = useRouter();
  const setSetting = useSettings((s) => s.setSetting);
  const enabled = useSettings((s) => s.notifications.enabled);
  const onboarded = useSettings((s) => s.onboarded);
  const { permission, exact, hasLocation } = useAlertState();
  const { refused, failure, turnOn, allowExact, openSettings } = useNotificationActions();
  const [asking, setAsking] = useState(false);
  const { busy, failed, run } = useAsyncAction();
  const on = enabled && permission === 'granted';

  // Nothing is scheduled before onboarding is done, and this is its last step.
  // So it ends as soon as the page says that notifications are on, not only when
  // Start is pressed. A save that fails here is tried again by Start.
  useEffect(() => {
    if (!on || onboarded) return;
    setSetting('onboarded', true).catch((error: unknown) =>
      console.warn('Onboarding could not be finished early', error),
    );
  }, [on, onboarded, setSetting]);

  const ask = async () => {
    setAsking(true);
    try {
      await turnOn();
    } finally {
      setAsking(false);
    }
  };

  const finish = () =>
    run(async () => {
      // Someone who goes on without alerts no longer waits for them.
      stopAwaitingPermission();
      await setSetting('onboarded', true);
      router.replace('/');
    });

  return (
    <Screen>
      <AppText variant="title" accessibilityRole="header">
        {t('notifications.onboardingTitle')}
      </AppText>
      <AppText color="muted">{t('notifications.onboardingBody')}</AppText>

      {on ? (
        <Card>
          <AppText variant="heading">{t('notifications.turnedOn')}</AppText>
          {hasLocation ? null : <NeedsLocation />}
          {exact === false ? (
            <>
              <AppText color="muted">{t('notifications.exactOff')}</AppText>
              <Button
                label={t('notifications.allowExact')}
                kind="secondary"
                onPress={() => void allowExact()}
              />
              <FailureNote failure={failure} place="exact" />
            </>
          ) : null}
        </Card>
      ) : (
        <Button label={t('notifications.turnOn')} busy={asking} onPress={() => void ask()} />
      )}
      <FailureNote failure={failure} place="top" />

      {refused && permission === 'askable' ? (
        <AppText color="muted">{t('notifications.denied')}</AppText>
      ) : null}
      {permission === 'blocked' ? (
        <View style={styles.blocked}>
          <AppText color="muted">{t('notifications.blocked')}</AppText>
          <Button
            label={t('onboarding.openSystemSettings')}
            kind="secondary"
            onPress={() => void openSettings('permission')}
          />
          <FailureNote failure={failure} place="permission" />
        </View>
      ) : null}

      {failed ? <ErrorText>{t('common.saveFailed')}</ErrorText> : null}
      <View style={styles.actions}>
        <Button
          label={enabled ? t('onboarding.finish') : t('notifications.notNow')}
          kind={enabled ? 'primary' : 'secondary'}
          busy={busy}
          disabled={asking}
          onPress={() => void finish()}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  blocked: { gap: space.sm },
  actions: { marginTop: space.lg },
});
