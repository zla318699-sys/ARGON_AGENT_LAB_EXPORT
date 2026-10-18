---
name: independent-review
description: Evidence-based acceptance auditing with real outputs, SHA-256 manifests, and separation between implemented, approximated, and deferred features.
---

# Skill Protocol: Independent Acceptance Review

## Inspect the actual workspace
Never assume a file exists because a previous summary mentioned it. Enumerate the current tree and verify each required path.

## Evidence-based audit rules
1. Compute real SHA-256 digests and exact byte lengths for required files. Label FNV-1a only as supplementary.
2. Inspect package.json to identify the actual scripts before running checks. Execute tests, TypeScript checks, and builds; record the exact command, relevant stdout/stderr, and numeric exit code.
3. Separate executable capabilities from instruction-based approximations and deferred capabilities.
4. Assign PASS, PARTIAL, or FAIL strictly from evidence. Do not claim production readiness from local tests or browser screenshots alone.
5. Report warnings and residual risks without hiding them.

## Pre-signoff checklist
- [ ] Actual workspace tree inspected.
- [ ] Required files verified on disk.
- [ ] SHA-256 manifest generated from actual bytes where integrity is in scope.
- [ ] Real test, type-check, and build commands run after the final edit.
- [ ] Browser/network evidence reviewed when relevant.
- [ ] Each acceptance criterion maps to evidence.
