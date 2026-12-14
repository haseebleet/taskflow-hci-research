import express from 'express';
import { query } from '../config/db.js';
import { authenticate, requireResearcher } from '../middleware/auth.js';
import {
  ADAPTATION_PROFILES,
  classifyExpertise,
  getActiveRules,
  logAdaptationDecision,
} from '../services/expertiseService.js';

const router = express.Router();

// GET /api/expertise/profiles
router.get('/profiles', (_req, res) => {
  res.json({ profiles: ADAPTATION_PROFILES });
});

// GET /api/expertise/rules
router.get('/rules', async (_req, res, next) => {
  try {
    const rules = await getActiveRules();
    res.json({ rules });
  } catch (err) {
    next(err);
  }
});

// GET /api/expertise/my-profile — resolves the logged-in user's workspace UI profile
router.get('/my-profile', authenticate, async (req, res, next) => {
  try {
    const userRes = await query(
      `SELECT id, self_reported_expertise, usage_frequency_rating, ui_mode_preference, login_count
       FROM users WHERE id = $1`,
      [req.user.id]
    );
    if (userRes.rows.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }
    const user = userRes.rows[0];

    if (user.ui_mode_preference === 'static') {
      return res.json({
        mode: 'static',
        profile: ADAPTATION_PROFILES.static,
        classification: null,
      });
    }

    // Check if user has a completed participant classification
    const partRes = await query(
      `SELECT assigned_expertise_group, classification_score, classification_reason
       FROM participants
       WHERE user_id = $1 AND assigned_expertise_group IS NOT NULL AND withdrawn = FALSE
       ORDER BY created_at DESC LIMIT 1`,
      [user.id]
    );

    if (partRes.rows.length > 0) {
      const grp = partRes.rows[0].assigned_expertise_group;
      return res.json({
        mode: 'adaptive',
        profile: ADAPTATION_PROFILES[grp] || ADAPTATION_PROFILES.intermediate,
        classification: {
          level: grp,
          compositeScore: Number(partRes.rows[0].classification_score),
          reason: partRes.rows[0].classification_reason,
          source: 'calibration_session',
        },
      });
    }

    // Otherwise compute from user's usage frequency + self-reported baseline
    const estimatedMs =
      user.self_reported_expertise === 'expert' ? 11000 : user.self_reported_expertise === 'novice' ? 38000 : 24000;
    const estimatedErr =
      user.self_reported_expertise === 'expert' ? 0 : user.self_reported_expertise === 'novice' ? 3 : 1;

    const classification = await classifyExpertise({
      usageFrequencyRating: user.usage_frequency_rating || 3,
      avgTaskDurationMs: estimatedMs,
      totalErrors: estimatedErr,
      loginCount: user.login_count || 1,
    });

    return res.json({
      mode: 'adaptive',
      profile: classification.adaptationProfile,
      classification: {
        ...classification,
        source: 'workspace_estimate',
      },
    });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/expertise/rules — researcher updates configurable weights & thresholds
router.put('/rules', authenticate, requireResearcher, async (req, res, next) => {
  try {
    const { version_name, weights_json, thresholds_json, notes } = req.body;
    if (!weights_json || !thresholds_json) {
      return res.status(400).json({ error: 'weights_json and thresholds_json are required.' });
    }

    await query('UPDATE expertise_rules_config SET is_active = FALSE WHERE is_active = TRUE');

    const inserted = await query(
      `INSERT INTO expertise_rules_config (version_name, is_active, weights_json, thresholds_json, notes, updated_by)
       VALUES ($1, TRUE, $2::jsonb, $3::jsonb, $4, $5)
       RETURNING *`,
      [
        version_name || `v-${new Date().toISOString().slice(0, 16)}`,
        JSON.stringify(weights_json),
        JSON.stringify(thresholds_json),
        notes || 'Updated by researcher.',
        req.user.id,
      ]
    );

    return res.json({ rules: inserted.rows[0] });
  } catch (err) {
    return next(err);
  }
});

// POST /api/expertise/simulate — researcher tests how rules classify a sample input
router.post('/simulate', authenticate, requireResearcher, async (req, res, next) => {
  try {
    const { usageFrequencyRating, avgTaskDurationMs, totalErrors, loginCount } = req.body;
    const result = await classifyExpertise({
      usageFrequencyRating,
      avgTaskDurationMs,
      totalErrors,
      loginCount,
    });
    return res.json({ result });
  } catch (err) {
    return next(err);
  }
});

// POST /api/expertise/log — internal/explicit adaptation event log
router.post('/log', authenticate, async (req, res, next) => {
  try {
    const { participantId, sessionId, rulesVersionId, metrics, resultingProfile, reason } = req.body;
    const log = await logAdaptationDecision({
      participantId,
      userId: req.user.id,
      sessionId,
      rulesVersionId,
      metrics,
      resultingProfile,
      reason,
    });
    return res.status(201).json({ log });
  } catch (err) {
    return next(err);
  }
});

export default router;
