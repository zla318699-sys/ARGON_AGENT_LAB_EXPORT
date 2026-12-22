/**
 * The design system in a real browser (spec 9, 10, 18, 19 and 25): the five grades of Living Liquid
 * Glass and their fallbacks, NOVA's thirteen states, and the motion rules. The page under test is
 * /design-system: public, not linked from the app, and without any data.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { settle } from './support';
import { auditText } from './visual-quality';

const TRANSLUCENT = ['clear', 'frosted', 'satin', 'aurora'] as const;
const GRADES = [...TRANSLUCENT, 'solid'] as const;
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

interface Material {
  backdrop: string;
  alpha: number;
  borderStyle: string;
  decoration: string;
}

/** Computed material of the first sample of a grade. */
function material(page: Page, grade: string): Promise<Material> {
  return page
    .locator(`[data-grade="${grade}"]`)
    .first()
    .evaluate((el) => {
      const style = getComputedStyle(el);
      const parts =
        /\(([^)]+)\)/
          .exec(style.backgroundColor)?.[1]
          ?.split(/[\s,/]+/)
          .filter(Boolean) ?? [];
      return {
        backdrop: style.backdropFilter,
        alpha: parts.length > 3 ? Number(parts[3]) : 1,
        borderStyle: style.borderTopStyle,
        decoration: getComputedStyle(el, '::before').display,
      };
    });
}

async function open(page: Page, theme: 'dark' | 'light' = 'dark') {
  await page.goto('/design-system');
  await page.evaluate((t) => localStorage.setItem('ascend.theme', t), theme);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await settle(page);
}

test.describe('Living Liquid Glass', () => {
  test('translucent grades blur what is behind them; the solid surface is opaque', async ({ page }) => {
    await open(page);
    for (const grade of TRANSLUCENT) {
      const m = await material(page, grade);
      expect(m.backdrop, grade).toContain('blur(');
      expect(m.alpha, grade).toBeLessThan(1);
    }
    const solid = await material(page, 'solid');
    expect(solid.backdrop).toBe('none');
    expect(solid.alpha).toBe(1);
  });

  test('low performance mode makes every grade opaque and stops all blurring', async ({ page }) => {
    await open(page);
    await page.evaluate(() => (document.documentElement.dataset['perf'] = 'low'));
    for (const grade of GRADES) {
      const m = await material(page, grade);
      expect(m.backdrop, grade).toBe('none');
      expect(m.alpha, grade).toBe(1);
    }
  });

  test('a request for more contrast makes every grade opaque', async ({ page }) => {
    await page.emulateMedia({ contrast: 'more' });
    await open(page, 'light');
    for (const grade of GRADES) {
      const m = await material(page, grade);
      expect(m.backdrop, grade).toBe('none');
      expect(m.alpha, grade).toBe(1);
    }
  });

  test('forced colours turn glass into a plain bordered panel', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await open(page);
    for (const grade of GRADES) {
      const m = await material(page, grade);
      expect(m.borderStyle, grade).toBe('solid');
      expect(m.decoration, grade).toBe('none');
    }
  });
});

test.describe('NOVA', () => {
  test('shows thirteen states, each with its own name', async ({ page }) => {
    await open(page);
    const names = await page
      .locator('#nova [data-nova]')
      .evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')));
    expect(names).toHaveLength(13);
    expect(new Set(names).size).toBe(13);
  });

  test('moves a set number of times, never forever, and keeps still under reduced motion', async ({
    page,
  }) => {
    await page.goto('/design-system');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const iterations = await page
      .locator('#nova [data-nova]')
      .evaluateAll((els) =>
        els.flatMap((el) =>
          el.getAnimations({ subtree: true }).map((a) => a.effect?.getTiming().iterations ?? 0),
        ),
      );
    expect(iterations.length).toBeGreaterThan(0);
    expect(iterations.every((n) => Number.isFinite(n))).toBe(true);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const moving = await page
      .locator('#nova [data-nova]')
      .evaluateAll((els) => els.reduce((n, el) => n + el.getAnimations({ subtree: true }).length, 0));
    expect(moving).toBe(0);
  });
});

test('axe finds nothing serious on the design system page, in both themes and at phone width', async ({
  page,
}) => {
  const blocking: string[] = [];
  for (const theme of ['dark', 'light'] as const) {
    for (const width of [360, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await open(page, theme);
      const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
      for (const v of violations.filter((v) => v.impact === 'serious' || v.impact === 'critical'))
        blocking.push(
          `${theme} ${width}px ${v.id}: ${v.nodes
            .slice(0, 3)
            .map((n) => n.target.join(' '))
            .join(' | ')}`,
        );
    }
  }
  expect(blocking).toEqual([]);
});

for (const theme of ['dark', 'light'] as const) {
  for (const width of [360, 1280]) {
    test(`every text stays at 4.5:1 over what is actually painted behind it (${theme}, ${width}px)`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page, theme);
      // The whole page in the viewport, so every capture is of what the student would see there.
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      await page.setViewportSize({ width, height });
      await settle(page);
      const illegible: string[] = [];
      let measured = 0;
      for (const part of await page.locator('main > header, main > section').all()) {
        const audit = await auditText(part);
        measured += audit.measured;
        for (const f of audit.illegible) illegible.push(`"${f.text}" ${f.ratio}:1 over ${f.over}`);
      }
      expect(illegible).toEqual([]);
      expect(measured, 'lines of text measured').toBeGreaterThan(150);
    });
  }
}

test('the auditor catches text that is hard to read', async ({ page }) => {
  await open(page);
  const clear = page.locator('[data-grade="clear"] p');
  // Nearly the colour of the glass it sits on, as a careless token change could make it.
  await clear.evaluate((el) => el.style.setProperty('color', 'rgb(40 46 74)'));
  const audit = await auditText(page.locator('#materials'));
  expect(audit.illegible.map((f) => f.text)).toEqual([await clear.innerText()]);
});

test('a button shows its loading state when pressed, then comes back', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'احفظ التغييرات' }).click();
  await expect(page.getByRole('button', { name: 'جارٍ الحفظ' })).toHaveAttribute('aria-busy', 'true');
  await expect(page.getByRole('button', { name: 'احفظ التغييرات' })).toBeEnabled();
  await settle(page);
});
