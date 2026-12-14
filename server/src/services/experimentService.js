import { query } from '../config/db.js';

/**
 * Standardized task definitions for:
 * - Calibration Phase (3 neutral tasks)
 * - Experimental Set A (8 standardized tasks)
 * - Experimental Set B (8 isomorphic standardized tasks with equivalent complexity)
 */
export const TASK_SETS = {
  calibration: {
    seededTasks: [
      { title: 'Review Lab Safety Rules', description: 'Read the orientation document before lab.', priority: 'low', category: 'study', status: 'todo' },
      { title: 'Draft Weekly Notes', description: 'Summarize key lecture points.', priority: 'medium', category: 'study', status: 'in_progress' },
      { title: 'Archive Old Receipts', description: 'Move finished expense files to archive.', priority: 'low', category: 'personal', status: 'completed' },
    ],
    tasks: [
      {
        code: 'CAL1',
        title: 'Create a calibration task',
        instruction: 'Create a new task titled "Setup Calibration Workspace" with priority "High" and category "Work".',
        verification: { type: 'task_exists', titleContains: 'Setup Calibration Workspace', priority: 'high', category: 'work' },
      },
      {
        code: 'CAL2',
        title: 'Update task status',
        instruction: 'Change the status of "Draft Weekly Notes" to "Completed".',
        verification: { type: 'task_status', titleContains: 'Draft Weekly Notes', status: 'completed' },
      },
      {
        code: 'CAL3',
        title: 'Search for a task',
        instruction: 'Use the search bar to find the task "Review Lab Safety Rules" and click to open its details.',
        verification: { type: 'search_and_open', titleContains: 'Review Lab Safety Rules' },
      },
    ],
  },

  set_a: {
    seededTasks: [
      { title: 'Prepare HCI Presentation Slides', description: 'Create deck for project proposal review.', priority: 'medium', category: 'research', status: 'todo' },
      { title: 'Fix Login Form Validation', description: 'Ensure email format check works on submit.', priority: 'high', category: 'work', status: 'in_progress' },
      { title: 'Analyze Survey Pilot Data', description: 'Inspect timing logs from 2 pilot users.', priority: 'medium', category: 'research', status: 'todo' },
      { title: 'Renew Library Books', description: 'Return or extend HCI textbook loan.', priority: 'low', category: 'personal', status: 'completed' },
      { title: 'Database Backup Check', description: 'Verify PostgreSQL dump file integrity.', priority: 'urgent', category: 'work', status: 'todo' },
      { title: 'Clean Old Test Logs', description: 'Remove temporary console logs from staging.', priority: 'low', category: 'work', status: 'completed' },
      { title: 'Write Unit Test Cases', description: 'Cover task filtering and sorting endpoints.', priority: 'high', category: 'study', status: 'in_progress' },
    ],
    tasks: [
      {
        code: 'T1',
        title: 'Create a new task',
        instruction: 'Create a new task titled "Submit Ethics Form" with category "Research" and priority "High".',
        verification: { type: 'task_exists', titleContains: 'Submit Ethics Form', category: 'research', priority: 'high' },
      },
      {
        code: 'T2',
        title: 'Assign a priority',
        instruction: 'Update the task "Prepare HCI Presentation Slides" so its priority is "Urgent".',
        verification: { type: 'task_priority', titleContains: 'Prepare HCI Presentation Slides', priority: 'urgent' },
      },
      {
        code: 'T3',
        title: 'Search for a specific task',
        instruction: 'Search for "Database Backup Check" using the search input and open its task details panel.',
        verification: { type: 'search_and_open', titleContains: 'Database Backup Check' },
      },
      {
        code: 'T4',
        title: 'Update task status',
        instruction: 'Mark the task "Fix Login Form Validation" as "Completed".',
        verification: { type: 'task_status', titleContains: 'Fix Login Form Validation', status: 'completed' },
      },
      {
        code: 'T5',
        title: 'Filter tasks by category',
        instruction: 'Filter the task list to show only tasks in the "Research" category.',
        verification: { type: 'filter_category', category: 'research' },
      },
      {
        code: 'T6',
        title: 'Sort tasks by priority',
        instruction: 'Sort the task list by Priority (Highest First).',
        verification: { type: 'sort_by', sort: 'priority_desc' },
      },
      {
        code: 'T7',
        title: 'Edit task details',
        instruction: 'Edit "Analyze Survey Pilot Data" and add "Verified" anywhere in its description.',
        verification: { type: 'task_description', titleContains: 'Analyze Survey Pilot Data', descriptionContains: 'Verified' },
      },
      {
        code: 'T8',
        title: 'Delete a completed task',
        instruction: 'Delete the completed task "Clean Old Test Logs".',
        verification: { type: 'task_deleted', titleContains: 'Clean Old Test Logs' },
      },
    ],
  },

  set_b: {
    seededTasks: [
      { title: 'Draft Usability Test Script', description: 'Write step-by-step participant instructions.', priority: 'medium', category: 'study', status: 'todo' },
      { title: 'Patch API Rate Limiter', description: 'Adjust burst threshold for telemetry endpoint.', priority: 'high', category: 'work', status: 'in_progress' },
      { title: 'Review Consent Form Wording', description: 'Check clarity of withdrawal clause.', priority: 'medium', category: 'research', status: 'todo' },
      { title: 'Pay Lab Printer Invoice', description: 'Clear semester printing balance.', priority: 'low', category: 'personal', status: 'completed' },
      { title: 'Verify CSV Export Encoding', description: 'Confirm UTF-8 compatibility in Excel and SPSS.', priority: 'urgent', category: 'work', status: 'todo' },
      { title: 'Remove Archived Drafts', description: 'Delete outdated wireframe exports.', priority: 'low', category: 'personal', status: 'completed' },
      { title: 'Check Contrast Accessibility', description: 'Audit button colors against WCAG 2.2 AA.', priority: 'high', category: 'study', status: 'in_progress' },
    ],
    tasks: [
      {
        code: 'T1',
        title: 'Create a new task',
        instruction: 'Create a new task titled "Book Usability Lab" with category "Study" and priority "High".',
        verification: { type: 'task_exists', titleContains: 'Book Usability Lab', category: 'study', priority: 'high' },
      },
      {
        code: 'T2',
        title: 'Assign a priority',
        instruction: 'Update the task "Draft Usability Test Script" so its priority is "Urgent".',
        verification: { type: 'task_priority', titleContains: 'Draft Usability Test Script', priority: 'urgent' },
      },
      {
        code: 'T3',
        title: 'Search for a specific task',
        instruction: 'Search for "Verify CSV Export Encoding" using the search input and open its task details panel.',
        verification: { type: 'search_and_open', titleContains: 'Verify CSV Export Encoding' },
      },
      {
        code: 'T4',
        title: 'Update task status',
        instruction: 'Mark the task "Patch API Rate Limiter" as "Completed".',
        verification: { type: 'task_status', titleContains: 'Patch API Rate Limiter', status: 'completed' },
      },
      {
        code: 'T5',
        title: 'Filter tasks by category',
        instruction: 'Filter the task list to show only tasks in the "Study" category.',
        verification: { type: 'filter_category', category: 'study' },
      },
      {
        code: 'T6',
        title: 'Sort tasks by priority',
        instruction: 'Sort the task list by Priority (Highest First).',
        verification: { type: 'sort_by', sort: 'priority_desc' },
      },
      {
        code: 'T7',
        title: 'Edit task details',
        instruction: 'Edit "Review Consent Form Wording" and add "Approved" anywhere in its description.',
        verification: { type: 'task_description', titleContains: 'Review Consent Form Wording', descriptionContains: 'Approved' },
      },
      {
        code: 'T8',
        title: 'Delete a completed task',
        instruction: 'Delete the completed task "Remove Archived Drafts".',
        verification: { type: 'task_deleted', titleContains: 'Remove Archived Drafts' },
      },
    ],
  },
};

export async function getExperimentConfig() {
  const res = await query('SELECT * FROM experiment_config ORDER BY id ASC LIMIT 1');
  if (res.rows.length > 0) return res.rows[0];
  const inserted = await query(
    `INSERT INTO experiment_config (design_mode, nasa_tlx_mode, blind_condition_labels, enable_calibration)
     VALUES ('within_subject', 'raw', TRUE, TRUE)
     RETURNING *`
  );
  return inserted.rows[0];
}

/**
 * Generates next anonymized participant code (e.g., P-001, P-002).
 */
export async function generateAnonymousCode(isSynthetic = false) {
  const prefix = isSynthetic ? 'DEMO-' : 'P-';
  const res = await query(
    `SELECT COUNT(*)::int AS cnt FROM participants WHERE anonymous_code LIKE $1`,
    [`${prefix}%`]
  );
  const nextNum = (res.rows[0]?.cnt || 0) + 1;
  return `${prefix}${String(nextNum).padStart(3, '0')}`;
}

/**
 * Determines counterbalanced condition order (AB vs BA) based on existing non-synthetic count.
 */
export async function assignCounterbalanceOrder(designMode = 'within_subject') {
  const res = await query(
    `SELECT COUNT(*)::int AS cnt FROM participants WHERE is_synthetic_demo = FALSE`
  );
  const count = res.rows[0]?.cnt || 0;
  if (designMode === 'between_subject') {
    return count % 2 === 0 ? 'static_only' : 'adaptive_only';
  }
  return count % 2 === 0 ? 'static_first' : 'adaptive_first';
}

/**
 * Seed isolated sandbox tasks for an experimental session.
 */
export async function seedSessionTasks(sessionId, taskSetKey, userId = null) {
  const setDef = TASK_SETS[taskSetKey];
  if (!setDef) throw new Error(`Unknown task set: ${taskSetKey}`);

  const existing = await query('SELECT id FROM tasks WHERE session_id = $1 LIMIT 1', [sessionId]);
  if (existing.rows.length > 0) return;

  for (const t of setDef.seededTasks) {
    await query(
      `INSERT INTO tasks (user_id, session_id, title, description, priority, category, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [userId, sessionId, t.title, t.description, t.priority, t.category, t.status]
    );
  }
}
