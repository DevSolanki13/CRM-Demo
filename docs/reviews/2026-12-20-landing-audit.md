# ClientDesk CRM Landing Page Audit

**Date:** 2026-12-20  
**Scope:** `frontend/components/LandingView.jsx`, `frontend/components/landing/FloatingIslandNav.jsx`, `frontend/index.css`, `docs/screenshots/landing-light.png`, `docs/screenshots/landing-dark.png`  
**Positioning reference:** `docs/reviews/2026-12-11-market-competitive-analysis.md`  
**Browser verification:** Inspected live in Playwright at `1440×900`, `1024×768`, `768×1024`, and `390×844` in both light and dark themes (`0px` horizontal overflow across all 8 runs).

---

## Area Scores (out of 10)

| # | Area | Score | Summary |
|---|---|---:|---|
| 1 | Hierarchy & 5-second clarity | 7.5/10 | Strong hero headline and Workspace Preview on desktop; `1024px` shrinks H1 to `43px` and `390px` squeezes the 3-column preview KPIs to `96px`. |
| 2 | Typography | 7.0/10 | Good font pairing (Space Grotesk + Inter + JetBrains Mono), but card body copy is `14px` (`text-sm`) and preview labels drop to `10px`. |
| 3 | Spacing & alignment | 6.5/10 | Clean `1200px` container, but 4 consecutive sections use the exact same `rounded-xl` card grid, flattening rhythm and hierarchy. |
| 4 | Colour & WCAG AA contrast | 7.5/10 | Teal stays well under ~10% of the page; however, active nav link in dark mode (`#2D6F8A` on `#131316`) measures **3.31:1** (fails AA `4.5:1`). |
| 5 | Responsive layout & states | 7.0/10 | Zero horizontal overflow at all 4 breakpoints; `WorkspacePreview` KPI grid stays `grid-cols-3` at `390px` (`96px` wide cards). |
| 6 | Light & dark theme parity | 8.0/10 | Warm beige light (`#F5F2EB`) and charcoal dark (`#09090B`) stay cohesive; hardcoded `#111111` brand mark blends into dark mode without a border. |
| 7 | Copy & positioning | 7.5/10 | Honest, domain-specific B2B copy (no fake logos/metrics); two places still say `"managers"` instead of `"Coordinator"`, and final CTA repeats H1 verbatim. |
| 8 | Accessibility | 6.0/10 | FAQ lacks `aria-controls` / panel `id`, buttons/links lack explicit `focus-visible` rings, and mobile nav dropdown lacks `Escape`/outside-click close. |
| 9 | Performance & code hygiene | 8.5/10 | Zero images, zero `/api/` calls from the landing view, fast paint; `FloatingIslandNav` still carries ~70 lines of dead scroll-story code. |

---

## Issues Table

| ID | Section | Problem | Severity | Exact fix | File & line |
|---|---|---|---|---|---|
| L-01 | Floating Nav (Dark) | Active nav link uses `text-[var(--primary)]` (`#2D6F8A`) over `bg-[var(--surface)]/88` (`#131316`), measuring **3.31:1** contrast (fails WCAG AA `4.5:1`). | **P0** | Change active link class from `text-[var(--primary)]` to `text-[var(--primary-ink)]` (13.64:1 in dark, 8.09:1 in light). | `FloatingIslandNav.jsx:120` |
| L-02 | FAQ Accordion | Accordion buttons have `aria-expanded` but no `aria-controls`, and answer paragraphs have no matching `id` or `role="region"`. | **P1** | Add `id={`faq-btn-${idx}`}` + `aria-controls={`faq-panel-${idx}`}` on each `<button>`, and `id={`faq-panel-${idx}`}` + `aria-labelledby` on the answer container. | `LandingView.jsx:530-554` |
| L-03 | Global Landing Controls | Primary CTA buttons, nav links, theme toggle, and FAQ buttons rely on browser default focus rather than visible `focus-visible` rings matching the app. | **P1** | Add `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-light)]` to interactive buttons and links. | `LandingView.jsx:364, 535, 569` & `FloatingIslandNav.jsx:117, 141, 150` |
| L-04 | Mobile Nav Dropdown | Mobile menu (`mobileOpen`) cannot be dismissed with `Escape` or clicking outside the menu. | **P1** | Add `keydown` (`Escape`) and `pointerdown` outside-click listeners when `mobileOpen` is true. | `FloatingIslandNav.jsx:169-184` |
| L-05 | Hero Preview (`390px`) | KPI grid inside `WorkspacePreview` uses `grid-cols-3` at all widths, compressing each KPI card to `96px` at `390px` and truncating labels. | **P1** | Change `grid-cols-3` to `grid-cols-1 sm:grid-cols-3` so mobile stacks cleanly while desktop stays 3-up. | `LandingView.jsx:242` |
| L-06 | Page Rhythm (Anti-Slop) | Four consecutive sections (`FEATURES`, `HOW_IT_WORKS`, `ROLE_ROWS`, `WHY_SWITCH`) use identical `rounded-xl border bg-[var(--surface)] p-6` card grids, removing visual hierarchy. | **P1** | Break the monotony: render `HOW_IT_WORKS` as a borderless 3-column numbered editorial strip, `ROLE_ROWS` as interactive role tabs (or a 3-row table/list), and `WHY_SWITCH` as 3 clean border-left columns. | `LandingView.jsx:428-516` |
| L-07 | Copy Consistency | `FEATURES` and `WHY_SWITCH` still refer to `"managers"` instead of `"coordinators"` / `"Coordinator"`, conflicting with the rest of the page and app. | **P1** | Replace `"managers"` with `"coordinators"` in `FEATURES[3]` and `WHY_SWITCH[2]`. | `LandingView.jsx:39-40, 100` |
| L-08 | Hero H1 (`1024px`) | `clamp(38px, 4.2vw, 56px)` drops H1 to `43px` at `1024px`, wrapping to 4 lines beside the `WorkspacePreview`. | **P2** | Use `text-[38px] sm:text-[46px] lg:text-[54px] xl:text-[56px]` so `1024px` holds a strong, balanced 3-line headline. | `LandingView.jsx:354` |
| L-09 | Typography Scale | Feature, How-it-works, Role, and Why-switch descriptions use `text-sm` (`14px`) instead of `15px–16px` (`text-[15px]` / `text-base`), making long scanning denser than needed. | **P2** | Bump card descriptions from `text-sm` to `text-[15px] leading-relaxed` (`--ink-muted` still passes AA at >6.8:1). | `LandingView.jsx:439, 469, 488, 509` |
| L-10 | Dark Mode Brand Mark | Brand square hardcodes `bg-[#111111]` without a border, blending into the `#131316` / `#0E0E11` dark surface. | **P2** | Add `border border-white/12` (or `dark:border-[var(--border)]`) on the brand mark wrapper in nav, preview, and footer. | `FloatingIslandNav.jsx:62` & `LandingView.jsx:176, 582` |
| L-11 | Dead Story Code | `FloatingIslandNav` still includes unused story-rail props and components (`inStory`, `progress`, `day`, `currentStepName`, `RAIL_STEPS`, `ClosingRing`), and `LandingView` passes `inStory={false}`. | **P2** | Remove the unused story-rail props and `ClosingRing` SVG from `FloatingIslandNav.jsx` and the `inStory={false}` prop from `LandingView.jsx`. | `FloatingIslandNav.jsx:5, 14-44, 69-112` & `LandingView.jsx:345` |
| L-12 | Anchor Scroll & Final CTA | `scroll-smooth` ignores `prefers-reduced-motion`, mobile nav shows a redundant `"CRM"` text chip, and the final CTA repeats the hero H1 verbatim. | **P2** | Replace `scroll-smooth` with `motion-safe:scroll-smooth`; remove the `"CRM"` mobile filler chip; vary the final CTA heading (e.g., *"Ready to run your pipeline on proof?"*). | `LandingView.jsx:337, 561` & `FloatingIslandNav.jsx:133-135` |

---

## `design-taste-frontend` Anti-Slop Check

- **Flagged:**
  - **4× identical card grids (`L-06`):** `FEATURES`, `HOW_IT_WORKS`, `ROLE_ROWS`, and `WHY_SWITCH` all render identical `rounded-xl border bg-[var(--surface)] p-6` boxes, creating uniform visual weight.
  - **6× icon-in-square tiles:** `FEATURES` wraps every Lucide icon in an identical `h-9 w-9 rounded-lg bg-[var(--primary-subtle)]` box (`LandingView.jsx:434-436`).
- **Passed:**
  - No filler gradients, no neon glows, no glassmorphism cards, no fake testimonials/logos/user counts, no unshipped AI/WhatsApp claims, and teal stays strictly an accent (<5% area).

---

## Benchmark vs Zoho CRM, HubSpot & Pipedrive

- **Adopt from Pipedrive / HubSpot:** Break up card monotony by using **interactive role tabs** (`Sales Rep` / `Coordinator` / `Admin`) and a borderless numbered **01 / 02 / 03** workflow strip instead of four stacked card grids.
- **Avoid:** Mega-navigation dropdowns, inflated customer-count banners, generic stock-photo portraits, and multi-product upsell grids. ClientDesk's honest *"Sample workspace data"* preview and *"Provisioned by your administrator"* footer fit a focused B2B workflow CRM far better.

---

## Keep, Don't Touch

- **Hero thesis & subhead** (`LandingView.jsx:355-360`): Clear, outcome-led, and immediately explains the sample + repeat-order niche.
- **Live-themed `WorkspacePreview`** (`LandingView.jsx:127-297`): Built from real app tokens so light/dark switching works seamlessly with zero screenshots or broken image assets.
- **Theme parity & restraint** (`index.css:104-246`): Warm beige light (`#F5F2EB`) and charcoal dark (`#09090B`) with teal strictly as a subtle accent.
- **Honesty guardrails**: Clear *"Sample workspace data"* badge, zero invented logos or testimonials, and zero roadmap features disguised as shipped.
- **Zero horizontal overflow**: `0px` overflow verified at `1440px`, `1024px`, `768px`, and `390px`.

---

## Recommended Fix Order (12 items)

1. **L-01 [Fixed]:** Fix dark-mode active nav link contrast (`text-[var(--primary-ink)]`).
2. **L-02 [Fixed]:** Add `aria-controls` and panel `id`s to the FAQ accordion.
3. **L-03 [Fixed]:** Add consistent `focus-visible` rings to all landing buttons and links.
4. **L-04 [Fixed]:** Add `Escape` and outside-click dismissal to the mobile nav menu.
5. **L-05 [Fixed]:** Change `WorkspacePreview` KPI grid to `grid-cols-1 sm:grid-cols-3`.
6. **L-06 [Fixed]:** Differentiate section layouts (`HOW_IT_WORKS` borderless strip, `ROLE_ROWS` interactive role tabs, `WHY_SWITCH` border-left columns, inline feature icons).
7. **L-07 [Fixed]:** Align `"managers"` → `"coordinators"` in `FEATURES` and `WHY_SWITCH`.
8. **L-08 [Deferred]:** Tune hero `h1` responsive sizing at `1024px` (P2).
9. **L-09 [Deferred]:** Increase card body text from `14px` to `15px` (P2).
10. **L-10 [Deferred]:** Add a subtle border to `#111111` brand marks for dark-mode separation (P2).
11. **L-11 [Deferred]:** Remove dead story-rail code from `FloatingIslandNav.jsx` (P2).
12. **L-12 [Deferred]:** Use `motion-safe:scroll-smooth`, remove the redundant mobile `"CRM"` chip, and vary the final CTA headline (P2).
