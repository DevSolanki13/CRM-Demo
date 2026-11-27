# 🚀 Antigravity Skills & Commands Reference Guide

A categorized reference of all installed skills, agents, and plugins for the **CRM Demo** project. Use this cheat sheet whenever you need Antigravity to perform specialized tasks.

---

## 📌 Quick Navigation

1. [High-Impact Skills for this CRM Project](#1-high-impact-skills-for-this-crm-project)
2. [Compound Engineering (`ce-*`)](#2-compound-engineering-ce-)
3. [21st.dev Component Library (`21st-*`)](#3-21stdev-component-library-21st-)
4. [Codebase Intelligence & Architecture (`graphify`)](#4-codebase-intelligence--architecture-graphify)
5. [Senior SDLC & Testing Skills](#5-senior-sdlc--testing-skills)
6. [Specialized Subagents (Personas)](#6-specialized-subagents-personas)
7. [Commands & Workflow Automation](#7-commands--workflow-automation)
8. [Database & Backend Patterns](#8-database--backend-patterns)
9. [How to Invoke Any Skill](#9-how-to-invoke-any-skill)

---

## 1. High-Impact Skills for this CRM Project

These are the most frequently used skills specifically tailored for our React + Node + Prisma + Supabase stack:

| Skill | Best For | Example Prompt to Antigravity |
| :--- | :--- | :--- |
| `graphify` | Understanding dependencies, call graphs, and models across the CRM | *"Run `graphify` on the workspace and map how Recurring Leads connect to Deals."* |
| `21st-cli-use` | Finding and installing polished UI components without writing CSS from scratch | *"Use `21st-cli-use` to find a modern metrics card with sparkline charts for the dashboard."* |
| `ce-work` | Executing feature development cleanly following the project's standards | *"Use `ce-work` to implement the new export button on the Leads view."* |
| `ce-code-review` | Thorough pre-commit review checking edge cases and regressions | *"Run `ce-code-review` on my changes before I commit."* |
| `smart-fix` | Finding and fixing complex bugs across state, controllers, and database | *"Use `smart-fix` to resolve why the renewal badge count isn't updating."* |
| `postgres-patterns` | Optimizing raw queries, indexing, and handling large data volumes | *"Apply `postgres-patterns` to optimize our workspace summary query."* |

---

## 2. Compound Engineering (`ce-*`)

Built by EveryInc to enforce clean, compounding software development where every change makes the next one easier.

### Planning & Ideation
* **`ce-brainstorm`**: Divergent thinking and requirements discovery before touching code.
  > *"Use `ce-brainstorm` to explore features for lead reassignment workflows."*
* **`ce-plan`**: Breaks large user stories into small, verifiable, atomic engineering steps.
  > *"Run `ce-plan` for adding bulk email capabilities to contacts."*
* **`ce-ideate`**: Generate architectural or UX options when you have multiple directions.
* **`ce-pov`**: Pressure-test a feature from the perspective of an end user or customer.

### Build & Execution
* **`ce-work`**: Executes an implementation plan incrementally with verification gates.
* **`ce-prototype`**: Quickly builds a working MVP or proof of concept.
* **`ce-simplify-code`**: Refactors bloated or redundant logic into concise, maintainable code.
* **`ce-noslop`**: Enforces high UI/UX craft, eliminating generic or low-quality layouts.
* **`ce-polish`**: Final polish pass for styling, spacing, typography, and micro-interactions.
* **`lfg`**: High-conviction rapid implementation mode for small, well-defined tasks.

### Testing & Debugging
* **`ce-debug`**: Systematically isolates bugs through root-cause analysis.
* **`ce-test-browser`**: Verifies web UI workflows and responsive layouts.
* **`ce-dogfood`**: Tests the application end-to-end as if using it in production.
* **`wtf`**: Quick incident triage when something completely breaks unexpectedly.

### Reviews & Shipping
* **`ce-code-review`**: In-depth code review against project standards and edge cases.
* **`ce-doc-review`**: Ensures documentation, schemas, and READMEs stay in sync with code.
* **`ce-commit` / `ce-commit-push-pr`**: Generates clean conventional commits and automated PRs.
* **`ce-compound`**: Captures lessons learned, gotchas, and patterns so future AI sessions never repeat mistakes.

---

## 3. 21st.dev Component Library (`21st-*`)

Provides instant access to 12,000+ modern React, Tailwind CSS, and shadcn/ui components.

* **`21st-cli-use`**: Search, inspect, and install components, themes, or templates.
  > *"Search `21st` for an interactive pipeline stage progress bar."*
* **`21st-ui-build`**: Rapidly build screens by combining components from the 21st registry.
* **`21st-design-sync`**: Sync color palettes, typography, and design tokens into Tailwind.
* **`21st-registry`**: Publish or manage your own reusable components.
* **`21st-ui-review`**: Audits component styling consistency and accessibility.

---

## 4. Codebase Intelligence & Architecture (`graphify`)

* **`graphify`**: Converts the codebase into an AST knowledge graph without external vector stores.
  * Traces call paths: *"What files and functions call `getWorkspaceSummary`?"*
  * Impact analysis: *"If I change `LeadRecurrence`, what controllers and views are affected?"*
  * Architecture mapping: *"Give me an architectural diagram of our stage gate system."*

---

## 5. Senior SDLC & Testing Skills

Curated production-grade workflows from Addy Osmani:

* **`spec-driven-development`**: Writes crisp product specs, schemas, and acceptance criteria first.
* **`test-driven-development`**: Follows strict red-green-refactor discipline.
* **`code-review-and-quality`**: Reviews against enterprise code quality guidelines.
* **`context-engineering`**: Optimizes context and prevents token waste during long tasks.
* **`debugging-and-error-recovery`**: Traces call stacks and state transitions to uncover silent failures.
* **`browser-testing-with-devtools`**: Automates Chrome DevTools to verify responsive layouts and forms.
* **`security-and-hardening`**: Audits input validation, SQL injection risks, and auth policies.
* **`performance-optimization`**: Diagnoses bundle sizes, slow re-renders, and slow queries.
* **`documentation-and-adrs`**: Writes clear Architecture Decision Records (ADRs).

---

## 6. Specialized Subagents (Personas)

Spawn dedicated agents for focused work:

* **`architect`**: Designs scalable system architecture and evaluates technical trade-offs.
* **`planner`**: Decomposes complex milestones into phased implementation roadmaps.
* **`code-reviewer`**: Acts as a strict peer reviewer for diffs and pull requests.
* **`security-reviewer`**: Audits auth boundaries, role permissions (RBAC), and sanitization.
* **`database-reviewer`**: Reviews Prisma models, relations, SQL migrations, and indexing.
* **`build-error-resolver`**: Automatically analyzes build or bundling failures and applies fixes.
* **`refactor-cleaner`**: Removes technical debt, dead code, and unused dependencies.

---

## 7. Commands & Workflow Automation

Single-command workflows for common development tasks:

* **`smart-fix`**: Automatic multi-step diagnosis and repair of reported issues.
* **`full-stack-feature`**: End-to-end feature creation (DB migration → Backend route → Frontend UI).
* **`accessibility-audit`**: Tests WCAG compliance, keyboard navigation, and screen readers.
* **`incident-response`**: Rapid troubleshooting and containment for production issues.
* **`deps-audit` / `deps-upgrade`**: Checks for vulnerable or outdated npm packages.
* **`data-validation`**: Creates runtime validation schemas (Zod/Joi) for API payloads.

---

## 8. Database & Backend Patterns

From `everything-antigravity`:

* **`postgres-patterns`**: Best practices for PostgreSQL queries, transactions, and concurrency locks.
* **`prisma-expert`**: Optimizing Prisma queries, batching (`findMany`, `$transaction`), and relations.
* **`backend-patterns`**: RESTful API design, middleware pipelines, and error handling.
* **`strategic-compact`**: Summarizes long debugging logs and conversation history without losing key context.

---

## 9. How to Invoke Any Skill

You can activate any skill simply by mentioning its name in your prompt:

1. **Direct Mention:**
   > *"Please use `ce-plan` to break down the task of adding recurring lead filters."*
2. **Slash Command Style:**
   > *"`/graphify` the project so we can see all component relationships."*
3. **Role Assignment:**
   > *"Act as the `database-reviewer` and check our latest Prisma migrations."*
4. **Natural Language:**
   > *"Check 21st for a Kanban board card component with tag pills."*
