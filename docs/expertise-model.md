# Expertise Classification Model

## 1. Overview

In accordance with **Idea 6** of the *HCI Research Guide*, TaskFlow implements a transparent, explainable, rule-based expertise model grounded in three observable factors:

1. **Usage Frequency ($F$):** Pre-study self-reported frequency of task-manager/productivity-tool use and familiarity (1–5 scale, normalized to 0–100), plus historical login count in workspace mode.
2. **Task Completion Speed ($S$):** Average completion duration (in milliseconds) across the 3 neutral tasks in the **Baseline Calibration Phase**, normalized linearly to 0–100 between configurable bounds (`fast_task_ms` and `slow_task_ms`).
3. **Error Rate ($E$):** Total errors logged during calibration, converted to an accuracy score (`0–100`, where `0 errors = 100` and `>= max_expected_errors = 0`).

## 2. Composite Scoring Formula

$$\text{Score} = \frac{w_F \cdot F + w_S \cdot S + w_E \cdot (100 - E_{\text{penalty}})}{w_F + w_S + w_E}$$

### Default Configurable Parameters (`v1.0-default`)

> **Methodological Note:** These initial weights and thresholds are configurable engineering heuristics designed for pilot calibration. They are **not** claimed to be externally validated psychometric cutoffs and should be inspected/tuned after pilot testing (2–3 participants) with supervisor review.

| Parameter | Default Value | Description |
| :--- | :--- | :--- |
| `weights.usage_frequency` ($w_F$) | `0.30` | Weight for usage frequency & familiarity |
| `weights.speed` ($w_S$) | `0.35` | Weight for calibration task speed |
| `weights.error_rate` ($w_E$) | `0.35` | Weight for calibration accuracy (low errors) |
| `thresholds.fast_task_ms` | `12000` (12s) | Average duration at or below which Speed Score = 100 |
| `thresholds.slow_task_ms` | `45000` (45s) | Average duration at or above which Speed Score = 0 |
| `thresholds.max_expected_errors` | `6` | Calibration error count at or above which Accuracy Score = 0 |
| `thresholds.novice_max` | `< 45` | Scores strictly below 45 classify as **Novice** |
| `thresholds.expert_min` | `>= 75` | Scores at or above 75 classify as **Expert** |
| Intermediate band | `45 <= Score < 75` | Scores between `novice_max` and `expert_min` classify as **Intermediate** |

## 3. Reproducibility, Logging & Overrides

- **Versioned Rules:** Updating weights or thresholds in the Researcher Dashboard creates a new row in `expertise_rules_config` rather than overwriting history.
- **Classification Reason:** Every participant record stores `classification_score` and a human-readable `classification_reason` listing the exact factor scores and weights used.
- **Adaptation Audit Log:** Every session assignment writes a snapshot to `adaptation_logs`.
- **Researcher Override:** Researchers can override a participant's expertise group when justified (e.g., an external interruption distorted calibration timing); an override justification note is mandatory and logged.
- **No Mid-Experiment Contamination:** Classification is locked after calibration and never mutated automatically during an active experimental condition.
