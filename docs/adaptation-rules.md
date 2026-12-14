# Adaptation Rules & Static vs. Adaptive Comparison

This document provides the complete, reproducible mapping of UI adaptations implemented in `server/src/services/expertiseService.js` (`ADAPTATION_PROFILES`) and rendered in `client/src/components/tasks/TaskWorkspaceView.jsx`.

## 1. Design Fairness Principle

Both the **Static UI (Control)** and **Adaptive UI (Experimental)** are designed to be clean, modern, responsive, and WCAG 2.2 AA accessible. Neither condition is intentionally degraded; both expose 100% of the same underlying task-management functionality.

## 2. Complete Adaptation Rules Table

| Adaptation Dimension | Static UI (Control) | Adaptive: Novice | Adaptive: Intermediate | Adaptive: Expert |
| :--- | :--- | :--- | :--- | :--- |
| **`layoutDensity`** | `standard` | `spacious` | `balanced` | `compact` |
| **Task Container** | 2-column card grid | 1-column spacious cards | 2-column card grid | High-density compact data table |
| **KPI Summary Area** | 4 standard cards | 3 simplified cards (Total, Active, Completed) | 4 standard cards | Single compact inline KPI bar |
| **`taskCreationMode`** | Standard modal (`modal`) | Guided step-by-step modal (`guided`) with examples & large inputs | Standard modal (`modal`) | Inline quick-create bar (`quick_inline`) + modal option |
| **`toolbarStyle`** | Fixed standard toolbar | Large labeled buttons (`labeled_large`); Priority/Status tucked under "More Filters" | Standard toolbar + quick filter chips | Compact toolbar (`compact_advanced`) + quick filter chips |
| **`showTooltips`** | `false` | `true` (contextual help tooltips on Search, Category, Sort) | `true` | `false` |
| **`showGuidanceBanners`** | `false` | `true` (top quick-guide orientation banner) | `false` | `false` |
| **`showBulkOperations`** | `false` | `false` (hidden to reduce clutter) | `true` (checkboxes + bulk bar) | `true` (always-visible checkboxes + bulk bar) |
| **`showQuickFilterChips`** | `false` | `false` | `true` | `true` |
| **`enableKeyboardShortcuts`** | `false` | `false` | `true` (`/` search, `Esc` clear) | `true` (`N` quick-create, `/` search, `Esc` clear, `?` cheat-sheet) |
| **`largeButtons`** | `false` | `true` (larger click targets & explicit text labels) | `false` | `false` |

## 3. Experimental Equivalence Check

All 8 standardized experimental tasks (Create, Assign Priority, Search & Open Details, Update Status, Filter by Category, Sort by Priority, Edit Description, Delete Completed Task) are directly achievable in every profile without missing features.
