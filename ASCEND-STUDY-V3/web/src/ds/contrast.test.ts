import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { composite, contrastRatio, parseColor, readThemeTokens } from './contrast';

// Read from disk: Vitest does not process CSS imports, so the token file is parsed as text.
const tokensCss = readFileSync(resolve(import.meta.dirname, 'tokens.css'), 'utf8');

/** WCAG 2.2 AA (spec 9.4): 4.5:1 for text, 3:1 for UI component boundaries and focus indicators. */
const TEXT = 4.5;
const UI = 3;

describe.each(['dark', 'light'] as const)('Aurora Glass %s theme contrast', (theme) => {
  const t = readThemeTokens(tokensCss, theme);
  const canvas = parseColor(t['canvas']!);
  const on = (token: string, base = canvas) => composite(parseColor(t[token]!), base);
  const glass = on('glass');
  const glassStrong = on('glass-strong');

  it.each(['ink', 'ink-muted', 'accent', 'secondary', 'danger', 'success', 'warning', 'info'])(
    '%s text is readable on the canvas and on glass',
    (token) => {
      const color = parseColor(t[token]!);
      expect(contrastRatio(color, canvas)).toBeGreaterThanOrEqual(TEXT);
      expect(contrastRatio(color, glass)).toBeGreaterThanOrEqual(TEXT);
      expect(contrastRatio(color, glassStrong)).toBeGreaterThanOrEqual(TEXT);
    },
  );

  it.each(['danger', 'success', 'warning', 'info'])(
    '%s text is readable on its own soft background',
    (token) => {
      const soft = on(`${token}-soft`);
      expect(contrastRatio(parseColor(t[token]!), soft)).toBeGreaterThanOrEqual(TEXT);
      expect(contrastRatio(parseColor(t['ink']!), soft)).toBeGreaterThanOrEqual(TEXT);
    },
  );

  it('button text is readable on the accent fill', () => {
    expect(contrastRatio(parseColor(t['accent-ink']!), parseColor(t['accent']!))).toBeGreaterThanOrEqual(
      TEXT,
    );
  });

  it('accent-soft selection keeps ink readable', () => {
    expect(contrastRatio(parseColor(t['ink']!), on('accent-soft'))).toBeGreaterThanOrEqual(TEXT);
  });

  it('focus ring and control borders reach 3:1 against what they sit on', () => {
    expect(contrastRatio(parseColor(t['focus']!), canvas)).toBeGreaterThanOrEqual(UI);
    expect(contrastRatio(parseColor(t['focus']!), glass)).toBeGreaterThanOrEqual(UI);
    expect(contrastRatio(on('control-border'), canvas)).toBeGreaterThanOrEqual(UI);
    expect(contrastRatio(on('control-border', glass), glass)).toBeGreaterThanOrEqual(UI);
  });

  it('the opaque fallback matches glass-strong over the canvas', () => {
    const fallback = parseColor(t['glass-solid']!);
    expect(contrastRatio(parseColor(t['ink-muted']!), fallback)).toBeGreaterThanOrEqual(TEXT);
  });
});

describe('contrast helpers', () => {
  it('match the published WCAG extremes', () => {
    expect(contrastRatio(parseColor('#000000'), parseColor('#ffffff'))).toBeCloseTo(21, 5);
    expect(contrastRatio(parseColor('#777777'), parseColor('#777777'))).toBeCloseTo(1, 5);
  });

  it('a theme inherits what :root declares unless it overrides it, as the cascade does', () => {
    const css = `
      :root, [data-theme='dark'] { --a: #000000; --b: #111111; }
      [data-theme='light'] { --a: #ffffff; }
      @media (prefers-reduced-motion: reduce) { :root:not([data-motion='full']) { --b: #222222; } }
      :root { --c: var(--a); }`;
    expect(readThemeTokens(css, 'light')).toEqual({ a: '#ffffff', b: '#111111', c: 'var(--a)' });
    expect(readThemeTokens(css, 'dark')).toEqual({ a: '#000000', b: '#111111', c: 'var(--a)' });
  });

  it('composite alpha over an opaque base', () => {
    expect(composite(parseColor('rgb(255 255 255 / 0.5)'), parseColor('#000000'))).toEqual({
      r: 127.5,
      g: 127.5,
      b: 127.5,
      a: 1,
    });
  });
});
