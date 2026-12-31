import { useWindowDimensions } from 'react-native';

import { AppText, type AppTextProps } from '@/components/app-text';

import { sourceType, wordingType, type SourceVariant } from './source-type';

type Props = Omit<AppTextProps, 'variant' | 'allowFontScaling' | 'maxFontSizeMultiplier'> &
  /** `maxScale` is the most it grows with the system's text size, where its line is short. */
  (
    | { variant: SourceVariant; size?: undefined; maxScale?: number }
    /** The wording of a zikr or a verse, at a size of the Azkar text size scale. */
    | { variant: 'zikr'; size: number; maxScale?: undefined }
  );

/**
 * Text from the sources, and the small print next to it. It carries vowel marks, so its lines have to
 * grow as its letters do.
 */
export function SourceText({ variant, size, maxScale = Infinity, style, ...rest }: Props) {
  const { fontScale, width } = useWindowDimensions();
  const scaled =
    variant === 'zikr'
      ? wordingType(size, fontScale, width)
      : sourceType(variant, Math.min(fontScale, maxScale));
  return <AppText {...rest} variant={variant} allowFontScaling={false} style={[scaled, style]} />;
}
