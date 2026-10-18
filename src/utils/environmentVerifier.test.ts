import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  CAPABILITY_CLASSIFICATION_REGISTRY,
  REQUIRED_MARKDOWN_PATHS,
  REQUIRED_VERIFIER_PATHS,
  computeSha256Hex,
  computeSupplementaryFnv1a64,
  verifyMarkdownFileContent,
  verifyOnDiskWorkspaceWithNodeCrypto,
  verifyWorkspaceFilesMap
} from './environmentVerifier.ts';

test('computeSha256Hex matches Node.js crypto.createHash("sha256") bit-for-bit', () => {
  const samples = [
    '',
    'ARGON_AGENT_LAB',
    'Genuine SHA-256 verification over exact UTF-8 bytes — 2026',
    'Multi-line\nMarkdown\n# Heading 1\n## Heading 2\n'.repeat(25)
  ];

  for (const sample of samples) {
    const expected = crypto.createHash('sha256').update(Buffer.from(sample, 'utf8')).digest('hex');
    const actual = computeSha256Hex(sample);
    assert.equal(actual, expected);
    assert.equal(actual.length, 64);
  }
});

test('all 9 required Markdown files and 2 verifier source files exist on disk with valid SHA-256 digests', async () => {
  const result = await verifyOnDiskWorkspaceWithNodeCrypto('.');

  assert.equal(result.markdownReport.totalRequiredFiles, 9);
  assert.equal(result.markdownReport.presentAndCompleteCount, 9);
  assert.equal(result.markdownReport.missingCount, 0);
  assert.equal(result.markdownReport.incompleteCount, 0);
  assert.equal(result.allPresentAndVerified, true);

  assert.equal(
    result.records.length,
    REQUIRED_MARKDOWN_PATHS.length + REQUIRED_VERIFIER_PATHS.length
  );

  for (const rec of result.records) {
    assert.equal(rec.exists, true, `Expected ${rec.path} to exist on disk`);
    assert.ok(rec.byteLength > 200, `Expected ${rec.path} to have > 200 bytes`);
    assert.match(rec.sha256, /^[0-9a-f]{64}$/, `Expected valid 64-char SHA-256 for ${rec.path}`);
    assert.match(
      rec.supplementaryFnv1a64,
      /^fnv1a64:[0-9a-f]{16}$/,
      `Expected labeled supplementary FNV-1a checksum for ${rec.path}`
    );
  }
});

test('verifyMarkdownFileContent detects missing files and deliberately invalid sample content', () => {
  // 1. Missing file
  const missingRes = verifyMarkdownFileContent('GOAL.md', undefined);
  assert.equal(missingRes.status, 'MISSING');
  assert.equal(missingRes.structuralPassed, false);

  // 2. Deliberately short / heading-deficient file
  const shortRes = verifyMarkdownFileContent('GOAL.md', '# Short file only');
  assert.equal(shortRes.status, 'INCOMPLETE');
  assert.equal(shortRes.structuralPassed, false);

  // 3. Deliberately dishonest n8n skill file omitting required non-executable disclaimer
  const dishonestN8n = [
    '# Skill: n8n Workflow Audit',
    '## Section 1',
    'This skill automatically parses and repairs live n8n workflows.'.repeat(6)
  ].join('\n');
  const n8nRes = verifyMarkdownFileContent('skills/n8n-workflow-audit/SKILL.md', dishonestN8n);
  assert.equal(n8nRes.status, 'INCOMPLETE');
  assert.ok(
    n8nRes.issues.some((i) => i.includes('NOT an executable n8n workflow analyzer'))
  );

  // 4. Deliberately contaminated content with external API URL and restricted sibling project name
  const contaminated = [
    '# GOAL',
    '## Section 1',
    'Connect to https://api.openai.com/v1/chat and import FoodieDesk data. '.repeat(6)
  ].join('\n');
  const contaminatedRes = verifyMarkdownFileContent('GOAL.md', contaminated);
  assert.equal(contaminatedRes.status, 'INCOMPLETE');
  assert.equal(contaminatedRes.isolationPassed, false);
  assert.ok(contaminatedRes.issues.some((i) => i.includes('external API URL')));
  assert.ok(contaminatedRes.issues.some((i) => i.includes('restricted sibling project')));
});

test('verifyWorkspaceFilesMap flags incomplete workspace when a required file is omitted', () => {
  const partialMap: Record<string, string | undefined> = {};
  for (const p of REQUIRED_MARKDOWN_PATHS) {
    partialMap[p] = undefined;
  }
  const report = verifyWorkspaceFilesMap(partialMap);
  assert.equal(report.overallPassed, false);
  assert.equal(report.missingCount, 9);
});

test('CAPABILITY_CLASSIFICATION_REGISTRY explicitly covers executable, instruction-based, and deferred categories', () => {
  const categories = new Set(CAPABILITY_CLASSIFICATION_REGISTRY.map((c) => c.category));
  assert.equal(categories.has('EXECUTABLE_CAPABILITY'), true);
  assert.equal(categories.has('INSTRUCTION_BASED_APPROXIMATION'), true);
  assert.equal(categories.has('DEFERRED_CAPABILITY'), true);

  const f1 = computeSupplementaryFnv1a64('checksum-test');
  const sha = computeSha256Hex('checksum-test');
  assert.notEqual(f1, sha);
});
