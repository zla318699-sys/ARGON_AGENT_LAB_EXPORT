import { fireEvent, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { describe, expect, it } from 'vitest';

import { createI18n } from '../i18n';
import ar from '../i18n/ar.json';
import en from '../i18n/en.json';
import { App } from './App';

describe('App', () => {
  it('renders Arabic RTL by default', () => {
    render(<App i18n={createI18n()} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(ar.app.name);
    expect(screen.getByText(ar.app.status)).toBeTruthy();
    expect(document.documentElement.getAttribute('lang')).toBe('ar');
    expect(document.documentElement.getAttribute('dir')).toBe('rtl');
    expect(document.title).toBe(ar.app.documentTitle);
  });

  it('switches to English LTR', async () => {
    render(<App i18n={createI18n()} />);
    fireEvent.click(screen.getByRole('button', { name: ar.app.switchLanguage }));
    expect(await screen.findByText(en.app.status)).toBeTruthy();
    expect(screen.getByRole('button', { name: en.app.switchLanguage })).toBeTruthy();
    expect(document.documentElement.getAttribute('lang')).toBe('en');
    expect(document.documentElement.getAttribute('dir')).toBe('ltr');
  });

  it('has no axe violations', async () => {
    render(<App i18n={createI18n()} />);
    const results = await axe.run(document, { resultTypes: ['violations'] });
    expect(results.violations.map((violation) => `${violation.id}: ${violation.help}`)).toEqual([]);
  });

  // In jsdom axe leaves page-level checks (one main, one h1) and colour contrast "incomplete":
  // they need layout. Pin the structure here; contrast is checked in a real browser.
  it('has exactly one main landmark and one h1', () => {
    render(<App i18n={createI18n()} />);
    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });
});
