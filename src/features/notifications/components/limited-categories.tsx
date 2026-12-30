import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';

import type { LimitedCategory } from '../domain/alert-state';
import type { Translate } from '../domain/content';
import { channelOf } from '../domain/sounds';
import { channelName } from '../platform';

/** Names the categories the user turned off or silenced in the phone's settings, with the way there. */
export function LimitedCategories({
  limited,
  onOpen,
}: {
  limited: LimitedCategory[];
  onOpen(): void;
}) {
  const { t } = useTranslation();
  if (limited.length === 0) return null;
  return (
    <>
      {limited.map(({ sound, level }) => (
        <AppText key={sound ? channelOf(sound) : 'reminders'} color="danger">
          {t(level === 'off' ? 'notifications.categoryOff' : 'notifications.categoryQuiet', {
            name: channelName(sound, t as unknown as Translate),
          })}
        </AppText>
      ))}
      <Button label={t('onboarding.openSystemSettings')} kind="secondary" onPress={onOpen} />
    </>
  );
}
