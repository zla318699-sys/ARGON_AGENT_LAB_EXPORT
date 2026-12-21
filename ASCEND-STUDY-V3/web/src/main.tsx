import './styles.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from '@/app/App';
import { applyToDocument, readStoredPreferences, useUiStore } from '@/app/ui-store';
import { createI18n } from '@/i18n';
import { captureInstallPrompt } from '@/pwa/install';

const preferences = readStoredPreferences();
applyToDocument(preferences);
captureInstallPrompt();

const i18n = await createI18n(preferences.language, () => useUiStore.getState().numerals, true);

const container = document.getElementById('root');
if (!container) throw new Error('index.html must contain #root');

createRoot(container).render(
  <StrictMode>
    <App i18n={i18n} />
  </StrictMode>,
);
