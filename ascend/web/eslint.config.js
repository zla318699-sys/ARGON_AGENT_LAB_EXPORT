import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Installed for later phases but locked out of the app until the plan opens them:
// WebGL and 3D (Phase 8), GSAP (deferred), tldraw (licence key needed in production)
// and Motion Canvas (a video tool).
const LOCKED = [
  'three',
  'three/*',
  '@react-three/*',
  'postprocessing',
  '@google/model-viewer',
  '@dimforge/*',
  '@theatre/*',
  '@gltf-transform/*',
  'meshoptimizer',
  'gsap',
  'gsap/*',
  'tldraw',
  '@motion-canvas/*',
];

export default tseslint.config(
  { ignores: ['dist', 'storybook-static', 'public/sw.js', 'test-results', 'playwright-report'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: LOCKED, message: 'Locked in Phase 1; see docs/REFERENCES.md.' }] },
      ],
    },
  },
);
