import { describe, expect, it } from 'vitest';

import { isolate, normalizeDigits } from './text';

describe('normalizeDigits', () => {
  it('turns Arabic-Indic and Persian digits into ASCII digits', () => {
    expect(normalizeDigits('٦٠')).toBe('60');
    expect(normalizeDigits('۱۲۰')).toBe('120');
    expect(normalizeDigits('a٣b9')).toBe('a3b9');
  });

  it('leaves everything else alone', () => {
    expect(normalizeDigits('25 دقيقة')).toBe('25 دقيقة');
  });
});

describe('isolate', () => {
  it('wraps inserted text in a first-strong isolate so it cannot reorder the sentence around it', () => {
    expect(isolate('Sara 2')).toBe('\u2068Sara 2\u2069');
  });
});
