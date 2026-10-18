# GOAL — ARGON_AGENT_LAB Objective Specification

## 1. Primary Objective

Establish and verify **ARGON_AGENT_LAB** as a self-contained, isolated agent operating environment and verification pack that reproduces the core organizational principles of Kimi Work's **Plugins**, **Skills**, **Agent Swarm**, and **Goal Mode** without external network calls, live secrets, or false claims about native Google AI Studio platform features.

---

## 2. Strict Isolation & Non-Goals

- **Workspace Containment**: Operate exclusively within the `ARGON_AGENT_LAB` project root.
- **No External Workflow Repair**: Do not open, import, reconstruct, modify, or repair any external workflow JSON.
- **No Sibling Project Access**: Do not access or modify restricted external projects.
- **Zero External Services**: Do not invoke external messaging, automation, webhook, or LLM endpoints from application code, verification scripts, or unit tests.
- **Minimal-Diff Preservation**: Preserve existing working application components and tests; modify or add only what is required to satisfy explicit acceptance criteria.

---

## 3. Milestone Gates & Rollback Checkpoints

### Gate M1 — Required Documentation Pack Completeness
- **Deliverable**: All nine required Markdown files exist on disk with substantive, internally consistent instructions:
  - `AGENT_OPERATING_MANUAL.md`
  - `GOAL.md`
  - `ACCEPTANCE_CRITERIA.md`
  - `plugins/INTEGRATION_POLICY.md`
  - `swarm/AGENT_ROLES.md`
  - `skills/source-integrity/SKILL.md`
  - `skills/n8n-workflow-audit/SKILL.md`
  - `skills/test-first-patching/SKILL.md`
  - `skills/independent-review/SKILL.md`
- **Verification Check**: Verified by `verifyWorkspaceEnvironment()` in `src/utils/environmentVerifier.ts`.
- **Rollback Checkpoint**: Remove any incomplete placeholder file and restore verified Markdown content.

### Gate M2 — Genuine Cryptographic SHA-256 & Offline Verification
- **Deliverable**: `src/utils/environmentVerifier.ts` and `src/utils/environmentVerifier.test.ts` computing real SHA-256 digests via Node.js `crypto.createHash('sha256')` over exact file bytes, while retaining FNV-1a 64-bit strictly as a labeled supplementary checksum.
- **Verification Check**: `node --test` passes all unit tests in `src/utils/environmentVerifier.test.ts` and `src/core/engine.test.ts`.
- **Rollback Checkpoint**: Revert `src/utils/` changes if `node --test` or `npm run lint` (`tsc --noEmit`) fails.

### Gate M3 — Local Markdown Inspector & Evidence-Based Acceptance Audit
- **Deliverable**: Working local inspector for all nine required Markdown files in the UI plus `ACCEPTANCE_AUDIT_REPORT.md` recording actual file tree, SHA-256 manifest, verbatim command outputs, exit codes, and criterion-by-criterion evaluation.
- **Verification Check**: Clean TypeScript check (`npm run lint`), production build (`npm run build`), and browser verification of the 9-file Markdown inspector.
- **Rollback Checkpoint**: Revert UI additions if build or browser rendering fails.
