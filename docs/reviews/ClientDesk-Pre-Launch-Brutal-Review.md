# ClientDesk CRM: Brutal Pre-Launch Review

**Review date:** 20 December 2026  **Go-live target:** 1 January 2027 (11 days)
**Method:** I read the code in `CRM-Demo-main.zip`: backend, auth, Prisma schema, routes, validation, frontend views, CSS, tests, config and README. I ran ESLint and a production Vite build. I looked at your own screenshots in `docs/screenshots/`. I did not run the live app against a database. See section 9 for what I could not verify.

---

## 0. Verdict

**Do not launch on 1 January as "a CRM that replaces Zoho, HubSpot or Pipedrive". You can launch it as a controlled pilot for your own team, if you fix the items in Section 1 first.**

ClientDesk has one real idea: **stage-gate governance plus recurring "rebuy" tracking for sample-and-repeat-order B2B sales.** That idea is good, and the market leaders handle it badly.

Everything around that idea is still prototype-grade. There is:
- no way to recover a forgotten password,
- no email, WhatsApp or push notification of any kind, even though the "2-day follow-up SLA" is your main selling point,
- no error monitoring, no CI, and a file-upload design that will probably break on Vercel.

| Area | Score | One-line reason |
|---|---|---|
| Core workflow engine (leads → deals → gates → rebuy) | 8/10 | The real product. Well modelled and well guarded. |
| Backend security fundamentals | 7/10 | Better than most student or startup code. Account recovery and a few edges are missing. |
| Production operations | 3/10 | No monitoring, no CI, no restore runbook, a daily-only cron. |
| Notifications / the SLA promise | 2/10 | In-app only. A rep who does not open the app never hears about an overdue task. |
| UX consistency | 5/10 | Clean look, sloppy details (copy bugs, native `confirm()` popups, mixed patterns). |
| Mobile / touch | 4/10 | Drag-and-drop is mouse-only. Sales reps live on phones. |
| Feature completeness vs market CRMs | 3/10 | No quotes, products, email, WhatsApp, API, forms or forecasting. |
| Maintainability | 4/10 | 1,000–1,700-line god components and a "refetch everything" pattern. |

---

## 1. Launch blockers (fix before 1 Jan)

### B1. No password recovery, no password change, no MFA
- A search of the whole repo for `forgot`, `reset password`, `change password`, `2fa`, `mfa` and `totp` returns **nothing**.
- The only way to get an account is an admin-generated one-time invitation link (`POST /users/:id/invite`). The link is not emailed. The admin has to copy and send it by hand.
- Passwords need only **6 characters** (`backend/auth/passwords.js`, `validation.js: userSchema`). Nothing checks for common or breached passwords.
- If the **only admin forgets their password**, the recovery path is `npm run admin:create`. It requires a terminal (`createAdmin.js` refuses to run without a TTY) on a machine that has your production database credentials. On Vercel serverless that is awkward at best.
- Result: on day 3 someone forgets a password and an admin has to hand-craft a link. If it was the admin, you are doing database surgery.

**Fix:** a "forgot password" flow using a one-time token (the invitation table can be reused), a "change password" screen, and a minimum of 10 characters. MFA can come after launch, but admins should get it first.

### B2. Attachment uploads will probably fail in production
- The client sends the file as **base64 inside a JSON body**. The schema allows files up to 5 MB, which is about 6.7 MB once base64-encoded (`attachmentSchema`: `data` max 7 MB).
- You deploy on Vercel (`vercel.json`). Vercel documents a **4.5 MB request body limit** for serverless functions, so uploads over roughly 3.3 MB should be rejected before they reach your code.
- The file type is whatever the browser claims (`contentType`). There is no magic-byte check and no virus scan. Anyone can upload an `.exe` named `quote.pdf` with the header `application/pdf`.
- The server then holds the whole file in memory (`Buffer.from(data, 'base64')`).
- `express.json({ limit: '10mb' })` applies to **every** endpoint, so any API route will accept a 10 MB JSON body.

**Fix:** switch to Supabase signed-upload URLs (the browser uploads directly to Storage, and the server only records metadata). At minimum, lower the limit to 3 MB and validate magic bytes. Set per-route JSON limits (about 100 KB for normal routes).

### B3. Sessions die silently after 8 hours, mid-work
- Sessions have a hard 8-hour expiry with no sliding window (`sessions.js: lifetimeMs`).
- The frontend handles a 401 **only on first load** (`App.jsx` ~line 294). The shared `apiFetch` in `crmClient.js` has no global 401 handler.
- Result: a rep fills in a long lead form, the session has expired, and they get a generic error toast and lose their work. They are not sent back to sign-in.

**Fix:** one interceptor in `apiFetch` that catches 401 and shows "Session expired, sign in again", keeping the user's draft. Also use a sliding expiry, or 12 hours.

### B4. The "2-day SLA" has no delivery channel
- Your landing page and README sell "2-day follow-up SLA", "silent-lead alerts" and "rebuy reminders".
- I found **no outbound email, SMS, WhatsApp or push code** anywhere (no mailer dependency in `package.json`, no sender in `backend/`). Notifications are rows in `UserNotification`, shown only if the user opens the app.
- The cron job in `vercel.json` runs **once a day at `0 0 * * *`** (00:00 UTC = 05:30 IST). The scheduler in `automationScheduler.js` is built for hourly runs, so overdue and renewal status can be up to 24 hours stale.
- A governance tool whose alerts only fire if people log in cannot enforce a governance rule.

**Fix (minimum viable):** a daily email digest per user ("3 overdue, 2 due today, 1 renewal due") plus instant email for approval requests. Use Resend, Brevo or SES. Then move the cron to hourly (a Supabase pg_cron job or an external scheduler can call `/api/internal/automation/run`, which already exists).

### B5. Zero observability
- The error handler logs `err.message` only. No stack trace, no request ID, no user ID (`app.js`).
- There is no Sentry or equivalent, no structured logging, and no uptime monitor.
- When a user reports "it said Internal server error", you will have nothing to look up. The user sees no reference ID to quote.

**Fix:** add Sentry (free tier) to both frontend and backend, put a request ID in every log line and every 500 response, and add a free uptime check on `/api/health`.

### B6. No CI, and the tests may touch a real database
- `.github/` contains only `copilot-instructions.md`. There is **no workflow**. Lint, tests and build never run automatically.
- 39 of the 49 test files need a live Postgres database through `backend/prisma.js`, which reads `DATABASE_URL`. I found **no guard** that stops tests running against whatever database your environment points at. Several create and delete real rows (for example `testFixtureCleanup.test.js`).
- If someone runs `npm test` on a shell that has production credentials loaded, the tests write fixture data into production.

**Fix:** a GitHub Actions workflow (lint, test, build) with a throwaway Postgres service. Make the test setup refuse to run unless the database name contains `test`.

### B7. Backups and recovery are unproven
- I found no restore runbook in `README.md` or `docs/`. `db:backup` maps to `databasePreflight.js`, which is a pre-migration check, not a backup.
- Whether you have real backups depends on your Supabase plan. Point-in-time recovery is a paid feature.
- You have a CRM that holds your customers' history. An untested backup is not a backup.

**Fix:** confirm the plan and backup schedule. Do one restore into a scratch project before 1 Jan. Write the steps in `docs/`.

### B8. Demo data and test heuristics baked into production code
- `backend/data/initialData.js` (2,076 lines) contains fake users on `@salescrm.io` addresses with stock Unsplash avatar URLs, fake deals and fake companies.
- The frontend has a `showMockData` toggle and **ID-pattern heuristics** (`isMockDeal`: `/^dl-[1-9]$/`, `/^c-[1-9]$/`, and similar in `crmHelpers.js`) that decide on the client what counts as "fake".
- `ContactsView.jsx` (line ~110) fetches a page of 50 and **then filters out mock rows in the browser**. A page can show fewer rows than the page size while the "total" count includes hidden rows. Pagination and counts will look wrong whenever mock rows exist.
- `POST /state/reset` still exists in production. It is admin-only and refuses to run on a non-empty workspace (good), but it is a loaded gun on an empty one: one click installs the fake `@salescrm.io` users.

**Fix:** delete `showMockData`, the ID heuristics and the reset endpoint from production builds. Keep the demo seed as a dev-only script. Run `db:blank` before go-live (it exists, use it) and verify the user table contains only your real people.

### B9. Account-lockout abuse
- Login allows 8 attempts per email per 15 minutes (`loginLimiter.js`). Anyone who knows the admin's email can send 9 bad logins and **lock the admin out**, then repeat every 15 minutes. There is no CAPTCHA, no alert and no unlock path.

**Fix:** lock out per email **and** IP pair rather than email alone, or add exponential delay instead of a hard block. Add an admin-visible "account locked" alert.

---

## 2. Security and data findings (beyond the blockers)

What I checked and found **good**, so you do not waste time on it: session tokens are random 256-bit values and only their SHA-256 hash is stored; cookies are `HttpOnly`, `SameSite=Strict` and `Secure` in production; scrypt with a work factor of 32768 hashes passwords; there is a dummy hash to blunt timing attacks on login; CSRF protection uses an Origin check and JSON-only writes; HSTS and CSP are set in production; the cron endpoint uses a constant-time secret comparison; role checks run on every write through `authorizeCRM`; and Zod schemas are `.strict()`.

Problems:
- **S1. CSP allows `style-src 'unsafe-inline'`** and `connect-src 'self' https:` (any HTTPS host). That is weaker than it looks. Tighten `connect-src` to your own origin and Supabase.
- **S2. `img-src ... https:`** lets any external image load. Combined with user-supplied `avatarUrl` (`userSchema`, plain `z.string()`, no URL validation), an admin can set an avatar to a tracking pixel on a third-party host that sees every viewer's IP. Validate it as a URL or drop external avatars.
- **S3. Login IP limit of 100 per 15 minutes** shares one key per IP. Behind an office NAT that is fine, but your proxy setting (`trust proxy` = 1) must be right or every user shares the proxy's IP and the whole company gets locked out together. Test this on the real deployment.
- **S4. Audit log weaknesses.** `AuditLog.timestamp` is a **`String`**, not a `DateTime`. There are **no indexes at all** on `AuditLog`, yet audit pages and the per-record timeline query it by `entityId`. It will get slow as it grows. Also `AuditLog` rows can be deleted by test cleanup code, and I found no append-only protection on the table. For a product that sells "immutable audit trail", that claim is not enforced by the database.
- **S5. Missing indexes elsewhere.** `Note` has none (queried by `linkedType, linkedId`). Global search (`Search leads or deals`) has no trigram or full-text index that I could find, so case-insensitive substring search will table-scan.
- **S6. Hard session cleanup on login only.** Expired sessions are deleted when someone logs in (`deleteMany` in `/login`), not on a schedule. Harmless at small scale, untidy at larger scale.
- **S7. `console.warn('API error, falling back')`** appears in `fetchCRMState` for an error that is rethrown and never falls back. A leftover from an earlier design. Remove it, as it leaks noise into users' consoles.

---

## 3. UX issues

### Copy and polish bugs (visible in your own README screenshots)
- **"Sales Pipeline pipeline"**: the funnel footer on the admin dashboard builds `` `${pipeline.name} pipeline` `` from a name that already ends in "Pipeline" (`DashboardView.jsx:398`).
- **"1 active opportunities"**, **"1 renewals due"**, **"1 recurring orders need follow-up"**: no pluralisation (`DashboardView.jsx:459/527`, `Sidebar.jsx:86`). This is the first screen every user sees.
- **Two percentages next to each other that mean different things**: on the "Won vs. monthly target" card the progress bar says **73%** (target attainment) while the context line says **75% win rate**. A manager will read these as the same number.
- **Funnel percentages**: "1 (13%)", "3 (38%)". The denominator is not stated. Percent of what? All deals, including lost ones? Users will guess wrong.
- **KPI numbers are lakh-abbreviated only** ("₹11L", "₹4.8L", "₹7.3L") with no exact value on hover. Fine for glancing, wrong for finance. Also the digits render in a different (monospace-looking) style on some cards and not others, so the row looks inconsistent.
- **Landing hero preview** shows "Alex Vance, Manager", but in the app Alex is an **Admin**. The README documents 3 roles; the code has 4 (`Manager` exists in `permissions.js` and `userSchema`). Docs and product disagree.

### Interaction problems
- **Native `window.confirm()` and `window.alert()` for destructive actions** (`LeadsView.jsx` lines ~250–257, 411, 422; `ArchivedLeadsPanel.jsx`; `RecurringLeadsPanel.jsx`). You already own a `ConfirmDialog` component. The browser popups look foreign, cannot be styled, say nothing about consequences beyond one line, and are blocked in some embedded browsers.
- **Pipeline drag-and-drop uses the HTML5 drag API** (`PipelineView.jsx:551/610`). It does not work on touch screens. It is also only enabled for `Admin` (`draggable={currentUser.role === 'Admin'}`). Sales reps, who are the main users, get a board that looks draggable but is not, with no hint explaining why.
- **No global session-expired handling** (see B3).
- **`revision` counter refetch pattern** (`App.jsx`): any mutation bumps a global counter and every mounted view refetches. On a slow connection, completing one task can reload the dashboard, board and lists at once.
- **Giant views:** `LeadJourneyView` (1,667 lines), `App.jsx` (1,405), `LeadsView` (1,377), `PipelineView` (1,226), `TasksView` (1,088). They hold their own state, fetching and modals. Every new feature will make them worse, and any bug fix risks breaking something unrelated.
- **The "Lead Journey" concept is heavy.** A lead has a journey view, a drawer, a timeline, recurring panels, an archived panel and a follow-up panel. A new rep needs a tutorial. There is no onboarding, no empty-state guide and no "what do I do first" on the dashboard.
- **Recurring and non-recurring lead import are two separate modals** with two separate Excel formats. Users must know in advance which one they have.

### UI critique (from the screenshots)
- The look is clean and professional. It is also **very safe**: beige canvas, dark-teal buttons, thin borders. It reads "tasteful template". Nothing makes a user remember it, and the sample hero is a screenshot of a mock UI, not the product.
- **Dashboard density is uneven.** The rep dashboard leaves a large empty white area under a one-row queue, while the admin dashboard crams two tables and a funnel above the fold. The empty states ("Your follow-ups are on track", an empty queue) do not suggest a next action.
- **Funnel bars have no axis or scale**, and the Negotiation / Buy Again / Closed Lost rows are empty tracks that add visual noise.
- **The landing page is two pages in one voice.** The headline ("Run B2B sales on proof, not promises") is strong; the body below it is a feature list and FAQ with nothing visual to prove the claim. There is no real customer, no real number, no demo video, no pricing and no "book a demo". For a product going live, it is a brochure with a Sign in button.
- **`index.html` has no meta description, no Open Graph tags, no theme colour and no web manifest.** Shared on WhatsApp or LinkedIn it will show a bare "ClientDesk" with no preview image. There is no PWA install on mobile.

### Accessibility
- The code has 328 `aria-*` attributes, which looks good, but **no automated accessibility test exists** (no axe in `e2e/` or `tests/`). I cannot confirm contrast, focus order or screen-reader behaviour of the drawer, modals and boards without running the app. The teal text on beige and the small grey helper text in the screenshots look borderline for WCAG AA and need measuring.
- Mouse-only drag-and-drop (above) is also a keyboard-accessibility failure unless a move-via-menu alternative exists. I did not find one.

### Performance
- The main bundle is **530 kB (149 kB gzipped)** and the build warns about chunks over 500 kB. The 500 kB `xlsx` chunk is correctly lazy-loaded, but the main bundle still ships `lucide-react`, the dashboard and all shared helpers up front. Acceptable on office broadband, slow on a mid-range phone on mobile data.
- Views are lazy-loaded (good), and skeletons exist for each (good).

---

## 4. Feature gaps vs market-level CRMs

This is what Zoho, HubSpot and Pipedrive customers will ask about in the first week.

### Must-have before or immediately after launch
| Gap | Why it matters | Evidence |
|---|---|---|
| **Email notifications and reminders** | Core promise (SLA) cannot be delivered without it | No mailer in the codebase (B4) |
| **Forgot / change password** | Basic account hygiene | B1 |
| **Quotes / proposals (PDF) and line items** | You sell samples and repeat orders; there is no product or quote record at all | The Prisma schema has no `Product`, `Quote` or `LineItem` model. Deal value is a single number |
| **WhatsApp** | The dominant B2B channel in India. Your own seed data lists "WhatsApp" as a contact channel, but there is no integration or click-to-chat | No code found |
| **Mobile-usable UI** | Reps work from phones and the field | Touch drag-and-drop (Section 3), no PWA |
| **Import for deals and companies** | Migration from a spreadsheet is every customer's first task | Import routes exist only for contacts and two kinds of leads |

### Strongly expected soon after
- **Email sync is half-there:** Gmail and Calendar sync exists (`communicationSync.js`), which is good. There is no email composer, no templates, no open tracking and no sequences. Without Google OAuth consent verification for production, non-test users may see Google's "unverified app" wall. Check this before you promise the feature.
- **Sales forecasting.** The dashboard shows pipeline value and target pace; there is no weighted forecast by stage probability.
- **Saved views and filters.** I found no saved-view feature in `LeadsView`. Every user re-applies the same filters daily.
- **Bulk edit.** There is bulk delete/archive only.
- **Public lead capture:** no web-to-lead form, no API keys, no public REST API, no webhook-out. Everything must be typed in or imported.
- **Custom report builder.** `ReportsView` is fixed. Zoho and HubSpot let managers build their own.
- **GST-aware invoicing or at least GSTIN on companies**, if you sell to Indian businesses.
- **Multi-currency, i18n (Hindi) and time-zone-aware due dates.** Users have a time zone field; I did not verify that due dates honour it.
- **SSO (Google / Microsoft sign-in).** Most teams will ask.
- **Undo / soft delete visibility for non-leads.** Leads have archive; deleting a contact or company is a hard action with only a confirm.

### Where you are genuinely ahead (do not throw these away)
- Stage-gate checklists with coordinator approval and an audit reason.
- Recurring-lead cycle tracking with accountability and follow-up history.
- Independent pipelines per product line.
- Row-level visibility rules enforced server-side for every resource.
- Skeleton loading, view transitions and a documented motion ledger.

---

## 5. Engineering and maintainability

- **Backend is better structured than the frontend.** Services, validation, permissions and routes are separated and mostly small (`dealService` 290 lines, `taskService` 140). The exception is `leadService.js` at **1,282 lines** and `recurringFollowUpService.js` at 679.
- **The same permission logic lives in three places:** `authorizeCRM` (a very long function), `visibleRecord`, and the SQL in `dashboardService`. A change in who may see what must be made in all three, and nothing but tests enforces that.
- **`authorizeCRM` parses the path by hand** (`req.path.split('/')`) with a hard-coded `known` resource list and loads whole collections for read access checks on each GET. It works, but one new route that is not added to that list returns a 404 with no hint.
- **JavaScript with no types on the frontend.** Zod on the server does not help the 5,000 lines of untyped JSX that consume those responses.
- **Test count is high (49 files) but split.** 10 unit suites run anywhere; 39 need a database. I could run only the 10 (all 57 tests in them passed). The e2e suite needs a running app and database; I did not run it.
- **ESLint passes clean** and the **Vite build succeeds.** That is genuinely good.
- **Dead and legacy code:** the `X-CRM-Workspace-User` header and `selectWorkspaceAccount` ("shared workspace" account switching) are leftovers of an earlier design and are active in non-production builds (`crmClient.js`). Remove them; they confuse the auth model.
- **`SKILL.md`, `SKILLS_GUIDE.md`, `.github/copilot-instructions.md`, `.agents/` and `skills-lock.json`** (thousands of skill hashes) sit in the repo root. They are developer tooling, not product. Keep them out of the deployed repository or `.vercelignore` them.

---

## 6. Compared with the market (honest summary)

| | ClientDesk | Zoho / HubSpot / Pipedrive |
|---|---|---|
| Stage-gate approval and proof | Strong, native | Possible with workflows, clumsy |
| Recurring rebuy cycles | Strong, native | Weak or absent |
| Email, calls, WhatsApp, calendar | Gmail/Calendar sync only | Full |
| Notifications | In-app only | Email, push, SMS, mobile app |
| Quotes, products, invoicing | None | Yes |
| Automation builder | Fixed follow-up rules | Visual workflow builders |
| Reporting | Fixed reports | Custom dashboards and builders |
| Mobile app | None | Yes |
| Integrations / API | Google only | Hundreds, public API |
| Security / compliance | Good basics, no MFA/SSO/SOC reports | MFA, SSO, SOC 2, DPAs |
| Support, docs, onboarding | None | Yes |

You will win only on the narrow niche: **suppliers who send samples and chase repeat orders in INR.** Position it that way. Do not compare yourself to Zoho feature by feature.

---

## 7. 11-day plan (21 Dec to 31 Dec)

**Days 1–2 (21–22 Dec): data and safety**
1. B8: remove mock-data code paths and the reset endpoint, run `db:blank`, check the user table.
2. B7: confirm backup plan, run one restore drill.
3. B6: add the GitHub Actions workflow and the "database name must contain test" guard.

**Days 3–5 (23–25 Dec): accounts and sessions**
4. B1: forgot-password via one-time token, change-password screen, 10-character minimum.
5. B3: global 401 handler with draft preservation and sliding sessions.
6. B9: lockout per email+IP, admin alert.
7. B5: Sentry on both sides, request IDs, uptime check.

**Days 6–8 (26–28 Dec): the product promise**
8. B4: daily email digest and instant approval emails. Move the cron to hourly if your plan allows.
9. B2: switch attachments to signed uploads or drop the limit to 3 MB with magic-byte checks and per-route JSON limits.

**Days 9–10 (29–30 Dec): polish**
10. Fix the copy bugs (pluralisation, "pipeline pipeline", the two percentages, funnel denominator, role names in the landing preview).
11. Replace every `window.confirm`/`alert` with `ConfirmDialog` and toasts.
12. Add a "Move to stage" menu on pipeline cards so touch and keyboard users are not blocked.
13. Add meta description, Open Graph image and theme colour to `index.html`.

**Day 11 (31 Dec): rehearsal**
14. Fresh deploy to a staging project, run the full e2e suite there, test on a real phone, do a login/logout/expired-session pass with three role accounts, and write the rollback plan.

**Defer to January:** quotes and line items, WhatsApp, forecasting, saved views, SSO/MFA, report builder, component refactors, the landing page redesign.

---

## 8. Launch-day checklist

- [ ] Production database contains no demo rows or `@salescrm.io` users
- [ ] `APP_ORIGIN`, `CRON_SECRET` (32+ chars), `INTEGRATION_ENCRYPTION_KEY`, `REQUIRE_ADMIN_AUTH=true` set; secrets are not in the repo
- [ ] Admin account created and the password stored in a password manager
- [ ] A **second** admin exists so one lost password is not a disaster
- [ ] Backup restore tested once
- [ ] Sentry and uptime monitor receiving data
- [ ] Cron endpoint called successfully with the bearer secret, and the job status visible in Settings
- [ ] Private Storage bucket exists (`crm-attachments`) and an upload of a 3 MB file works on the deployed URL
- [ ] Google OAuth consent screen is published, or users are told they will see an "unverified" warning
- [ ] Password-reset and invitation links work on the production domain over HTTPS
- [ ] Tested on an Android phone and an iPhone

---

## 9. What I could not verify (so you can judge my confidence)

- **I did not run the app against a database.** My sandbox could not download the Prisma engine binaries, so 39 database-backed unit tests could not run here, and I could not click through the real UI. UX findings come from code and your screenshots, not live use.
- **I did not run the Playwright e2e suite.**
- **The Vercel 4.5 MB body-limit claim comes from Vercel's published limits**, not from a test on your deployment. Confirm it on your plan.
- **Backups, Google OAuth verification status and your exact Supabase plan** are outside the repository. I flagged them as things to check, not as confirmed failures.
- **Accessibility contrast and keyboard behaviour** need a real audit with axe and a screen reader.
- I judged "no email sending" and "no password reset" from a code search. If those live in another repository or a service you have not committed, ignore those two blockers.

*Verified by me: ESLint passes with no output; `vite build` succeeds; 10 unit test files (57 tests) pass; the findings in Sections 1–5 were each located in specific files named above.*
