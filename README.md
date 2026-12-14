# TaskFlow — Expertise-Based Adaptive Task Management System

**HCI Research Project (Idea 6):** *Adaptive UIs That Adjust Layout Based on User Expertise*  
**Proposed Paper Title:** *An Empirical Evaluation of Expertise-Based Adaptive User Interfaces: Comparing Adaptive and Static Interfaces for Novice and Expert Users*

TaskFlow is a full-stack web application and controlled HCI experimentation platform built to empirically compare a **Static Interface (Control Condition)** against an **Expertise-Based Adaptive Interface (Experimental Condition)** across **Novice**, **Intermediate**, and **Expert** users.

---

## Key Features

- **Core Task Management:** Registration/Login (JWT), Task CRUD, priorities (`low`, `medium`, `high`, `urgent`), categories (`work`, `study`, `research`, `personal`, `other`), statuses (`todo`, `in_progress`, `completed`), search, filtering, sorting, task details, activity history, and user profile preferences.
- **Two Experimentally Distinguishable Interfaces:**
  - **Static UI (Control):** Fixed, clean 2-column baseline layout with consistent toolbar and modal task creation for all users.
  - **Adaptive UI (Experimental):** Automatically adjusts presentation, layout density, guidance, toolbar controls, keyboard shortcuts, and bulk actions based on the user's calibrated expertise tier (**Novice**, **Intermediate**, or **Expert**).
- **Explainable Rule-Based Expertise Model:** Combines **usage frequency**, **task completion speed**, and **error rate** from a neutral Baseline Calibration Phase with configurable weights/thresholds, full decision logging, and researcher override support.
- **Controlled Experiment Mode:** Informed consent & withdrawal, anonymized participant IDs (`P-001`), automatic AB/BA counterbalancing, isomorphic Task Sets A & B (8 tasks each), automated task verification, millisecond timing, error & recovery telemetry, and blind condition labels.
- **Built-in Evaluation Instruments:** Standard **SUS** (10-item, 0–100), **NASA-TLX** (6-dimension 0–100 Raw/Weighted), and a clearly documented custom **Perceived Control** scale.
- **Researcher Dashboard:** Real-time analytics, 2×2 Expertise × Condition comparison matrix, Recharts visualizations, rule configuration, participant overrides, isolated synthetic demo toggle, and CSV exports (`task_runs`, `questionnaires`, `participants`).

---

## Technology Stack

- **Frontend:** React.js (Vite), JavaScript, Tailwind CSS, React Router, Recharts, Lucide Icons
- **Backend:** Node.js, Express.js, JWT, bcryptjs
- **Database:** PostgreSQL (`pg` driver + automatic embedded PostgreSQL `PGlite` dev fallback when `DATABASE_URL` is not set)

---

## Quick Start (Installation & Execution)

### Prerequisites
- Node.js 18+ and npm
- PostgreSQL 14+ (optional for quick local testing — if `DATABASE_URL` is omitted, TaskFlow automatically uses embedded PostgreSQL via PGlite and persists data in `server/.pglite-data`)

### 1. Start the Backend Server
```powershell
cd server
copy .env.example .env
# Optional: edit .env and set DATABASE_URL=postgresql://user:pass@localhost:5432/taskflow
npm install
npm run seed
npm run dev
```
The API runs on `http://localhost:5000`.

### 2. Start the Frontend Client
In a second terminal:
```powershell
cd client
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

### 3. Seeded Local Accounts
- **Researcher Dashboard:** `researcher@taskflow.edu` / `Researcher123!`
- **Student Workspace:** `student@taskflow.edu` / `Student123!`
- **Anonymous Experiment Mode:** Click **Experiment Mode** in the top bar (no login required).

### 4. Run Automated Smoke Tests
With the server running on port 5000:
```powershell
cd server
npm run test:api
```

---

## Project Documentation & Research Materials

- **Technical Docs (`docs/`):**
  - [Architecture](docs/architecture.md)
  - [Database Schema & Data Dictionary](docs/database-schema.md)
  - [REST API Reference](docs/api-reference.md)
  - [Expertise Classification Model](docs/expertise-model.md)
  - [Adaptation Rules & Static vs. Adaptive Comparison](docs/adaptation-rules.md)
  - [Testing & QA Report](docs/testing-report.md)
- **HCI Research & Paper Support (`research/`):**
  - [Informed Consent Form Draft](research/consent-form-draft.md) *(Requires Supervisor & Ethics Approval)*
  - [Experimental Protocol](research/experimental-protocol.md) *(Requires Supervisor Approval)*
  - [Participant Task Scripts](research/participant-task-scripts.md)
  - [Questionnaires Draft](research/questionnaires-draft.md)
  - [Paper Drafts (`research/paper-drafts/`)](research/paper-drafts/01-abstract-and-intro.md)

> **Research Integrity Notice:** Do not collect real participant data until university/departmental ethics approval is granted. All synthetic demo data generated inside the Researcher Dashboard is flagged (`is_synthetic_demo = TRUE`) and must never be reported as real empirical findings.
