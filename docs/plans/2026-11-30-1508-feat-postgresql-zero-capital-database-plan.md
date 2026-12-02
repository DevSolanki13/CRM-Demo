---
title: Zero-capital PostgreSQL database optimization
date: 2026-11-30
type: requirements-only
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-brainstorm
execution: code
---

# Zero-capital PostgreSQL database optimization

## Goal Capsule

**Objective:** Keep ClientDesk fast, reliable, and free to host on \$0/month free tiers today while supporting growth to 50–500 concurrent users and 100k–2M CRM records without a database rewrite.
**Means:** Optimize the single PostgreSQL architecture through connection pooling, targeted indexing, cursor pagination, pre-aggregated rollups, HTTP cache headers, and compact history retention.
**Product Authority:** Confirmed scoping synthesis in this brainstorm; existing CRM workflow and migration plans remain separate scope and adopt these database rules.
**Open Blockers:** None.

## Product Contract

### Summary

ClientDesk will run on a single PostgreSQL database optimized to stay fast and compact on free-tier hosting (Vercel Hobby + Supabase or Neon Free 500 MB) for demos and early traction. It eliminates full-table dashboard scans, connection exhaustion, and storage bloat now while preserving clean read/write boundaries so paid-tier scaling or an optional Redis read-through cache can be added later without schema rewrites.

### Problem Frame

As ClientDesk grows toward 50–500 concurrent users and 100k–2M CRM records, live full-table aggregations, offset pagination, frequent polling, and unpooled serverless connections slow down page loads and risk exhausting free-tier limits (500 MB storage and connection caps). Introducing a second database (such as Redis, MongoDB, or an analytics store) right now adds monthly cost and cache-sync complexity before revenue exists.

### Requirements

- R1. PostgreSQL remains the sole system of record for all durable CRM entities, relationships, stage history, and audit trails.
- R2. All list, search, and timeline endpoints use cursor (keyset) pagination and selective field projections so query cost stays flat as tables grow toward 2M rows.
- R3. High-traffic dashboard metrics, badge counts, and historical reports read from pre-computed summary rollups or indexed incremental snapshots instead of scanning full tables on every page load.
- R4. Database access enforces connection pooling and bounded query timeouts compatible with serverless functions and free-tier connection limits.
- R5. Client-facing read endpoints support conditional HTTP caching (`ETag` / `304 Not Modified`) and restrained polling intervals to minimize redundant database queries.
- R6. Binary attachments, large exports, and raw email bodies are never stored inside PostgreSQL rows, keeping database storage lean within the 500 MB free-tier ceiling.
- R7. Background automation jobs use database-native atomic claiming or advisory locks so concurrent workers never duplicate reminders, cycles, or notifications.
- R8. Append-only audit and activity logs enforce bounded retention or archival policies so historical tables do not exhaust free-tier storage.

### Key Decisions

- KD1. Single-database PostgreSQL architecture over PostgreSQL + Redis — saves monthly hosting cost and avoids cache-invalidation bugs while normal indexed CRM queries remain fast (~15–40 ms); Redis remains an easy, non-breaking read-through addition post-revenue.
- KD2. Pre-computed rollups and conditional HTTP caching over live full-table aggregations — prevents 200 ms–1.5 s dashboard/report delays inside PostgreSQL without needing a separate analytics database.
- KD3. Free-tier deployment compatibility (Vercel Hobby + Supabase or Neon Free) — preserves \$0/month operation until capital or a buyer is secured, with upgrades requiring only a connection-string change.

### Scope Boundaries

- **Out of scope:** Redis, MongoDB, Elasticsearch, ClickHouse, or any secondary database or search engine.
- **Out of scope:** WebSocket pub/sub servers or sub-second real-time push infrastructure; lightweight polling with conditional HTTP caching is used instead.
- **Out of scope:** Core CRM feature changes covered by the existing workflow implementation plan (single-Lead migration, mailbox isolation, UI redesign).

### Success Criteria

- Normal indexed CRM reads and writes complete in under 50 ms database time under simulated 100k+ row datasets.
- Dashboard summary and report views load without full-table scans on live CRM tables.
- The full application (frontend, API, daily cron, and PostgreSQL database) deploys and runs within \$0/month free-tier limits without connection exhaustion.
- Upgrading from free-tier PostgreSQL to a paid database plan or adding a read-through cache later requires no breaking schema or data migration.

### Outstanding Questions

- **Deferred to Planning:** Choose between materialized views vs. trigger/job-maintained summary tables for dashboard and report rollups.
- **Deferred to Planning:** Define exact retention/archival windows for `AuditLog` and `AutomationEvent` rows to keep storage well below 500 MB.
- **Deferred to Planning:** Confirm whether Neon Free (auto-wake, no 7-day pause) or Supabase Free is preferred for live buyer demos.
