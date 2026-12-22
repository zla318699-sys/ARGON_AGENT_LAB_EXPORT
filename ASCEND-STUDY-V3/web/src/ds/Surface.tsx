import type { HTMLAttributes } from 'react';

import { cx } from './cx';

/**
 * The five grades of Living Liquid Glass (spec 9), from clearest to most solid:
 * - clear: chips and labels over art and scenes, never long text;
 * - frosted: the default card;
 * - satin: reading surfaces (lessons, questions, long text), with a soft sheen;
 * - aurora: the one featured item of a screen, with a lit aurora edge;
 * - solid: dense content (tables, editors, forms in labs) and anything over moving content.
 */
export const GLASS_GRADES = ['clear', 'frosted', 'satin', 'aurora', 'solid'] as const;
export type GlassGrade = (typeof GLASS_GRADES)[number];

const MATERIAL: Record<GlassGrade, string> = {
  clear: 'glass-clear',
  frosted: 'glass',
  satin: 'glass-satin',
  aurora: 'glass-aurora',
  solid: 'surface-solid',
};

/** The material class of a grade, for elements that are not a `Surface`. */
export function glassClass(grade: GlassGrade): string {
  return MATERIAL[grade];
}

interface SurfaceProps extends HTMLAttributes<HTMLElement> {
  grade?: GlassGrade;
}

/** A glass section. Never nest more than two (spec 9.5). */
export function Surface({ className, grade = 'frosted', ...rest }: SurfaceProps) {
  return <section data-grade={grade} className={cx(MATERIAL[grade], 'p-5 sm:p-7', className)} {...rest} />;
}
