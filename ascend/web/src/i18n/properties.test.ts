import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { readCsrfCookie } from '../api/client';
import { messages } from './strings';

describe('properties', () => {
  it('readCsrfCookie finds any cookie-safe token wherever it sits among other cookies', () => {
    const token = fc.stringMatching(/^[A-Za-z0-9_-]{1,64}$/);
    const other = fc.record({ name: fc.stringMatching(/^[a-z]{1,10}$/), value: fc.stringMatching(/^[a-z0-9]{0,10}$/) });
    fc.assert(
      fc.property(token, fc.array(other, { maxLength: 5 }), fc.nat(5), (t, others, at) => {
        const parts = others.filter((o) => o.name !== 'ascend_csrf').map((o) => `${o.name}=${o.value}`);
        parts.splice(Math.min(at, parts.length), 0, `ascend_csrf=${t}`);
        expect(readCsrfCookie(parts.join('; '))).toBe(t);
      }),
    );
  });

  it('every message keeps the same {placeholders} in Arabic and English', () => {
    const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    for (const key of Object.keys(messages.ar) as (keyof typeof messages.ar)[]) {
      expect(placeholders(messages.en[key]), key).toEqual(placeholders(messages.ar[key]));
    }
  });
});
