# INTEGRATION_POLICY — Local Plugin & External Service Governance

## 1. Core Isolation Mandate

`ARGON_AGENT_LAB` operates under a strict **Local-Only, Zero-External-Integration Policy**. Neither the application, its local plugin contracts, nor its verification test suites may connect to external APIs, webhooks, or third-party cloud services.

---

## 2. Prohibited External Services and Projects

1. **Prohibited External APIs**:
   - No calls to WhatsApp or Meta Graph APIs.
   - No calls to n8n webhook URLs, n8n REST APIs, or external automation servers.
   - No calls to OpenAI APIs, Google Gemini REST/SDK endpoints, or any other external LLM provider from the generated application or its test suite.
2. **Prohibited Sibling Project Access**:
   - Never open, import, read, reconstruct, or modify external projects or workflows outside the `ARGON_AGENT_LAB` workspace.
3. **Zero Live Credentials**:
   - Never request API keys, OAuth tokens, webhook secrets, or database connection strings in UI forms, `.env` files, or test fixtures.

---

## 3. What "Plugins" Mean in ARGON_AGENT_LAB

Google AI Studio does not automatically install workspace JSON or Markdown files as native platform plugins. Within `ARGON_AGENT_LAB`:

- **Executable Local Utilities**: Functions implemented in TypeScript inside `src/utils/` and `src/core/` (such as `environmentVerifier.ts` and `engine.ts`) are genuine local code modules executed by Node.js during testing or by the browser during UI inspection.
- **Plugin Contract Manifests**: Structured definitions of input schemas, output schemas, and safety invariants (`isolationMode: 'LOCAL_DETERMINISTIC_ONLY'`, `externalNetworkCalls: false`). They document and validate boundaries for local deterministic helpers.
- **Prohibited Representation**: Never describe `plugins/INTEGRATION_POLICY.md` or any JSON plugin manifest as a natively installed Google AI Studio extension.

---

## 4. Enforcement in Automated Verification

Every file inspected by `src/utils/environmentVerifier.ts` is scanned against:
- External URL and SDK invocation patterns (`https://api...`, live SDK client constructors).
- Credential token patterns (secret key prefixes, cloud API key tokens, and PEM private-key headers).
- Enabled network flags (`"externalNetworkCalls": true`).

Any violation causes `verifyWorkspaceEnvironment()` and `node --test` to fail immediately with an explicit rule citation.
