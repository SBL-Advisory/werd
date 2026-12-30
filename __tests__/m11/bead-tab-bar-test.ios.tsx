import { render, screen } from '@testing-library/react-native';
import type { MaterialTopTabBarProps } from 'expo-router/js-top-tabs';
import { Animated, I18nManager, StyleSheet } from 'react-native';

import { BeadTabBar } from '@/components/bead-tab-bar';

const NAMES = ['index', 'prayer', 'azkar', 'qibla', 'settings'];

function bar(selected: number, pager: number) {
  const routes = NAMES.map((name) => ({ key: name, name }));
  const props = {
    state: { index: selected, routes },
    descriptors: Object.fromEntries(NAMES.map((name) => [name, { options: { title: name } }])),
    emitter: { emit: () => ({ defaultPrevented: false }) },
    navigateToTab: () => {},
    position: new Animated.Value(pager),
    insets: { top: 0, bottom: 0, left: 0, right: 0 },
  };
  return <BeadTabBar {...(props as unknown as MaterialTopTabBarProps)} />;
}

/** How full each bead is, by the first animated layer in it. */
const fills = () =>
  screen.getAllByRole('button').map((tab) => {
    const [fill] = tab.queryAll((node) => {
      const style = StyleSheet.flatten(node.props.style) ?? {};
      return style.position === 'absolute' && style.opacity !== undefined;
    });
    return StyleSheet.flatten(fill!.props.style).opacity;
  });

afterEach(() => jest.restoreAllMocks());

it('fills the bead of the selected tab in Arabic, where the pager counts from the other end', async () => {
  jest.replaceProperty(I18nManager, 'isRTL', true);
  // The phone runs the animation, which Jest does not have. Here it ends at once.
  jest.spyOn(Animated, 'timing').mockImplementation((value, { toValue }) => {
    const start = () => (value as Animated.Value).setValue(toValue as number);
    return { start, stop: () => {} } as Animated.CompositeAnimation;
  });
  // Home is open, and the pager says that the last of the five is.
  await render(bar(0, 4));
  expect(fills()).toEqual([1, 0, 0, 0, 0]);

  await screen.rerender(bar(3, 1));
  // The value is read again only by the next render.
  await screen.rerender(bar(3, 1));
  expect(fills()).toEqual([0, 0, 0, 1, 0]);
});

it('follows the swipe in English', async () => {
  jest.replaceProperty(I18nManager, 'isRTL', false);
  await render(bar(0, 0.25));
  expect(fills()).toEqual([0.75, 0.25, 0, 0, 0]);
});
