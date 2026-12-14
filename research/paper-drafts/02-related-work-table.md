# Paper Draft — Section 3: Related Work Comparison Table (Starter Scaffold)

> **Important Research Workflow Note (Per HCI Research Guide):**  
> The university guide requires reviewing **20 to 30 recent papers (last 5 to 7 years)** from **ACM Digital Library, IEEE Xplore, Scopus, Springer, and Google Scholar** using snowballing.  
> The table below lists foundational, well-established HCI works plus a structured template for you to populate with 20+ recent (2020–2026) papers you personally read and verify. **Do not cite any paper you have not directly read and verified.**

## Thematic Structure for Related Work
1. **Adaptive vs. Adaptable User Interfaces** (automatic system adaptation vs. user-controlled customization)
2. **Expertise Modeling & Progressive Disclosure** (novice scaffolding vs. expert efficiency)
3. **Predictability, Agency, and Perceived Control in AUIs** (mitigating disorientation from layout shifts)
4. **Usability & Workload Evaluation Instruments in HCI** (SUS, NASA-TLX, behavioral telemetry)

## Literature Comparison Matrix

| Study (Author, Year, Venue) | Theme | Method / System | Participants | Key Findings | Gap Addressed by Our Work |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Findlater & McGrenere (2004), *ACM CHI* | Adaptive vs. Adaptable Menus | Controlled experiment comparing static, adaptable, and adaptive split menus | Verify exact $N$ from full PDF | Static & adaptable menus often outperformed purely adaptive menus in predictability and user preference; adaptive changes can disrupt spatial memory. | We freeze expertise classification after calibration (avoiding mid-task layout shifts) and test novice vs. expert interaction directly. |
| Gajos, Czerwinski, Tan & Weld (2006), *ACM CHI* | Adaptive Graphical UIs | Controlled evaluation of adaptive layout techniques (split, moving, visual pop-out) | Verify exact $N$ from full PDF | Adaptation accuracy and predictability strongly govern whether adaptation helps or hurts user performance and satisfaction. | We use a transparent, rule-based expertise model and log every adaptation decision for reproducibility. |
| Brooke (1996), *Usability Evaluation in Industry* | Usability Measurement | Development of the 10-item System Usability Scale (SUS) | Foundational instrument | Provides a reliable, technology-agnostic 0–100 usability score (average benchmark ~68). | Used as our standardized post-condition usability measure. |
| Hart & Staveland (1988), *Advances in Psychology* | Cognitive Workload | Development of NASA Task Load Index (NASA-TLX) | Foundational instrument | Six-dimensional workload assessment (Mental, Physical, Temporal, Performance, Effort, Frustration). | Used to measure cognitive load differences between Static and Adaptive UIs. |
| *[Add 20–25 recent papers from 2020–2026 via ACM DL / IEEE Xplore / Scopus / Springer]* | *Adaptive UIs, Perceived Control, Expertise Scaling, Extra-UIs* | *[Summarize method from verified PDF]* | *[N & group]* | *[Summarize findings from verified PDF]* | *[Connect directly to TaskFlow Idea 6]* |

## Recommended Search Queries for Your Literature Review
- `"adaptive user interface" AND ("user expertise" OR "novice" OR "expert") site:dl.acm.org`
- `"adaptive user interface" AND "perceived control" AND ("SUS" OR "NASA-TLX")`
- `"progressive disclosure" OR "complexity scaling" AND "adaptive interface" 2020..2026`
