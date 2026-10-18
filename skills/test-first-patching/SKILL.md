---
name: test-first-patching
description: Protocol for writing deterministic offline unit tests before or alongside minimal code changes, including negative test cases for invalid inputs.
---

# Skill Protocol: Test-First Patching (`test-first-patching`)

## 1. Purpose & Classification

- **Capability Classification**: Instruction-Based Engineering Discipline backed by Executable Node.js Unit Tests (`node --test`).
- **Scope**: Applies to all verification utilities (`src/utils/environmentVerifier.ts`, `src/core/engine.ts`) and state transitions in `ARGON_AGENT_LAB`.

---

## 2. Core Operating Rules

1. **Decouple Pure Verification Logic from UI**:
   - Place file/content verification, SHA-256 digest calculation, and isolation rule checking in standalone TypeScript modules (`src/utils/environmentVerifier.ts`, `src/core/engine.ts`) that execute deterministically in Node.js without requiring a DOM or network connection.
2. **Test Both Valid Baseline and Deliberately Invalid Samples**:
   - Every test suite (`*.test.ts`) must verify at least:
     - **Positive Baseline**: The actual workspace files and default configuration pack pass all structural and isolation checks.
     - **Negative / Invalid Samples**: Deliberately constructed invalid inputs (missing required files, missing headings, forbidden external API URLs, restricted sibling project references, false native-capability claims, or mismatched SHA-256 hashes) are deterministically detected and rejected.
3. **Native Node Test Execution**:
   - Execute tests using Node's built-in test runner (`node --test`) with `node:assert/strict`.
   - Record the exact command, complete TAP output, and numeric exit code (`0` for pass, non-zero for failure).

---

## 3. Verification Checklist

- [ ] Pure logic is imported and tested directly in `*.test.ts` using explicit `.ts` extensions.
- [ ] Tests run completely offline with zero external network calls.
- [ ] Negative test cases prove that invalid sample content causes specific rule failures.
- [ ] `node --test` exits with code `0` after the final code edit.
