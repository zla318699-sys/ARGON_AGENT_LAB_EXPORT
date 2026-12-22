import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { GLASS_GRADES, glassClass, Surface } from './Surface';

describe('Surface', () => {
  it('names the five grades of Living Liquid Glass, from clearest to most solid', () => {
    expect(GLASS_GRADES).toEqual(['clear', 'frosted', 'satin', 'aurora', 'solid']);
  });

  it('is Frosted glass unless another grade is asked for', () => {
    render(<Surface aria-label="plan">x</Surface>);
    const surface = screen.getByRole('region', { name: 'plan' });
    expect(surface).toHaveAttribute('data-grade', 'frosted');
    expect(surface).toHaveClass('glass');
  });

  it.each([
    ['clear', 'glass-clear'],
    ['frosted', 'glass'],
    ['satin', 'glass-satin'],
    ['aurora', 'glass-aurora'],
    ['solid', 'surface-solid'],
  ] as const)('the %s grade wears the %s material', (grade, material) => {
    expect(glassClass(grade)).toBe(material);
    render(
      <Surface aria-label={grade} grade={grade}>
        x
      </Surface>,
    );
    expect(screen.getByRole('region', { name: grade })).toHaveClass(material);
  });
});
