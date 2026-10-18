# AGENT_OPERATING_MANUAL — ARGON_AGENT_LAB

## 1. Purpose and Operating Scope

`ARGON_AGENT_LAB` is an isolated, offline-verifiable workspace configuration and verification pack. It reproduces useful working disciplines inspired by Kimi Work's **Plugins**, **Skills**, **Agent Swarm**, and **Goal Mode** for use with **Gemini 4 Argon** (`models/gemini-4-argon`) in Google AI Studio when that model is confirmed by the host environment.

This manual governs how an agent or engineer operates inside `ARGON_AGENT_LAB`. Every rule in this manual prioritizes verifiable local evidence over simulated or overstated capability claims.

---

## 2. Classification of Capabilities

To prevent ambiguity between real executable code and documentation guidance, every capability in `ARGON_AGENT_LAB` is classified into one of three explicit tiers:

### Tier A — Executable Capabilities (Implemented in Local Code)

- **Genuine SHA-256 File & Payload Hashing**: Implemented via Node.js `crypto.createHash('sha256')` in `src/utils/environmentVerifier.ts` (for Node CLI / test runner verification of actual disk bytes) and Web Crypto `crypto.subtle.digest('SHA-256', ...)` in the browser inspector. FNV-1a 64-bit (`fnv1a64`) is retained strictly as an explicitly labeled supplementary checksum.
- **Deterministic Environment & Content Verifier**: `src/utils/environmentVerifier.ts` validates required workspace Markdown files, checks required structural headings, detects prohibited external endpoints or restricted project references, and flags false native-feature claims.
- **Automated Offline Unit Tests**: `src/utils/environmentVerifier.test.ts` and `src/core/engine.test.ts` run via Node's native test runner (`node --test`) with zero network calls, testing both valid workspace files and deliberately invalid sample content.
- **Interactive Local Markdown & Pack Inspector**: The browser UI loads and inspects all nine required Markdown files (`?raw` bundled directly from the workspace files on disk), displays their byte lengths, supplementary FNV-1a checksums, and Web Crypto SHA-256 digests, and evaluates isolation and structural rules locally.

### Tier B — Instruction-Based Approximations (Prompt & Workflow Protocols)

- **Skills (`skills/*/SKILL.md`)**: Markdown instruction files read on demand. They guide agent reasoning and review checklists; they are **not** self-executing background binaries.
- **n8n Workflow Audit Checklist (`skills/n8n-workflow-audit/SKILL.md`)**: A structured static review checklist for reasoning about workflow JSON topologies. **It is an instruction-based checklist, NOT an executable n8n workflow analyzer, parser, or runtime validator.**
- **Agent Swarm (`swarm/AGENT_ROLES.md`)**: A sequential role-separation protocol (`Architect` -> `Implementer` -> `Tester` -> `Independent Reviewer`) executed within a single agent session.
- **Goal Mode (`GOAL.md`, `ACCEPTANCE_CRITERIA.md`)**: Milestone-gated objective tracking where progression is gated by explicit acceptance criteria and verified command outputs.

### Tier C — Deferred Capabilities (Out of Scope / Not Implemented)

- **Concurrent Multi-Process Agent Clusters**: True parallel execution of multiple independent LLM processes with live inter-process message buses is not supported natively in a single AI Studio applet turn and is deferred.
- **Executable n8n Graph Analyzer / Repair Engine**: Programmatic parsing, execution, or patching of external n8n workflows (including any AI Learning OS workflows) is strictly out of scope and deferred.
- **Live External Integrations**: Calling external APIs (WhatsApp, Meta, n8n, OpenAI, Gemini APIs) or managing live credentials is prohibited in this isolated lab.

---

## 3. Single-Agent vs. Multi-Agent Execution Boundary

Google AI Studio operates a **single primary agent execution loop per turn**. It does not spawn concurrent background sub-agents on separate containers during a standard workspace turn.

Accordingly, `ARGON_AGENT_LAB` enforces the following boundary:
1. **Sequential Role Switching**: When applying `swarm/AGENT_ROLES.md`, the single active agent adopts one role at a time in sequence (`Specification -> Implementation -> Verification -> Independent Audit`).
2. **Explicit Artifact Handoffs**: Each role pass must leave behind a concrete, inspectable workspace artifact (such as a file diff, a unit test output, or an audit report) rather than simulated dialogue between fictional agents.
3. **No Fabricated Swarm Telemetry**: Neither the documentation nor the UI may claim that background agent threads are running asynchronously when the turn is idle.

---

## 4. Runtime Model Transparency Policy

- The target model for this operating pack is `models/gemini-4-argon` when confirmed by platform metadata.
- Client-side application code cannot read or switch the host platform's active LLM selection.
- Never claim that the selected runtime model has changed unless the platform explicitly confirms it in system metadata.
