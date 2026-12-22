import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { DURATION } from './motion';
import { exportTokens } from './token-export';

const tokensCss = readFileSync(resolve(import.meta.dirname, 'tokens.css'), 'utf8');
const stylesCss = readFileSync(resolve(import.meta.dirname, '..', 'styles.css'), 'utf8');
const tokens = exportTokens(tokensCss, stylesCss);

describe('exportTokens: the values Figma takes from the code (spec 11: ADE is the source of values)', () => {
  it('gives every colour a value in both modes, Twilight and Day', () => {
    expect(tokens.modes).toEqual(['twilight', 'day']);
    expect(Object.keys(tokens.color).length).toBeGreaterThan(50);
    for (const [name, token] of Object.entries(tokens.color)) {
      expect(token.twilight, name).toMatch(/^(#[0-9a-f]{6}|rgb\(\d+ \d+ \d+ \/ [\d.]+\))$/);
      expect(token.day, name).toMatch(/^(#[0-9a-f]{6}|rgb\(\d+ \d+ \d+ \/ [\d.]+\))$/);
    }
  });

  it('keeps each theme its own values', () => {
    expect(tokens.color['canvas']).toMatchObject({ twilight: '#0b1026', day: '#f5f7ff' });
    expect(tokens.color['ink']).toMatchObject({ twilight: '#f5f7ff', day: '#0b1026' });
  });

  it('keeps translucent glass exact rather than rounding its alpha into a hex pair', () => {
    expect(tokens.color['glass-clear']?.twilight).toBe('rgb(255 255 255 / 0.035)');
  });

  it('resolves an alias to its value and records what it points at, for a Figma variable alias', () => {
    expect(tokens.color['world-switching']).toEqual({ twilight: '#38bdf8', day: '#38bdf8', alias: 'sky' });
    expect(tokens.color['reward-ink']).toMatchObject({ alias: 'gold-ink', day: '#7a4a00' });
  });

  it('carries motion, type and radius from the same sources the app uses', () => {
    expect(tokens.duration).toEqual(DURATION);
    expect(tokens.easing['out-quint']).toEqual([0.22, 1, 0.36, 1]);
    expect(tokens.type['body']).toEqual({ size: 16, lineHeight: 1.75 });
    expect(tokens.type['display-xl']).toEqual({ size: 61.04, lineHeight: 1.2 });
    expect(tokens.radius).toMatchObject({ control: 14, glass: 24 });
    expect(tokens.font).toBe('IBM Plex Sans Arabic');
  });

  it('is what docs/design/tokens.json holds, so the file Figma reads cannot drift from the code', async () => {
    await expect(`${JSON.stringify(tokens, null, 2)}\n`).toMatchFileSnapshot(
      '../../../docs/design/tokens.json',
    );
  });
});
