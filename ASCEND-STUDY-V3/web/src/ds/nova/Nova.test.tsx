import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { renderWithI18n } from '@/test/render';

import { Nova, NOVA_STATES } from './Nova';

describe('NOVA', () => {
  afterEach(() => {
    delete document.documentElement.dataset['motion'];
  });

  it('has the thirteen states of the brief', () => {
    expect(NOVA_STATES).toEqual([
      'welcome',
      'idle',
      'thinking',
      'explaining',
      'encouraging',
      'hinting',
      'correct',
      'incorrect',
      'achievement',
      'celebration',
      'focus',
      'simulation',
      'revision',
    ]);
  });

  it('gives every state its own face and its own spoken name', async () => {
    const faces = new Set<string>();
    const names = new Set<string>();
    for (const state of NOVA_STATES) {
      const { unmount } = await renderWithI18n(<Nova state={state} />);
      const nova = screen.getByRole('img');
      faces.add(nova.getAttribute('data-expression') ?? '');
      names.add(nova.getAttribute('aria-label') ?? '');
      unmount();
    }
    expect(faces.size).toBe(NOVA_STATES.length);
    expect(names.size).toBe(NOVA_STATES.length);
  });

  it('speaks English in the English interface', async () => {
    await renderWithI18n(<Nova state="hinting" />, 'en');
    expect(screen.getByRole('img', { name: 'NOVA has a hint for you' })).toBeInTheDocument();
  });

  it('moves only when motion is allowed', async () => {
    const { unmount } = await renderWithI18n(<Nova state="celebration" />);
    expect(screen.getByRole('img')).toHaveAttribute('data-animate', 'true');
    unmount();
    document.documentElement.dataset['motion'] = 'reduce';
    await renderWithI18n(<Nova state="celebration" />);
    expect(screen.getByRole('img')).toHaveAttribute('data-animate', 'false');
  });

  it("can be drawn still, or hidden during focus, at the student's choice", async () => {
    const { unmount } = await renderWithI18n(<Nova state="idle" presence="still" />);
    expect(screen.getByRole('img')).toHaveAttribute('data-animate', 'false');
    unmount();
    const { container } = await renderWithI18n(<Nova state="focus" presence="hidden" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('stays out of the accessibility tree when the text beside it already says it', async () => {
    const { container } = await renderWithI18n(<Nova state="welcome" decorative />);
    expect(screen.queryByRole('img')).toBeNull();
    expect(container.querySelector('[data-nova]')).toHaveAttribute('aria-hidden', 'true');
  });
});
