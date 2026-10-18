---
name: source-integrity
description: Enforces minimal-diff preservation, genuine cryptographic SHA-256 byte verification, and non-fabrication of file hashes, byte lengths, and test outputs.
---

# Skill Protocol: Source Integrity

## Purpose and trigger
Apply before modifying existing files, verifying workspace completeness, or generating integrity reports. This is an instruction-based protocol supported by local verification code, not an autonomous background service.

## Mandatory rules
1. Compute SHA-256 from actual file bytes using Node.js crypto or Web Crypto. Never hardcode, guess, truncate, or fabricate a digest.
2. Label FNV-1a only as a supplementary non-cryptographic checksum; it is not a substitute for SHA-256.
3. Inspect existing files and the current diff before edits. Preserve working logic and tests unless a change is required for a verified defect or explicit acceptance criterion.
4. An edit invalidates previously recorded byte lengths and hashes for that file. Recompute them and rerun relevant checks after the last edit.

## Verification checklist
- [ ] Every reported file path exists on disk.
- [ ] Byte lengths match actual UTF-8 bytes or filesystem metadata.
- [ ] SHA-256 values are 64-character lowercase hex strings computed from actual bytes.
- [ ] FNV-1a is explicitly labeled supplementary.
- [ ] Reports use actual command output, not summaries from memory.
