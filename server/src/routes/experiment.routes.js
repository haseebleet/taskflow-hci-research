import express from 'express';
import { query } from '../config/db.js';
import { optionalAuth } from '../middleware/auth.js';
import {
  TASK_SETS,
  assignCounterbalanceOrder,
  generateAnonymousCode,
  getExperimentConfig,
  seedSessionTasks,
} from '../services/experimentService.js';
import {
  ADAPTATION_PROFILES,
  classifyExpertise,
  logAdaptationDecision,
} from '../services/expertiseService.js';

const router = express.Router();

// GET /api/experiment/config
router.get('/config', async (_req, res, next) => {
  try {
    const config = await getExperimentConfig();
    return res.json({ config });
  } catch (err) {
    return next(err);
  }
});

// POST /api/experiment/participants — Consent + Intake -> Creates anonymized participant & calibration session
router.post('/participants', optionalAuth, async (req, res, next) => {
  try {
    const {
      consent_given,
      self_reported_usage_frequency = 3,
      self_reported_familiarity = 3,
    } = req.body;

    if (!consent_given) {
      return res.status(400).json({ error: 'Informed consent is required before starting the study.' });
    }

    const config = await getExperimentConfig();
    const anonymousCode = await generateAnonymousCode(false);
    const counterbalanceOrder = await assignCounterbalanceOrder(config.design_mode);

    const pRes = await query(
      `INSERT INTO participants (
        anonymous_code, user_id, consent_given, consent_timestamp,
        self_reported_usage_frequency, self_reported_familiarity, counterbalance_order
      ) VALUES ($1, $2, TRUE, NOW(), $3, $4, $5)
      RETURNING *`,
      [
        anonymousCode,
        req.user?.id || null,
        Math.min(5, Math.max(1, Number(self_reported_usage_frequency) || 3)),
        Math.min(5, Math.max(1, Number(self_reported_familiarity) || 3)),
        counterbalanceOrder,
      ]
    );
    const participant = pRes.rows[0];

    // Create calibration session (phase 0)
    const calRes = await query(
      `INSERT INTO experiment_sessions (
        participant_id, interface_condition, active_ui_profile, task_set, phase_order, blind_label, status, started_at
      ) VALUES ($1, 'calibration', 'neutral', 'calibration', 0, 'Baseline Warm-up', 'in_progress', NOW())
      RETURNING *`,
      [participant.id]
    );
    const calibrationSession = calRes.rows[0];
    await seedSessionTasks(calibrationSession.id, 'calibration', req.user?.id || null);

    return res.status(201).json({
      participant,
      config,
      calibrationSession,
      calibrationTasks: TASK_SETS.calibration.tasks,
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/experiment/participants/:id/complete-calibration
// Evaluates calibration telemetry -> classifies expertise -> creates counterbalanced experimental sessions
router.post('/participants/:id/complete-calibration', optionalAuth, async (req, res, next) => {
  try {
    const participantId = Number(req.params.id);
    const { calibrationSessionId } = req.body;

    const pRes = await query('SELECT * FROM participants WHERE id = $1', [participantId]);
    if (pRes.rows.length === 0) {
      return res.status(404).json({ error: 'Participant not found.' });
    }
    const participant = pRes.rows[0];

    // Mark calibration session completed
    if (calibrationSessionId) {
      await query(
        `UPDATE experiment_sessions SET status = 'completed', completed_at = NOW() WHERE id = $1`,
        [calibrationSessionId]
      );
    }

    // Gather calibration task runs to compute speed & error rate
    const runsRes = await query(
      `SELECT duration_ms, error_count, success
       FROM task_runs
       WHERE participant_id = $1 AND session_id = $2`,
      [participantId, calibrationSessionId]
    );
    const runs = runsRes.rows;
    const durations = runs.map((r) => Number(r.duration_ms)).filter((d) => Number.isFinite(d) && d > 0);
    const avgDurationMs = durations.length
      ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
      : 24000;
    const totalErrors = runs.reduce((acc, r) => acc + (Number(r.error_count) || 0), 0);

    // Combine self-reported usage frequency and familiarity
    const combinedUsage = Math.round(
      ((Number(participant.self_reported_usage_frequency || 3) + Number(participant.self_reported_familiarity || 3)) / 2) * 10
    ) / 10;

    const classification = await classifyExpertise({
      usageFrequencyRating: combinedUsage,
      avgTaskDurationMs: avgDurationMs,
      totalErrors,
      loginCount: 1,
    });

    const updatedP = await query(
      `UPDATE participants
       SET assigned_expertise_group = $1,
           classification_score = $2,
           classification_reason = $3
       WHERE id = $4
       RETURNING *`,
      [classification.level, classification.compositeScore, classification.reason, participantId]
    );

    const config = await getExperimentConfig();

    // Determine sessions based on counterbalance_order
    let plan = [];
    if (participant.counterbalance_order === 'static_first') {
      plan = [
        { condition: 'static', profile: 'static', taskSet: 'set_a', phaseOrder: 1, blindLabel: config.blind_condition_labels ? 'Interface A' : 'Static Interface' },
        { condition: 'adaptive', profile: classification.level, taskSet: 'set_b', phaseOrder: 2, blindLabel: config.blind_condition_labels ? 'Interface B' : 'Adaptive Interface' },
      ];
    } else if (participant.counterbalance_order === 'adaptive_first') {
      plan = [
        { condition: 'adaptive', profile: classification.level, taskSet: 'set_a', phaseOrder: 1, blindLabel: config.blind_condition_labels ? 'Interface A' : 'Adaptive Interface' },
        { condition: 'static', profile: 'static', taskSet: 'set_b', phaseOrder: 2, blindLabel: config.blind_condition_labels ? 'Interface B' : 'Static Interface' },
      ];
    } else if (participant.counterbalance_order === 'static_only') {
      plan = [
        { condition: 'static', profile: 'static', taskSet: 'set_a', phaseOrder: 1, blindLabel: config.blind_condition_labels ? 'Interface A' : 'Static Interface' },
      ];
    } else {
      plan = [
        { condition: 'adaptive', profile: classification.level, taskSet: 'set_a', phaseOrder: 1, blindLabel: config.blind_condition_labels ? 'Interface A' : 'Adaptive Interface' },
      ];
    }

    const createdSessions = [];
    for (const item of plan) {
      const sRes = await query(
        `INSERT INTO experiment_sessions (
          participant_id, interface_condition, active_ui_profile, task_set, phase_order, blind_label, status
        ) VALUES ($1, $2, $3, $4, $5, $6, 'not_started')
        RETURNING *`,
        [participantId, item.condition, item.profile, item.taskSet, item.phaseOrder, item.blindLabel]
      );
      const session = sRes.rows[0];
      await seedSessionTasks(session.id, item.taskSet, req.user?.id || null);

      await logAdaptationDecision({
        participantId,
        userId: req.user?.id || null,
        sessionId: session.id,
        rulesVersionId: classification.rulesVersionId,
        metrics: classification.metrics,
        resultingProfile: item.profile,
        reason:
          item.condition === 'static'
            ? 'Control condition (Static UI): fixed baseline layout applied regardless of expertise.'
            : `Experimental condition (Adaptive UI): locked to ${item.profile.toUpperCase()} profile based on calibration. ${classification.reason}`,
      });

      createdSessions.push({
        ...session,
        profileConfig: ADAPTATION_PROFILES[item.profile],
        tasks: TASK_SETS[item.taskSet].tasks,
      });
    }

    return res.json({
      participant: updatedP.rows[0],
      classification,
      sessions: createdSessions,
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/experiment/sessions/:id/start
router.post('/sessions/:id/start', async (req, res, next) => {
  try {
    const sessionId = Number(req.params.id);
    const resSession = await query(
      `UPDATE experiment_sessions
       SET status = 'in_progress', started_at = COALESCE(started_at, NOW())
       WHERE id = $1
       RETURNING *`,
      [sessionId]
    );
    if (resSession.rows.length === 0) {
      return res.status(404).json({ error: 'Session not found.' });
    }
    const session = resSession.rows[0];
    return res.json({
      session,
      profileConfig: ADAPTATION_PROFILES[session.active_ui_profile] || ADAPTATION_PROFILES.static,
      tasks: TASK_SETS[session.task_set]?.tasks || [],
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/experiment/sessions/:id/complete
router.post('/sessions/:id/complete', async (req, res, next) => {
  try {
    const sessionId = Number(req.params.id);
    const resSession = await query(
      `UPDATE experiment_sessions
       SET status = 'completed', completed_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [sessionId]
    );
    if (resSession.rows.length === 0) {
      return res.status(404).json({ error: 'Session not found.' });
    }
    return res.json({ session: resSession.rows[0] });
  } catch (err) {
    return next(err);
  }
});

// POST /api/experiment/task-runs/start
router.post('/task-runs/start', async (req, res, next) => {
  try {
    const { session_id, participant_id, task_code, task_title, task_instruction } = req.body;
    if (!session_id || !participant_id || !task_code) {
      return res.status(400).json({ error: 'session_id, participant_id, and task_code are required.' });
    }

    const result = await query(
      `INSERT INTO task_runs (session_id, participant_id, task_code, task_title, task_instruction, started_at)
       VALUES ($1, $2, $3, $4, $5, NOW())
       RETURNING *`,
      [session_id, participant_id, task_code, task_title || task_code, task_instruction || '']
    );
    return res.status(201).json({ taskRun: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

// POST /api/experiment/task-runs/:id/error
router.post('/task-runs/:id/error', async (req, res, next) => {
  try {
    const taskRunId = Number(req.params.id);
    const { error_type = 'other', details = '', recovered = false } = req.body;

    const errRes = await query(
      `INSERT INTO interaction_errors (task_run_id, error_type, details, recovered)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [taskRunId, error_type, details, Boolean(recovered)]
    );

    await query(
      `UPDATE task_runs SET error_count = error_count + 1 WHERE id = $1`,
      [taskRunId]
    );

    return res.status(201).json({ errorLog: errRes.rows[0] });
  } catch (err) {
    return next(err);
  }
});

// POST /api/experiment/task-runs/:id/complete
router.post('/task-runs/:id/complete', async (req, res, next) => {
  try {
    const taskRunId = Number(req.params.id);
    const {
      duration_ms,
      success = true,
      interaction_count = 1,
      error_count,
      recovered_from_error = false,
      notes = null,
    } = req.body;

    const existing = await query('SELECT * FROM task_runs WHERE id = $1', [taskRunId]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Task run not found.' });
    }
    const prev = existing.rows[0];
    const computedDuration =
      Number.isFinite(Number(duration_ms)) && Number(duration_ms) >= 0
        ? Math.round(Number(duration_ms))
        : Math.max(0, Date.now() - new Date(prev.started_at).getTime());

    const finalErrors = error_count !== undefined ? Number(error_count) : prev.error_count;

    const updated = await query(
      `UPDATE task_runs
       SET completed_at = NOW(),
           duration_ms = $2,
           success = $3,
           interaction_count = $4,
           error_count = $5,
           recovered_from_error = $6,
           notes = COALESCE($7, notes)
       WHERE id = $1
       RETURNING *`,
      [taskRunId, computedDuration, Boolean(success), Number(interaction_count) || 0, finalErrors, Boolean(recovered_from_error), notes]
    );

    if (success && finalErrors > 0) {
      await query(
        `UPDATE interaction_errors SET recovered = TRUE WHERE task_run_id = $1`,
        [taskRunId]
      );
    }

    return res.json({ taskRun: updated.rows[0] });
  } catch (err) {
    return next(err);
  }
});

// POST /api/experiment/participants/:id/feedback
router.post('/participants/:id/feedback', async (req, res, next) => {
  try {
    const participantId = Number(req.params.id);
    const { open_feedback = '' } = req.body;
    const updated = await query(
      `UPDATE participants SET open_feedback = $2 WHERE id = $1 RETURNING *`,
      [participantId, open_feedback.trim()]
    );
    return res.json({ participant: updated.rows[0] });
  } catch (err) {
    return next(err);
  }
});

// POST /api/experiment/participants/:id/withdraw
router.post('/participants/:id/withdraw', async (req, res, next) => {
  try {
    const participantId = Number(req.params.id);
    const { reason = 'Participant chose to withdraw.' } = req.body;
    await query(
      `UPDATE participants
       SET withdrawn = TRUE, withdrawn_at = NOW(), withdrawal_reason = $2
       WHERE id = $1`,
      [participantId, reason]
    );
    await query(
      `UPDATE experiment_sessions SET status = 'withdrawn' WHERE participant_id = $1`,
      [participantId]
    );
    return res.json({ withdrawn: true, message: 'Your participation has been withdrawn and your data is excluded from study analysis.' });
  } catch (err) {
    return next(err);
  }
});

export default router;
