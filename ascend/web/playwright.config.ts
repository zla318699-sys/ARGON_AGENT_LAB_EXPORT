import { defineConfig, devices } from '@playwright/test';

/*
  End-to-end tests for the Phase 1 slice: install metadata, sign-in on a phone
  viewport, roles. Needs Postgres with demo data (api/scripts/setup_local_db.sh)
  and ASCEND_DEMO_PASSWORD set to the seeded password.
*/
const apiEnv = {
  ASCEND_COOKIE_SECURE: 'false', // the preview server is plain http on localhost
  ASCEND_ALLOWED_ORIGINS: '["http://127.0.0.1:4173"]',
};

export default defineConfig({
  testDir: './e2e',
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: 'http://127.0.0.1:4173', locale: 'ar-EG', trace: 'retain-on-failure' },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'] } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: [
    {
      command: 'python3 -m uvicorn ascend_api.main:create_app --factory --port 8000',
      cwd: '../api',
      url: 'http://127.0.0.1:8000/api/health',
      env: apiEnv,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: 'npm run build && npm run preview -- --host 127.0.0.1',
      url: 'http://127.0.0.1:4173',
      reuseExistingServer: !process.env.CI,
    },
  ],
});
