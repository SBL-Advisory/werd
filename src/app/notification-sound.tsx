import { Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { OptionRow } from '@/components/option-row';
import { HEADER_EDGES, Screen } from '@/components/screen';
import { FailureNote } from '@/features/notifications/components/failure-note';
import { LimitedCategories } from '@/features/notifications/components/limited-categories';
import { limitOf } from '@/features/notifications/domain/alert-state';
import { soundName, type Translate } from '@/features/notifications/domain/content';
import {
  addressInList,
  chosenSound,
  DEFAULT_SOUND,
  playedSound,
  type AlertSound,
} from '@/features/notifications/domain/sounds';
import { useAlertState } from '@/features/notifications/use-alert-state';
import { useNotificationActions } from '@/features/notifications/use-notification-actions';
import { useNotificationPreferences } from '@/features/notifications/use-notification-preferences';
import { useSoundChoice } from '@/features/notifications/use-sound-choice';
import { PRAYER_NAMES } from '@/features/prayer/domain/prayer-calculation';
import { space } from '@/theme/theme';

import { WerdSounds } from '../../modules/werd-sounds';

/** The sound of all prayer alerts, or with `prayer` in the link, of that prayer's alone. Android only. */
export default function NotificationSound() {
  const { t } = useTranslation();
  // Keys are built at run time, so the typed i18next function is widened here.
  const translate = t as unknown as Translate;
  const params = useLocalSearchParams<{ prayer?: string }>();
  const prayer = PRAYER_NAMES.find((name) => name === params.prayer) ?? null;
  const { preferences } = useNotificationPreferences();
  const { permission, levels, missing, isMissing } = useAlertState();
  const actions = useNotificationActions();
  const { choose, pickFromList, pickFile, copying, cancelCopy } = useSoundChoice(prayer);

  // Sunrise follows no other sound, so it has nothing to be the same as.
  const canFollow = prayer !== null && prayer !== 'sunrise';
  const follows = canFollow && !preferences.prayers[prayer].sound;
  const sound = prayer ? chosenSound(preferences, prayer) : preferences.prayerSound;
  const played = prayer ? playedSound(preferences, prayer) : sound;
  const gone = isMissing(sound);
  const limit = limitOf(played, { levels, missing });

  /** What the phone's list opens on. Nothing for silence, which the list does not have. */
  const marked = () => {
    if (sound.kind === 'silent') return null;
    return 'uri' in sound && !gone ? addressInList(sound.uri) : 'default';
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
            disabled={copying}
            onPress={() => void choose(null)}
          />
        ) : null}
        <OptionRow
          label={t('notifications.sounds.default')}
          selected={selected('default')}
          disabled={copying}
          onPress={() => void choose(DEFAULT_SOUND)}
        />
        <OptionRow
          label={t('notifications.sounds.phone')}
          detail={nameIf('phone')}
          selected={selected('phone')}
          disabled={copying}
          onPress={() => void pickFromList(title, marked())}
        />
        {sounds.canUseFiles ? (
          <OptionRow
            label={t('notifications.sounds.file')}
            detail={nameIf('file')}
            selected={selected('file')}
            disabled={copying}
            onPress={() => void pickFile()}
          />
        ) : null}
        <OptionRow
          label={t('notifications.sounds.silent')}
          selected={selected('silent')}
          disabled={copying}
          onPress={() => void choose({ kind: 'silent' })}
        />
      </View>

      {copying ? (
        <>
          <AppText accessibilityLiveRegion="polite">{t('notifications.sounds.copying')}</AppText>
          <Button
            label={t('notifications.sounds.stopCopying')}
            kind="secondary"
            onPress={cancelCopy}
          />
        </>
      ) : null}
      {gone ? <AppText color="danger">{t('notifications.sounds.goneNote')}</AppText> : null}
      {played !== sound ? <AppText>{t('notifications.sounds.moved')}</AppText> : null}

      {permission === 'granted' && limit ? (
        <LimitedCategories limited={[limit]} onOpen={() => void actions.openSettings('top')} />
      ) : null}
      <FailureNote failure={actions.failure} place="top" />

      {permission === 'granted' ? (
        <Button
          label={t('notifications.sounds.test')}
          kind="secondary"
          onPress={() => void actions.sendTest(played)}
        />
      ) : null}
      {permission !== null && permission !== 'granted' ? (
        <AppText color="danger">{t('notifications.permissionOff')}</AppText>
      ) : null}
      <FailureNote failure={actions.failure} place="test" />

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
