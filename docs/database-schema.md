# Database Schema & Research Data Dictionary

The complete PostgreSQL DDL is located in [schema.sql](../server/src/db/schema.sql).

## 1. Core Application Tables

| Table | Purpose | Key Columns |
| :--- | :--- | :--- |
| `users` | Registered TaskFlow users & researchers | `id`, `name`, `email`, `password_hash`, `role` (`participant`\|`researcher`), `self_reported_expertise`, `usage_frequency_rating`, `ui_mode_preference`, `login_count` |
| `tasks` | Workspace & experimental sandbox tasks | `id`, `user_id`, `session_id` (nullable — isolates experiment tasks), `title`, `description`, `priority`, `category`, `status`, `due_date`, `is_deleted` |
| `activity_logs` | Audit trail of task actions | `id`, `user_id`, `task_id`, `session_id`, `action`, `details_json`, `created_at` |

## 2. HCI Experiment & Telemetry Tables

| Table | Purpose | Key Columns |
| :--- | :--- | :--- |
| `experiment_config` | Researcher-controlled study settings | `design_mode` (`within_subject`\|`between_subject`), `nasa_tlx_mode` (`raw`\|`weighted`), `blind_condition_labels`, `enable_calibration`, `ethics_notice` |
| `expertise_rules_config` | Versioned configurable classification rules | `id`, `version_name`, `is_active`, `weights_json`, `thresholds_json`, `notes`, `updated_by` |
| `participants` | Anonymized study participants | `id`, `anonymous_code` (`P-001`), `consent_given`, `withdrawn`, `self_reported_usage_frequency`, `assigned_expertise_group`, `classification_score`, `classification_reason`, `is_overridden`, `override_reason`, `counterbalance_order`, `is_synthetic_demo` |
| `experiment_sessions` | Individual calibration or condition blocks | `id`, `participant_id`, `interface_condition` (`calibration`\|`static`\|`adaptive`), `active_ui_profile`, `task_set` (`calibration`\|`set_a`\|`set_b`), `phase_order`, `blind_label`, `status` |
| `task_runs` | Per-task behavioral telemetry | `id`, `session_id`, `participant_id`, `task_code`, `started_at`, `completed_at`, `duration_ms`, `success`, `error_count`, `interaction_count`, `recovered_from_error` |
| `interaction_errors` | Detailed error taxonomy log | `id`, `task_run_id`, `error_type`, `details`, `recovered`, `occurred_at` |
| `adaptation_logs` | Reproducible log of every adaptation decision | `id`, `participant_id`, `session_id`, `rules_version_id`, `computed_metrics_json`, `resulting_profile`, `applied_adaptations_json`, `reason` |
| `questionnaire_responses` | Post-condition SUS, NASA-TLX, Perceived Control | `id`, `session_id`, `participant_id`, `interface_condition`, `instrument`, `raw_answers_json`, `computed_score`, `subscores_json` |

## 3. CSV Export Data Dictionary (`task_runs.csv`)

- `participant_id`: Anonymized code (e.g., `P-001`; `DEMO-001` only when synthetic preview is explicitly enabled).
- `expertise_group`: Between-subjects factor (`novice`, `intermediate`, `expert`).
- `interface_condition`: Within-subjects factor (`static`, `adaptive`).
- `active_ui_profile`: Concrete UI variant rendered (`static`, `novice`, `intermediate`, `expert`).
- `counterbalance_order`: Assigned order (`static_first`, `adaptive_first`, `static_only`, `adaptive_only`).
- `task_id`: Standardized task identifier (`T1`–`T8`).
- `duration_ms`: Task completion time in milliseconds (primary DV for RQ1 / H1).
- `success`: Boolean completion indicator.
- `error_count`: Number of logged errors during the task (primary DV for RQ2 / H2).
- `interaction_count`: Total clicks/actions performed during the task.
- `recovered_from_error`: `true` if the participant encountered $\ge 1$ error and still completed the task successfully.
