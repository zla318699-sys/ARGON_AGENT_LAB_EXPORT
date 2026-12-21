import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { AscentLadder } from '@/ds/art/AscentLadder';
import { BrandMark } from '@/ds/art/BrandMark';

const BRAND_STEPS = [0.18, 0.34, 0.46, 0.6, 0.8, 1];

/**
 * Frame for the signed-out screens. On wide screens the brand side carries the one bold element of
 * the product, the ascent ladder; on phones it collapses to the mark and the name.
 */
export function AuthFrame({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  return (
    // content-center packs the brand and the card together in the middle of a phone screen instead of
    // letting the two rows split its height between them.
    <div className="mx-auto grid min-h-dvh w-full max-w-6xl content-center items-center gap-10 px-5 py-10 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:gap-16">
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-3">
          <BrandMark className="size-11" />
          <span className="text-title font-semibold">{t('app.fullName')}</span>
        </div>
        <p className="hidden max-w-md text-lead text-ink-muted lg:block">{t('auth.brandLine')}</p>
        <AscentLadder rises={BRAND_STEPS} className="hidden max-w-xl lg:block" />
      </div>
      <main id="main" tabIndex={-1} className="outline-none">
        {children}
      </main>
    </div>
  );
}
