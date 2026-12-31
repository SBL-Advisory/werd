import { fireEvent, render, screen } from '@testing-library/react-native';

import LibraryNodeScreen from '@/app/library/[node]';
import { en } from '@/i18n/en';
import { readyI18n } from '@/i18n';
import { useSettings } from '@/state/settings-store';

import { fixtureBundle } from '../helpers/azkar-fixture';

const mockSections = Array.from({ length: 121 }, (_, i) => ({
  id: `sec-${i + 1}`,
  title: `Section ${i + 1}`,
  itemIds: ['dorar-1'],
  children: [],
}));
const mockBundle = {
  ...fixtureBundle(),
  library: [
    { id: 'long', title: 'Long chapter', itemIds: ['dorar-1', 'dorar-2'], children: mockSections },
    { id: 'short', title: 'Short chapter', itemIds: ['dorar-1'], children: [] },
  ],
};
const mockPush = jest.fn();
let mockNode = 'long';
jest.mock('@/features/azkar/content', () => ({ azkarBundle: () => mockBundle }));
jest.mock('expo-router', () => ({
  router: { push: (to: unknown) => mockPush(to) },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({ node: mockNode }),
}));

beforeEach(async () => {
  await readyI18n('en');
  useSettings.setState({ language: 'en' });
});

it('draws only the first rows of a long section before it shows', async () => {
  mockNode = 'long';
  await render(<LibraryNodeScreen />);
  const rows = screen.getAllByRole('button', { name: /^Section/ });
  expect(rows.length).toBeGreaterThanOrEqual(12);
  expect(rows.length).toBeLessThan(40);
  await fireEvent.press(rows[2]!);
  expect(mockPush).toHaveBeenLastCalledWith({
    pathname: '/azkar/[list]',
    params: { list: 'library:sec-3' },
  });
});

it("puts the section's own azkar first, under no heading", async () => {
  mockNode = 'long';
  await render(<LibraryNodeScreen />);
  expect(screen.getAllByRole('button')[0]!.props.accessibilityLabel).toMatch(/^Long chapter/);
  expect(screen.getByRole('header', { name: en.azkar.sections })).toBeTruthy();
});

it('has no heading for sections it does not have', async () => {
  mockNode = 'short';
  await render(<LibraryNodeScreen />);
  expect(screen.getAllByRole('button')).toHaveLength(1);
  expect(screen.queryByRole('header')).toBeNull();
});
