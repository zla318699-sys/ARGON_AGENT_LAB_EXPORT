---
name: n8n-workflow-audit
description: Structured static inspection checklist for reviewing workflow JSON definitions offline without executing, importing, or connecting to n8n.
---

# Skill Protocol: n8n Workflow Audit Checklist (`n8n-workflow-audit`)

## 1. Explicit Capability Honesty Disclaimer

> **CRITICAL HONESTY BOUNDARY**: This file (`skills/n8n-workflow-audit/SKILL.md`) is a **static, instruction-based review checklist** for human or agent reasoning.
>
> - **It is NOT an executable n8n workflow analyzer, graph parser, schema compiler, or runtime execution engine.**
> - Google AI Studio does not natively parse or execute n8n workflows via this file.
> - In accordance with `ARGON_AGENT_LAB` isolation rules, **no external workflow JSON (including any AI Learning OS workflow) is opened, imported, reconstructed, or repaired in this workspace.**

---

## 2. Offline Conceptual Review Checklist

When a future isolated audit task requires reviewing a static workflow specification document, apply these conceptual inspection criteria manually:

1. **Credential & Secret Hygiene**:
   - Check that node parameter blocks do not embed raw bearer tokens, API keys, or hardcoded Basic Auth passwords.
   - Verify that external service credentials are not committed in plain text.
2. **Trigger & Webhook Isolation**:
   - Identify all inbound webhook or schedule triggers and verify they do not expose unauthenticated write operations.
3. **Deterministic Error Handling**:
   - Check whether external HTTP or database nodes define explicit error branches or retry ceilings rather than failing silently.
4. **Payload Schema Continuity**:
   - Trace expressions (`$json`, `$node[...]`) across adjacent nodes on paper/inspection to spot references to renamed or dropped upstream fields.

---

## 3. Guardrails in ARGON_AGENT_LAB

- Do **not** connect to any live n8n instance (`n8n.cloud` or self-hosted webhook endpoints).
- Do **not** import or reconstruct any AI Learning OS workflow inside `ARGON_AGENT_LAB`.
- Do **not** claim that presence of this `SKILL.md` file gives the application automated n8n workflow analysis or repair capabilities.
