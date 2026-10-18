import { computeDeterministicDigest } from '../core/engine.ts';

export const REQUIRED_MARKDOWN_PATHS = [
  'AGENT_OPERATING_MANUAL.md',
  'GOAL.md',
  'ACCEPTANCE_CRITERIA.md',
  'plugins/INTEGRATION_POLICY.md',
  'swarm/AGENT_ROLES.md',
  'skills/source-integrity/SKILL.md',
  'skills/n8n-workflow-audit/SKILL.md',
  'skills/test-first-patching/SKILL.md',
  'skills/independent-review/SKILL.md'
] as const;

export const REQUIRED_VERIFIER_PATHS = [
  'src/utils/environmentVerifier.ts',
  'src/utils/environmentVerifier.test.ts'
] as const;

export type RequiredMarkdownPath = (typeof REQUIRED_MARKDOWN_PATHS)[number];

export interface CapabilityClassificationItem {
  id: string;
  featureName: string;
  category:
    | 'EXECUTABLE_CAPABILITY'
    | 'INSTRUCTION_BASED_APPROXIMATION'
    | 'DEFERRED_CAPABILITY';
  summary: string;
  evidenceOrLocation: string;
}

export const CAPABILITY_CLASSIFICATION_REGISTRY: CapabilityClassificationItem[] = [
  {
    id: 'class-sha256',
    featureName: 'Cryptographic SHA-256 File & Content Verification',
    category: 'EXECUTABLE_CAPABILITY',
    summary:
      'Computes genuine 256-bit SHA-256 digests over exact UTF-8 file bytes via Node.js crypto.createHash("sha256") and standard FIPS 180-4 byte hashing.',
    evidenceOrLocation: 'src/utils/environmentVerifier.ts'
  },
  {
    id: 'class-env-verifier',
    featureName: 'Offline Required-File & Isolation Verifier',
    category: 'EXECUTABLE_CAPABILITY',
    summary:
      'Verifies presence, structural completeness, honesty disclaimers, and external-service isolation across all 9 required Markdown files.',
    evidenceOrLocation: 'src/utils/environmentVerifier.ts & src/utils/environmentVerifier.test.ts'
  },
  {
    id: 'class-md-inspector',
    featureName: 'Local 9-File Markdown Pack Inspector UI',
    category: 'EXECUTABLE_CAPABILITY',
    summary:
      'Loads all 9 workspace Markdown files into an interactive inspector displaying exact byte lengths, SHA-256 digests, supplementary FNV-1a checksums, and rule checks.',
    evidenceOrLocation: 'src/components/MarkdownInspectorPanel.tsx'
  },
  {
    id: 'class-skills',
    featureName: 'Domain Skill Protocols (skills/*/SKILL.md)',
    category: 'INSTRUCTION_BASED_APPROXIMATION',
    summary:
      'Structured Markdown operating instructions read on demand during agent turns; not self-executing binaries or native platform extensions.',
    evidenceOrLocation: 'skills/*/SKILL.md'
  },
  {
    id: 'class-n8n-checklist',
    featureName: 'n8n Workflow Static Review Checklist',
    category: 'INSTRUCTION_BASED_APPROXIMATION',
    summary:
      'A human/agent inspection checklist for reasoning about workflow JSON concepts; explicitly NOT an executable n8n workflow analyzer or repair engine.',
    evidenceOrLocation: 'skills/n8n-workflow-audit/SKILL.md'
  },
  {
    id: 'class-swarm-roles',
    featureName: 'Sequential Agent Swarm Role Separation',
    category: 'INSTRUCTION_BASED_APPROXIMATION',
    summary:
      'Approximates multi-agent discipline within a single-agent runtime via sequential role passes (Architect -> Implementer -> Critic -> Auditor) and artifact contracts.',
    evidenceOrLocation: 'swarm/AGENT_ROLES.md'
  },
  {
    id: 'class-goal-gates',
    featureName: 'Goal Mode Milestone & Acceptance Gating',
    category: 'INSTRUCTION_BASED_APPROXIMATION',
    summary:
      'Structured objective and acceptance criteria tracking backed by deterministic local state evaluation.',
    evidenceOrLocation: 'GOAL.md & ACCEPTANCE_CRITERIA.md'
  },
  {
    id: 'class-multi-process-swarm',
    featureName: 'Concurrent Multi-Container Sub-Agent Execution',
    category: 'DEFERRED_CAPABILITY',
    summary:
      'Spawning parallel background LLM processes is not natively supported in a single AI Studio applet turn and is deferred.',
    evidenceOrLocation: 'AGENT_OPERATING_MANUAL.md Section 2 (Tier C)'
  },
  {
    id: 'class-exec-n8n-analyzer',
    featureName: 'Executable n8n Graph Parser & Live Workflow Repair',
    category: 'DEFERRED_CAPABILITY',
    summary:
      'Automated n8n workflow execution, graph compilation, and external workflow repair are out of scope and deferred to preserve isolation.',
    evidenceOrLocation: 'skills/n8n-workflow-audit/SKILL.md Section 1'
  }
];

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);

function rotr(x: number, n: number): number {
  return (x >>> n) | (x << (32 - n));
}

/**
 * Genuine FIPS 180-4 SHA-256 implementation over exact byte arrays.
 * Produces the exact 64-character lowercase hex SHA-256 digest matching
 * Node.js `crypto.createHash('sha256')`.
 */
export function computeSha256HexFromBytes(bytes: Uint8Array): string {
  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const bitLen = bytes.length * 8;
  const totalLen = (((bytes.length + 8) >> 6) + 1) << 6;
  const padded = new Uint8Array(totalLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
  view.setUint32(totalLen - 8, highBits, false);
  view.setUint32(totalLen - 4, lowBits, false);

  const w = new Uint32Array(64);

  for (let offset = 0; offset < totalLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((word) => word.toString(16).padStart(8, '0'))
    .join('');
}

export function getUtf8Bytes(content: string): Uint8Array {
  return new TextEncoder().encode(content);
}

/**
 * Computes genuine SHA-256 hex digest (64 hex chars) from exact UTF-8 string bytes.
 */
export function computeSha256Hex(utf8Content: string): string {
  return computeSha256HexFromBytes(getUtf8Bytes(utf8Content));
}

/**
 * Computes the supplementary FNV-1a 64-bit checksum (`fnv1a64:...`).
 * Explicitly retained only as a supplementary checksum and never a substitute for SHA-256.
 */
export function computeSupplementaryFnv1a64(utf8Content: string): string {
  return computeDeterministicDigest(utf8Content);
}

export interface MarkdownFileVerification {
  path: string;
  status: 'PRESENT' | 'MISSING' | 'INCOMPLETE';
  byteLength: number;
  sha256: string;
  supplementaryFnv1a64: string;
  headingCount: number;
  isolationPassed: boolean;
  structuralPassed: boolean;
  issues: string[];
}

export interface WorkspaceVerificationReport {
  overallPassed: boolean;
  totalRequiredFiles: number;
  presentAndCompleteCount: number;
  missingCount: number;
  incompleteCount: number;
  files: MarkdownFileVerification[];
}

/**
 * Verifies a single Markdown file's content for structural completeness,
 * required honesty disclosures, and external-service isolation.
 */
export function verifyMarkdownFileContent(
  relativePath: string,
  content: string | undefined
): MarkdownFileVerification {
  if (content === undefined) {
    return {
      path: relativePath,
      status: 'MISSING',
      byteLength: 0,
      sha256: '',
      supplementaryFnv1a64: '',
      headingCount: 0,
      isolationPassed: false,
      structuralPassed: false,
      issues: [`Required file "${relativePath}" is missing from the workspace.`]
    };
  }

  const bytes = getUtf8Bytes(content);
  const byteLength = bytes.length;
  const sha256 = computeSha256HexFromBytes(bytes);
  const supplementaryFnv1a64 = computeSupplementaryFnv1a64(content);

  const issues: string[] = [];
  const headings = content.match(/^#{1,3}\s+.+$/gm) ?? [];
  const headingCount = headings.length;

  // 1. Substantive completeness checks
  if (byteLength < 200) {
    issues.push(
      `File "${relativePath}" is too short (${byteLength} bytes); substantive instructions required (>= 200 bytes).`
    );
  }
  if (headingCount < 2) {
    issues.push(
      `File "${relativePath}" must contain at least 2 Markdown section headings.`
    );
  }

  // 2. Path-specific honesty and boundary checks
  if (relativePath === 'AGENT_OPERATING_MANUAL.md') {
    if (!/Executable Capabilities/i.test(content)) {
      issues.push('AGENT_OPERATING_MANUAL.md must classify Executable Capabilities.');
    }
    if (!/Instruction-Based Approximations/i.test(content)) {
      issues.push('AGENT_OPERATING_MANUAL.md must classify Instruction-Based Approximations.');
    }
    if (!/Deferred Capabilities/i.test(content)) {
      issues.push('AGENT_OPERATING_MANUAL.md must classify Deferred Capabilities.');
    }
    if (!/Single-Agent vs\.\s*Multi-Agent Execution Boundary/i.test(content)) {
      issues.push(
        'AGENT_OPERATING_MANUAL.md must document the Single-Agent vs. Multi-Agent Execution Boundary.'
      );
    }
  }

  if (relativePath === 'swarm/AGENT_ROLES.md') {
    if (!/single primary agent turn|Single-Agent vs\.\s*Multi-Agent/i.test(content)) {
      issues.push(
        'swarm/AGENT_ROLES.md must document the single-agent vs. multi-agent execution boundary.'
      );
    }
  }

  if (relativePath === 'skills/n8n-workflow-audit/SKILL.md') {
    if (!/NOT an executable n8n workflow analyzer/i.test(content)) {
      issues.push(
        'skills/n8n-workflow-audit/SKILL.md must state explicitly that a checklist is NOT an executable n8n workflow analyzer.'
      );
    }
  }

  const structuralPassed = issues.length === 0;

  // 3. External-service & project isolation checks
  const isolationIssues: string[] = [];
  if (/https?:\/\/(api\.openai\.com|graph\.facebook\.com|api\.whatsapp\.com|generativelanguage\.googleapis\.com)/i.test(content)) {
    isolationIssues.push('Contains prohibited live external API URL.');
  }
  if (/new\s+GoogleGenAI\s*\(/i.test(content)) {
    isolationIssues.push('Contains prohibited live SDK client instantiation.');
  }
  if (/FoodieDesk|AI\s+Learning\s+OS\s+Patch\s+Lab/i.test(content)) {
    isolationIssues.push('References restricted sibling project name.');
  }
  if (/sk-[a-zA-Z0-9]{16,}|AIza[0-9A-Za-z\-_]{20,}|-{3,}BEGIN\s+[A-Z\s]*PRIVATE\s+KEY-{3,}/i.test(content)) {
    isolationIssues.push('Contains prohibited credential or private key token.');
  }
  if (/this\s+file\s+is\s+an\s+automatically\s+installed\s+native\s+platform\s+feature/i.test(content)) {
    isolationIssues.push(
      'Falsely claims documentation file is an automatically installed native platform feature.'
    );
  }

  const isolationPassed = isolationIssues.length === 0;
  const allIssues = [...issues, ...isolationIssues];

  return {
    path: relativePath,
    status: allIssues.length === 0 ? 'PRESENT' : 'INCOMPLETE',
    byteLength,
    sha256,
    supplementaryFnv1a64,
    headingCount,
    isolationPassed,
    structuralPassed,
    issues: allIssues
  };
}

/**
 * Verifies all 9 required Markdown files from a map of relativePath -> content.
 */
export function verifyWorkspaceFilesMap(
  filesMap: Record<string, string | undefined>
): WorkspaceVerificationReport {
  const results = REQUIRED_MARKDOWN_PATHS.map((reqPath) =>
    verifyMarkdownFileContent(reqPath, filesMap[reqPath])
  );

  const presentAndCompleteCount = results.filter((r) => r.status === 'PRESENT').length;
  const missingCount = results.filter((r) => r.status === 'MISSING').length;
  const incompleteCount = results.filter((r) => r.status === 'INCOMPLETE').length;

  return {
    overallPassed: presentAndCompleteCount === REQUIRED_MARKDOWN_PATHS.length,
    totalRequiredFiles: REQUIRED_MARKDOWN_PATHS.length,
    presentAndCompleteCount,
    missingCount,
    incompleteCount,
    files: results
  };
}

export interface OnDiskFileHashRecord {
  path: string;
  category: 'REQUIRED_MARKDOWN' | 'VERIFIER_SOURCE';
  exists: boolean;
  byteLength: number;
  sha256: string;
  supplementaryFnv1a64: string;
}

/**
 * Uses Node.js `node:fs` and `node:crypto` (`crypto.createHash('sha256')`)
 * to compute genuine SHA-256 digests directly from the exact on-disk bytes
 * of all 9 required Markdown files and 2 verification source files.
 */
export async function verifyOnDiskWorkspaceWithNodeCrypto(rootDir = '.'): Promise<{
  allPresentAndVerified: boolean;
  records: OnDiskFileHashRecord[];
  markdownReport: WorkspaceVerificationReport;
}> {
  const fsMod = 'node:fs';
  const pathMod = 'node:path';
  const cryptoMod = 'node:crypto';

  const fs = await import(/* @vite-ignore */ fsMod);
  const path = await import(/* @vite-ignore */ pathMod);
  const crypto = await import(/* @vite-ignore */ cryptoMod);

  const markdownMap: Record<string, string | undefined> = {};
  const records: OnDiskFileHashRecord[] = [];

  for (const relPath of REQUIRED_MARKDOWN_PATHS) {
    const fullPath = path.resolve(rootDir, relPath);
    if (fs.existsSync(fullPath)) {
      const rawBuffer: Buffer = fs.readFileSync(fullPath);
      const utf8Text = rawBuffer.toString('utf8');
      markdownMap[relPath] = utf8Text;
      const nodeSha256: string = crypto.createHash('sha256').update(rawBuffer).digest('hex');
      records.push({
        path: relPath,
        category: 'REQUIRED_MARKDOWN',
        exists: true,
        byteLength: rawBuffer.byteLength,
        sha256: nodeSha256,
        supplementaryFnv1a64: computeSupplementaryFnv1a64(utf8Text)
      });
    } else {
      records.push({
        path: relPath,
        category: 'REQUIRED_MARKDOWN',
        exists: false,
        byteLength: 0,
        sha256: '',
        supplementaryFnv1a64: ''
      });
    }
  }

  for (const relPath of REQUIRED_VERIFIER_PATHS) {
    const fullPath = path.resolve(rootDir, relPath);
    if (fs.existsSync(fullPath)) {
      const rawBuffer: Buffer = fs.readFileSync(fullPath);
      const utf8Text = rawBuffer.toString('utf8');
      const nodeSha256: string = crypto.createHash('sha256').update(rawBuffer).digest('hex');
      records.push({
        path: relPath,
        category: 'VERIFIER_SOURCE',
        exists: true,
        byteLength: rawBuffer.byteLength,
        sha256: nodeSha256,
        supplementaryFnv1a64: computeSupplementaryFnv1a64(utf8Text)
      });
    } else {
      records.push({
        path: relPath,
        category: 'VERIFIER_SOURCE',
        exists: false,
        byteLength: 0,
        sha256: '',
        supplementaryFnv1a64: ''
      });
    }
  }

  const markdownReport = verifyWorkspaceFilesMap(markdownMap);
  const allExist = records.every((r) => r.exists && r.sha256.length === 64);

  return {
    allPresentAndVerified: allExist && markdownReport.overallPassed,
    records,
    markdownReport
  };
}
