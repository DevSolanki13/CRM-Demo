# Backup & Restore Runbook (ClientDesk CRM)

**Purpose:** Ensure ClientDesk customer history (leads, deals, companies, contacts, tasks, notes, audit logs, users, and profile avatars) can be safely backed up and restored — even on the **Supabase Free** plan.

> **Important note:** `npm run db:backup` in `package.json` runs a **pre-migration preflight check**, not a full SQL backup. Real backups use `pg_dump` (automated nightly via `.github/workflows/db-backup.yml` or manually below).

---

## 1. What is backed up
- **Everything inside PostgreSQL** — `User` (including uploaded profile photos stored in `avatarUrl`), `Company`, `Contact`, `Lead`, `LeadRecurrenceCycle`, `RecurringLeadFollowUp`, `Deal`, `Task`, `Note`, `Activity`, `StageGateCheck`, `AuditLog`, `Branding`, `Pipeline`, `Stage`, and `UserNotification`.
- **Not included:** `.env` secrets (keep a secure copy of `DATABASE_URL`, `DIRECT_URL`, `CRON_SECRET`, `INTEGRATION_ENCRYPTION_KEY`, etc. in your password manager / Vercel settings).

---

## 2. Automated Nightly Backup (GitHub Actions)
Workflow file: `.github/workflows/db-backup.yml`

### One-time setup
1. Open your GitHub repo → **Settings → Secrets and variables → Actions → New repository secret**.
2. Add:
   - **Name:** `DIRECT_URL`
   - **Value:** your Supabase **Direct connection string** (port `5432`, **not** the `:6543` PgBouncer pooler URL).
3. Go to **Actions → Database Backup → Run workflow** to verify the first backup succeeds.

Every night at **02:00 UTC (07:30 IST)**, GitHub runs `pg_dump`, compresses the dump (`clientdesk-backup-YYYY-MM-DD.sql.gz`), and saves it as a downloadable artifact kept for **30 days**.

---

## 3. Manual Backup (from your PC)
Requires PostgreSQL client tools (`pg_dump` / `psql`).

```powershell
# Using your DIRECT_URL (port 5432) from Supabase
pg_dump "$env:DIRECT_URL" --no-owner --no-acl --format=plain | gzip > "clientdesk-backup-$(Get-Date -Format 'yyyy-MM-dd').sql.gz"
```

Verify the backup is non-empty before relying on it:
```powershell
Get-Item clientdesk-backup-*.sql.gz | Select-Object Name, Length
```

---

## 4. Restore into a Fresh / Scratch Database
> **CAUTION:** Never restore directly over production without first testing the dump in a **scratch database**.

1. Create a new empty Supabase project (or local Postgres DB) and copy its **Direct connection string** (`SCRATCH_DIRECT_URL`).
2. Decompress the backup:
   ```powershell
   gzip -dk clientdesk-backup-YYYY-MM-DD.sql.gz
   ```
3. Restore the SQL dump:
   ```powershell
   psql "$env:SCRATCH_DIRECT_URL" -v ON_ERROR_STOP=1 -f clientdesk-backup-YYYY-MM-DD.sql
   ```
4. If restoring to a **new** production database:
   - Update `DATABASE_URL` and `DIRECT_URL` in **Vercel → Settings → Environment Variables**.
   - Redeploy the app.

---

## 5. Post-Restore Verification Checklist
Run this SQL on the restored database and confirm counts match your pre-backup snapshot:

```sql
SELECT table_name,
       (xpath('/row/cnt/text()', query_to_xml(format('SELECT count(*) AS cnt FROM %I.%I', table_schema, table_name), false, true, '')))[1]::text::int AS row_count
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;
```

Then smoke-test the app:
- [ ] Sign in as **Admin**, **Coordinator**, and **Sales Rep**.
- [ ] Open `/dashboard` and confirm KPI counts and queue items load cleanly.
- [ ] Open `/leads/new` and `/leads/recurring` and confirm row counts match.
- [ ] Open one Lead Journey and verify notes, activities, and audit logs are intact.
- [ ] Open `/profile` and confirm your name and avatar load cleanly.

---

## 6. Migration Rollback Steps
If a Prisma migration breaks production:
1. **Pause traffic / note the error** (copy the `Ref: <requestId>` shown on the error toast).
2. Restore the latest nightly `clientdesk-backup-YYYY-MM-DD.sql.gz` into a scratch DB (Section 4).
3. Verify row counts and smoke-test against the scratch DB (Section 5).
4. Point Vercel `DATABASE_URL` / `DIRECT_URL` to the verified DB (or roll back the Vercel deployment to the previous working build) and redeploy.

---

## 7. Restore Drill Log
| Date | Backup Used | Target (Scratch / Local) | Duration | Verified By | Result |
|---|---|---|---|---|---|
| _Pending before Jan 1st_ | — | — | — | — | — |
