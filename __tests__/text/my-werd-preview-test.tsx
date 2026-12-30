import { render, screen } from '@testing-library/react-native';
import { Dimensions, StyleSheet } from 'react-native';

import MyWerdScreen from '@/app/my-werd';
import { useAzkar } from '@/features/azkar/azkar-store';
import { type } from '@/theme/typography';

import { fixtureBundle } from '../helpers/azkar-fixture';

const mockBundle = fixtureBundle();
jest.mock('@/features/azkar/content', () => ({ azkarBundle: () => mockBundle }));

it('does not grow the previews so far that their words are broken', async () => {
  expect(Dimensions.get('window').fontScale).toBe(2);
  useAzkar.setState({ myWerd: ['dorar-1'] });
  await render(<MyWerdScreen />);
  const preview = screen.getByText(/^Wording of dorar-1/);
  expect(StyleSheet.flatten(preview.props.style)).toMatchObject({
    fontSize: type.body.fontSize * 1.5,
    lineHeight: type.body.lineHeight * 1.5,
  });
});
