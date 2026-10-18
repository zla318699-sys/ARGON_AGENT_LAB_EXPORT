# ARGON_AGENT_LAB — Independent Review Bundle Index (`README_REVIEW.md`)

## 1. Purpose of This Bundle

This package (`ARGON_AGENT_LAB_REVIEW_BUNDLE/`) was collected for independent external review of the `ARGON_AGENT_LAB` project. It provides byte-for-byte copies of all on-disk source modules, tests, configuration files, required Markdown documentation, fresh offline verification command logs, and cryptographic SHA-256 integrity manifests without modifying any original workspace file.

> **Scope & Non-Endorsement Notice**: Collecting and packaging these files does **not** validate the entire project, does **not** prove production readiness, and does **not** make a new acceptance decision on the project's behalf.

---

## 2. Summary of Included Files

### A. `source/` (20 / 20 Original Files Collected Byte-for-Byte)
- `source/src/core/engine.ts` (`14,748` bytes)
- `source/src/core/engine.test.ts` (`4,712` bytes)
- `source/src/core/defaultPack.ts` (`15,842` bytes)
- `source/src/core/packTypes.ts` (`2,423` bytes)
- `source/src/utils/environmentVerifier.ts` (`16,388` bytes)
- `source/src/utils/environmentVerifier.test.ts` (`4,584` bytes)
- `source/src/App.tsx` (`9,778` bytes)
- `source/src/components/MarkdownInspectorPanel.tsx` (`11,393` bytes)
- `source/src/components/GoalModeSection.tsx` (`15,955` bytes)
- `source/src/components/SafetyAuditorSection.tsx` (`7,358` bytes)
- `source/src/components/SwarmSection.tsx` (`8,886` bytes)
- `source/src/components/SkillsPluginsSection.tsx` (`10,016` bytes)
- `source/src/components/OverviewSection.tsx` (`11,212` bytes)
- `source/src/main.tsx` (`159` bytes)
- `source/src/index.css` (`504` bytes)
- `source/package.json` (`887` bytes)
- `source/tsconfig.json` (`538` bytes)
- `source/vite.config.ts` (`705` bytes)
- `source/metadata.json` (`292` bytes)
- `source/index.html` (`926` bytes)

### B. `documentation/` (11 / 11 Original Files Collected Byte-for-Byte)
- `documentation/ACCEPTANCE_AUDIT_REPORT.md` (`18,668` bytes)
- `documentation/AGENT_OPERATING_MANUAL.md` (`4,999` bytes)
- `documentation/GOAL.md` (`3,005` bytes)
- `documentation/ACCEPTANCE_CRITERIA.md` (`4,854` bytes)
- `documentation/ARGON_AGENT_LAB_PACK.md` (`3,212` bytes)
- `documentation/plugins/INTEGRATION_POLICY.md` (`2,425` bytes)
- `documentation/swarm/AGENT_ROLES.md` (`3,448` bytes)
- `documentation/skills/source-integrity/SKILL.md` (`2,070` bytes)
- `documentation/skills/n8n-workflow-audit/SKILL.md` (`2,156` bytes)
- `documentation/skills/test-first-patching/SKILL.md` (`2,086` bytes)
- `documentation/skills/independent-review/SKILL.md` (`2,308` bytes)

### C. `test-evidence/` (5 Evidence Files — Explicitly Distinguishing New Runs from Unavailable Historical Artifacts)
- `test-evidence/new-run-engine-unit-tests.log` — Complete output and exit code (`0`) of a new execution of `node --test src/core/engine.test.ts`.
- `test-evidence/new-run-all-unit-tests.log` — Complete output and exit code (`0`) of a new execution of `node --test src/utils/environmentVerifier.test.ts src/core/engine.test.ts`.
- `test-evidence/new-run-typescript-lint.log` — Complete output and exit code (`0`) of a new execution of `npm run lint` (`tsc --noEmit`).
- `test-evidence/new-run-production-build.log` — Complete output and exit code (`0`) of a new execution of `npm run build` (`vite build`).
- `test-evidence/unavailable-historical-artifacts.json` — Structured record of historical artifacts referenced in `ACCEPTANCE_AUDIT_REPORT.md` that were not present on disk at collection time.

### D. `integrity/` (2 Integrity Verification Files)
- `integrity/MANIFEST.json` — Machine-readable manifest mapping all 31 original source/documentation files and 6 generated review-bundle files, with byte lengths, original-file SHA-256 digests, exported-file SHA-256 digests, and byte-for-byte match verification results.
- `integrity/SHA256SUMS.txt` — Standard SHA-256 checksum listing (`<sha256>  <bundle-relative-path>`) for every file in `ARGON_AGENT_LAB_REVIEW_BUNDLE/` except `integrity/SHA256SUMS.txt` itself.

---

## 3. Manifest of Missing or Unavailable Artifacts

1. **Required Source Files (`source/`)**: **0 missing** (`20 / 20` present on disk and copied byte-for-byte).
2. **Required Documentation Files (`documentation/`)**: **0 missing** (`11 / 11` present on disk and copied byte-for-byte).
3. **Unavailable Historical Command Logs & Browser Captures**:
   - During the previous audit turn, terminal outputs from `node --test`, `npm run lint`, and `npm run build` were transcribed into `ACCEPTANCE_AUDIT_REPORT.md` rather than written to standalone `.log` files on disk.
   - The ephemeral, gitignored `.playwright-cli/` directory containing the 10 screenshots (`.playwright-cli/r1-desktop.png`, `r1-mobile.png`, `r1-auditor.png`, `r2-desktop.png`, `r2-mobile.png`, `r2-auditor-flagged.png`, `r2-goal-mode.png`, `r2-swarm-fault.png`, `r3-inspector.png`, `r3-invalid-sample.png`) and 5 DOM snapshots (`.playwright-cli/page-*.yml`) was cleared when the container reset (`2026-10-18T10:21Z`) prior to this review-bundle export task.
   - In strict compliance with preservation rules, those missing `.playwright-cli/` files were **not** fabricated or silently re-generated as fake historical artifacts.

---

## 4. Exact Commands Executed During This Review-Bundle Task

All commands below were inspected prior to execution to confirm zero external network calls:

| Command Executed During Bundle Preparation | Purpose | Numeric Exit Code | Output Location in Bundle |
| :--- | :--- | ---: | :--- |
| `node --test src/core/engine.test.ts` | Run core engine unit test suite (`6` tests) | `0` | `test-evidence/new-run-engine-unit-tests.log` |
| `node --test src/utils/environmentVerifier.test.ts src/core/engine.test.ts` | Run combined verifier & engine offline test suite (`11` tests) | `0` | `test-evidence/new-run-all-unit-tests.log` |
| `npm run lint` (`tsc --noEmit`) | Run TypeScript compiler type check | `0` | `test-evidence/new-run-typescript-lint.log` |
| `npm run build` (`vite build`) | Run Vite production build | `0` | `test-evidence/new-run-production-build.log` |

---

## 5. Support for Existing Audit Report Claims

- **Directly Substantiated by Included Files & Fresh Logs**:
  - **File Presence, Exact Byte Lengths, and SHA-256 Hashes**: All 9 required Markdown files and 2 verifier source files match the exact byte lengths and 64-character SHA-256 digests listed in Section 3 of `ACCEPTANCE_AUDIT_REPORT.md`.
  - **Offline Unit Tests, TypeScript Check, and Production Build**: The fresh executions in `test-evidence/new-run-*.log` reproduce the exact `11 / 11` passing unit tests (`exit code 0`), clean `tsc --noEmit` check (`exit code 0`), and `vite build` output (`exit code 0`, including the same Vite 8 `__dirname` and chunk-size advisories).
  - **Capability Classifications & Honesty Disclaimers**: Directly inspectable in `documentation/AGENT_OPERATING_MANUAL.md`, `documentation/swarm/AGENT_ROLES.md`, `documentation/skills/n8n-workflow-audit/SKILL.md`, and `source/src/utils/environmentVerifier.ts`.
- **Not Substantiated by On-Disk Files in This Bundle**:
  - **Historical `.playwright-cli/` Captures**: Because `.playwright-cli/` was not present on disk when this bundle was collected, the reviewer cannot inspect the historical PNG screenshots or YAML snapshots cited in Section 6 of `ACCEPTANCE_AUDIT_REPORT.md` from this bundle alone without running a live browser session against the included source code.

---

## 6. Known Limitations for Independent Reviewer Investigation

1. **Compile-Time `?raw` Markdown Bundling in Browser UI**: The browser application (`src/components/MarkdownInspectorPanel.tsx`) loads the 9 required Markdown files via Vite `?raw` imports at build time, while direct filesystem byte reading (`fs.readFileSync` + `crypto.createHash('sha256')`) only runs in Node.js (`verifyOnDiskWorkspaceWithNodeCrypto`).
2. **Instruction-Based Protocols vs. Runtime Enforcement**: Skills (`skills/*/SKILL.md`), sequential Swarm roles (`swarm/AGENT_ROLES.md`), and Goal Mode checklists are instruction-based operating protocols for a single-turn agent, not OS-enforced multi-container sandboxes.
3. **Static Checklist Scope of `n8n-workflow-audit`**: `skills/n8n-workflow-audit/SKILL.md` is a static human/agent review checklist and provides no executable n8n workflow parsing or graph validation.
4. **Pattern-Based Static Isolation Scanning**: `src/utils/environmentVerifier.ts` and `src/core/engine.ts` rely on regular-expression matching to detect prohibited URLs, project names, and secret tokens rather than full AST data-flow analysis.
