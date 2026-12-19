# Project skills for ASCEND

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
