# Graph Report - crm-demo  (2026-12-02)

## Corpus Check
- 229 files · ~164,386 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 3, .css 2, .example 1)

## Summary
- 1286 nodes · 3907 edges · 58 communities (54 shown, 4 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 37 edges (avg confidence: 0.88)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `fa216ae4`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- App.jsx
- loading-and-prefetching.md
- systemService.js
- workflowEdgeCases.test.js
- prisma.js
- sessions.js
- crmController.js
- recurringFollowUpService.js
- CRM Product Flow, UX Review, and Optimization Roadmap
- runAutomation.js
- googleConnection.js
- Implementation Units
- crmHelpers.js
- package.json
- dealService.js
- Sales CRM — Setup & Deployment Guide
- validation.js
- recurringLeadAccountability.test.js
- attachmentService.js
- dependencies
- Phase 3: Big items (do in this order, one per session if needed)
- followUpEngine.js
- viewPrefetch.js
- Product Contract
- getLocalDateString
- leadService.js
- 🚀 Key Features
- ClientDesk — B2B Sales Pipeline & Recurring Order Management
- automationCycle.js
- scripts
- RecurringLeadImportModal.jsx
- ⚡ Quickstart
- 🚀 Antigravity Skills & Commands Reference Guide
- 3. Database Synchronization & Seeding
- inventoryCustomerData.js
- SettingsView.jsx
- crmClient.test.js
- ConnectionsView.jsx
- leadRecurrence.js
- vercel.json
- 7. Production Build & Deployment
- vite
- @playwright/test
- 8. Troubleshooting Common Issues
- activityNoteService.js
- validatedInput
- 2. Installation & Quickstart
- Recurring leads: setup and testing
- recordsCache.js
- approvalExecution.test.js
- databasePreflight.js
- fixtures.js
- ErrorBoundary
- CRM implementation progress
- Skill Directory Index
- leadRoutes.js
- Sidebar.jsx
- copilot-instructions.md

## God Nodes (most connected - your core abstractions)
1. `App()` - 85 edges
2. `apiFetch()` - 71 edges
3. `prisma` - 70 edges
4. `vitest` - 47 edges
5. `Skeleton()` - 46 edges
6. `react` - 39 edges
7. `validatedInput()` - 38 edges
8. `SkeletonStatus()` - 38 edges
9. `getLocalDateString()` - 36 edges
10. `lucide-react` - 31 edges

## Surprising Connections (you probably didn't know these)
- `4. Codebase Intelligence & Architecture (`graphify`)` --references--> `getWorkspaceSummary()`  [INFERRED]
  SKILLS_GUIDE.md → backend/services/dashboardService.js
- `1. Workflow edge cases and validation` --references--> `saveActivityFollowUp()`  [INFERRED]
  REMAINING_CHANGES.md → backend/services/activityFollowUpService.js
- `4. Finish bounded loading and complete exports` --references--> `getScopedState()`  [INFERRED]
  REMAINING_CHANGES.md → backend/services/systemService.js
- `4. Finish bounded loading and complete exports` --references--> `getTimelinePage()`  [INFERRED]
  REMAINING_CHANGES.md → backend/services/timelinePage.js
- `4. Finish bounded loading and complete exports` --references--> `fetchTimeline()`  [INFERRED]
  REMAINING_CHANGES.md → frontend/api/crmClient.js

## Import Cycles
- None detected.

## Communities (58 total, 4 thin omitted)

### Community 0 - "App.jsx"
Cohesion: 0.10
Nodes (63): acceptInvitation(), apiFetch(), archiveRecurringLead(), clearRecurringLeads(), closeLostDeal(), controlLeadRecurrence(), createAccountInvitation(), createActivity() (+55 more)

### Community 1 - "loading-and-prefetching.md"
Cohesion: 0.17
Nodes (35): Added files, Cache and prefetch, Changed files in this task, Loading and navigation, Manual checklist, Verification, View inventory and skeletons, fetchNotifications() (+27 more)

### Community 2 - "systemService.js"
Cohesion: 0.11
Nodes (37): isRenewalStage(), normalizeStageColor(), stageCode(), initialActivities, initialAuditLogs, initialBranding, initialCompanies, initialContacts (+29 more)

### Community 3 - "workflowEdgeCases.test.js"
Cohesion: 0.15
Nodes (25): ALLOWED_TRANSITION_CODES, ALLOWED_TRANSITION_IDS, allowedStageTargets(), DEFAULT_STAGE_COLORS, isBackwardStageMove(), isLostStage(), OLD_HEX_MAP, semanticStageCode() (+17 more)

### Community 4 - "prisma.js"
Cohesion: 0.12
Nodes (16): createApp(), resolveHistoricalLink, adapter, prisma, hiddenPassword(), conflict(), invalid(), models (+8 more)

### Community 5 - "sessions.js"
Cohesion: 0.07
Nodes (39): attachDemoActor, attachWorkspaceActor, getWorkspaceIdentity, actorContext, PUBLIC_USER_SELECT, publicUser(), ROLES, acceptAccountInvitation() (+31 more)

### Community 6 - "crmController.js"
Cohesion: 0.05
Nodes (41): checkRenewals, clearRecurringLeads, createAccountInvitation, createLead, createRebuyDeal, createStage, deleteCompany, deleteDeal (+33 more)

### Community 7 - "recurringFollowUpService.js"
Cohesion: 0.12
Nodes (35): archiveRecurringLead, getLeadHistory, getNotifications, getRecurringFollowUp, markNotificationRead, submitRecurringFollowUp, appendHistory(), archiveRecurringLead() (+27 more)

### Community 8 - "CRM Product Flow, UX Review, and Optimization Roadmap"
Cohesion: 0.06
Nodes (34): 1. Start the workday, 2. Add and qualify a lead, 3. Progress the same lead through the pipeline, 4. Manage follow-ups and activity, 5. Serve recurring customers, 6. Review customer history, 7. Email from the CRM, 8. Measure and manage the team (+26 more)

### Community 9 - "runAutomation.js"
Cohesion: 0.24
Nodes (5): CLEANUP_MODELS, isOnce, shouldCleanup, worker, createAutomationWorker()

### Community 10 - "googleConnection.js"
Cohesion: 0.15
Nodes (29): emails(), matchCustomer(), persistCommunication(), processCommunicationSyncs(), syncGoogleConnection(), get(), refresh(), tokenContext() (+21 more)

### Community 11 - "Implementation Units"
Cohesion: 0.08
Nodes (24): CRM workflow implementation plan, Definition of Done, Dependencies and rollout, Evidence and decisions, Goal Capsule, Implementation Units, Planning Contract, Product Contract (+16 more)

### Community 12 - "crmHelpers.js"
Cohesion: 0.06
Nodes (99): mockDashboard(), deleteAttachment(), fetchLeadHistory(), fetchRecurringFollowUp(), fetchTimeline(), getAttachmentDownload(), listAttachments(), submitRecurringFollowUp() (+91 more)

### Community 13 - "package.json"
Cohesion: 0.10
Nodes (26): devDependencies, esbuild@^0.25.0, eslint@^10.11.0, @eslint/js@^10.0.1, globals@^17.12.0, @playwright/mcp@^0.0.86, tailwindcss@^4.1.14, @types/express@^4.17.21 (+18 more)

### Community 14 - "dealService.js"
Cohesion: 0.16
Nodes (18): createDeal, updateDeal, logAudit(), DEFAULT_APPROVAL_POLICY, requiresManagerApproval(), createDeal(), createRebuyDeal(), DEAL_FIELDS (+10 more)

### Community 15 - "Sales CRM — Setup & Deployment Guide"
Cohesion: 0.20
Nodes (10): 1. Prerequisites, 4. Running Locally, 5. Running Automated Tests, 6. Visual Database Inspection (Prisma Studio), Administrator setup and sign-in, End-to-End Tests (Playwright), Sales CRM — Setup & Deployment Guide, Scheduled automation (+2 more)

### Community 16 - "validation.js"
Cohesion: 0.05
Nodes (62): createCompany, createContact, deleteContact, updateCompany, updateContact, activitySchema, approvalDecisionSchema, approvalPolicySchema (+54 more)

### Community 17 - "recurringLeadAccountability.test.js"
Cohesion: 0.16
Nodes (22): controlLeadRecurrence, getLeadRecurrence, updateLeadRecurrence, recurrenceControlSchema, recurrenceUpdateSchema, activeWhere, controlRecurringLead(), fail() (+14 more)

### Community 18 - "attachmentService.js"
Cohesion: 0.09
Nodes (38): assignOwner(), authorizeCRM, canReadEntity(), collections, fail(), ids(), managed(), scopeState() (+30 more)

### Community 19 - "dependencies"
Cohesion: 0.13
Nodes (15): dependencies, express@^4.21.2, lucide-react@^0.546.0, @prisma/adapter-pg@^7.10.0, @prisma/client@^7.10.0, react@^19.0.1, react-dom@^19.0.1, react-router-dom@^7.18.5 (+7 more)

### Community 20 - "Phase 3: Big items (do in this order, one per session if needed)"
Cohesion: 0.14
Nodes (13): 3.1 Single Lead model and data migration (U2), about 1.5-2.5 hours, highest risk, 3.2 Recurrence and notifications (U6), about 1-1.5 hours, 3.3 Lead import (U7), about 1 hour, 3.4 Private mailbox isolation and Gmail sending (U8-U9), about 1.5-2 hours, 3.5 Historical pipeline and reports (U10), about 1-1.5 hours, 3.6 Release checks (U12), about 30-45 min, CRM execution order (fastest to slowest), Deferred (do NOT implement) (+5 more)

### Community 21 - "followUpEngine.js"
Cohesion: 0.24
Nodes (10): getAutomationRules, updateAutomationRules, DEFAULT_FOLLOW_UP_RULES, getFollowUpRules(), processFollowUpEvent(), renderTemplate(), triggerFollowUp(), updateFollowUpRules() (+2 more)

### Community 22 - "viewPrefetch.js"
Cohesion: 0.18
Nodes (15): fetchCachedQuery(), fetchRecord(), fetchRecordsPage(), fetchReportAuditPage(), fetchReportSummary(), getWorkspaceAccountId(), prefetchView(), viewImports (+7 more)

### Community 23 - "Product Contract"
Cohesion: 0.18
Nodes (10): Goal Capsule, Key Decisions, Outstanding Questions, Problem Frame, Product Contract, Requirements, Scope Boundaries, Success Criteria (+2 more)

### Community 24 - "getLocalDateString"
Cohesion: 0.22
Nodes (21): getRecordsPage, getTimeline, getMockFilters(), getWorkspaceSummary(), listDashboardQueue(), queueQuery(), listRecordsPage(), recordFacets() (+13 more)

### Community 25 - "leadService.js"
Cohesion: 0.19
Nodes (15): importRecurringLeads, classifyRecurringLeadImport(), clearRecurringLeads(), createLead(), getRecurringLeadImportPreview(), getRecurringLeadTitle(), importRecurringLeads(), LEAD_FIELDS (+7 more)

### Community 26 - "🚀 Key Features"
Cohesion: 0.29
Nodes (7): 1. Lead Journey & Milestone Pipeline, 2. Stage-Gate Qualification Engine, 3. Role-Gated Manager Approvals, 4. Rebuy & Recurring Order Architecture, 5. Responsive Mobile Experience, 6. Automated Testing Suite, 🚀 Key Features

### Community 27 - "ClientDesk — B2B Sales Pipeline & Recurring Order Management"
Cohesion: 0.29
Nodes (7): ClientDesk — B2B Sales Pipeline & Recurring Order Management, 🔌 Core REST API Endpoints, 📄 License, 📊 Pipeline Stage Matrix, 📁 Project Directory Structure, 👥 Role-Based Access Control (RBAC), 🛠️ Tech Stack

### Community 28 - "automationCycle.js"
Cohesion: 0.53
Nodes (5): runAutomationCycle(), runScheduledAutomation(), processPendingFollowUps(), ensureDueCycles(), processRecurringLeads()

### Community 29 - "scripts"
Cohesion: 0.11
Nodes (18): scripts, admin:create, automation:once, build, clean, db:backup, db:inventory, db:migrate (+10 more)

### Community 30 - "RecurringLeadImportModal.jsx"
Cohesion: 0.19
Nodes (15): previewRecurringLeadImport(), LeadScheduleFields(), RecurringLeadImportModal(), rowStatus, Summary(), cellText(), findColumn(), getColumns() (+7 more)

### Community 31 - "⚡ Quickstart"
Cohesion: 0.33
Nodes (6): 1. Prerequisites, 2. Setup & Installation, 3. Database Push & Seed, 4. Running the Application, 5. Running Tests, ⚡ Quickstart

### Community 32 - "🚀 Antigravity Skills & Commands Reference Guide"
Cohesion: 0.12
Nodes (15): 1. High-Impact Skills for this CRM Project, 2. Compound Engineering (`ce-*`), 3. 21st.dev Component Library (`21st-*`), 4. Codebase Intelligence & Architecture (`graphify`), 5. Senior SDLC & Testing Skills, 6. Specialized Subagents (Personas), 7. Commands & Workflow Automation, 8. Database & Backend Patterns (+7 more)

### Community 33 - "3. Database Synchronization & Seeding"
Cohesion: 0.40
Nodes (5): 3. Database Synchronization & Seeding, Existing databases created with `prisma db push`, Step 3: Apply Prisma migrations, Step 4: Seed Demo Dataset, Supabase Data API access

### Community 34 - "inventoryCustomerData.js"
Cohesion: 0.15
Nodes (8): checkIds, companyIds, contactIds, dealIds, leadIds, result, stageIds, userIds

### Community 35 - "SettingsView.jsx"
Cohesion: 0.32
Nodes (10): fetchAutomationRules(), fetchAutomationStatus(), fetchUnresolvedLinks(), resolveHistoricalLink(), updateAutomationRules(), collections, ReferenceRepairView(), repair() (+2 more)

### Community 36 - "crmClient.test.js"
Cohesion: 0.21
Nodes (9): approveStageGateCheck(), clearWorkspaceAccount(), fetchAllRecords(), fetchCurrentUser(), rejectStageGateCheck(), selectWorkspaceAccount(), updateLead(), ImportExportModal() (+1 more)

### Community 37 - "ConnectionsView.jsx"
Cohesion: 0.29
Nodes (8): connectGoogleWorkspace(), disconnectCommunication(), fetchIntegrationStatus(), queueCommunicationSync(), ConnectionsView(), act(), refresh(), react-router-dom

### Community 38 - "leadRecurrence.js"
Cohesion: 0.18
Nodes (15): addMonths(), CLOSED_CYCLE_STATUSES, CYCLE_OUTCOMES, dateString(), dayNumber(), daysInMonth(), DEFAULT_LEAD_RECURRENCE_DAY, DEFAULT_LEAD_RECURRENCE_INTERVAL (+7 more)

### Community 39 - "vercel.json"
Cohesion: 0.18
Nodes (10): entrypoint, root, crons, framework, rewrites, root, rewrites, services (+2 more)

### Community 40 - "7. Production Build & Deployment"
Cohesion: 0.40
Nodes (5): 7. Production Build & Deployment, Deployment Platforms:, Private attachment storage, Step 6: Compile Production Bundle, Step 7: Launch Production Server

### Community 41 - "vite"
Cohesion: 0.20
Nodes (8): setupViteDevServer(), @tailwindcss/vite@^4.1.14, vite@^6.2.3, @vitejs/plugin-react@^5.0.4, vite@^6.2.3, @tailwindcss/vite, vite, @vitejs/plugin-react

### Community 43 - "8. Troubleshooting Common Issues"
Cohesion: 0.50
Nodes (4): 8. Troubleshooting Common Issues, Issue 1: Database Connection Timeout, Issue 2: Prisma Client Out of Sync, Issue 3: Corrupted or Stale Demo Data

### Community 44 - "activityNoteService.js"
Cohesion: 0.16
Nodes (11): isWonStage(), createActivity, createNote, deleteActivity, fail(), saveActivityFollowUp(), createActivity(), createNote() (+3 more)

### Community 45 - "validatedInput"
Cohesion: 0.15
Nodes (17): createPipeline, getPipelines, importContacts, updateBranding, updatePipeline, updateStage, pipelineSchema, updatePipelineSchema (+9 more)

### Community 46 - "2. Installation & Quickstart"
Cohesion: 0.67
Nodes (3): 2. Installation & Quickstart, Step 1: Clone Repository & Install Dependencies, Step 2: Configure Environment Variables

### Community 47 - "Recurring leads: setup and testing"
Cohesion: 0.22
Nodes (8): Automated verification, Quick manual test, Recurring leads: setup and testing, Reminders and monthly accountability, Set up a lead, What the manager sees, What the rep does, Where to find it

### Community 48 - "recordsCache.js"
Cohesion: 0.29
Nodes (9): signIn(), signOut(), clearRecordsCache(), pages, pending, recordsPageKey(), requestRecordsPage(), setRecordsCacheScope() (+1 more)

### Community 49 - "approvalExecution.test.js"
Cohesion: 0.13
Nodes (18): approveStageGateCheck, createStageGateCheck, createTask, deleteTask, rejectStageGateCheck, updateTask, createApprovalRequest(), approveStageGateCheck() (+10 more)

### Community 50 - "databasePreflight.js"
Cohesion: 0.14
Nodes (7): client, dotenv@^17.2.3, pg@^8.23.0, prisma@^7.10.0, dotenv, pg, prisma

### Community 53 - "CRM implementation progress"
Cohesion: 0.18
Nodes (8): Access control and initial correctness milestone, Approval execution milestone (2026-10-23), CRM implementation progress, Merge verification (2026-10-23), Still open outside section 2, Temporary direct-access mode (2026-10-24), Verification before merging the access-control milestone, Workflow and data correctness: section 2 (2026-10-23)

### Community 54 - "Skill Directory Index"
Cohesion: 0.25
Nodes (7): 1. Motion & Animation Skills (Emil Kowalski), 2. Design Aesthetics & Visual Engineering (Taste / Leonxlnx), 3. Comprehensive UX & UI Quality, Matching Protocol, Objectives, Skill Directory Index, Skill Finder & Activator

### Community 58 - "leadRoutes.js"
Cohesion: 0.67
Nodes (4): APP_PAGE_PATHS, LEAD_SECTION_PATHS, resolveAppLocation(), resolveLeadLocation()

### Community 61 - "Sidebar.jsx"
Cohesion: 0.24
Nodes (7): BrandLogo(), AcceptInvitationView(), LoginView(), modules, Sidebar(), SidebarContent(), tools

## Knowledge Gaps
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `CRM Product Flow, UX Review, and Optimization Roadmap` connect `CRM Product Flow, UX Review, and Optimization Roadmap` to `crmHelpers.js`?**
  _High betweenness centrality (0.044) - this node is a cross-community bridge._
- **Should `App.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.0951048951048951 - nodes in this community are weakly interconnected._
- **Why does `ClientDesk — B2B Sales Pipeline & Recurring Order Management` connect `ClientDesk — B2B Sales Pipeline & Recurring Order Management` to `🚀 Key Features`, `CRM implementation progress`, `⚡ Quickstart`?**
  _High betweenness centrality (0.043) - this node is a cross-community bridge._
- **Should `systemService.js` be split into smaller, more focused modules?**
  _Cohesion score 0.10707070707070707 - nodes in this community are weakly interconnected._
- **Should `workflowEdgeCases.test.js` be split into smaller, more focused modules?**
  _Cohesion score 0.14717741935483872 - nodes in this community are weakly interconnected._
- **Should `prisma.js` be split into smaller, more focused modules?**
  _Cohesion score 0.1246376811594203 - nodes in this community are weakly interconnected._
- **Should `sessions.js` be split into smaller, more focused modules?**
  _Cohesion score 0.06666666666666667 - nodes in this community are weakly interconnected._