// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    // Only src/db may touch SQLite. Everything else goes through the repositories.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/db/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: 'expo-sqlite', message: 'Use the repositories in src/db.' }],
          patterns: [{ group: ['**/db/connection'], message: 'Use the repositories in src/db.' }],
        },
      ],
    },
  },
]);
