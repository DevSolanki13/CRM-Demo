# CRM execution order (fastest to slowest)

**Companion to `PLAN.md` (the CRM workflow implementation plan).** Read PLAN.md first for requirements (R1-R10), decisions (KTD1-5) and per-unit file lists and tests. This file only says **what order to work in and how**. If the two conflict, PLAN.md's Product Contract wins; this file wins on ordering.

## Ground rules (apply to every phase)

1. **Minimal diff.** Touch only files required by the current item. Prefer the Files listed in PLAN.md. No refactors, renames, reformatting, dependency additions or "cleanups" of unrelated code. Match existing patterns.
2. **Do one item at a time.** Implement, run only that item's listed tests (`npx vitest run <files>`), fix, then tick its checkbox in PLAN.md (only when work and verification are done), then move on.
3. **Never** run migrations or scripts against a real/production database. Use a local or sanitized test DB. Never delete or guess at ambiguous data; report it.
4. **No commits, pushes or deploys.** Do not touch `.env` or secrets.
5. Do not weaken or rewrite failing tests just to pass. If a test fails for a real reason, fix the code or tell me.
6. Ambiguity: pick the simplest option consistent with R1-R10, log it in `NOTES.md` (one line), continue. Ask me only if there is risk of data loss.
7. Phases 1-2 work on the **current schema** (separate Lead/Deal). Keep new code in small, isolated functions and note in `NOTES.md` anything that Phase 4's Lead/Deal merge will need to adapt.
8. Skills: use the ones PLAN.md names only when they help; read the SKILL.md first. Skip any that do not apply.
9. At the end of each phase, stop and print a short summary (done / partial / test results / decisions). Wait for me to say "continue" before starting the next phase.

---

## Phase 1: Quick wins (about 2-3 hours, low risk)

Each item is small and independent of the migration. Do them in this order.

| # | Item | PLAN ref | Est. |
|---|---|---|---|
| 1.1 | Read-only inventory script: counts of Lead/Deal links, Deal-only and multi-Deal Leads, orphans, tasks without due dates, invalid required fields, synced Gmail metadata. No customer data in logs. | U1 | 20 min |
| 1.2 | Contain current Gmail sync: ensure synced email metadata is not readable by other users, including Admin/Manager, on any timeline/activity/search/export path. Disable or hide old shared email Activity entries instead of deleting. | U1/U8 | 30 min |
| 1.3 | Open tasks require a due date (server + client). Completed activities do not. Legacy tasks without a due date stay readable. | U5 | 15 min |
| 1.4 | 10-second Undo after completing a task, reopen from Completed later, record completion/reopen history. | U5 | 30 min |
| 1.5 | Archiving a Lead archives its open tasks. Restoring the Lead restores only the tasks archived for that reason. | U5 | 25 min |
| 1.6 | Remove stale dashboard rows and refresh counts after archive. | U5 | 10 min |
| 1.7 | Admin-only permanent Lead delete with confirmation. Lead-specific records and history go; shared Contacts/Companies stay. Check DB triggers and `onDelete: Restrict`. New migration only, do not edit the old one. | U5 | 25 min |
| 1.8 | Creation validation for new writes: Lead title, Contact, Company, source (include "Unknown / Other") required; owner optional. Contact needs name plus email or phone; Company needs a name. Legacy incomplete records stay editable. | U3 | 25 min |
| 1.9 | Remove implicit first-company selection. Contact-to-Company link is optional, singular, and can be linked, changed and unlinked. | U3 | 20 min |
| 1.10 | Duplicate suggestions by normalized email and company domain/name. User chooses link or create. Never auto-merge. | U3 | 25 min |
| 1.11 | Guided-creation help text: required vs optional vs add-later. Use current UI patterns, no redesign. | U3 / R10 | 10 min |
| 1.12 | Reports: month/quarter/year/custom period selectors using existing data. Label them as not historical-stage-accurate yet. | U10 | 20 min |
| 1.13 | Docs and `.env.example` notes for the Gmail send scope, consent and production verification. | U9 | 10 min |

**Phase 1 gate:** run the focused tests for items touched. Print summary. Stop.

---

## Phase 2: Medium items (about 1.5 hours)

| # | Item | PLAN ref | Est. |
|---|---|---|---|
| 2.1 | Checklist/approval flow: all positive answers advance atomically, otherwise hold for Manager/Admin review. Approval advances, rejection records a reason. | U4 | 35 min |
| 2.2 | Rejection creates an assigned, team-visible follow-up task with a due date. | U4 | 20 min |
| 2.3 | Admin override: server-side Admin-only, reason required, audit (actor, old/new stage, timestamp). Optimistic concurrency check. | U4 | 30 min |
| 2.4 | Closed Lost archives the Lead. Closed Won leaves the active pipeline. | U6 | 25 min |

**Phase 2 gate:** run `approvalPolicy`, `approvalExecution`, `stageTransition`, `transitionAtomicity` tests. Print summary. Stop.

---

## Phase 3: Big items (do in this order, one per session if needed)

### 3.1 Single Lead model and data migration (U2), about 1.5-2.5 hours, highest risk

- Before writing the migration: use the Phase 1.1 inventory output and show me the conflict summary. **Wait for my "go".**
- Additive, staged migration: add Lead pipeline/value/outcome fields and stage-change history. Map linked Deal data, preserve Deal-only Leads and repeat purchases. Keep a mapping ledger. Dry run must be non-mutating and report conflicts (multi-Deal, ambiguous ownership, etc.) instead of guessing.
- Switch readers/writers coherently. Remove the editable Lead Status, Deal conversion and Deals navigation only after migrated records reconcile.
- Re-check Phase 1-2 code against the merged model and fix what breaks. Read `NOTES.md` for the adaptation list.

### 3.2 Recurrence and notifications (U6), about 1-1.5 hours

- Closed Won non-recurring archives after 30 days (repeatable, recoverable after downtime).
- Optional recurrence: user picks interval (weekly/monthly/quarterly/yearly/custom) and next date. Preserve the won outcome. Record cycles, postpones and purchases on the same Lead.
- Notifications: one in-app plus one immediate system email per eligible recipient (current owner, open-task assignees, current reviewer). Retry and deduplication. Never send through someone's personal Gmail.

### 3.3 Lead import (U7), about 1 hour

- Preview, field mapping, validation, duplicate suggestions, explicit link/create choices, partial results, downloadable row-level errors. Same permissions and required fields as interactive creation. Safe retries.

### 3.4 Private mailbox isolation and Gmail sending (U8-U9), about 1.5-2 hours

- Per-owner mailbox metadata, legacy shared entries migrated or contained, enforced on every read/search/export/cache path.
- Alert matching per R8. Send only through the user's own Gmail. Never store message bodies. Mocked providers in tests only.

### 3.5 Historical pipeline and reports (U10), about 1-1.5 hours

- As-of stage snapshots from stage events, outcome/purchase reports by event date. Show incomplete-history disclosure before the reliable date. Never reset wins monthly.

### 3.6 Release checks (U12), about 30-45 min

- Run once: `npm run lint`, `npm test`, `npm run build`. Review the final diff. Update docs. Summarize remaining blockers.

### Deferred (do NOT implement)

- **U11 UI redesign**: needs a separate discussion with me first.
- Deals tab, lead-to-deal conversion, shared mailboxes, in-CRM inbox, authentication redesign.

---

## Final report format

After each phase print:
- Items done / partial / skipped
- Tests run and results
- Decisions logged in `NOTES.md`
- Anything that needs my review before the next phase
