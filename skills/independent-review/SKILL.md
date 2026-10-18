---
name: independent-review
description: Protocol for evidence-based acceptance auditing, requiring verbatim command outputs, genuine SHA-256 manifests, and strict separation between implemented, approximated, and deferred features.
---

# Skill Protocol: Independent Acceptance Review (`independent-review`)

## 1. Purpose & Classification

- **Capability Classification**: Instruction-Based Audit Protocol supported by Executable Verification Tooling (`src/utils/environmentVerifier.ts`).
- **Role Alignment**: Executed during the final `Independent Acceptance Auditor` pass defined in `swarm/AGENT_ROLES.md`.

---

## 2. Evidence-Based Audit Rules

1. **Inspect Actual Workspace State First**:
   - Never assume a file exists because a previous summary mentioned it.
   - Enumerate the actual directory tree on disk and verify each required path individually.
2. **Genuine Cryptographic Manifest**:
   - Compute real SHA-256 digests (`crypto.createHash('sha256')`) and exact byte lengths for every required Markdown file and verification module.
   - Keep FNV-1a (`fnv1a64`) clearly separated and labeled only as a supplementary checksum.
3. **Execute Real Commands and Record Verbatim Output**:
   - Inspect `package.json` to identify the real scripts (`npm run lint`, `npm run build`, and `node --test`).
   - Run each command in the shell and record its exact command line, complete stdout/stderr output, and numeric exit code.
4. **Honest Capability & Risk Reporting**:
   - Clearly separate **Executable Capabilities** (implemented in running code) from **Instruction-Based Approximations** (Markdown protocols/checklists) and **Deferred Capabilities**.
   - Never claim production readiness based solely on local unit tests or headless browser captures.
   - Assign `PASS`, `PARTIAL`, or `FAIL` to each acceptance criterion based strictly on verified evidence.

---

## 3. Pre-Signoff Checklist

- [ ] Exact workspace file tree recorded.
- [ ] Required-file completeness matrix (9 Markdown files + 2 verifier files) verified on disk.
- [ ] SHA-256 manifest generated from actual file bytes.
- [ ] Real unit test, lint (`tsc --noEmit`), and build (`vite build`) commands executed with exit codes recorded.
- [ ] Browser verification artifacts (screenshots/snapshots) verified on disk and inspected.
