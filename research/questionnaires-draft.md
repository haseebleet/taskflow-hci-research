# Evaluation Questionnaires Draft

> **[REQUIRES SUPERVISOR REVIEW BEFORE PILOT]**

Each participant completes all three instruments **separately after each interface condition** (Static UI and Adaptive UI).

---

## 1. System Usability Scale (SUS — Brooke, 1996) [Standard Validated Instrument]
Scale: `1 = Strongly Disagree` to `5 = Strongly Agree`
1. I think that I would like to use this interface frequently.
2. I found the interface unnecessarily complex.
3. I thought the interface was easy to use.
4. I think that I would need the support of a technical person to be able to use this interface.
5. I found the various functions in this interface were well integrated.
6. I thought there was too much inconsistency in this interface.
7. I would imagine that most people would learn to use this interface very quickly.
8. I found the interface very cumbersome to use.
9. I felt very confident using the interface.
10. I needed to learn a lot of things before I could get going with this interface.

**Scoring:** Odd items = $(\text{rating} - 1)$; Even items = $(5 - \text{rating})$; Total SUS = $\text{Sum} \times 2.5$ (Range `0–100`; benchmark average `68`).

---

## 2. NASA Task Load Index (NASA-TLX — Hart & Staveland, 1988) [Standard Validated Instrument]
Scale: `0 = Very Low` to `100 = Very High` (5-point increments)
1. **Mental Demand:** How mentally demanding were the tasks?
2. **Physical Demand:** How physically demanding were the tasks?
3. **Temporal Demand:** How hurried or rushed was the pace of the tasks?
4. **Performance:** How unsuccessful did you feel in accomplishing what you were asked to do? (`0 = Perfect`, `100 = Failure`)
5. **Effort:** How hard did you have to work to accomplish your level of performance?
6. **Frustration:** How insecure, discouraged, irritated, stressed, or annoyed were you?

**Scoring:** Default **Raw NASA-TLX** = unweighted mean of the 6 dimensions (`0–100`; lower indicates lower workload). Optional weighted mode supported in `questionnaireService.js`.

---

## 3. Perceived Control Scale [Custom Study-Specific Instrument — Not Externally Validated]

> **Disclosure:** These 6 items are custom-authored for this study to assess perceived control over interface behavior and layout adaptation. They are **not** claimed to be a previously validated psychometric instrument; internal reliability (**Cronbach's $\alpha$**) will be computed and reported on collected participant data.

Scale: `1 = Strongly Disagree` to `5 = Strongly Agree`
1. I felt in control of how the interface behaved while completing my tasks.
2. The layout and available controls matched the way I prefer to work.
3. I could easily find the actions I needed without feeling restricted by the interface.
4. The interface supported my workflow without getting in my way.
5. The interface felt unpredictable or changed in ways I did not want. *(Reverse-scored: $6 - \text{rating}$)*
6. Overall, I felt comfortable and confident directing my actions in this interface.

**Scoring:** Mean of the 6 adjusted items (`1.00–5.00`), also normalized to `0–100` via $\frac{\text{mean} - 1}{4} \times 100$.
