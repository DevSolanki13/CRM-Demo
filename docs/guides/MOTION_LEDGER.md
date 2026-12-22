# Internal App Motion Ledger — ClientDesk CRM

Shared directional grammar with the landing page:
- **Forward / deeper** = enters from right
- **Back** = enters from left
- **Verified** = single teal (`#479AB9`) sweep
- **Overdue** = amber (`#965700`) pulse once, then static
- **Repeat cycle** = clockwise

| Animation | Motive | Direction | Story Beat | Duration |
| :--- | :--- | :--- | :--- | :--- |
| View transition (`app-main` / `.crm-view-enter`) | Keep chrome anchored while every workspace view & post-login Dashboard enters smoothly | Crossfade + 8px rise | Navigation | `140ms` out / `240ms`–`260ms` in (`--ease-out`) |
| Full-screen route (`app-screen`) | Smooth Landing ↔ Login ↔ Workspace transitions without snapping | Crossfade + 10px settle (`.crm-screen-enter` fallback) | Auth / entry | `200ms` out / `340ms` in (`--ease-out`) |
| Workspace tab pills & mode toggles (`Settings`, `Leads`, `LeadJourney`, `Tasks`, `Dashboard`, `Employees`, `DetailDrawer`) | Orient direction across sub-views & `List/Board/Cards/Queue` toggles without snap | Sliding pill (`260ms`) + `8px` directional slide (`--dir`) | Sub-view switch | `260ms` / `240ms` |
| List → DetailDrawer morph | Slide-over inspection without losing context | Slide from right (`300ms` in / `220ms` out) | Deeper inspection | `300ms` / `220ms` (`--ease-emph`) |
| Skeleton → content stagger | Reveal loaded rows without layout jump | Opacity + 4px settle, 30ms stagger (cap 8) | Data arrival | `180ms` |
| Pipeline card move (FLIP / sweep) | Confirm legal stage transition with proof | Left → Right / single teal sweep | Stage governance | `280ms` |
| Blocked target column edge | Signal stage gate requirement without harsh shake | Calm amber edge highlight | Governance block | `180ms` |
| Manager approve check draw | Confirm verification receipt once | Stroke draw (teal) | Stage approved | `240ms` |
| Manager reject state | Show rejection cleanly without jarring motion | Color + text shift (no shake) | Stage rejected | `120ms` |
| KPI `CountUpValue` | Anchor initial workspace metrics on first reveal | Numeric count-up (once per key) | Team Pulse | `480ms` |
| `RebuyRing` progress & overdue tick | Visualize repeat order cycle and overdue alert | Clockwise arc + single amber pulse | Recurring rebuy | `280ms` |
| Header dropdowns (`details`) | Clean reveal without blocking navigation | Opacity + 4px drop; close on route/Esc/outside | Chrome utility | `140ms` (`--ease-out`) |
| Sidebar rail collapse/expand | Reclaim horizontal space for dense boards | Width (`240ms`) + label opacity (`140ms`) | Workspace focus | `240ms` (`--ease-out`) |
| Landing hero `SplitWords` & settle | Anchor headline/CTA first, then product preview | Upward clip settle (`28% -> 0`) + `60ms` stagger | First-screen clarity | `240ms` (`--ease-out`) |
| Landing `WorkspacePreview` gate sweep | Highlight proof-gated approval once on arrival | Single teal (`#479AB9`) border sweep | Stage governance | `280ms` (`--ease-out`, `220ms` delay) |
| Landing nav & role sliding pills | Show current section / active role without snap | Left ↔ Right (`translateX` + `width`) | Spatial orientation | `260ms` (`--ease-emph`) |
| Landing `How it works` sequence | Connect `01 -> 02 -> 03` as one pipeline | Left → Right (`scaleX` line + `8px` step stagger) | Pipeline progression | `280ms` / `240ms` |
| Landing role panel & FAQ reveal | Directional tab feedback & smooth FAQ expand | Forward right (`+8px`) / back left (`-8px`); FAQ `-4px` fade-rise | Interactive clarity | `240ms` (`--ease-out`) |
| Landing mobile nav menu | Interruptible reveal/dismissal on `<820px` | Opacity + `-4px` drop (`usePresence`) | Mobile navigation | `160ms` in / `140ms` out |
| Landing CTA press & arrow nudge | Confirm primary action click & forward intent | `scale(0.97)` press + `2px` right arrow nudge | Workspace entry | `100ms` / `140ms` |
