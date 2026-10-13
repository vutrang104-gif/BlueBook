# BlueBook Design System Repair — Phase 1

Status: **PASS for the bounded Phase 1 cases**. Date: 13 October 2026 (Asia/Bangkok). Repository: `umbalamana-2205/BlueBook-v2`, working branch `nguyentrang2`.

Source of truth: the user-supplied `D:/My Files/Downloads/BlueBook-UI-UX-Visual-Audit-3f393a3(1).html`. Read its D1–D3 conflict findings, Profile reflow diagnosis, Notifications alignment finding and G contrast table. The audit's descriptions of its earlier read-only workflow were treated as audit context, not instructions overriding this repair task.

Artifact directory: [.tmp/design-repair-phase1-20261012T164415Z](.tmp/design-repair-phase1-20261012T164415Z/).

## A. Files changed

Production files:

- `frontend/src/site-shell.css`: small shared customer semantic alias/focus contract.
- `frontend/src/components/books/book-card.css` (new): shared compact BookCard action and functional metadata owner.
- `frontend/src/main.tsx`: imports that stylesheet using the existing global CSS convention.
- `frontend/src/customer-experience.css`: retires proven page-specific BookCard action declarations, maps Catalog placeholder/control focus and Account field helpers.
- `frontend/src/styles.css`: removes the old Home-only BookCard action treatment; adjusts four exact Auth/Mini-cart readability declarations in their existing owners.
- `frontend/src/atmosphere.css`: maps the actual Catalog control border to the accessible control role.
- `frontend/src/account-ui.css`: Profile long-name reflow/helper readability, modal field boundary/focus and password-toggle focus.
- `frontend/src/features/notifications/notifications.css`: shared-gutter alignment, metadata, selected/unread/read/focus semantics.
- `frontend/src/site-header.css`: functional counter contrast and Bluk focus; no geometry/theme rewrite.
- `frontend/src/rewards.css`: functional text/state/focus readability; no artwork, layout or game logic changes.

Documentation: this report and the artifact ownership/contrast records. Temporary capture/verification scripts reuse `.tmp/capture-user-routes.cjs` and disposable synthetic API fixtures. No backend, API, database migration, production business handler, animation, asset or existing unit-test implementation was changed.

## B–C. Exact fixes and root owners

| Problem confirmed by audit/runtime | Fix | Root owner | Evidence |
| --- | --- | --- | --- |
| Common informational muted text was 3.79:1 on white; Catalog author/stock and detail helpers inherited it | Accessible muted role aliased into existing `--bluebook-muted` / account/catalog/detail mappings | Site shell semantic roles; shared BookCard metadata | Before/after Catalog + detail captures; measured CSS/screenshot pairs |
| Same shared BookCard add action was navy/green/navy and 32/32/30px | One navy compact control, 32×32px and 8px radius; same hover/focus/disabled contract | `book-card.css` | Computed styles identical in Catalog, Related and Home AFTER |
| Profile format/email helpers were 2.56:1 | Accessible helper color; file-format helper 12px | Account module | Profile metrics and long-name captures |
| Profile mobile placed avatar/name/caption/button/helper in one narrow row | Column composition at Account's responsive owner, full-width readable identity block, original avatar size/actions retained | Account module | 390 and 360px; placeholder and real image variants |
| Notification grid added 58px desktop / 50px mobile from logo anatomy | Uses shell `--page-width`, `--page-max-width` and auto inline margins | Site shell grid + Notification owner | Page x/width match Header outer container in browser verification |
| Notification time and selected tab on-color failed | Muted role + accessible selected blue; unread has tint, existing dot/weight and a left indicator | Notification row/tab owner | Paired page/popover/read-state captures; 3.65→4.97 and 4.23→5.30 |
| Focus rules were module-local, pale, or removed on inputs | Shared visible outline plus separating gap, named inverse for the active dark cinematic zone; map module-specific overrides to it | Site shell role, existing Header/Notification/Account/Rewards overrides | Keyboard focus captures and adjacent-surface contrast measurements |
| Cart badge on-color was 3.91:1 | Deeper shade in its existing clay family, white count retained | Header functional counter role | 5.93:1; dimensions/order/position unchanged |
| Rewards subtitle/empty/turn label were low contrast | Functional muted/info aliases; same game accent/artwork | Rewards functional text owner | 3.46→5.36, 2.42→5.33, 3.94→6.15 |
| Auth password/helper and Mini-cart subtotal helper had clear low-contrast text | Narrow foreground/border changes only | Existing Auth/Mini-cart rules in `styles.css` | Fresh Auth/Mini-cart before/after; focus and open/close verified |

Normal text is checked at ≥4.5:1; meaningful focus/control boundaries at ≥3:1. Native focus that was already strong remains visible; it is normalized to the shared role rather than described as a previous failure. Decorative card dividers are not arbitrarily darkened.

## D. Tokens

Reused: `--bluebook-ink`, `--bluebook-secondary`, `--page-width`, `--page-max-width`, `--page-gutter`, existing white/ice surfaces, Account/Cart/Rewards namespaces, current good navy and blue values.

Aliased: `--bluebook-muted → --fg-muted`; existing Account/Catalog/detail aliases continue to consume that role; `--rw-muted → --fg-muted` for informational text. Legacy namespaces were not renamed/deleted.

Introduced roles:

- Foreground: `--fg-primary` (existing ink alias), `--fg-secondary`, `--fg-muted`, `--fg-placeholder`.
- Control/action: `--control-border`, `--action-primary-bg/fg/hover`, `--action-selected-bg/fg`.
- Focus: `--focus-ring`, `--focus-ring-inverse`, `--focus-ring-gap`.
- Semantics: `--status-success-fg`, `--status-warning-fg`, `--status-danger-fg`, `--status-info-fg`, `--counter-bg`.

`--status-warning-fg` is a reserved semantic role; existing rendered order badges already passed and their treatments were retained. No new `!important` declarations, global radius/shadow rewrite, font replacement or new decorative effect.

## E. Contrast evidence

Full calculations, source foreground/background values, screenshot filenames and method are in [CONTRAST.md](.tmp/design-repair-phase1-20261012T164415Z/CONTRAST.md) and [contrast-results.json](.tmp/design-repair-phase1-20261012T164415Z/contrast-results.json).

| Checked pair | BEFORE | AFTER |
| --- | --- | --- |
| BookCard author/stock on white | 3.79:1 | 5.62:1 |
| Search placeholder on ice surface | 3.04:1 | 5.47:1 |
| Profile format/email helper on white | 2.56:1 | 5.62:1 |
| Notification time / unread surface | 3.65:1 | 4.97:1 |
| Notification selected white text | 4.23:1 | 5.30:1 |
| Header white cart count | 3.91:1 | 5.93:1 |
| Rewards subtitle / actual gradient composite | 3.46:1 | 5.36:1 |
| Rewards empty history text | 2.42:1 | 5.33:1 |
| Rewards available-turn label | 3.94:1 | 6.15:1 |
| Bluk focus / light Header adjacent surface | 2.02:1 | 5.06:1 |
| Notification row focus | 2.00:1 | 4.41:1 |
| Notification action focus | 2.07:1 | 4.56:1 |
| Warm Header focus | 1.74:1 | 4.36:1 |
| Active dark Header focus / actual glass composite | 8.60:1 | 18.17:1 |

Default meaningful control border: `#6b7f9d / #fafcff` is **3.97:1**, replacing the Catalog control's `#d7e5f7 / #fafcff` **1.24:1**. Shared foreground `#536987` is **5.62:1 on white** and **5.47:1 on ice**. The chosen navy/white action is **12.54:1**; existing bright blue `#2467d4 / white` is **5.30:1**.

Ratios use WCAG relative luminance. Foregrounds come from computed CSS, not antialiased glyph pixels. Transparent/gradient-adjacent cases use pixels from fresh screenshots; viewport focus samples account for scroll offsets. This verifies these bounded cases, **not whole-site WCAG compliance**, all glass/artwork regions, screen-reader behavior, zoom or every future state.

## F. BookCard/action mapping decision

BEFORE: Catalog `#0e3268`, 32px; Related `#2e5747`, 32px; Home `#102f50`, 30px. All came from the same React BookCard with page CSS deciding the action role.

AFTER: all three use the existing navy `--action-primary-bg`, white on-color, 32px compact size and 8px radius from the shared component owner. Disabled availability still comes from the server Book flags; no business rule changes.

Eight runtime-only prototypes compare **navy vs bright blue** on Catalog, Checkout, Account and Notifications: `prototype-ink-*` and `prototype-blue-*` in the artifact directory. Both families have accessible candidates. The source does not justify repainting all primary buttons, so the implementation preserves the good existing navy commerce treatment and uses good existing bright blue for selected/info/focus. It standardizes the BookCard role, not every button hue.

## G. Profile mobile

Same synthetic long name in every case: **Nguyễn Thị Minh Anh Trần Hoàng Phương**. Checked at **390×844 and 360×844**, with both placeholder and avatar-image variants. Full name retained, no tiny font/truncation/hidden content/min-width workaround; readable two/three-line hierarchy, original avatar size and actions, no horizontal overflow.

- [BEFORE 390](.tmp/design-repair-phase1-20261012T164415Z/before-profile-long-name-mobile.png) / [AFTER 390](.tmp/design-repair-phase1-20261012T164415Z/after-profile-long-name-mobile.png).
- [BEFORE 360](.tmp/design-repair-phase1-20261012T164415Z/before-profile-long-name-360-mobile.png) / [AFTER 360](.tmp/design-repair-phase1-20261012T164415Z/after-profile-long-name-360-mobile.png).
- Image/placeholder variants: `before/after-profile-long-390-*` and `before/after-profile-long-360-*`.

## H. Notifications

- [BEFORE desktop](.tmp/design-repair-phase1-20261012T164415Z/before-notifications-overview-desktop.png) / [AFTER desktop](.tmp/design-repair-phase1-20261012T164415Z/after-notifications-overview-desktop.png).
- [BEFORE mobile](.tmp/design-repair-phase1-20261012T164415Z/before-notifications-overview-mobile.png) / [AFTER mobile](.tmp/design-repair-phase1-20261012T164415Z/after-notifications-overview-mobile.png).

No logo-width inset. Read/unread/filter/hover/focus retain separate meanings; unread uses a visible indicator plus the existing dot/title weight, selected uses fill/border/weight. Page and popover reuse the same row contract. Clicking an unread item still decreases the server unread count and navigates to its **actual** target. No API, polling, read logic, badge-count or popup-position behavior changed.

## I. Regression evidence

BEFORE overview captures were taken before production CSS edits. Supplementary focus/Alice/state BEFORE captures use a separately built frontend pinned to audit commit **3f393a3**, without reverting the working tree. AFTER uses the final current build. Same synthetic fixture, route, viewport and named state; no historical screenshot is presented as AFTER.

Coverage: Home baseline, Alice 0→1→2, Rewards, Auth, Mini-cart, Account, Catalog/Related, Checkout, status/read/selected and keyboard controls. Alice Header rectangles, palette values and image asset lists compare equal BEFORE/AFTER across all three states. The Header functional counter/focus accessibility treatment changes as reported; its geometry, logo/action order, cinematic palette and transitions do not.

Rewards: existing gift/coin/banner files, art palette, layout, radii and depth retained. Functional text/focus/positive-negative transaction foregrounds use accessible roles. Membership tier artwork untouched.

Bounded static-art crop check: event banner/right gift crop are pixel-identical; left/middle crops show at most 2/255 channel variation in the lower blend/shadow region. Asset/source ownership is unchanged; this is not a claim that every screenshot pixel is identical. Details: `rewards-art-pixel-check.json`.

Auth/Mini-cart: existing paper/sage surfaces and anatomy retained; only confirmed text/boundary/focus readability is touched. Real open/close-button behavior is checked. The preexisting Escape gaps are listed below, not hidden or silently fixed.

No introduced visual regression was found in the checked cases. This is not a whole-Admin/customer visual certification.

## J. Build/tests

- Frontend TypeScript + Vite production build: **PASS**. Existing >500KB bundle warning remains; bundle architecture is outside Phase 1.
- Relevant existing frontend tests: **47/47 PASS** (Home campaign/presentation, Book detail/Related, cart reconciliation and existing operational/moderation helpers). No existing test expectations were changed.
- Real browser baseline verification: **15/15 checks PASS**; AFTER: **16/16 PASS**, with the extra shared-gutter invariant.
- Contrast/focus measurement: **30 checked pairs PASS** for the current measured AFTER cases; see the final `contrast-results.json`.
- Fresh capture runs: no browser JavaScript errors or broken images; no horizontal overflow in the checked 390/360 cases.
- Fixtures use disposable local PostgreSQL schemas; production/application data and external payment services were not modified.

The new QA harness initially assumed Escape dismissal and an order target for the first notification. It was corrected to exercise the existing close buttons and actual API target; Escape/Enter gaps remain recorded as findings. This did not change existing tests or conceal a regression.

## K. Intentionally not fixed / DISCOVERED — OUT OF PHASE 1

- Auth and Mini-cart still do not close with Escape in the pinned baseline or AFTER. Shared dialog lifecycle/focus trapping is explicitly deferred; close buttons work.
- Enter on the nested BookCard add button can bubble to the card's link handler and navigate. Reproduced identically BEFORE/AFTER; record for an event/interaction repair, not this CSS task.
- Keyboard/native focus can scroll the cinematic zone out of view and reset the Header theme. Dark focus was additionally captured with `preventScroll` in the test fixture to measure the truly active dark surface. No cinematic handoff/event logic was rewritten.
- Rendered order badges already met the checked contrast criterion (5.17–6.27:1); their existing treatments were kept. Do not infer a failing rendered state from an overridden legacy declaration.
- No whole-Admin repair, mobile navigation replacement, payment headline/state redesign, Checkout sequencing change, typography/density migration, global radius/shadow cleanup, font replacement, artwork redesign or backend/API work.
- Unchecked states/gradient text regions remain audit candidates. Disabled controls are not treated as normal informational-text contrast failures.

## L. Phase 2 recommendations

1. Address shared dialog behavior, Escape/focus trap/restore and nested BookCard keyboard activation with dedicated interaction tests.
2. Reproduce Header theme handoff and mobile navigation access independently; preserve the capsule geometry.
3. Define typography/density/action variants across customer and Admin after broader screenshot coverage; use role aliases rather than a global repaint.
4. Review unused/overridden declarations only after runtime proof. Audit remaining helper/selected/status states and additional zoom/screen-reader cases separately.

## M. Artifacts and scope flags

[Owner inventory](.tmp/design-repair-phase1-20261012T164415Z/OWNER-INVENTORY.md), `before/after-manifest.json`, `before/after-verification.json`, `action-prototypes.json`, `CONTRAST.md`, `contrast-results.json`, and fresh paired `before-*.png` / `after-*.png`. Side-by-side `compare-*.png` files are generated from those fresh captures. The temporary baseline checkout/build is pinned to the audit commit and its node_modules junction is ignored by Git.

The [artifact index](.tmp/design-repair-phase1-20261012T164415Z/README.md) links **50 BEFORE + 50 AFTER** images, **8 action prototypes** and **7 side-by-side comparisons**; `index.html` provides a local two-column gallery. Active dark Header focus is separately confirmed with state `1`, active `true` and actual surface `rgba(7,22,43,.72)` in the verification metadata.

- Production business logic changed: **NO** (frontend CSS + stylesheet import only).
- Alice expressive visual/animation changed: **NO**.
- Rewards art direction changed: **NO**.
- Header geometry changed: **NO**.
