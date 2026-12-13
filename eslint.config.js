// https://docs.expo.dev/guides/using-eslint/
const { defineConfig, globalIgnores } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierRecommended = require('eslint-plugin-prettier/recommended');

// Werd is Arabic-first and right-to-left. Layout must use start/end so it
// mirrors correctly in both directions. These selectors reject the physical
// left/right style keys and values inside app code.
const PHYSICAL_SIDE_KEY =
  /^(margin|padding|border)(Left|Right)|^border(Top|Bottom)(Left|Right)Radius$|^(left|right)$/;

const rtlRules = {
  'no-restricted-syntax': [
    'error',
    {
      selector: `ObjectExpression > Property[key.name=${PHYSICAL_SIDE_KEY}]`,
      message: 'Use start/end instead of left/right so the layout mirrors in RTL.',
    },
    {
      selector:
        'ObjectExpression > Property[key.name=/^(textAlign|alignSelf)$/][value.value=/^(left|right)$/]',
      message: "Use 'auto', 'center' or a start/end value instead of left/right.",
    },
    {
      selector:
        "ObjectExpression > Property[key.name='writingDirection'][value.value=/^(ltr|rtl)$/]",
      message: 'Let the layout direction decide the writing direction.',
    },
  ],
};

module.exports = defineConfig([
  globalIgnores(['dist/*', 'android/*', 'ios/*', 'coverage/*', '.expo/*']),
  expoConfig,
  prettierRecommended,
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: rtlRules,
  },
]);
