# TaskFlow REST API Reference

Base URL: `http://localhost:5000/api`

## Health
- `GET /health` — Returns API status and active database driver (`postgresql` or `pglite`).

## Authentication & Profile (`/api/auth`)
- `POST /auth/register` — Register a new user account and receive a JWT token.
- `POST /auth/login` — Authenticate and receive a JWT token.
- `GET /auth/me` *(Auth)* — Fetch current authenticated user.
- `PATCH /auth/profile` *(Auth)* — Update profile name, self-reported expertise, usage frequency, and workspace UI mode preference.
- `GET /auth/activity` *(Auth)* — Fetch recent workspace activity history.

## Tasks (`/api/tasks`)
- `GET /tasks?search=&category=&priority=&status=&sort=&session_id=` — List tasks with search, filters, and sorting.
- `POST /tasks` — Create a new task.
- `PATCH /tasks/:id` — Update task fields (title, description, priority, category, status, due_date).
- `DELETE /tasks/:id` — Soft-delete a task.
- `POST /tasks/bulk` — Apply bulk `status`, `priority`, or `delete` operations to an array of `task_ids`.

## Expertise Engine (`/api/expertise`)
- `GET /expertise/profiles` — Return the complete adaptation rule profiles (`static`, `novice`, `intermediate`, `expert`).
- `GET /expertise/rules` — Return the active configurable expertise weights and thresholds.
- `GET /expertise/my-profile` *(Auth)* — Resolve the logged-in user's workspace UI profile.
- `PUT /expertise/rules` *(Researcher)* — Save a new versioned set of expertise classification weights and thresholds.
- `POST /expertise/simulate` *(Researcher)* — Simulate classification output for sample usage frequency, speed, and error inputs.

## Experimental Runner (`/api/experiment`)
- `GET /experiment/config` — Return current study configuration.
- `POST /experiment/participants` — Record informed consent, create anonymized participant ID, assign counterbalanced order, and seed calibration sandbox.
- `POST /experiment/participants/:id/complete-calibration` — Compute expertise classification from calibration telemetry, log adaptation decisions, and create experimental sessions.
- `POST /experiment/sessions/:id/start` — Start an experimental condition block.
- `POST /experiment/sessions/:id/complete` — Mark an experimental condition block complete.
- `POST /experiment/task-runs/start` — Start timing a standardized task.
- `POST /experiment/task-runs/:id/error` — Record an interaction error (`error_type`, `details`).
- `POST /experiment/task-runs/:id/complete` — Record `duration_ms`, `success`, `interaction_count`, `error_count`, and `recovered_from_error`.
- `POST /experiment/participants/:id/feedback` — Store optional qualitative feedback.
- `POST /experiment/participants/:id/withdraw` — Mark participant as withdrawn and exclude from analytics/exports.

## Questionnaires (`/api/questionnaires`)
- `POST /questionnaires/submit` — Validate, score, and persist `sus`, `nasa_tlx`, or `perceived_control` for a session.
- `GET /questionnaires/session/:sessionId` — Retrieve questionnaire responses for a session.

## Researcher Dashboard (`/api/researcher`, Researcher Role Required)
- `GET /researcher/analytics` — Aggregated KPIs, Expertise × Condition matrix, task-level comparisons, and participant list.
- `PUT /researcher/experiment-config` — Update study design mode, NASA-TLX mode, and condition blinding.
- `PATCH /researcher/participants/:id/override` — Override a participant's expertise group with mandatory justification.
- `GET /researcher/adaptation-logs` — View recorded adaptation decisions.
- `POST /researcher/demo-data/generate` — Seed clearly flagged synthetic demo records (`is_synthetic_demo = TRUE`).
- `DELETE /researcher/demo-data` — Remove all synthetic demo records.
- `GET /researcher/export/:dataset` — Download CSV (`task_runs`, `questionnaires`, or `participants`).
