# CRM Product Flow, UX Review, and Optimization Roadmap

**Scope:** Product workflow and interface recommendations after the sign-in step. This review compares the CRM repository with visual samples from the two supplied HubSpot tutorials. It does not review authentication, and it does not claim that the live deployment was inspected: a public live URL was not included in the request.

## Executive recommendation

Make the CRM feel like one clear sales journey instead of a set of separate modules. A new user should be able to answer three questions from any page: **Who is the customer? What is happening now? What should I do next?**

Keep the familiar CRM structure seen in the tutorials: searchable records, saved views, a compact table, a visual pipeline, and a record page that brings together ownership, company/contact links, history, and next steps. Build on this CRM’s distinctive strengths—stage qualification, approvals, follow-up queues, and recurring revenue—while using everyday language and showing advanced controls only when they are useful.

The recommended primary journey is:

> Add or import a Lead with its required customer details → assign an owner now or later → record outreach → advance the same Lead through pipeline stages → close it as won or lost → record repeat purchases in that Lead's history.

Recurring business stays on the same Lead: **record the expected repeat date → review the account → append the purchase/review to its history → schedule the following review.** The user chooses the recurrence frequency and next expected date. If the customer needs 10 more days, reschedule the current cycle and follow up then; do not wait for the next normal cycle. Do not reset Closed Won or create another Lead/Deal record for each repeat purchase.

## Confirmed product decisions for implementation

These are the product rules agreed during the CRM workflow discussion. They are the implementation baseline; UI composition is deferred to the later UI discussion.

- **One record, always called Lead:** the Lead remains the one record from creation through every stage and outcome. Do not create a separate Deal record, a Lead-to-Deal conversion step, a Deals tab, or a separate Lead Status field. Use the pipeline stage as the sales-progress source of truth. Follow-up and approval indicators come from their task/approval state.
- **Existing data migration:** keep the Lead's identity, contact, company, and source; move its latest pipeline stage, value, owner/close outcome into the Lead; retain older and repeat purchases in the Lead's history. Deal-only records also need to be preserved as Leads. Report ambiguous conflicts instead of dropping history.
- **Lead creation:** require a Lead name/title, linked Contact, linked Company, and source. Owner assignment can be made or changed later. Include **Unknown / Other** as a valid source so the user does not have to guess.
- **Contact creation:** require a name and at least one way to reach the person: email or phone. Company association, job title, and other details can be added later.
- **Contact–Company link:** optional, with at most one Company per Contact. A Contact can be created without a Company, linked later, or unlinked/changed; linked Contacts appear in the Company record.
- **Archiving a Lead:** archive its unfinished follow-up tasks from active queues as well. Restoring the Lead should restore those tasks, so archived work does not remain as misleading active reminders.
- **Task completion:** show a 10-second **Undo** after a task is completed, and allow users to reopen it later from **Completed**. Keep completion/reopen history so corrections remain traceable.
- **Task due dates:** every open follow-up task requires a due date. Logged activities such as completed calls or meetings do not require a due date unless they create a future task.
- **Permanent Lead deletion:** an Admin can permanently delete a Lead and its Lead-specific history (activities, tasks, approvals, recurring cycles) after a clear confirmation. Shared Contacts and Companies remain. This action cannot be undone.
- **Closed outcomes:** Closed Lost Leads move to Archived. A Closed Won Lead leaves the active pipeline; offer the user an explicit choice to set it up as Recurring. If they do not, retain it in the CRM outside the pipeline for 30 days after its Closed Won date, then archive it.
- **Recurring setup:** when a user chooses Recurring, they set the repeat frequency and next expected purchase date. Offer weekly, monthly, quarterly, yearly, and a custom interval; do not assume a monthly schedule. Keep Closed Won as the recorded sales outcome; each recurring review or purchase is a cycle in the same Lead's history, not a reset of the pipeline stage.
- **Historical reporting:** support month, quarter, year, and custom date ranges. Pipeline reporting should show the stage distribution as of the selected period, while outcome and sales reports use their relevant event dates. Preserve stage-change history so past pipeline views remain accurate; closed Leads stay saved and reportable even when hidden from the active pipeline.
- **Company creation:** require only the company name; industry, website, address, notes, and owner can be added later.
- **Linking and duplicates:** for a Lead, let the user choose an existing Contact and Company or create them. A matching Contact email or Company website/domain/name should suggest the existing record, but the user may intentionally create another. Do not silently merge records.
- **New Lead import:** support importing ordinary New Leads in addition to recurring Leads. Before saving, provide a preview and field mapping, suggest duplicate Contact/Company matches for explicit user choice, validate required data, and report row-level errors and partial success.
- **Stage decisions:** if every checklist answer is positive, advance the Lead automatically. If any answer is not positive, hold the Lead for Manager/Admin approval. Approval advances it; rejection creates a follow-up task.
- **Admin stage override:** allow an Admin to override a blocked stage gate in exceptional cases, but require a reason and retain it in the Lead's audit history.
- **Stage notifications and rejected follow-ups:** notify internal teammates currently working on the Lead, not past activity authors or external customers. Send these CRM updates immediately both in-app and by email. A rejected follow-up is visible to the current Lead team; a Manager/Admin picks one accountable assignee.
- **Private Gmail:** each user sends only through their own connected Gmail account; no one can send as another user. The mailbox owner alone gets alerts. Alert for mail from a CRM teammate even without a customer-record match; alert for customer mail only when it uniquely matches a Contact/Lead owned by that mailbox owner. Show sender, subject, time, and an **Open in Gmail** link; keep the message body and reading/replies in Gmail. These email details must remain private from other users, including Managers/Admins.

**Alert recipient rule:** “current Lead team” means the Lead owner, users assigned to open tasks for it, and the Manager/Admin reviewing the current approval. Stage updates and rejected-task notifications go immediately in-app and by email. Do not notify past activity authors or external customers.

**UI note:** [crm-product-flow-concept.html](../mockups/crm-product-flow-concept.html) still contains a separate Deals area and conversion actions. Reconcile that visual concept after this behavior and data model are implemented; it does not override the confirmed one-Lead product rule.

## Evidence and review method

### Tutorial observations

The recordings were reviewed by sampling representative screen frames in-browser. These observations refer to visible UI only; there was no speech-to-text tool available, so this document does not attribute unverified narration or exact spoken instructions to the presenters.

| Recording and sampled point | Visible pattern | What this CRM can learn |
|---|---|---|
| *HubSpot CRM Tutorial for Beginners 2026 (Step-by-Step) - Metics Media*, about 03:00 | Contacts appear as a searchable, filterable object list with a clear object menu and tabular records. | Give users one predictable list pattern for each core record type; make search, views, and primary actions easy to find. |
| Same recording, about 07:00 | An import-mapping screen maps incoming spreadsheet columns to CRM properties and shows row-level mapping choices. | Preview imports, explain required fields, and report what will be created, skipped, or rejected before committing. |
| Same recording, about 13:00 and 18:00 | A contact record combines identity, activity history, and related company/sales information in a single workspace. | Keep a unified customer history and make links between Lead, Contact, Company, and task visible. |
| *How to set up HubSpot CRM from scratch (complete beginner guide 2026) - Tim Yakubson Unfiltered*, about 15:00 | Property administration is presented as a distinct configuration area. | Keep field configuration in Settings; avoid putting schema decisions in the everyday lead-entry path. |
| Same recording, about 25:00 | Deals are shown in a board organized by pipeline stage. | Keep the board as a fast visual overview, but pair it with a table and accessible stage controls. |
| Same recording, about 40:00 | Workflow templates are presented as starting points for automation. | Offer guided automation recipes with plain-language triggers, outcomes, preview, and pause controls. |

### Repository review

The current code provides Lead records and a Lead journey, a separate Deal model and pipeline view, recurring cycles, Contacts and Companies, tasks/approvals, dashboards, reports, team roles, settings, integrations, and paginated record APIs. The confirmed product rule is that the record is always called a Lead and stays the same record through the pipeline; there is no conversion step or separate Deals tab. The separate internal Deal model is a legacy implementation mismatch to migrate. The most relevant implementation points are [LeadsView.jsx](../frontend/components/LeadsView.jsx), [LeadJourneyView.jsx](../frontend/components/LeadJourneyView.jsx), [PipelineView.jsx](../frontend/components/PipelineView.jsx), [TasksView.jsx](../frontend/components/TasksView.jsx), [ContactsView.jsx](../frontend/components/ContactsView.jsx), [CompaniesView.jsx](../frontend/components/CompaniesView.jsx), [DashboardView.jsx](../frontend/components/DashboardView.jsx), [ReportsView.jsx](../frontend/components/ReportsView.jsx), [Sidebar.jsx](../frontend/components/Sidebar.jsx), [accessPolicy.js](../shared/accessPolicy.js), [paginatedRecords.js](../backend/services/paginatedRecords.js), [contactService.js](../backend/services/contactService.js), [companyService.js](../backend/services/companyService.js), [googleConnection.js](../backend/integrations/googleConnection.js), [communicationSync.js](../backend/integrations/communicationSync.js), and [ConnectionsView.jsx](../frontend/components/ConnectionsView.jsx).

## Guided creation: explain what is needed now and what can wait

The earlier review recommends short forms, contextual help, and a first-use checklist, but it does not spell out a consistent, record-by-record walkthrough during creation. Add that explicitly. Whenever a user creates a lead, contact, company, task, or another CRM record, explain the minimum needed to save it, mark each field **Required**, **Optional**, or **Add later**, and give a short reason or example for unfamiliar fields. Let users save with the essentials and complete optional information from the record page later; do not make them finish a tour or fill every field before they can start work.

Use a small inline progress cue rather than a blocking product tour:

1. **Create the record:** ask only for fields needed to identify it and safely create it.
2. **Add useful details:** show optional fields in a clearly labeled expandable section and state what the detail helps the user do.
3. **Choose the next step:** after save, offer one relevant action, such as link a company, schedule a follow-up, or review the record. Include **Skip for now** and keep the saved record easy to find.

| Record | Required before save (confirmed product rule) | Optional information that can be added later | Helpful next step |
|---|---|---|---|
| Lead | Lead name/title, linked Contact, linked Company, and source (including Unknown / Other) | Owner assignment, notes, value/close details, follow-up and recurrence schedule | Assign an owner or schedule the first follow-up |
| Contact | Contact name and at least one of email or phone | The other contact method, job title, primary company association, owner | Link to a Company or add an activity |
| Company | Company name | Industry, website, address, notes, owner | Link existing Contacts or add the first Contact |
| Task / activity | Open follow-up task: clear title, linked record/context, and due date. Logged activity: activity type and linked record/context. | Notes and outcome details that are not needed to save | Open the linked record after save |

Creation fields and stage requirements are different: a lead should be creatable with its minimum identity, while qualification or a later pipeline stage can ask for additional information at the moment it becomes relevant. The walkthrough must show which later action needs a field and why, so users do not mistake an optional create-form field for a system error. Keep the form usable for keyboard and screen-reader users, retain entered data after validation errors, and show progress without hiding the fields users are completing.

## Recommended user journeys

### 1. Start the workday

1. Open **Dashboard** and see a concise summary of overdue follow-ups, due-today tasks, pending approvals, Leads nearing close, and renewals due.
2. Each number opens the matching filtered queue. Do not make users remember a count and then find it elsewhere.
3. Each queue row identifies the record, company/contact, owner, urgency, and one safe next action.
4. Completing an action updates the row immediately, gives a clear confirmation, and keeps the user in the queue. If a record was deleted or changed by someone else, remove/refresh the stale row and explain what happened without a generic “record not found” toast.

### 2. Add and qualify a lead

1. On **New Leads**, make **Add lead** and **Import leads** the obvious primary actions. Keep search and a few common filters visible; put less-used filters behind a clearly named filter menu.
2. Require the Lead name, a linked Contact, a linked Company, and a source. Owner assignment is optional at creation and can be changed later. Explain why each required item matters beside the field.
3. For Contact and Company, offer **Link existing** or **Create new**. Suggest a matching Contact by normalized email or a matching Company by website/domain/name; let the user choose to link or intentionally create a new record. Do not silently choose a Company or owner.
4. After save, land on the Lead record, not a dead-end confirmation. Show current pipeline stage, owner (if assigned), linked Contact/Company, timeline, and one suggested next step.
5. Qualify with a compact checklist and plain language. The user should know what information is missing and whether a manager’s approval is required before the stage changes.
6. Keep working in the same Lead as it advances. Carry its Contact, Company, owner, notes, activity history, and pipeline stage together; do not create a second record.

The current code allows several fields to be manually labeled as Lead Status and supports creating a separate Deal. Both conflict with the confirmed product rule. Replace the separate status choices with pipeline stage and task/approval indicators; move current Deal fields into the Lead model and migrate existing records/history. A Lead remains a Lead at every stage.

### 3. Progress the same lead through the pipeline

1. The pipeline board and table are views of the same Lead records, with the same filters, permissions, and actions. Keep stage and filters in the URL so links and browser navigation work.
2. Show stage name, value, owner, close date, company/contact, age in stage, and next activity on the Lead. Keep card content short enough to scan.
3. Stage requirements are answered through the qualification checklist. If every answer is positive, advance the Lead automatically and notify the internal users currently working on it. If any answer is not positive, keep the stage unchanged and request Manager/Admin approval.
4. Manager/Admin approval advances the Lead. Rejection keeps the stage unchanged and creates a follow-up task visible to the current Lead team; the reviewer chooses one accountable assignee. Notify the current team, not users who only worked on the Lead in the past, and do not notify external Contacts or Companies.
5. Use pipeline stages for outcomes: **Closed Won** or **Closed Lost**. A lost result requires a reason and optional context; a won result makes the customer follow-up or renewal path clear. Do not use a separate Lead Status value such as Converted or Unqualified to represent stage progress.

### 4. Manage follow-ups and activity

1. Treat Tasks as a queue organized around **Overdue**, **Due today**, **Upcoming**, and **Completed**. Keep approvals as a separate queue because they are a different kind of work.
2. Each open follow-up task must link back to its Lead, Contact, or Company, have a due date, and display the owner and activity context. Logged completed activities can be saved without a due date.
3. Completing a task records the outcome and asks for a next follow-up only when appropriate. Show a 10-second **Undo** and allow later reopening from **Completed**, preserving the task's completion/reopen history.
4. Activity entry should be quick: call, email, meeting, note; outcome; timestamp; next step. Pre-fill the record and owner from the page where the action began.

### 5. Serve recurring customers

Use plain labels and a short explanation near the recurring workflow:

1. **Next expected order** — the date the next purchase may happen.
2. **Review this account** — confirm whether the customer is buying and capture the result.
3. **If the order is delayed:** choose **Postpone / Reschedule**, set the new expected purchase date (for example, 10 days later), and set a follow-up on or before that date. Keep the current cycle open and update its reminders; do not advance to the next monthly cycle.
4. **If the customer will not buy in this cycle:** choose **Not buying this cycle**. Close this cycle, retain it in the Lead's history, and schedule the next cycle using the normal recurrence rule. This does not mean the recurring relationship has ended.
5. **If the purchase is confirmed:** record the purchase against the current cycle, close it, retain it in history, and calculate the next expected cycle using the schedule selected by the user. Do not create a separate Lead/Deal record or reset the Lead's Closed Won stage.
6. **Set the next review date** — make the next cycle visible and assign an owner.

Keep recurrence settings, pause reason, and schedule details available, but move them into an expandable **Schedule** section. A first-time user should not need to understand “update cycle” before they can record a repeat order.

### 6. Review customer history

Use the Contact and Company records as the customer context page. Provide a clear header, primary contact details, owner, associated Leads, open tasks, and a chronological timeline of calls, email alerts, notes, stage changes, and cycle outcomes. Email details in that timeline must remain private to the mailbox owner; other activities can follow CRM record permissions. Let users add an activity from this page without reselecting the customer. The tutorials’ record-history pattern is a useful convention; this CRM’s linked records should be made equally easy to recognize.

### 7. Email from the CRM

**Confirmed behavior:** Each user connects and sends only from their own Gmail account. No user, Manager, or Admin may send mail on another user’s behalf. The CRM composes and sends the message; the mailbox owner reads and replies in Gmail.

1. Notify only the mailbox owner. Incoming email from a CRM teammate triggers an alert even if it does not match a customer record.
2. For external/customer email, alert only if the sender uniquely matches a Contact or Lead owned by that mailbox owner. Do not alert on unrelated or ambiguous external messages.
3. The private alert may show sender, subject, and received time, with an **Open in Gmail** link. Do not display or persist the email body in the CRM.
4. When a stage changes, send an in-app notification to the users currently working on that Lead: the Lead owner, current open-task assignees, and the current Manager/Admin reviewer. Exclude past activity authors and external contacts. If the current-work membership rule changes, update the recipients consistently.

**Privacy requirement:** Synced and sent email details must not be stored as ordinary shared CRM activities. The current sync stores subjects, participants, and Gmail links on Activity records, and the timeline grants Managers/Admins broad activity access. Replace this path with owner-private communication/notification records, or enforce mailbox-owner visibility at the server on every read path (timeline, activity list, state, search, export, and notification APIs)—including for Managers/Admins. Apply the same rule to already-synced email metadata before exposing the feature.

**What the project does today:** The repository already has per-user Google Workspace OAuth and a background Gmail/Calendar metadata sync. It currently stores matching mail as CRM activities and does not provide in-CRM compose/send. The teammate-sender alert is new behavior because unmatched messages are currently skipped. No email body or inbox/thread view is in scope under the confirmed behavior.

**Project setup already present:** `.env.example` documents `APP_ORIGIN`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `INTEGRATION_ENCRYPTION_KEY`. The project needs a Google Cloud project with Gmail API and Calendar API enabled, an OAuth consent screen and Web OAuth client, and the exact redirect URI `${APP_ORIGIN}/api/integrations/google/callback`. Keep the OAuth secret and encryption key server-side. The encryption key must remain stable or existing saved tokens can no longer be decrypted. The user then connects their own account from **Your connections** and grants the requested access. The automation worker must be running for periodic sync; local `npm run dev` starts it, and production needs an equivalent continuously scheduled worker/automation cycle.

**Setup still needed:** Add the least-privilege Gmail send permission (`https://www.googleapis.com/auth/gmail.send`) and a backend send operation using Gmail `users.messages.send`; Gmail expects an RFC 2822 message encoded as base64URL. The existing read-only Gmail access is sufficient for metadata alerts and Gmail links; do not request message-body access because reading and replying stay in Gmail. `gmail.send` is a sensitive scope; production OAuth may require Google verification depending on the app and applicable exception. Keep consent-screen publishing, a privacy policy, clear data-use/retention language, and secure server-side token handling in the release checklist. Use Google’s [Gmail send guide](https://developers.google.com/workspace/gmail/api/guides/sending), [send endpoint reference](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/send), and [scope classifications](https://developers.google.com/workspace/gmail/api/auth/scopes) when implementing.

Do not treat email as a shared SMTP setting: this project is structured around per-user Google OAuth. If Microsoft 365/Outlook is needed later, implement a separate provider connection; never reuse Google tokens or a shared mailbox password.

### 8. Measure and manage the team

Managers should be able to move from a result in Reports to the Leads and activities behind it. Show metric definitions, month/quarter/year/custom date range, pipeline, and owner filters; allow drill-down from a count to the underlying records. Historical pipeline views should show stage distribution as of the selected period using retained stage-change history. Keep Admin-only configuration—users, stages, automation, retention and deletion—under Settings. Do not mix team administration with the daily sales queue.

## Proposed navigation and page hierarchy

Keep the current main modules, but make the labels and relationships consistent:

| Navigation area | Main job | Key views/actions |
|---|---|---|
| Dashboard | Decide what needs attention | Overdue, due today, approvals, closing soon, renewals |
| Leads | Capture and progress every Lead | New Leads, Recurring, Archived; pipeline stages, table/board, search, views, filters, add/import |
| Contacts | Work with people | Contact list, contact profile, activity and linked records |
| Companies | Work with customer accounts | Company list, account profile, contacts, Leads, history |
| Tasks | Complete next actions | Follow-ups and approvals, grouped by urgency |
| Reports | Understand performance | Revenue, stage progress, win rate, forecast, renewals, drill-down |
| Settings | Configure the workspace | Team, pipeline, fields, automation, integrations, data controls |

The product direction is one record called **Lead** from capture through closure. The pipeline is a view of Leads, not a separate object or conversion step; there is no Deals tab. UI design is deferred for discussion, but data and backend work must follow this single-Lead rule. The current mockup still shows a Deals area and conversion action and must be reconciled in the later UI phase.

## Current state and recommended changes

### Leads and list experience

**Already present:** New/Recurring/Archived sections, a list/board switch, URL-backed search and filters, pagination, recurring import, and admin archive/delete controls. The code still has separate Lead and Deal records, a conversion action, and a Lead Status field; remove these legacy paths as the single-Lead model is implemented. Lead/contact/company creation does not yet follow the confirmed required-field rules or provide the required/optional/add-later walkthrough.

**Improve next:** Add saved views such as **New this week**, **Unassigned**, **Needs follow-up**, and **Recently updated**; show active filter chips with one-click clear; provide a high-quality no-results state with reset action; and make bulk actions report per-record success/failure. The confirmed New Lead import should support preview, field mapping, duplicate detection, validation, and a downloadable row-level error report.

### Record relationships

Lead creation must reference linked Contact and Company records rather than keeping only copied names. Let users choose an existing record or create one inline. Contact duplicate checks use normalized email as a suggestion, not a hard block; Company duplicate suggestions use website/domain and normalized name. The user chooses whether to link the suggested record or intentionally create another. Contact creation allows an optional primary Company association; do not silently default to the first Company. The individual Contact details must let the user add or change that association, and Company details must list and link back to its associated Contacts. Preserve the existing one-primary-Company-per-Contact relationship unless a later product decision requires multiple companies.

### Pipeline and qualification

**Already present:** Pipeline stages, transition criteria, stage-gate approvals, lost reasons, board navigation, and recurring/rebuy behavior are implemented against Deal records. These capabilities need to operate on the single Lead record.

**Confirmed workflow:** all positive checklist answers advance the Lead automatically. If any answer is not positive, hold the current stage for Manager/Admin approval. Approval advances the Lead; rejection creates a follow-up task. The task is visible to current Lead collaborators, and the Manager/Admin selects one accountable assignee.

**Improve next:** Teach the stage sequence with a short “what this stage means / what to do next” hint. Explain blocked transitions in the current context and show approval ownership/status. Record approval/rejection reasons, and require an audit reason for any Admin stage override. The Lead Status dropdown is removed; stage is the progress indicator, while follow-up and pending approval are shown from their task/approval state. The board and table must represent the same Lead records.

### Tasks, dashboard, and record-not-found recovery

**Already present:** Follow-up and approval queues, recurring cycle actions, a prioritized dashboard queue, and backend queues grouped by urgency/type.

**Improve next:** Treat stale-row actions as an expected concurrency case. If another user archives/deletes/completes a record, refresh the affected queue and show a calm message such as “This item was already updated, so it was removed from your list.” Do not surface raw HTTP or database errors. Keep task completion and undo behavior consistent across Dashboard and Tasks.

### Recurring and archive semantics

The CRM has recurring schedules, review outcomes, recurring imports, and admin archive/delete paths. Use **Archive** for reversible removal from active work and **Delete permanently** only for a deliberate irreversible action. Explain linked-history constraints before deletion and direct the Admin to the relevant records/actions. Archiving a Lead also removes its unfinished tasks from active queues; restoring the Lead restores those tasks. Closed Lost Leads are archived. Closed Won Leads leave the active pipeline and can be explicitly set up as Recurring; if not, archive them after 30 days while retaining their data for reports.

### First-use learning and confidence

**Deferred to the later UI discussion:** decide whether to add a lightweight, dismissible checklist for an empty/new workspace (add/import customers, assign owners, review the pipeline, create a first follow-up, invite the team). If included, use real labels and links to relevant screens; do not force a modal tour. Contextual help, checklist layout, and demo-data presentation are also UI decisions for that phase.

Pair that workspace checklist with the guided create flow above. The checklist teaches the overall path; each record form teaches only its own required fields and what can wait. Do not make users restart the walkthrough each time they add a record, and let them reopen field help when they need it.

## UI and UX standards

- Keep one clear page title, one primary action, and a visible result count on each object list.
- Use the same table, filter, pagination, empty-state, and bulk-action patterns across Leads, Contacts, and Companies.
- Make data dense enough for CRM work but keep row height, labels, and numeric alignment consistent. Freeze the important identity columns when the table scrolls horizontally.
- Use readable labels beside icons for primary actions. Tooltips can clarify secondary icons but should not carry essential instructions.
- Show loading skeletons that match the final page structure. Preserve the current route and filters after a mutation or retry.
- Give every form field a visible label, format hint when needed, validation beside the field, and a save state. Preserve entered values after recoverable errors.
- Use pipeline stage for Lead progress. Show separate **Follow-up needed** and **Awaiting approval** indicators only when a task or approval is active; do not restore the editable Lead Status dropdown. Never rely on color alone. Provide keyboard focus, table navigation, dialog focus management, and adequate contrast.
- On smaller screens, retain key actions and record identity. Convert wide tables to a deliberate compact row/card or allow a clear horizontal scroll region; do not simply hide essential columns.
- Use clear copy: **Add lead**, **Move to stage**, **Schedule follow-up**, **Move to archive**, **Delete permanently**. Replace abstract wording with the action and expected outcome.
- On create forms, label **Required**, **Optional**, and **Add later** explicitly. Avoid silently preselecting a company, owner, or other relationship when the choice changes where a record appears.
- Make the contact-to-company relationship visible from both record details. Selecting a company on a contact should update the associated-contact list on that company and provide a direct link back to the contact.

## Performance and reliability roadmap

### What is already working in the code

- Record endpoints use cursor pagination with a bounded page size (up to 100) in [paginatedRecords.js](../backend/services/paginatedRecords.js).
- Main views use record-page hooks and purpose-built skeletons rather than requiring every record to render at once.
- View chunks are lazy-loaded; route/view data can be prefetched through [viewPrefetch.js](../frontend/viewPrefetch.js).
- Report and record requests have a client cache, and list state is kept in URL parameters so refresh/back navigation can restore the view.

### Optimize without weakening data correctness

1. **Measure slow paths first:** capture API latency, database query time, payload size, and client render time for large lead lists, dashboard queues, and reports.
2. **Use server-side search, sort, and filters consistently:** do not fetch a page and then filter it in the browser when the user expects workspace-wide results. Keep counts/facets aligned with the active filter.
3. **Debounce search and cancel stale requests:** update the URL after a short pause; cancel an older request when the user changes query or navigates away.
4. **Keep caches scoped and correct:** invalidate the affected record pages, counts, dashboards, and reports after mutations; prevent data from one account/user appearing in another account’s cache.
5. **Bound idle prefetching:** [App.jsx](../frontend/App.jsx) currently schedules permitted view imports and default page warming after the initial load. Measure this on low-powered/mobile devices and avoid downloading every view when the user is on a constrained connection or only visits one workflow.
6. **Review database indexes against real filters:** inspect query plans for owner/status/date/recurrence filters and relation lookups; add composite indexes only for measured query patterns.
7. **Use resilient automation:** show last success, next run, retry state, and an actionable connection-health message. Automation errors should not flood the console or create endless retries during a database outage.
8. **Preserve correctness under concurrency:** submit expected record version/stage where appropriate; handle already-completed/deleted records as an idempotent refresh, not a user-facing failure.

## Prioritized implementation roadmap

### P0 — Make the core journey self-explanatory

- Make Lead the only sales record from creation through Closed Won/Closed Lost; remove Deal conversion and migrate current pipeline fields/history without data loss.
- Remove the separate Lead Status field; use Lead stage and derive follow-up/approval indicators from their task or approval.
- Standardize plain-language terms for Lead, stage, recurring review, archive, and delete.
- Make the required Lead/Contact/Company fields and stage approval rules consistent in frontend and server validation.
- Keep linked Contact/Company records consistent and suggest duplicates without silently merging.
- Fix stale dashboard/task queue actions to refresh gracefully when a record has changed.
- Make import preview/mapping and row-level results clear before and after import.
- Keep email send and notification data private to the mailbox owner, including against Manager/Admin activity access.

**Acceptance:** A first-time Sales Rep can add a Lead with its required details, see what stage it is in, follow the checklist rules, receive the right approval/follow-up outcome, and understand the next step. The same Lead remains the record from New Lead through Closed Won/Closed Lost.

### P1 — Improve everyday throughput

- Add curated/saved views and visible active-filter chips.
- Make customer/company context and activity history easy to reach from every linked record.
- Improve bulk selection/action feedback and duplicate detection for imports.
- Make dashboard numbers drill into the exact matching queue.
- Clarify recurring-review outcomes and next-cycle scheduling.

**Acceptance:** A user can get to overdue follow-ups or unassigned leads in one action, complete a task, and return to the same useful view without losing filters.

### P2 — Improve scale and administration

- Measure and tune query indexes, payloads, cache invalidation, and idle prefetch behavior.
- Add onboarding checklist, contextual definitions, and admin setup guidance.
- Expand operational visibility for automations and integration failures.
- Add Gmail compose/send through each user’s own account, private mailbox-owner alerts, and private storage/read rules. Do not add an in-CRM inbox or message body display; users open Gmail to read/reply. Complete the required OAuth scope review and privacy/retention design.
- Add accessible keyboard workflows for high-volume list and pipeline use.

**Acceptance:** Large workspaces stay responsive, automation failures are diagnosable, and recurring/admin changes are auditable and reversible where appropriate.

## Suggested test walkthroughs for implementation

1. **New Lead creation:** require title, linked Contact, linked Company, and source. Verify **Unknown / Other** is selectable, and owner can be assigned or changed later. Test incomplete required fields and recovery after a network error.
2. **Contact/Company creation and linking:** require Contact name plus email or phone, and require only Company name. Link existing records or create new ones. Verify duplicate suggestions by normalized email and by Company domain/name, with an explicit user choice.
3. **Legacy data migration:** migrate a Lead plus linked pipeline record into one Lead with latest stage/value/close result; preserve older/rebuy records as purchase history. Convert Deal-only rows to Leads, preserve activities/tasks/approvals, and verify conflict reports before applying ambiguous mappings.
4. **Stage progression:** verify all-positive checklist answers advance automatically and notify current internal workers immediately in-app and by email; any non-positive answer requests Manager/Admin approval. Approval advances; rejection leaves the stage and creates a team-visible follow-up with one reviewer-selected owner, with alerts delivered immediately through both channels. Verify Admin overrides require a reason recorded in Lead audit history.
5. **Lead Status removal:** verify no editable Lead Status field or legacy conversion action remains; pipeline stage, active follow-up tasks, and pending approvals provide the relevant state.
6. **Task queues:** require a due date for every open task; allow completed activities without a due date. Complete tasks from Dashboard and Tasks, verify the 10-second **Undo**, reopen them later from **Completed**, and confirm completion/reopen history is retained. Simulate a task/record changed by a second user and confirm a graceful refresh.
7. **Recurring and closed outcomes:** verify Closed Lost moves to Archived; Closed Won leaves the pipeline and offers Recurring setup; a non-recurring win is archived 30 days after its Closed Won date; choosing Recurring requires a user-selected frequency (weekly, monthly, quarterly, yearly, or custom) and next expected date. Verify rescheduling 10 days later keeps the current cycle open, **Not buying this cycle** closes only that cycle, and a purchase is recorded in history without resetting Closed Won or creating a new Lead.
8. **Historical reporting:** verify month, quarter, year, and custom ranges; check pipeline stage distribution as of a past period and confirm closed Leads remain reportable after leaving the pipeline.
9. **Import:** preview New Lead and recurring Lead files, missing required columns, duplicate contacts/companies, unknown source, invalid rows, and partial failure. Confirm a clear summary, safe link/create choices, and row-level repair path.
10. **Archive/delete:** archive a Lead with open tasks and verify those tasks leave active queues; restore it and verify the tasks return; permanently delete as Admin and verify Lead-specific history is removed while shared Contacts/Companies remain.
11. **Email privacy and notifications:** send from the signed-in user’s Gmail only; verify a colleague-sent email alerts only the receiving mailbox owner even without a customer match; verify an external email alerts only when it uniquely matches that owner’s Contact/Lead; verify no other user, including Manager/Admin, can see email details through timeline, activity, search, state, or export; confirm alerts open Gmail and message bodies stay there.
12. **Scale/accessibility:** test a large result set, empty search results, keyboard-only use, screen reader labels, narrow viewport, and slow/offline API behavior.

These are proposed acceptance scenarios, not tests run during this documentation task.

## References

- Tutorial videos supplied for this review: [Metics Media HubSpot CRM tutorial](C:/Users/DEV/Videos/Screen%20Recordings/HubSpot%20CRM%20Tutorial%20for%20Beginners%202026%20(Step-by-Step)%20-%20Metics%20Media%20(720p,%20h264).mp4) and [Tim Yakubson HubSpot setup tutorial](C:/Users/DEV/Videos/Screen%20Recordings/How%20to%20set%20up%20HubSpot%20CRM%20from%20scratch%20(complete%20beginner%20guide%202026)%20-%20Tim%20Yakubson%20Unfiltered%20(720p,%20h264).mp4).
- Repository documentation: [README.md](../README.md), [accessPolicy.js](../shared/accessPolicy.js), [leadRoutes.js](../frontend/utils/leadRoutes.js), [validation.js](../backend/middleware/validation.js), [schema.prisma](../prisma/schema.prisma), [viewPrefetch.js](../frontend/viewPrefetch.js), and [recordsCache.js](../frontend/api/recordsCache.js).
- Email setup in this repository: [.env.example](../.env.example), [googleConnection.js](../backend/integrations/googleConnection.js), [communicationSync.js](../backend/integrations/communicationSync.js), [integrationRoutes.js](../backend/routes/integrationRoutes.js), [ConnectionsView.jsx](../frontend/components/ConnectionsView.jsx), and [automationCycle.js](../backend/services/automationCycle.js).
- Google documentation: [Gmail API sending](https://developers.google.com/workspace/gmail/api/guides/sending), [Gmail send endpoint](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/send), and [Gmail OAuth scope classifications](https://developers.google.com/workspace/gmail/api/auth/scopes).
