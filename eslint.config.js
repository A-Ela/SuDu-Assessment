import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import vue from 'eslint-plugin-vue';
import globals from 'globals';

export default [
  { ignores: ['**/dist/**', '**/coverage/**', '**/data/**'] },
  js.configs.recommended,
  ...vue.configs['flat/recommended'],
  {
    files: ['backend/**/*.js', '*.js', 'frontend/vite.config.js'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['frontend/src/**/*.{js,vue}', 'frontend/tests/**/*.js'],
    languageOptions: { globals: globals.browser },
  },
  {
    rules: {
      eqeqeq: 'error',
      'prefer-const': 'error',
      'no-var': 'error',
    },
  },
  prettier, // leave all formatting to Prettier
];
