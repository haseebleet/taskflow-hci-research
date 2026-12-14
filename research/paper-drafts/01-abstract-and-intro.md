# Paper Draft — Section 1 & 2: Abstract Structure and Introduction

> **Status:** Proposal / Pre-Data-Collection Draft. Placeholders marked `[TBD AFTER EXPERIMENT]` must only be filled after ethics-approved participant evaluation and statistical analysis.

## Proposed Title
**An Empirical Evaluation of Expertise-Based Adaptive User Interfaces: Comparing Adaptive and Static Interfaces for Novice and Expert Users**

---

## 1. Abstract Structure (Target: 150–250 words)
- **Problem:** Most productivity web applications present an identical static interface to every user, risking cognitive overload for novices and interaction inefficiency for experts.
- **Method:** We developed **TaskFlow**, a mid-complexity task management application featuring both a fixed **Static UI** and a rule-based **Adaptive UI** driven by a transparent expertise model (usage frequency, baseline speed, and error rate). Using a 2 × 2 mixed factorial design with counterbalanced condition order, we evaluate `[N]` novice and `[N]` expert participants across 8 standardized tasks per condition.
- **Key Results (with numbers):** `[TBD AFTER EXPERIMENT — report mean completion time, error rates, SUS, NASA-TLX, Perceived Control, p-values, and effect sizes without fabricating values.]`
- **Contribution:** A fully documented, reproducible set of expertise-based layout adaptation rules, an open experimental testbed, and empirical evidence on how adaptation benefits differ between novice and expert users.

---

## 2. Introduction

### 2.1 Motivation & Problem Statement
Modern web applications serve diverse user populations ranging from first-time novices to daily power users. A uniform static interface forces a design compromise: exposing advanced bulk actions, dense tables, and keyboard shortcuts can overwhelm novices, whereas stripping down controls into step-by-step wizards slows down experts. Expertise-based Adaptive User Interfaces (AUIs) aim to resolve this trade-off by tailoring layout density, guidance, and interaction shortcuts to each user's skill level. However, prior HCI research also warns that poorly designed or opaque adaptations can harm spatial predictability and reduce users' perceived control.

### 2.2 Research Questions
- **RQ1:** Does an expertise-based adaptive UI improve task completion time compared with a static UI?
- **RQ2:** Does an adaptive UI reduce user errors for novice and expert users?
- **RQ3:** How does UI adaptation affect perceived control, workload (NASA-TLX), and overall usability (SUS)?

### 2.3 Hypotheses (To Be Tested Empirically)
- **H1:** Users working with the adaptive interface will complete standardized tasks faster than users working with the static interface.
- **H2:** Users working with the adaptive interface will commit fewer task errors than users working with the static interface.
- **H3:** The effect of interface adaptation on performance, workload, and perceived control will interact with user expertise (differing between novice and expert users).

### 2.4 Planned Contributions
1. A transparent, configurable, rule-based expertise classification model combining usage frequency, calibration speed, and error rate.
2. A fully documented comparison of Static vs. Adaptive UI rules implemented in a realistic task management system (**TaskFlow**).
3. Empirical evaluation of the Expertise × Interface Condition interaction across behavioral and subjective HCI metrics *(pending participant study)*.
