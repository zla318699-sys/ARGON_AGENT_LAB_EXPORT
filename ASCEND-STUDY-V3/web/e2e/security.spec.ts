/** Browser-side security checks through the same proxy path a deployment uses (spec 14). */
import { expect, test } from '@playwright/test';

import { accounts, greeting, signIn } from './support';

declare global {
  interface Window {
    __cspViolations: string[];
  }
}

test('serves the app with strict security headers and runs with no CSP violation', async ({ page }) => {
  await page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener('securitypolicyviolation', (event) => {
      window.__cspViolations.push(`${event.violatedDirective} ${event.blockedURI}`);
    });
  });

  const response = await page.goto('/login');
  const headers = response?.headers() ?? {};
  expect(headers['content-security-policy']).toContain("script-src 'self'");
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(headers['content-security-policy']).toContain("object-src 'none'");
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['referrer-policy']).toBe('no-referrer');
  expect(headers['permissions-policy']).toContain('camera=()');
  expect(headers['x-frame-options']).toBe('DENY');
  expect(headers['cross-origin-opener-policy']).toBe('same-origin');

  await signIn(page, accounts.student.email);
  await expect(greeting(page, accounts.student.name)).toBeVisible();
  await page.goto('/settings');
  await page.getByRole('button', { name: 'احفظ الإعدادات' }).click();
  // The toast library injects one stylesheet at runtime; its hash is in the policy.
  await expect(page.getByText('حُفظت الإعدادات.')).toBeVisible();

  expect(await page.evaluate(() => window.__cspViolations)).toEqual([]);
});

test('the API refuses a state-changing request from another origin', async ({ page }) => {
  await signIn(page, accounts.student.email);
  await expect(greeting(page, accounts.student.name)).toBeVisible();
  const csrf =
    (await page.context().cookies()).find((cookie) => cookie.name === '__Host-ascend_csrf')?.value ?? '';

  const forged = await page.request.post('/api/v1/auth/logout', {
    headers: { Origin: 'https://attacker.example', 'X-CSRF-Token': csrf },
  });
  expect(forged.status()).toBe(403);
  expect((await forged.json()).error.code).toBe('origin_rejected');

  const missingToken = await page.request.post('/api/v1/auth/logout', {
    headers: { Origin: new URL(page.url()).origin },
  });
  expect(missingToken.status()).toBe(403);
  expect((await missingToken.json()).error.code).toBe('csrf_failed');

  // Neither attempt signed the person out.
  await page.reload();
  await expect(greeting(page, accounts.student.name)).toBeVisible();
});
