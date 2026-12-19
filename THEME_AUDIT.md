# ClientDesk CRM — Internal Theme & UX Audit (`PHASE 1`)

**Scope:** Internal authenticated workspace (`frontend/**` excluding `LandingView.jsx` / `frontend/components/landing/**`).  
**Baseline screenshots captured:** `Dashboard`, `Pipeline`, `Leads`, `Tasks`, `Settings` at `1440×900` and `390×844` (0 console errors, 0 page errors, `scrollWidth === innerWidth` across all 5 views).

## Findings Table

| ID | Area | Evidence | Why it hurts | Severity | Fix |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **T-01** | Color token bypass | Raw hex in `frontend/components/**` & `App.jsx`: `#5B6472` (486×), `#E3E6EA` (442×), `#1D4E63` (411×), `#12161C` (380×), `#F6F7F8` (223×) | Impossible to refine or swap palette from `index.css`; components diverge from theme | **P0** | Codemod all raw hex in internal components to CSS variables (`var(--ink-muted)`, `var(--border)`, `var(--primary)`, `var(--ink)`, `var(--canvas)`) + enforce via Vitest check |
| **T-02** | Chrome & surface flatness | `Sidebar.jsx` & `Header.jsx` share `#FFFFFF`/`#F6F7F8` surface with cards; `shadow-2xs` (117×) | Navigation chrome has no visual separation from workspace cards | **P1** | Introduce Deep Teal Ledger chrome (`#0E2732`, `#E6EEF2`, `#8FB0BF`) on Sidebar/Header with translucent white hover/active overlays |
| **T-03** | Radius & elevation uniformity | `rounded-xl` (257×), `rounded-2xl` (119×), `rounded-full` (124×) | Every control, card, and modal has identical weight and silhouette | **P1** | Standardize radius scale: controls `8px`, cards `12px`, overlays `16px`, pills only for badges/avatars |
| **T-04** | Numerals & alignment | Only 11× `tabular-nums` across all internal views | KPI counters, currency (`₹`), and table counts jitter during updates | **P1** | Apply `tabular-nums` consistently to KPI figures, stage counts, and numeric cells |
| **T-05** | Motion & layout thrashing | `transition-all` (45×), `animate-pulse` (15×), 0 route/drawer transitions | `transition-all` animates layout properties; `animate-pulse` is decorative; view swaps snap abruptly | **P1** | Replace `transition-all` with `transform`/`opacity` tokens (`120ms`/`180ms`/`280ms`), add View Transitions API + FLIP/stagger/reduces-motion |
| **T-06** | Header `<details>` blocking | `QA_SECURITY_REPORT.md §3.1`: `Header.jsx` `<details>` dropdowns stay open across routes | Blocks top-right primary actions (`Add New Lead`, etc.) after navigation | **P0** | Close `<details>` on route change, `Escape`, and outside click; animate 120ms |
| **T-07** | Duplicate `Add Deal` buttons | `QA_SECURITY_REPORT.md §3.2`: `PipelineView.jsx` repeats `Add Deal` on all columns | Clutters `Closed Won`/`Closed Lost` and contradicts `dealService` initial-stage rule | **P1** | Render `Add Deal` only on the initial stage column (`New Lead`) / board header |
| **T-08** | Modal close `aria-label` | `QA_SECURITY_REPORT.md §3.5`: close `X` buttons lack `aria-label` | Screen readers announce an unlabelled button | **P1** | Add `aria-label="Close modal"` to modal close buttons |
| **T-09** | Dead `Dismiss task` icon | `QA_SECURITY_REPORT.md §3.4`: `TasksView.jsx` renders `Dismiss task` on Approval tasks | Clicking triggers `409 Conflict` from `taskService` | **P1** | Hide `Dismiss task` on `Approval` type tasks |
| **T-10** | Lead Journey wrong stage | `QA_SECURITY_REPORT.md §2.5`: `LeadJourneyView.jsx` defaults to `New Lead` instead of current stage | Opens historical review on wrong stage for active leads | **P1** | Default `selectedStageId` to the lead/deal's current active stage (`currentActualStage.id`) |
| **T-11** | Empty / loading states | Generic grey pulsing blocks (`animate-pulse`) and plain text empty states | Feels templated; no continuity with LandingView Proof Field | **P2** | Add seeded deterministic SVG generative marks (empty state, rebuy ring, signature loading bar) |
