import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// jsdom has no canvas: its getContext logs "not implemented" and returns null. axe-core's
// label-in-name check probes a canvas for icon ligatures; return the same null without the noise.
if (typeof HTMLCanvasElement !== 'undefined') {
  HTMLCanvasElement.prototype.getContext = () => null;
}

// Vitest runs without globals, so Testing Library cannot register its own cleanup.
// The ESLint rule tests run in the node environment, where there is no document to reset.
afterEach(() => {
  if (typeof document === 'undefined') return;
  cleanup();
  document.documentElement.removeAttribute('lang');
  document.documentElement.removeAttribute('dir');
  document.title = '';
});
