import { render, screen } from '@testing-library/react-native';

import { ZikrCard } from '@/features/azkar/components/zikr-card';
import { en } from '@/i18n/en';
import { readyI18n } from '@/i18n';

import { zikr } from '../helpers/azkar-fixture';

it('offers VoiceOver no action beside the press that opens the references', async () => {
  await readyI18n('en');
  const nothing = () => {};
  await render(
    <ZikrCard
      zikr={zikr('dorar-1')}
      heading="Heading"
      count={0}
      target={3}
      fontSize={24}
      favorite={false}
      inWerd={false}
      onCount={nothing}
      onFavorite={nothing}
      onWerd={nothing}
      onCopy={nothing}
      onShare={nothing}
    />,
  );
  const toggle = screen.getByRole('button', { name: en.azkar.references });
  expect(toggle.props.accessibilityActions).toBeUndefined();
});
