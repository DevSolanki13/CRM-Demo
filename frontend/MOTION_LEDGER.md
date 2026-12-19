# Internal App Motion Ledger — ClientDesk CRM

Shared directional grammar with the landing page:
- **Forward / deeper** = enters from right
- **Back** = enters from left
- **Verified** = single teal (`#479AB9`) sweep
- **Overdue** = amber (`#965700`) pulse once, then static
- **Repeat cycle** = clockwise

| Animation | Motive | Direction | Story Beat | Duration |
| :--- | :--- | :--- | :--- | :--- |
| View transition (`app-main`) | Keep chrome anchored while workspace views swap | Crossfade + 4px rise | Navigation | `160ms` (`--ease-out`) |
| List → DetailDrawer morph | Preserve spatial continuity from row/card to detail | Shared element (`view-transition-name`) | Deeper inspection | `180ms` (`--ease-out`) |
| Skeleton → content stagger | Reveal loaded rows without layout jump | Opacity + 4px settle, 30ms stagger (cap 8) | Data arrival | `180ms` |
| Pipeline card move (FLIP / sweep) | Confirm legal stage transition with proof | Left → Right / single teal sweep | Stage governance | `280ms` |
| Blocked target column edge | Signal stage gate requirement without harsh shake | Calm amber edge highlight | Governance block | `180ms` |
| Manager approve check draw | Confirm verification receipt once | Stroke draw (teal) | Stage approved | `240ms` |
| Manager reject state | Show rejection cleanly without jarring motion | Color + text shift (no shake) | Stage rejected | `120ms` |
| KPI `CountUpValue` | Anchor initial workspace metrics on first reveal | Numeric count-up (once per key) | Team Pulse | `480ms` |
| `RebuyRing` progress & overdue tick | Visualize repeat order cycle and overdue alert | Clockwise arc + single amber pulse | Recurring rebuy | `280ms` |
| Header dropdowns (`details`) | Clean reveal without blocking navigation | Opacity + 4px drop; close on route/Esc/outside | Chrome utility | `120ms` |
| Sidebar rail collapse/expand | Reclaim horizontal space for dense boards | Width + label opacity fade | Workspace focus | `180ms` |
