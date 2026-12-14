# TaskFlow System Architecture

## 1. High-Level Architecture

TaskFlow follows a clean 3-tier web architecture designed for maintainability and experimental reproducibility:

1. **Presentation Layer (`client/` — React + Vite + Tailwind CSS):**
   - `AuthContext`: Manages JWT session state and role-based routing (`participant` vs. `researcher`).
   - `AdaptationContext`: Resolves the active UI profile (`static`, `novice`, `intermediate`, `expert`) from the backend.
   - `TaskWorkspaceView`: A single unified task-management component that adapts its layout, density, toolbar, shortcuts, and bulk actions purely from the active `profile` object while calling identical task APIs and telemetry hooks.
   - `ExperimentPortalPage`: Orchestrates consent, baseline calibration, AB/BA counterbalanced conditions, automated task verification, millisecond timing, error/recovery tracking, and post-condition surveys.
   - `ResearcherDashboardPage`: Provides analytics, Recharts visualizations, rule configuration, participant overrides, adaptation audit logs, and CSV exports.

2. **Application & Research Engine Layer (`server/` — Node.js + Express):**
   - `auth.routes.js` & `tasks.routes.js`: Core SaaS authentication, task CRUD, filtering, sorting, bulk operations, and activity logging.
   - `expertiseService.js`: Transparent, configurable rule-based expertise classifier and adaptation decision logger.
   - `experimentService.js`: Manages anonymized participant enrollment, AB/BA counterbalancing, isolated sandbox task seeding (Calibration, Set A, Set B), and session lifecycle.
   - `questionnaireService.js`: Implements standard SUS (0–100), NASA-TLX (Raw & Weighted 0–100), and custom Perceived Control scoring.
   - `analyticsService.js`: Aggregates metrics by expertise × condition, generates RFC-4180 CSV exports, and isolates synthetic demo data from real study records.

3. **Persistence Layer (PostgreSQL):**
   - Standard PostgreSQL schema (`server/src/db/schema.sql`) with foreign keys, check constraints, and JSONB columns for raw questionnaire responses and adaptation audit snapshots.
   - Connects via `pg.Pool` when `DATABASE_URL` is configured, and seamlessly falls back to embedded PostgreSQL (`@electric-sql/pglite`) during local development if `DATABASE_URL` is unset.

## 2. Experimental Isolation Guarantees

- **Sandbox Isolation:** Experimental tasks carry a `session_id` and are completely isolated from normal workspace tasks (`session_id IS NULL`).
- **Frozen Classification:** A participant's expertise group is determined at the end of the Baseline Calibration Phase and locked for the duration of the experimental sessions so mid-task UI shifts do not confound timing or error measurements.
- **Identical Telemetry:** Both Static and Adaptive sessions invoke the exact same `experimentHooks` inside `TaskWorkspaceView`.
