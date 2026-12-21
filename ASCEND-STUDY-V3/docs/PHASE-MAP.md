# PHASE-MAP: modules, code and tasks

The build runs as one continuous delegation without phases (spec section 0). This map ties each product
module to its backend module, its frontend feature folder, its routes and the internal task that builds it.
Status per item lives in `REQUIREMENTS-TRACEABILITY.md`.

| Module | Backend (`api/ascend_api/modules/`) | Frontend (`web/src/features/`) | Main routes | Task |
| --- | --- | --- | --- | --- |
| Identity, tenancy, settings | `identity` | `auth`, `settings` | `/login`, `/tenants`, `/settings`, `/members` | T02, T03 |
| M1 Home & Dashboard | `cortex` (reads), `academic`, `planner`, `memory` services | `home` | `/` | T04, T11 |
| M2 Study Environment | `learning` (sessions), `materials` (notes, highlights) | `study` | `/study`, `/study/:sessionId` | T05 |
| M3 Smart Learning | `learning` | `learning` | `/learn/:conceptId`, `/mastery` | T06 |
| M4 Materials & Knowledge | `materials`, `academic` | `materials` | `/library`, `/library/:documentId`, `/search`, `/subjects/:code` | T04, T05 |
| M5 Exams & Assessments | `assessment` | `exams` | `/exams`, `/exams/:examId`, `/attempts/:attemptId` | T07 |
| M6 Study Planner | `planner` | `planner` | `/planner` | T08 |
| M7 Memory & Revision | `memory` | `memory` | `/review`, `/mindmap/:subject` | T08 |
| M8 Teacher & Institution Studio | `studio`, `identity` (members) | `studio` | `/studio`, `/studio/students`, `/studio/content`, `/studio/assignments`, `/studio/institution` | T09 |
| M9 Interactive Knowledge & Simulation | `simulation`, `academic` (graph) | `simulation`, `sim-engine/` | `/labs`, `/labs/:simKey`, `/graph` | T06, T10 |
| M10 CORTEX & Intelligence | `cortex` | `cortex` | `/cortex` | T11 |

Module boundaries: a backend module reads another module's data only through that module's public
service functions (`service.py`), never its tables. `api/tests/test_boundaries.py` enforces this by
parsing imports.
