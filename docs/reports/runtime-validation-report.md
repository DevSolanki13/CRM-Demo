# Runtime Validation Report

**Generated:** 2026-12-23T22:30:05+05:30  
**Target:** `C:\Coding\Crm-demo\CRM-Demo`  
**Scope:** Existing unit/integration and browser suites, plus focused landing/auth checks. This is representative coverage, not an exhaustive enumeration of every user, record, and input combination.

## Summary

| Check | Status | Exit code | Result |
|---|---|---:|---|
| Production build | PASS | 0 | Prisma client, Vite frontend, and Express bundle built successfully. |
| ESLint | PASS with warnings | 0 | No errors; 4 existing unused-parameter warnings in `frontend/api/crmClient.js`. |
| Focused business-rule tests | PASS | 0 | 24 tests across 4 test files. |
| Full Vitest suite | BLOCKED | 1 | 39 suites stopped by the Prisma safety guard; 11 suites ran and 63 tests passed. |
| Local app startup | PASS | 0 | Playwright reached the local app and `/api/me`. |
| Focused browser auth checks | PASS | 0 | 2/2 tests passed after updating stale landing-page expectations. |
| Full Playwright suite | INCOMPLETE | 1 | Initial run overlapped Chromium installation: 42 failed, 2 skipped, 3 did not run, 1 passed. Most failures were browser-launch errors; role/API flows were not validated. |

**Overall: FAIL / NEEDS SAFE TEST ENVIRONMENT.** The app builds, and focused business-rule and browser-auth checks pass. The complete data-backed and role-based suites could not be safely validated against the configured cloud PostgreSQL database.

## Feature Coverage and Current Evidence

| Area | Scenarios present in the repository's tests | Result in this run |
|---|---|---|
| Landing and authentication | Landing page, sign-in form navigation, unauthenticated `/api/me` response | PASS, 2/2 focused browser checks. The browser test was updated to match current hero copy and select one of the repeated sign-in CTAs. |
| Dashboard | Main navigation, Team Pulse, source filters, funnel/rep pacing, task queues, retry/error states | Tests exist; full browser suite did not complete. |
| Leads | Lead list sections and filters, lead workspace, history/chevrons, inline activity, 360 detail, search, zero-value opportunity, follow-up task creation | Tests exist; not fully exercised in this run. |
| Pipeline and deals | Qualification checklists, stage approvals, backward demotion reasons, won/lost paths, custom pipelines, renewal path | Tests exist; require an authenticated test identity and isolated data. Not validated end-to-end. |
| Tasks and automation | Task completion/rescheduling, approval checks, renewal reminders, two-day follow-up scheduling, automation persistence/scheduler | Service-level test coverage exists; full database-backed tests were blocked. |
| Team, users, and administration | Sales Rep restrictions, Manager/Coordinator team access, Admin settings and team management | Role tests exist; no safe role accounts were available for a complete run. |
| Reports and settings | Reports/settings rendering at desktop and mobile sizes | Test exists; full browser suite did not complete. |
| Recurring leads and renewals | Monthly schedules, selected dates, pause with reason, renewal workflows and imports | Browser and service tests exist; data-backed coverage was blocked. |
| Responsive navigation and loading | Mobile shell/navigation, lead and pipeline views, viewport fit, skeletons, warm tabs, reduced motion | Tests exist; not fully exercised in this run. |
| Contacts, companies, attachments, imports/exports, integrations, audit/timeline | Service-level suites cover customer integrity, attachment lifecycle, imports, communication sync, timeline, and related behavior | Full service suite was blocked; these workflows remain unverified at runtime. |

## Test Evidence

### Build and lint

- `npm run build` — exit code 0. Frontend and server bundles were produced.
- `npm run lint` — exit code 0, with 4 warnings for unused `rowNumber` parameters in `frontend/api/crmClient.js`.

### Unit and service tests

- `npm test` — exit code 1. Vitest's guard refused to use the configured non-test cloud database. It reported 39 suites blocked during setup, 11 suites passed, and 63 tests passed.
- Safe, isolated subset: `npx vitest run tests/leadRecurrence.test.js tests/passwordPolicy.test.js tests/themeTokens.test.js tests/validation.test.js` — exit code 0; 24/24 tests passed.
- The database guard was not bypassed. The full service suite needs a dedicated test database.

### Browser tests

- `npx playwright install chromium` — exit code 0; Chromium was installed.
- The first `npm run test:e2e` overlapped browser installation, so most tests could not launch Chromium. That run is not valid evidence for those feature flows.
- Focused `npx playwright test e2e/authentication.spec.js` — exit code 0; 2/2 passed after aligning the existing test with the current landing page. The production UI was not changed.
- During the incomplete full-suite attempt, some API-oriented tests received `401` responses, and a helper expected `/api/users` to return an array. This indicates missing authenticated test setup; it does not establish a product behavior failure.
- The full data-mutating browser suite was not rerun because the configured database is not a designated test database.

## Environment

- App type: React/Vite SPA with Express API and PostgreSQL/Prisma.
- Node.js: available, v24.11.0.
- Docker: unavailable (Docker command not present).
- Playwright Chromium: installed and launches successfully for the focused run.
- Database: configured cloud PostgreSQL was rejected by the Vitest safety guard as non-test. No database URL or credentials are recorded here.

## Issues and Follow-up

| Severity | Finding | Impact / next step |
|---|---|---|
| Blocker | Full service tests require a test-designated PostgreSQL database; the configured database is protected by the test guard. | Configure an isolated disposable test database and rerun `npm test`. Do not bypass the guard against production data. |
| Blocker | Role-based and data-mutating E2E tests need authenticated Admin, Coordinator/Manager, and Sales Rep fixtures. | Set up those users in the isolated test database and ensure the API test helpers establish sessions. |
| Test maintenance | Landing-page browser assertion referenced obsolete hero copy and selected a non-unique CTA. | Updated `e2e/authentication.spec.js`; focused browser tests now pass. |
| Warning | ESLint reports four unused `rowNumber` parameters. | Non-blocking; not changed as part of this test/report task. |

## Verdict

```text
environment:
  docker: UNAVAILABLE — docker command not present
  node: AVAILABLE — v24.11.0
  playwright: AVAILABLE — Chromium installed; focused browser tests pass
  infra-tier: BLOCKED — configured cloud PostgreSQL is not a designated test database
  browser-tier: PARTIAL — focused authentication flow only; complete role/data flows need test fixtures
startup: PASS — Playwright webServer reached the local application
integration: FAIL — exit_code: 1; full run blocked by Prisma safety guard; focused subset 24 passed, 0 failed
e2e: PARTIAL — focused exit_code: 0 (2 passed); initial full-suite exit_code: 1 (42 failed, 2 skipped, 3 did not run, 1 passed), invalidated by concurrent browser installation
overall: FAIL — full data-backed and role-based validation requires an isolated test database and role fixtures
```
