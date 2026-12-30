import { configure, renderRouter, type RenderRouterResult } from 'expo-router/testing-library';

// The first test of a file loads every screen, which takes long on a busy machine.
jest.setTimeout(60_000);
configure({ asyncUtilTimeout: 20_000 });

let app: RenderRouterResult | null = null;

/** Opens the whole app, from its real root layout, at an address. */
export async function openApp(address = '/'): Promise<void> {
  app = await renderRouter('src/app', { initialUrl: address });
}

/** The address of the screen in view. */
export const pathname = () => app?.getPathname();
