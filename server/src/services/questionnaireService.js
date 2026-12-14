/**
 * Standard HCI Evaluation Instruments & Scoring Procedures
 *
 * 1. SUS (System Usability Scale — Brooke, 1996):
 *    - 10 items rated 1 (Strongly Disagree) to 5 (Strongly Agree).
 *    - Odd items (1,3,5,7,9): contribution = score - 1
 *    - Even items (2,4,6,8,10): contribution = 5 - score
 *    - Total SUS score = sum(contributions) * 2.5  (Range: 0–100; > 68 is above average)
 *
 * 2. NASA-TLX (Hart & Staveland, 1988):
 *    - 6 dimensions rated 0–100 (Mental, Physical, Temporal, Performance, Effort, Frustration).
 *    - Raw TLX = unweighted mean of the 6 dimensions (Range: 0–100; lower = less workload).
 *    - Weighted TLX = sum(rating_i * weight_i) / 15 when 15 pairwise weights are provided.
 *
 * 3. Perceived Control (Custom 6-item 5-point Likert instrument for Idea 6):
 *    - Clearly documented as a custom study-specific scale (not externally validated until
 *      reliability via Cronbach's alpha is assessed on collected participant data).
 *    - Item 5 is reverse-scored ("The interface changed in ways I did not expect or want").
 */

export function scoreSUS(answers) {
  if (!Array.isArray(answers) || answers.length !== 10) {
    throw new Error('SUS requires exactly 10 item responses (each 1–5).');
  }
  let sum = 0;
  const contributions = answers.map((val, idx) => {
    const num = Number(val);
    if (!Number.isFinite(num) || num < 1 || num > 5) {
      throw new Error(`SUS item ${idx + 1} must be between 1 and 5.`);
    }
    const isOddItem = (idx + 1) % 2 === 1;
    const contrib = isOddItem ? num - 1 : 5 - num;
    sum += contrib;
    return contrib;
  });

  const score = Math.round(sum * 2.5 * 100) / 100;
  return {
    computedScore: score,
    subscores: {
      raw_sum: sum,
      contributions,
      benchmark_note: score >= 68 ? 'Above standard 68 average' : 'Below standard 68 average',
    },
  };
}

const TLX_KEYS = ['mental', 'physical', 'temporal', 'performance', 'effort', 'frustration'];

export function scoreNasaTlx(ratings, weights = null) {
  if (!ratings || typeof ratings !== 'object') {
    throw new Error('NASA-TLX requires ratings for all 6 dimensions.');
  }

  const cleaned = {};
  let rawSum = 0;
  for (const key of TLX_KEYS) {
    const val = Number(ratings[key]);
    if (!Number.isFinite(val) || val < 0 || val > 100) {
      throw new Error(`NASA-TLX dimension "${key}" must be between 0 and 100.`);
    }
    cleaned[key] = val;
    rawSum += val;
  }

  const rawTlx = Math.round((rawSum / TLX_KEYS.length) * 100) / 100;

  if (weights && typeof weights === 'object') {
    let weightedSum = 0;
    let totalWeight = 0;
    for (const key of TLX_KEYS) {
      const w = Number(weights[key]) || 0;
      weightedSum += cleaned[key] * w;
      totalWeight += w;
    }
    if (totalWeight > 0) {
      const weightedTlx = Math.round((weightedSum / totalWeight) * 100) / 100;
      return {
        computedScore: weightedTlx,
        subscores: {
          ...cleaned,
          mode: 'weighted',
          raw_tlx: rawTlx,
          weighted_tlx: weightedTlx,
          weights,
        },
      };
    }
  }

  return {
    computedScore: rawTlx,
    subscores: {
      ...cleaned,
      mode: 'raw',
      raw_tlx: rawTlx,
    },
  };
}

export function scorePerceivedControl(answers) {
  if (!Array.isArray(answers) || answers.length !== 6) {
    throw new Error('Perceived Control questionnaire requires exactly 6 item responses (each 1–5).');
  }

  // Item 5 (index 4) is reverse-coded
  const reverseIndices = new Set([4]);
  let sum = 0;
  const adjusted = answers.map((val, idx) => {
    const num = Number(val);
    if (!Number.isFinite(num) || num < 1 || num > 5) {
      throw new Error(`Perceived Control item ${idx + 1} must be between 1 and 5.`);
    }
    const adj = reverseIndices.has(idx) ? 6 - num : num;
    sum += adj;
    return adj;
  });

  const meanLikert = Math.round((sum / answers.length) * 100) / 100; // 1.00 - 5.00
  const normalized100 = Math.round(((meanLikert - 1) / 4) * 100 * 100) / 100; // 0 - 100

  return {
    computedScore: normalized100,
    subscores: {
      mean_likert_1_to_5: meanLikert,
      normalized_0_to_100: normalized100,
      adjusted_items: adjusted,
      instrument_note: 'Custom 6-item Perceived Control scale (not externally validated; report Cronbach alpha after data collection).',
    },
  };
}
