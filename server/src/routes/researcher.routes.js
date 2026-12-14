import express from 'express';
import { query } from '../config/db.js';
import { authenticate, requireResearcher } from '../middleware/auth.js';
import {
  clearSyntheticDemoData,
  generateSyntheticDemoData,
  getDashboardAnalytics,
  toCsv,
} from '../services/analyticsService.js';
import { logAdaptationDecision } from '../services/expertiseService.js';

const router = express.Router();

// All researcher routes require researcher role
router.use(authenticate, requireResearcher);

// GET /api/researcher/analytics
router.get('/analytics', async (req, res, next) => {
  try {
    const {
      include_synthetic = 'false',
      expertise = 'all',
      condition = 'all',
      task_code = 'all',
      participant_code = 'all',
    } = req.query;

    const data = await getDashboardAnalytics({
      includeSynthetic: include_synthetic === 'true',
      expertise,
      condition,
      taskCode: task_code,
      participantCode: participant_code,
    });

    return res.json(data);
  } catch (err) {
    return next(err);
  }
});

// PUT /api/researcher/experiment-config
router.put('/experiment-config', async (req, res, next) => {
  try {
    const { design_mode, nasa_tlx_mode, blind_condition_labels, enable_calibration, study_title, ethics_notice } = req.body;
    const existing = await query('SELECT id FROM experiment_config ORDER BY id ASC LIMIT 1');
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Experiment configuration not found.' });
    }
    const updated = await query(
      `UPDATE experiment_config
       SET design_mode = COALESCE($1, design_mode),
           nasa_tlx_mode = COALESCE($2, nasa_tlx_mode),
           blind_condition_labels = COALESCE($3, blind_condition_labels),
           enable_calibration = COALESCE($4, enable_calibration),
           study_title = COALESCE($5, study_title),
           ethics_notice = COALESCE($6, ethics_notice),
           updated_at = NOW()
       WHERE id = $7
       RETURNING *`,
      [
        ['within_subject', 'between_subject'].includes(design_mode) ? design_mode : null,
        ['raw', 'weighted'].includes(nasa_tlx_mode) ? nasa_tlx_mode : null,
        typeof blind_condition_labels === 'boolean' ? blind_condition_labels : null,
        typeof enable_calibration === 'boolean' ? enable_calibration : null,
        study_title || null,
        ethics_notice || null,
        existing.rows[0].id,
      ]
    );
    return res.json({ config: updated.rows[0] });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/researcher/participants/:id/override
router.patch('/participants/:id/override', async (req, res, next) => {
  try {
    const participantId = Number(req.params.id);
    const { assigned_expertise_group, override_reason } = req.body;

    if (!['novice', 'intermediate', 'expert'].includes(assigned_expertise_group)) {
      return res.status(400).json({ error: 'Valid expertise group (novice, intermediate, expert) is required.' });
    }
    if (!override_reason || !override_reason.trim()) {
      return res.status(400).json({ error: 'A justification reason is required to override expertise classification.' });
    }

    const updated = await query(
      `UPDATE participants
       SET assigned_expertise_group = $2,
           is_overridden = TRUE,
           override_reason = $3
       WHERE id = $1
       RETURNING *`,
      [participantId, assigned_expertise_group, override_reason.trim()]
    );

    if (updated.rows.length === 0) {
      return res.status(404).json({ error: 'Participant not found.' });
    }

    await logAdaptationDecision({
      participantId,
      userId: req.user.id,
      resultingProfile: assigned_expertise_group,
      reason: `Researcher override to ${assigned_expertise_group.toUpperCase()}: ${override_reason.trim()}`,
    });

    return res.json({ participant: updated.rows[0] });
  } catch (err) {
    return next(err);
  }
});

// GET /api/researcher/adaptation-logs
router.get('/adaptation-logs', async (req, res, next) => {
  try {
    const includeSynthetic = req.query.include_synthetic === 'true';
    const synthClause = includeSynthetic ? 'TRUE' : '(p.is_synthetic_demo = FALSE OR p.id IS NULL)';
    const resLogs = await query(
      `SELECT l.*, p.anonymous_code, p.is_synthetic_demo
       FROM adaptation_logs l
       LEFT JOIN participants p ON p.id = l.participant_id
       WHERE ${synthClause}
       ORDER BY l.created_at DESC
       LIMIT 100`
    );
    return res.json({ logs: resLogs.rows });
  } catch (err) {
    return next(err);
  }
});

// POST /api/researcher/demo-data/generate
router.post('/demo-data/generate', async (_req, res, next) => {
  try {
    const result = await generateSyntheticDemoData();
    return res.status(201).json(result);
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/researcher/demo-data
router.delete('/demo-data', async (_req, res, next) => {
  try {
    const result = await clearSyntheticDemoData();
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

// GET /api/researcher/export/:dataset — CSV export for SPSS / R / Jamovi / Excel
router.get('/export/:dataset', async (req, res, next) => {
  try {
    const { dataset } = req.params;
    const includeSynthetic = req.query.include_synthetic === 'true';
    const synthClause = includeSynthetic ? 'TRUE' : 'p.is_synthetic_demo = FALSE';

    let csv = '';
    let filename = `taskflow_${dataset}.csv`;

    if (dataset === 'task_runs') {
      const result = await query(
        `SELECT p.anonymous_code AS participant_id,
                p.assigned_expertise_group AS expertise_group,
                p.classification_score,
                p.counterbalance_order,
                p.is_synthetic_demo,
                s.id AS session_id,
                s.interface_condition,
                s.active_ui_profile,
                s.task_set,
                r.task_code AS task_id,
                r.task_title,
                r.started_at,
                r.completed_at,
                r.duration_ms,
                r.success,
                r.error_count,
                r.interaction_count,
                r.recovered_from_error
         FROM task_runs r
         JOIN experiment_sessions s ON s.id = r.session_id
         JOIN participants p ON p.id = r.participant_id
         WHERE ${synthClause} AND p.withdrawn = FALSE
         ORDER BY p.anonymous_code, s.phase_order, r.id`
      );
      const headers = [
        'participant_id', 'expertise_group', 'classification_score', 'counterbalance_order',
        'is_synthetic_demo', 'session_id', 'interface_condition', 'active_ui_profile',
        'task_set', 'task_id', 'task_title', 'started_at', 'completed_at',
        'duration_ms', 'success', 'error_count', 'interaction_count', 'recovered_from_error',
      ];
      csv = toCsv(headers, result.rows);
    } else if (dataset === 'questionnaires') {
      const result = await query(
        `SELECT p.anonymous_code AS participant_id,
                p.assigned_expertise_group AS expertise_group,
                p.counterbalance_order,
                p.is_synthetic_demo,
                q.session_id,
                q.interface_condition,
                q.instrument,
                q.computed_score,
                q.raw_answers_json,
                q.submitted_at
         FROM questionnaire_responses q
         JOIN participants p ON p.id = q.participant_id
         WHERE ${synthClause} AND p.withdrawn = FALSE
         ORDER BY p.anonymous_code, q.session_id, q.instrument`
      );
      const rows = result.rows.map((r) => ({
        ...r,
        raw_answers_json: JSON.stringify(r.raw_answers_json),
      }));
      const headers = [
        'participant_id', 'expertise_group', 'counterbalance_order', 'is_synthetic_demo',
        'session_id', 'interface_condition', 'instrument', 'computed_score', 'raw_answers_json', 'submitted_at',
      ];
      csv = toCsv(headers, rows);
    } else if (dataset === 'participants') {
      const result = await query(
        `SELECT p.anonymous_code AS participant_id,
                p.consent_given,
                p.withdrawn,
                p.self_reported_usage_frequency,
                p.self_reported_familiarity,
                p.assigned_expertise_group AS expertise_group,
                p.classification_score,
                p.classification_reason,
                p.is_overridden,
                p.override_reason,
                p.counterbalance_order,
                p.is_synthetic_demo,
                p.open_feedback,
                p.created_at
         FROM participants p
         WHERE ${synthClause}
         ORDER BY p.created_at DESC`
      );
      const headers = [
        'participant_id', 'consent_given', 'withdrawn', 'self_reported_usage_frequency',
        'self_reported_familiarity', 'expertise_group', 'classification_score', 'classification_reason',
        'is_overridden', 'override_reason', 'counterbalance_order', 'is_synthetic_demo', 'open_feedback', 'created_at',
      ];
      csv = toCsv(headers, result.rows);
    } else {
      return res.status(400).json({ error: 'Unknown export dataset. Use task_runs, questionnaires, or participants.' });
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.send(csv);
  } catch (err) {
    return next(err);
  }
});

export default router;
