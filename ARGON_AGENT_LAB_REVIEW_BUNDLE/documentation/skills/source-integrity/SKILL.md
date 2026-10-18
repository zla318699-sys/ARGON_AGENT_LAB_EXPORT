---
name: source-integrity
description: Enforces minimal-diff preservation, genuine cryptographic SHA-256 byte verification, and non-fabrication of file hashes, byte lengths, and test outputs.
---

# Skill Protocol: Source Integrity (`source-integrity`)

## 1. Purpose & Classification

- **Capability Classification**: Instruction-Based Protocol backed by Executable Local Verification (`src/utils/environmentVerifier.ts`).
- **When to Apply**: Before modifying any existing file, when verifying workspace completeness, and when generating cryptographic digests for audit reports.

---

## 2. Mandatory Integrity Rules

1. **Genuine SHA-256 Over Exact File Bytes**:
   - Always compute SHA-256 digests from the actual bytes read from disk using Node.js `crypto.createHash('sha256')` (or Web Crypto `crypto.subtle.digest('SHA-256', ...)` for in-browser string/byte buffers).
   - Never hardcode, truncate, guess, or fabricate a SHA-256 digest.
   - If a supplementary non-cryptographic checksum (such as 64-bit FNV-1a `fnv1a64:...`) is also computed, label it explicitly as a **Supplementary FNV-1a Checksum** and never present it as a substitute for SHA-256.
2. **Minimal-Diff Preservation**:
   - Inspect existing files before making changes.
   - Preserve existing working application logic, components, and tests unless a change is directly required to fix a verified defect or satisfy an explicit acceptance criterion.
3. **Post-Edit Re-Verification**:
   - Any edit to a file invalidates previously recorded byte lengths and SHA-256 hashes for that file.
   - Always re-compute the SHA-256 manifest and re-run verification commands **after** the final file edit.

---

## 3. Verification Checklist

- [ ] Every reported file path actually exists on disk.
- [ ] Every reported byte length matches `Buffer.byteLength(content, 'utf8')` / `fs.statSync(path).size`.
- [ ] Every SHA-256 digest is a 64-character lowercase hexadecimal string computed via `crypto.createHash('sha256')`.
- [ ] FNV-1a 64-bit checksums, where shown, are explicitly labeled as supplementary.
