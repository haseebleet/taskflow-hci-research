-- TaskFlow — PostgreSQL Database Schema
-- Compatible with PostgreSQL 14+ and PGlite (embedded PostgreSQL)

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'participant' CHECK (role IN ('participant', 'researcher')),
  self_reported_expertise VARCHAR(20) DEFAULT 'intermediate' CHECK (self_reported_expertise IN ('novice', 'intermediate', 'expert')),
  usage_frequency_rating INTEGER DEFAULT 3 CHECK (usage_frequency_rating BETWEEN 1 AND 5),
  ui_mode_preference VARCHAR(20) DEFAULT 'adaptive' CHECK (ui_mode_preference IN ('static', 'adaptive')),
  preferences_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  login_count INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS experiment_config (
  id SERIAL PRIMARY KEY,
  design_mode VARCHAR(30) NOT NULL DEFAULT 'within_subject' CHECK (design_mode IN ('within_subject', 'between_subject')),
  nasa_tlx_mode VARCHAR(20) NOT NULL DEFAULT 'raw' CHECK (nasa_tlx_mode IN ('raw', 'weighted')),
  blind_condition_labels BOOLEAN NOT NULL DEFAULT TRUE,
  enable_calibration BOOLEAN NOT NULL DEFAULT TRUE,
  study_title VARCHAR(255) NOT NULL DEFAULT 'An Empirical Evaluation of Expertise-Based Adaptive User Interfaces',
  ethics_notice TEXT NOT NULL DEFAULT 'Pending departmental ethics approval. Do not collect real participant data until approval is granted.',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS expertise_rules_config (
  id SERIAL PRIMARY KEY,
  version_name VARCHAR(80) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  weights_json JSONB NOT NULL DEFAULT '{"usage_frequency": 0.30, "speed": 0.35, "error_rate": 0.35}'::jsonb,
  thresholds_json JSONB NOT NULL DEFAULT '{"novice_max": 45, "expert_min": 75, "fast_task_ms": 12000, "slow_task_ms": 45000, "max_expected_errors": 6}'::jsonb,
  notes TEXT DEFAULT 'Initial configurable rule-based heuristic thresholds (not claimed as externally validated).',
  updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS participants (
  id SERIAL PRIMARY KEY,
  anonymous_code VARCHAR(32) UNIQUE NOT NULL,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  consent_given BOOLEAN NOT NULL DEFAULT FALSE,
  consent_timestamp TIMESTAMPTZ,
  withdrawn BOOLEAN NOT NULL DEFAULT FALSE,
  withdrawn_at TIMESTAMPTZ,
  withdrawal_reason TEXT,
  self_reported_usage_frequency INTEGER CHECK (self_reported_usage_frequency BETWEEN 1 AND 5),
  self_reported_familiarity INTEGER CHECK (self_reported_familiarity BETWEEN 1 AND 5),
  assigned_expertise_group VARCHAR(20) CHECK (assigned_expertise_group IN ('novice', 'intermediate', 'expert')),
  classification_score NUMERIC(5,2),
  classification_reason TEXT,
  is_overridden BOOLEAN NOT NULL DEFAULT FALSE,
  override_reason TEXT,
  counterbalance_order VARCHAR(30) NOT NULL DEFAULT 'static_first' CHECK (counterbalance_order IN ('static_first', 'adaptive_first', 'static_only', 'adaptive_only')),
  open_feedback TEXT,
  is_synthetic_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS experiment_sessions (
  id SERIAL PRIMARY KEY,
  participant_id INTEGER NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  interface_condition VARCHAR(20) NOT NULL CHECK (interface_condition IN ('calibration', 'static', 'adaptive')),
  active_ui_profile VARCHAR(20) NOT NULL CHECK (active_ui_profile IN ('neutral', 'static', 'novice', 'intermediate', 'expert')),
  task_set VARCHAR(20) NOT NULL CHECK (task_set IN ('calibration', 'set_a', 'set_b')),
  phase_order INTEGER NOT NULL DEFAULT 1,
  blind_label VARCHAR(40) NOT NULL DEFAULT 'Session',
  status VARCHAR(20) NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'completed', 'withdrawn')),
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tasks (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  session_id INTEGER REFERENCES experiment_sessions(id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  description TEXT DEFAULT '',
  priority VARCHAR(20) NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  category VARCHAR(40) NOT NULL DEFAULT 'work' CHECK (category IN ('work', 'study', 'personal', 'research', 'other')),
  status VARCHAR(20) NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'completed')),
  due_date DATE,
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS activity_logs (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  task_id INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
  session_id INTEGER REFERENCES experiment_sessions(id) ON DELETE CASCADE,
  action VARCHAR(60) NOT NULL,
  details_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS task_runs (
  id SERIAL PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES experiment_sessions(id) ON DELETE CASCADE,
  participant_id INTEGER NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  task_code VARCHAR(20) NOT NULL,
  task_title VARCHAR(200) NOT NULL,
  task_instruction TEXT NOT NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  duration_ms INTEGER,
  success BOOLEAN NOT NULL DEFAULT FALSE,
  error_count INTEGER NOT NULL DEFAULT 0,
  interaction_count INTEGER NOT NULL DEFAULT 0,
  recovered_from_error BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS interaction_errors (
  id SERIAL PRIMARY KEY,
  task_run_id INTEGER NOT NULL REFERENCES task_runs(id) ON DELETE CASCADE,
  error_type VARCHAR(40) NOT NULL CHECK (error_type IN ('validation_error', 'wrong_action', 'wrong_filter', 'missed_field', 'navigation_error', 'abandoned', 'other')),
  details TEXT,
  recovered BOOLEAN NOT NULL DEFAULT FALSE,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS adaptation_logs (
  id SERIAL PRIMARY KEY,
  participant_id INTEGER REFERENCES participants(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  session_id INTEGER REFERENCES experiment_sessions(id) ON DELETE CASCADE,
  rules_version_id INTEGER REFERENCES expertise_rules_config(id) ON DELETE SET NULL,
  computed_metrics_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  resulting_profile VARCHAR(20) NOT NULL CHECK (resulting_profile IN ('static', 'novice', 'intermediate', 'expert')),
  applied_adaptations_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS questionnaire_responses (
  id SERIAL PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES experiment_sessions(id) ON DELETE CASCADE,
  participant_id INTEGER NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  interface_condition VARCHAR(20) NOT NULL CHECK (interface_condition IN ('static', 'adaptive')),
  instrument VARCHAR(30) NOT NULL CHECK (instrument IN ('sus', 'nasa_tlx', 'perceived_control')),
  raw_answers_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  computed_score NUMERIC(6,2) NOT NULL,
  subscores_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (session_id, instrument)
);

-- Indexes for common query patterns
CREATE INDEX IF NOT EXISTS idx_tasks_user_session ON tasks(user_id, session_id);
CREATE INDEX IF NOT EXISTS idx_sessions_participant ON experiment_sessions(participant_id);
CREATE INDEX IF NOT EXISTS idx_task_runs_session ON task_runs(session_id);
CREATE INDEX IF NOT EXISTS idx_task_runs_participant ON task_runs(participant_id);
CREATE INDEX IF NOT EXISTS idx_questionnaire_participant ON questionnaire_responses(participant_id);
CREATE INDEX IF NOT EXISTS idx_adaptation_logs_participant ON adaptation_logs(participant_id);
