import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_ARGON_PACK } from './defaultPack.ts';
import {
  computeDeterministicDigest,
  evaluateGoalStatus,
  runIsolationAndHonestyAudit,
  validateGoalDraft,
  validatePluginManifest,
  validateSwarmPipeline
} from './engine.ts';

test('computeDeterministicDigest matches standard FNV-1a 64-bit reference vectors over UTF-8 bytes', () => {
  const vectors = [
    { input: '', expected: 'fnv1a64:cbf29ce484222325' },
    { input: 'a', expected: 'fnv1a64:af63dc4c8601ec8c' },
    { input: 'foo', expected: 'fnv1a64:dcb27518fed9d577' },
    { input: 'foobar', expected: 'fnv1a64:85944171f73967e8' },
    { input: 'é', expected: 'fnv1a64:0ac21707b7181e01' }
  ];

  for (const vector of vectors) {
    assert.equal(
      computeDeterministicDigest(vector.input),
      vector.expected,
      `Unexpected FNV-1a 64-bit digest for ${JSON.stringify(vector.input)}`
    );
  }

  const d1 = computeDeterministicDigest('ARGON_AGENT_LAB_V1');
  const d2 = computeDeterministicDigest('ARGON_AGENT_LAB_V1');
  const d3 = computeDeterministicDigest('ARGON_AGENT_LAB_V2');
  assert.match(d1, /^fnv1a64:[0-9a-f]{16}$/);
  assert.equal(d1, d2);
  assert.notEqual(d1, d3);
});

test('evaluateGoalStatus computes milestone and overall gate statuses accurately', () => {
  const fullyVerifiedGoal = {
    ...DEFAULT_ARGON_PACK.goals[0],
    milestones: DEFAULT_ARGON_PACK.goals[0].milestones.map((milestone) => ({
      ...milestone,
      criteria: milestone.criteria.map((criterion) => ({ ...criterion, passed: true }))
    }))
  };
  const res1 = evaluateGoalStatus(fullyVerifiedGoal);
  assert.equal(res1.overallStatus, 'GATE_VERIFIED');
  assert.equal(res1.completionPercent, 100);
  assert.equal(res1.verifiedMilestones, 2);

  const partialGoal = {
    ...DEFAULT_ARGON_PACK.goals[1],
    milestones: DEFAULT_ARGON_PACK.goals[1].milestones.map((milestone) => ({
      ...milestone,
      criteria: milestone.criteria.map((criterion, index) => ({
        ...criterion,
        passed: index === 0
      }))
    }))
  };
  const res2 = evaluateGoalStatus(partialGoal);
  assert.equal(res2.overallStatus, 'IN_PROGRESS');
  assert.equal(res2.completionPercent, 50);
  assert.equal(res2.verifiedMilestones, 0);
});

test('validateGoalDraft enforces required fields and measurable criteria', () => {
  const invalid = validateGoalDraft({
    title: 'Hi',
    objective: 'Short',
    deliverable: '',
    rollbackCheckpoint: '',
    criteriaLines: '   \n  '
  });
  assert.equal(invalid.valid, false);
  assert.equal(invalid.errors.length, 5);

  const valid = validateGoalDraft({
    title: 'Verify Local Contract Schema',
    objective: 'Ensure all local plugin manifests pass deterministic schema validation.',
    deliverable: 'Validated JSON manifest report',
    rollbackCheckpoint: 'Revert manifest edits to last verified digest',
    criteriaLines: 'Zero external network permissions | Inspect plugin manifest network permissions\nInput schema has at least 1 field | Count the input schema properties'
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.parsedCriteria.length, 2);
  assert.deepEqual(valid.parsedCriteria[0], {
    label: 'Zero external network permissions',
    verificationCommandOrCheck: 'Inspect plugin manifest network permissions'
  });
});

test('validateGoalDraft rejects vague acceptance criteria and accepts observable criteria', () => {
  const common = {
    title: 'Verify Release Build',
    objective: 'Verify the release build satisfies explicit checks.',
    deliverable: 'Build verification report',
    rollbackCheckpoint: 'Revert to the last verified commit'
  };

  const vague = validateGoalDraft({
    ...common,
    criteriaLines: 'Make the app better | Review the visual styling and compare screenshots\nIt should work well | Run the unit test suite and inspect failures'
  });
  assert.equal(vague.valid, false);
  assert.equal(vague.errors.length, 2);
  assert.ok(vague.errors.every((error) => error.includes('too vague')));

  const missingCheck = validateGoalDraft({
    ...common,
    criteriaLines: 'All required files are present'
  });
  assert.equal(missingCheck.valid, false);
  assert.ok(missingCheck.errors.some((error) => error.includes('criterion | verification check')));

  const placeholderCheck = validateGoalDraft({
    ...common,
    criteriaLines: 'All required files are present | TODO'
  });
  assert.equal(placeholderCheck.valid, false);
  assert.ok(placeholderCheck.errors.some((error) => error.includes('concrete verification check')));

  const observable = validateGoalDraft({
    ...common,
    criteriaLines: 'All required files are present | npx tsx --test src/utils/environmentVerifier.test.ts src/core/engine.test.ts\nThe build exits with code 0 | npm run build\nInput schema has at least 1 field | Count the keys in the input schema'
  });
  assert.equal(observable.valid, true);
  assert.equal(observable.parsedCriteria.length, 3);
  assert.ok(observable.parsedCriteria.every((criterion) => criterion.verificationCommandOrCheck.length >= 8));
});

test('DEFAULT_ARGON_PACK does not pre-mark unexecuted criteria as passed', () => {
  const criteria = DEFAULT_ARGON_PACK.goals.flatMap((goal) =>
    goal.milestones.flatMap((milestone) => milestone.criteria)
  );
  assert.equal(criteria.length, 8);
  assert.ok(criteria.every((criterion) => criterion.passed === false));
});

test('validateSwarmPipeline validates default 4-role pipeline and catches self-handoffs', () => {
  const cleanResult = validateSwarmPipeline(
    DEFAULT_ARGON_PACK.swarmRoles,
    DEFAULT_ARGON_PACK.swarmPipeline
  );
  assert.equal(cleanResult.valid, true);
  assert.equal(cleanResult.hasTerminalAuditOrCriticGate, true);
  assert.equal(cleanResult.errors.length, 0);

  const brokenPipeline = [
    ...DEFAULT_ARGON_PACK.swarmPipeline,
    {
      id: 'step-bad',
      stepOrder: 4,
      fromRoleId: 'role-implementer',
      toRoleId: 'role-implementer',
      artifactName: 'Self Loop Artifact',
      requiredSchemaFields: ['output'],
      gateCondition: 'None'
    }
  ];
  const brokenResult = validateSwarmPipeline(DEFAULT_ARGON_PACK.swarmRoles, brokenPipeline);
  assert.equal(brokenResult.valid, false);
  assert.ok(brokenResult.errors.some((e) => e.includes('Self-handoffs violate role separation')));
});

test('validatePluginManifest enforces local deterministic isolation and zero network calls', () => {
  for (const plugin of DEFAULT_ARGON_PACK.plugins) {
    const check = validatePluginManifest(plugin);
    assert.equal(check.valid, true, `Plugin ${plugin.name} should be valid`);
  }

  const invalidPlugin = {
    ...DEFAULT_ARGON_PACK.plugins[0],
    externalNetworkCalls: true
  };
  const failedCheck = validatePluginManifest(invalidPlugin);
  assert.equal(failedCheck.valid, false);
  assert.ok(
    failedCheck.errors.some((e) =>
      e.includes('externalNetworkCalls must be strictly false')
    )
  );
});

test('runIsolationAndHonestyAudit passes on DEFAULT_ARGON_PACK and detects violations', () => {
  const serializedDefault = JSON.stringify(DEFAULT_ARGON_PACK, null, 2);
  const cleanReport = runIsolationAndHonestyAudit(serializedDefault);
  assert.equal(cleanReport.overallPassed, true);
  assert.equal(cleanReport.totalRules, 9);
  assert.equal(cleanReport.passedCount, 9);

  const unicodePayload = JSON.stringify({ label: 'é🙂' });
  const unicodeReport = runIsolationAndHonestyAudit(unicodePayload);
  assert.equal(
    unicodeReport.byteLength,
    new TextEncoder().encode(unicodePayload).length,
    'byteLength must count UTF-8 bytes, including multi-byte characters'
  );
  assert.notEqual(unicodeReport.byteLength, unicodePayload.length);

  // Test detection of forbidden external endpoint & false native claim
  const adversarialPayload = JSON.stringify({
    note: 'This is an automatically installed native platform feature calling https://api.openai.com/v1/chat',
    externalNetworkCalls: true
  });
  const flaggedReport = runIsolationAndHonestyAudit(adversarialPayload);
  assert.equal(flaggedReport.overallPassed, false);
  const r4 = flaggedReport.rules.find((r) => r.ruleId === 'R-04');
  const r5 = flaggedReport.rules.find((r) => r.ruleId === 'R-05');
  const r8 = flaggedReport.rules.find((r) => r.ruleId === 'R-08');
  assert.equal(r4?.passed, false);
  assert.equal(r5?.passed, false);
  assert.equal(r8?.passed, false);
});
