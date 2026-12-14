import bcrypt from 'bcryptjs';
import { initDatabase, query, closeDatabase } from '../config/db.js';
import { fileURLToPath } from 'url';

/**
 * Seed default researcher account, demo participant account, default expertise rules,
 * experiment configuration, and realistic starter workspace tasks.
 * Idempotent: safe to run multiple times without duplicating rows.
 */
export async function seedDefaults() {
  await initDatabase();

  // 1. Ensure default experiment_config exists
  const expCfg = await query('SELECT id FROM experiment_config LIMIT 1');
  if (expCfg.rows.length === 0) {
    await query(
      `INSERT INTO experiment_config (design_mode, nasa_tlx_mode, blind_condition_labels, enable_calibration)
       VALUES ('within_subject', 'raw', TRUE, TRUE)`
    );
  }

  // 2. Ensure default researcher account exists
  let researcherId;
  const existingResearcher = await query('SELECT id FROM users WHERE email = $1', ['researcher@taskflow.edu']);
  if (existingResearcher.rows.length === 0) {
    const hash = await bcrypt.hash('Researcher123!', 10);
    const inserted = await query(
      `INSERT INTO users (name, email, password_hash, role, self_reported_expertise, usage_frequency_rating, ui_mode_preference)
       VALUES ($1, $2, $3, 'researcher', 'expert', 5, 'adaptive')
       RETURNING id`,
      ['Dr. HCI Researcher', 'researcher@taskflow.edu', hash]
    );
    researcherId = inserted.rows[0].id;
  } else {
    researcherId = existingResearcher.rows[0].id;
  }

  // 3. Ensure default expertise_rules_config exists
  const rulesRes = await query('SELECT id FROM expertise_rules_config WHERE is_active = TRUE LIMIT 1');
  if (rulesRes.rows.length === 0) {
    await query(
      `INSERT INTO expertise_rules_config (version_name, is_active, weights_json, thresholds_json, notes, updated_by)
       VALUES ($1, TRUE, $2::jsonb, $3::jsonb, $4, $5)`,
      [
        'v1.0-default',
        JSON.stringify({ usage_frequency: 0.3, speed: 0.35, error_rate: 0.35 }),
        JSON.stringify({
          novice_max: 45,
          expert_min: 75,
          fast_task_ms: 12000,
          slow_task_ms: 45000,
          max_expected_errors: 6,
        }),
        'Initial configurable rule-based heuristic thresholds for TaskFlow Idea 6 study. Not claimed as externally validated.',
        researcherId,
      ]
    );
  }

  // 4. Ensure default demo user account exists for quick testing
  let demoUserId;
  const existingDemo = await query('SELECT id FROM users WHERE email = $1', ['student@taskflow.edu']);
  if (existingDemo.rows.length === 0) {
    const hash = await bcrypt.hash('Student123!', 10);
    const inserted = await query(
      `INSERT INTO users (name, email, password_hash, role, self_reported_expertise, usage_frequency_rating, ui_mode_preference)
       VALUES ($1, $2, $3, 'participant', 'intermediate', 3, 'adaptive')
       RETURNING id`,
      ['Ayesha Student', 'student@taskflow.edu', hash]
    );
    demoUserId = inserted.rows[0].id;
  } else {
    demoUserId = existingDemo.rows[0].id;
  }

  // 5. Seed starter tasks for demo user if they have none
  const existingTasks = await query(
    'SELECT id FROM tasks WHERE user_id = $1 AND session_id IS NULL LIMIT 1',
    [demoUserId]
  );
  if (existingTasks.rows.length === 0) {
    const starterTasks = [
      ['Submit HCI Ethics Proposal', 'Prepare informed consent form and submit to department review board.', 'urgent', 'research', 'in_progress', '2026-12-18'],
      ['Literature Review Matrix', 'Compare 20 recent adaptive UI papers from ACM DL and IEEE Xplore.', 'high', 'research', 'todo', '2026-12-20'],
      ['Pilot Test Task Scripts', 'Run pilot study with 2 peers to check task clarity and timing.', 'high', 'study', 'todo', '2026-12-22'],
      ['Update Sprint Backlog', 'Review completed frontend components and log remaining QA tasks.', 'medium', 'work', 'completed', '2026-12-14'],
      ['Configure PostgreSQL Backup', 'Verify CSV export and database backup script before study sessions.', 'medium', 'work', 'todo', '2026-12-24'],
      ['Organize Study Schedule', 'Book quiet usability lab room for participant sessions.', 'low', 'personal', 'completed', '2026-12-15'],
    ];

    for (const [title, description, priority, category, status, due_date] of starterTasks) {
      await query(
        `INSERT INTO tasks (user_id, title, description, priority, category, status, due_date)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [demoUserId, title, description, priority, category, status, due_date]
      );
    }
  }
}

// Allow running directly via `node src/db/seed.js`
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  seedDefaults()
    .then(() => {
      console.log('[Seed] Default data ensured successfully.');
      return closeDatabase();
    })
    .catch((err) => {
      console.error('[Seed] Error:', err);
      process.exit(1);
    });
}
