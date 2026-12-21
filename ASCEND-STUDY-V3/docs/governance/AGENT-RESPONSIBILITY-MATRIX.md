# Agent responsibility matrix

The spec names eight agents (section 21). None exists under that exact name in this environment, so each
role maps to an agent type that does exist in the Agent tool. Agents run one at a time. Every real
invocation is logged in `TOOL-USAGE-LOG.jsonl` with the agent id the tool returned. A role handled by the
main session is marked "main session", which means no agent was invoked for it.

| Spec role | Agent type used | Responsibilities | Invocations |
| --- | --- | --- | --- |
| software-architect | feature-dev:code-architect | Database, module boundaries, API contracts | see log |
| full-stack-engineer | main session | Frontend, backend, integration | main session |
| ui-ux-director | main session (design skills) | Identity, design system, flows, responsiveness, accessibility | main session |
| motion-design-agent | main session (motion skills) | 2D and 3D motion, transitions, micro-interactions | main session |
| visual-explanation-agent | main session | Interactive models and simulations | main session |
| zain-study-tutor | main session (zsu skills) | Learning method, recall, questions, content | main session |
| testing-agent | code-modernization:test-engineer | TDD, integration, E2E, regression | see log |
| security-auditor | code-modernization:security-auditor | Auth, permissions, tenant isolation, privacy, threat model | see log |
