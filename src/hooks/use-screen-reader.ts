import { AccessibilityInfo } from 'react-native';

import { useAccessibilitySetting } from './use-accessibility-setting';

const read = () => AccessibilityInfo.isScreenReaderEnabled();

/** Whether TalkBack or VoiceOver is on. */
export function useScreenReader(): boolean {
  return useAccessibilitySetting(read, 'screenReaderChanged');
}
