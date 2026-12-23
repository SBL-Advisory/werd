import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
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
import { formatTime } from '@/features/prayer/domain/format';
import { PRAYER_NAMES } from '@/features/prayer/domain/prayer-calculation';
import { useSettings } from '@/state/settings-store';
import type { PrayerName } from '@/state/settings-types';

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** Offsets move in steps of 5 minutes, clock times in steps of 15. */
const OFFSET_STEP = 5;
const CLOCK_STEP = 15;

export default function NotificationSettings() {
  const { t } = useTranslation();
  const language = useSettings((s) => s.language);
  const router = useRouter();
  const { preferences, update } = useNotificationPreferences();
  const missing = useMissingSounds(preferences);
  const actions = useNotificationActions();

  const setMaster = (value: boolean) => {
    if (value) void actions.turnOn();
    else update((p) => ({ ...p, enabled: false }));
  };

  const setPrayer = (prayer: PrayerName, change: Partial<PrayerAlert>) =>
    update((p) => ({
      ...p,
      prayers: { ...p.prayers, [prayer]: { ...p.prayers[prayer], ...change } },
    }));

  /** Moves a prayer's offset by whole steps from its latest saved value. */
  const stepPrayer = (prayer: PrayerName, step: number) =>
    update((p) => {
      const alert = p.prayers[prayer];
      const offsetMinutes = clamp(
        alert.offsetMinutes + step * OFFSET_STEP,
        -PRAYER_OFFSET_LIMIT,
        PRAYER_OFFSET_LIMIT,
      );
      return { ...p, prayers: { ...p.prayers, [prayer]: { ...alert, offsetMinutes } } };
    });

  /** Changes a reminder, computing the change from its latest saved value. */
  const setReminder = (key: ReminderKey, change: (r: Reminder) => Partial<Reminder>) =>
    update((p) => ({
      ...p,
      reminders: { ...p.reminders, [key]: { ...p.reminders[key], ...change(p.reminders[key]) } },
    }));

  const offsetText = (offset: number) =>
    offset === 0
      ? t('notifications.atTheTime')
      : t(offset < 0 ? 'notifications.minutesBefore' : 'notifications.minutesAfter', {
          value: String(Math.abs(offset)),
        });
  const clockText = (value: number) =>
    formatTime(new Date(Date.UTC(2000, 0, 1, 0, value)), 'UTC', language);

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
        {actions.failed ? (
          <AppText color="danger">{t('notifications.actionFailed')}</AppText>
        ) : null}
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
                  onChange={(enabled) => setPrayer(prayer, { enabled })}
                >
                  {alert.enabled ? (
                    <>
                      <Stepper
                        bare
                        label={t('notifications.alertTime')}
                        name={name}
                        value={alert.offsetMinutes / OFFSET_STEP}
                        min={-PRAYER_OFFSET_LIMIT / OFFSET_STEP}
                        max={PRAYER_OFFSET_LIMIT / OFFSET_STEP}
                        display={offsetText(alert.offsetMinutes)}
                        onChange={(_, step) => stepPrayer(prayer, step)}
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
                label={t(`notifications.reminders.${key}`)}
                prayer={t(`prayers.${REMINDER_PRAYER[key]}`)}
                reminder={preferences.reminders[key]}
                offsetDisplay={offsetText(preferences.reminders[key].offsetMinutes)}
                clockDisplay={clockText(preferences.reminders[key].clockMinutes)}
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
  label,
  prayer,
  reminder,
  offsetDisplay,
  clockDisplay,
  onChange,
}: {
  label: string;
  prayer: string;
  reminder: Reminder;
  offsetDisplay: string;
  clockDisplay: string;
  onChange: (change: (r: Reminder) => Partial<Reminder>) => void;
}) {
  const { t } = useTranslation();
  return (
    <ToggleRow
      label={label}
      value={reminder.enabled}
      onChange={(enabled) => onChange(() => ({ enabled }))}
    >
      {reminder.enabled ? (
        <>
          <OptionRow
            bare
            label={t('notifications.afterPrayer', { prayer })}
            selected={reminder.mode === 'prayer'}
            onPress={() => onChange(() => ({ mode: 'prayer' }))}
          />
          <OptionRow
            bare
            label={t('notifications.atClock')}
            selected={reminder.mode === 'clock'}
            onPress={() => onChange(() => ({ mode: 'clock' }))}
          />
          {reminder.mode === 'prayer' ? (
            <Stepper
              bare
              label={t('notifications.minutesAfterPrayer', { prayer })}
              name={label}
              value={reminder.offsetMinutes / OFFSET_STEP}
              min={0}
              max={REMINDER_OFFSET_LIMIT / OFFSET_STEP}
              display={offsetDisplay}
              onChange={(_, step) =>
                onChange((r) => ({
                  offsetMinutes: clamp(
                    r.offsetMinutes + step * OFFSET_STEP,
                    0,
                    REMINDER_OFFSET_LIMIT,
                  ),
                }))
              }
            />
          ) : (
            <Stepper
              bare
              label={t('notifications.clockTime')}
              name={label}
              value={Math.round(reminder.clockMinutes / CLOCK_STEP)}
              min={0}
              max={MINUTES_PER_DAY / CLOCK_STEP - 1}
              display={clockDisplay}
              onChange={(_, step) =>
                onChange((r) => ({
                  // Snapped to the 15-minute grid, then stepped.
                  clockMinutes: clamp(
                    (Math.round(r.clockMinutes / CLOCK_STEP) + step) * CLOCK_STEP,
                    0,
                    MINUTES_PER_DAY - CLOCK_STEP,
                  ),
                }))
              }
            />
          )}
        </>
      ) : null}
    </ToggleRow>
  );
}
