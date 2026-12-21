/**
 * PWA behaviour on a phone-sized browser (spec 15). This proves the manifest, the service worker and
 * the offline shell; installing on a real phone is a separate manual check, not claimed here.
 */
import { expect, test } from '@playwright/test';

import { accounts, greeting, statePath } from './support';

interface ManifestIcon {
  src: string;
  sizes: string;
  type: string;
  purpose: string;
}

test('the manifest describes an installable Arabic app with regular and maskable icons', async ({
  page,
  request,
}) => {
  await page.goto('/login');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toBeTruthy();
  const response = await request.get(href ?? '');
  expect(response.ok()).toBe(true);
  const manifest = (await response.json()) as Record<string, unknown> & { icons: ManifestIcon[] };
  expect(manifest).toMatchObject({
    name: 'أسند للمذاكرة',
    short_name: 'أسند',
    lang: 'ar',
    dir: 'rtl',
    display: 'standalone',
    start_url: '/',
    scope: '/',
  });

  for (const purpose of ['any', 'maskable']) {
    for (const size of [192, 512]) {
      const icon = manifest.icons.find((i) => i.purpose === purpose && i.sizes === `${size}x${size}`);
      expect(icon, `${purpose} ${size}px icon`).toBeDefined();
      const png = await request.get(icon?.src ?? '');
      expect(png.headers()['content-type']).toBe('image/png');
      const body = await png.body();
      // PNG IHDR: width and height are the big-endian integers at bytes 16 and 20.
      expect([body.readUInt32BE(16), body.readUInt32BE(20)]).toEqual([size, size]);
    }
  }
});

test.describe('offline', () => {
  test.use({ storageState: statePath('student') });

  test('opens from the cache without a network, says so, and recovers when the network returns', async ({
    page,
    context,
  }) => {
    await page.goto('/');
    await expect(greeting(page, accounts.student.name)).toBeVisible();
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);

    const cached = await page.evaluate(async () => {
      const paths: string[] = [];
      for (const name of await caches.keys()) {
        const cache = await caches.open(name);
        for (const request of await cache.keys()) paths.push(new URL(request.url).pathname);
      }
      return paths;
    });
    expect(cached).toContain('/index.html');
    expect(cached.some((path) => path.endsWith('.woff2'))).toBe(true);
    // Spec 15: no account data in the service worker cache.
    expect(cached.filter((path) => path.startsWith('/api/'))).toEqual([]);

    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'لا يوجد اتصال بالإنترنت' })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByRole('status').filter({ hasText: 'أنت غير متصل بالإنترنت' })).toBeVisible();

    await context.setOffline(false);
    await page.getByRole('button', { name: 'أعد المحاولة' }).click();
    await expect(greeting(page, accounts.student.name)).toBeVisible();
  });
});
