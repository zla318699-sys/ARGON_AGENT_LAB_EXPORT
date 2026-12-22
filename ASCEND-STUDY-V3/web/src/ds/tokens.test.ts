import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { composite, contrastRatio, parseColor, readThemeTokens, type Rgba } from './contrast';

/*
 * V5 art direction (spec sections 8 and 9): the semantic accents, the subject worlds and the five
 * grades of Living Liquid Glass. Values are measured here so a token change that hurts legibility
 * fails before anyone looks at a screen.
 */
const tokensCss = readFileSync(resolve(import.meta.dirname, 'tokens.css'), 'utf8');

const TEXT = 4.5;
const UI = 3;

/** Champagne Gold, Warm Coral, Peach, Emerald, Rose, Electric Sky, plus the brand's Lavender and Aurora. */
const ACCENTS = ['gold', 'coral', 'peach', 'emerald', 'rose', 'sky', 'lavender', 'aurora'] as const;
/** Clear, Frosted (the default `glass`), Satin, Aurora Glass and the bars' stronger glass let the page show through. */
const TRANSLUCENT_GRADES = ['glass-clear', 'glass', 'glass-satin', 'glass-aurora', 'glass-strong'] as const;
/** The opaque fallback of each translucent grade (spec 9: a low-cost fallback for weak devices). */
const FALLBACK: Record<(typeof TRANSLUCENT_GRADES)[number], string> = {
  'glass-clear': 'glass-clear-solid',
  glass: 'glass-solid',
  'glass-satin': 'glass-satin-solid',
  'glass-aurora': 'glass-aurora-solid',
  'glass-strong': 'glass-strong-solid',
};
const STATUS_INKS = ['ink', 'ink-muted', 'accent', 'secondary', 'danger', 'success', 'warning', 'info'];

describe.each(['dark', 'light'] as const)('V5 %s theme', (theme) => {
  const t = readThemeTokens(tokensCss, theme);
  const color = (token: string): Rgba => {
    const value = t[token];
    if (value === undefined) throw new Error(`--${token} is not defined for the ${theme} theme`);
    return parseColor(value);
  };
  const canvas = color('canvas');
  /** What glass can sit on: the bare canvas, or the canvas under each band of ambient light. */
  const backdrops = (): Rgba[] => [
    canvas,
    ...['glow-1', 'glow-2', 'glow-3', 'glow-4'].map((g) => composite(color(g), canvas)),
  ];
  const surfaces = (): Rgba[] => [
    ...TRANSLUCENT_GRADES.flatMap((grade) => backdrops().map((base) => composite(color(grade), base))),
    color('surface'),
  ];

  it.each(TRANSLUCENT_GRADES)(
    'ink and ink-muted stay readable on %s, on the canvas and under every light',
    (grade) => {
      for (const base of backdrops()) {
        const top = composite(color(grade), base);
        expect(contrastRatio(color('ink'), top)).toBeGreaterThanOrEqual(TEXT);
        expect(contrastRatio(color('ink-muted'), top)).toBeGreaterThanOrEqual(TEXT);
      }
    },
  );

  it.each(TRANSLUCENT_GRADES)(
    '%s falls back to an opaque colour that looks the same over the canvas',
    (grade) => {
      const fallback = color(FALLBACK[grade]);
      const expected = composite(color(grade), canvas);
      expect(fallback.a).toBe(1);
      for (const channel of ['r', 'g', 'b'] as const)
        expect(Math.abs(fallback[channel] - expected[channel])).toBeLessThanOrEqual(2);
    },
  );

  it('the solid premium surface and the canvas layers are opaque and keep every text token readable', () => {
    for (const token of ['surface', 'canvas-deep', 'canvas-raised']) {
      const base = color(token);
      expect(base.a).toBe(1);
      for (const ink of STATUS_INKS) expect(contrastRatio(color(ink), base)).toBeGreaterThanOrEqual(TEXT);
    }
  });

  it.each(ACCENTS)(
    '%s-ink text is readable on the canvas, every glass grade and the solid surface',
    (accent) => {
      const ink = color(`${accent}-ink`);
      expect(contrastRatio(ink, canvas)).toBeGreaterThanOrEqual(TEXT);
      for (const surface of surfaces()) expect(contrastRatio(ink, surface)).toBeGreaterThanOrEqual(TEXT);
    },
  );

  it.each(ACCENTS)('text on the %s fill is readable, and the fill stands apart from the canvas', (accent) => {
    expect(contrastRatio(color('on-fill'), color(accent))).toBeGreaterThanOrEqual(TEXT);
    expect(contrastRatio(color(accent), canvas)).toBeGreaterThanOrEqual(theme === 'dark' ? UI : 1.3);
  });

  it('focus and control borders reach 3:1 on the satin and aurora grades too', () => {
    for (const grade of ['glass-satin', 'glass-aurora']) {
      const top = composite(color(grade), canvas);
      expect(contrastRatio(color('focus'), top)).toBeGreaterThanOrEqual(UI);
      expect(contrastRatio(composite(color('control-border'), top), top)).toBeGreaterThanOrEqual(UI);
    }
  });
});

describe('token references', () => {
  const code = tokensCss.replace(/\/\*[\s\S]*?\*\//g, '');
  const declared = new Set([...code.matchAll(/--([\w-]+)\s*:/g)].map(([, name]) => name));

  it('every var() in tokens.css names a token that is declared', () => {
    const used = [...code.matchAll(/var\(--([\w-]+)/g)].map(([, name]) => name);
    expect(used.length).toBeGreaterThan(0);
    expect(used.filter((name) => !declared.has(name))).toEqual([]);
  });

  it.each([
    ['switching', 'sky'],
    ['processors', 'coral'],
    ['services', 'emerald'],
    ['databases', 'lavender'],
    ['vb', 'rose'],
    ['windows', 'aurora'],
    ['reports', 'gold'],
  ])('the %s world takes its colour from %s', (world, accent) => {
    expect(tokensCss).toMatch(new RegExp(`--world-${world}:\\s*var\\(--${accent}\\);`));
    expect(tokensCss).toMatch(new RegExp(`--world-${world}-ink:\\s*var\\(--${accent}-ink\\);`));
  });

  it.each([
    ['reward', 'gold'],
    ['energy', 'coral'],
    ['warmth', 'peach'],
    ['growth', 'emerald'],
    ['attention', 'rose'],
    ['signal', 'sky'],
  ])('the %s role is drawn in %s', (role, accent) => {
    expect(tokensCss).toMatch(new RegExp(`--${role}:\\s*var\\(--${accent}\\);`));
    expect(tokensCss).toMatch(new RegExp(`--${role}-ink:\\s*var\\(--${accent}-ink\\);`));
  });
});
