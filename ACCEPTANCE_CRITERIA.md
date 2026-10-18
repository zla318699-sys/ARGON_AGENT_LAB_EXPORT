# ACCEPTANCE_CRITERIA — ARGON_AGENT_LAB Verification Contract

## Overview

A release or audit pass of `ARGON_AGENT_LAB` is accepted only when every criterion below is verified using actual workspace files and real command executions. No criterion may be marked `PASS` based on simulated outputs or unverified assumptions.

---

## Criteria Matrix

### AC-01: Required Markdown & Verifier File Presence
- **Requirement**: All nine required Markdown files (`AGENT_OPERATING_MANUAL.md`, `GOAL.md`, `ACCEPTANCE_CRITERIA.md`, `plugins/INTEGRATION_POLICY.md`, `swarm/AGENT_ROLES.md`, `skills/source-integrity/SKILL.md`, `skills/n8n-workflow-audit/SKILL.md`, `skills/test-first-patching/SKILL.md`, `skills/independent-review/SKILL.md`) and both verifier modules (`src/utils/environmentVerifier.ts`, `src/utils/environmentVerifier.test.ts`) exist on disk with non-empty, substantive content.
- **Verification Method**: `verifyWorkspaceEnvironment()` in `src/utils/environmentVerifier.ts` and `node --test`.

### AC-02: Genuine SHA-256 Digest Computation
- **Requirement**: File integrity verification uses genuine SHA-256 computed from the exact bytes of each file via `crypto.createHash('sha256')` (and Web Crypto `SHA-256` in browser inspection). FNV-1a 64-bit (`fnv1a64`) is retained only as an explicitly labeled supplementary checksum and never presented as a substitute for SHA-256.
- **Verification Method**: Inspect `src/utils/environmentVerifier.ts` and verify computed 64-character hex SHA-256 digests against actual file bytes.

### AC-03: Working Local Inspector for All Nine Required Markdown Files
- **Requirement**: The local web application provides an interactive inspector that loads and displays the actual content, byte length, SHA-256 digest, supplementary FNV-1a checksum, and structural verification status of all nine required Markdown files.
- **Verification Method**: Browser inspection and DOM snapshot of the Required Markdown Inspector view.

### AC-04: Deterministic Offline Verification Tests (Valid & Invalid Samples)
- **Requirement**: Automated unit tests run offline via `node --test`, verifying both the valid workspace pack and the deterministic detection of deliberately invalid sample content (missing headings, forbidden external API URLs, restricted project names, false native-feature claims, and fabricated hashes).
- **Verification Method**: Execute `node --test src/utils/environmentVerifier.test.ts src/core/engine.test.ts` and record the exact exit code and TAP output.

### AC-05: Explicit Capability Classification
- **Requirement**: Documentation and UI explicitly classify capabilities into:
  1. **Executable Capabilities** (local verifier, SHA-256 hashing, unit tests, Markdown inspector),
  2. **Instruction-Based Approximations** (Markdown skills, role-separated sequential workflow protocols, milestone checklists), and
  3. **Deferred Capabilities** (concurrent multi-agent processes, executable n8n graph analyzers, external service connectors).
- **Verification Method**: Inspect `AGENT_OPERATING_MANUAL.md` Section 2 and the capability matrix in the application.

### AC-06: Strict External-Service & Sibling-Project Isolation
- **Requirement**: Zero network requests to external services (WhatsApp, Meta, n8n, OpenAI, Gemini APIs), zero live credentials, and zero access to restricted sibling projects or workflows across the application and its tests.
- **Verification Method**: Static content audit via `auditContentIsolation()` and browser network request verification (`playwright-cli requests`).

### AC-07: Honest Single-Agent vs. Multi-Agent Execution Boundary
- **Requirement**: Documentation (`AGENT_OPERATING_MANUAL.md`, `swarm/AGENT_ROLES.md`) explicitly states that the runtime executes a single agent turn at a time and that "Agent Swarm" is an instruction-based sequential role-switching and artifact-handoff protocol rather than concurrent background agents.
- **Verification Method**: Content check in `environmentVerifier.ts` and manual review of `swarm/AGENT_ROLES.md`.

### AC-08: Honest Distinction Between Checklist and Executable n8n Analyzer
- **Requirement**: `skills/n8n-workflow-audit/SKILL.md` and `AGENT_OPERATING_MANUAL.md` explicitly state that the n8n workflow audit skill is a static human/agent review checklist and **not** an executable n8n workflow analyzer or repair tool.
- **Verification Method**: Content check in `environmentVerifier.ts` and inspection of `skills/n8n-workflow-audit/SKILL.md`.

### AC-09: Real Build, Lint, and Test Execution Evidence
- **Requirement**: Unit tests, TypeScript type checking (`npm run lint`), and production build (`npm run build`) are actually executed, with verbatim outputs and numeric exit codes recorded in `ACCEPTANCE_AUDIT_REPORT.md`.
- **Verification Method**: Command execution logs in `ACCEPTANCE_AUDIT_REPORT.md`.
