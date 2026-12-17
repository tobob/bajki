// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // src/vendor: copied from the Pastelki repo by tools/sync-stories.mjs; content: generated data
    ignores: ['dist/*', 'ios/*', 'android/*', 'src/vendor/*', 'content/*', 'src/content/generated.ts'],
  },
]);
