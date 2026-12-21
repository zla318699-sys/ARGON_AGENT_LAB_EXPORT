import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Heavy libraries stay out of the app until the task that needs them adds them on purpose.
const LOCKED = ['three', 'three/*', '@react-three/*', 'gsap', 'gsap/*', 'lenis', '@splinetool/*'];

export default tseslint.config(
  { ignores: ['dist', 'dev-dist', 'coverage', 'test-results', 'playwright-report', 'src/api/schema.d.ts'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.strict],
    languageOptions: { globals: { ...globals.browser } },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: LOCKED, message: 'Not allowed yet; see docs/REFERENCES.md.' }] },
      ],
      // Auth tokens never go to web storage (spec 14). Theme and language use the ui store only.
      'no-restricted-properties': [
        'error',
        { object: 'window', property: 'sessionStorage', message: 'sessionStorage is not used (spec 14).' },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'sessionStorage', message: 'sessionStorage is not used (spec 14).' },
        { name: 'localStorage', message: 'Use src/app/ui-store.ts: theme and language only (spec 14).' },
      ],
    },
  },
  {
    files: ['src/app/ui-store.ts', 'src/app/ui-store.test.ts', 'e2e/**', 'public/**'],
    rules: { 'no-restricted-globals': 'off' },
  },
  {
    // Tests assert what exists, and read web storage to prove nothing sensitive was written there.
    files: ['src/**/*.test.{ts,tsx}', 'src/test/**'],
    rules: { '@typescript-eslint/no-non-null-assertion': 'off', 'no-restricted-globals': 'off' },
  },
  {
    files: ['vite.config.ts', 'playwright.config.ts', 'e2e/**', 'build/**', 'scripts/**'],
    languageOptions: { globals: { ...globals.node } },
  },
);
