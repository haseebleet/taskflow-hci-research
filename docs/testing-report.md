# Testing & Quality Assurance Report

## 1. Automated Verification Summary

All core backend services, database operations, research telemetry endpoints, questionnaire scoring functions, and the frontend production build were executed and verified.

| Test Area | Method | Result |
| :--- | :--- | :--- |
| PostgreSQL Schema & Seed (`schema.sql`, `seed.js`) | Executed `npm run seed` against embedded PostgreSQL (PGlite) | **PASS** — All 11 tables, constraints, indexes, default rules, and seeded accounts initialized cleanly. |
| Authentication & Role Guards | `server/tests/api.smoke.test.js` (Researcher & Student login, JWT verification) | **PASS** |
| Task CRUD, Search, Filter, Sort & Bulk Ops | `server/tests/api.smoke.test.js` (`POST`, `GET`, `PATCH`, `POST /bulk`, `DELETE`) | **PASS** |
| Expertise Classification Engine | `POST /api/expertise/simulate` (Novice score `9.02` -> `novice`; Expert score `100` -> `expert`) | **PASS** |
| Experimental Flow & Telemetry | Consent -> Calibration -> Task Run -> Error Logging -> Recovery -> Counterbalanced Sessions | **PASS** |
| Questionnaire Scoring (SUS, NASA-TLX, Perceived Control) | Verified exact scores (`SUS=100`, `NASA-TLX=15`, `Perceived Control=100`) | **PASS** |
| Researcher Analytics, Override, CSV Export & Withdrawal | Verified analytics payload, justified override logging, CSV headers, and withdrawal exclusion | **PASS** |
| Frontend Production Build (`vite build`) | Compiled all React components, Tailwind styles, and Recharts bundle | **PASS** (0 errors) |

## 2. Manual Pilot Checklist (Before Real Study Sessions)

- [ ] Run a 2–3 person **pilot test** (as required by the HCI Research Guide) to verify task instruction clarity, timing bounds (`fast_task_ms` / `slow_task_ms`), and calibration cutoffs (`novice_max` / `expert_min`).
- [ ] Verify keyboard-only navigation (`Tab`, `Enter`, `Esc`, and Expert shortcuts `N`, `/`, `?`) across Chrome/Edge/Firefox.
- [ ] Confirm departmental ethics approval is documented before enrolling real participants.
- [ ] Clear any synthetic demo data (`Clear Demo` button) before starting real data collection.
