import { AppState } from 'react-native';
import { create } from 'zustand';

import { showMessage } from '@/components/show-message';
import { i18n } from '@/i18n';
import { useSettings } from '@/state/settings-store';

import { changePreferences } from './change-preferences';
import type { PhoneState } from './domain/alert-state';
import { soundsIn } from './domain/sounds';
import {
  categoryLevels,
  exactTimingAllowed,
  missingSounds,
  notificationPermission,
} from './platform';
import { onSynced } from './sync';

const UNREAD: PhoneState = { permission: null, exact: null, levels: null, missing: new Set() };

/**
 * What the phone allows Werd, read once for all screens: when the first of them
 * opens, and on each return to the app, since the user changes it in the
 * system's settings. Use it through `useAlertState`.
 */
export const usePhoneState = create<PhoneState>(() => UNREAD);

const read: { [K in keyof PhoneState]: () => Promise<PhoneState[K]> } = {
  permission: notificationPermission,
  exact: exactTimingAllowed,
  levels: categoryLevels,
  missing: () => missingSounds(soundsIn(useSettings.getState().notifications)),
};
const KEYS = Object.keys(read) as (keyof PhoneState)[];

/** Counts what was asked or learned last, so that an answer that comes late changes nothing. */
const latest: Record<keyof PhoneState, number> = { permission: 0, exact: 0, levels: 0, missing: 0 };

/** Each part by itself: one that is slow or fails holds up no other. */
async function refresh<K extends keyof PhoneState>(key: K): Promise<void> {
  const turn = ++latest[key];
  try {
    const value = await read[key]();
    if (turn === latest[key]) learn({ [key]: value });
  } catch (error) {
    console.warn(`Notification state could not be read: ${key}`, error);
  }
}

/** Takes over what an action was just told by the phone, or what was read. */
export function learn(change: Partial<PhoneState>): void {
  for (const key of KEYS) if (key in change) latest[key]++;
  usePhoneState.setState(change);
  if (change.permission === 'granted') void finishTurningOn();
}

let screens = 0;
let stop = () => {};

/** Keeps the state current until the returned function is called. An effect, for as many screens as there are. */
export function watchPhone(): () => void {
  if (screens++ === 0) stop = start();
  return () => {
    if (--screens === 0) stop();
  };
}

function start(): () => void {
  const refreshAll = () => KEYS.forEach((key) => void refresh(key));
  refreshAll();
  const subscription = AppState.addEventListener('change', (state) => {
    if (state === 'active') refreshAll();
  });
  // A sync makes the categories of newly chosen sounds and removes old ones.
  const synced = onSynced(() => void refresh('levels'));
  const changed = useSettings.subscribe((now, before) => {
    if (now.notifications !== before.notifications) void refresh('missing');
  });
  return () => {
    subscription.remove();
    synced();
    changed();
    // Unwatched, it would grow old without a sign of it.
    learn(UNREAD);
  };
}

/** How long after asking for alerts, allowing them in the system's settings still counts as the answer. */
const ANSWER_MS = 10 * 60_000;

let askedAt: number | null = null;

/** The user asked for alerts and the phone does not allow them yet. */
export function awaitPermission(): void {
  askedAt = Date.now();
}

/** The user no longer wants them. */
export function stopAwaitingPermission(): void {
  askedAt = null;
}

/** Turns alerts on for someone who asked for them here and has just allowed them in the system's settings. */
async function finishTurningOn(): Promise<void> {
  const waited = askedAt === null ? Infinity : Date.now() - askedAt;
  askedAt = null;
  if (waited < 0 || waited > ANSWER_MS) return;
  if (useSettings.getState().notifications.enabled) return;
  if (!(await changePreferences((p) => ({ ...p, enabled: true })))) {
    showMessage(i18n.t('common.saveFailed'));
  }
}
