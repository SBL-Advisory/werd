import { configure, renderRouter, type RenderRouterResult } from 'expo-router/testing-library';

// The first test of a file loads every screen, which takes long on a busy machine.
jest.setTimeout(60_000);
configure({ asyncUtilTimeout: 20_000 });

let app: RenderRouterResult | null = null;

/** Opens the whole app, from its real root layout. */
export async function openApp(): Promise<void> {
  app = await renderRouter('src/app');
}

/** The address of the screen in view. */
export const pathname = () => app?.getPathname();
