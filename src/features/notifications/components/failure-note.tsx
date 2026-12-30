import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/app-text';

import type { ActionFailure, ActionPlace } from '../use-notification-actions';

/** Says that the action started here failed. Belongs right after its button. */
export function FailureNote({
  failure,
  place,
}: {
  failure: ActionFailure | null;
  place: ActionPlace;
}) {
  const { t } = useTranslation();
  if (failure?.place !== place) return null;
  return <AppText color="danger">{t(failure.text)}</AppText>;
}
