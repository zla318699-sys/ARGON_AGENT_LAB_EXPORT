import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { I18nProvider, useI18n } from './I18nProvider';
import { messages } from './strings';

function Probe() {
  const { t, formatNumber } = useI18n();
  return (
    <p>
      {t('home.todayCount', { count: 2, total: 4 })} | {formatNumber(1234)}
    </p>
  );
}

describe('i18n', () => {
  it('sets Arabic RTL on <html> by default', () => {
    render(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    );
    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.lang).toBe('ar');
    expect(screen.getByText(/2 من 4 خلصت/)).toBeInTheDocument();
  });

  it('switches to English LTR', () => {
    render(
      <I18nProvider locale="en">
        <Probe />
      </I18nProvider>,
    );
    expect(document.documentElement.dir).toBe('ltr');
    expect(screen.getByText('2 of 4 done | 1,234')).toBeInTheDocument();
  });

  it('has the same keys in every locale, none empty', () => {
    const arKeys = Object.keys(messages.ar).sort();
    expect(Object.keys(messages.en).sort()).toEqual(arKeys);
    for (const locale of ['ar', 'en'] as const) {
      for (const key of arKeys) expect(messages[locale][key as keyof typeof messages.ar].trim()).not.toBe('');
    }
  });
});
