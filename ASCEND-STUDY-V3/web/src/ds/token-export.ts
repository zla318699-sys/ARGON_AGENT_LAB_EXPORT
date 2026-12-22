/**
 * The design tokens as data, for Figma (spec 11): the Art Direction Engine in code is the source of
 * values, and Figma variables are made from this export, never typed in by hand. Colours come
 * resolved for both modes, with the token an alias points at, so Figma can keep the alias.
 * docs/design/tokens.json holds the output; src/ds/token-export.test.ts keeps it in step.
 */
import { parseColor, readThemeTokens } from './contrast';
import { DURATION, EASE } from './motion';

export interface ColourToken {
  twilight: string;
  day: string;
  /** The token this one is defined as, in both themes (`var(--sky)` gives `sky`). */
  alias?: string;
}

export interface TokenFile {
  $description: string;
  modes: ['twilight', 'day'];
  color: Record<string, ColourToken>;
  duration: typeof DURATION;
  easing: Record<string, [number, number, number, number]>;
  type: Record<string, { size: number; lineHeight: number }>;
  radius: Record<string, number>;
  font: string;
}

const ALIAS = /^var\(--([\w-]+)\)$/;

/** Follows `var(--x)` until a plain value; undefined when the chain breaks or loops. */
function resolveValue(
  tokens: Record<string, string>,
  value: string,
  seen = new Set<string>(),
): string | undefined {
  const alias = ALIAS.exec(value.trim());
  if (!alias) return value;
  const name = alias[1] ?? '';
  const next = tokens[name];
  if (next === undefined || seen.has(name)) return undefined;
  seen.add(name);
  return resolveValue(tokens, next, seen);
}

/** One colour as CSS: hex when opaque, exact rgb() with alpha when not. */
function formatColour(value: string): string | undefined {
  let c;
  try {
    c = parseColor(value);
  } catch {
    return undefined;
  }
  const hex = (n: number) => Math.round(n).toString(16).padStart(2, '0');
  if (c.a === 1) return `#${hex(c.r)}${hex(c.g)}${hex(c.b)}`;
  return `rgb(${Math.round(c.r)} ${Math.round(c.g)} ${Math.round(c.b)} / ${c.a})`;
}

function bezier(css: string): [number, number, number, number] {
  const points = /cubic-bezier\(([^)]+)\)/
    .exec(css)?.[1]
    ?.split(',')
    .map((n) => Number(n.trim()));
  if (points?.length !== 4 || points.some(Number.isNaN)) throw new Error(`not a cubic-bezier: ${css}`);
  return [points[0] ?? 0, points[1] ?? 0, points[2] ?? 0, points[3] ?? 0];
}

/** The `@theme { }` block of the stylesheet (not `@theme inline`, which only maps colours). */
function themeBlock(stylesCss: string): string {
  const block = /@theme\s*\{([^}]*)\}/.exec(stylesCss)?.[1];
  if (block === undefined) throw new Error('styles.css has no @theme block');
  return block;
}

export function exportTokens(tokensCss: string, stylesCss: string): TokenFile {
  const twilight = readThemeTokens(tokensCss, 'dark');
  const day = readThemeTokens(tokensCss, 'light');

  const color: Record<string, ColourToken> = {};
  for (const name of new Set([...Object.keys(twilight), ...Object.keys(day)])) {
    const rawTwilight = twilight[name] ?? '';
    const rawDay = day[name] ?? '';
    const valueTwilight = formatColour(resolveValue(twilight, rawTwilight) ?? '');
    const valueDay = formatColour(resolveValue(day, rawDay) ?? '');
    if (valueTwilight === undefined || valueDay === undefined) continue;
    const token: ColourToken = { twilight: valueTwilight, day: valueDay };
    const aliasTwilight = ALIAS.exec(rawTwilight)?.[1];
    if (aliasTwilight && aliasTwilight === ALIAS.exec(rawDay)?.[1]) token.alias = aliasTwilight;
    color[name] = token;
  }

  const theme = themeBlock(stylesCss);
  const type: TokenFile['type'] = {};
  for (const [, name = '', rem = ''] of theme.matchAll(/--text-([\w-]+?):\s*([\d.]+)rem;/g)) {
    const lineHeight = new RegExp(`--text-${name}--line-height:\\s*([\\d.]+);`).exec(theme)?.[1];
    if (lineHeight === undefined) throw new Error(`--text-${name} has no line height`);
    type[name] = { size: Math.round(Number(rem) * 16 * 100) / 100, lineHeight: Number(lineHeight) };
  }
  const radius: TokenFile['radius'] = {};
  for (const [, name = '', px = ''] of theme.matchAll(/--radius-([\w-]+):\s*([\d.]+)px;/g))
    radius[name] = Number(px);
  const font = /--font-sans:\s*'([^']+)'/.exec(theme)?.[1];
  if (font === undefined) throw new Error('styles.css names no --font-sans');

  return {
    $description:
      'Generated from web/src/ds/tokens.css, web/src/styles.css and web/src/ds/motion.ts. Do not edit: change those, then run `npx vitest run src/ds/token-export.test.ts -u` in web/.',
    modes: ['twilight', 'day'],
    color,
    duration: DURATION,
    easing: { 'out-quint': bezier(EASE.out), emphasis: bezier(EASE.emphasis), 'in-out': bezier(EASE.inOut) },
    type,
    radius,
    font,
  };
}
