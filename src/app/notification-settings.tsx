import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { LinkRow } from '@/components/link-row';
import { NavGroup } from '@/components/nav-group';
import { OptionRow } from '@/components/option-row';
import { HEADER_EDGES, Screen } from '@/components/screen';
import { Section } from '@/components/section';
import { Stepper } from '@/components/stepper';
import { ToggleRow } from '@/components/toggle-row';
import { soundName, type Translate } from '@/features/notifications/domain/content';
import {
  MINUTES_PER_DAY,
  PRAYER_OFFSET_LIMIT,
  REMINDER_KEYS,
  REMINDER_OFFSET_LIMIT,
  REMINDER_PRAYER,
  type PrayerAlert,
  type Reminder,
  type ReminderKey,
} from '@/features/notifications/domain/preferences';
import { chosenSound, playedSound, type AlertSound } from '@/features/notifications/domain/sounds';
import { CAN_CHOOSE_SOUND, HAS_TIMING_CONTROLS } from '@/features/notifications/platform';
import { useNotificationActions } from '@/features/notifications/use-notification-actions';
import {
  useMissingSounds,
  useNotificationPreferences,
} from '@/features/notifications/use-notification-preferences';
import { PRAYER_NAMES } from '@/features/prayer/domain/prayer-calculation';
import { useFormatTime } from '@/features/prayer/use-format-time';
import { durationWords, timeWords } from '@/i18n/numbers';
import { useSettings } from '@/state/settings-store';
import type { PrayerName } from '@/state/settings-types';

/** Offsets move in steps of 5 minutes, clock times in steps of 15. */
const OFFSET_STEP = 5;
const CLOCK_STEP = 15;

export default function NotificationSettings() {
  const { t } = useTranslation();
  const language = useSettings((s) => s.language);
  const formatTime = useFormatTime('UTC');
  const router = useRouter();
  const { preferences, update } = useNotificationPreferences();
  const missing = useMissingSounds(preferences);
  const actions = useNotificationActions();

  const setMaster = (value: boolean) => {
    if (value) void actions.turnOn();
    else void update((p) => ({ ...p, enabled: false }));
  };

  const setPrayer = (prayer: PrayerName, change: Partial<PrayerAlert>) =>
    update((p) => ({
      ...p,
      prayers: { ...p.prayers, [prayer]: { ...p.prayers[prayer], ...change } },
    }));

  const setReminder = (key: ReminderKey, change: Partial<Reminder>) =>
    update((p) => ({
      ...p,
      reminders: { ...p.reminders, [key]: { ...p.reminders[key], ...change } },
    }));

  const offsetText = (offset: number) =>
    offset === 0
      ? t('notifications.atTheTime')
      : t(offset < 0 ? 'notifications.minutesBefore' : 'notifications.minutesAfter', {
          value: String(Math.abs(offset)),
        });
  const offsetWords = (offset: number) =>
    offset === 0
      ? t('notifications.atTheTime')
      : t(offset < 0 ? 'notifications.spokenBefore' : 'notifications.spokenAfter', {
          duration: durationWords(0, Math.abs(offset), language),
        });
  // Rounded, because a time saved between two steps is a fraction of a step.
  const clockText = (minutes: number) =>
    formatTime(new Date(Date.UTC(2000, 0, 1, 0, Math.round(minutes))));

  const soundOf = (sound: AlertSound) =>
    'uri' in sound && missing.has(sound.uri)
      ? t('notifications.sounds.gone')
      : soundName(sound, t as unknown as Translate);

  const permissionMissing =
    preferences.enabled && actions.permission !== null && actions.permission !== 'granted';

  return (
    <Screen edges={HEADER_EDGES}>
      <Section title={t('notifications.title')}>
        <ToggleRow
          label={t('notifications.master')}
          value={preferences.enabled}
          onChange={setMaster}
        />
        {permissionMissing ? (
          <AppText color="danger">{t('notifications.permissionOff')}</AppText>
        ) : null}
        {actions.refused && actions.permission === 'askable' ? (
          <AppText color="muted">{t('notifications.denied')}</AppText>
        ) : null}
        {actions.permission === 'blocked' ? (
          <AppText color="muted">{t('notifications.blocked')}</AppText>
        ) : null}
        {actions.failed ? <ErrorText>{t('notifications.actionFailed')}</ErrorText> : null}
      </Section>

      {preferences.enabled ? (
        <>
          {CAN_CHOOSE_SOUND ? (
            <NavGroup
              rows={[
                {
                  key: 'sound',
                  icon: 'bell',
                  title: t('notifications.prayerSound'),
                  detail: soundOf(preferences.prayerSound),
                  onPress: () => router.push('/notification-sound'),
                },
              ]}
            />
          ) : null}

          <Section
            title={t('notifications.prayersSection')}
            body={t(
              CAN_CHOOSE_SOUND
                ? 'notifications.prayersBody'
                : 'notifications.prayersBodyDefaultSound',
            )}
          >
            {PRAYER_NAMES.map((prayer) => {
              const alert = preferences.prayers[prayer];
              const name = t(`prayers.${prayer}`);
              return (
                <ToggleRow
                  key={prayer}
                  label={name}
                  detail={prayer === 'sunrise' ? t('notifications.sunriseNote') : undefined}
                  value={alert.enabled}
                  onChange={(enabled) => void setPrayer(prayer, { enabled })}
                >
                  {alert.enabled ? (
                    <>
                      <Stepper
                        id={`alert-${prayer}`}
                        bare
                        label={t('notifications.alertTime')}
                        name={name}
                        value={alert.offsetMinutes / OFFSET_STEP}
                        min={-PRAYER_OFFSET_LIMIT / OFFSET_STEP}
                        max={PRAYER_OFFSET_LIMIT / OFFSET_STEP}
                        display={(steps) => offsetText(steps * OFFSET_STEP)}
                        spoken={(steps) => offsetWords(steps * OFFSET_STEP)}
                        onChange={(steps) =>
                          setPrayer(prayer, { offsetMinutes: steps * OFFSET_STEP })
                        }
                      />
                      {CAN_CHOOSE_SOUND ? (
                        <LinkRow
                          label={t('notifications.sound')}
                          name={t('notifications.soundFor', { prayer: name })}
                          value={
                            alert.sound || prayer === 'sunrise'
                              ? soundOf(chosenSound(preferences, prayer))
                              : t('notifications.sounds.same')
                          }
                          onPress={() =>
                            router.push({ pathname: '/notification-sound', params: { prayer } })
                          }
                        />
                      ) : null}
                      {CAN_CHOOSE_SOUND &&
                      playedSound(preferences, prayer) !== chosenSound(preferences, prayer) ? (
                        <AppText variant="small" color="muted">
                          {t('notifications.sounds.moved')}
                        </AppText>
                      ) : null}
                    </>
                  ) : null}
                </ToggleRow>
              );
            })}
          </Section>

          <Section
            title={t('notifications.remindersSection')}
            body={t('notifications.remindersBody')}
          >
            {REMINDER_KEYS.map((key) => (
              <ReminderCard
                key={key}
                id={key}
                label={t(`notifications.reminders.${key}`)}
                prayer={t(`prayers.${REMINDER_PRAYER[key]}`)}
                reminder={preferences.reminders[key]}
                // Not offsetText: the label of the row says "after" already.
                offsetText={(minutes) => t('prayerSettings.minutes', { value: String(minutes) })}
                offsetWords={offsetWords}
                clockText={clockText}
                clockWords={(minutes) => timeWords(clockText(minutes), language)}
                onChange={(change) => setReminder(key, change)}
              />
            ))}
          </Section>
        </>
      ) : null}

      <Section
        title={t('notifications.reliability')}
        body={t(
          HAS_TIMING_CONTROLS
            ? 'notifications.reliabilityBody'
            : 'notifications.reliabilityBodyIos',
        )}
      >
        <AppText>
          {actions.permission === 'granted'
            ? t('notifications.permissionOn')
            : t('notifications.permissionOff')}
        </AppText>
        {actions.permission !== null && actions.permission !== 'granted' ? (
          <Button
            label={
              actions.permission === 'blocked'
                ? t('onboarding.openSystemSettings')
                : t('notifications.allow')
            }
            kind="secondary"
            onPress={() =>
              void (actions.permission === 'blocked' ? actions.openSettings() : actions.turnOn())
            }
          />
        ) : null}
        {HAS_TIMING_CONTROLS ? (
          <>
            {actions.exact !== null ? (
              <AppText>
                {actions.exact ? t('notifications.exactOn') : t('notifications.exactOff')}
              </AppText>
            ) : null}
            {actions.exact === false ? (
              <Button
                label={t('notifications.allowExact')}
                kind="secondary"
                onPress={() => void actions.allowExact()}
              />
            ) : null}
            <AppText color="muted">{t('notifications.battery')}</AppText>
            <Button
              label={t('notifications.openBattery')}
              kind="secondary"
              onPress={() => void actions.openBattery()}
            />
          </>
        ) : null}
        {actions.scheduled !== null ? (
          <AppText variant="small" color="muted">
            {t('notifications.scheduled', { count: String(actions.scheduled) })}
          </AppText>
        ) : null}
        {actions.permission === 'granted' ? (
          <Button
            label={t('notifications.test')}
            kind="secondary"
            onPress={() => void actions.sendTest()}
          />
        ) : null}
      </Section>
    </Screen>
  );
}

function ReminderCard({
  id,
  label,
  prayer,
  reminder,
  offsetText,
  offsetWords,
  clockText,
  clockWords,
  onChange,
}: {
  id: ReminderKey;
  label: string;
  prayer: string;
  reminder: Reminder;
  offsetText(minutes: number): string;
  offsetWords(minutes: number): string;
  clockText(minutes: number): string;
  clockWords(minutes: number): string;
  onChange(change: Partial<Reminder>): Promise<boolean>;
}) {
  const { t } = useTranslation();
  return (
    <ToggleRow
      label={label}
      value={reminder.enabled}
      onChange={(enabled) => void onChange({ enabled })}
    >
      {reminder.enabled ? (
        <>
          <OptionRow
            bare
            label={t('notifications.afterPrayer', { prayer })}
            selected={reminder.mode === 'prayer'}
            onPress={() => void onChange({ mode: 'prayer' })}
          />
          <OptionRow
            bare
            label={t('notifications.atClock')}
            selected={reminder.mode === 'clock'}
            onPress={() => void onChange({ mode: 'clock' })}
          />
          {/* With keys, so one does not take over the taps of the other when the mode changes. */}
          {reminder.mode === 'prayer' ? (
            <Stepper
              key="offset"
              id={`reminder-${id}-offset`}
              bare
              label={t('notifications.minutesAfterPrayer', { prayer })}
              name={label}
              value={reminder.offsetMinutes / OFFSET_STEP}
              min={0}
              max={REMINDER_OFFSET_LIMIT / OFFSET_STEP}
              display={(steps) => offsetText(steps * OFFSET_STEP)}
              spoken={(steps) => offsetWords(steps * OFFSET_STEP)}
              onChange={(steps) => onChange({ offsetMinutes: steps * OFFSET_STEP })}
            />
          ) : (
            <Stepper
              key="clock"
              id={`reminder-${id}-clock`}
              bare
              label={t('notifications.clockTime')}
              name={label}
              value={reminder.clockMinutes / CLOCK_STEP}
              min={0}
              max={MINUTES_PER_DAY / CLOCK_STEP - 1}
              display={(steps) => clockText(steps * CLOCK_STEP)}
              spoken={(steps) => clockWords(steps * CLOCK_STEP)}
              onChange={(steps) => onChange({ clockMinutes: steps * CLOCK_STEP })}
            />
          )}
        </>
      ) : null}
    </ToggleRow>
  );
}
