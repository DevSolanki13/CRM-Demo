# ClientDesk CRM — Brutal End-to-End QA, Security & 500-User Load Report

**Tested on:** `http://localhost:3000` (Express + Vite + Prisma + Supabase PostgreSQL)  
**Testing Method:** Interactive A-to-Z real-browser user testing via Playwright (Chrome DevTools / MCP), live browser `fetch()` security probing across `Admin` and `Sales Rep` roles, 500-concurrent-user HTTP burst + 20-context real Chromium concurrency simulation, and targeted source-code inspection.  
**Test Data Cleanup:** All `[QA-TEST]` browser test records created during testing were cleaned up afterward.

---

## Executive Summary

| Area | Status | Key Takeaway |
| :--- | :--- | :--- |
| **Authentication & Access Control** | **Critical Risk** | Workspace runs in **unauthenticated shared mode** (`authMode: "shared"`): anyone opening the URL is auto-logged in as **Admin**, and `X-CRM-Workspace-User` lets any caller impersonate any user. |
| **Core CRM Workflows (UI)** | **Needs Fixes** | Lead creation, +2d follow-up assignment, Update Task, Stage Verification, Admin Approval, and Mobile layout (`375px`) work, **but** converted/followed-up leads hit a **permanent `409` delete deadlock**, and Approval cards hide the rep's `repObservations` note. |
| **Frontend Performance** | **High Risk** | A single cold Dashboard load fires **~23 API requests** (and **15–16 requests** after creating/approving one item) due to `warmDefaultPages` + `<StrictMode>`. |
| **500-Concurrent-User Scale** | **Failed under DB load** | Pure Express (`GET /api/health`) handled **500/500 (0% error, 615 req/s)**, but DB-backed endpoints suffered **16.4% to 58.4% HTTP `500` failures** (`PG_POOL_MAX=5`, `5000ms` pool timeout). |

---

## 1. Security Vulnerabilities & Breaches

### [CRITICAL] 1.1 Unauthenticated Admin Access & Arbitrary Header Impersonation
- **Observed Live:** Navigating to `http://localhost:3000` with zero credentials returned `200 OK` from `/api/me` with `"authMode": "shared"` and automatically logged in as **Alex Vance (`Admin`)**. Even after switching to **Elena Rostova (`Sales Rep`)** in the UI, sending `fetch('/api/pages/leads?archived=true', { headers: { 'X-CRM-Workspace-User': 'u-1' } })` returned **`200 OK`** as Admin.
- **Root Cause:** `backend/auth/demoActor.js` (`attachWorkspaceActor` / `attachDemoActor`) defaults to shared no-login Admin mode unless a password-configured Admin exists or `REQUIRE_ADMIN_AUTH === 'true'`, and blindly trusts the `X-CRM-Workspace-User` header.
- **Fix:** Set `REQUIRE_ADMIN_AUTH=true`, run `npm run admin:create` before deploying, and disable `attachDemoActor` / `X-CRM-Workspace-User` in production builds (`NODE_ENV === 'production'`).

### [MEDIUM] 1.2 Team Directory & Email Enumeration via `GET /api/users` and `GET /api/me`
- **Observed Live:** While `GET /api/state?collections=users` as `Sales Rep` (`Elena Rostova`) properly scoped output to only Elena (`1` user), calling `GET /api/users` with `X-CRM-Workspace-User: u-4` returned **`200 OK`**, and `GET /api/me` in shared mode returns every active user's `id`, `name`, `email`, `role`, `avatarUrl`, and `timeZone`.
- **Where:** `backend/routes/crmRoutes.js` (`L134`), `backend/auth/permissions.js` (`L86–L102`), `backend/auth/demoActor.js` (`L26–L33`).
- **Fix:** Restrict `GET /api/users` (or strip `email`/`timeZone` fields for non-Manager/non-Admin roles if only needed for owner dropdowns).

### [MEDIUM] 1.3 Missing HTTP Security Headers
- **Observed Live:** Inspecting response headers on `GET /` and `GET /api/me` showed only `cache-control`, `etag`, `vary: Origin`, etc.—**missing** `Content-Security-Policy`, `X-Frame-Options` (clickjacking protection), `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Strict-Transport-Security`.
- **Where:** `backend/app.js` (`L8–L44`).
- **Fix:** Add `helmet` (or explicit security header middleware) with strict `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, and CSP.

### [MEDIUM] 1.4 CSV Formula Injection in Exports
- **Observed in Code:** `exportToCSV` (`frontend/utils/crmHelpers.js` `L83–L109`) and `csvCell` (`frontend/components/RecurringFollowUpPanels.jsx` `L17–L20`) do not neutralize values starting with `=`, `+`, `-`, `@`, `\t`, or `\r`. If a lead/contact/note starts with `=CMD(...)`, Excel/Google Sheets can execute it when opened.
- **Fix:** Prefix dangerous leading characters with a single quote (`'`) before quoting CSV cells.

### [LOW-MEDIUM] 1.5 Unvalidated URL Schemes in `avatarUrl` and `website`
- **Observed in Code:** `backend/services/userService.js` (`L12`) accepts any string up to 2048 chars for `avatarUrl`, and `companySchema` (`backend/middleware/validation.js` `L61`) accepts any string for `website` without restricting to `http:` / `https:`.
- **Fix:** Validate `http:` / `https:` URL schemes with Zod `.url()` + protocol check.

### Security Controls Verified Working Live
- **Stored XSS Escaping:** Creating and viewing `[QA-TEST] <img src=x onerror="window.__xss=1"> Thermal` across **Leads List**, **Leads Board**, **Tasks**, **Update Task modal**, **Notifications bell**, and **Lead Journey** never executed JS (`window.__xss === false`).
- **RBAC Enforcement on Endpoints (when impersonation header isn't Admin):** Testing as `Elena Rostova (Sales Rep)` returned **`403`** on `GET /api/pages/leads?archived=true`, `GET /api/settings/automation-rules`, `PUT /api/branding`, `POST /api/users`, and `POST /api/stage-gate-checks/fake/approve`; **`404`** on `GET /api/leads/<alexLeadId>/recurrence` and `GET /api/pages/nonexistent`; and **`401`** on `GET /api/internal/automation/run` without `CRON_SECRET`.
- **Client Route Guarding:** Navigating directly to `/tasks?queue=approvals` or `/settings` as `Sales Rep` hid Manager Approvals and redirected `/settings` to `/dashboard`.

---

## 2. Functional Bugs & Edge Cases

### [HIGH] 2.1 Converted / Followed-up Leads Hit Permanent Deletion Deadlock (`409 Conflict`)
- **Observed Live:** Clicking **Delete Selected (1)** on our `[QA-TEST]` lead after updating its follow-up task and approving stage movement failed with **`409 Conflict`**: `"Lead has related records or history. Reassign them before deleting it."` and threw **6 uncaught console errors** from `handleBulkDelete` (`frontend/components/LeadsView.jsx:233–241`).
- **Root Cause:** Every new regular lead now auto-creates a follow-up `Task`, and moving stages creates a `Deal` + `StageGateCheck` + `Activity`. `backend/services/deletionPolicy.js` (`L18–L37`) blocks deleting a `Lead` with `Task`/`Deal`/`Activity` rows AND blocks deleting a `Deal` with `StageGateCheck`/`Activity` rows—while `StageGateCheck` has no delete endpoint and non-recurring leads have no Archive flow. Once a lead has a follow-up or stage gate check, it **cannot be deleted from the UI at all**.
- **Fix:** Add **Archive** support for regular leads (or a transactional Admin delete/cascade for test/unwanted leads) AND wrap `handleBulkDelete` in `try/catch` to show a clear toast instead of uncaught errors.

### [HIGH] 2.2 Manager Approvals Card Hides the Rep's Submitted Activity Note
- **Observed Live:** Submitting `"Spoke with decision maker; timeline pending confirmation."` in **Update Follow-up Task** stored it on `StageGateCheck.note` and `Task.repObservations` (`backend/services/approvalExecutionService.js:183`), leaving `Task.note` null. In **Manager Approvals**, the card displayed: `"No specific observations noted by sales rep."`.
- **Root Cause:** `frontend/components/TasksView.jsx` (`L719`) renders `task.note || 'No specific observations noted by sales rep.'` instead of `task.note || task.repObservations || ...`.
- **Fix:** Update `TasksView.jsx:719` to read `task.note || task.repObservations`.

### [MEDIUM] 2.3 Naive CSV Parser Breaks Quoted Commas (`QA Corp, Inc.`)
- **Observed in Code:** `parseCSVText` (`frontend/utils/crmHelpers.js` `L111–L129`) parses rows using `lines[i].split(',')`, splitting any quoted value containing a comma (such as `"QA Corp, Inc."`) across multiple columns and corrupting subsequent fields during Contact CSV import.
- **Fix:** Replace `parseCSVText` with a proper RFC-4180 quote-aware CSV parser (or reuse `xlsx` already bundled in `package.json`).

### [MEDIUM] 2.4 Lead Conversion Does Not Create Linked `Contact` or `Company` Records
- **Observed Live:** Creating `[QA-TEST]` with `QA Contact` and `QA Corp, Inc.` and converting it to a Deal left **Contacts** (`0`) and **Companies** (`0`) completely empty, and **Reports → Customer value & repeat orders** tracked `QA Corp, Inc.` as an unlinked account (`companyId: null`).
- **Fix:** Upsert/link `Company` and `Contact` records during lead conversion when `companyName` / `contactName` are supplied.

### [MEDIUM] 2.5 Lead Journey Opens on `New Lead` Historical Review Instead of Current Stage
- **Observed Live:** Opening Lead Journey for a lead already in **`Contacted`** defaulted the selected stage to **`New Lead`** and displayed `"Historical Review (Lead is currently in Contacted)"` + `Unassigned (7)`.
- **Fix:** Default `selectedStageId` in `LeadJourneyView.jsx` to the deal/lead's current active stage (`currentActualStage.id`).

### [MEDIUM] 2.6 `Date.now()` Fallback IDs Can Collide Under Concurrency
- **Observed in Code:** `contactService.js:39` (`cnt-${Date.now()}`), `companyService.js:35` (`c-${Date.now()}`), `dealService.js:57` (`dl-${Date.now()}`), and `taskService.js:67` (`tsk-${Date.now()}`) fall back to `Date.now()`. Under concurrent writes within the same millisecond (if called internally outside `authorizeCRM`), IDs collide (`P2002`) or `taskService.js:93` (`upsert`) overwrites existing tasks.
- **Fix:** Replace all `Date.now()` ID fallbacks with `randomUUID()`.

### [LOW] 2.7 `db:blank` Fails When Executed Inside Restricted Environments Without DB Access & Leftover Test Users
- **Observed:** Earlier test runs (`recurringLeadAccountability.test.js` prior run) left `Other recurrence rep` and `Recurrence test rep` in `User` table, which now appear in all dropdowns (`Assigned Owner`, `Lead owner`, `Sales Rep`), with no UI button in **Team & workload** to delete unused users.

---

## 3. UI / UX & Accessibility Issues (Observed Live)

1. **[HIGH] Header `<details>` Dropdowns Stay Open & Block Top-Right Buttons:** Opening **Account: Alex Vance** (or **Notifications**) in `Header.jsx` and navigating to another page leaves the dropdown open, intercepting clicks on **Add New Lead** (`<p>alex.vance@salescrm.io</p> intercepts pointer events`). Fix: close `<details>` on route change, `Escape`, and outside click.
2. **[MEDIUM] Duplicate `Add Deal` Buttons on All 8 Pipeline Columns (Including `Closed Won` / `Closed Lost`):** `PipelineView.jsx` (`L567–L584`) renders **two** `Add Deal` buttons on every column (`New Lead` through `Closed Lost`), even though `dealService.js:50` forbids creating deals outside the initial stage (`New Lead`) and the modal locks the stage dropdown to `New Lead`.
3. **[LOW-MEDIUM] Lead Source Filter Mismatch:** `LeadsView.jsx` filter dropdown offers `Outbound`, `Inbound`, `Website`, `LinkedIn`, `Trade show`, omitting `Cold Outbound`, `Inbound Inquiry`, and `Referral` from the Lead form.
4. **[LOW] Non-Functional `Dismiss task` Trash Icon on Pending Approvals:** Pending approval cards in `TasksView.jsx` (`L654`) show a `Dismiss task` button even though `taskService.js:135` rejects deleting Approval tasks with `409 Conflict`.
5. **[LOW] Minor A11y & Role-UI Polish:**
   - The close (`X`) button inside the **Update Follow-up Task** modal lacks `aria-label="Close modal"`.
   - **My Tasks / Team View** toggle in `TasksView.jsx` is still rendered for `Sales Rep` users (`Elena Rostova`).
   - Mobile responsiveness (`375×812`) passed with **0 horizontal overflow** (`scrollWidth === 375`) on `/settings` and `/leads/new`.

---

## 4. Performance & 500-Concurrent-User Simulation Results

### 4.1 Frontend Request Amplification Observed in Network Tab
- **Cold Dashboard Load:** Fired **~23 API requests** (`/api/me` x2, `/api/state` x2, `/api/workspace-summary` x2, `/api/notifications` x3, plus `warmDefaultPages` preloading Leads, Recurring Leads, Deals, Contacts, Companies, Tasks, Reports, Audit, and Integrations).
- **Single Lead Creation (`POST /api/leads`):** Triggered **15 follow-up GET requests** immediately afterward.
- **Root Cause:** `frontend/main.jsx` (`<StrictMode>` in dev) + `frontend/App.jsx:324` calling `warmDefaultPages(currentUser, state)` on **every `revision` change**, firing 12 background queries even for tabs the user never opens.

### 4.2 Empirical 500-Concurrent-User Burst & 20-Browser Concurrency Benchmark
Executed against live `http://localhost:3000` (local Express + Vite dev server connected to Supabase pooler via `PG_POOL_MAX=5`, `connectionTimeoutMillis=5000`):

| Test Scenario | Concurrency | `200 OK` | `500 Error` | Failure Rate | Total Time | p50 Latency | p95 Latency | Max Latency | Throughput |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `GET /api/health` (no DB) | 500 users | 500 | 0 | **0.0%** | 813 ms | 640 ms | 656 ms | 657 ms | 615.0 req/s |
| `GET /api/me` (1 DB query) | 500 users | 418 | 82 | **16.4%** | 10,487 ms | 9,724 ms | 10,237 ms | 10,421 ms | 47.7 req/s |
| `GET /api/pages/leads` (3 parallel queries) | 500 users | 279 | 221 | **44.2%** | 11,878 ms | 9,646 ms | 11,649 ms | 11,804 ms | 42.1 req/s |
| `GET /api/workspace-summary` (7 parallel queries) | 500 users | 208 | 292 | **58.4%** | 11,791 ms | 8,043 ms | 11,453 ms | 11,778 ms | 42.4 req/s |
| **Real Chromium Load (`/leads/new`)** | 20 browsers | 20 | 0 | **0.0%** | 15,365 ms | 14,308 ms | 14,618 ms | 14,618 ms | — |

### 4.3 Why 500 Concurrent Users Failed (16%–58% HTTP 500s)
1. **Tiny Connection Pool + 5s Timeout (`backend/prisma.js:11–13`):** `PG_POOL_MAX` defaults to `5` connections with `connectionTimeoutMillis: 5000`.
2. **Multi-Query Fan-Out (`Promise.all`):** Endpoints like `/api/workspace-summary` (7 parallel queries) and `/api/pages/leads` (3 parallel queries) multiply 500 users into **1,500–3,500 simultaneous SQL queries** queuing behind 5 connections, causing connection acquisition timeouts after 5 seconds (`500 Internal server error`).
3. **Frontend Multiplier:** With `warmDefaultPages` firing ~12 requests per page load/mutation, 500 active browser users actually generate **~6,000–11,500 API requests** simultaneously.

---

## 5. Prioritized Fix Checklist

1. **P0 (Security):** Enable `REQUIRE_ADMIN_AUTH=true`, provision Admin credentials (`npm run admin:create`), and block `attachDemoActor` / `X-CRM-Workspace-User` in production.
2. **P0 (Scale):** Remove/throttle `warmDefaultPages` on `revision` changes in `App.jsx` / `viewPrefetch.js`, increase `PG_POOL_MAX` appropriately for your Supabase plan, add short-lived response/query caching for `/api/workspace-summary` and `/api/reports/summary`, and add graceful `503` retry/backpressure instead of raw `500` on pool timeouts.
3. **P1 (Bugs):**
   - Fix `TasksView.jsx:719` to display `task.note || task.repObservations`.
   - Resolve the `deletionPolicy.js` deadlock (support archiving regular leads or Admin cascade delete, and add `try/catch` in `LeadsView.jsx:handleBulkDelete`).
   - Add `helmet` / HTTP security headers in `backend/app.js` and lock down `GET /api/users`.
4. **P2 (UX & Hygiene):** Close `Header.jsx` `<details>` dropdowns on route/outside click, remove duplicate `Add Deal` buttons from non-initial Pipeline columns, fix `parseCSVText` & CSV formula injection, default `LeadJourneyView` to current active stage, and replace `Date.now()` ID fallbacks with `randomUUID()`.
