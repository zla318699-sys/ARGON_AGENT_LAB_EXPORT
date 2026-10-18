---
name: test-first-patching
description: Deterministic offline unit tests before or alongside minimal code changes, including negative tests for invalid input.
---

# Skill Protocol: Test-First Patching

## Keep verification logic deterministic
Put pure validation and state-transition logic in modules that can be tested without a DOM or network connection. Do not add external API calls to tests.

## Positive and negative coverage
For every relevant change, test:
- The expected valid baseline.
- Deliberately invalid inputs and the specific failure that should be detected.
- The regression condition that motivated the patch.

## Execution rules
- Inspect package.json and use the repository's real test runner and scripts. Do not assume a command exists.
- Run tests after the final edit; record the exact command and exit code (0 means the command succeeded).
- Run type-check/lint and build when the change could affect them.
- If any test fails, diagnose and fix the cause or report the blocker; never report success without evidence.

## Checklist
- [ ] Pure logic tested directly.
- [ ] Tests require no external network services.
- [ ] Negative tests identify the expected invalid condition.
- [ ] All relevant checks pass after the final edit.
