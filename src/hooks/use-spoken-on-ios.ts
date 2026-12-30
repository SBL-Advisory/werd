import { useEffect } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

/** Reads a message aloud on iOS when it appears. Android does it by the live region. */
export function useSpokenOnIos(message: string | null) {
  useEffect(() => {
    if (Platform.OS === 'ios' && message !== null) {
      AccessibilityInfo.announceForAccessibility(message);
    }
  }, [message]);
}
