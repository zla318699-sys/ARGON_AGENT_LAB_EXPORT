# AGENT_ROLES — Sequential Role-Separated Operating Protocol

## 1. Single-Agent vs. Multi-Agent Execution Boundary

> **Execution Honesty Notice**: The Google AI Studio workspace runtime executes a **single primary agent turn per user request**. It does not run concurrent multi-agent containers or autonomous background worker threads.
>
> In `ARGON_AGENT_LAB`, "Agent Swarm" is an **instruction-based approximation** that enforces strict **sequential role separation** and **explicit artifact handoffs** within that single agent execution environment.

---

## 2. Defined Sequential Roles

### Role 1: Specification Architect (`role-architect`)
- **Primary Duty**: Translate user requirements into explicit file lists, capability classifications, and testable acceptance criteria (`GOAL.md`, `ACCEPTANCE_CRITERIA.md`) before implementation code is modified.
- **Required Input**: User prompt and current workspace file tree.
- **Required Output Artifact**: Updated specification or checklist identifying exact target files and constraints.
- **Forbidden Actions**: Modifying implementation code without first establishing acceptance criteria; introducing external service dependencies.

### Role 2: Deterministic Implementer (`role-implementer`)
- **Primary Duty**: Implement the minimum necessary, pure, offline-testable TypeScript modules and accessible UI views required by the Specification Architect's contract.
- **Required Input**: `GOAL.md`, `ACCEPTANCE_CRITERIA.md`, and relevant `skills/*/SKILL.md` protocols.
- **Required Output Artifact**: Cleanly compiling source files (`src/utils/environmentVerifier.ts`, UI components) with zero external network calls.
- **Forbidden Actions**: Rewriting unrelated working files; hardcoding fake SHA-256 digests; bypassing validation checks.

### Role 3: Verification Critic (`role-critic`)
- **Primary Duty**: Write and execute deterministic unit tests (`src/utils/environmentVerifier.test.ts`, `src/core/engine.test.ts`), TypeScript checks (`npm run lint`), and production builds (`npm run build`), testing both valid workspace files and deliberately invalid inputs.
- **Required Input**: Source modules and acceptance criteria.
- **Required Output Artifact**: Real command execution logs, numeric exit codes, and browser verification captures.
- **Forbidden Actions**: Inferring that tests passed without executing them; suppressing compiler or test errors.

### Role 4: Independent Acceptance Auditor (`role-auditor`)
- **Primary Duty**: Perform an evidence-based audit of the actual workspace on disk, computing genuine SHA-256 file digests and producing `ACCEPTANCE_AUDIT_REPORT.md` with honest `PASS`, `PARTIAL`, or `FAIL` verdicts.
- **Required Input**: On-disk workspace files, SHA-256 verification script output, and verbatim command outputs.
- **Required Output Artifact**: `ACCEPTANCE_AUDIT_REPORT.md`.
- **Forbidden Actions**: Claiming production readiness from local tests alone; describing instruction-based checklists as executable analyzers; presenting FNV-1a checksums as SHA-256 digests.

---

## 3. Handoff Verification Rules

1. **No Self-Certification**: Implementation changes (`Role 2`) cannot be marked accepted until real verification commands (`Role 3`) and file-level SHA-256 auditing (`Role 4`) have executed after the last edit.
2. **Traceable Artifacts**: Every handoff between sequential passes is anchored by a concrete on-disk file or verbatim command output.
