import { render, screen } from '@testing-library/react-native';
import { StyleSheet, type StyleProp } from 'react-native';

import { Segmented } from '@/components/segmented';
import { light } from '@/theme/colors';

type Node = ReturnType<typeof screen.getByText>;

const flat = (node: Node) =>
  (StyleSheet.flatten(node.props.style as StyleProp<object>) ?? {}) as Record<string, unknown>;

const OPTIONS = [
  { value: 'a', label: 'A' },
  { value: 'b', label: 'B' },
] as const;

/** The view drawn behind an option's name. */
const pill = (name: string) => {
  const found = screen.getByText(name).parent;
  if (!found) throw new Error(`nothing is drawn behind ${name}`);
  return found;
};

describe('a choice among a few options', () => {
  it('has a view for each option before it is chosen, so that Android keeps it rounded', async () => {
    const choice = (value: 'a' | 'b') => (
      <Segmented label="Choice" options={OPTIONS} value={value} onChange={() => {}} />
    );
    await render(choice('a'));
    for (const name of ['A', 'B']) {
      expect(pill(name).props.collapsable).toBe(false);
      expect(flat(pill(name)).borderRadius).toBeGreaterThan(0);
    }
    expect(flat(pill('B')).backgroundColor).toBeUndefined();

    await screen.rerender(choice('b'));
    expect(flat(pill('B')).backgroundColor).toBe(light.accent);
  });
});
