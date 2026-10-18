export type PrincipleCategory =
  | 'Runtime Model'
  | 'Plugins'
  | 'Skills'
  | 'Agent Swarm'
  | 'Goal Mode';

export interface CapabilityBoundaryItem {
  id: string;
  principle: PrincipleCategory;
  nativeSupportSummary: string;
  reproducedWorkingPrinciple: string;
  verificationMethod: string;
  prohibitedClaim: string;
  implementationMode: 'PLATFORM_CONTROLLED' | 'LOCAL_CONTRACT_EMULATION';
}

export interface CriterionItem {
  id: string;
  label: string;
  verificationCommandOrCheck: string;
  passed: boolean;
}

export interface MilestoneGate {
  id: string;
  index: number;
  title: string;
  deliverable: string;
  rollbackCheckpoint: string;
  criteria: CriterionItem[];
}

export interface GoalSpec {
  id: string;
  title: string;
  objective: string;
  targetDeliverable: string;
  constraints: string[];
  milestones: MilestoneGate[];
}

export interface SwarmAgentRole {
  id: string;
  roleName: string;
  responsibility: string;
  allowedInputs: string[];
  requiredOutputs: string[];
  forbiddenActions: string[];
}

export interface SwarmHandoffStep {
  id: string;
  stepOrder: number;
  fromRoleId: string;
  toRoleId: string;
  artifactName: string;
  requiredSchemaFields: string[];
  gateCondition: string;
}

export interface SkillProtocol {
  id: string;
  name: string;
  triggerCondition: string;
  scope: string;
  guardrails: string[];
  verificationChecklist: string[];
}

export interface PluginContract {
  id: string;
  name: string;
  purpose: string;
  isolationMode: 'LOCAL_DETERMINISTIC_ONLY';
  externalNetworkCalls: boolean;
  inputSchema: Record<string, string>;
  outputSchema: Record<string, string>;
  safetyInvariants: string[];
}

export interface IsolationRuleCheck {
  ruleId: string;
  title: string;
  description: string;
  passed: boolean;
  findings: string[];
}

export interface IsolationAuditReport {
  contentDigest: string;
  byteLength: number;
  overallPassed: boolean;
  passedCount: number;
  totalRules: number;
  rules: IsolationRuleCheck[];
}

export interface ArgonAgentLabPack {
  packName: string;
  packVersion: string;
  runtimeModelDeclaration: {
    declaredModelId: string;
    confirmationPolicy: string;
    nativeClaimsPolicy: string;
  };
  capabilityMatrix: CapabilityBoundaryItem[];
  goals: GoalSpec[];
  swarmRoles: SwarmAgentRole[];
  swarmPipeline: SwarmHandoffStep[];
  skills: SkillProtocol[];
  plugins: PluginContract[];
}
