import { query } from '../config/db.js';

/**
 * Adaptation rule definitions mapped to each UI profile.
 * Fully documented so another researcher can reproduce the exact UI adaptations.
 */
export const ADAPTATION_PROFILES = {
  static: {
    profile: 'static',
    label: 'Static Baseline',
    layoutDensity: 'standard',
    columns: 2,
    taskCreationMode: 'modal',
    toolbarStyle: 'standard',
    showTooltips: false,
    showGuidanceBanners: false,
    showBulkOperations: false,
    showAdvancedFilters: true,
    showQuickFilterChips: false,
    enableKeyboardShortcuts: false,
    showShortcutHints: false,
    largeButtons: false,
    description: 'Fixed baseline interface with consistent layout and controls for all users.',
  },
  novice: {
    profile: 'novice',
    label: 'Adaptive — Novice',
    layoutDensity: 'spacious',
    columns: 1,
    taskCreationMode: 'guided',
    toolbarStyle: 'labeled_large',
    showTooltips: true,
    showGuidanceBanners: true,
    showBulkOperations: false,
    showAdvancedFilters: false, // Collapsed under "More Options"
    showQuickFilterChips: false,
    enableKeyboardShortcuts: false,
    showShortcutHints: false,
    largeButtons: true,
    description: 'Simplified single-column dashboard, large clearly labeled controls, guided task creation, helpful tooltips, and reduced clutter.',
  },
  intermediate: {
    profile: 'intermediate',
    label: 'Adaptive — Intermediate',
    layoutDensity: 'balanced',
    columns: 2,
    taskCreationMode: 'modal',
    toolbarStyle: 'standard',
    showTooltips: true,
    showGuidanceBanners: false,
    showBulkOperations: true,
    showAdvancedFilters: true,
    showQuickFilterChips: true,
    enableKeyboardShortcuts: true,
    showShortcutHints: false,
    largeButtons: false,
    description: 'Balanced 2-column interface with optional tips, toggleable bulk actions, and basic shortcuts.',
  },
  expert: {
    profile: 'expert',
    label: 'Adaptive — Expert',
    layoutDensity: 'compact',
    columns: 1, // Compact high-density table view
    taskCreationMode: 'quick_inline',
    toolbarStyle: 'compact_advanced',
    showTooltips: false,
    showGuidanceBanners: false,
    showBulkOperations: true,
    showAdvancedFilters: true,
    showQuickFilterChips: true,
    enableKeyboardShortcuts: true,
    showShortcutHints: true,
    largeButtons: false,
    description: 'Compact high-density workspace with inline quick-create, keyboard shortcuts, saved filter chips, and always-visible bulk operations.',
  },
};

export async function getActiveRules() {
  const result = await query(
    'SELECT * FROM expertise_rules_config WHERE is_active = TRUE ORDER BY updated_at DESC LIMIT 1'
  );
  if (result.rows.length > 0) {
    return result.rows[0];
  }
  return {
    id: null,
    version_name: 'v1.0-fallback',
    weights_json: { usage_frequency: 0.3, speed: 0.35, error_rate: 0.35 },
    thresholds_json: {
      novice_max: 45,
      expert_min: 75,
      fast_task_ms: 12000,
      slow_task_ms: 45000,
      max_expected_errors: 6,
    },
    notes: 'Fallback default rules.',
  };
}

/**
 * Transparent, explainable rule-based expertise classification model.
 * Inputs:
 * - usageFrequencyRating (1–5 self-report or normalized app usage)
 * - avgTaskDurationMs (average ms across calibration tasks)
 * - totalErrors (total errors across calibration tasks)
 * - loginCount (optional historical usage count)
 */
export async function classifyExpertise({
  usageFrequencyRating = 3,
  avgTaskDurationMs = 25000,
  totalErrors = 1,
  loginCount = 1,
  rulesOverride = null,
}) {
  const rules = rulesOverride || (await getActiveRules());
  const weights = rules.weights_json;
  const thresholds = rules.thresholds_json;

  // 1. Usage frequency score (0–100)
  // Combines 1-5 rating (0–100) with minor bonus for returning sessions (capped at 100)
  const clampedFreq = Math.min(5, Math.max(1, Number(usageFrequencyRating) || 3));
  const baseFreqScore = ((clampedFreq - 1) / 4) * 100;
  const sessionBonus = Math.min(15, Math.max(0, (Number(loginCount) - 1) * 3));
  const usageFrequencyScore = Math.min(100, Math.round((baseFreqScore * 0.9 + sessionBonus) * 100) / 100);

  // 2. Speed score (0–100): faster than fast_task_ms -> 100, slower than slow_task_ms -> 0
  const fastMs = Number(thresholds.fast_task_ms) || 12000;
  const slowMs = Number(thresholds.slow_task_ms) || 45000;
  const duration = Math.max(1000, Number(avgTaskDurationMs) || 25000);
  let speedScore;
  if (duration <= fastMs) {
    speedScore = 100;
  } else if (duration >= slowMs) {
    speedScore = 0;
  } else {
    speedScore = ((slowMs - duration) / (slowMs - fastMs)) * 100;
  }
  speedScore = Math.round(speedScore * 100) / 100;

  // 3. Error accuracy score (0–100): 0 errors -> 100, >= max_expected_errors -> 0
  const maxErrors = Math.max(1, Number(thresholds.max_expected_errors) || 6);
  const errors = Math.max(0, Number(totalErrors) || 0);
  const errorPenalty = Math.min(100, (errors / maxErrors) * 100);
  const errorAccuracyScore = Math.round((100 - errorPenalty) * 100) / 100;

  // Weighted composite score
  const wF = Number(weights.usage_frequency) || 0.3;
  const wS = Number(weights.speed) || 0.35;
  const wE = Number(weights.error_rate) || 0.35;
  const weightSum = wF + wS + wE || 1;

  const compositeScore = Math.round(
    ((wF * usageFrequencyScore + wS * speedScore + wE * errorAccuracyScore) / weightSum) * 100
  ) / 100;

  const noviceMax = Number(thresholds.novice_max) ?? 45;
  const expertMin = Number(thresholds.expert_min) ?? 75;

  let level = 'intermediate';
  if (compositeScore < noviceMax) {
    level = 'novice';
  } else if (compositeScore >= expertMin) {
    level = 'expert';
  }

  const reason = `Composite score ${compositeScore}/100 (Usage Frequency: ${usageFrequencyScore} [w=${wF}], Speed: ${speedScore} at ${Math.round(duration / 1000)}s avg [w=${wS}], Error Accuracy: ${errorAccuracyScore} with ${errors} error(s) [w=${wE}]). Thresholds: Novice < ${noviceMax}, Expert >= ${expertMin}. Assigned: ${level.toUpperCase()}.`;

  return {
    level,
    compositeScore,
    reason,
    rulesVersionId: rules.id,
    rulesVersionName: rules.version_name,
    metrics: {
      usageFrequencyRating: clampedFreq,
      usageFrequencyScore,
      avgTaskDurationMs: Math.round(duration),
      speedScore,
      totalErrors: errors,
      errorAccuracyScore,
      compositeScore,
    },
    adaptationProfile: ADAPTATION_PROFILES[level],
  };
}

export async function logAdaptationDecision({
  participantId = null,
  userId = null,
  sessionId = null,
  rulesVersionId = null,
  metrics = {},
  resultingProfile = 'static',
  reason = '',
}) {
  const profileConfig = ADAPTATION_PROFILES[resultingProfile] || ADAPTATION_PROFILES.static;
  const result = await query(
    `INSERT INTO adaptation_logs (participant_id, user_id, session_id, rules_version_id, computed_metrics_json, resulting_profile, applied_adaptations_json, reason)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7::jsonb, $8)
     RETURNING *`,
    [
      participantId,
      userId,
      sessionId,
      rulesVersionId,
      JSON.stringify(metrics),
      resultingProfile,
      JSON.stringify(profileConfig),
      reason,
    ]
  );
  return result.rows[0];
}
