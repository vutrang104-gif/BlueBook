# Completed check-in and shared Bluk header

- Completed cards retain their dimensions and original coin. Applied the requested pale mint gradients, border, subtle halo/shadow, 23px success badge (22px mobile), and non-interactive status strip.
- Connector gaps use stronger cyan/blue after completed days and pale blue for remaining days, derived from existing server states.
- Removed the standalone coin, Rewards portal, and duplicate Rewards dropdown entry. One shared coin/balance link sits between Profile and Cart wherever those controls are present.
- Shared balance comes from backend overview responses; Rewards publishes verified overview/claim/reconciliation balances immediately. Other routes refresh on navigation, focus, visibility and cross-tab reward notifications. Stale header requests cannot overwrite published balances. Unknown balances display an ellipsis.
- No backend, reward rules, cart badge, or profile behavior changes in this task.

## Validation

- Frontend production build passed; 52 frontend tests passed.
- Rewards browser suite: 16 checks passed against a disposable PostgreSQL schema, including all requested header routes, one coin/link, Profile–Bluk–Cart order, claim balance updates and persistence, mobile overlap/overflow, concurrent tabs and network recovery.
- Checkout browser regression suite passed.
- Daily card remains 233px tall at 1440×900; game/history placement unchanged.

Screenshots: `frontend/qa-artifacts/rewards-completed-header/header-home.png`, `header-rewards.png`, `desktop-1440.png`, `width-360.png`.
