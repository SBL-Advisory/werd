import { render, screen } from '@testing-library/react-native';

import { PlaceholderScreen } from '@/components/placeholder-screen';

describe('PlaceholderScreen', () => {
  it('renders its title as a header', async () => {
    await render(<PlaceholderScreen title="Prayer times" />);
    expect(screen.getByRole('header')).toHaveTextContent('Prayer times');
  });
});
