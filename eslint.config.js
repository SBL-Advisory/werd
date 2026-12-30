// https://docs.expo.dev/guides/using-eslint/
const { defineConfig, globalIgnores } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierRecommended = require('eslint-plugin-prettier/recommended');

// Werd is Arabic-first and right-to-left. Layout must use start/end so it
// mirrors correctly in both directions. These selectors reject the physical
// left/right style keys and values inside app code.
const PHYSICAL_SIDE_KEY =
  /^(margin|padding|border)(Left|Right)|^border(Top|Bottom)(Left|Right)Radius$|^(left|right)$/;

/** A property of a style, with its name quoted or not. */
const styleKey = (name) =>
  `ObjectExpression > Property:matches([key.name=${name}], [key.value=${name}])`;

const NOT_COMPARED = ':not(BinaryExpression > Literal)';

/** `Icon` turns the arrows around itself, so a flip anywhere else turns them back. */
const flip = {
  selector: ':matches(Identifier[name="scaleX"], Literal[value=/scaleX/])',
  message: 'Icon turns arrows around in RTL by itself: do not flip with scaleX.',
};

const restricted = [
  {
    selector: styleKey(PHYSICAL_SIDE_KEY),
    message: 'Use start/end instead of left/right so the layout mirrors in RTL.',
  },
  {
    // Anywhere in the value, so that a choice such as `isRTL ? 'right' : 'left'`
    // counts, but not what a value is only compared with.
    selector: `${styleKey('/^(textAlign|alignSelf)$/')} Literal[value=/^(left|right)$/]${NOT_COMPARED}`,
    message: "Use 'auto', 'center' or a start/end value instead of left/right.",
  },
  {
    selector: `${styleKey('/^writingDirection$/')} Literal[value=/^(ltr|rtl)$/]${NOT_COMPARED}`,
    message: 'Let the layout direction decide the writing direction.',
  },
  {
    // Android cuts a title after two lines, and calls a button without a name OK in Arabic too.
    selector:
      'CallExpression[callee.object.name="Alert"][callee.property.name="alert"]:matches([arguments.length<3], [arguments.1.type="Identifier"][arguments.1.name="undefined"])',
    message: 'Use showMessage, or give Alert.alert a message and named buttons.',
  },
];

module.exports = defineConfig([
  globalIgnores(['dist/*', 'android/*', 'ios/*', 'coverage/*', '.expo/*']),
  expoConfig,
  prettierRecommended,
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: { 'no-restricted-syntax': ['error', ...restricted, flip] },
  },
  {
    files: ['src/components/icons.tsx'],
    rules: { 'no-restricted-syntax': ['error', ...restricted] },
  },
]);
