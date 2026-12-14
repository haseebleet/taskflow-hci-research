# Experimental Protocol (Draft)

> **[REQUIRES SUPERVISOR APPROVAL]**  
> **Status:** Proposed Methodology (No real participant evaluation has been conducted yet.)

## 1. Experimental Design
- **Design Type:** 2 × 2 Mixed Factorial Design (recommended default per HCI Research Guide).
  - **Between-Subjects Factor:** User Expertise (`Novice` vs. `Expert`; `Intermediate` tracked separately if recruited).
  - **Within-Subjects Factor:** Interface Condition (`Static UI` [Control] vs. `Adaptive UI` [Experimental]).
- **Counterbalancing:** Automatic AB/BA alternation (`static_first` vs. `adaptive_first`) paired with isomorphic Task Sets A and B to neutralize learning and order effects.
- **Condition Blinding:** Participants see neutral labels (`Interface A` and `Interface B`) during the session; full debriefing occurs at completion.

## 2. Target Sample Size (Per HCI Research Guide)
- **Pilot Study:** 2–3 participants (excluded from final analysis) to verify task wording, calibration thresholds (`fast_task_ms`, `slow_task_ms`, `novice_max`, `expert_min`), and session duration.
- **Main Study (Within-Subject):** Minimum 12–15 participants per expertise group (24–30 total across Novice and Expert groups; justify final $N$ using G\*Power for a 2 × 2 Mixed ANOVA with $\alpha = 0.05$, power $= 0.80$).

## 3. Procedure Checklist
1. Verify ethics clearance and clear any synthetic demo records from the database.
2. Seat participant at a consistent desktop/laptop display (record screen resolution and browser).
3. Open `/experiment` -> Participant reads Informed Consent and confirms.
4. Participant completes 2 intake familiarity sliders and the 3-task **Baseline Calibration Phase**.
5. System automatically computes expertise classification, locks the profile for the study, and logs the rationale to `adaptation_logs`.
6. Participant completes **Condition 1** (8 tasks) + **Post-Condition 1 Survey** (SUS, NASA-TLX, Perceived Control).
7. Short 1-minute rest break.
8. Participant completes **Condition 2** (8 isomorphic tasks) + **Post-Condition 2 Survey** (SUS, NASA-TLX, Perceived Control).
9. Optional open-ended qualitative feedback + debriefing.

## 4. Statistical Analysis Plan (Aligned with HCI Research Guide)
1. Export `task_runs.csv`, `questionnaires.csv`, and `participants.csv` from the Researcher Dashboard.
2. Check normality of residuals using the **Shapiro-Wilk** test.
3. For normal continuous outcomes (completion time, SUS, NASA-TLX, Perceived Control): run a **2 × 2 Mixed ANOVA** (Expertise × Condition) to test main effects and the **Expertise × Condition interaction** (H3). Report $F$, $p$, partial eta-squared ($\eta_p^2$), and 95% confidence intervals.
4. For non-normal or count outcomes (error counts, skewed times): use **Aligned Rank Transform (ART) ANOVA** or paired **Wilcoxon signed-rank** (within-subject) / **Mann-Whitney U** (between-subject) tests with effect sizes ($r$).
5. For categorical task success rates: use **McNemar's test** / **Chi-square**.
6. Compute **Cronbach's $\alpha$** for the custom 6-item Perceived Control scale to report internal consistency.
7. Analyze open-ended comments using **reflexive thematic analysis** (Braun & Clarke).
