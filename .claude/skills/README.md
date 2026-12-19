# Project skills and MCP servers for ASCEND

Copied on 19 Dec 2026 from the GitHub repositories in the ASCEND plan's Skills table, so any agent building in
this repository can use them. Files are copied as published. No install script, hook or binary was run, and none
is wired up here.

Changes made while copying: three folders take a prefix so names don't collide (`emil-animate`,
`motion-animate`, `motion-upgrade`, with the `name:` line changed to match), the three Vercel skills keep their
own `vercel-` names, and `.zip` bundles were left out.

| Skills | Source repository | Commit | Licence |
| --- | --- | --- | --- |
| `vercel-react-best-practices`, `vercel-composition-patterns`, `vercel-react-view-transitions`, `web-design-guidelines` | vercel-labs/agent-skills | `18e8440f8e9e` | MIT (stated in the repository README and skill metadata) |
| `motion-animate`, `css-spring`, `motion-upgrade` | motiondivision/ai-kit | `293de53a125d` | MIT (stated in its package and plugin manifests) |
| `emil-animate`, `emil-design-eng`, `review-animations`, `improve-animations`, `animation-performance`, `animation-vocabulary`, `apple-design`, `ask-emil`, `ask-sonner`, `break-ui`, `choreograph`, `find-animation-opportunities`, `fix-layout-shift`, `gestures`, `interrupt-ui`, `learn-taste`, `mobile-native`, `pick-ui-library`, `prototype`, `remove-animations`, `ui-research` | emilkowalski/skills | `82d613b20ae1` | MIT, `LICENSES/emilkowalski-skills.txt` |
| `brainstorming`, `writing-plans`, `executing-plans`, `test-driven-development`, `systematic-debugging`, `verification-before-completion`, `requesting-code-review`, `receiving-code-review`, `subagent-driven-development`, `dispatching-parallel-agents`, `using-git-worktrees`, `finishing-a-development-branch`, `using-superpowers`, `writing-skills` | obra/superpowers | `522986dabe61` | MIT, `LICENSES/obra-superpowers.txt` |
| `karpathy-guidelines` | forrestchang/andrej-karpathy-skills | `2c606141936f` | MIT (stated in the repository README and plugin manifest) |
| `frontend-design`, `webapp-testing` | anthropics/skills | `c82f95bc9d46` | Apache 2.0, `LICENSE.txt` in each folder |

## Left out, and why

| Skill | Reason |
| --- | --- |
| `impeccable` (pbakaus/impeccable) | Its instructions run a launcher that downloads and executes a binary engine from GitHub releases. |
| `taste-skill` (Leonxlnx/taste-skill) | It ships a Stop hook that runs its own script automatically, and the folder is about 122 MB of assets. |
| `shadcn` (shadcn-ui/ui) | It runs `npx shadcn@latest` when loaded, and its workflow keeps running the latest CLI from npm. |
| `find-skills` (vercel-labs/skills) | Its whole job is installing more skills from the internet with `npx skills add`. |
| Motion `docs`, `performance-audit`, `add-component`, `transition-preview` and the `motion` router | They depend on paid Motion+ or MotionScore. |
| `diagnosing-superpowers` | It drafts GitHub issues from session transcripts, and it isn't needed for ASCEND. |
| `write-swift`, `animate-expo` (emilkowalski/skills) | Native iOS and Expo; ASCEND is a web PWA. |
| UI/UX Pro Max, Three.js skills, Opace skills, anything WebGL or shader | Excluded by the plan for Phase 1. |

`ask-emil` still lists the two Emil skills left out above, and the Superpowers skills sometimes refer to each
other as `superpowers:<name>`; here each one is just `<name>`.

## MCP servers (`/.mcp.json`)

Eight servers from the ASCEND plan and your own tools, set up for Claude Code at the repository root. Each one is pinned where its
project allows it. Nothing was installed or run when they were added; Claude Code asks before it starts a
project server for the first time.

| Server | What it's for | Setup, from the project's own docs |
| --- | --- | --- |
| `chrome-devtools` | Inspect the running app: console errors, network, performance traces. | `chrome-devtools-mcp@1.17.0` (ChromeDevTools/chrome-devtools-mcp). `--isolated` uses a throwaway Chrome profile instead of your own, and `--no-usage-statistics` turns off the usage data Google collects by default. |
| `shadcn` | Search and view shadcn registry components. | The shadcn CLI's own MCP server, `shadcn@4.24.1 mcp`. It can also install components into the project, so review what it adds. |
| `motion` | Search Motion's documentation for animation work. | Motion's free hosted server at `https://mcp.motion.dev`, no key. The Motion+ server (`/plus`) needs a paid account and is not configured. Hosted, so there is no version to pin. |
| `skillspector` | Scan a skill or MCP server for security problems before adding it. | `skillspector[mcp]==2.14.0` (NVIDIA/skillspector), run through `uvx`, so it needs `uv` and Python 3.13. Call `scan_skill` with `use_llm: false` for a static scan that needs no API key; its LLM stage needs a provider key. Static scans can still send dependency names and versions to OSV.dev. |
| `playwright` | Drive a real browser to test flows end to end. | `@playwright/mcp@0.0.88` (microsoft/playwright-mcp), with `--isolated` so it keeps no browser profile between runs. |
| `github` | Read the repository, issues and pull requests from inside the agent. | GitHub's hosted server, read-only (`/mcp/readonly`), as the plan asks. It reads your token from the `GITHUB_PERSONAL_ACCESS_TOKEN` environment variable; no token is stored in the repository. Without that variable it won't connect. |
| `n8n` | Run and manage your local n8n workflows from the agent. | n8n's built-in instance-level MCP server (from n8n 2.33.0), at `${N8N_BASE_URL}/mcp-server/http`, defaulting to `http://localhost:5678`. It sends the token in `N8N_MCP_TOKEN` as a bearer token. It only works from your own laptop, where n8n runs. |
| `figma` | Read Figma designs and tokens while building. | Figma's official remote server, `https://mcp.figma.com/mcp`. You sign in through your browser (OAuth): run `/mcp`, choose `figma`, then Authenticate. No token is stored. |

### Setting up n8n on Windows

1. In n8n, open **Instance settings → Instance-level MCP**, turn on **Enable MCP access**, then **Connect** and the **API key** tab. Copy the token now: n8n shows it once.
2. In PowerShell, save it for your user (it stays out of the repository):

   ```powershell
   setx N8N_MCP_TOKEN "paste-the-token-here"
   setx N8N_BASE_URL "http://localhost:5678"
   ```

   `N8N_BASE_URL` is only needed if n8n isn't on port 5678.
3. Close and reopen the terminal, then start Claude Code in ARGON. It asks once before it connects to a project server.

If the token leaks, rotate it in the same dialog. That revokes the old one.
