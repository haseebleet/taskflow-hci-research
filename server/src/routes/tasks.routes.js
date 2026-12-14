import express from 'express';
import { query } from '../config/db.js';
import { authenticate, optionalAuth } from '../middleware/auth.js';

const router = express.Router();

const VALID_PRIORITIES = ['low', 'medium', 'high', 'urgent'];
const VALID_CATEGORIES = ['work', 'study', 'personal', 'research', 'other'];
const VALID_STATUSES = ['todo', 'in_progress', 'completed'];

const PRIORITY_RANK_SQL = `CASE priority WHEN 'urgent' THEN 4 WHEN 'high' THEN 3 WHEN 'medium' THEN 2 ELSE 1 END`;

/**
 * Helper to resolve scope: either an experimental session (session_id) or authenticated user workspace.
 */
function resolveTaskScope(req, res) {
  const sessionId = req.query.session_id || req.body.session_id;
  if (sessionId) {
    return { sessionId: Number(sessionId), userId: req.user?.id || null };
  }
  if (!req.user) {
    res.status(401).json({ error: 'Authentication or active experimental session required.' });
    return null;
  }
  return { sessionId: null, userId: req.user.id };
}

// GET /api/tasks
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const scope = resolveTaskScope(req, res);
    if (!scope) return;

    const { search = '', category = 'all', priority = 'all', status = 'all', sort = 'created_desc' } = req.query;

    const conditions = ['is_deleted = FALSE'];
    const params = [];

    if (scope.sessionId) {
      params.push(scope.sessionId);
      conditions.push(`session_id = $${params.length}`);
    } else {
      params.push(scope.userId);
      conditions.push(`user_id = $${params.length} AND session_id IS NULL`);
    }

    if (search.trim()) {
      params.push(`%${search.trim().toLowerCase()}%`);
      conditions.push(`(LOWER(title) LIKE $${params.length} OR LOWER(description) LIKE $${params.length})`);
    }
    if (category && category !== 'all' && VALID_CATEGORIES.includes(category)) {
      params.push(category);
      conditions.push(`category = $${params.length}`);
    }
    if (priority && priority !== 'all' && VALID_PRIORITIES.includes(priority)) {
      params.push(priority);
      conditions.push(`priority = $${params.length}`);
    }
    if (status && status !== 'all' && VALID_STATUSES.includes(status)) {
      params.push(status);
      conditions.push(`status = $${params.length}`);
    }

    let orderBy = 'created_at DESC';
    switch (sort) {
      case 'priority_desc':
        orderBy = `${PRIORITY_RANK_SQL} DESC, created_at DESC`;
        break;
      case 'priority_asc':
        orderBy = `${PRIORITY_RANK_SQL} ASC, created_at DESC`;
        break;
      case 'due_asc':
        orderBy = 'due_date ASC NULLS LAST, created_at DESC';
        break;
      case 'title_asc':
        orderBy = 'LOWER(title) ASC';
        break;
      default:
        orderBy = 'created_at DESC';
    }

    const sql = `SELECT * FROM tasks WHERE ${conditions.join(' AND ')} ORDER BY ${orderBy}`;
    const result = await query(sql, params);
    return res.json({ tasks: result.rows });
  } catch (err) {
    return next(err);
  }
});

// POST /api/tasks
router.post('/', optionalAuth, async (req, res, next) => {
  try {
    const scope = resolveTaskScope(req, res);
    if (!scope) return;

    const { title, description = '', priority = 'medium', category = 'work', status = 'todo', due_date = null } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ error: 'Task title is required.' });
    }

    const safePriority = VALID_PRIORITIES.includes(priority) ? priority : 'medium';
    const safeCategory = VALID_CATEGORIES.includes(category) ? category : 'work';
    const safeStatus = VALID_STATUSES.includes(status) ? status : 'todo';
    const safeDueDate = due_date && String(due_date).trim() ? due_date : null;

    const result = await query(
      `INSERT INTO tasks (user_id, session_id, title, description, priority, category, status, due_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [scope.userId, scope.sessionId, title.trim(), description.trim(), safePriority, safeCategory, safeStatus, safeDueDate]
    );

    const task = result.rows[0];
    await query(
      `INSERT INTO activity_logs (user_id, task_id, session_id, action, details_json)
       VALUES ($1, $2, $3, 'task_created', $4::jsonb)`,
      [scope.userId, task.id, scope.sessionId, JSON.stringify({ title: task.title, priority: task.priority, category: task.category })]
    );

    return res.status(201).json({ task });
  } catch (err) {
    return next(err);
  }
});

// POST /api/tasks/bulk
router.post('/bulk', optionalAuth, async (req, res, next) => {
  try {
    const scope = resolveTaskScope(req, res);
    if (!scope) return;

    const { task_ids = [], action, value } = req.body;
    if (!Array.isArray(task_ids) || task_ids.length === 0) {
      return res.status(400).json({ error: 'Select at least one task for bulk action.' });
    }

    const ids = task_ids.map(Number).filter(Boolean);
    const scopeClause = scope.sessionId ? 'session_id = $2' : 'user_id = $2 AND session_id IS NULL';
    const scopeVal = scope.sessionId || scope.userId;

    if (action === 'status' && VALID_STATUSES.includes(value)) {
      await query(
        `UPDATE tasks SET status = $3, updated_at = NOW()
         WHERE id = ANY($1::int[]) AND ${scopeClause}`,
        [ids, scopeVal, value]
      );
    } else if (action === 'priority' && VALID_PRIORITIES.includes(value)) {
      await query(
        `UPDATE tasks SET priority = $3, updated_at = NOW()
         WHERE id = ANY($1::int[]) AND ${scopeClause}`,
        [ids, scopeVal, value]
      );
    } else if (action === 'delete') {
      await query(
        `UPDATE tasks SET is_deleted = TRUE, updated_at = NOW()
         WHERE id = ANY($1::int[]) AND ${scopeClause}`,
        [ids, scopeVal]
      );
    } else {
      return res.status(400).json({ error: 'Unsupported bulk action or value.' });
    }

    await query(
      `INSERT INTO activity_logs (user_id, session_id, action, details_json)
       VALUES ($1, $2, $3, $4::jsonb)`,
      [scope.userId, scope.sessionId, `bulk_${action}`, JSON.stringify({ count: ids.length, value: value || null })]
    );

    return res.json({ updatedCount: ids.length });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/tasks/:id
router.patch('/:id', optionalAuth, async (req, res, next) => {
  try {
    const scope = resolveTaskScope(req, res);
    if (!scope) return;

    const taskId = Number(req.params.id);
    const { title, description, priority, category, status, due_date } = req.body;

    const scopeClause = scope.sessionId ? 'session_id = $2' : 'user_id = $2 AND session_id IS NULL';
    const scopeVal = scope.sessionId || scope.userId;

    const existing = await query(`SELECT * FROM tasks WHERE id = $1 AND ${scopeClause} AND is_deleted = FALSE`, [taskId, scopeVal]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Task not found.' });
    }

    const updated = await query(
      `UPDATE tasks
       SET title = COALESCE($3, title),
           description = COALESCE($4, description),
           priority = COALESCE($5, priority),
           category = COALESCE($6, category),
           status = COALESCE($7, status),
           due_date = CASE WHEN $8::boolean THEN $9::date ELSE due_date END,
           updated_at = NOW()
       WHERE id = $1 AND ${scopeClause}
       RETURNING *`,
      [
        taskId,
        scopeVal,
        title !== undefined && title.trim() ? title.trim() : null,
        description !== undefined ? description.trim() : null,
        priority && VALID_PRIORITIES.includes(priority) ? priority : null,
        category && VALID_CATEGORIES.includes(category) ? category : null,
        status && VALID_STATUSES.includes(status) ? status : null,
        due_date !== undefined,
        due_date && String(due_date).trim() ? due_date : null,
      ]
    );

    const task = updated.rows[0];
    await query(
      `INSERT INTO activity_logs (user_id, task_id, session_id, action, details_json)
       VALUES ($1, $2, $3, 'task_updated', $4::jsonb)`,
      [scope.userId, task.id, scope.sessionId, JSON.stringify({ title: task.title, priority: task.priority, status: task.status })]
    );

    return res.json({ task });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/tasks/:id
router.delete('/:id', optionalAuth, async (req, res, next) => {
  try {
    const scope = resolveTaskScope(req, res);
    if (!scope) return;

    const taskId = Number(req.params.id);
    const scopeClause = scope.sessionId ? 'session_id = $2' : 'user_id = $2 AND session_id IS NULL';
    const scopeVal = scope.sessionId || scope.userId;

    const deleted = await query(
      `UPDATE tasks SET is_deleted = TRUE, updated_at = NOW()
       WHERE id = $1 AND ${scopeClause} AND is_deleted = FALSE
       RETURNING id, title`,
      [taskId, scopeVal]
    );

    if (deleted.rows.length === 0) {
      return res.status(404).json({ error: 'Task not found.' });
    }

    await query(
      `INSERT INTO activity_logs (user_id, task_id, session_id, action, details_json)
       VALUES ($1, $2, $3, 'task_deleted', $4::jsonb)`,
      [scope.userId, taskId, scope.sessionId, JSON.stringify({ title: deleted.rows[0].title })]
    );

    return res.json({ deleted: true, id: taskId });
  } catch (err) {
    return next(err);
  }
});

export default router;
