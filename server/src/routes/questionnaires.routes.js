import express from 'express';
import { query } from '../config/db.js';
import { scoreNasaTlx, scorePerceivedControl, scoreSUS } from '../services/questionnaireService.js';

const router = express.Router();

// POST /api/questionnaires/submit
router.post('/submit', async (req, res, next) => {
  try {
    const { session_id, participant_id, interface_condition, instrument, answers, weights } = req.body;

    if (!session_id || !participant_id || !interface_condition || !instrument) {
      return res.status(400).json({ error: 'session_id, participant_id, interface_condition, and instrument are required.' });
    }

    let scored;
    if (instrument === 'sus') {
      scored = scoreSUS(answers);
    } else if (instrument === 'nasa_tlx') {
      scored = scoreNasaTlx(answers, weights);
    } else if (instrument === 'perceived_control') {
      scored = scorePerceivedControl(answers);
    } else {
      return res.status(400).json({ error: `Unsupported instrument: ${instrument}` });
    }

    const result = await query(
      `INSERT INTO questionnaire_responses (
        session_id, participant_id, interface_condition, instrument, raw_answers_json, computed_score, subscores_json
      ) VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7::jsonb)
      ON CONFLICT (session_id, instrument)
      DO UPDATE SET
        raw_answers_json = EXCLUDED.raw_answers_json,
        computed_score = EXCLUDED.computed_score,
        subscores_json = EXCLUDED.subscores_json,
        submitted_at = NOW()
      RETURNING *`,
      [
        session_id,
        participant_id,
        interface_condition,
        instrument,
        JSON.stringify(answers),
        scored.computedScore,
        JSON.stringify(scored.subscores),
      ]
    );

    return res.status(201).json({ response: result.rows[0] });
  } catch (err) {
    if (err.message && (err.message.includes('requires') || err.message.includes('must be between'))) {
      return res.status(400).json({ error: err.message });
    }
    return next(err);
  }
});

// GET /api/questionnaires/session/:sessionId
router.get('/session/:sessionId', async (req, res, next) => {
  try {
    const resQ = await query(
      'SELECT * FROM questionnaire_responses WHERE session_id = $1 ORDER BY submitted_at ASC',
      [Number(req.params.sessionId)]
    );
    return res.json({ responses: resQ.rows });
  } catch (err) {
    return next(err);
  }
});

export default router;
