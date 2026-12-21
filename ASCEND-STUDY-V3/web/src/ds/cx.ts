/** Joins class names; falsy parts are dropped. Variants are plain typed maps (no runtime library). */
export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}
