import { render } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { ErrorText } from '@/components/error-text';

// iOS has no live regions, so the text would appear in silence.
it('reads a failure aloud on an iPhone when it appears', async () => {
  const { rerender } = await render(<ErrorText>Not saved</ErrorText>);
  await rerender(<ErrorText>Not saved</ErrorText>);
  expect((AccessibilityInfo.announceForAccessibility as jest.Mock).mock.calls).toEqual([
    ['Not saved'],
  ]);
});
