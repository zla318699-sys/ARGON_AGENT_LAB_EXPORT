/**
 * Draws the app icons from one SVG (the BrandMark) with the pre-installed Chromium.
 * "any" icons are a rounded tile; maskable icons and the Apple icon are full-bleed, with the mark
 * inside the 80% safe zone so launchers can crop them to any shape.
 * Run: npm run icons
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from '@playwright/test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MIDNIGHT = '#0B1026';
const CLOUD = '#F5F7FF';
const AURORA = '#38D9CE';
/** Same geometry as src/ds/art/BrandMark.tsx: the summit floats just above the peak. */
const mark = (transform) => `
  <g transform="${transform}">
    <path d="M11 34 L24 15 L37 34" fill="none" stroke="${CLOUD}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="24" cy="8" r="3.6" fill="${AURORA}"/>
  </g>`;

const CENTRED = 'translate(0 3)';
// Maskable: shrink around the centre so every stroke stays inside the 80% safe circle.
const SAFE = `translate(24 24) scale(0.84) translate(-24 -24) ${CENTRED}`;

const tile = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="11" fill="${MIDNIGHT}"/>${mark(CENTRED)}</svg>`;
const fullBleed = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" fill="${MIDNIGHT}"/>${mark(SAFE)}</svg>`;

const outputs = [
  { file: 'icons/icon-192.png', size: 192, svg: tile },
  { file: 'icons/icon-512.png', size: 512, svg: tile },
  { file: 'icons/maskable-192.png', size: 192, svg: fullBleed },
  { file: 'icons/maskable-512.png', size: 512, svg: fullBleed },
  { file: 'apple-touch-icon.png', size: 180, svg: fullBleed },
];

await writeFile(resolve(root, 'public/favicon.svg'), `${tile}\n`);
const browser = await chromium.launch();
try {
  for (const { file, size, svg } of outputs) {
    const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    await page.setContent(
      `<!doctype html><html><body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`,
    );
    const target = resolve(root, 'public', file);
    await mkdir(dirname(target), { recursive: true });
    await page.screenshot({
      path: target,
      omitBackground: true,
      clip: { x: 0, y: 0, width: size, height: size },
    });
    await page.close();
    console.log(`wrote public/${file} (${size}x${size})`);
  }
} finally {
  await browser.close();
}
