# Paper Draft — Section 4: Methodology and Experimental Design

> **Status:** Proposed Methodology (Implemented in TaskFlow; awaiting ethics approval, pilot test, and participant recruitment).

## 4.1 Participants (Planned)
- **Target Groups:** Novice and Expert users (recruited from BSSE/university students and staff with varied productivity-app familiarity).
- **Planned Sample Size:** `[TBD — e.g., N = 24–30 total (12–15 Novice, 12–15 Expert), justified via G*Power power analysis for 2 × 2 Mixed ANOVA]`.
- **Ethics:** Departmental ethics approval obtained prior to recruitment; digital informed consent; anonymized participant codes (`P-001`); right to withdraw at any time with automatic exclusion from analysis.

## 4.2 Apparatus and Prototype (TaskFlow)
- **System:** TaskFlow, a web-based mid-complexity task management application built with React.js, Tailwind CSS, Node.js/Express, and PostgreSQL.
- **Conditions:**
  1. **Static UI (Control):** Fixed 2-column card layout, standard toolbar, modal task creation, no shortcuts or adaptive guidance.
  2. **Adaptive UI (Experimental):** Renders Novice, Intermediate, or Expert profiles according to the documented adaptation rules (`docs/adaptation-rules.md`).
- **Expertise Classification Model:** Transparent weighted composite of Usage Frequency ($w_F = 0.30$), Calibration Speed ($w_S = 0.35$), and Calibration Error Accuracy ($w_E = 0.35$), computed during a neutral 3-task calibration phase and locked before experimental conditions begin.

## 4.3 Experimental Design & Counterbalancing
- **Design:** 2 × 2 Mixed Factorial Design (Expertise [Novice vs. Expert] × Interface Condition [Static vs. Adaptive]).
- **Counterbalancing:** Participants alternate between `Static -> Adaptive` and `Adaptive -> Static` order, paired with two isomorphic 8-task sets (Set A and Set B) so task content is never repeated across conditions.
- **Blinding:** Neutral condition labels (`Interface A`, `Interface B`) prevent expectation bias during self-report surveys.

## 4.4 Measures
- **Behavioral (Logged Automatically):** Task completion time (`duration_ms`), task success rate (`%`), error count and error type (`validation_error`, `wrong_action`, `wrong_filter`, `missed_field`, `navigation_error`, `abandoned`), interaction count, and error recovery rate.
- **Subjective (Post-Condition):**
  - **SUS** (0–100)
  - **NASA-TLX** (0–100, Raw TLX across 6 dimensions)
  - **Perceived Control** (custom 6-item 5-point Likert scale; Cronbach's $\alpha$ to be reported)
- **Qualitative:** Optional open-ended post-study feedback analyzed via reflexive thematic analysis (Braun & Clarke).
