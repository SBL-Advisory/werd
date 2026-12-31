import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { OptionRow } from '@/components/option-row';
import { HEADER_EDGES, Screen } from '@/components/screen';
import { showMessage } from '@/components/show-message';
import { soundName, type Translate } from '@/features/notifications/domain/content';
import {
  chosenSound,
  DEFAULT_SOUND,
  playedSound,
  type AlertSound,
} from '@/features/notifications/domain/sounds';
import { canPlay } from '@/features/notifications/platform';
import { afterSyncs } from '@/features/notifications/sync';
import { useNotificationActions } from '@/features/notifications/use-notification-actions';
import {
  useMissingSounds,
  useNotificationPreferences,
} from '@/features/notifications/use-notification-preferences';
import { PRAYER_NAMES } from '@/features/prayer/domain/prayer-calculation';
import { space } from '@/theme/theme';

import { WerdSounds, type PickResult } from '../../modules/werd-sounds';

/** The sound of all prayer alerts, or with `prayer` in the link, of that prayer's alone. Android only. */
export default function NotificationSound() {
  const { t } = useTranslation();
  // Keys are built at run time, so the typed i18next function is widened here.
  const translate = t as unknown as Translate;
  const params = useLocalSearchParams<{ prayer?: string }>();
  const prayer = PRAYER_NAMES.find((name) => name === params.prayer) ?? null;
  const { preferences, update } = useNotificationPreferences();
  const missing = useMissingSounds(preferences);
  const actions = useNotificationActions();
  const [picking, setPicking] = useState(false);

  // Sunrise follows no other sound, so it has nothing to be the same as.
  const canFollow = prayer !== null && prayer !== 'sunrise';
  const follows = canFollow && !preferences.prayers[prayer].sound;
  const sound = prayer ? chosenSound(preferences, prayer) : preferences.prayerSound;
  const played = prayer ? playedSound(preferences, prayer) : sound;
  const gone = 'uri' in sound && missing.has(sound.uri);

  /** Saves the choice; null makes the prayer follow the sound of all prayers. */
  const choose = (next: AlertSound | null) =>
    update((p) => {
      if (!prayer) return { ...p, prayerSound: next ?? DEFAULT_SOUND };
      const { sound: _, ...rest } = p.prayers[prayer];
      return {
        ...p,
        prayers: { ...p.prayers, [prayer]: next ? { ...rest, sound: next } : rest },
      };
    });

  const pick = async (open: () => Promise<PickResult>) => {
    if (picking) return;
    setPicking(true);
    try {
      const picked = await open();
      if (picked.kind === 'cancelled') return;
      if (picked.kind === 'notAudio' || picked.kind === 'tooLarge') {
        showMessage(t(`notifications.sounds.${picked.kind}`));
      } else if (picked.kind === 'phone' || picked.kind === 'file') {
        const next = { kind: picked.kind, uri: picked.uri, name: picked.name ?? '' };
        if (next.kind === 'phone' && !(await afterSyncs(() => canPlay(translate, next)))) {
          showMessage(t('notifications.sounds.refused'));
          return;
        }
        choose(next);
      } else {
        choose({ kind: picked.kind });
      }
    } catch (error) {
      console.warn('A sound could not be chosen', error);
      showMessage(t('notifications.sounds.failed'));
    } finally {
      setPicking(false);
    }
  };

  const title = prayer
    ? t('notifications.soundFor', { prayer: t(`prayers.${prayer}`) })
    : t('notifications.prayerSound');
  const selected = (kind: AlertSound['kind']) => !follows && sound.kind === kind;
  const nameIf = (kind: AlertSound['kind']) =>
    selected(kind) ? soundName(sound, translate) : undefined;

  if (!WerdSounds) return null;
  const sounds = WerdSounds;

  return (
    <Screen edges={HEADER_EDGES}>
      <Stack.Screen options={{ title }} />
      <View accessibilityRole="radiogroup" accessibilityLabel={title} style={styles.options}>
        {canFollow ? (
          <OptionRow
            label={t('notifications.sounds.same')}
            detail={follows ? soundName(preferences.prayerSound, translate) : undefined}
            selected={follows}
            onPress={() => choose(null)}
          />
        ) : null}
        <OptionRow
          label={t('notifications.sounds.default')}
          selected={selected('default')}
          onPress={() => choose(DEFAULT_SOUND)}
        />
        <OptionRow
          label={t('notifications.sounds.phone')}
          detail={nameIf('phone')}
          selected={selected('phone')}
          onPress={() =>
            void pick(() =>
              sounds.pickPhoneSound(
                title,
                sound.kind === 'phone' ? sound.uri : sound.kind === 'silent' ? null : 'default',
              ),
            )
          }
        />
        {sounds.canUseFiles ? (
          <OptionRow
            label={t('notifications.sounds.file')}
            detail={nameIf('file')}
            selected={selected('file')}
            onPress={() => void pick(() => sounds.pickSoundFile())}
          />
        ) : null}
        <OptionRow
          label={t('notifications.sounds.silent')}
          selected={selected('silent')}
          onPress={() => choose({ kind: 'silent' })}
        />
      </View>

      {gone ? <AppText color="danger">{t('notifications.sounds.goneNote')}</AppText> : null}
      {played !== sound ? <AppText>{t('notifications.sounds.moved')}</AppText> : null}

      {actions.permission === 'granted' ? (
        <Button
          label={t('notifications.sounds.test')}
          kind="secondary"
          onPress={() => void actions.sendTest(played)}
        />
      ) : (
        <AppText color="danger">{t('notifications.permissionOff')}</AppText>
      )}
      {actions.failed ? <ErrorText>{t('notifications.actionFailed')}</ErrorText> : null}

      {prayer === 'sunrise' ? (
        <AppText variant="small" color="muted">
          {t('notifications.sounds.sunriseNote')}
        </AppText>
      ) : null}
      {sounds.canUseFiles ? (
        <AppText variant="small" color="muted">
          {t('notifications.sounds.fileNote')}
        </AppText>
      ) : null}
      <AppText variant="small" color="muted">
        {t('notifications.sounds.volumeNote')}
      </AppText>
      <AppText variant="small" color="muted">
        {t('notifications.sounds.testNote')}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({ options: { gap: space.sm } });
