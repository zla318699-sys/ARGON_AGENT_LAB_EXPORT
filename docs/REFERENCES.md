# ASCEND references: every repository in the plan and how ARGON includes it

The source is the plan doc's "Repos حسب الاستخدام" and "Repos على GitHub" tables (19 Dec 2026). The user asked for
every repository to be included in some form, so each one now is.

Status values:

- **Wired:** installed and used now by code, config or CI.
- **Installed:** in `ascend/web/package.json` or `ascend/api/requirements*.txt`, ready but not imported yet, so it
  adds nothing to the app bundle.
- **Installed, locked:** installed, but ESLint fails any import of it from the app until its phase opens. This
  keeps Phase 1 free of WebGL at runtime.
- **Optional:** listed in `ascend/api/requirements-optional.txt`. Not installed by default or in CI, because it's
  heavy, needs programs on the machine, or has a licence to decide on.
- **Submodule:** a pinned git submodule under `references/`, to read and learn from (see `references/README.md`).
- **MCP / skills:** included as an MCP server in `/.mcp.json` or as skills in `.claude/skills`.

## Components and design

| Repository | Status | Package / notes |
| --- | --- | --- |
| shadcn-ui/ui | MCP | Not a package: its CLI copies components in. Its MCP server is in `/.mcp.json`. Its skill stays out (it runs remote code; see `.claude/skills/README.md`). |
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
| DavidHDev/react-bits | Submodule | `references/DavidHDev__react-bits`. Copy one component at a time and check it for WebGL first. |
| magicuidesign/magicui | Submodule | `references/magicuidesign__magicui`. Same check. |
| ibelick/motion-primitives | Submodule | `references/ibelick__motion-primitives` |
| animate-ui/animate-ui | Submodule | `references/animate-ui__animate-ui` |

## 2D motion and drawing

| Repository | Status | Package / notes |
| --- | --- | --- |
| motiondivision/motion | Installed | `motion` |
| greensock/GSAP | Installed, locked | `gsap`. The plan defers it. Its own "no charge" licence, not MIT. |
| juliangarnier/anime | Installed | `animejs` |
| airbnb/lottie-web | Installed | `lottie-web` |
| konvajs/react-konva | Installed | `konva`, `react-konva` (canvas 2D; keep it off screens people look at all day) |
| xyflow/xyflow | Installed | `@xyflow/react` |
| motion-canvas/motion-canvas | Installed, locked | `@motion-canvas/core`, `@motion-canvas/2d`. A tool for rendering explanation videos, not a library for the app UI. |
| ManimCommunity/manim | Optional | `manim==0.22.1`. Needs Cairo, Pango and FFmpeg on the machine. |
| d3/d3 | Installed | `d3`, `@types/d3` |

## 3D (installed but locked until Phase 8)

| Repository | Status | Package / notes |
| --- | --- | --- |
| mrdoob/three.js | Installed, locked | `three@~0.183` (held at 0.183 because `@google/model-viewer` requires it), `@types/three` |
| pmndrs/react-three-fiber | Installed, locked | `@react-three/fiber` |
| pmndrs/drei | Installed, locked | `@react-three/drei` |
| pmndrs/react-postprocessing | Installed, locked | `@react-three/postprocessing`, `postprocessing` |
| donmccurdy/glTF-Transform | Installed, locked | `@gltf-transform/core`, `@gltf-transform/functions` |
| zeux/meshoptimizer | Installed, locked | `meshoptimizer` |
| dimforge/rapier | Installed, locked | `@dimforge/rapier3d-compat` |
| google/model-viewer | Installed, locked | `@google/model-viewer` |
| theatre-js/theatre | Installed, locked | `@theatre/core` only. `@theatre/studio` is AGPL-3.0, so it stays out. |
| Blender | Submodule | `references/blender__blender` (GitHub mirror; very large, fetch only if needed). Blender MCP is still waiting on the laptop's memory. |
| KhronosGroup/glTF-Sample-Assets | Submodule | `references/KhronosGroup__glTF-Sample-Assets` (large) |

## Subject simulators

Reference projects to learn from, all as pinned submodules. The plan's first simulation (Switching, Phase 4) is
built in CSS and SVG.

| Repository | Status | Where |
| --- | --- | --- |
| BeforeDaybreak/network-simulator | Submodule | `references/BeforeDaybreak__network-simulator` |
| chiragjaiswar0814/NetVision-3D | Submodule | `references/chiragjaiswar0814__NetVision-3D` (3D) |
| Mono-Gen/NetVisualizer | Submodule | `references/Mono-Gen__NetVisualizer` |
| Wolfi-OwO/network-visualizer | Submodule | `references/Wolfi-OwO__network-visualizer` |
| Pochonski/fetchcpu-pocho | Submodule | `references/Pochonski__fetchcpu-pocho` |
| logisim-evolution/logisim-evolution | Submodule | `references/logisim-evolution__logisim-evolution` (Java desktop app) |
| visrealm/vrEmu6502 | Submodule | `references/visrealm__vrEmu6502` (C emulator) |
| pvnx-7/virtual-os-simulator | Submodule | `references/pvnx-7__virtual-os-simulator` |
| Rudr-1705/OS-Simulator | Submodule | `references/Rudr-1705__OS-Simulator` |
| SwayamprakashPatro/OScope | Submodule | `references/SwayamprakashPatro__OScope` |
| dotnet/roslyn | Submodule | `references/dotnet__roslyn` (the .NET compiler; very large) |

## Learning labs

| Repository | Status | Package / notes |
| --- | --- | --- |
| electric-sql/pglite | Installed | `@electric-sql/pglite` (Postgres in the browser, for the Databases lab) |
| sql-js/sql.js | Installed | `sql.js`, `@types/sql.js` |
| microsoft/monaco-editor | Installed | `monaco-editor`, `@monaco-editor/react`. Its `dompurify` is forced to 3.5.1 to fix a high-severity advisory. |
| ueberdosis/tiptap | Installed | `@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit` |
| facebook/lexical | Installed | `lexical`, `@lexical/react` |
| clauderic/dnd-kit | Installed | `@dnd-kit/core`, `@dnd-kit/sortable` |
| tldraw/tldraw | Installed, locked | `tldraw`. Its own licence: production use needs a licence key from tldraw. You're adding it as a plugin yourself; the package is here too, blocked from the app until you decide on the licence. |

## Learning intelligence

| Repository | Status | Package / notes |
| --- | --- | --- |
| open-spaced-repetition/ts-fsrs | Installed | `ts-fsrs` (spaced repetition for Memory & Revision) |
| ankitects/anki | Submodule | `references/ankitects__anki`. A desktop app; the scheduling itself comes through `ts-fsrs`. |
| h5p/h5p-interactive-video | Submodule | `references/h5p__h5p-interactive-video`. An H5P content type; it needs an H5P host to run. |
| h5p/h5p-branching-scenario | Submodule | `references/h5p__h5p-branching-scenario`. Same as above. |
| statelyai/xstate | Installed | `xstate`, `@xstate/react` |
| apache/echarts | Installed | `echarts` (canvas; keep it to analytics screens) |
| recharts/recharts | Installed | `recharts` |

## PDF and OCR

| Repository | Status | Package / notes |
| --- | --- | --- |
| mozilla/pdf.js | Installed | `pdfjs-dist` |
| docling-project/docling | Optional | `docling==2.159.1`. Pulls in PyTorch (several GB), so not installed by default on the 7.28 GiB laptop. |
| tesseract-ocr/tesseract | Submodule | `references/tesseract-ocr__tesseract`. A native program; OCRmyPDF uses it once it's installed on the machine. |
| ocrmypdf/OCRmyPDF | Optional | `ocrmypdf==17.15.1`. Needs the Tesseract and Ghostscript programs on the machine. |
| pymupdf/PyMuPDF | Optional | `pymupdf==2.3`. **AGPL-3.0 licence**: using it in a networked service means publishing that service's source code, or buying Artifex's licence. Decide before shipping it. |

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
| OWASP/ASVS | Submodule | `references/OWASP__ASVS`, the standard to check against |
| OWASP/CheatSheetSeries | Submodule | `references/OWASP__CheatSheetSeries` |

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
| vercel-labs/agent-skills | Skills: 4 in `.claude/skills` |
| anthropics/skills | Skills: `frontend-design` and `webapp-testing` in `.claude/skills` |
| microsoft/playwright-mcp | MCP: `/.mcp.json` |
| ChromeDevTools/chrome-devtools-mcp | MCP: `/.mcp.json` |
| github/github-mcp-server | MCP: `/.mcp.json`, read-only, token from the `GITHUB_PERSONAL_ACCESS_TOKEN` environment variable (none stored in the repo) |
| shadcn-ui/ui | See Components |
| motiondivision/motion | See 2D motion |
| i18next/react-i18next | See PWA and storage |
