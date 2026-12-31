/**
 * The tests of one platform. They run through React Compiler as the app does
 * (`experiments.reactCompiler` in app.config.ts): Metro reads that option, and
 * Jest has to be told.
 */
function project(platform, testMatch) {
  const { transform } = require(`jest-expo/${platform}/jest-preset`);
  const [files, [babel, options]] = Object.entries(transform).find(([, use]) => use[1]?.caller);
  const caller = { ...options.caller, supportsReactCompiler: true };
  return {
    preset: `jest-expo/${platform}`,
    testMatch: [`<rootDir>/__tests__/**/${testMatch}`],
    transform: { [files]: [babel, { ...options, caller }] },
  };
}

module.exports = {
  // The first test of a file loads every screen, which takes long on a busy machine.
  testTimeout: 30_000,
  projects: [project('android', '*-test.[jt]s?(x)'), project('ios', '*-test.ios.[jt]s?(x)')],
};
