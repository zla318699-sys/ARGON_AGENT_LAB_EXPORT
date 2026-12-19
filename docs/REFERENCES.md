# ASCEND references: every repository in the plan and where it stands

The source is the plan doc's "Repos حسب الاستخدام" and "Repos على GitHub" tables (19 Dec 2026). The user chose
to install everything that can be installed now. That means every library published on npm or PyPI, except
what Phase 1 locks (WebGL and 3D), what the plan defers (GSAP), and what is excluded for its licence or because
it isn't a library.

Status values:

- **Installed:** in `ascend/web/package.json` or `ascend/api/requirements*.txt`, with the package name shown.
- **Wired:** also used by code, config or CI now. Everything else installed is available for later phases but not
  imported yet, so it adds nothing to the app bundle.
- **Deferred:** planned for a later phase. The phase number comes from the plan.
- **Excluded:** not added, with the reason.

## Components and design

| Repository | Status | Package / notes |
| --- | --- | --- |
| shadcn-ui/ui | Wired as MCP | Not a package: components are copied in by its CLI. Its MCP server is in `/.mcp.json`. Its skill was left out (see `.claude/skills/README.md`). |
| radix-ui/primitives | Installed | `radix-ui` |
| lucide-icons/lucide | Installed | `lucide-react` |
| emilkowalski/sonner | Installed | `sonner` |
| storybookjs/storybook | Wired | `storybook`, `@storybook/react-vite` (dev). `npm run storybook`, with a design-system story. |
| amzn/style-dictionary | Installed | `style-dictionary` (dev), for when ADE exports the final tokens |
| fontsource/fontsource | Wired | `@fontsource/ibm-plex-sans-arabic` |
| tailwindlabs/tailwindcss | Wired | `tailwindcss`, `@tailwindcss/vite` |

## Motion references for components

| Repository | Status | Package / notes |
| --- | --- | --- |
| DavidHDev/react-bits | Reference | Copy-paste components, not an npm package. Add one at a time and check it for WebGL first. |
| magicuidesign/magicui | Reference | shadcn registry, no package. Same check. |
| ibelick/motion-primitives | Reference | shadcn registry, no package. |
| animate-ui/animate-ui | Reference | shadcn registry, no package. |

## 2D motion and drawing

| Repository | Status | Package / notes |
| --- | --- | --- |
| motiondivision/motion | Installed | `motion` |
| greensock/GSAP | Deferred | The plan defers it. |
| juliangarnier/anime | Installed | `animejs` |
| airbnb/lottie-web | Installed | `lottie-web` |
| konvajs/react-konva | Installed | `konva`, `react-konva` (canvas 2D; keep it off screens people look at all day) |
| xyflow/xyflow | Installed | `@xyflow/react` |
| motion-canvas/motion-canvas | Excluded | A tool for rendering videos, not a library for the app. |
| ManimCommunity/manim | Excluded | A Python animation-video tool, not a library for the app. |
| d3/d3 | Installed | `d3`, `@types/d3` |

## 3D (all locked in Phase 1, planned for Phase 8)

| Repository | Status |
| --- | --- |
| mrdoob/three.js | Deferred to Phase 8 (WebGL) |
| pmndrs/react-three-fiber | Deferred to Phase 8 (WebGL) |
| pmndrs/drei | Deferred to Phase 8 (WebGL) |
| pmndrs/react-postprocessing | Deferred to Phase 8 (WebGL) |
| donmccurdy/glTF-Transform | Deferred to Phase 8 (3D asset pipeline) |
| zeux/meshoptimizer | Deferred to Phase 8 (3D asset pipeline) |
| dimforge/rapier | Deferred to Phase 8 (physics for 3D) |
| google/model-viewer | Deferred to Phase 8 (WebGL) |
| theatre-js/theatre | Deferred to Phase 8 (3D animation) |
| Blender | Excluded: a desktop app; Blender MCP is also deferred for the laptop's memory. |
| KhronosGroup/glTF-Sample-Assets | Deferred to Phase 8 (sample models, not a library) |

## Subject simulators

All of these are reference projects to learn from, not libraries: standalone apps or demos with no published
package. The plan's first simulation (Switching, Phase 4) is built in CSS and SVG.

| Repository | Status |
| --- | --- |
| BeforeDaybreak/network-simulator | Reference (Phase 4) |
| chiragjaiswar0814/NetVision-3D | Reference, and 3D (Phase 8) |
| Mono-Gen/NetVisualizer | Reference (Phase 4) |
| Wolfi-OwO/network-visualizer | Reference (Phase 4) |
| Pochonski/fetchcpu-pocho | Reference (Phase 4) |
| logisim-evolution/logisim-evolution | Excluded: a Java desktop app |
| visrealm/vrEmu6502 | Reference (Phase 4); a C emulator with no npm package |
| pvnx-7/virtual-os-simulator | Reference (Phase 4) |
| Rudr-1705/OS-Simulator | Reference (Phase 4) |
| SwayamprakashPatro/OScope | Reference (Phase 4) |
| dotnet/roslyn | Excluded: the .NET compiler, not something a web app installs |

## Learning labs

| Repository | Status | Package / notes |
| --- | --- | --- |
| electric-sql/pglite | Installed | `@electric-sql/pglite` (Postgres in the browser, for the Databases lab) |
| sql-js/sql.js | Installed | `sql.js`, `@types/sql.js` |
| microsoft/monaco-editor | Installed | `monaco-editor`, `@monaco-editor/react`. Its `dompurify` is forced to 3.5.1 to fix a high-severity advisory. |
| ueberdosis/tiptap | Installed | `@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit` |
| facebook/lexical | Installed | `lexical`, `@lexical/react` |
| clauderic/dnd-kit | Installed | `@dnd-kit/core`, `@dnd-kit/sortable` |
| tldraw/tldraw | Excluded | Its own licence: production use needs a licence key from tldraw, which conflicts with the zero-cost rule. Check the terms before adding it. |

## Learning intelligence

| Repository | Status | Package / notes |
| --- | --- | --- |
| open-spaced-repetition/ts-fsrs | Installed | `ts-fsrs` (spaced repetition for Memory & Revision) |
| ankitects/anki | Excluded | A desktop app. Its scheduling ideas come through FSRS. |
| h5p/h5p-interactive-video | Excluded | An H5P content type that needs an H5P host, not an npm library |
| h5p/h5p-branching-scenario | Excluded | Same as above |
| statelyai/xstate | Installed | `xstate`, `@xstate/react` |
| apache/echarts | Installed | `echarts` (canvas; keep it to analytics screens) |
| recharts/recharts | Installed | `recharts` |

## PDF and OCR

| Repository | Status | Package / notes |
| --- | --- | --- |
| mozilla/pdf.js | Installed | `pdfjs-dist` |
| docling-project/docling | Deferred to Phase 3 | It pulls in PyTorch, several GB, too heavy for the 7.28 GiB laptop and 5 GB on C: until documents are in scope. |
| tesseract-ocr/tesseract | Excluded | A native binary, not a Python or npm library |
| ocrmypdf/OCRmyPDF | Deferred to Phase 3 | Needs the Tesseract and Ghostscript binaries installed on the machine |
| pymupdf/PyMuPDF | Excluded | AGPL licence (the plan already excluded it) |

## PWA and storage

| Repository | Status | Package / notes |
| --- | --- | --- |
| vite-pwa/vite-plugin-pwa | Installed | `vite-plugin-pwa` (dev). Not wired yet: Phase 1 uses a small hand-written service worker. Its `glob` is forced to 15.x for two advisories; `workbox-build` was checked to still generate a worker. |
| GoogleChrome/workbox | Installed | `workbox-window` |
| jakearchibald/idb | Installed | `idb` |
| dexie/Dexie.js | Installed | `dexie` |
| i18next/i18next | Installed | `i18next`, `react-i18next`. Phase 1 has its own small i18n layer; moving to i18next is a later choice. |

## Testing and quality

| Repository | Status | Package / notes |
| --- | --- | --- |
| vitest-dev/vitest | Wired | `vitest` |
| microsoft/playwright | Wired | `@playwright/test`. Its MCP server, `@playwright/mcp@0.0.88`, is in `/.mcp.json`. |
| pytest-dev/pytest | Wired | `pytest` |
| testing-library/react-testing-library | Wired | `@testing-library/react` |
| dequelabs/axe-core | Wired | `axe-core`, `@axe-core/playwright`: the e2e suite fails on any WCAG 2.2 AA violation on sign-in and on Today |
| GoogleChrome/lighthouse | Installed | `lighthouse` (dev). `npm run lighthouse` against `npm run preview`; needs Chrome. |
| dubzzz/fast-check | Wired | `fast-check`: property tests for the CSRF cookie reader and message placeholders |
| HypothesisWorks/hypothesis | Wired | `hypothesis`: property tests for tokens and the rate limiter. One found a real bug, fixed in this PR. |
| eslint/eslint | Wired | `eslint`, `typescript-eslint`, `eslint-plugin-react-hooks`, in `npm run lint` |
| prettier/prettier | Wired | `prettier`, `npm run format:check` |
| astral-sh/ruff | Wired | `ruff` (lint and format) |
| python/mypy | Wired | `mypy` in strict mode |

## Security

| Repository | Status | Package / notes |
| --- | --- | --- |
| gitleaks/gitleaks | Wired in CI | `v8.30.1`, scans this branch's commits |
| semgrep/semgrep | Wired in CI | `semgrep==1.190.0`, `p/default` rules on the ASCEND source |
| pypa/pip-audit | Wired | `pip-audit`. It found CVEs in starlette and pydantic-settings, fixed by upgrading. |
| PyCQA/bandit | Wired | `bandit` |
| google/osv-scanner | Wired in CI | `v2.8.0`, scans the ASCEND lockfiles |
| OWASP/ASVS | Reference | A standard to check against, not software |
| OWASP/CheatSheetSeries | Reference | Documentation, not software |

## Backend

| Repository | Status | Package / notes |
| --- | --- | --- |
| fastapi/fastapi | Wired | `fastapi==0.168.3` |
| sqlalchemy/sqlalchemy | Wired | `sqlalchemy==2.1.10` |
| sqlalchemy/alembic | Wired | `alembic==1.20.1` |
| pydantic/pydantic | Wired | `pydantic==2.14.4` |
| psycopg/psycopg | Wired | `psycopg[binary]==3.3.10` |
| encode/httpx | Wired | `httpx` (test client) |
| pmndrs/zustand | Installed | `zustand` (frontend state, when screens need shared state) |

## "Repos على GitHub" table

| Repository | Status |
| --- | --- |
| vercel-labs/agent-skills | Wired: 4 skills in `.claude/skills` |
| anthropics/skills | Wired: `frontend-design` and `webapp-testing` in `.claude/skills` |
| microsoft/playwright-mcp | Wired: `/.mcp.json` |
| ChromeDevTools/chrome-devtools-mcp | Wired: `/.mcp.json` |
| github/github-mcp-server | Excluded here: it needs a personal GitHub token, which doesn't belong in a shared repo file. Add it in your own Claude Code settings. |
| shadcn-ui/ui | See Components |
| motiondivision/motion | See 2D motion |
| i18next/react-i18next | See PWA and storage |
