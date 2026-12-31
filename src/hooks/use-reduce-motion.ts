import { AccessibilityInfo } from 'react-native';

import { useAccessibilitySetting } from './use-accessibility-setting';

const read = () => AccessibilityInfo.isReduceMotionEnabled();

/** Whether the phone asks for less motion. Decoration that moves stays still then. */
export function useReduceMotion(): boolean {
  return useAccessibilitySetting(read, 'reduceMotionChanged');
}
