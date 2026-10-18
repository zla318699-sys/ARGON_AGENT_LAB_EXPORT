# ACCEPTANCE_AUDIT_REPORT — ARGON_AGENT_LAB

**Audit Timestamp**: `2026-10-17T20:06:19-07:00`  
**Workspace**: `ARGON_AGENT_LAB` (`/app/applet`)  
**Target Runtime Model**: `models/gemini-4-argon` (host-confirmed via environment metadata)

---

## 1. Exact Workspace File Tree

Enumerated directly from the workspace filesystem (`find . -maxdepth 3`):

```text
.
├── .env.example
├── .gitignore
├── ACCEPTANCE_AUDIT_REPORT.md
├── ACCEPTANCE_CRITERIA.md
├── AGENT_OPERATING_MANUAL.md
├── ARGON_AGENT_LAB_PACK.md
├── GOAL.md
├── bun.lock
├── index.html
├── metadata.json
├── package.json
├── plugins/
│   └── INTEGRATION_POLICY.md
├── skills/
│   ├── independent-review/
│   │   └── SKILL.md
│   ├── n8n-workflow-audit/
│   │   └── SKILL.md
│   ├── source-integrity/
│   │   └── SKILL.md
│   └── test-first-patching/
│       └── SKILL.md
├── src/
│   ├── App.tsx
│   ├── components/
│   │   ├── GoalModeSection.tsx
│   │   ├── MarkdownInspectorPanel.tsx
│   │   ├── OverviewSection.tsx
│   │   ├── SafetyAuditorSection.tsx
│   │   ├── SkillsPluginsSection.tsx
│   │   └── SwarmSection.tsx
│   ├── core/
│   │   ├── defaultPack.ts
│   │   ├── engine.test.ts
│   │   ├── engine.ts
│   │   └── packTypes.ts
│   ├── index.css
│   ├── main.tsx
│   └── utils/
│       ├── environmentVerifier.test.ts
│       └── environmentVerifier.ts
├── swarm/
│   └── AGENT_ROLES.md
├── tsconfig.json
└── vite.config.ts
```

Browser verification artifacts captured on disk in `.playwright-cli/`:
- `.playwright-cli/r1-desktop.png`
- `.playwright-cli/r1-mobile.png`
- `.playwright-cli/r1-auditor.png`
- `.playwright-cli/r2-desktop.png`
- `.playwright-cli/r2-mobile.png`
- `.playwright-cli/r2-auditor-flagged.png`
- `.playwright-cli/r2-goal-mode.png`
- `.playwright-cli/r2-swarm-fault.png`
- `.playwright-cli/r3-inspector.png`
- `.playwright-cli/r3-invalid-sample.png`
- `.playwright-cli/page-2026-10-18T02-40-47-197Z.yml`
- `.playwright-cli/page-2026-10-18T02-41-22-167Z.yml`
- `.playwright-cli/page-2026-10-18T02-41-24-108Z.yml`
- `.playwright-cli/page-2026-10-18T02-43-43-710Z.yml`
- `.playwright-cli/page-2026-10-18T03-03-36-704Z.yml`

---

## 2. Required-File Completeness Matrix

| Required Workspace Path | Initial Audit Status (Pre-Correction) | Current On-Disk Status | Structural & Isolation Check |
| :--- | :--- | :--- | :--- |
| `AGENT_OPERATING_MANUAL.md` | `MISSING` (consolidated in `ARGON_AGENT_LAB_PACK.md`) | `PRESENT` | `PASS` (4,999 bytes, 4 headings) |
| `GOAL.md` | `MISSING` | `PRESENT` | `PASS` (3,005 bytes, 6 headings) |
| `ACCEPTANCE_CRITERIA.md` | `MISSING` | `PRESENT` | `PASS` (4,854 bytes, 12 headings) |
| `plugins/INTEGRATION_POLICY.md` | `MISSING` (empty `/plugins` dir) | `PRESENT` | `PASS` (2,425 bytes, 5 headings) |
| `swarm/AGENT_ROLES.md` | `MISSING` (empty `/swarm` dir) | `PRESENT` | `PASS` (3,448 bytes, 8 headings) |
| `skills/source-integrity/SKILL.md` | `MISSING` | `PRESENT` | `PASS` (2,070 bytes, 4 headings) |
| `skills/n8n-workflow-audit/SKILL.md` | `MISSING` | `PRESENT` | `PASS` (2,156 bytes, 4 headings) |
| `skills/test-first-patching/SKILL.md` | `MISSING` | `PRESENT` | `PASS` (2,086 bytes, 4 headings) |
| `skills/independent-review/SKILL.md` | `MISSING` | `PRESENT` | `PASS` (2,308 bytes, 4 headings) |
| `src/utils/environmentVerifier.ts` | `MISSING` (empty `/src/utils` dir) | `PRESENT` | `PASS` (16,388 bytes) |
| `src/utils/environmentVerifier.test.ts` | `MISSING` | `PRESENT` | `PASS` (4,584 bytes) |

---

## 3. SHA-256 Manifest Generated from Actual File Bytes

Computed directly from on-disk file buffers via Node.js `crypto.createHash('sha256')` in `verifyOnDiskWorkspaceWithNodeCrypto('.')`. FNV-1a 64-bit (`fnv1a64`) is retained strictly as a supplementary checksum.

| File Path | Category | Exact Byte Length | SHA-256 Digest (`crypto.createHash('sha256')`) | Supplementary FNV-1a Checksum |
| :--- | :--- | ---: | :--- | :--- |
| `AGENT_OPERATING_MANUAL.md` | `REQUIRED_MARKDOWN` | `4999` | `6af5461eba2cb8c37844c3a854f87512ed3f8690efda8e6be4c7b9a2fa3f129c` | `fnv1a64:b2fe6d6c8fcd3c9b` |
| `GOAL.md` | `REQUIRED_MARKDOWN` | `3005` | `e69d0f8d8cb25eeab4beee148581b37f9bc411e05767db160483761465cd747a` | `fnv1a64:5ffcdc0675bb0099` |
| `ACCEPTANCE_CRITERIA.md` | `REQUIRED_MARKDOWN` | `4854` | `053ae00efc5e3c524b2440874bc2658d0144facba1e741cbf3c252d3fb1cde23` | `fnv1a64:d73f27b139012ef0` |
| `plugins/INTEGRATION_POLICY.md` | `REQUIRED_MARKDOWN` | `2425` | `af0dc3c36dd10e9412cc1d0d2883d10586513200f2551770a10c4a726d518548` | `fnv1a64:ee89d4970cac481c` |
| `swarm/AGENT_ROLES.md` | `REQUIRED_MARKDOWN` | `3448` | `76686fad6e0c0ccbf229fd04503477ad24b959e6105400e4839e0eeffa32ca2e` | `fnv1a64:151e005cd8e1d7d1` |
| `skills/source-integrity/SKILL.md` | `REQUIRED_MARKDOWN` | `2070` | `af13f9514e7e585485bbb3516139bca71a057a87f3376c5b13046783797f696a` | `fnv1a64:ab14008e7d5708ab` |
| `skills/n8n-workflow-audit/SKILL.md` | `REQUIRED_MARKDOWN` | `2156` | `0fdb072a7488065aff836d602e27e9d453728813d7650f94de9a903731285f18` | `fnv1a64:cbe0dd7f7a999986` |
| `skills/test-first-patching/SKILL.md` | `REQUIRED_MARKDOWN` | `2086` | `649bc9946922cb89729195b7cf8199e5848dd6ad8d3e9066e58e06768f0f0380` | `fnv1a64:6a9061e9005f5188` |
| `skills/independent-review/SKILL.md` | `REQUIRED_MARKDOWN` | `2308` | `f2e5c7a5a94e4e85934372a655d1fc0c52f71fa719e0fab9bef61daec444c225` | `fnv1a64:74c89c5193c784ac` |
| `src/utils/environmentVerifier.ts` | `VERIFIER_SOURCE` | `16388` | `b152133ccf09ae7361cc5a1962ff7c3ee9d66f313708b7a7c70f740a9851e614` | `fnv1a64:60c3c7b1d68fccc8` |
| `src/utils/environmentVerifier.test.ts` | `VERIFIER_SOURCE` | `4584` | `c6fe4a50a1cb5a93b9692644046577038d127ced315fd1399a00e929c00f663e` | `fnv1a64:0e6f92a23022567b` |

---

## 4. Exact Verification Commands, Complete Outputs, and Exit Codes

### 4.1 Unit Tests (`node --test src/utils/environmentVerifier.test.ts src/core/engine.test.ts`)

- **Command**: `node --test src/utils/environmentVerifier.test.ts src/core/engine.test.ts`
- **Numeric Exit Code**: `0`
- **Complete Verbatim Output**:

```text
TAP version 13
# Subtest: computeDeterministicDigest returns stable fnv1a64 hex digest for identical inputs
ok 1 - computeDeterministicDigest returns stable fnv1a64 hex digest for identical inputs
  ---
  duration_ms: 4.44759
  type: 'test'
  ...
# Subtest: evaluateGoalStatus computes milestone and overall gate statuses accurately
ok 2 - evaluateGoalStatus computes milestone and overall gate statuses accurately
  ---
  duration_ms: 0.5269
  type: 'test'
  ...
# Subtest: validateGoalDraft enforces required fields and measurable criteria
ok 3 - validateGoalDraft enforces required fields and measurable criteria
  ---
  duration_ms: 0.45939
  type: 'test'
  ...
# Subtest: validateSwarmPipeline validates default 4-role pipeline and catches self-handoffs
ok 4 - validateSwarmPipeline validates default 4-role pipeline and catches self-handoffs
  ---
  duration_ms: 0.804072
  type: 'test'
  ...
# Subtest: validatePluginManifest enforces local deterministic isolation and zero network calls
ok 5 - validatePluginManifest enforces local deterministic isolation and zero network calls
  ---
  duration_ms: 0.806969
  type: 'test'
  ...
# Subtest: runIsolationAndHonestyAudit passes on DEFAULT_ARGON_PACK and detects violations
ok 6 - runIsolationAndHonestyAudit passes on DEFAULT_ARGON_PACK and detects violations
  ---
  duration_ms: 62.090617
  type: 'test'
  ...
# Subtest: computeSha256Hex matches Node.js crypto.createHash("sha256") bit-for-bit
ok 7 - computeSha256Hex matches Node.js crypto.createHash("sha256") bit-for-bit
  ---
  duration_ms: 8.688963
  type: 'test'
  ...
# Subtest: all 9 required Markdown files and 2 verifier source files exist on disk with valid SHA-256 digests
ok 8 - all 9 required Markdown files and 2 verifier source files exist on disk with valid SHA-256 digests
  ---
  duration_ms: 93.816123
  type: 'test'
  ...
# Subtest: verifyMarkdownFileContent detects missing files and deliberately invalid sample content
ok 9 - verifyMarkdownFileContent detects missing files and deliberately invalid sample content
  ---
  duration_ms: 1.242331
  type: 'test'
  ...
# Subtest: verifyWorkspaceFilesMap flags incomplete workspace when a required file is omitted
ok 10 - verifyWorkspaceFilesMap flags incomplete workspace when a required file is omitted
  ---
  duration_ms: 0.286234
  type: 'test'
  ...
# Subtest: CAPABILITY_CLASSIFICATION_REGISTRY explicitly covers executable, instruction-based, and deferred categories
ok 11 - CAPABILITY_CLASSIFICATION_REGISTRY explicitly covers executable, instruction-based, and deferred categories
  ---
  duration_ms: 0.41495
  type: 'test'
  ...
1..11
# tests 11
# suites 0
# pass 11
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 653.57196
```

### 4.2 TypeScript Checking / Linting (`npm run lint`)

- **Command**: `npm run lint` (`tsc --noEmit`)
- **Numeric Exit Code**: `0`
- **Complete Verbatim Output**:

```text
> react-example@0.0.0 lint
> tsc --noEmit
```

### 4.3 Production Build (`npm run build`)

- **Command**: `npm run build` (`vite build`)
- **Numeric Exit Code**: `0`
- **Complete Verbatim Output**:

```text
> react-example@0.0.0 build
> vite build

(!) Your Vite config uses features that are unsupported by `configLoader: 'native'`, which is planned to become the default in a future major version of Vite:
  - `__dirname` (vite.config.ts:11:27). Use `import.meta.dirname` instead
Set `VITE_CONFIG_NATIVE_IGNORE_WARNING=true` to suppress this warning.
vite v8.3.4 building client environment for production...
transforming...
✓ 35 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                   1.02 kB │ gzip:   0.44 kB
dist/assets/index-Chb24Dtq.css   22.55 kB │ gzip:   5.11 kB
dist/assets/index-CUB6bPgg.js   558.10 kB │ gzip: 160.22 kB
[plugin builtin:vite-reporter] 
(!) Some chunks are larger than 500 kB after minification. Consider:
- Using dynamic import() to code-split the application
- Use build.rolldownOptions.output.codeSplitting to improve chunking: https://rolldown.rs/reference/OutputOptions.codeSplitting
- Adjust chunk size limit for this warning via build.chunkSizeWarningLimit.
✓ built in 500ms
```

---

## 5. Actual Test and Build Warnings or Failures Encountered

1. **Initial Test Run Failure (Resolved)**:
   - On the first execution of `node --test src/utils/environmentVerifier.test.ts`, subtest #8 failed (`Expected values to be strictly equal: 8 !== 9`).
   - **Root Cause**: `plugins/INTEGRATION_POLICY.md` included the literal substring `BEGIN PRIVATE KEY` when listing examples of prohibited tokens, which triggered the overly broad `/BEGIN\s+PRIVATE\s+KEY/i` regex in `environmentVerifier.ts`.
   - **Fix Applied**: Refined the PEM private-key detector regex in `src/utils/environmentVerifier.ts` and `src/core/engine.ts` to match actual PEM headers (`/-{3,}BEGIN\s+[A-Z\s]*PRIVATE\s+KEY-{3,}/i`) and updated the prose description in `plugins/INTEGRATION_POLICY.md`. Re-running `node --test` passed `11 / 11` tests (`exit code 0`).
2. **Production Build Warnings (Non-Fatal, Exit Code `0`)**:
   - Vite 8 emitted a deprecation notice regarding `__dirname` in the template `vite.config.ts` (`Use import.meta.dirname instead`).
   - Vite emitted a bundle size advisory (`dist/assets/index-CUB6bPgg.js 558.10 kB > 500 kB`) because React 19, Tailwind, and the bundled raw Markdown files are compiled into a single entry chunk.

---

## 6. Confirmed Browser-Test Evidence

Verified using headless Chromium via `playwright-cli` against `http://localhost:3000`:

- **Command Executed**:
  ```bash
  trap 'playwright-cli close' EXIT
  playwright-cli open --browser=chromium http://localhost:3000 && \
    playwright-cli resize 1440 900 && \
    playwright-cli run-code 'async (page) => {
      const heading = page.getByRole("heading", { name: /02\. Required 9-File Workspace Markdown Inspector/i });
      await heading.scrollIntoViewIfNeeded();
      await page.screenshot({ path: ".playwright-cli/r3-inspector.png" });
      await page.getByRole("button", { name: "Test Deliberately Invalid Sample" }).click();
      await page.screenshot({ path: ".playwright-cli/r3-invalid-sample.png" });
      await page.getByRole("button", { name: "Restore Actual On-Disk File" }).click();
    }' && \
    playwright-cli console && \
    playwright-cli requests && \
    playwright-cli snapshot
  ```
- **Numeric Exit Code**: `0`
- **Confirmed Artifacts**:
  - `.playwright-cli/r3-inspector.png`: Confirms the 9-File Workspace Markdown Inspector table renders all 9 required paths (`PRESENT`), their exact byte lengths (`4999`, `3005`, `4854`, `2425`, `3448`, `2070`, `2156`, `2086`, `2308`), primary 64-character SHA-256 digests, and supplementary `fnv1a64` checksums.
  - `.playwright-cli/r3-invalid-sample.png`: Confirms clicking `"Test Deliberately Invalid Sample"` triggers immediate failure detection in the inspector.
  - `.playwright-cli/r2-auditor-flagged.png`: Confirms the 9-rule Safety & Isolation Auditor flags prohibited external endpoints, restricted sibling project names, and false native-feature claims.
  - `.playwright-cli/page-2026-10-18T03-03-36-704Z.yml`: Accessibility tree snapshot confirming all 9 required Markdown rows and the 3-tier Capability Classification table (`EXECUTABLE_CAPABILITY`, `INSTRUCTION_BASED_APPROXIMATION`, `DEFERRED_CAPABILITY`) are rendered in the DOM.

---

## 7. Implemented Capabilities vs. Approximations and Deferred Capabilities

| Capability | Classification | Reality & Verification Boundary |
| :--- | :--- | :--- |
| **SHA-256 File & Content Verification** | `EXECUTABLE_CAPABILITY` | Implemented in `src/utils/environmentVerifier.ts` via Node.js `crypto.createHash('sha256')` over exact file buffers and FIPS 180-4 UTF-8 byte hashing in browser code. |
| **Offline Required-File & Isolation Verifier** | `EXECUTABLE_CAPABILITY` | Deterministically checks file presence, byte counts, heading counts, honesty disclaimers, and isolation rules (`node --test`). |
| **Local 9-File Markdown Inspector UI** | `EXECUTABLE_CAPABILITY` | Bundled via Vite `?raw` imports in `src/components/MarkdownInspectorPanel.tsx`; inspects actual workspace Markdown content offline. |
| **Skills (`skills/*/SKILL.md`)** | `INSTRUCTION_BASED_APPROXIMATION` | Workspace Markdown documents read during agent turns; not background daemons or native platform plugins. |
| **n8n Workflow Audit Skill (`skills/n8n-workflow-audit/SKILL.md`)** | `INSTRUCTION_BASED_APPROXIMATION` | Static human/agent review checklist only. Explicitly documented as **NOT** an executable n8n workflow analyzer or repair tool. |
| **Agent Swarm (`swarm/AGENT_ROLES.md`)** | `INSTRUCTION_BASED_APPROXIMATION` | Sequential role-switching protocol (`Architect -> Implementer -> Critic -> Auditor`) within a single-agent turn; not concurrent multi-container agents. |
| **Goal Mode (`GOAL.md`, `ACCEPTANCE_CRITERIA.md`)** | `INSTRUCTION_BASED_APPROXIMATION` | Milestone-gated objective specifications evaluated locally; does not execute unprompted background turns. |
| **Concurrent Multi-Process Agent Clusters** | `DEFERRED_CAPABILITY` | Not natively supported in a single AI Studio applet turn; deferred. |
| **Executable n8n Graph Parser / Repair Engine** | `DEFERRED_CAPABILITY` | Out of scope and deferred to preserve strict workspace isolation. |

---

## 8. Remaining Risks and Limitations

1. **Browser Sandbox vs. Direct Filesystem Access**: Because browsers cannot arbitrarily read local OS filesystem paths at runtime without a backend or file-picker upload, the browser UI loads the nine required Markdown files via Vite compile-time `?raw` imports, while direct disk-buffer verification (`fs.readFileSync` + `crypto.createHash('sha256')`) is performed by Node.js in `verifyOnDiskWorkspaceWithNodeCrypto()`.
2. **Instruction-Based Enforcement Limit**: Markdown skills (`skills/*/SKILL.md`) and role boundaries (`swarm/AGENT_ROLES.md`) guide agent behavior only when read and followed; they are not kernel-enforced OS sandboxes.
3. **Regex-Based Static Isolation Scanning**: The offline isolation verifier uses deterministic pattern matching to catch restricted project names, external API endpoints, and secret prefixes, which is effective for text/JSON bundles but is not a full AST taint analyzer.
4. **No Production Readiness Claim**: Passing local unit tests and headless browser checks verifies the local configuration pack only and does not constitute production readiness for external systems.

---

## 9. Acceptance Criteria Evaluation Summary

| Criterion ID | Acceptance Requirement | Verdict | Evidence |
| :--- | :--- | :--- | :--- |
| **AC-01** | All 9 required Markdown files and 2 verifier source files exist on disk | **PASS** | Section 1 & Section 2 (`11 / 11` files present on disk) |
| **AC-02** | Genuine SHA-256 verification from exact file bytes; FNV-1a retained only as supplementary checksum | **PASS** | Section 3 & `src/utils/environmentVerifier.ts` (`crypto.createHash('sha256')`) |
| **AC-03** | Working local inspector for all nine required Markdown files | **PASS** | `src/components/MarkdownInspectorPanel.tsx` & `.playwright-cli/r3-inspector.png` |
| **AC-04** | Deterministic offline verification tests including detection of deliberately invalid sample content | **PASS** | `node --test` (`11 / 11` passed, exit code `0`, subtest #9 tests invalid samples) |
| **AC-05** | Explicit classification of executable capabilities, instruction-based approximations, and deferred capabilities | **PASS** | `AGENT_OPERATING_MANUAL.md` Section 2 & `CAPABILITY_CLASSIFICATION_REGISTRY` |
| **AC-06** | External-service and sibling-project isolation in verifier and tests | **PASS** | Zero external network requests; `R-01`..`R-09` isolation checks pass |
| **AC-07** | Honest documentation of single-agent vs. multi-agent execution boundary | **PASS** | `AGENT_OPERATING_MANUAL.md` Section 3 & `swarm/AGENT_ROLES.md` Section 1 |
| **AC-08** | Honest documentation that a checklist is not an executable n8n workflow analyzer | **PASS** | `skills/n8n-workflow-audit/SKILL.md` Section 1 disclaimer |
| **AC-09** | Real test, lint, and build commands executed with complete outputs and exit codes recorded | **PASS** | Section 4 (`node --test` -> `0`, `npm run lint` -> `0`, `npm run build` -> `0`) |
