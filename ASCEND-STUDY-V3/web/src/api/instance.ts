/** The single API client of the app. 401s are broadcast so the router can react in one place. */
import { useUiStore } from '@/app/ui-store';

import { createApi } from './client';

type Listener = (code: string) => void;
const listeners = new Set<Listener>();

export function onUnauthorized(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const api = createApi({
  baseUrl: globalThis.location?.origin ?? 'http://localhost',
  language: () => useUiStore.getState().language,
  onUnauthorized: (code) => listeners.forEach((listener) => listener(code)),
});
