# Tool routing matrix

Which skill, MCP server, agent or CLI each kind of task uses. "Mandatory" tools are counted in
`TOOLCHAIN-COVERAGE.md`. A tool that cannot be called is logged as BLOCKED, never replaced silently.

| Task kind | Skills (load only when needed) | MCP / CLI | Agent (sequential) |
| --- | --- | --- | --- |
| Architecture, schema, module boundaries | karpathy-guidelines, writing-plans | Context7 (library APIs) | feature-dev:code-architect |
| Backend implementation | test-driven-development, systematic-debugging | pytest, ruff, mypy, Context7 | — (main session) |
| Security (auth, RLS, CSRF, uploads) | test-driven-development | bandit, semgrep, gitleaks, pip-audit, osv-scanner | code-modernization:security-auditor |
| Design system and screens | hallmark, frontend-design, web-design-guidelines, ascend-design-system-patterns, ascend-responsive-design | shadcn MCP (component reference), Figma (blocked: see D-012) | — |
| Arabic, RTL, microcopy | ascend-arabic-rtl, arabic-ux-microcopy | — | — |
| Motion | emil-design-eng, motion-animate, educational-motion-review | Motion Docs MCP (BLOCKED) | — |
| React structure and performance | vercel-react-best-practices, vercel-composition-patterns | Chrome DevTools MCP, Lighthouse | vercel:performance-optimizer (optional) |
| Learning engine and content | zsu-master-tutor, zsu-memory-coach | — | — |
| Simulations and 3D | — (no Three.js skill on disk) | Context7 (three, R3F) | — |
| Testing (unit, E2E, a11y) | test-driven-development, webapp-testing | Playwright (CLI + MCP), axe-core, fast-check, Hypothesis | code-modernization:test-engineer |
| Completion claims | verification-before-completion | all gates via scripts/ci_local.sh | feature-dev:code-reviewer |
| New third-party skills | — | SkillSpector before loading | — |
