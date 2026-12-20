# ClientDesk Landing Page Motion Plan

**Date:** 2026-12-20  
**Sources reviewed:** `frontend/MOTION_LEDGER.md`, `frontend/index.css`, `frontend/components/LandingView.jsx`, `frontend/components/landing/FloatingIslandNav.jsx`  
**Constraint check:** CSS + native `IntersectionObserver` + existing `useSlidingIndicator` / `usePresence` hooks are sufficient. **No animation library should be added** (0 KB extra dependency cost, full `prefers-reduced-motion` parity).

---

## Part A — Audit of Existing Motion (`improve-animations`)

| Location | Current implementation | Issue found | Fix |
|---|---|---|---|
| `FloatingIslandNav.jsx:57` | `transition-[max-width,opacity] duration-300 ease-out` | Animates `max-width` (a layout property causing per-frame reflow), uses Tailwind `ease-out` instead of `var(--ease-emph)`, and `showProgressIsland` is dead code (`inStory={false}`). | Remove dead story-rail state and `max-width` transition. |
| `FloatingIslandNav.jsx:171` | `{mobileOpen && <div>...</div>}` | Instant mount/unmount snap with no `opacity`/`transform` reveal or exit. | Wrap with `usePresence(mobileOpen, 140)` for `160ms var(--ease-out)` open / `140ms var(--ease-in)` close (`opacity` + `translateY(-4px)`). |
| `LandingView.jsx:337` | `scroll-smooth` on `[data-testid="landing-scroller"]` | Smooth-scrolls anchor jumps even when `prefers-reduced-motion: reduce` is enabled. | Change to `motion-safe:scroll-smooth`. |
| `LandingView.jsx:364, 569` | `transition-colors duration-150` on primary CTA buttons | Inline `transition-colors` overrides `index.css`'s `button:not(:disabled) { transition: transform 200ms var(--ease-out) }`, causing `:active { scale(0.97) }` to snap instead of ease. | Use `transition-[color,background-color,transform] duration-[140ms] ease-[var(--ease-out)]`. |
| `LandingView.jsx:548-553` | `{isOpen && <p>...</p>}` inside FAQ accordion | Chevron rotates (`duration-150`), while the answer text pops in/out instantaneously with zero reveal. | Animate FAQ answer reveal using `opacity` + `translateY(-4px -> 0)` (`var(--dur-base) var(--ease-out)`). |
| `LandingView.jsx` (overall) | Static sections with no hero or sequence motion | Misses a subtle cue connecting the 3-step pipeline (`Capture -> Verify -> Repeat`) and the `Coordinator approved` proof beat. | Add only the 7 purposeful motions in Part B below. |

---

## Part B — Planned Motion (7 Purposeful Opportunities)

All scroll triggers use `IntersectionObserver` with **`root: scrollerRef.current`** (the `[data-testid="landing-scroller"]` container, not `window`). Only `transform` and `opacity` are animated.

| # | Vocabulary Name & Target | Motive (What it teaches) | Direction & Story Beat | Technique, Duration & Easing | Trigger | Reduced-Motion Fallback |
|---|---|---|---|---|---|---|
| 1 | **Rise & Fade + Stagger** (`Hero` copy → `WorkspacePreview`) | Establishes first-screen hierarchy: headline and CTA anchor first, then the live product preview settles beside them. | Upward settle (`translateY(8px -> 0)`, `opacity: 0 -> 1`) with `60ms` stagger on `WorkspacePreview`. | CSS transition/keyframes, `--dur-base` (`240ms`), `var(--ease-out)`. | Initial mount (first paint; never blocks interaction). | Renders immediately at `opacity: 1; transform: none;`. |
| 2 | **Sliding Pill** (`FloatingIslandNav` active section indicator) | Orients the visitor's scroll position across `Features`, `How it works`, `Why ClientDesk`, and `FAQ` without abrupt weight jumps. | Left ↔ Right along the nav axis (forward = right, back = left). | `useSlidingIndicator` (`translateX` + `width`), `260ms`, `var(--ease-emph)`. | `IntersectionObserver` (`root: scrollerRef.current`, `threshold: 0.35`) + `resize`. | Instant indicator placement (`transition: none`). |
| 3 | **Line Draw + Sequential Stagger** (`How it works`: `01` → `02` → `03`) | Connects `Capture & contact` → `Verify & advance` → `Schedule & repeat` as one continuous pipeline rather than 3 static cards. | Left → Right (`Forward / deeper` progression); `scaleX(0 -> 1)` connector + `translateX(8px -> 0)` per step (`40ms` stagger). | `IntersectionObserver` (`root: scrollerRef.current`, `threshold: 0.2`, once), `--dur-slow` (`320ms`) `var(--ease-emph)` line + `--dur-base` (`240ms`) `var(--ease-out)` steps. | Entering viewport inside `landing-scroller` (plays once). | Connector at `scaleX(1)` and all 3 steps at `opacity: 1; transform: none;`. |
| 4 | **Verified Sweep** (`WorkspacePreview` → `Coordinator approved` badge) | Highlights ClientDesk's core differentiator (*proof-gated stage progression*) once on arrival. | Single teal (`#479AB9`) sweep (`Verified` beat in `MOTION_LEDGER.md`), zero repeat loop. | Single-pass `.crm-verified-sweep` (`--dur-slow` `320ms` `var(--ease-out)`). | Once on mount after hero settle (`300ms` delay). | Static `Coordinator approved` badge (no sweep animation). |
| 5 | **Sliding Pill + Directional Slide** (`Built for your team` role tabs: `Sales Rep` / `Coordinator` / `Admin`) | Lets visitors inspect each role's view without 3 stacked boxes, reinforcing forward/back navigation grammar. | Pill slides Left ↔ Right; panel enters from right (`+8px`) going forward and from left (`-8px`) going back. | `useSlidingIndicator` (`260ms` `var(--ease-emph)`) + `.crm-tab-panel` (`--dir: 1 \| -1`, `--dur-base` `240ms` `var(--ease-out)`). | Click or keyboard selection on role tabs. | Instant tab swap (`animation: none; transform: none;`). |
| 6 | **Rotate + Fade-Rise** (`FAQ` accordion + `Mobile nav` dropdown) | Gives crisp open/close feedback when expanding an FAQ answer or mobile menu without abrupt snapping. | Chevron rotates `180deg`; answer/menu fades in with `translateY(-4px -> 0)`. | Chevron `240ms var(--ease-emph)`; panel `opacity` + `translateY` (`--dur-base` `240ms var(--ease-out)` in, `--dur-fast` `140ms var(--ease-in)` out). | Click, `Enter`/`Space`, or `Escape`/outside-click close. | Instant open/close and chevron state (`transition: none`). |
| 7 | **Tactile Press + Arrow Nudge** (`Primary CTAs` & `Theme toggle`) | Confirms click intent on the main `"Sign in to workspace"` action and keeps light/dark switching seamless. | Press `scale(0.97)`; hover arrow nudges right (`translateX(2px)`, forward = action); theme toggle uses `toggleThemeWithTransition`. | `100ms` press / `200ms` release (`var(--ease-out)`), hover `140ms` (`--dur-fast`). | Pointer hover/active, keyboard focus, or theme click. | No scale or arrow translation; instant theme swap. |

---

## Rejected Candidates (and Why)

- **Feature cards (`FEATURES` 6-card grid) staggered scroll-reveal:** Rejected. Staggering 6 equal cards adds ~300ms of wait time without teaching a workflow relationship; fix hierarchy statically instead.
- **Why-switch comparison (`WHY_SWITCH`) scroll entrance:** Rejected. Comparison points should be readable immediately on scroll with zero delay.
- **Final CTA scroll-triggered bounce/reveal:** Rejected. Repeating hero entrance motion at the bottom adds no new information; keep only tactile hover/press feedback.
- **Continuous pulse/ping on `2-day SLA` or `Rebuy due` badges in `WorkspacePreview`:** Rejected. Decorative infinite loops add visual noise and violate the motion rules.
- **Scroll-scrubbed parallax or particle backgrounds:** Rejected. Competes with text contrast and adds main-thread work for zero comprehension gain.
