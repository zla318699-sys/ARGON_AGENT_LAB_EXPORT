import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { PersonalSettings } from '@/api/queries';
import { createI18n } from '@/i18n';

import { useApplySettings } from './apply-settings';

const base = { reduce_motion: 'system', low_performance_mode: false, numerals: 'latn' } as PersonalSettings;

async function apply(settings: PersonalSettings) {
  const i18n = await createI18n('ar', () => 'latn', true);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
  );
  return renderHook(() => useApplySettings(settings), { wrapper });
}

describe('useApplySettings: adaptive quality', () => {
  afterEach(() => {
    delete document.documentElement.dataset['perf'];
  });

  it('turns low performance mode on when the student asks for it', async () => {
    await apply({ ...base, low_performance_mode: true });
    expect(document.documentElement.dataset['perf']).toBe('low');
  });

  it('turns it on by itself on a device with 2 GB of memory or less', async () => {
    vi.stubGlobal('navigator', { ...navigator, deviceMemory: 2, hardwareConcurrency: 8 });
    await apply(base);
    expect(document.documentElement.dataset['perf']).toBe('low');
  });

  it('leaves full quality on a capable device', async () => {
    vi.stubGlobal('navigator', { ...navigator, deviceMemory: 8, hardwareConcurrency: 8 });
    await apply(base);
    expect(document.documentElement.dataset['perf']).toBeUndefined();
  });
});
