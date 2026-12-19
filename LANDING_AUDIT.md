# ClientDesk Landing Page Audit (`LANDING_AUDIT.md`)

## 1. Problems Verified in Current Build (`LandingView.jsx` & `landing/*`)

| # | Issue | Evidence |
| :--- | :--- | :--- |
| 1 | Teal/dark-teal field dominates | `LandingView.jsx` wraps the entire page in `bg-[#0E2732]` + `ProofField` full-bleed `#0E2732` canvas; brand colour is treated as background instead of accent. |
| 2 | Decorative particle canvas | `ProofField.jsx` renders 1,400/500 particles behind every section, competing with copy rather than explaining the product. |
| 3 | Small text & dot overlap | Body/meta labels (`text-xs` / `11px`–`12px`) sit directly over moving amber/teal dots in Scenes 1–6. |
| 4 | Seven full-screen scenes | Seven `min-h-screen` sections force excessive scrolling before a visitor understands what ClientDesk actually does. |
| 5 | Minimal navigation | Header has only `BrandLogo` + `Sign in`; no anchor links to Features, How it works, Why ClientDesk, or FAQ. |
| 6 | No full hero product UI | Hero (`Scene 1`) has text + 3 mono stats only; no live-themed Dashboard preview beside the headline. |
| 7 | Self-scored competitor bars | Scene 6 shows internal `9/10 vs 6/10 / 4/10` bars, which read unprofessionally on a public marketing page. |
| 8 | Dark-only, ignores app themes | Hardcodes `#0E2732` / `#D8E8EF` instead of using `index.css` Light (Warm Beige) and Dark (Charcoal Black) tokens or offering a theme toggle. |

## 2. CRM Landing Page Benchmark

| CRM | Hero Pattern | Proof | Feature Presentation | Palette | Adopt | Avoid |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **HubSpot** | Split-screen: outcome headline + primary CTA + right UI mockup | Customer logos + low-friction microcopy | Outcome blocks paired with UI cards | Neutral white canvas + single brand accent | Split hero with live UI mockup; clear primary CTA | Broad multi-cloud bloat |
| **Pipedrive** | Left/centered headline above visual pipeline preview | High-contrast trial CTA + focused sales copy | Visual pipeline & activity focus | Crisp neutral + focused accent | Direct, uncluttered sales-first clarity | Generic stock imagery |
| **Attio** | Bold minimal type + data-dense live-looking table mockup | Dual CTA path + clean record realism | Clean object/table blocks | Neutral off-white/charcoal + restrained accent | Generous whitespace, real-looking UI density | Abstract "agentic" jargon |
| **Close** | High-contrast headline + overlapping communication UI preview | Speed/output proof beside CTA | Outcome-led workflow blocks | High-contrast neutral + bright CTA | Outcome-driven copy ("Built for selling...") | Dark-only lock-in |
| **Zoho CRM** | Benefit-led headline + product interface preview | Scale badges & comparison blocks | Icon-led capability grids | White/neutral grey + corporate accent | Clear structured capability grid | Dense feature-matrix clutter |
| **Salesforce** | Bold headline + modular enterprise grid | Enterprise logos & metrics | Multi-cloud tabs & persona sections | White/slate + brand blue accent | Role-based tabs (Sales rep / Manager / Admin) | Mascot illustrations & heavy jargon |
| **monday CRM** | Action-oriented headline + interactive board mockup | Review aggregates + status clarity | Visual status/stage blocks | Neutral canvas + semantic status hues | Semantic status colors on pipeline UI | Over-saturated multi-color noise |
