---
title: Role-Based Dashboard My Desk and Team Pulse - Plan
type: feat
date: 2026-12-03
topic: dashboard-my-desk-team-pulse
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-brainstorm
execution: code
---

# Role-Based Dashboard My Desk and Team Pulse - Plan

## Goal Capsule

- **Objective:** Sales Reps see their daily follow-up actions, silent-deal health, and monthly revenue pace in one focused desk view, while Managers and Admins spot pipeline drop-offs, rep pacing, approvals, and escalated alerts across the team.
- **Means:** Extend ClientDesk's existing summary query, notification rules, user model, and dashboard styles with role-adaptive views rather than building separate pages or a parallel snapshot table (per KTD1, KTD3, KTD4).
- **Authority:** `## Product Contract` owns requirements, actors, and scope; `## Planning Contract` owns technical decisions and schema/API shape.
- **Execution profile:** Single pull request / branch delivery under `ponytail` discipline (minimal diff, reuse existing primitives).
- **Stop conditions:** Stop and surface blockers if Prisma database migration fails against the active schema, or if `detect.mjs` / unit tests / build fail after edits.

---

## Product Contract

### Summary

ClientDesk's dashboard adapts by role: Sales Reps land on **My Desk** (monthly won revenue vs target inside the KPI card, unified follow-up queue, and open deals health), while Managers and Admins share **Team Pulse** (Inbound/Outbound source filter, approvals and escalations with manager notifications, stage pipeline distribution plus win rate, and a sales rep pacing table) with an Admin-only quick shortcut bar to Settings, Team, and Archived records.

### Problem Frame

Previously, ClientDesk rendered an identical generic layout for every role, splitting urgent actions across separate Work Queue, Your Follow-ups, and Today's Outreach panels while hiding deal idle time and rep quota progress. Reps had no signal showing silent deals or missing next steps before they stalled, and Managers lacked source-filtered conversion context, rep accountability, and notifications for overdue or no-movement follow-ups.

### Key Decisions

- **Per-rep monthly revenue target:** Store an optional monthly target per team member in Team Management rather than a single company-wide target or omitting targets altogether, hiding quota bars when a rep's target is unset `(session-settled: user-directed — chosen over shared company target and skipping targets: supports individual accountability without forcing quotas on non-selling roles)`. Governs R3, R4.
- **Shared Team Pulse with Manager alerts and Admin strip:** Share Team Pulse between Admin and Manager while expanding overdue and no-movement notifications to Managers and adding a compact Admin-only shortcut strip instead of building two separate dashboards `(session-settled: user-directed — chosen over identical Admin/Manager views and fully separate Admin ops dashboard: matches a lean B2B team without duplicating UI)`. Governs R5, R7, R8, R9.
- **Current-month won pace and current active funnel:** Measure Won Revenue against the current calendar month while keeping Stage Funnel grounded in current active pipeline distribution plus overall win rate `(session-settled: user-directed — chosen over all-time-only metrics and historical stage-entry event logs: fits existing schema without migration-heavy event snapshots)`. Governs R2, R3, R6.
- **ClientDesk-native visual polish:** Refine spacing, typography, flat `--border-subtle` dividers, `36px–40px` touch targets, and badge restraint inside ClientDesk's existing design system rather than building a 12-column bento overhaul or nested card-in-card borders. Governs R10, R11.

### Requirements

**My Desk (Sales Rep)**

- R1. A user with role `Sales Rep` sees only **My Desk** (personal pipeline, follow-ups, and deals) and has no control to view team-wide metrics.
- R2. **My Desk** presents four summary KPIs: Pipeline Value (active deals), Revenue Won (current calendar month), Due Within 2 Days, and Overdue Follow-ups.
- R3. When the logged-in rep has a configured `monthlyTarget` greater than zero, the Revenue Won (Month) KPI card embeds a compact progress bar showing closed won amount, target amount, and attainment percentage; when unset or zero, no quota bar appears.
- R4. **My Desk** pairs a single **My Follow-up Queue** (Overdue + Due within 2 days + Rebuy Due items with inline Done / Snooze / Update Cycle actions) alongside an **Open Deals Health** panel showing each active deal's stage, days since last activity, next follow-up status (`No Next Step` flagged in amber, overdue flagged in red), and quick inspect action.

**Team Pulse (Manager & Admin)**

- R5. Users with role `Manager` or `Admin` land on **Team Pulse**, with a source filter (`All Sources`, `Inbound`, `Outbound`) at the top that filters summary KPIs, Stage Funnel counts, and rep won/pipeline metrics based on linked lead `isOutbound` (direct deals with no lead count under `All Sources` and `Inbound`).
- R6. **Team Pulse** presents four summary KPIs: Team Pipeline Value, Won Revenue (Month) with overall win rate, Pending Approvals, and Overdue & No-Movement count, alongside a **Stage Conversion Funnel** bar list showing current stage distribution and win rate, and an **Approvals & Escalations** panel with inline Approve / Reject actions plus overdue/no-movement inspection.
- R7. **Team Pulse** includes a **Sales Rep Pacing & Rebuys** table displaying active `Sales Rep` members with Assigned Leads, Open Deals & Value, Won (Month) vs Target (progress badge when target is set), Overdue Follow-ups, and Rebuys Due.
- R8. Active users with role `Manager` receive the same overdue follow-up, stage verification, and no-movement notifications previously sent only to `Admin`.
- R9. Users with role `Admin` see a compact top shortcut bar inside **Team Pulse** linking directly to Team & Targets, Settings, and Archived Leads; `Manager` does not see Admin-only Settings links.

**UI Craft & Responsiveness**

- R10. Both views follow ClientDesk's `impeccable` layout rhythm (`32px` desktop / `16px` mobile padding, `24px` section gaps, `20px` panel padding, flat `--border-subtle` row dividers instead of bordered nested sub-cards, `JetBrains Mono` `tabular-nums` alignment, and `36px–40px` minimum interactive touch targets).
- R11. Tables wrap in horizontal scroll containers on narrow viewports, panels display explicit empty states when counts are zero, and rows cap status badges cleanly so urgent items retain visual priority.

### Actors

- A1. **Sales Rep:** Works assigned leads, deals, follow-up tasks, and recurring rebuy cycles on **My Desk**.
- A2. **Manager:** Reviews team conversion, approves/rejects stage gate requests, monitors rep pacing, and responds to overdue/no-movement alerts on **Team Pulse**.
- A3. **Admin:** Shares **Team Pulse** visibility, sets per-rep monthly revenue targets, and uses the Admin shortcut bar for system settings and archived leads.

### Acceptance Examples

- AE1. **Rep with unset monthly target**
  - **Covers R3.**
  - **Given:** Sales Rep `Elena` logs in and `monthlyTarget` is `null`.
  - **When:** `My Desk` renders.
  - **Then:** The `Revenue Won (Month)` card displays current month revenue and deal count without rendering an empty or `0%` target bar.

- AE2. **Source filter with direct deal**
  - **Covers R5.**
  - **Given:** A deal was created directly in the pipeline with `leadId: null` alongside an outbound lead-converted deal (`isOutbound: true`).
  - **When:** Manager toggles `Outbound` on `Team Pulse`.
  - **Then:** Only outbound lead-linked metrics appear; toggling `All Sources` or `Inbound` includes the direct deal.

- AE3. **No-movement update alerts Manager and Admin**
  - **Covers R8.**
  - **Given:** Active Admin and active Manager users exist.
  - **When:** A rep submits a lead follow-up with `contactDone: false`.
  - **Then:** `UserNotification` records for `lead_no_activity_movement` are created for both the Admin and the Manager.

- AE4. **Admin shortcut strip isolation**
  - **Covers R9.**
  - **Given:** Users with roles `Admin` and `Manager` open `Team Pulse`.
  - **When:** Each views the dashboard header area.
  - **Then:** Only `Admin` sees Settings, Team & Targets, and Archived shortcut controls; `Manager` sees the Team Pulse controls without Settings links.

### Scope Boundaries

**Deferred for later**

- Historical stage-entry event snapshots (true step-to-step funnel transition percentages over arbitrary date ranges).
- Weekly Pipeline Delta snapshots (`+$X added`, `-$Y lost` over trailing 7 days).
- Stakeholder multi-threading badges (Economic Buyer / Champion contact tagging) and Mutual Action Plan checklists.
- Updating `mockups/dashboard-redesign.html` after live implementation ships (user explicitly requested implementing on the live dashboard).

**Non-goals considered and not built**

- Dual in-app `My Desk` / `Team Pulse` preview toggle for Sales Reps (excluded by R1 role isolation).
- Separate Admin-only dashboard page with dedicated backend telemetry endpoints (rejected in favor of R9 compact shortcut strip).

---

## Planning Contract

### Key Technical Decisions

- KTD1. **Extend `User` with nullable `monthlyTarget`:** Add optional `monthlyTarget Float?` directly to `User` in `prisma/schema.prisma`, surface it in `PUBLIC_USER_SELECT`, validate non-negative finite values in `userService.js` and `validation.js`, and expose it in `EmployeesView.jsx` rather than creating a separate quota table. (Covers R3, R7)
- KTD2. **Compute dashboard metrics and rep pacing in `getWorkspaceSummary`:** Extend `backend/services/dashboardService.js` to accept a validated `source` query param (`all` | `inbound` | `outbound`), compute `monthlyWonRevenue` / `monthlyWonCount` using the local calendar month prefix (`YYYY-MM`) on `COALESCE(NULLIF("actualCloseDate", ''), NULLIF("updatedAt", ''), "createdAt")`, add `dueSoonCount` and `noMovementCount`, and return per-rep pacing metrics inside `ownerStats` when `canManageTeam(actor)` is true. (Covers R2, R5, R6, R7)
- KTD3. **Broaden `leadFollowUpService` notifications to Management:** Update `notifyAdmins` -> `notifyManagement` in `backend/services/leadFollowUpService.js` to select `active: true, role: { in: ['Admin', 'Manager'] }` instead of `'Admin'` only. (Covers R8)
- KTD4. **Single role-branched `DashboardView` reusing existing primitives and modals:** Branch `frontend/components/DashboardView.jsx` on `canManageTeam(currentUser)` into `My Desk` and `Team Pulse`, reusing `MetricCard`, `DashboardPanel`, `StatusBadge`, `Avatar`, `RecordPagination`, and existing `App.jsx` task/approval/drawer callbacks (plus wiring `onRejectStageGateCheck` from `App.jsx`). (Covers R1, R4, R6, R9)
- KTD5. **CSS system tokens and flat divider rhythm:** Add clean layout classes in `frontend/dashboard.css` using `--canvas`, `--surface`, `--border`, `--border-subtle`, `--primary`, `--danger`, `--warning`, `--success`, `tabular-nums`, and minimum `36px–40px` touch targets; keep existing `Space Grotesk` display font for cross-app consistency while acknowledging `detect.mjs` warning. (Covers R10, R11)

### High-Level Technical Design

```mermaid
flowchart TB
  App["App.jsx (currentUser, reloadState, source state)"] -->|GET /workspace-summary?source=...| DashSvc["dashboardService.getWorkspaceSummary"]
  DashSvc -->|Sales Rep| RepView["My Desk (DashboardView.jsx)"]
  DashSvc -->|Manager / Admin| TeamView["Team Pulse (DashboardView.jsx)"]
  TeamView -->|role === Admin| AdminStrip["Admin Shortcut Strip (Team, Settings, Archived)"]
  FollowUpSvc["leadFollowUpService"] -->|role IN Admin, Manager| Notif["UserNotification"]
```

### System-Wide Impact

- `PUBLIC_USER_SELECT` includes `monthlyTarget`, so existing `/api/users`, `/api/auth/me`, and `/api/state` payloads automatically include a rep's configured target with no extra endpoint.
- `App.jsx` `fetchWorkspaceSummary` accepts an optional `source` filter so Team Pulse re-queries server-truth aggregates cleanly when toggling `All Sources` / `Inbound` / `Outbound`.
- Expanding `leadFollowUpService` notifications to `Manager` touches `tests/leadFollowUpFlow.test.js` scope; all existing assertions must continue passing.

---

## Implementation Units

### U1. User Monthly Target Schema, Validation & Team UI

- **Goal:** Persist and manage optional monthly revenue targets on `User` records.
- **Requirements:** R3, R7, KTD1.
- **Dependencies:** None.
- **Files:**
  - `prisma/schema.prisma`
  - `prisma/migrations/202612030001_user_monthly_target/migration.sql`
  - `backend/auth/identity.js`
  - `backend/middleware/validation.js`
  - `backend/services/userService.js`
  - `frontend/components/EmployeesView.jsx`
  - `tests/validation.test.js`
- **Approach:**
  1. Add `monthlyTarget Float?` to `User` in `prisma/schema.prisma` and create idempotent SQL migration `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "monthlyTarget" DOUBLE PRECISION;`.
  2. Add `monthlyTarget: true` to `PUBLIC_USER_SELECT` in `backend/auth/identity.js`.
  3. Validate `monthlyTarget: z.number().finite().nonnegative().nullable().optional()` in `validation.js` and `userService.js`.
  4. Add an optional `Monthly Target` numeric input to the Add/Edit member modal in `EmployeesView.jsx` and display set targets on rep cards.
- **Test scenarios:**
  - Accepts positive numeric `monthlyTarget` and `null` on user create/update.
  - Rejects negative `monthlyTarget` (`400` validation error).
- **Verification:** Prisma generate passes, migration applies cleanly if DB available, and validation tests pass.

### U2. Manager Escalation Alerts & Dashboard Summary Metrics

- **Goal:** Deliver accurate monthly revenue, due-soon counts, source filtering, rep pacing aggregates, and manager notifications from the backend.
- **Requirements:** R2, R5, R6, R7, R8, AE2, AE3, KTD2, KTD3.
- **Dependencies:** U1 (`User.monthlyTarget`).
- **Files:**
  - `backend/services/leadFollowUpService.js`
  - `backend/services/dashboardService.js`
  - `frontend/api/crmClient.js`
  - `frontend/App.jsx`
  - `tests/leadFollowUpFlow.test.js`
  - `tests/dashboardSummary.test.js`
- **Approach:**
  1. Update `leadFollowUpService.js` notification lookup to include `role: { in: ['Admin', 'Manager'] }`.
  2. Update `getWorkspaceSummary` in `backend/services/dashboardService.js` to validate `source` (`all`, `inbound`, `outbound`), apply lead `isOutbound` filtering to deal/lead metrics and `stageTotals`, compute `monthlyWonRevenue` / `monthlyWonCount` for current `YYYY-MM`, `dueSoonCount` (today..+2d for actor), `noMovementCount` (unread or pending no-movement escalations / stale), and extend `ownerStats` with `monthlyTarget`, `monthlyWonRevenue`, `monthlyWonCount`, `overdueCount`, and `rebuysDueCount`.
  3. Pass optional `source` in `fetchWorkspaceSummary` (`crmClient.js`) and wire `DashboardView` source changes and `handleRejectStageGateCheck` in `App.jsx`.
- **Test scenarios:**
  - Covers AE2: `source=outbound` includes only outbound lead-linked deals, while `source=inbound` and `source=all` include unlinked direct deals.
  - Covers AE3: `submitLeadFollowUpUpdate` with `contactDone: false` notifies both active Admin and active Manager users.
  - Monthly won revenue excludes deals closed in prior months.
  - Rep pacing `ownerStats` returns accurate overdue and rebuy counts per rep.
- **Verification:** `tests/leadFollowUpFlow.test.js` and `tests/dashboardSummary.test.js` pass.

### U3. Role-Adaptive Dashboard UI (`My Desk` & `Team Pulse`) with Impeccable Spacing

- **Goal:** Replace the generic layout in `DashboardView.jsx` with polished `My Desk` (Sales Rep) and `Team Pulse` (Manager / Admin) views following `impeccable` layout principles.
- **Requirements:** R1, R2, R3, R4, R5, R6, R7, R9, R10, R11, AE1, AE4, KTD4, KTD5.
- **Dependencies:** U1, U2.
- **Files:**
  - `frontend/components/DashboardPrimitives.jsx`
  - `frontend/components/DashboardView.jsx`
  - `frontend/dashboard.css`
- **Approach:**
  1. Extend `MetricCard` in `DashboardPrimitives.jsx` with an optional compact `progress` bar (`percent`, `label`) for Rep Target Pace and optional `badge` slot.
  2. Refactor `DashboardView.jsx` into clean role branches (`My Desk` when `currentUser.role === 'Sales Rep'`, `Team Pulse` when `canManageTeam(currentUser)`):
     - **My Desk:** Header + Add Lead CTA; 4 KPIs (Pipeline Value, Revenue Won (Month) with conditional target progress, Due Within 2 Days, Overdue Follow-ups); 2-column grid with **My Follow-up Queue** (filter tabs All / Overdue / Due in 2d / Rebuys + flat divider rows + Done / Snooze / Update Cycle) and **Open Deals Health** (active deals sorted by staleness / missing next step, displaying Stage, Days Idle, Next Follow-up status, Inspect action).
     - **Team Pulse:** Header + Inbound/Outbound segmented filter + Renewal Cycle + Add Lead CTA + conditional Admin-only shortcut strip (Team & Targets, Settings, Archived); 4 KPIs (Team Pipeline Value, Won Revenue (Month) + Win Rate, Pending Approvals, Overdue & No-Movement); 2-column grid with **Approvals & Escalations** (inline Approve + Reject + Overdue/Stale Inspect) and **Stage Pipeline Funnel** (active stage distribution + win rate badge); full-width **Sales Rep Pacing & Rebuys** responsive table.
  3. Update `frontend/dashboard.css` with consistent spacing rhythm (`32px` desktop padding, `24px` gaps, `20px` panel padding, `--border-subtle` dividers, `tabular-nums`, `36px–40px` touch targets, responsive table scroll, and mobile stack).
- **Test scenarios:**
  - Covers AE1: Rep with null/0 `monthlyTarget` renders no progress bar; rep with positive target renders attainment percent.
  - Covers AE4: Admin sees Admin shortcut links; Manager does not; Sales Rep sees only My Desk.
- **Verification:** `npm run lint`, `npm run build`, and `node .agents/skills/impeccable/scripts/detect.mjs --json frontend/components/DashboardView.jsx frontend/components/DashboardPrimitives.jsx frontend/dashboard.css` report zero errors and clean layout compliance.

---

## Verification Contract

| Check | Scope | Expected Outcome |
| :--- | :--- | :--- |
| `npx prisma generate` | Prisma schema (`User.monthlyTarget`) | Client regenerates cleanly |
| `npx vitest run tests/validation.test.js tests/leadFollowUpFlow.test.js tests/dashboardSummary.test.js` | Validation, Manager notifications, summary source/monthly/pacing logic | All test suites pass |
| `npm run lint` | Frontend & backend code style | 0 errors, 0 warnings |
| `npm run build` | Vite frontend bundle + esbuild backend bundle | Build succeeds cleanly |
| `node .agents/skills/impeccable/scripts/detect.mjs --json frontend/components/DashboardView.jsx frontend/components/DashboardPrimitives.jsx frontend/dashboard.css` | UI anti-patterns and layout scan | No new defects introduced |

---

## Definition of Done

- All Implementation Units `U1–U3` completed cleanly under `ponytail` discipline with no dead code or unused helpers.
- Sales Reps see **My Desk** only; Managers and Admins share **Team Pulse** with Manager notifications enabled and Admin-only shortcut strip isolated.
- `User.monthlyTarget` persists through schema, API validation, and Team UI, hiding quota bars when unset.
- All checks in Verification Contract pass after final edit.
