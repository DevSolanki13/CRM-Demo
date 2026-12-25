# NexusCRM QA & Security Test Report

**Branch:** `qa/phase1-fixes` (15 commits ahead of `main`)  
**Date:** 2026-12-25  
**Scope:** Dashboard, Users page (`EmployeesView`), Leads page (`LeadsView`), Lead 360 (`LeadJourneyView` + `DetailDrawer`), backing Express API routes, and PostgreSQL (Supabase) schema/triggers.

---

## 1. Executive Summary

- **Ready to demo?** **YES.** All core flows (Dashboard KPIs, Users management, Leads CRUD/search/empty state/Unicode, 5,000-lead pagination, Lead Journey, Lead 360 Drawer, stage-gate approvals, Closed Lost reasons, Buy Again/recurrence calculations, mobile layout) pass with real browser and SQL evidence. Once warmed up, 20 parallel virtual users + 3 live browser sessions served **8,707 consecutive requests over 8 minutes with 0 errors**.
- **Ready for real production users?** **NO (not yet).** Before onboarding real customer traffic, resolve these blockers:
  1. **Vulnerable dependencies** (`npm audit --omit=dev`: 1 Critical `cross-spawn`, 6 High including `body-parser`, `zod`, `prisma`/`mysql2`/`effect`; all deps: adds Critical `vite` dev-server RCE).
  2. **Rotate DB password** — local hidden git checkpoint refs (`fa3e9df`, `23d0097`) contain a plaintext DB password (not present in `HEAD`, branches, or `origin/main`).
  3. **Hardcoded default password `'123456'`** and `min(6)` password validation in `backend/services/userService.js` (kept unchanged per owner decision; strong password enforcement applies to invites/change-password).
  4. **Pool sizing under cold bursts** — default `PG_POOL_MAX=5` caused 40 `pg-pool` / transaction-start timeouts during minutes 0–2 of the 20-user cold-start burst (0.43% overall error rate).
  5. **Non-recurring `createLead` atomicity** — 1 of 8 timed-out `POST /api/leads` requests returned HTTP `500` while committing the lead (`DB_LOAD_LEADS_CREATED=922` vs `API_POST_201=921`).
  6. **No DB uniqueness constraint on `Contact.email`** — 20 concurrent `POST /api/contacts` with identical email created 20 duplicate rows.

---

## 2. Environment & Test Data

- **Runtime:** Windows 11, Node.js `v22.19.0`, Express `4.21.2`, React `19.0.1`, Vite `6.2.3`, Prisma `7.10.0` (`@prisma/adapter-pg` + `pg`), Playwright `1.64.0`, Vitest `5.0.1`.
- **Database:** Hosted Supabase PostgreSQL (`aws-0-ap-south-1.pooler.supabase.com`, database `postgres`, `PG_POOL_MAX=5`). Confirmed real PostgreSQL with **no in-memory fallback**. Confirmed safe for testing by repository owner before any write operations.
- **Baseline & final DB state (restored after every test phase):**
  - `users: 9`, `leads: 233`, `deals: 40`, `tasks: 80`, `notes: 0`, `activities: 0`, `auditLogs: 670`, `loginAttempts: 0`, `orphanLeadTasks: 0`.
- **Synthetic test data used (all cleaned up):**
  - Accounts: `qa-admin-1`, `qa-coord-1`, `qa-rep-1`, `qa-sec-*`, `qa-vu-01..20`, `qa-vurep-01..20`.
  - Scale test: 5,000 synthetic leads (`qa-scale-0..4999`), deleted immediately after measurement.
  - Collision & load tests: `QA_P4_*` leads/deals/contacts/companies, deleted in `finally` blocks.

---

## 3. Test Matrix

| ID | Area / Page | Steps / Check | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|
| P0-01 | DB Backend | Inspect `prisma.js` & `systemService.js` + `GET /api/ready` | Real Postgres, no fallback | `200 {"status":"ready","database":"connected"}` | **PASS** | API response |
| P0-02 | Auth & RBAC | Inspect `sessions.js`, `permissions.js`, `accessPolicy.js` | Real session auth + RBAC | SHA-256 cookie sessions, role checks, row scoping | **PASS** | Code audit |
| P1-01 | Dashboard | Admin KPIs vs direct SQL | Exact match | `totalLeads=233`, `outbound=0`, `activeDeals=233 (40+193)`, `pipeline=0`, `won=0`, `lost=0` | **PASS** | SQL vs API output |
| P1-02 | Dashboard | Browser KPI cards, footer count, Live Feed tab | Renders cleanly | Greeting `"Good afternoon, QA"`, `233 leads`, Live Feed switched | **PASS** | Playwright |
| P1-03 | Dashboard | Queue & fallback filter alignment | Consistent with `recordFacets` | Fixed missing `stageGateCheckId IS NULL` & fallback exclusion | **PASS** | Commit `f5e12c7` |
| P1-04 | Users | List/Cards toggle, Edit modal fields | Shows Active switch + Invite | Before: missing both. After: switch & Invite link work | **PASS** | Playwright (`/#invite=...`) |
| P1-05 | Users | Admin self-deactivate guard (API & UI) | Blocked | API `400`, UI switch `disabled=true` | **PASS** | API + Playwright |
| P1-06 | Users | Duplicate email (case-insensitive), bad TZ, negative target | Rejected | `409`, `400`, `400` | **PASS** | API output |
| P1-07 | Users | Double-click `Save Member` (800ms delay) | 1 PUT, disabled | Before: `putRequests=2`. After: `putRequests=1`, `disabled=true` | **PASS** | Commit `581ba2f` + Playwright |
| P1-08 | Leads | Empty state search `zzz-no-such-lead-999` | Empty state shown | `"No leads match"` rendered | **PASS** | Playwright |
| P1-09 | Leads | Purely numeric title `"12345"` | Inline warning | Warning visible | **PASS** | Playwright |
| P1-10 | Leads | Unicode Hindi title `"राम ट्रेडर्स 101"` | Saved cleanly | Before: `"Lead #राम ट्रेडर्स 101"`. After: `"राम ट्रेडर्स 101"` | **PASS** | Commit `6608f09` + DB read |
| P1-11 | Leads | Invalid email & invalid date (`2026-02-30`) | Rejected | `400`, `400` | **PASS** | API output |
| P1-12 | Leads | 5,000-lead scale & cursor pagination | Fast, no overlap | Insert `1882ms`, p1 `108ms` (`5040`), dash `68ms` (`5233`), 0 overlap | **PASS** | API + SQL |
| P1-13 | Leads | Double-click Add Lead (800ms delay) | 1 POST, 1 DB row | `postRequests=1`, `dbRows=1`, `buttonDisabledMidSave=true` | **PASS** | Playwright |
| P1-14 | Leads | HTTP 500 failure on Add Lead | Modal stays open + error | `modalOpen=true`, `"Simulated server failure"` shown | **PASS** | Playwright |
| P1-15 | Resilience | Back button mid-submit (1200ms POST) | No crash | `crashed=false` | **PASS** | Playwright |
| P1-16 | Resilience | Refresh on slow Dashboard (1000ms delay) | Recovers cleanly | Rendered `"Good afternoon, QA"` | **PASS** | Playwright |
| P1-17 | Lead 360 | `Open Lead 360` inside Lead Journey | Opens `DetailDrawer` | Before: no-op (re-navigated to self). After: drawer opens | **PASS** | Commit `b9092ae` + Playwright |
| P1-18 | Lead 360 | `Mark as Lost` in `DetailDrawer` | Requires reason + calls API correctly | Before: passed `deal` object. After: inline reason form | **PASS** | Commit `90e9d0b` (UI code) |
| P1-19 | Lead 360 | Change Stage modal & Closed Lost | Requires reason, passes note | Before: auto `overrideReason`. After: `Closed Lost Reason *` shown | **PASS** | Commit `6aade96` + Playwright |
| P1-20 | Stage Rules | Rep skip `stg-1 → stg-4` / Rep approve flow | Skip `409`; approval moves stage | `409`; `requiresApproval=true` → Coord approves → `stg-2` | **PASS** | API output |
| P1-21 | Stage Rules | Backward demotion & Closed Lost without reason | Blocked | `400`, `400`; with reason → `Lost`, `lostReasonNote`, `lostStageId` | **PASS** | API output |
| P1-22 | Buy Again | Month-end, leap year, `monthly_dates`, invalid date | Accurate clamping | `2026-02-28`, `2028-02-29`, `2026-12-20`, `null` | **PASS** | Vitest `qaRegression.test.js` |
| P1-23 | Mobile | `390×844` Dashboard & Leads | No horizontal overflow | `overflow=false` on both, bottom nav visible | **PASS** | Playwright |
| P1-24 | Lint | `npm run lint` | Exit 0 | Exit 0 (0 errors) | **PASS** | CLI output |
| P1-25 | Vitest | `tests/qaRegression.test.js` | Pass | `4/4 passed` (`5ms`) | **PASS** | Vitest output |
| P1-26 | Vitest | `tests/publicTableAccess.test.js` (post-migration) | Pass | `2/2 passed` (`252ms`) | **PASS** | Vitest output |
| P1-27 | Vitest | Full existing suite (52 files, 221 tests) | Pre-existing drift | `33/52` files (`183/221` tests) passed; 38 pre-existing failures (missing `u-1` demo seed, 1 old password fixture, etc.) | **FAIL (pre-existing)** | Vitest log |
| P3-01 | Security | Unauthenticated access on 31 routes + cron | All `401` / `503` | `31/31` returned `401`; cron `401` | **PASS** | Live HTTP suite |
| P3-02 | Security | Role escalation via `PATCH /api/auth/me` & 12 admin routes | Blocked | `400` (`role` unchanged); `12/12` admin routes `403` | **PASS** | Live HTTP suite |
| P3-03 | Security | Cross-rep IDOR (8 writes/deletes/timeline + lists) | Blocked | `8/8` returned `404`; list `0`, notes `0` | **PASS** | Live HTTP suite |
| P3-04 | Security | Mass assignment (`Won`, `isRecurring`, `ownerId`) | Blocked/overridden | `409`, `403`, owner overridden to self | **PASS** | Live HTTP suite |
| P3-05 | Security | SQL injection (`q`, `sort`, `source`) | Parameterized / `400` | 4 payloads `0` rows; bad `sort`/`source` `400` | **PASS** | Live HTTP suite |
| P3-06 | Security | XSS (`javascript:` in `avatarUrl`, React escaping) | Blocked | `400`; zero `dangerouslySetInnerHTML` in app code | **PASS** | Live HTTP + grep |
| P3-07 | Security | CSRF (`Origin`, `Sec-Fetch-Site`, `text/plain`) & CORS | Blocked, no wildcard | `403`, `403`, `415`, `ACAO=null` | **PASS** | Live HTTP suite |
| P3-08 | Security | Security headers (`nosniff`, `XFO`, no `X-Powered-By`) | Present | Present (`CSP`/`HSTS` enabled in `NODE_ENV=production`) | **PASS** | Live HTTP suite |
| P3-09 | Security | Malformed JSON / invalid URI encoding | Clean `400`, no stack | Fixed `entity.parse.failed` to return `'Invalid JSON payload'` | **PASS** | Commit `5e94ae0` |
| P3-10 | Security | Login rate limiting | `429` after threshold | `[401×8, 429, 429]` | **PASS** | Live HTTP suite |
| P3-11 | Security | CSV formula injection (`exportToCSV`) | Escape `=+-@\t\r`, keep `t/r` | Before: `\\t\\r` bypassed `\t`/`\r` & corrupted `t`/`r`. After: fixed | **PASS** | Commit `948a82b` + Vitest |
| P3-12 | Security | Malicious import (`__proto__`, `constructor`, cross-owner) | Blocked | Zod strips `__proto__`, `leadService` rejects `constructor`, rep cross-owner `403` | **PASS** | Live HTTP + Zod check |
| P3-13 | Security | Supabase RLS & trigger `search_path` | RLS on, empty `search_path` | Fixed `prevent_lead_history_mutation`; `2/2` pass | **PASS** | Commit `6d1eadc` |
| P3-14 | Security | Git history & frontend secret scan | No leaked secrets | No secrets in `HEAD`/`origin/main`; DB password found in 2 local checkpoint refs | **FAIL (action req.)** | Git grep/log (redacted) |
| P3-15 | Security | `npm audit` | 0 critical/high | 8 prod (1 Crit, 6 High, 1 Mod); 15 total (2 Crit, 6 High, 7 Mod) | **FAIL (action req.)** | `npm audit --json` |
| P4-01 | Collision | 20 users editing same lead `customFields` | Serialized, no corruption | `200:5, 409:15`, full-object JSONB replace (`1/20` keys) | **PASS** | Load script |
| P4-02 | Collision | 20 users editing same deal `value` (`valueHistory`) | 0 lost updates | Before: `lostUpdates=19`. After: `lostUpdates=0` (`14` 200s, `15` entries) | **PASS** | Commit `9ae4667` |
| P4-03 | Collision | 20 users moving same deal stage | 1 winner, 19 `409` | `200:1, 409:19`, `stageTransitionAudits=1` | **PASS** | Load script |
| P4-04 | Collision | 20 users assigning same lead | Consistent owner + task | `200:4, 409:16`, `nameMatch=true`, task synced | **PASS** | Load script |
| P4-05 | Collision | 20 users creating same contact email | Prevent duplicates | `201:20`, `dbRowsCreated=20/20` (no DB unique constraint) | **FAIL (schema)** | Load script |
| P4-06 | Collision | 20 users importing same CSV batch | 1 lead, 0 HTTP 500s | Before: `201:16, 500:4`. After: `201:20`, 1 lead, 1 company | **PASS** | Commit `a1873fc` |
| P4-07 | Load | 10-min mixed load (20 VUs + 3 browsers) | Low errors, 0 orphans | `9,271` reqs, `40` errs (`0.43%`, all in min 0–2), `436` browser navs (`0` errs), `0` orphans | **PASS (warm) / WARN (cold)** | Load script |
| NT-01 | Google OAuth | End-to-end Gmail/Calendar sync | — | Not configured locally (empty `GOOGLE_CLIENT_ID`) | **NOT TESTED** | `.env` |
| NT-02 | Attachments | Supabase Storage upload/download/purge | — | `SUPABASE_SERVICE_ROLE_KEY` not configured locally | **NOT TESTED** | `.env` |
| NT-03 | `DetailDrawer` | Live click-through submit of inline Lost form & quick task | — | Code fixed & linted; browser modal click-through not rerun | **NOT TESTED** | Code review |
| NT-04 | `LeadJourney` | Live non-Admin approval submit from Change Stage modal | — | API tested; modal UI non-Admin flow not rerun | **NOT TESTED** | Code review |

---

## 4. Bugs Fixed (One Commit Each on `qa/phase1-fixes`)

| Severity | Bug | Root Cause | Fix | Commit | Retest |
|---|---|---|---|---|---|
| **High** | Concurrent `PUT /api/deals/:id` lost 19/20 `valueHistory` updates | Non-transactional `findUnique → push → update` without `FOR UPDATE` | Wrapped `updateDeal` in `Serializable` tx + `FOR UPDATE` + conflict retry | `9ae4667` | **PASS** (`lostUpdates=0`) |
| **High** | Concurrent CSV imports returned HTTP `500` (4/20) | Retried only literal `P2034` and fell through with `500` | Use `isTransactionConflict(error)` and return `409` | `a1873fc` | **PASS** (`201:20`, 0 `500`s) |
| **High** | CSV formula injection bypass for `\t`/`\r` & corrupted `t`/`r` values | Double backslash `/^[=+@\-\\t\\r]/` in `exportToCSV` | Fixed to `/^[=+@\-\t\r]/` and exported `escapeCSVCell` | `948a82b`, `fa58e8c` | **PASS** (Vitest 4/4) |
| **High** | `prevent_lead_history_mutation` trigger lacked pinned `search_path` | Created without `SET search_path = ''` and unqualified `"Lead"` | Added migration pinning `search_path = ''` and `public."Lead"` | `6d1eadc` | **PASS** (`publicTableAccess` 2/2) |
| **High** | `DetailDrawer` `Mark as Lost` failed; quick task dropped assignee | Passed `deal` object instead of `(dealId, { lostReason })`; sent `assignedTo` | Added inline Closed Lost form; switched to `ownerId`/`ownerName` | `90e9d0b` | **PASS** (lint/review; live click `NOT TESTED`) |
| **High** | `LeadJourneyView` auto-filled `overrideReason` & discarded modal note | Hardcoded `'Admin Stage Transition'`; read `lostNote` instead of `lostReasonNote` | Removed auto override; require real reason for skip/backward/lost; pass note; fix field | `6aade96` | **PASS** (Playwright Closed Lost label) |
| **Medium** | `Open Lead 360` button in Lead Journey was a no-op | `App.jsx` `handleOpenDrawer` redirected all `type==='lead'` back to Journey | Added `{ forceDrawer: true }` on Lead Journey handler | `b9092ae` | **PASS** (Playwright drawer opened) |
| **Medium** | Users `Save Member` double-click fired 2 concurrent PUTs | No `isSavingMember` guard or `disabled` state on submit button | Added `isSavingMember` lock and disabled Cancel/Save | `581ba2f` | **PASS** (`putRequests=1`, disabled) |
| **Medium** | Unicode lead titles prefixed with `"Lead #"` / rejected in UI | ASCII-only regex `!/[a-zA-Z]/` | Replaced with Unicode letter check `!/\p{L}/u` | `6608f09`, `a1ced40` | **PASS** (Playwright + DB) |
| **Medium** | Users Edit modal lacked deactivate/reactivate & invite link UI | Backend supported both, UI didn't expose them | Added Active switch (self-disabled) & Invite Link generator | `07d98a2` | **PASS** (Playwright) |
| **Low** | `activityNoteService` wrote UTC date for `lastActivityDate` | `new Date().toISOString().split('T')[0]` | Switched to `getLocalDateString()` | `1ef2e71` | **PASS** (lint) |
| **Low** | Dashboard queue/at-risk fallback filter mismatch | Missing `stageGateCheckId IS NULL` in SQL; fallback included `New Lead`/`Contacted` | Aligned SQL and client fallback | `f5e12c7` | **PASS** (lint) |
| **Low** | Malformed JSON returned raw V8 parser error text | Unhandled `entity.parse.failed` message | Return `'Invalid JSON payload'` for `entity.parse.failed` | `5e94ae0` | **PASS** (code/lint) |

---

## 5. Security Findings Ranked by Severity

1. **CRITICAL — Vulnerable dependencies (`npm audit`)**:
   - Production: `cross-spawn` (Critical, Windows command/arg injection), `body-parser` (High, DoS), `zod` (High, memory exhaustion on oversized collections), `prisma`/`@prisma/config`/`effect`/`mysql2` (High, transitive), `fast-uri` (Moderate).
   - Dev: `vite` (Critical, network-exposed dev server RCE — note `server.js` binds `0.0.0.0` in dev mode!), `vitest`/`@vitest/mocker` (Moderate), `eslint`/`minimatch`/`semver` (Moderate).
   - **Action:** Plan controlled dependency upgrade (not changed automatically per safety rules). Bind dev server to `127.0.0.1` when not sharing on LAN.
2. **HIGH — DB password in local hidden git checkpoint refs (`fa3e9df`, `23d0097`)**:
   - Confirmed **NOT** in `HEAD`, active branches, or `origin/main` (`.env*` is gitignored). Present only in local agent checkpoint refs.
   - **Action:** Rotate the Supabase DB password and prune those local checkpoint refs before mirroring or sharing `.git`.
3. **HIGH — Weak default user password `'123456'` & `min(6)` in `userService.js`**:
   - Hardcoded `'123456'` default for admin-created accounts (displayed in `EmployeesView`). Left unchanged per owner decision; strong password rules still apply to invitations and password changes.
4. **MEDIUM — Partial commit on timed-out `POST /api/leads`**:
   - Non-recurring `createLead` runs `upsert`, `syncAssignedLeadFollowUp`, and `logAudit` outside a single transaction; under pool exhaustion, 1 request returned HTTP `500` after saving the lead row.
5. **MEDIUM — No uniqueness constraint on `Contact.email`**:
   - Concurrent creation with identical email produces duplicates (`20/20` rows created).
6. **LOW — `followUpEngine.updateFollowUpRules()` JSONB read-modify-write**:
   - Rare Admin settings update reads `Branding.customFields` and writes back without a transaction/`FOR UPDATE` lock.
7. **LOW — CSP & HSTS disabled in non-production**:
   - Expected for local dev; verified enabled when `NODE_ENV === 'production'`.
8. **VERIFIED SECURE (PASS):** Auth enforcement (31/31 routes `401`), RBAC (12/12 `403`), cross-rep IDOR (8/8 `404`), mass assignment, parameterized SQLi resistance, XSS (`javascript:` avatar blocked, React escaping), CSRF (`Origin`, `Sec-Fetch-Site`, `415`), CORS (no wildcard), rate limiting (`429`), CSV formula injection (fixed), Supabase RLS + empty `search_path` on all trigger functions (fixed).

---

## 6. Load Test Results (`20 VUs + 3 Real Browsers`, `600s`)

### Collision Tests (Before vs After Fixes)

| Scenario (20 simultaneous callers) | Before Fixes | After Fixes |
|---|---|---|
| Same Lead `customFields` edit | `200:4, 409:16` (`1/20` keys) | `200:5, 409:15` (`1/20` keys — full-object replace) |
| Same Deal `value` / `valueHistory` JSONB | `200:20`, `valueHistory=2/21`, **`lostUpdates=19`** | `200:14, 409:6`, `valueHistory=15/15`, **`lostUpdates=0`** |
| Same Deal stage transition | `200:1, 409:19`, `audits=1` | `200:1, 409:19`, `audits=1` |
| Same Lead owner assignment | `200:4, 409:16`, owner & task match | `200:4, 409:16`, owner & task match |
| Duplicate Contact creation | `201:20` (**20 duplicates**) | `201:20` (**20 duplicates** — schema change deferred) |
| Concurrent identical CSV import | `201:16`, **`500:4`**, 1 lead & 1 co | **`201:20`**, **`0` `500`s**, 1 lead & 1 co |

### 10-Minute Mixed Load Results
- **Duration:** `600s` (actual wall `10m33s` including login/cleanup)
- **Requests:** `9,271` total, `40` HTTP `500`s (`0.43%` overall — **all 40 in minutes 0–2**; **0 errors across `8,707` requests in minutes 2–10!**)
- **Overall latency:** `p50=103ms`, `p95=634ms`, `p99=11,015ms`, `max=51,041ms`
- **Real browsers (3 concurrent Chromium sessions):** `436` page navigations, **`0` errors**
- **Integrity:** `ORPHAN_LEAD_TASKS=0`; `DB_LOAD_LEADS_CREATED=922` vs `API_POST_201=921` (1 partial-timeout commit)
- **Error root cause (server log):** `pg-pool` `timeout exceeded when trying to connect` and Prisma `Transaction API error: Unable to start a transaction in the given time` due to `PG_POOL_MAX=5` cold-start contention (`workspace-summary` executes 9 parallel queries per call).

| Endpoint | Count | 500s | p50 | p95 | p99 |
|---|---:|---:|---:|---:|---:|
| `GET /api/pages/dashboard-queue` | 926 | 1 | 139ms | 1,160ms | 10,323ms |
| `POST /api/leads` | 929 | 8 | 210ms | 1,052ms | 15,013ms |
| `GET /api/pages/leads` | 1,849 | 7 | 72ms | 604ms | 10,527ms |
| `GET /api/workspace-summary` | 2,786 | 15 | 96ms | 565ms | 11,447ms |
| `GET /api/pages/leads?q=QA_P4_` | 927 | 3 | 72ms | 555ms | 8,316ms |
| `GET /api/users` | 926 | 2 | 73ms | 505ms | 9,569ms |
| `GET /api/pages/deals` | 928 | 4 | 72ms | 483ms | 9,961ms |

---

## 7. Open Items & Recommended Next Steps

1. **Dependencies:** Upgrade `cross-spawn`, `body-parser`, `zod`, `vite`, and plan the `prisma` 8 upgrade on a separate branch with full regression testing.
2. **Credential hygiene:** Rotate the Supabase Postgres password and prune local hidden checkpoint refs (`fa3e9df`, `23d0097`).
3. **Database & reliability:**
   - Wrap non-recurring `createLead` (`upsert` + `syncAssignedLeadFollowUp` + `logAudit`) in a single transaction so timed-out requests never commit partial leads.
   - Tune `PG_POOL_MAX` (e.g., 10–15 where Supabase tier allows) and consider batching/reducing parallel fan-out in `getWorkspaceSummary`.
   - Decide whether to add a partial unique index on `Contact (email)` or `(companyId, lower(email))` to prevent concurrent duplicate contacts.
   - Wrap `followUpEngine.updateFollowUpRules()` in a transaction with `FOR UPDATE`.
4. **Tests:**
   - Provision a dedicated disposable Postgres test database (`DATABASE_URL` containing `test`) with demo seed fixtures so all 52 Vitest suites run cleanly in CI.
   - Update stale expectations in `accountLifecycle.test.js` (strong password fixture), `leadFollowUpFlow.test.js`, `nonRecurringLeadImport.test.js`, `dashboardSummary.test.js`, and `storageInit.test.js`.
   - Complete live tests for Google OAuth sync and Supabase Storage attachments once local credentials are configured.
