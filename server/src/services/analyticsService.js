import { query } from '../config/db.js';
import { classifyExpertise, logAdaptationDecision } from './expertiseService.js';
import { scoreSUS, scoreNasaTlx, scorePerceivedControl } from './questionnaireService.js';
import { TASK_SETS, generateAnonymousCode } from './experimentService.js';

/**
 * Helper to escape CSV values cleanly.
 */
function csvEscape(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function toCsv(headers, rows) {
  const headerLine = headers.map(csvEscape).join(',');
  const dataLines = rows.map((row) => headers.map((h) => csvEscape(row[h])).join(','));
  return [headerLine, ...dataLines].join('\n');
}

/**
 * Compute comprehensive analytics for the Researcher Dashboard.
 * Strictly separates real participant data (is_synthetic_demo = FALSE) from optional synthetic demo data.
 */
export async function getDashboardAnalytics({
  includeSynthetic = false,
  expertise = 'all',
  condition = 'all',
  taskCode = 'all',
  participantCode = 'all',
}) {
  const synthClause = includeSynthetic ? 'TRUE' : 'p.is_synthetic_demo = FALSE';

  // 1. Participants summary
  const participantsRes = await query(
    `SELECT p.*
     FROM participants p
     WHERE ${synthClause}
     ORDER BY p.created_at DESC`
  );
  const allParticipants = participantsRes.rows;

  const filteredParticipants = allParticipants.filter((p) => {
    if (p.withdrawn) return false;
    if (expertise !== 'all' && p.assigned_expertise_group !== expertise) return false;
    if (participantCode !== 'all' && p.anonymous_code !== participantCode) return false;
    return true;
  });

  const participantIds = filteredParticipants.map((p) => p.id);

  // 2. Sessions
  const sessionsRes = await query(
    `SELECT s.*, p.anonymous_code, p.assigned_expertise_group, p.is_synthetic_demo
     FROM experiment_sessions s
     JOIN participants p ON p.id = s.participant_id
     WHERE ${synthClause} AND p.withdrawn = FALSE AND s.interface_condition IN ('static', 'adaptive')
     ORDER BY s.created_at DESC`
  );
  const filteredSessions = sessionsRes.rows.filter((s) => {
    if (expertise !== 'all' && s.assigned_expertise_group !== expertise) return false;
    if (condition !== 'all' && s.interface_condition !== condition) return false;
    if (participantCode !== 'all' && s.anonymous_code !== participantCode) return false;
    return true;
  });

  // 3. Task runs
  const runsRes = await query(
    `SELECT r.*, s.interface_condition, s.active_ui_profile, s.task_set,
            p.anonymous_code, p.assigned_expertise_group, p.is_synthetic_demo
     FROM task_runs r
     JOIN experiment_sessions s ON s.id = r.session_id
     JOIN participants p ON p.id = r.participant_id
     WHERE ${synthClause} AND p.withdrawn = FALSE AND s.interface_condition IN ('static', 'adaptive')
     ORDER BY r.started_at DESC`
  );
  const filteredRuns = runsRes.rows.filter((r) => {
    if (expertise !== 'all' && r.assigned_expertise_group !== expertise) return false;
    if (condition !== 'all' && r.interface_condition !== condition) return false;
    if (taskCode !== 'all' && r.task_code !== taskCode) return false;
    if (participantCode !== 'all' && r.anonymous_code !== participantCode) return false;
    return true;
  });

  // 4. Questionnaires
  const qRes = await query(
    `SELECT q.*, p.anonymous_code, p.assigned_expertise_group, p.is_synthetic_demo
     FROM questionnaire_responses q
     JOIN participants p ON p.id = q.participant_id
     WHERE ${synthClause} AND p.withdrawn = FALSE
     ORDER BY q.submitted_at DESC`
  );
  const filteredQuestionnaires = qRes.rows.filter((q) => {
    if (expertise !== 'all' && q.assigned_expertise_group !== expertise) return false;
    if (condition !== 'all' && q.interface_condition !== condition) return false;
    if (participantCode !== 'all' && q.anonymous_code !== participantCode) return false;
    return true;
  });

  // Helper to compute mean safely
  const avg = (arr) => (arr.length ? Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 100) / 100 : 0);

  // Build condition x expertise comparison matrix (2x2 + intermediate if present)
  const groups = ['novice', 'intermediate', 'expert'];
  const conditions = ['static', 'adaptive'];

  const comparisonMatrix = [];
  for (const grp of groups) {
    for (const cond of conditions) {
      const runs = filteredRuns.filter(
        (r) => r.assigned_expertise_group === grp && r.interface_condition === cond && r.duration_ms !== null
      );
      const qSus = filteredQuestionnaires.filter(
        (q) => q.assigned_expertise_group === grp && q.interface_condition === cond && q.instrument === 'sus'
      );
      const qTlx = filteredQuestionnaires.filter(
        (q) => q.assigned_expertise_group === grp && q.interface_condition === cond && q.instrument === 'nasa_tlx'
      );
      const qCtrl = filteredQuestionnaires.filter(
        (q) => q.assigned_expertise_group === grp && q.interface_condition === cond && q.instrument === 'perceived_control'
      );

      comparisonMatrix.push({
        expertise: grp,
        condition: cond,
        taskRuns: runs.length,
        avgDurationSec: avg(runs.map((r) => Number(r.duration_ms) / 1000)),
        avgErrors: avg(runs.map((r) => Number(r.error_count))),
        successRatePct: runs.length ? Math.round((runs.filter((r) => r.success).length / runs.length) * 1000) / 10 : 0,
        avgSus: avg(qSus.map((q) => Number(q.computed_score))),
        avgNasaTlx: avg(qTlx.map((q) => Number(q.computed_score))),
        avgPerceivedControl: avg(qCtrl.map((q) => Number(q.computed_score))),
      });
    }
  }

  // Condition-level summary (Static vs Adaptive)
  const conditionSummary = conditions.map((cond) => {
    const runs = filteredRuns.filter((r) => r.interface_condition === cond && r.duration_ms !== null);
    const qSus = filteredQuestionnaires.filter((q) => q.interface_condition === cond && q.instrument === 'sus');
    const qTlx = filteredQuestionnaires.filter((q) => q.interface_condition === cond && q.instrument === 'nasa_tlx');
    const qCtrl = filteredQuestionnaires.filter((q) => q.interface_condition === cond && q.instrument === 'perceived_control');
    return {
      condition: cond,
      sessions: filteredSessions.filter((s) => s.interface_condition === cond).length,
      taskRuns: runs.length,
      avgDurationSec: avg(runs.map((r) => Number(r.duration_ms) / 1000)),
      avgErrors: avg(runs.map((r) => Number(r.error_count))),
      avgInteractions: avg(runs.map((r) => Number(r.interaction_count))),
      successRatePct: runs.length ? Math.round((runs.filter((r) => r.success).length / runs.length) * 1000) / 10 : 0,
      avgSus: avg(qSus.map((q) => Number(q.computed_score))),
      avgNasaTlx: avg(qTlx.map((q) => Number(q.computed_score))),
      avgPerceivedControl: avg(qCtrl.map((q) => Number(q.computed_score))),
    };
  });

  // Task-by-task comparison
  const taskCodes = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8'];
  const byTask = taskCodes.map((code) => {
    const staticRuns = filteredRuns.filter((r) => r.task_code === code && r.interface_condition === 'static' && r.duration_ms !== null);
    const adaptiveRuns = filteredRuns.filter((r) => r.task_code === code && r.interface_condition === 'adaptive' && r.duration_ms !== null);
    return {
      taskCode: code,
      staticAvgSec: avg(staticRuns.map((r) => Number(r.duration_ms) / 1000)),
      adaptiveAvgSec: avg(adaptiveRuns.map((r) => Number(r.duration_ms) / 1000)),
      staticAvgErrors: avg(staticRuns.map((r) => Number(r.error_count))),
      adaptiveAvgErrors: avg(adaptiveRuns.map((r) => Number(r.error_count))),
    };
  });

  // Distribution counts
  const expertiseDistribution = {
    novice: filteredParticipants.filter((p) => p.assigned_expertise_group === 'novice').length,
    intermediate: filteredParticipants.filter((p) => p.assigned_expertise_group === 'intermediate').length,
    expert: filteredParticipants.filter((p) => p.assigned_expertise_group === 'expert').length,
  };

  const completedRuns = filteredRuns.filter((r) => r.duration_ms !== null);

  return {
    summary: {
      totalParticipants: filteredParticipants.length,
      withdrawnParticipants: allParticipants.filter((p) => p.withdrawn).length,
      syntheticCount: allParticipants.filter((p) => p.is_synthetic_demo).length,
      realCount: allParticipants.filter((p) => !p.is_synthetic_demo && !p.withdrawn).length,
      staticSessions: filteredSessions.filter((s) => s.interface_condition === 'static').length,
      adaptiveSessions: filteredSessions.filter((s) => s.interface_condition === 'adaptive').length,
      avgCompletionTimeSec: avg(completedRuns.map((r) => Number(r.duration_ms) / 1000)),
      avgErrorCount: avg(completedRuns.map((r) => Number(r.error_count))),
      taskSuccessRatePct: completedRuns.length
        ? Math.round((completedRuns.filter((r) => r.success).length / completedRuns.length) * 1000) / 10
        : 0,
      avgSus: avg(filteredQuestionnaires.filter((q) => q.instrument === 'sus').map((q) => Number(q.computed_score))),
      avgNasaTlx: avg(filteredQuestionnaires.filter((q) => q.instrument === 'nasa_tlx').map((q) => Number(q.computed_score))),
      avgPerceivedControl: avg(
        filteredQuestionnaires.filter((q) => q.instrument === 'perceived_control').map((q) => Number(q.computed_score))
      ),
    },
    expertiseDistribution,
    conditionSummary,
    comparisonMatrix,
    byTask,
    participants: allParticipants,
    participantIds,
    recentRuns: filteredRuns.slice(0, 50),
  };
}

/**
 * Generates clearly labeled SYNTHETIC demonstration records (is_synthetic_demo = TRUE)
 * for UI/chart demonstration only. Never mixed into real participant exports unless explicitly toggled.
 */
export async function generateSyntheticDemoData() {
  // Check if demo data already exists
  const existing = await query('SELECT COUNT(*)::int AS cnt FROM participants WHERE is_synthetic_demo = TRUE');
  if (existing.rows[0].cnt >= 8) {
    return { created: 0, message: 'Synthetic demonstration dataset (8 demo users) already exists.' };
  }

  // Clear any partial synthetic set before seeding the full 8-user demo cohort
  await query('DELETE FROM participants WHERE is_synthetic_demo = TRUE');

  const demoProfiles = [
    { usage: 1, calMs: 41000, calErr: 4, order: 'static_first', feedback: '[SYNTHETIC DEMO] The guided labels and tooltips made creating tasks much clearer.' },
    { usage: 2, calMs: 37500, calErr: 3, order: 'adaptive_first', feedback: '[SYNTHETIC DEMO] Less clutter helped me find the filter dropdown faster.' },
    { usage: 1, calMs: 39000, calErr: 4, order: 'static_first', feedback: '[SYNTHETIC DEMO] Large buttons and step hints reduced my mistakes.' },
    { usage: 3, calMs: 24500, calErr: 2, order: 'adaptive_first', feedback: '[SYNTHETIC DEMO] Both interfaces were usable; quick filter chips were handy.' },
    { usage: 3, calMs: 22000, calErr: 1, order: 'static_first', feedback: '[SYNTHETIC DEMO] Felt comfortable in both; balanced layout worked well.' },
    { usage: 5, calMs: 11200, calErr: 0, order: 'adaptive_first', feedback: '[SYNTHETIC DEMO] Inline quick-create and keyboard shortcuts saved noticeable time.' },
    { usage: 5, calMs: 9600, calErr: 0, order: 'static_first', feedback: '[SYNTHETIC DEMO] Compact table view and inline dropdowns felt much faster.' },
    { usage: 4, calMs: 10800, calErr: 0, order: 'adaptive_first', feedback: '[SYNTHETIC DEMO] High-density layout gave me strong control over tasks.' },
  ];

  let created = 0;
  for (let pIdx = 0; pIdx < demoProfiles.length; pIdx++) {
    const prof = demoProfiles[pIdx];
    const code = await generateAnonymousCode(true);
    const classification = await classifyExpertise({
      usageFrequencyRating: prof.usage,
      avgTaskDurationMs: prof.calMs,
      totalErrors: prof.calErr,
      loginCount: prof.usage,
    });

    const pRes = await query(
      `INSERT INTO participants (
        anonymous_code, consent_given, consent_timestamp,
        self_reported_usage_frequency, self_reported_familiarity,
        assigned_expertise_group, classification_score, classification_reason,
        counterbalance_order, open_feedback, is_synthetic_demo
      ) VALUES ($1, TRUE, NOW(), $2, $2, $3, $4, $5, $6, $7, TRUE)
      RETURNING *`,
      [
        code,
        prof.usage,
        classification.level,
        classification.compositeScore,
        `[SYNTHETIC DEMO] ${classification.reason}`,
        prof.order,
        prof.feedback,
      ]
    );
    const participant = pRes.rows[0];
    created += 1;

    const sessionDefs =
      prof.order === 'static_first'
        ? [
            { condition: 'static', profile: 'static', set: 'set_a', order: 1 },
            { condition: 'adaptive', profile: classification.level, set: 'set_b', order: 2 },
          ]
        : [
            { condition: 'adaptive', profile: classification.level, set: 'set_a', order: 1 },
            { condition: 'static', profile: 'static', set: 'set_b', order: 2 },
          ];

    for (const sDef of sessionDefs) {
      const sRes = await query(
        `INSERT INTO experiment_sessions (
          participant_id, interface_condition, active_ui_profile, task_set, phase_order, blind_label, status, started_at, completed_at
        ) VALUES ($1, $2, $3, $4, $5, $6, 'completed', NOW() - INTERVAL '10 minutes', NOW())
        RETURNING *`,
        [participant.id, sDef.condition, sDef.profile, sDef.set, sDef.order, `Interface ${sDef.order === 1 ? 'A' : 'B'}`]
      );
      const session = sRes.rows[0];

      await logAdaptationDecision({
        participantId: participant.id,
        sessionId: session.id,
        rulesVersionId: classification.rulesVersionId,
        metrics: classification.metrics,
        resultingProfile: sDef.profile,
        reason: `[SYNTHETIC DEMO] Assigned ${sDef.profile} for ${sDef.condition} session.`,
      });

      const isAdaptive = sDef.condition === 'adaptive';
      const baseMs = classification.level === 'novice' ? (isAdaptive ? 18000 : 25000) : classification.level === 'expert' ? (isAdaptive ? 8500 : 12500) : isAdaptive ? 14500 : 16500;
      const baseErr = classification.level === 'novice' ? (isAdaptive ? 0 : 2) : classification.level === 'expert' ? 0 : isAdaptive ? 0 : 1;

      for (let i = 0; i < TASK_SETS[sDef.set].tasks.length; i++) {
        const t = TASK_SETS[sDef.set].tasks[i];
        const duration = Math.round(baseMs + ((i * 1137) % 3500));
        const errCount = i % 3 === 0 ? baseErr : 0;
        await query(
          `INSERT INTO task_runs (
            session_id, participant_id, task_code, task_title, task_instruction,
            started_at, completed_at, duration_ms, success, error_count, interaction_count, recovered_from_error
          ) VALUES ($1, $2, $3, $4, $5, NOW() - INTERVAL '5 minutes', NOW(), $6, TRUE, $7, $8, $9)`,
          [session.id, participant.id, t.code, t.title, t.instruction, duration, errCount, 4 + (i % 4), errCount > 0]
        );
      }

      // Synthetic questionnaire scores (clearly flagged via participant.is_synthetic_demo)
      const susAnswers = isAdaptive ? [4, 2, 4, 2, 4, 2, 4, 2, 4, 2] : [3, 3, 4, 2, 3, 3, 3, 3, 3, 2];
      const sus = scoreSUS(susAnswers);
      await query(
        `INSERT INTO questionnaire_responses (session_id, participant_id, interface_condition, instrument, raw_answers_json, computed_score, subscores_json)
         VALUES ($1, $2, $3, 'sus', $4::jsonb, $5, $6::jsonb)`,
        [session.id, participant.id, sDef.condition, JSON.stringify(susAnswers), sus.computedScore, JSON.stringify(sus.subscores)]
      );

      const tlxRatings = isAdaptive
        ? { mental: 30, physical: 15, temporal: 25, performance: 20, effort: 28, frustration: 22 }
        : { mental: 48, physical: 20, temporal: 40, performance: 35, effort: 45, frustration: 42 };
      const tlx = scoreNasaTlx(tlxRatings);
      await query(
        `INSERT INTO questionnaire_responses (session_id, participant_id, interface_condition, instrument, raw_answers_json, computed_score, subscores_json)
         VALUES ($1, $2, $3, 'nasa_tlx', $4::jsonb, $5, $6::jsonb)`,
        [session.id, participant.id, sDef.condition, JSON.stringify(tlxRatings), tlx.computedScore, JSON.stringify(tlx.subscores)]
      );

      const ctrlAnswers = isAdaptive ? [4, 4, 4, 4, 2, 4] : [3, 4, 3, 3, 2, 3];
      const ctrl = scorePerceivedControl(ctrlAnswers);
      await query(
        `INSERT INTO questionnaire_responses (session_id, participant_id, interface_condition, instrument, raw_answers_json, computed_score, subscores_json)
         VALUES ($1, $2, $3, 'perceived_control', $4::jsonb, $5, $6::jsonb)`,
        [session.id, participant.id, sDef.condition, JSON.stringify(ctrlAnswers), ctrl.computedScore, JSON.stringify(ctrl.subscores)]
      );
    }
  }

  return { created, message: `Created ${created} clearly labeled synthetic demonstration participants.` };
}

export async function clearSyntheticDemoData() {
  const res = await query('DELETE FROM participants WHERE is_synthetic_demo = TRUE RETURNING id');
  return { deleted: res.rows.length };
}
