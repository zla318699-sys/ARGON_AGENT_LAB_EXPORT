/**
 * Browser suite. Run it with `npm run e2e`: that starts a throwaway database, the real API and the
 * production build, and passes the per-run demo password in ASCEND_E2E_PASSWORD.
 *
 * Playwright on this machine is evidence of responsive behaviour only. Installing the PWA on a real
 * phone is a separate, manual check (docs/REQUIREMENTS-TRACEABILITY.md).
 */
import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.ASCEND_E2E_BASE_URL;
if (!baseURL) {
  throw new Error(
    'Run the browser suite with `npm run e2e`: it starts the database, the API and the app first.',
  );
}

const screenshots = process.env.ASCEND_E2E_SCREENSHOTS === '1';

export default defineConfig({
  testDir: './e2e',
  outputDir: './test-results',
  // One worker: the tests share one server and some change a demo account (then restore it).
  workers: 1,
  fullyParallel: false,
  retries: 0,
  forbidOnly: true,
  reporter: [['list']],
  timeout: 45_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL,
    locale: 'ar-EG',
    timezoneId: 'Africa/Cairo',
    trace: 'off',
    screenshot: 'off',
    video: 'off',
  },
  projects: [
    { name: 'setup', testMatch: /sign-in\.setup\.ts/ },
    {
      name: 'phone',
      use: { ...devices['Pixel 7'] },
      dependencies: ['setup'],
      testMatch: /(auth|pwa)\.spec\.ts/,
    },
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
      dependencies: ['setup'],
      testMatch: /(auth|a11y|security|layout|design-system)\.spec\.ts/,
    },
    ...(screenshots
      ? [
          {
            name: 'screens',
            use: { ...devices['Desktop Chrome'] },
            dependencies: ['setup'],
            testMatch: /screens\.spec\.ts/,
          },
        ]
      : []),
  ],
});
