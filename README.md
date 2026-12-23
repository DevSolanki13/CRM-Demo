# ClientDesk CRM

**Run B2B sales on proof, not promises.**

ClientDesk is a full-stack B2B Customer Relationship Management (CRM) platform built for manufacturers, wholesalers, and distributors who send physical samples, enforce stage-gate verification, and manage recurring repeat orders in Indian Rupees (`₹`).

---

## Product Tour

### Landing Experience (Warm Beige Light & Carbon Zinc Dark)
| Light Mode | Dark Mode |
| :---: | :---: |
| ![ClientDesk Landing Light](docs/screenshots/landing-light.png) | ![ClientDesk Landing Dark](docs/screenshots/landing-dark.png) |

### Role-Tailored Dashboards
| Admin — Business Health, Deals at Risk & Quota Pacing | Coordinator — Approvals, SLA & Stage Bottlenecks |
| :---: | :---: |
| ![Admin Dashboard](docs/screenshots/admin-dashboard.png) | ![Coordinator Dashboard](docs/screenshots/coordinator-dashboard.png) |

| Sales Rep — Personal My Desk & Target Pacing | Reports — 6-Month New vs. Repeat Revenue & SLA Scorecard |
| :---: | :---: |
| ![Sales Rep Dashboard](docs/screenshots/rep-dashboard.png) | ![Reports Analytics](docs/screenshots/reports-analytics.png) |

---

## Key Features

### 1. Lead → Deal Lifecycle (After `Contacted`)
- **Clean Lead Qualification:** Inquiries stay as **Leads** while in `New Lead` and `Contacted` (no `₹0` deal clutter in the pipeline).
- **Automatic & Manual Conversion:** Moving an opportunity past `Contacted` (e.g. `Sample Sent`, `Proposal Sent`) or clicking **Convert** creates the linked **Deal** and marks the lead `Converted`.

### 2. Stage-Gate Qualification & Governance
- **Mandatory Checklists:** Advancing a deal requires completing Yes/No qualification checks (specs confirmed, decision-maker aligned, follow-up scheduled).
- **Coordinator/Admin Approval:** Sales Rep stage advances submit a verification request to Coordinators/Admins with rep observations and audit trail.
- **Backward Demotion & Lost Auditing:** Moving backward or marking `Closed Lost` requires a categorized reason and logs an immutable `AuditLog` entry.

### 3. 2-Day Follow-Up SLA & Escalations
- **Automatic Follow-Up Scheduling:** New leads automatically receive a `+2 day` follow-up task (or custom date).
- **Silent-Deal & No-Movement Alerts:** Deals idle `>= 10 days`, stuck in a stage `>= 15 days`, or past expected close surface as **Deals at risk** (`₹` value + count) and trigger Coordinator/Admin notifications.

### 4. Recurring Rebuy Engine
- **Flexible Repeat Schedules:** Configure weekly, monthly, yearly, or custom-day repeat purchase cycles on won accounts.
- **Pause / Resume & Renewal Tasks:** Cycles generate renewal tasks ahead of due dates and preserve historical win records without overwriting prior deals.

### 5. Role-Based Access Control (RBAC) & White-Label Settings
| Capability | Admin | Coordinator | Sales Rep |
| :--- | :---: | :---: | :---: |
| Create & Edit Leads, Deals, Contacts, Companies | Yes | Yes | Assigned / Own |
| Submit Stage-Gate Checklists & Activities | Yes | Yes | Yes |
| Approve / Reject Pending Stage Gates | Yes | Yes | No |
| Direct Stage Override (with Audit Reason) | Yes | No | No |
| View Team Reports, Rep Scorecard & Audit Log | Yes | Yes | Own Data Only |
| Manage Team Members, Targets, Stages & Branding | Yes | No | No |

### 6. Excel Import, Team Views & Themes
- **Excel Import & Export:** Bulk import recurring and non-recurring lead workbooks with custom fields and preview validation.
- **Team & Workload Views:** Switch between a responsive **5-card grid** and a **List table** for managing reps and monthly targets.
- **Dual Themes:** Warm Beige Light mode and Carbon Zinc + Steel Teal Dark mode, with toggle support across Landing, Sign-In, and App Shell.

---

## Pipeline Stage Flow

```text
New Lead (Lead) ──► Contacted (Lead) ──► Sample Sent (Deal) ──► Proposal Sent ──► Negotiation ──► Closed Won
       │                   │                     │                    │               │              │
       ▼                   ▼                     ▼                    ▼               ▼              ▼
  Unqualified         Unqualified           Closed Lost          Closed Lost     Closed Lost    Buy Again (Renewal)
```

---

## Tech Stack

- **Frontend:** React 19, Vite 6, Tailwind CSS v4, React Router 7, Lucide Icons, `@e965/xlsx`
- **Backend:** Node.js, Express 4, Zod validation, HTTP-only session cookies
- **Database & Storage:** PostgreSQL (Supabase / Neon) with Prisma ORM 7 (`@prisma/adapter-pg`), optional Supabase Storage for attachments
- **Testing:** Vitest (unit & integration), Playwright (E2E & responsive verification), ESLint

---

## Setup & Deployment Guide

### 1. Prerequisites
- **Node.js** `>= 20`
- **PostgreSQL** database (local Postgres, Supabase, or Neon)

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment (`.env`)
Copy `.env.example` to `.env` and set your database and security variables:
```env
DATABASE_URL="postgresql://..."
DIRECT_URL="postgresql://..."
PG_POOL_MAX=5

# Production security & cron
APP_ORIGIN=https://your-crm-domain.com
CRON_SECRET="your-32-plus-character-random-secret"

# Optional: Supabase private bucket for file attachments
# SUPABASE_URL=https://your-project.supabase.co
# SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
# CRM_ATTACHMENTS_BUCKET=crm-attachments

# Optional: Google Workspace sync
# GOOGLE_CLIENT_ID=
# GOOGLE_CLIENT_SECRET=
# INTEGRATION_ENCRYPTION_KEY=
```
`PG_POOL_MAX` is the maximum connections per running backend instance. On Vercel, use a pooled PostgreSQL URL and keep this value within the database provider's connection limits.

### 4. Initialize Database & Admin Account
```bash
# Run Prisma migrations
npm run db:migrate

# Create your initial Admin user (interactive/CLI)
npm run admin:create

# Optional: initialize storage bucket if using Supabase Storage
npm run storage:init
```

### 5. Run Locally or Build for Production
```bash
# Development (backend + Vite dev server)
npm run dev

# Production build (Prisma generate + Vite frontend + bundled Express server)
npm run build
npm start
```

### 6. Background Automation / Cron
ClientDesk runs renewal checks, 2-day follow-up escalations, recurring lead scheduling, and attachment cleanup via:
- **Endpoint:** `GET` or `POST /api/internal/automation/run` with header `Authorization: Bearer <CRON_SECRET>` (configured in `vercel.json` for daily cron)
- **CLI Worker:** `npm run automation:once` (single pass) or `npm run worker`

---

## Verification & Testing

```bash
# Lint all frontend and backend files
npm run lint

# Run Vitest unit & service tests
npm test

# Run Playwright end-to-end tests
npm run test:e2e
```
