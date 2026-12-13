import { AppText } from './app-text';
import { Card } from './card';

/** Stands in for a feature that a later milestone builds. */
export function PlaceholderCard({ text }: { text: string }) {
  return (
    <Card>
      <AppText color="muted">{text}</AppText>
    </Card>
  );
}
