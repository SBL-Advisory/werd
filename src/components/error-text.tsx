import { useSpokenOnIos } from '@/hooks/use-spoken-on-ios';

import { AppText } from './app-text';

/** Says that something failed, on screen and aloud when it appears. */
export function ErrorText({ children }: { children: string }) {
  useSpokenOnIos(children);
  return (
    <AppText color="danger" accessibilityLiveRegion="polite">
      {children}
    </AppText>
  );
}
