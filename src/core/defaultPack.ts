import type { ArgonAgentLabPack } from './packTypes.ts';

export const DEFAULT_ARGON_PACK: ArgonAgentLabPack = {
  packName: 'ARGON_AGENT_LAB',
  packVersion: '1.0.0-isolated',
  runtimeModelDeclaration: {
    declaredModelId: 'models/gemini-4-argon (when platform-confirmed)',
    confirmationPolicy:
      'Never claim that the selected runtime model has changed unless the platform explicitly confirms it in metadata.',
    nativeClaimsPolicy:
      'All Plugins, Skills, Agent Swarm stages, and Goal Mode gates in this pack are transparent workspace contracts and deterministic local validators, not hidden native platform daemons.'
  },
  capabilityMatrix: [
    {
      id: 'cap-model',
      principle: 'Runtime Model',
      nativeSupportSummary:
        'Model selection is controlled exclusively by the Google AI Studio host environment.',
      reproducedWorkingPrinciple:
        'Explicit runtime model declaration header that reads host metadata without spoofing or calling external LLM endpoints.',
      verificationMethod: 'Static & runtime honesty audit rule R-09',
      prohibitedClaim:
        'Claiming the active model switched without explicit host platform confirmation.',
      implementationMode: 'PLATFORM_CONTROLLED'
    },
    {
      id: 'cap-plugins',
      principle: 'Plugins',
      nativeSupportSummary:
        'Host environment provides fixed system tool declarations; arbitrary third-party plugins are not auto-installed.',
      reproducedWorkingPrinciple:
        'Typed Local Plugin Contracts with deterministic input/output schemas and zero external network permissions.',
      verificationMethod: 'Schema & network-isolation validator (`validatePluginManifest`)',
      prohibitedClaim:
        'Describing JSON/Markdown plugin specs as automatically installed native platform plugins.',
      implementationMode: 'LOCAL_CONTRACT_EMULATION'
    },
    {
      id: 'cap-skills',
      principle: 'Skills',
      nativeSupportSummary:
        'Workspace files can be read on demand by the agent during a turn.',
      reproducedWorkingPrinciple:
        'Modular Skill Protocols with explicit trigger rules, negative constraints, and pre-flight verification checklists.',
      verificationMethod: 'Protocol completeness & guardrail check',
      prohibitedClaim:
        'Claiming documentation files execute autonomously without being read and applied.',
      implementationMode: 'LOCAL_CONTRACT_EMULATION'
    },
    {
      id: 'cap-swarm',
      principle: 'Agent Swarm',
      nativeSupportSummary:
        'Single primary agent execution context per turn.',
      reproducedWorkingPrinciple:
        'Role-separated sequential handoff pipeline (Architect -> Implementer -> Critic -> Safety Auditor) with strict artifact contracts.',
      verificationMethod: 'DAG & Handoff Schema Validator (`validateSwarmPipeline`)',
      prohibitedClaim:
        'Fabricating parallel background agent logs or multi-node cluster telemetry.',
      implementationMode: 'LOCAL_CONTRACT_EMULATION'
    },
    {
      id: 'cap-goal',
      principle: 'Goal Mode',
      nativeSupportSummary:
        'Turn-based execution driven by user prompts and tool calls.',
      reproducedWorkingPrinciple:
        'Milestone-Gated Objective Specifications requiring every acceptance criterion to pass before gate advancement.',
      verificationMethod: 'Deterministic Milestone Gate Evaluator (`evaluateGoalStatus`)',
      prohibitedClaim:
        'Claiming autonomous unprompted background execution loops across closed sessions.',
      implementationMode: 'LOCAL_CONTRACT_EMULATION'
    }
  ],
  goals: [
    {
      id: 'goal-isolation-pack',
      title: 'Establish Isolated ARGON_AGENT_LAB Operating Pack',
      objective:
        'Reproduce Kimi Work working principles (Plugins, Skills, Agent Swarm, Goal Mode) as transparent, testable contracts with zero external calls.',
      targetDeliverable:
        'Validated configuration bundle, deterministic verification engine, and interactive audit workbench.',
      constraints: [
        'Work strictly within ARGON_AGENT_LAB workspace',
        'Zero external API calls or live secrets',
        'No false claims of native platform installation'
      ],
      milestones: [
        {
          id: 'ms-1',
          index: 1,
          title: 'Isolation & Platform Honesty Baseline',
          deliverable: '9-Rule Isolation Auditor & Capability Matrix',
          rollbackCheckpoint: 'Revert any config introducing external URLs or forbidden project references',
          criteria: [
            {
              id: 'crit-101',
              label: 'No known restricted-project reference patterns detected in workspace pack',
              verificationCommandOrCheck: 'runIsolationAndHonestyAudit(packJson) -> R-02 and R-03 report no known matches',
              passed: false
            },
            {
              id: 'crit-102',
              label: 'No known external-service or credential patterns detected',
              verificationCommandOrCheck: 'runIsolationAndHonestyAudit(packJson) -> R-04 and R-05 report no known matches',
              passed: false
            },
            {
              id: 'crit-103',
              label: 'Explicit distinction between native runtime and local emulation',
              verificationCommandOrCheck: 'CapabilityMatrix contains 5 transparent boundary definitions',
              passed: false
            }
          ]
        },
        {
          id: 'ms-2',
          index: 2,
          title: 'Swarm Handoff & Skill/Plugin Contract Verification',
          deliverable: 'Validated 4-role Swarm DAG and deterministic Plugin/Skill contracts',
          rollbackCheckpoint: 'Restore default 4-role linear handoff schema',
          criteria: [
            {
              id: 'crit-201',
              label: 'All Swarm handoff steps reference valid upstream/downstream roles',
              verificationCommandOrCheck: 'validateSwarmPipeline(roles, pipeline).valid === true',
              passed: false
            },
            {
              id: 'crit-202',
              label: 'All Plugin contracts enforce LOCAL_DETERMINISTIC_ONLY isolation',
              verificationCommandOrCheck: 'validatePluginManifest(plugin).valid === true',
              passed: false
            },
            {
              id: 'crit-203',
              label: 'Unit test suite passes via Node native test runner',
              verificationCommandOrCheck: 'npx tsx --test src/utils/environmentVerifier.test.ts src/core/engine.test.ts',
              passed: false
            }
          ]
        }
      ]
    },
    {
      id: 'goal-custom-workflow',
      title: 'Verify Pre-Release Schema Migration Protocol',
      objective:
        'Run a structured multi-role review on a local data schema update before committing changes.',
      targetDeliverable:
        'Signed-off schema diff artifact with rollback plan and zero breaking field removals.',
      constraints: [
        'No destructive column drops without migration fallback',
        'All numeric fields must specify explicit bounds',
        'Local verification only'
      ],
      milestones: [
        {
          id: 'ms-3',
          index: 1,
          title: 'Schema Contract Specification',
          deliverable: 'Normalized TypeScript interface and validation rules',
          rollbackCheckpoint: 'Discard draft schema if backward-compatibility check fails',
          criteria: [
            {
              id: 'crit-301',
              label: 'Input and output field types explicitly enumerated',
              verificationCommandOrCheck: 'Schema field count >= 3',
              passed: false
            },
            {
              id: 'crit-302',
              label: 'Backward compatibility verified against existing fixtures',
              verificationCommandOrCheck: 'Fixture dry-run check',
              passed: false
            }
          ]
        }
      ]
    }
  ],
  swarmRoles: [
    {
      id: 'role-architect',
      roleName: 'Specification Architect',
      responsibility:
        'Decomposes user goal into bounded milestones, explicit constraints, and non-ambiguous acceptance criteria.',
      allowedInputs: ['User Brief', 'Capability Matrix', 'Workspace File Tree'],
      requiredOutputs: ['GoalSpec Artifact', 'Constraint Checklist'],
      forbiddenActions: [
        'Writing unverified implementation code before criteria are defined',
        'Adding unrequested external integrations'
      ]
    },
    {
      id: 'role-implementer',
      roleName: 'Deterministic Implementer',
      responsibility:
        'Builds pure logic modules and accessible UI components strictly adhering to the Specification Architect contract.',
      allowedInputs: ['GoalSpec Artifact', 'Skill Protocols', 'Plugin Contracts'],
      requiredOutputs: ['Source Modules', 'Unit Test Suite (`*.test.ts`)'],
      forbiddenActions: [
        'Calling external APIs or embedding secrets',
        'Bypassing form validation with silent fallbacks'
      ]
    },
    {
      id: 'role-critic',
      roleName: 'Verification Critic',
      responsibility:
        'Executes deterministic unit tests and browser snapshots, ranking any defects by severity before sign-off.',
      allowedInputs: ['Source Modules', 'Unit Test Suite (`*.test.ts`)', 'GoalSpec Artifact'],
      requiredOutputs: ['Verification Report', 'Defect Ledger'],
      forbiddenActions: [
        'Fabricating test outputs or file hashes',
        'Approving a milestone when any unit test fails'
      ]
    },
    {
      id: 'role-auditor',
      roleName: 'Isolation & Honesty Auditor',
      responsibility:
        'Runs 9 configured text-pattern checks over supplied artifacts for selected isolation, safety, and platform-honesty indicators; this is not a comprehensive security scan.',
      allowedInputs: ['Verification Report', 'Workspace Bundle'],
      requiredOutputs: ['IsolationAuditReport', 'Deterministic FNV-1a Digest'],
      forbiddenActions: [
        'Claiming documentation files are native platform features',
        'Claiming unconfirmed runtime model changes'
      ]
    }
  ],
  swarmPipeline: [
    {
      id: 'step-1',
      stepOrder: 1,
      fromRoleId: 'role-architect',
      toRoleId: 'role-implementer',
      artifactName: 'GoalSpec & Constraint Contract',
      requiredSchemaFields: ['objective', 'constraints', 'milestones', 'rollbackCheckpoint'],
      gateCondition: 'Every milestone has >= 1 testable acceptance criterion'
    },
    {
      id: 'step-2',
      stepOrder: 2,
      fromRoleId: 'role-implementer',
      toRoleId: 'role-critic',
      artifactName: 'Pure Logic & Test Bundle',
      requiredSchemaFields: ['modulePaths', 'unitTestFile', 'exportedValidators'],
      gateCondition: 'All modules compile cleanly and export pure deterministic functions'
    },
    {
      id: 'step-3',
      stepOrder: 3,
      fromRoleId: 'role-critic',
      toRoleId: 'role-auditor',
      artifactName: 'Verified Build Evidence',
      requiredSchemaFields: ['unitTestsPassed', 'verifiedJourneys', 'openHighDefects'],
      gateCondition: 'unitTestsPassed === true && openHighDefects === 0'
    }
  ],
  skills: [
    {
      id: 'skill-goal-decomposition',
      name: 'goal-mode-decomposition',
      triggerCondition:
        'Activate when a complex multi-step engineering request requires milestone gating and rollback checkpoints.',
      scope: 'Task planning, acceptance criteria authoring, and state progression verification.',
      guardrails: [
        'Never mark a milestone gate as VERIFIED while any criterion remains false.',
        'Always attach a concrete rollback checkpoint to every milestone.',
        'Keep pure state evaluation decoupled from DOM rendering.'
      ],
      verificationChecklist: [
        'Objective statement is specific and measurable',
        'Each milestone defines a clear deliverable',
        'Every criterion specifies an exact check or assertion'
      ]
    },
    {
      id: 'skill-swarm-handoff',
      name: 'swarm-role-separation',
      triggerCondition:
        'Activate when coordinating design, implementation, critique, and safety auditing within a single-agent workspace.',
      scope: 'Sequential role handoff contracts and artifact schema validation.',
      guardrails: [
        'Do not claim multiple background LLM processes are running concurrently.',
        'Ensure the Verification Critic role evaluates actual test and DOM state rather than author intent.',
        'Require the Isolation Auditor role to pass before final delivery.'
      ],
      verificationChecklist: [
        'No role hands off to itself',
        'Every handoff step defines requiredSchemaFields',
        'Pipeline terminates with an audit or verification role'
      ]
    },
    {
      id: 'skill-platform-honesty',
      name: 'platform-honesty-and-isolation',
      triggerCondition:
        'Always active across all files, UI copy, and configuration exports in ARGON_AGENT_LAB.',
      scope: 'Checks for selected restricted-project references, known external-call and credential patterns, and runtime capability claims; these heuristics do not prove complete isolation.',
      guardrails: [
        'Never reference or modify forbidden projects.',
        'Never invoke external messaging, webhook, or AI APIs.',
        'Never claim markdown docs are native platform extensions.'
      ],
      verificationChecklist: [
        'All 9 configured pattern checks report no matches for the serialized pack (heuristic screening only)',
        'Content digest is computed deterministically from real string bytes',
        'Runtime model status explicitly states platform confirmation policy'
      ]
    }
  ],
  plugins: [
    {
      id: 'plugin-digest-verifier',
      name: 'local-fnv1a-digest-verifier',
      purpose:
        'Computes deterministic 64-bit FNV-1a hex digests of configuration artifacts to verify integrity without external crypto services.',
      isolationMode: 'LOCAL_DETERMINISTIC_ONLY',
      externalNetworkCalls: false,
      inputSchema: {
        payload: 'string (UTF-8 serialized configuration or markdown content)'
      },
      outputSchema: {
        digest: 'string (fnv1a64:<16-hex-chars>)',
        byteLength: 'number'
      },
      safetyInvariants: [
        'Pure synchronous computation over input string',
        'Zero network I/O or external dependencies',
        'Deterministic output for identical byte sequences'
      ]
    },
    {
      id: 'plugin-schema-gate',
      name: 'swarm-handoff-schema-gate',
      purpose:
        'Validates handoff artifacts between sequential agent roles to prevent missing fields or circular role graphs.',
      isolationMode: 'LOCAL_DETERMINISTIC_ONLY',
      externalNetworkCalls: false,
      inputSchema: {
        roles: 'SwarmAgentRole[]',
        steps: 'SwarmHandoffStep[]'
      },
      outputSchema: {
        valid: 'boolean',
        errors: 'string[]',
        roleCoverageRatio: 'number'
      },
      safetyInvariants: [
        'Rejects self-referential handoff steps',
        'Rejects steps with empty requiredSchemaFields',
        'Requires terminal step to target a critic or auditor role'
      ]
    },
    {
      id: 'plugin-isolation-scanner',
      name: 'workspace-isolation-scanner',
      purpose:
        'Scans workspace configuration bundles for forbidden project names, external API URLs, secret keys, and false native-feature claims.',
      isolationMode: 'LOCAL_DETERMINISTIC_ONLY',
      externalNetworkCalls: false,
      inputSchema: {
        rawContent: 'string (JSON or Markdown bundle)'
      },
      outputSchema: {
        overallPassed: 'boolean',
        passedCount: 'number',
        rules: 'IsolationRuleCheck[]'
      },
      safetyInvariants: [
        'Blocks any reference to forbidden external projects',
        'Blocks live external endpoints (WhatsApp, Meta, n8n, OpenAI, Gemini APIs)',
        'Blocks claims of automatic native plugin installation'
      ]
    }
  ]
};
