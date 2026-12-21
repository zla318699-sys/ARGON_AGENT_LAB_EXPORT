/**
 * `npm run size`: what a first visit downloads before the first screen can render, measured on the production
 * build with gzip level 9, against the spec 16 budget (initial JS under 200 KB gzip). 1 KB = 1000 bytes.
 * Run `npm run build` first. Exits 1 when the budget is exceeded.
 *
 *   npm run size                     -> report against 200 KB
 *   npm run size -- --budget-kb 150  -> report against another budget
 */
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const dist = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const flag = process.argv.indexOf('--budget-kb');
const budget = flag === -1 ? 200 : Number(process.argv[flag + 1]);
if (!Number.isFinite(budget) || budget <= 0) {
  console.error('--budget-kb needs a positive number');
  process.exit(2);
}

const html = readFileSync(join(dist, 'index.html'), 'utf8');
const refs = (pattern) => [...html.matchAll(pattern)].map((match) => match[1]);
// Every script the HTML runs or preloads, and every stylesheet it links, is part of the first visit.
const initialJs = [
  ...refs(/<script\b[^>]*\bsrc="\/([^"]+\.js)"/g),
  ...refs(/<link\b[^>]*rel="modulepreload"[^>]*href="\/([^"]+\.js)"/g),
];
const initialCss = refs(/<link\b[^>]*rel="stylesheet"[^>]*href="\/([^"]+\.css)"/g);

const gzipKb = (file) => gzipSync(readFileSync(join(dist, file)), { level: 9 }).length / 1000;
const rawKb = (file) => readFileSync(join(dist, file)).length / 1000;
const sum = (files, size) => files.reduce((total, file) => total + size(file), 0);
const fmt = (kb) => `${kb.toFixed(1)} KB`;

const assets = readdirSync(join(dist, 'assets')).map((name) => `assets/${name}`);
const lazyJs = assets.filter((file) => file.endsWith('.js') && !initialJs.includes(file));
const fonts = assets.filter((file) => file.endsWith('.woff2'));

const jsTotal = sum(initialJs, gzipKb);
console.log(`Initial JS: ${fmt(jsTotal)} gzip in ${initialJs.length} files (budget ${budget} KB)`);
for (const file of [...initialJs].sort((a, b) => gzipKb(b) - gzipKb(a))) {
  console.log(`  ${fmt(gzipKb(file)).padStart(9)}  ${file}`);
}
console.log(`Initial CSS: ${fmt(sum(initialCss, gzipKb))} gzip in ${initialCss.length} file(s)`);
console.log(`Lazy JS (loaded by the screen that needs it): ${lazyJs.length} files`);
for (const file of [...lazyJs].sort((a, b) => gzipKb(b) - gzipKb(a))) {
  console.log(`  ${fmt(gzipKb(file)).padStart(9)}  ${file}`);
}
console.log(
  `Fonts: ${fonts.length} woff2 files, ${fmt(sum(fonts, rawKb))} in all (already compressed; a page loads only the subsets and weights it uses)`,
);

if (jsTotal > budget) {
  console.error(`Initial JS is over budget by ${fmt(jsTotal - budget)}.`);
  process.exit(1);
}
