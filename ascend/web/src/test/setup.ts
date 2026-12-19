import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => {
  cleanup();
  localStorage.clear();
  document.cookie = 'ascend_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
  window.location.hash = '';
});
