# ARGON_AGENT_LAB — Configuration & Verification Pack

## Purpose & Scope

`ARGON_AGENT_LAB` is an isolated, self-contained agent operating environment and verification pack. It reproduces the structured working principles of **Plugins**, **Skills**, **Agent Swarm**, and **Goal Mode** as transparent, testable local contracts and workflow gates designed for use with **Gemini 4 Argon** in Google AI Studio when that model is available in the platform runtime.

> **Transparency Notice**: This file and the accompanying JSON/TypeScript modules are workspace documentation and local verification logic. They are **not** automatically installed native platform extensions, background daemons, or unconfirmed model overrides.

---

## 1. Platform Reality vs. Workspace Emulation Matrix

| Working Principle | Native Google AI Studio Runtime Support | ARGON_AGENT_LAB Reproduction Mechanism | Prohibited False Claim |
| :--- | :--- | :--- | :--- |
| **Model Runtime (`models/gemini-4-argon`)** | Platform-controlled model selector and environment metadata. | Reads platform-provided context transparently; never overrides or spoofs model selection in client code. | Never claim the runtime model changed unless explicitly confirmed by the platform environment. |
| **Plugins** | Built-in platform tool declarations only. | Reproduced as **Local Deterministic Contract Manifests** with strict JSON input/output schemas and zero external network calls. | Do not claim local JSON manifests register native platform plugins automatically. |
| **Skills** | Workspace `SKILL.md` instruction files read on demand via file tools. | Reproduced as **Structured Skill Protocols** combining trigger conditions, domain constraints, and explicit verification checklists. | Do not describe markdown skill files as self-executing background extensions. |
| **Agent Swarm** | Single active agent turn per request in standard applet workspace. | Reproduced as **Role-Separated Multi-Stage Handoff Contracts** (Architect -> Implementer -> Verifier -> Safety Auditor) with validated artifact schemas. | Do not fabricate concurrent multi-container agent activity or background swarm threads. |
| **Goal Mode** | Standard prompt-response turn execution. | Reproduced as **Milestone-Gated Objective Specifications** where progression requires deterministic acceptance criteria verification. | Do not claim autonomous background loops run when the browser tab or turn is idle. |

---

## 2. Project Isolation & Safety Invariants

1. **Workspace Containment**: Operates strictly within the `ARGON_AGENT_LAB` workspace root.
2. **Forbidden Project Separation**: Zero imports, reads, reconstructions, or modifications of external projects or workflows.
3. **Zero External Network Calls**: The application and its test suite make zero calls to external messaging, automation, or LLM endpoints.
4. **Zero Live Secrets**: No API key inputs, OAuth prompts, or live secret tokens are requested or stored.
5. **No External Deployment**: Local build and verification only.
6. **Non-Fabricated Evidence**: All unit test results (`node --test`), FNV-1a content digests, and schema validation checks are computed deterministically from actual inputs.
