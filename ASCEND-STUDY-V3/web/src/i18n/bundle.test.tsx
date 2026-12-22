import { act, screen } from '@testing-library/react';
import { useTranslation } from 'react-i18next';
import { describe, expect, it } from 'vitest';

import { renderWithI18n } from '@/test/render';

import { useBundle } from './bundle';

const bundle = { ar: { lazyScreen: { hello: 'مرحبًا بك' } }, en: { lazyScreen: { hello: 'Welcome' } } };

function LazyScreen() {
  useBundle(bundle);
  const { t } = useTranslation();
  return <p>{t('lazyScreen.hello')}</p>;
}

describe('useBundle', () => {
  it('gives a lazy screen its own strings before its first render reads them', async () => {
    await renderWithI18n(<LazyScreen />);
    expect(screen.getByText('مرحبًا بك')).toBeInTheDocument();
  });

  it('adds both languages at once, so switching language keeps the screen translated', async () => {
    const { i18n } = await renderWithI18n(<LazyScreen />);
    await act(() => i18n.changeLanguage('en'));
    expect(screen.getByText('Welcome')).toBeInTheDocument();
  });
});
