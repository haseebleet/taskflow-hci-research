import express from 'express';
import bcrypt from 'bcryptjs';
import { query } from '../config/db.js';
import { authenticate, signToken } from '../middleware/auth.js';

const router = express.Router();

// POST /api/auth/register
router.post('/register', async (req, res, next) => {
  try {
    const {
      name,
      email,
      password,
      self_reported_expertise = 'intermediate',
      usage_frequency_rating = 3,
      ui_mode_preference = 'adaptive',
    } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await query('SELECT id FROM users WHERE email = $1', [normalizedEmail]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const hash = await bcrypt.hash(password, 10);
    const result = await query(
      `INSERT INTO users (name, email, password_hash, role, self_reported_expertise, usage_frequency_rating, ui_mode_preference)
       VALUES ($1, $2, $3, 'participant', $4, $5, $6)
       RETURNING id, name, email, role, self_reported_expertise, usage_frequency_rating, ui_mode_preference, preferences_json, login_count, created_at`,
      [
        name.trim(),
        normalizedEmail,
        hash,
        ['novice', 'intermediate', 'expert'].includes(self_reported_expertise)
          ? self_reported_expertise
          : 'intermediate',
        Math.min(5, Math.max(1, Number(usage_frequency_rating) || 3)),
        ['static', 'adaptive'].includes(ui_mode_preference) ? ui_mode_preference : 'adaptive',
      ]
    );

    const user = result.rows[0];

    // Seed 3 starter tasks so new users have a realistic workspace
    const starters = [
      ['Explore TaskFlow Workspace', 'Review your dashboard, filters, and task actions.', 'medium', 'personal', 'todo'],
      ['Prepare Weekly Study Goals', 'List your top 3 academic milestones for this week.', 'high', 'study', 'in_progress'],
      ['Archive Completed Notes', 'Organize finished lecture summaries into folders.', 'low', 'study', 'completed'],
    ];
    for (const [title, description, priority, category, status] of starters) {
      await query(
        `INSERT INTO tasks (user_id, title, description, priority, category, status)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [user.id, title, description, priority, category, status]
      );
    }

    const token = signToken(user);
    return res.status(201).json({ token, user });
  } catch (err) {
    return next(err);
  }
});

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const result = await query('SELECT * FROM users WHERE email = $1', [normalizedEmail]);
    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const user = result.rows[0];
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const updated = await query(
      `UPDATE users SET login_count = login_count + 1, updated_at = NOW()
       WHERE id = $1
       RETURNING id, name, email, role, self_reported_expertise, usage_frequency_rating, ui_mode_preference, preferences_json, login_count, created_at`,
      [user.id]
    );

    const safeUser = updated.rows[0];
    const token = signToken(safeUser);
    return res.json({ token, user: safeUser });
  } catch (err) {
    return next(err);
  }
});

// GET /api/auth/me
router.get('/me', authenticate, async (req, res, next) => {
  try {
    const result = await query(
      `SELECT id, name, email, role, self_reported_expertise, usage_frequency_rating, ui_mode_preference, preferences_json, login_count, created_at
       FROM users WHERE id = $1`,
      [req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }
    return res.json({ user: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/auth/profile
router.patch('/profile', authenticate, async (req, res, next) => {
  try {
    const { name, self_reported_expertise, usage_frequency_rating, ui_mode_preference, preferences_json } = req.body;
    const result = await query(
      `UPDATE users
       SET name = COALESCE($1, name),
           self_reported_expertise = COALESCE($2, self_reported_expertise),
           usage_frequency_rating = COALESCE($3, usage_frequency_rating),
           ui_mode_preference = COALESCE($4, ui_mode_preference),
           preferences_json = COALESCE($5::jsonb, preferences_json),
           updated_at = NOW()
       WHERE id = $6
       RETURNING id, name, email, role, self_reported_expertise, usage_frequency_rating, ui_mode_preference, preferences_json, login_count, created_at`,
      [
        name ? name.trim() : null,
        ['novice', 'intermediate', 'expert'].includes(self_reported_expertise) ? self_reported_expertise : null,
        usage_frequency_rating ? Math.min(5, Math.max(1, Number(usage_frequency_rating))) : null,
        ['static', 'adaptive'].includes(ui_mode_preference) ? ui_mode_preference : null,
        preferences_json ? JSON.stringify(preferences_json) : null,
        req.user.id,
      ]
    );
    return res.json({ user: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

// GET /api/auth/activity
router.get('/activity', authenticate, async (req, res, next) => {
  try {
    const result = await query(
      `SELECT a.id, a.action, a.details_json, a.created_at, t.title AS task_title
       FROM activity_logs a
       LEFT JOIN tasks t ON t.id = a.task_id
       WHERE a.user_id = $1 AND a.session_id IS NULL
       ORDER BY a.created_at DESC
       LIMIT 40`,
      [req.user.id]
    );
    return res.json({ activity: result.rows });
  } catch (err) {
    return next(err);
  }
});

export default router;
