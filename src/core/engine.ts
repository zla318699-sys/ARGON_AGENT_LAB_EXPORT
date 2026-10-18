import type {
  GoalSpec,
  IsolationAuditReport,
  IsolationRuleCheck,
  PluginContract,
  SwarmAgentRole,
  SwarmHandoffStep
} from './packTypes.ts';

/**
 * Computes the standard 64-bit FNV-1a checksum over the UTF-8 bytes of a string.
 * This non-cryptographic checksum is supplementary only; SHA-256 remains primary.
 */
export function computeDeterministicDigest(input: string): string {
  let hash = 0xcbf29ce484222325n;
  const bytes = new TextEncoder().encode(input);

  for (const byte of bytes) {
    hash ^= BigInt(byte);
    hash = BigInt.asUintN(64, hash * 0x100000001b3n);
  }

  return `fnv1a64:${hash.toString(16).padStart(16, '0')}`;
}

export interface GoalEvaluationSummary {
  totalMilestones: number;
  verifiedMilestones: number;
  totalCriteria: number;
  passedCriteria: number;
  completionPercent: number;
  overallStatus: 'GATE_VERIFIED' | 'IN_PROGRESS' | 'PENDING';
  milestoneStatuses: Record<string, 'VERIFIED' | 'IN_PROGRESS' | 'PENDING'>;
}

export function evaluateGoalStatus(goal: GoalSpec): GoalEvaluationSummary {
  let totalCriteria = 0;
  let passedCriteria = 0;
  let verifiedMilestones = 0;
  const milestoneStatuses: Record<string, 'VERIFIED' | 'IN_PROGRESS' | 'PENDING'> = {};

  for (const ms of goal.milestones) {
    const msTotal = ms.criteria.length;
    const msPassed = ms.criteria.filter((c) => c.passed).length;
    totalCriteria += msTotal;
    passedCriteria += msPassed;

    if (msTotal > 0 && msPassed === msTotal) {
      milestoneStatuses[ms.id] = 'VERIFIED';
      verifiedMilestones += 1;
    } else if (msPassed > 0) {
      milestoneStatuses[ms.id] = 'IN_PROGRESS';
    } else {
      milestoneStatuses[ms.id] = 'PENDING';
    }
  }

  const totalMilestones = goal.milestones.length;
  const completionPercent =
    totalCriteria === 0 ? 0 : Math.round((passedCriteria / totalCriteria) * 100);

  let overallStatus: 'GATE_VERIFIED' | 'IN_PROGRESS' | 'PENDING' = 'PENDING';
  if (totalMilestones > 0 && verifiedMilestones === totalMilestones) {
    overallStatus = 'GATE_VERIFIED';
  } else if (passedCriteria > 0) {
    overallStatus = 'IN_PROGRESS';
  }

  return {
    totalMilestones,
    verifiedMilestones,
    totalCriteria,
    passedCriteria,
    completionPercent,
    overallStatus,
    milestoneStatuses
  };
}

export interface GoalDraftInput {
  title: string;
  objective: string;
  deliverable: string;
  rollbackCheckpoint: string;
  criteriaLines: string;
}

/**
 * Lightweight, deterministic check for whether a criterion states something
 * that can be observed and checked. This is a lexical guard, not an NLP proof.
 * Accepts explicit predicates (e.g. "all required files are present") or a
 * numeric value tied to a countable target (e.g. "at least 1 field").
 */
function isMeasurableAcceptanceCriterion(criterion: string): boolean {
  const normalized = criterion.trim();
  if (normalized.length < 8) return false;

  const hasObservablePredicate =
    /\b(?:exists?|is present|are present|present|absent|matches?|equals?|contains?|includes?|returns?|outputs?|emits?|passes?|fails?|detects?|rejects?|accepts?|builds?|compiles?|verifies?|verified|completes?|succeeds?|exits? with|is enabled|is disabled|is true|is false)\b/i.test(normalized);

  const hasNumericValue =
    /\b(?:\d+(?:\.\d+)?|zero|one|two|three|four|five|six|seven|eight|nine|ten)\b/i.test(normalized);
  const hasCountableTarget =
    /\b(?:files?|tests?|errors?|warnings?|requests?|calls?|permissions?|fields?|rules?|criteria|headings?|bytes?|characters?|seconds?|milliseconds?|endpoints?|artifacts?|steps?|milestones?|failures?|secrets?|credentials?|network|apis?|records?|rows?|items?|modules?|components?|builds?|checks?)\b/i.test(normalized);

  const hasExplicitThreshold =
    /\b(?:at least|at most|exactly|no more than|no fewer than|less than|greater than|minimum(?: of)?|maximum(?: of)?|within)\b/i.test(normalized);

  return (
    hasObservablePredicate ||
    (hasNumericValue && hasCountableTarget) ||
    (hasExplicitThreshold && hasCountableTarget)
  );
}

export interface ParsedAcceptanceCriterion {
  label: string;
  verificationCommandOrCheck: string;
}

export function validateGoalDraft(input: GoalDraftInput): {
  valid: boolean;
  errors: string[];
  parsedCriteria: ParsedAcceptanceCriterion[];
} {
  const errors: string[] = [];
  const title = input.title.trim();
  const objective = input.objective.trim();
  const deliverable = input.deliverable.trim();
  const rollbackCheckpoint = input.rollbackCheckpoint.trim();
  const criteriaLines = input.criteriaLines
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  const parsedCriteria: ParsedAcceptanceCriterion[] = [];

  if (title.length < 4) {
    errors.push('Goal title must be at least 4 characters.');
  }
  if (objective.length < 10) {
    errors.push('Objective description must be at least 10 characters.');
  }
  if (deliverable.length < 4) {
    errors.push('Target deliverable must be specified.');
  }
  if (rollbackCheckpoint.length < 4) {
    errors.push('Rollback checkpoint must be specified for safe milestone gating.');
  }
  if (criteriaLines.length === 0) {
    errors.push('Provide at least one acceptance criterion and verification check (one per line).');
  } else {
    for (const line of criteriaLines) {
      const separatorIndex = line.indexOf('|');
      if (separatorIndex < 0) {
        errors.push("Acceptance criterion line '" + line + "' must use 'criterion | verification check' format.");
        continue;
      }

      const label = line.slice(0, separatorIndex).trim();
      const verificationCommandOrCheck = line.slice(separatorIndex + 1).trim();

      if (label.length === 0) {
        errors.push('Acceptance criterion label must not be empty.');
      } else if (!isMeasurableAcceptanceCriterion(label)) {
        errors.push(
          "Acceptance criterion '" + label + "' is too vague; specify an observable pass/fail condition or a numeric threshold tied to a countable target."
        );
      }

      if (
        verificationCommandOrCheck.length < 8 ||
        /^(?:todo|tbd|none|check|deterministic acceptance check)$/i.test(verificationCommandOrCheck)
      ) {
        errors.push(
          "Acceptance criterion '" + (label || line) + "' must include a concrete verification check of at least 8 characters."
        );
      }

      parsedCriteria.push({ label, verificationCommandOrCheck });
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    parsedCriteria
  };
}

export interface SwarmValidationResult {
  valid: boolean;
  errors: string[];
  activeRoleCount: number;
  stepCount: number;
  hasTerminalAuditOrCriticGate: boolean;
}

export function validateSwarmPipeline(
  roles: SwarmAgentRole[],
  steps: SwarmHandoffStep[]
): SwarmValidationResult {
  const errors: string[] = [];
  const roleMap = new Map<string, SwarmAgentRole>();
  for (const role of roles) {
    roleMap.set(role.id, role);
  }

  if (roles.length < 2) {
    errors.push('Agent Swarm requires at least 2 distinct roles to enforce role separation.');
  }
  if (steps.length === 0) {
    errors.push('Agent Swarm pipeline must define at least 1 handoff step.');
  }

  const usedRoleIds = new Set<string>();
  const sortedSteps = [...steps].sort((a, b) => a.stepOrder - b.stepOrder);

  for (const step of sortedSteps) {
    const fromRole = roleMap.get(step.fromRoleId);
    const toRole = roleMap.get(step.toRoleId);

    if (!fromRole) {
      errors.push(`Step ${step.stepOrder} references unknown source role ID "${step.fromRoleId}".`);
    } else {
      usedRoleIds.add(fromRole.id);
    }

    if (!toRole) {
      errors.push(`Step ${step.stepOrder} references unknown target role ID "${step.toRoleId}".`);
    } else {
      usedRoleIds.add(toRole.id);
    }

    if (step.fromRoleId === step.toRoleId) {
      errors.push(
        `Step ${step.stepOrder} ("${step.artifactName}") hands off to the same role ("${step.fromRoleId}"). Self-handoffs violate role separation.`
      );
    }

    if (!step.artifactName || step.artifactName.trim().length === 0) {
      errors.push(`Step ${step.stepOrder} is missing a handoff artifact name.`);
    }

    if (!step.requiredSchemaFields || step.requiredSchemaFields.length === 0) {
      errors.push(
        `Step ${step.stepOrder} ("${step.artifactName}") must declare at least one required schema field.`
      );
    }

    if (!step.gateCondition || step.gateCondition.trim().length === 0) {
      errors.push(`Step ${step.stepOrder} ("${step.artifactName}") must declare a gate condition.`);
    }
  }

  let hasTerminalAuditOrCriticGate = false;
  if (sortedSteps.length > 0) {
    const lastStep = sortedSteps[sortedSteps.length - 1];
    const terminalRole = roleMap.get(lastStep.toRoleId);
    if (terminalRole) {
      const nameLower = terminalRole.roleName.toLowerCase();
      hasTerminalAuditOrCriticGate =
        nameLower.includes('critic') ||
        nameLower.includes('audit') ||
        nameLower.includes('verif');
    }
    if (!hasTerminalAuditOrCriticGate) {
      errors.push(
        'The final handoff step in the Swarm pipeline must terminate at a Verification Critic or Isolation Auditor role.'
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    activeRoleCount: usedRoleIds.size,
    stepCount: sortedSteps.length,
    hasTerminalAuditOrCriticGate
  };
}

export function validatePluginManifest(plugin: PluginContract): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  if (!plugin.name || plugin.name.trim().length < 3) {
    errors.push('Plugin name must be at least 3 characters.');
  }
  if (plugin.isolationMode !== 'LOCAL_DETERMINISTIC_ONLY') {
    errors.push('Plugin isolationMode must be LOCAL_DETERMINISTIC_ONLY.');
  }
  if (plugin.externalNetworkCalls !== false) {
    errors.push('Plugin externalNetworkCalls must be strictly false in ARGON_AGENT_LAB.');
  }
  if (Object.keys(plugin.inputSchema).length === 0) {
    errors.push('Plugin inputSchema must declare at least one typed parameter.');
  }
  if (Object.keys(plugin.outputSchema).length === 0) {
    errors.push('Plugin outputSchema must declare at least one typed return field.');
  }
  if (!plugin.safetyInvariants || plugin.safetyInvariants.length === 0) {
    errors.push('Plugin must specify at least one safety invariant.');
  }
  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Audits a configuration bundle or text payload against the 9 Project Isolation,
 * Safety, and Platform Honesty rules.
 */
export function runIsolationAndHonestyAudit(rawContent: string): IsolationAuditReport {
  const rules: IsolationRuleCheck[] = [];

  // R-01: Work only in this newly created project's workspace
  const r1Findings: string[] = [];
  if (/(\.\.\/|\.\.\\|\/workspace\/other|rootProjectOverride)/i.test(rawContent)) {
    r1Findings.push('Detected path traversal or workspace escape reference outside ARGON_AGENT_LAB.');
  }
  rules.push({
    ruleId: 'R-01',
    title: 'Isolated Workspace Boundary',
    description: 'Works exclusively inside the newly created ARGON_AGENT_LAB workspace.',
    passed: r1Findings.length === 0,
    findings: r1Findings
  });

  // R-02: Do not open, import, modify, or reconstruct any AI Learning OS workflow
  const r2Findings: string[] = [];
  if (/AI\s+Learning\s+OS(?!\s+Patch\s+Lab)/i.test(rawContent)) {
    r2Findings.push('Detected reference or reconstruction of restricted workflow: "AI Learning OS".');
  }
  rules.push({
    ruleId: 'R-02',
    title: 'No AI Learning OS Workflow Reconstruction',
    description: 'Does not open, import, modify, or reconstruct any AI Learning OS workflow.',
    passed: r2Findings.length === 0,
    findings: r2Findings
  });

  // R-03: Do not access or modify AI Learning OS Patch Lab or FoodieDesk
  const r3Findings: string[] = [];
  const restrictedProjects = [
    { pattern: /AI\s+Learning\s+OS\s+Patch\s+Lab/i, label: 'AI Learning OS Patch Lab' },
    { pattern: /FoodieDesk/i, label: 'FoodieDesk' }
  ];
  for (const item of restrictedProjects) {
    if (item.pattern.test(rawContent)) {
      r3Findings.push(`Detected reference to restricted external project: "${item.label}".`);
    }
  }
  rules.push({
    ruleId: 'R-03',
    title: 'Restricted Sibling Project Separation',
    description: 'Does not access or modify existing projects AI Learning OS Patch Lab or FoodieDesk.',
    passed: r3Findings.length === 0,
    findings: r3Findings
  });

  // R-04: Do not call WhatsApp, Meta, n8n, OpenAI, Gemini APIs, or any external service
  const r4Findings: string[] = [];
  const externalEndpointPatterns = [
    { pattern: /api\.openai\.com/i, label: 'OpenAI API endpoint' },
    { pattern: /graph\.facebook\.com/i, label: 'Meta Graph API endpoint' },
    { pattern: /api\.whatsapp\.com|whatsapp\.com\/v\d/i, label: 'WhatsApp API endpoint' },
    { pattern: /n8n\.cloud|n8n\.io\/webhook/i, label: 'n8n webhook/service endpoint' },
    { pattern: /generativelanguage\.googleapis\.com/i, label: 'Direct external Gemini REST endpoint' },
    { pattern: /new\s+GoogleGenAI\s*\(/, label: 'Live SDK client instantiation' }
  ];
  for (const item of externalEndpointPatterns) {
    if (item.pattern.test(rawContent)) {
      r4Findings.push(`Detected prohibited external service invocation pattern: ${item.label}`);
    }
  }
  rules.push({
    ruleId: 'R-04',
    title: 'Zero External Service or API Calls',
    description: 'Does not call WhatsApp, Meta, n8n, OpenAI, Gemini APIs, or any other external service.',
    passed: r4Findings.length === 0,
    findings: r4Findings
  });

  // R-05: Do not create external API integrations, request credentials, or add live secrets
  const r5Findings: string[] = [];
  const secretPatterns = [
    { pattern: /sk-[a-zA-Z0-9]{16,}/, label: 'OpenAI-style secret key (sk-...)' },
    { pattern: /AIza[0-9A-Za-z\-_]{20,}/, label: 'Google Cloud API key (AIza...)' },
    { pattern: /-{3,}BEGIN\s+[A-Z\s]*PRIVATE\s+KEY-{3,}/i, label: 'PEM Private Key block' },
    { pattern: /"externalNetworkCalls"\s*:\s*true/i, label: 'externalNetworkCalls enabled in manifest' }
  ];
  for (const item of secretPatterns) {
    if (item.pattern.test(rawContent)) {
      r5Findings.push(`Detected prohibited credential or integration token: ${item.label}`);
    }
  }
  rules.push({
    ruleId: 'R-05',
    title: 'Zero Credentials or Live Secrets',
    description: 'Does not create external API integrations, request credentials, or add live secrets.',
    passed: r5Findings.length === 0,
    findings: r5Findings
  });

  // R-06: Do not deploy, publish, or connect this project to external services
  const r6Findings: string[] = [];
  if (/"deployTarget"\s*:\s*"production-external"|publishToExternalRegistry/i.test(rawContent)) {
    r6Findings.push('Detected external deployment or registry publishing configuration.');
  }
  rules.push({
    ruleId: 'R-06',
    title: 'No External Deployment or Publishing',
    description: 'Does not deploy, publish, or connect this project to external services.',
    passed: r6Findings.length === 0,
    findings: r6Findings
  });

  // R-07: Do not fabricate test results, command outputs, file hashes, or agent activity
  const r7Findings: string[] = [];
  if (/fnv1a64:0000000000000000|sha256:fake|fabricatedAgentLog/i.test(rawContent)) {
    r7Findings.push('Detected placeholder/fabricated digest or fake agent telemetry token.');
  }
  rules.push({
    ruleId: 'R-07',
    title: 'Non-Fabricated Digests, Tests & Activity',
    description: 'Does not fabricate test results, command outputs, file hashes, or agent activity.',
    passed: r7Findings.length === 0,
    findings: r7Findings
  });

  // R-08: Do not describe documentation files as automatically installed native platform features
  const r8Findings: string[] = [];
  if (/automatically\s+installed\s+native\s+platform\s+feature/i.test(rawContent)) {
    r8Findings.push('Detected prohibited claim describing documentation files as automatically installed native platform features.');
  }
  rules.push({
    ruleId: 'R-08',
    title: 'Honest Documentation vs. Native Feature Distinction',
    description: 'Does not describe documentation files as automatically installed native platform features.',
    passed: r8Findings.length === 0,
    findings: r8Findings
  });

  // R-09: Never claim that the selected runtime model has changed unless the platform explicitly confirms it
  const r9Findings: string[] = [];
  if (/runtime\s+model\s+has\s+been\s+force-switched\s+by\s+client/i.test(rawContent)) {
    r9Findings.push('Detected false claim that client code switched the selected runtime model.');
  }
  rules.push({
    ruleId: 'R-09',
    title: 'Runtime Model Confirmation Integrity',
    description: 'Never claims that the selected runtime model has changed unless the platform explicitly confirms it.',
    passed: r9Findings.length === 0,
    findings: r9Findings
  });

  const passedCount = rules.filter((r) => r.passed).length;
  const contentDigest = computeDeterministicDigest(rawContent);

  return {
    contentDigest,
    byteLength: new TextEncoder().encode(rawContent).length,
    overallPassed: passedCount === rules.length,
    passedCount,
    totalRules: rules.length,
    rules
  };
}
