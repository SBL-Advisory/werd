/**
 * Stand-ins for the parts of the app that talk to the phone, for tests that
 * open the whole app. Each is used in a jest.mock factory.
 */
export const platformMock = {
  setForegroundHandler: () => {},
  notificationPermission: jest.fn(async () => 'askable'),
  requestNotificationPermission: jest.fn(async () => 'granted'),
  exactTimingAllowed: async () => true,
  categoryLevels: async () => new Map(),
  missingSounds: async () => new Set(),
};

export const syncMock = { syncNotifications: jest.fn(async () => {}), onSynced: () => () => {} };

export const splashMock = {
  preventAutoHideAsync: async () => true,
  hide: jest.fn(),
  hideAsync: async () => splashMock.hide(),
};
