# Performance

Real measurements only (spec 16 and 22). Anything not measured yet is listed as NOT VERIFIED with the task that will measure it.

## Bundle (measured 2026-12-22 at the T03b checkpoint, production build)

Command, in `web/`: `npm run build && npm run size`. The size report reads `dist/index.html`, counts every script it runs or preloads and every stylesheet it links, compresses each with gzip level 9 (1 KB = 1000 bytes), and exits with an error when initial JS passes the budget. A run with `--budget-kb 100` was used to check that it does fail.

| Measure | Result | Budget (spec 16) | Status |
| --- | --- | --- | --- |
| Initial JS (gzip) | **159.8 KB** in 13 files (159.0 KB in 12 at T03) | under 200 KB | PASS |
| Initial CSS (gzip) | 7.3 KB in 1 file | none set | measured |
| Lazy JS | 19 files, largest 27.2 KB (signed-in frame); the new password screen is 1.3 KB | none set | measured |
| Fonts | 8 woff2 files, 257.4 KB in all; a page loads only the subsets and weights it uses | none set | measured |
| Service-worker precache | 57 entries, 978.74 KiB (app shell, all route chunks, fonts, icons; never `/api/`) | none set | measured |
| `npm run build` (type check + Vite) | 10 s wall in the local CI run, of which Vite 454 ms | none set | measured |

Largest initial files: the entry module (76.6 KB, mostly React DOM and its scheduler) and a shared chunk (46.5 KB, which holds i18next and the router among others). Rolldown names a shared chunk after its first module, so that chunk is called `cx-*.js`.

How the budget is kept (decision D-028):

- Every screen is a lazy route. The signed-in frame (sidebar, bottom bar, account menu) is its own chunk, so the sign-in screen never downloads it.
- `package.json` marks only CSS as having side effects, so unused exports are dropped.
- Heavy libraries (three.js, GSAP, Lenis, Spline) are blocked by lint until a task adds one on purpose and re-runs `npm run size`.
- Fonts are self-hosted and split into Arabic and Latin subsets with `unicode-range`, so a browser fetches a subset only when the page has characters from it.

## Not measured yet

| Measure | Status | When |
| --- | --- | --- |
| LCP, INP and CLS on a mid-range phone over a throttled network | NOT VERIFIED | T15 (needs a real device or a documented emulation profile) |
| Lighthouse performance and PWA audits | NOT VERIFIED | T15 |
| API latency (p50, p95) under the demo load | NOT VERIFIED | T15 |
| Memory and CPU of the API and the database under load | NOT VERIFIED | T15 |
| Time to open from the cache while offline | NOT VERIFIED (the offline test proves it opens; it does not time it) | T15 |

## Resource gate (spec 16)

`scripts/resource_check.py` runs before heavy work and refuses it with less than 1.5 GiB of free memory. Heavy jobs (builds, the backend suite, the browser suite) run one at a time. At the T03b checkpoint the gate measured 14.49 GiB of free memory.
