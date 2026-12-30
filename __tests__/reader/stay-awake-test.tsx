import { act, render } from '@testing-library/react-native';
import { AppState } from 'react-native';

import { AWAKE_MS, useStayAwake } from '@/hooks/use-stay-awake';

const mockOn = new Set<string>();
jest.mock('expo-keep-awake', () => ({
  activateKeepAwakeAsync: async (tag: string) => void mockOn.add(tag),
  deactivateKeepAwake: async (tag: string) => void mockOn.delete(tag),
}));
let mockFocused = true;
jest.mock('expo-router', () => ({ useIsFocused: () => mockFocused }));

let touch: () => void;
function Reading() {
  touch = useStayAwake();
  return null;
}
const wait = (ms: number) => act(async () => jest.advanceTimersByTime(ms));
const on = () => mockOn.size > 0;

let appState: (state: 'active' | 'background') => void;

beforeEach(() => {
  jest.useFakeTimers();
  mockOn.clear();
  mockFocused = true;
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    appState = listener as never;
    return { remove: () => {} } as never;
  });
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

it('keeps the screen on while it is in view, and lets go when it is left', async () => {
  const { unmount } = await render(<Reading />);
  expect(on()).toBe(true);
  await unmount();
  expect(on()).toBe(false);
  await wait(AWAKE_MS * 2);
  expect(on()).toBe(false);
});

it('lets go some minutes after the last touch, and holds on again at the next', async () => {
  await render(<Reading />);
  await wait(AWAKE_MS - 1000);
  await act(async () => touch());
  await wait(AWAKE_MS - 1000);
  expect(on()).toBe(true);
  await wait(1000);
  expect(on()).toBe(false);
  await act(async () => touch());
  expect(on()).toBe(true);
});

it('lets go when another screen is opened over it', async () => {
  const { rerender } = await render(<Reading />);
  mockFocused = false;
  await rerender(<Reading />);
  expect(on()).toBe(false);
  mockFocused = true;
  await rerender(<Reading />);
  expect(on()).toBe(true);
});

it('starts again when the reader comes back to the app', async () => {
  await render(<Reading />);
  await act(async () => appState('background'));
  await wait(AWAKE_MS);
  expect(on()).toBe(false);
  await act(async () => appState('active'));
  expect(on()).toBe(true);
});

it('is not kept on by a touch that comes when another screen is over it', async () => {
  const { rerender, unmount } = await render(<Reading />);
  mockFocused = false;
  await rerender(<Reading />);
  await act(async () => touch());
  expect(on()).toBe(false);
  mockFocused = true;
  await rerender(<Reading />);
  await unmount();
  touch();
  expect(on()).toBe(false);
});
