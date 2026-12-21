import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { i18n as I18n } from 'i18next';
import { Direction } from 'radix-ui';
import { useEffect, useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import { RouterProvider } from 'react-router';

import { retryNetworkOnly } from '@/api/queries';

import { createRouter } from './router';
import { applyToDocument, useUiStore } from './ui-store';

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: retryNetworkOnly, refetchOnWindowFocus: true },
      mutations: { retry: false },
    },
  });
}

export function App({ i18n }: { i18n: I18n }) {
  const [client] = useState(createQueryClient);
  const [router] = useState(createRouter);
  const theme = useUiStore((s) => s.theme);
  const language = useUiStore((s) => s.language);

  useEffect(() => {
    applyToDocument({ theme, language });
    if (i18n.language !== language) void i18n.changeLanguage(language);
  }, [theme, language, i18n]);

  return (
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={client}>
        <Direction.Provider dir={language === 'ar' ? 'rtl' : 'ltr'}>
          <RouterProvider router={router} />
        </Direction.Provider>
      </QueryClientProvider>
    </I18nextProvider>
  );
}
