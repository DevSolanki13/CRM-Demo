---
title: CRM workflow implementation plan
date: 2026-11-17
type: implementation-plan
artifact_contract: ce-unified-plan/v1
artifact_readiness: implementation-planned
---

# CRM workflow implementation plan

## Goal Capsule

Implement the agreed CRM workflow in [the product review](../crm-product-flow-and-ux-review.md), preserving customer data and keeping email private. Use the unchecked boxes as a live progress record: check an item only after its work and stated verification are complete. This is a plan; no implementation or migration has run.

**Outcome:** one Lead through the sales journey, clear tasks and recurring purchases, protected personal Gmail, reliable reports, and a consistent UI designed after the functionality is agreed.

**Sequence:** read-only inventory → independent quick wins → early email-privacy containment → single-Lead migration → dependent workflow features from smaller to larger → UI after its separate discussion → final verification. Security and data-safety prerequisites stay early even though they take more effort. The order below uses existing U-IDs; a quick-win slice does not complete its whole unit.

**Scope:** confirmed product rules in the review are binding. Recommendations in the review, including saved views and onboarding checklist, remain proposals unless explicitly accepted. Authentication redesign, a Deals tab, lead-to-deal conversion, shared mailboxes, and an in-CRM inbox are out of scope.

## Product Contract

- R1. One record remains a Lead throughout the pipeline. Remove separate editable Lead Status, Deal conversion and Deals navigation; derive follow-up and approval indicators from actual state.
- R2. Preserve existing Lead/Deal identities, relationships, outcomes, purchases, notes, attachments, tasks, approvals and history through a reconciled, auditable migration. Surface ambiguous conflicts; never guess or drop records.
- R3. Require Lead title, Contact, Company and source; owner is optional. Contact needs a name and email or phone; Company needs only a name. Contact-to-Company linking is optional and singular. Suggest duplicates and let users decide; never silently merge.
- R4. Positive checklist answers advance the Lead; other answers require Manager/Admin approval. Rejection creates an assigned follow-up; an Admin override requires an audited reason. Notify the current Lead owner, open-task assignees and current reviewer immediately in-app and by email.
- R5. Tasks need a due date while open; completed activities do not. Provide a 10-second Undo, later reopening from Completed, and completion/reopening history. Archived Leads and their open tasks leave active queues; restore their tasks when restoring the Lead.
- R6. Closed Lost archives; Closed Won leaves the active pipeline, offers optional recurring setup and archives after 30 days if not recurring. User chooses weekly/monthly/quarterly/yearly/custom recurrence and next expected date. Preserve the won outcome and record each cycle, postpone and purchase on the same Lead.
- R7. Admin can permanently delete a Lead and its Lead-specific history after confirmation; shared Contacts and Companies remain. Provide ordinary Lead import with preview, mapping, explicit duplicate choices and row-level results.
- R8. Each user sends through their own connected Gmail only. Mailbox metadata and alerts are private even from Admins/Managers; read and reply in Gmail. Teammate mail alerts the recipient even without a customer match; external mail alerts only for a unique match owned by that recipient.
- R9. Provide monthly, quarterly, yearly and custom reporting, including historical stage distribution based on stage-change history; retain closed records in reports. Do not imply historical accuracy where source events do not exist.
- R10. Guided creation explains required versus optional fields. Major visual redesign, saved-view UX and the first-use checklist await UI discussion.

## Planning Contract

### Recommended implementation order — quick wins first

Effort labels are relative planning estimates, not time promises. Work in this order, preserving the dependencies in each unit. Complete each quick slice before starting the next; do not mark its parent unit complete until every checkbox under that unit is done.

| Order | Work | Relative effort | Why this order |
|---|---|---|---|
| 0 | U1 inventory and migration/privacy rehearsal | Small prerequisite | Read-only inventory confirms migration facts and identifies unsafe email paths before code or data changes. Stop migration work on unresolved data conflicts. |
| 1 | U3 quick slice: Contact–Company optional link, remove silent default, Contact/Company minimum validation | Small | Uses the existing nullable Contact–Company relationship and can ship without waiting for Lead/Deal migration. |
| 2 | U5 quick slice: open-task due-date validation, 10-second Undo, reopen from Completed, history | Small–medium | General task behavior can be implemented against the current Task model; keep Lead archive/restore work for after U2. |
| 3 | U8 mailbox privacy containment | Large, security-priority gate | Address existing shared email metadata before adding any Gmail sending/alerts; do not postpone this for effort ordering. |
| 4 | U2 single-Lead model and data migration | Extra large | This is the main dependency for Lead-facing workflow, report and import changes. Rehearse and reconcile before cutover. |
| 5 | U3 remaining Lead creation/linking and duplicate suggestions | Medium | Completes the Lead-side contract after the canonical Lead data model exists. |
| 6 | U4 stage gates, approvals, notifications' recipient rules and audit | Medium–large | Depends on the canonical Lead and creation/linking behavior. |
| 7 | U5 remaining Lead task archive/restore and permanent deletion | Medium | Lead lifecycle operations depend on the migrated Lead model and task relations. |
| 8 | U7 ordinary Lead import | Medium | Reuses the completed Lead validation and duplicate-linking rules. |
| 9 | U6 closed outcomes, recurring cycles and system notifications | Large | Depends on stage/approval and task lifecycle behavior; includes durable scheduling and retry handling. |
| 10 | U10 historical pipeline and reports | Large | Requires stage history and final outcome/cycle behavior before as-of results can be trusted. |
| 11 | U9 Gmail compose and owner alerts | Large | Starts only after U8 privacy isolation and U6 notification delivery are in place. External OAuth setup may add wait time. |
| 12 | U11 UI direction and implementation | Separate, deferred | Begin after the user discusses and selects the visual direction; functional quick wins may use current patterns meanwhile. |
| 13 | U12 release, reliability and handoff | Final gate | Run focused checks, migration reconciliation, full verification and release review after the relevant units are complete. |

**Dependency note:** U3 and U5 are intentionally split into early, independent slices and later Lead-dependent slices. U-IDs remain stable for tracking; the order table governs execution. If inventory reveals a data/privacy risk, resolve that gate before continuing even when it delays a quicker feature.

### Evidence and decisions

- `prisma/schema.prisma` defines separate Lead and Deal records, nullable `Contact.companyId`, recurring cycles and Lead history. `backend/services/dealService.js` and `backend/services/reportService.js` currently use Deal; `backend/services/approvalExecutionService.js` performs approval work transactionally.
- `backend/services/leadService.js` already contains an archived-Lead admin deletion path and related cleanup; examine its restrictions and database triggers before changing deletion. `backend/integrations/communicationSync.js` reads Gmail metadata; trace and protect all existing shared Activity read paths before releasing private mail features.
- KTD1. Use an additive, staged migration and compatibility period, with an inventory, repeatable dry run, reconciliation and a tested restore procedure. Cut over all writers and readers coherently before retiring Deal storage. Do not run migration against production until the operator has reviewed conflicts and a recoverable backup.
- KTD2. Retain immutable stage transition events for new changes. Backfill only events that can be evidenced; label historical views before the reliable coverage date as incomplete rather than fabricating snapshots. An as-of snapshot uses the selected period end; sales metrics use close/purchase event dates.
- KTD3. Keep mailbox-owner-private metadata and authorization separate from shared CRM activity. Existing email metadata must be isolated or removed safely before feature rollout, and every list, search, export, cache and notification path must enforce mailbox ownership server-side.
- KTD4. Use durable, idempotent notification delivery and automation state. CRM system email notifications are service notifications; they must not send using another user's personal Gmail or reveal private mailbox content.
- KTD5. Where existing data violates newly required fields, inventory and provide a repair path; preserve legacy data without invented Contact, Company, source, due date or historical events. Enforce new validation on new writes, with an explicit compatibility strategy for edits.

### Dependencies and rollout

U1 establishes a reproducible inventory and privacy baseline. U2 supplies the single-record migration needed by U3–U7 and U10. U4 and U6 depend on U3's transition contract. U8 privacy containment may proceed alongside U1 but must precede exposing Gmail changes. U9 depends on U8 and notification infrastructure from U6. U11 requires a separately agreed UI direction; functional screens may receive minimal changes needed to operate before then. U12 closes each release slice and the overall rollout.

### Risks and execution decisions

- Multiple Deals per Lead, Deal-only rows, ambiguous ownership, incomplete Contact/Company links and `Restrict` references need inventory and explicit reconciliation. A migration dry run must fail safely with a report for unresolved conflicts; it must not silently consolidate distinct purchases.
- Existing closed Leads, old stage events and tasks without due dates require a reviewed backfill/repair policy based on actual data. Snapshot correctness and financial report totals must be reconciled against baseline exports.
- The user-selected custom interval needs a clear unit and calendar behavior chosen during implementation design; monthly dates at month end, time zones, retries and daylight-saving boundaries need deterministic tests.
- Email retention duration, Google production verification and sending-service configuration are operational prerequisites to release, not permission to widen mailbox access. Disable or contain unsafe old sync until data isolation is complete.
- Archived Leads becoming recurring after the 30-day period, permission to restore, and task restoration in the presence of later edits require a safe implementation design consistent with the confirmed rules; do not silently lose or duplicate tasks.

### Skill use

Skills below are chosen from the local catalog by their descriptions; executors must read the relevant `SKILL.md` before applying one. Use `ce-work` for the implementation, without automatic commits or deployment unless separately requested. The task lists assign focused skills rather than every installed skill. UI exploration may require access to 21st services; use project patterns if unavailable. Do not publish a theme using `21st-design-sync`.

## Implementation Units

### U1. Inventory, privacy containment and migration rehearsal

**Depends on:** none. **Skills:** `database-migration`, `backend-security-coder`, `ce-work`.

- [ ] Inventory actual Lead/Deal relationships, Deal-only and multi-Deal Leads, tasks, approvals, history, attachments, stage changes, orphan references and invalid required fields using a safe read-only process. Capture counts and conflict categories without exposing customer data in logs.
- [ ] Inventory existing synced Gmail metadata and all authorized read/export/search/cache paths. Design containment for shared Activity records and the current sync before adding sending.
- [ ] Specify backup, dry run, reconciliation, rollback and restore rehearsal on a sanitized isolated database; check database triggers and `onDelete: Restrict` constraints.
- **Files:** `prisma/schema.prisma`, `prisma/migrations/`, `backend/scripts/databasePreflight.js`, `backend/scripts/inventoryCustomerData.js`, `backend/services/leadService.js`, `backend/integrations/communicationSync.js`.
- **Verification:** Extend `tests/customerIntegrity.test.js`, `tests/referenceReconciliation.test.js`, `tests/communicationSync.test.js`; prove dry run is non-mutating, conflicts are surfaced, and counts and restored data reconcile.

### U2. Single Lead model and data migration

**Depends on:** U1. **Skills:** `database-design`, `database-migration`, `api-contract-testing`.

- [ ] Add Lead pipeline/value/outcome fields and stage-change history. Map linked Deal data, preserve Deal-only Leads and repeat purchase history; preserve references and identifiers with an explicit mapping ledger.
- [ ] Build a repeatable transactional/batched migration with conflict report, referential integrity checks, recovery plan and documented cutover. Preserve shared customer records and attachments; defer ambiguous mappings to review.
- [ ] Switch backend reads/writes, permissions, dashboards, exports and clients coherently; retire conversion and Deal paths only when all dependencies and migrated records reconcile. Remove separate Lead Status and support derived task/approval indicators.
- **Files:** `prisma/schema.prisma`, `prisma/migrations/`, `backend/services/leadService.js`, `backend/services/dealService.js`, `backend/services/paginatedRecords.js`, `shared/accessPolicy.js`, `frontend/App.jsx`, `frontend/components/LeadsView.jsx`, `frontend/components/PipelineView.jsx`.
- **Verification:** Extend `tests/customerIntegrity.test.js`, `tests/referenceReconciliation.test.js`, `tests/transitionAtomicity.test.js`, `tests/leadJourney.test.js`, `tests/leadRoutes.test.js`; cover multi-Deal, Deal-only, duplicate execution, failed migration, history/attachment preservation, permissions and rollback reconciliation.

### U3. Creation, customer links and duplicate suggestions

**Depends on:** Contact–Company linking and Contact/Company validation are independent of U2 and are the quick-win slice. Lead creation/linking and duplicate suggestions depend on U2. **Skills:** `frontend-data-contracts`, `api-contract-testing`.

- [ ] **Quick win:** require only Company name; require Contact name plus email or phone. Keep Company association optional and remove the silent first-company default; verify Company contact lists update when a Contact is linked or unlinked.
- [ ] **After U2:** enforce Lead title, linked Contact, linked Company and source on new writes; allow Unknown / Other and optional owner. Provide a repair path for legacy incomplete records.
- [ ] **After U2:** support link-existing/create-new for Lead Contact and Company. Suggest normalized email and company domain/name matches with explicit user choice; never silently merge.
- [ ] Add the agreed required/optional/add-later explanations and recoverable validation to creation flows; use current UI patterns until U11.
- **Files:** `backend/middleware/validation.js`, `backend/services/leadService.js`, `backend/services/contactService.js`, `backend/services/companyService.js`, `frontend/components/LeadsView.jsx`, `frontend/components/ContactsView.jsx`, `frontend/components/CompaniesView.jsx`.
- **Verification:** Extend `tests/validation.test.js`, `tests/customerIntegrity.test.js`, `e2e/lead-journey.spec.js`; test missing fields, email-or-phone, optional link, duplicate choice, owner unset, and old incomplete records.

### U4. Stage gates, approvals and audit

**Depends on:** U2–U3. **Skills:** `backend-security-coder`, `api-contract-testing`.

- [ ] Move stage/checklist and approval logic onto Lead. Atomically advance on all positive answers; hold otherwise for Manager/Admin review. Approval advances; rejection records reason and creates an assigned, team-visible follow-up with a due date.
- [ ] Restrict Admin override server-side, require a reason and retain actor, old/new stage and timestamp. Add optimistic concurrency protection and durable transition history.
- **Files:** `backend/services/approvalPolicy.js`, `backend/services/approvalExecutionService.js`, `backend/services/leadService.js`, `shared/accessPolicy.js`, `frontend/components/LeadJourneyView.jsx`, `frontend/components/PipelineView.jsx`.
- **Verification:** Extend `tests/approvalPolicy.test.js`, `tests/approvalExecution.test.js`, `tests/stageTransition.test.js`, `tests/transitionAtomicity.test.js`; cover authorization, concurrent requests, rollback, rejection and override audit.

### U5. Tasks, archive, restore and deletion

**Depends on:** Open-task due-date validation, Undo and reopen are independent of U2 and are the quick-win slice. Lead archive/restore/delete behavior depends on U2. **Skills:** `frontend-optimistic-mutations`, `backend-security-coder`.

- [ ] **Quick win:** require a due date for every open task; completed activity logs do not need one. Enforce the rule at the server boundary.
- [ ] **Quick win:** implement the 10-second Undo, later reopen from Completed, and durable completion/reopen history with safe concurrent updates.
- [ ] **After U2:** archive open tasks with the Lead and restore only tasks archived for that reason; remove stale dashboard rows and refresh affected counts.
- [ ] **After U2:** ensure only Admin can permanently delete with confirmation; remove Lead-specific records/history and protect shared Contacts/Companies. Reconcile current archived-only deletion rule and database triggers with the chosen flow.
- **Files:** `backend/services/taskService.js`, `backend/services/leadService.js`, `frontend/components/TasksView.jsx`, `frontend/components/DashboardView.jsx`, `frontend/components/ArchivedLeadsPanel.jsx`, `prisma/migrations/202611140002_admin_archived_lead_deletion/migration.sql` (inspect; create a new migration for changes).
- **Verification:** Extend `tests/taskService.test.js`, `tests/workflowEdgeCases.test.js`, `tests/customerIntegrity.test.js`, `e2e/workflow-paths.spec.js`; cover Undo expiry, later reopen, concurrent completion, restore, Admin/non-Admin deletion and shared records.

### U6. Closed outcomes, recurrence and notifications

**Depends on:** U2, U4–U5. **Skills:** `backend-patterns`, `observability-and-instrumentation`.

- [ ] Remove closed Leads from the active pipeline; archive Closed Lost immediately and schedule non-recurring Closed Won archival 30 days after close. Make scheduled processing repeatable and recoverable after downtime.
- [ ] Let users explicitly enable recurrence and set interval and next date. Preserve Closed Won and cycle history; implement postpone, not buying and purchase outcomes without creating new sales records.
- [ ] Determine current team at the event and enqueue one in-app and one immediate system email per eligible recipient; implement retry, deduplication and delivery health without using another person's Gmail.
- **Files:** `backend/services/leadRecurrenceService.js`, `backend/services/recurringFollowUpService.js`, `backend/services/automationScheduler.js`, `backend/services/automationWorker.js`, `shared/leadRecurrence.js`, `frontend/components/RecurringCycleDialog.jsx`, `frontend/components/RecurringLeadsPanel.jsx`.
- **Verification:** Extend `tests/leadRecurrence.test.js`, `tests/leadRecurrencePersistence.test.js`, `tests/recurringLeadAccountability.test.js`, `tests/automationScheduler.test.js`, `e2e/recurring-leads.spec.js`; verify 30-day boundary, custom intervals, postponement, retries, deduplication and recipients.

### U7. Lead import

**Depends on:** U2–U3. **Skills:** `api-contract-testing`, `frontend-data-contracts`.

- [ ] Add ordinary Lead file import with preview, field mapping, validation, duplicate Contact/Company suggestions, explicit link/create decisions, partial results and downloadable row-level errors. Preserve recurring import behavior.
- [ ] Make retries safe and enforce the same authorization and required fields as interactive creation. Define supported formats and size limits based on existing infrastructure.
- **Files:** `frontend/components/ImportExportModal.jsx`, `frontend/components/RecurringLeadImportModal.jsx`, `frontend/utils/recurringLeadWorkbook.js`, `backend/services/leadService.js`, `backend/middleware/validation.js`.
- **Verification:** Extend `tests/recurringLeadImport.test.js` and add focused Lead import coverage; exercise invalid columns, ambiguous matches, partial failures, retries and permission denial.

### U8. Private mailbox isolation

**Depends on:** U1. **Skills:** `backend-security-coder`, `api-contract-testing`.

- [ ] Store or strictly isolate mail metadata per mailbox owner and migrate/contain previously synced shared Activity entries; cover timelines, activity APIs, state, search, exports, notifications and caches, including Admin/Manager reads.
- [ ] Ensure incoming alert matching follows R8, rejects ambiguous external matches and deduplicates provider events. Never persist bodies; limit metadata and access, record retention/configuration choices.
- **Files:** `backend/integrations/communicationSync.js`, `backend/services/timelineService.js`, `backend/services/paginatedRecords.js`, `shared/accessPolicy.js`, `prisma/schema.prisma`, `backend/routes/integrationRoutes.js`.
- **Verification:** Extend `tests/communicationSync.test.js`, `tests/timelineService.test.js`, `tests/productionSecurity.test.js`; test two users plus Manager/Admin across every read/export path and legacy entries.

### U9. Gmail compose and owner alerts

**Depends on:** U8 and U6 notification infrastructure. **Skills:** `api-integration`, `backend-security-coder`.

- [ ] Implement sending only through the authenticated user's own Google connection; validate recipients, handle token expiry/reconnect and provider failures, and prevent duplicate sends on retries. Do not store message bodies in CRM.
- [ ] Deliver private received-mail alerts with sender, subject, time and Gmail link; keep reading/replying in Gmail. Ensure teammate matching and uniquely matched owner-owned external contacts work without exposing data to coworkers.
- [ ] Document OAuth send scope, configuration, consent and production verification requirements; gate release on operational setup and privacy review.
- **Files:** `backend/integrations/googleConnection.js`, `backend/integrations/communicationSync.js`, `backend/integrations/tokenEncryption.js`, `backend/routes/integrationRoutes.js`, `frontend/components/ConnectionsView.jsx`, `.env.example`.
- **Verification:** Extend `tests/communicationSync.test.js`, `tests/tokenEncryption.test.js`, `tests/productionSecurity.test.js`; test cross-user sending denial, metadata privacy, reconnect, idempotency, alerts and failure paths with mocked providers.

### U10. Historical pipeline and reports

**Depends on:** U2 and U6. **Skills:** `database-design`, `performance-profiling`.

- [ ] Build as-of pipeline snapshots from stage events and outcome/purchase reporting by event date. Offer month, quarter, year and custom periods, record drill-down and clear metric definitions.
- [ ] Reconcile migrated totals, exclude archived status only where appropriate, and show incomplete history coverage before the reliable event date. Never reset or delete wins monthly.
- **Files:** `backend/services/reportService.js`, `frontend/utils/reportMetrics.js`, `frontend/components/ReportsView.jsx`, `backend/services/paginatedRecords.js`.
- **Verification:** Extend `tests/reportService.test.js`, `tests/reportMetrics.test.js`, `e2e/report-settings.spec.js`; cover period boundaries, stage changes after period end, archived wins, repeated purchases and incomplete historical data.

### U11. UI direction and implementation after discussion

**Depends on:** product behavior agreed; visual direction requires later user discussion. **Skills:** `21st-ui-explore`, `impeccable`, `21st-ui-build`, `21st-ui-review`, `accessibility-audit`.

- [ ] Review current screens and user-provided HubSpot inspiration. Create mockups for agreed pages before selecting a direction; maintain Lead-first navigation and exclude the Deals tab. Record the chosen direction in the product review.
- [ ] Decide deferred items with the user: first-use checklist, saved views, filter and bulk-action presentation. Reconcile `mockups/crm-product-flow-concept.html` with the one-Lead rule; mockups remain ignored by Git as requested.
- [ ] Implement the chosen design using shared components and accessible states, including loading skeletons matching lists, keyboard/focus behavior, responsive layouts, errors, empty states and guided creation. Keep existing required functionality usable throughout.
- **Files:** `frontend/components/LeadsView.jsx`, `frontend/components/LeadJourneyView.jsx`, `frontend/components/TasksView.jsx`, `frontend/components/ReportsView.jsx`, `frontend/components/skeletons/`, `frontend/index.css`; confirm actual target files during design.
- **Verification:** Extend focused existing browser scenarios such as `e2e/leads-sections.spec.js`, `e2e/mobile-responsive.spec.js`, `e2e/loading.spec.js`; inspect desktop/mobile, keyboard, loading, errors, privacy and real data states.

### U12. Release, reliability and handoff

**Depends on:** relevant units above. **Skills:** `ce-code-review`, `ce-test-browser`, `observability-and-instrumentation`, `performance-profiling`.

- [ ] Measure list/report query and rendering performance using representative safe data; inspect indexes only against measured queries. Check cache invalidation and user isolation after mutations.
- [ ] Verify automation health, retries, delivery status and database-outage recovery without flooding logs or exposing private data. Review migration reconciliation and restore rehearsal before rollout.
- [ ] Update operational documentation and user-facing test steps; run the checks in the verification contract. Review the final diff, document any remaining blockers and preserve work already in progress in the repository.
- [ ] Deploy, commit or push only when explicitly authorized; capture release approval and migration conflict resolution before production data changes.
- **Files:** `backend/services/automationWorker.js`, `backend/services/automationScheduler.js`, `frontend/api/recordsCache.js`, `docs/recurring-leads.md`, `README.md`, `package.json`.

## Verification Contract

| Area | Planned check | Success signal |
|---|---|---|
| Each backend unit | Focused Vitest files listed above (`npx vitest run <files>`) | Permission, validation, failure and concurrency scenarios pass |
| Migration | Dry run and restore rehearsal on isolated data | Counts, relationships, ownership, outcomes and history reconcile; conflicts reported |
| Privacy | Multi-user automated and API read-path checks | Mailbox metadata visible only to owner, including against Admin/Manager |
| Browser | Focused Playwright specs listed above | Agreed flows work in desktop/mobile and keyboard usage |
| Integration | `npm run lint`, `npm test`, `npm run build` | All pass in configured environment; failures documented and addressed |
| Automation | Repeated events and simulated downtime | No duplicate sends/cycles; retries and recovery visible |
| Reports | Fixed-date fixtures and comparison to baseline | Correct as-of stage and event-date totals; incomplete history disclosed |

No tests were run while writing this plan. Production database, OAuth credentials and live sending must never be used as test fixtures. Test records should use isolated fixtures and be cleaned up automatically.

## Definition of Done

- [ ] U1–U10 and applicable U12 items completed with their verification; open decisions and dependencies are explicitly resolved or deferred with user agreement.
- [ ] Migration rehearsal, reconciliation, backup and restore evidence exist; no unresolved data conflicts are silently migrated.
- [ ] Email privacy is enforced on all server read paths and pre-existing shared metadata is addressed.
- [ ] Agreed workflows, alerts, reports and recurrence meet R1–R10; no separate Deal conversion remains in the product.
- [ ] UI direction and U11 completed only after its separate discussion; or explicitly tracked as deferred for a functional-only release.
- [ ] Relevant automated checks pass, manual steps and operational prerequisites are documented, and production rollout is separately authorized.
