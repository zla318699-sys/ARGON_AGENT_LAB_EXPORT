/** Layout that unit tests cannot see (jsdom has no layout), measured in a real browser at 1280 and 360 px. */
import { expect, test, type Locator, type Page } from '@playwright/test';

import { accounts, greeting, statePath } from './support';

const TENANT = 'معهد أسند التجريبي';

test.use({ storageState: statePath('student') });

/** Signed distance of the switch thumb's centre from the track's centre (negative = left). */
const thumbOffset = (toggle: Locator) =>
  toggle.evaluate((root) => {
    const track = root.getBoundingClientRect();
    const thumb = root.firstElementChild?.getBoundingClientRect();
    if (!thumb) throw new Error('switch has no thumb');
    return thumb.left + thumb.width / 2 - (track.left + track.width / 2);
  });

async function openSettings(page: Page, language: 'ar' | 'en') {
  await page.goto('/settings');
  await page.evaluate((l) => localStorage.setItem('ascend.lang', l), language);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

// 1280 is the desktop project; 360 is the narrowest phone the spec covers (section 18).
for (const width of [1280, 360]) {
  test(`each review step is one compact row at ${width} px: amount, unit and remove button side by side`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await openSettings(page, 'ar');
    const steps = await page.getByRole('button', { name: /^احذف الدرجة \d+$/ }).count();
    expect(steps).toBeGreaterThan(1);
    for (let step = 1; step <= steps; step += 1) {
      const amount = await page.getByLabel(`عدد الدرجة ${step}`, { exact: true }).boundingBox();
      const unit = await page.getByLabel(`وحدة الدرجة ${step}`, { exact: true }).boundingBox();
      const remove = await page.getByRole('button', { name: `احذف الدرجة ${step}` }).boundingBox();
      expect(amount && unit && remove).toBeTruthy();
      if (!amount || !unit || !remove) return;
      expect(amount.width).toBeLessThanOrEqual(120);
      expect(unit.width).toBeLessThanOrEqual(160);
      expect(Math.abs(amount.y - unit.y)).toBeLessThan(4);
      expect(Math.abs(amount.y + amount.height / 2 - (remove.y + remove.height / 2))).toBeLessThan(4);
      // Right to left: the amount comes first, so it sits to the right of the unit.
      expect(amount.x).toBeGreaterThan(unit.x);
      // The icon-only remove button is a 44 px touch target.
      expect([Math.round(remove.width), Math.round(remove.height)]).toEqual([44, 44]);
    }

    const remove = await page.getByRole('button', { name: 'احذف الدرجة 1' }).boundingBox();
    const icon = await page.getByRole('button', { name: 'احذف الدرجة 1' }).locator('svg').boundingBox();
    expect(remove && icon).toBeTruthy();
    if (!remove || !icon) return;
    expect(icon.x).toBeGreaterThanOrEqual(remove.x);
    expect(icon.x + icon.width).toBeLessThanOrEqual(remove.x + remove.width);
    // Nothing spills past the edge of the screen.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

for (const [language, name, offSide] of [
  ['ar', 'وضع الأداء المنخفض', 1],
  ['en', 'Low performance mode', -1],
] as const) {
  test(`a switch starts at the reading start when off and moves to the end when on (${language})`, async ({
    page,
  }) => {
    await openSettings(page, language);
    const toggle = page.getByRole('switch', { name });
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(Math.sign(await thumbOffset(toggle))).toBe(offSide);

    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    await expect.poll(async () => Math.sign(await thumbOffset(toggle))).toBe(-offSide);
  });
}

test('the plan card ends with its content instead of stretching to the height of the next column', async ({
  page,
}) => {
  await page.goto('/');
  const card = page.getByRole('region', { name: 'خطة اليوم' });
  const edit = card.getByRole('link', { name: 'عدّل الخطة' });
  await expect(edit).toBeVisible();
  const box = await card.boundingBox();
  const last = await edit.boundingBox();
  expect(box && last).toBeTruthy();
  if (!box || !last) return;
  // Under the last control there is only the card's own padding (28 px from the sm breakpoint).
  expect(box.y + box.height - (last.y + last.height)).toBeLessThanOrEqual(32);
});

test('the institute name shows once in the frame: in the sidebar on wide screens, in the top bar on phones', async ({
  page,
}) => {
  await page.goto('/');
  await expect(greeting(page, accounts.student.name)).toBeVisible();
  await expect(page.getByRole('complementary').getByText(TENANT)).toBeVisible();
  await expect(page.getByRole('banner').getByText(TENANT)).toBeHidden();

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('banner').getByText(TENANT)).toBeVisible();
  await expect(page.getByRole('complementary')).toBeHidden();
});

test('on the settings screen the solid accent marks only the primary action (spec 9.4: 10% accent)', async ({
  page,
}) => {
  await openSettings(page, 'ar');
  const filled = await page.evaluate(() => {
    const probe = document.createElement('div');
    // The semantic token itself: the Tailwind theme is inline, so --color-accent is never emitted.
    probe.style.color = 'var(--accent)';
    document.body.append(probe);
    const accent = getComputedStyle(probe).color;
    probe.remove();
    return (
      Array.from(document.querySelectorAll<HTMLElement>('button, a, [role="radio"], [role="switch"]'))
        // On the page: the skip link waits above the top edge until a keyboard user focuses it.
        .filter((element) => element.checkVisibility() && element.getBoundingClientRect().bottom > 0)
        .filter((element) => getComputedStyle(element).backgroundColor === accent)
        .map((element) => element.textContent.trim())
    );
  });
  expect(filled).toEqual(['احفظ الإعدادات']);
});

// Nothing on a screen may push the page sideways on the narrowest phone the spec covers (section 18).
for (const [path, signedIn] of [
  ['/login', false],
  ['/session-expired', false],
  ['/', true],
  ['/settings', true],
] as const) {
  for (const language of ['ar', 'en'] as const) {
    test(`${path} does not scroll sideways at 360 px (${language})`, async ({ browser, baseURL }) => {
      const context = await browser.newContext({
        baseURL,
        viewport: { width: 360, height: 780 },
        storageState: signedIn ? statePath('student') : undefined,
      });
      await context.addInitScript((l) => localStorage.setItem('ascend.lang', l), language);
      const page = await context.newPage();
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const measured = await page.evaluate(() => {
        const width = document.documentElement.clientWidth;
        // Elements past the edges, to name the culprit when this fails. Fixed layers (the toaster, the
        // bottom bar) cannot scroll the page, so they are left out.
        const fixed = (element: Element | null): boolean =>
          !!element && (getComputedStyle(element).position === 'fixed' || fixed(element.parentElement));
        const wide = Array.from(document.querySelectorAll<HTMLElement>('body *'))
          .filter((element) => {
            const box = element.getBoundingClientRect();
            return box.width > 0 && (box.left < -1 || box.right > width + 1) && !fixed(element);
          })
          .slice(-3)
          .map((element) => `${element.tagName.toLowerCase()}.${element.className}`.slice(0, 120));
        return { scrollWidth: document.documentElement.scrollWidth, width, wide };
      });
      expect(measured.width).toBe(360);
      expect(measured.scrollWidth, `wider than the screen: ${measured.wide.join(' | ')}`).toBe(360);
      await context.close();
    });
  }
}

test('on a phone the brand sits right above the sign-in card instead of floating apart from it', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 360, height: 780 },
    storageState: undefined,
  });
  const page = await context.newPage();
  await page.goto('/login');
  const brand = await page.getByText('أسند للمذاكرة', { exact: true }).boundingBox();
  const card = await page.getByRole('region', { name: 'ادخل إلى مذاكرتك' }).boundingBox();
  expect(brand && card).toBeTruthy();
  if (!brand || !card) return;
  // The frame's own gap (40 px) separates them; the pair is centred on the screen together.
  expect(card.y - (brand.y + brand.height)).toBeLessThanOrEqual(56);
  await context.close();
});
