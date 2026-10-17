# BlueBook Design System Repair — Phase 3

15 October 2026, Asia/Bangkok. Repository `umbalamana-2205/BlueBook-v2`, branch **nguyentrang3**.

## A. Status

| Area | Status | Verified boundary |
|---|---|---|
| Foundation/token ownership | PASS | Documented canonical roles, actual consumers, compatibility aliases and exceptions |
| Typography | PASS | Task/discovery/card/metadata/nav/Admin role sample; families retained |
| Spacing/density | PASS | Named primitive/semantic policy; comfortable/compact insets and existing geometry retained |
| Surface/radius/elevation | PASS | Stable role aliases and paper overlay variant; no flattening |
| Phase 1/2 regression | PASS | Checked contrast, Profile, grid, actions, overlays, mobile and cinematic cases |

This is a foundation contract plus representative migration, not a whole-site visual/accessibility or whole-Admin certification.

## B. Baseline

Baseline is commit `dd8ffc5` **plus the existing uncommitted Phase 2 working changes**, new modal hook/report and the user's unrelated campaign report edit. HEAD alone does not represent the Phase 3 BEFORE. Phase 1/2 source and artifacts were read and retained. The supplied visual audit's foundation/type/spacing recommendations and limits were read via its extracted copy in Phase 1 artifacts.

Fresh Phase 3 BEFORE and AFTER use synthetic local API fixtures, the same routes/states/viewports and long name. A corrected avatar fixture seeds `avatar_url` in its own disposable schema and asserts an actual avatar image rather than mislabeling a placeholder. No application/customer data was changed. Directory: [.tmp/design-repair-phase3-20261015](.tmp/design-repair-phase3-20261015/).

## C. Files changed

Phase 3 production changes are confined to **nine existing CSS files**:

- `frontend/src/site-shell.css`: foundation definitions, compatibility adapters and responsive title variants.
- `frontend/src/components/books/book-card.css`: shared type/meta/compact action role consumers.
- `frontend/src/customer-experience.css`: UI family adapter, application body, task/discovery/section roles, existing Checkout spacing, named Home serif card variant; retire proven BookCard type dispatch.
- `frontend/src/account-ui.css`: task title/metadata, heading gap and stable panel shape/surface consumers; mobile anatomy retained.
- `frontend/src/features/notifications/notifications.css`: task title and timestamp role consumption; grid/unread/selected logic retained.
- `frontend/src/site-header.css`: nav typography and desktop action-gap role consumption; geometry/mobile/cinematic selectors retained.
- `frontend/src/styles.css`: paper overlay surface/elevation/shape aliases and compact Auth field size/leading; retire old shared card typography.
- `frontend/src/book-detail.css`: retires Related's independent card font-size/leading; layout/clamp stays.
- `frontend/src/admin-polish.css`: current compact Common heading/intro roles, table label12px and stable16px column inset.

No Phase 3 JSX, business handler, backend/API/migration, dependency, font asset or import-order change. Existing Phase 2 JS/test modifications remain present and were not rolled back. No additional production component library or stylesheet was introduced. Tests/artifacts live in the new directory; existing test expectations were not altered in Phase 3.

## D. Foundation inventory findings

[FOUNDATION-INVENTORY.md](.tmp/design-repair-phase3-20261015/FOUNDATION-INVENTORY.md) summarizes the complete source namespace/cluster inventory with runtime evidence. `source-inventory.json` includes declarations, font/spacing/shape/shadow clusters and relevant existing `!important` owners. It is not a count of distinct visible colors or active tokens.

Actual rendered task titles differed: Account24.48/22px, Checkout28px/1.15, Notifications28px/1.5. The same BookCard title was15/14/16px in Catalog/Related/Home; useful author/timestamp information was11px. Surface white/ice and overlay paper had separate literals with stable equivalent meanings. Header already had a stable density/identity; Admin compact30px title/13.5px intro and45/61px table rhythm were retained. Display typography and decorative depth are intentional exceptions.

## E. Canonical token model

Existing brand values → Phase 1 action/foreground/focus semantics; actual spacing primitives8/12/16/20/24/32 → inline/group/section/heading/inset semantics; named complete type roles → task/discovery/card/nav/compact variants → existing component consumption. Root roles are owned by site-shell, with module/composition exceptions explicitly scoped.

New roles have production consumers. The audit found **54 type/spacing/inset/elevation/shape/control definitions with no missing CSS consumer**; it does not claim every inherited legacy property in the entire repo is used. No speculative 50–950 palette or unused component library was added. Existing Phase 1 fg/action/focus/status values remain canonical.

## F. Ownership map

| Layer | Authority | Boundary |
|---|---|---|
| Global foundations | site-shell.css root | Canonical values/role definitions and compatibility adapters |
| Outer customer grid | SiteLayout + shell/page-container | 1400 max, 24/12 gutter; no page-specific replacement |
| Application composition | customer/account/cart/notification owners | Consume roles; keep actual page/group structures |
| Shared BookCard | book-card.css + existing native JSX | Type/action/focus role; pages retain cover/clamp/grid composition |
| Header | site-header.css + existing SiteHeader | Fixed geometry, current family/actions/disclosure; consume metrics |
| Admin | admin-polish.css | Scoped light/dark palette and compact metrics; representative coverage |
| Alice | CinematicHome/cinematic CSS | Display/art/timeline and Phase 2 visibility/input authority |
| Rewards/Membership | rewards/account expressive owners | Game/tier art and decorative depth; Phase 1 functional roles retained |

Import order was audited and retained: font files and legacy/component/page styles → late existing shell token owner → atmosphere adapters → Header/shared card owners. Feature CSS still loads through module imports. Custom-property resolution lets consumers use root roles without reordering all CSS. Some legacy fallback/type declarations remain deliberately; authoritative shared card type properties are retired from their proven page dispatch and consumed in its component owner.

## G. Typography roles

[TYPE-ROLE-MAP.md](.tmp/design-repair-phase3-20261015/TYPE-ROLE-MAP.md) records computed BEFORE, proposed roles and consumers. Size, weight, line-height and tracking form the contract; Admin body reuses common normal weight/tracking instead of duplicating tokens.

- Task title:28px desktop/24px mobile,700,1.25,tracking0; Account/Checkout/Notifications.
- Discovery title: existing36 desktop,30 intermediate,28 mobile,650,1.15,-.55px; Catalog retains prominent discovery hierarchy.
- Card:15px,600,1.35,-.1px; Catalog/Related/Home share metrics. Existing Home serif is explicitly preserved by an editorial family variant; the other families stay as rendered.
- Metadata:12px,400,1.5,0; authors/stock, notification time, Profile helper. Admin table label uses12px/1.5 with retained650/.1px context treatment.
- Section:19px,600,1.3,-.12px; existing commerce grouping.
- Nav:13px,500,1.2,0; existing Header family/padding preserved.
- Body14px/400/1.5; Admin retains30px/720/1.2 title and13.5px/1.55 intro.

No font family, font file or editorial display migration. The final computed-family gate passes for every collected element. An initial Home card family mismatch was found by the comparison and corrected through the named variant before final evidence.

## H. Spacing/density roles

[DENSITY-MAP.md](.tmp/design-repair-phase3-20261015/DENSITY-MAP.md) distinguishes comfortable customer, compact customer/control, compact Admin and expressive composition. Inline8, group16, section24, heading20 and comfortable24/compact16 insets derive from real clusters. Checkout keeps its22px block composition/24 inset and18/16 mobile variant; Header action gap16 and Admin table16 inset are retained through different semantic consumption.

Density includes row/control height, leading, padding and grouping. BookCard Add stays32×32; Admin header/row45/61 and control sizing stay compact. Existing exceptions such as13px shipping row gap and artwork spacing are retained, not globally rounded to an imposed grid. Page outer grid remains shell authority.

## I. Surface/radius/elevation contract

Base white, subtle ice and the page gradient's base stop gain canonical semantics; legacy surface tokens alias them. Soft surface remains a compatibility composition tier. Meaningful control boundaries continue using control-border, separately from default/soft container borders.

Compact icon radius8 and panel radius16 have stable consumers. Pills/capsules/Account outer shape and expressive shapes remain distinct. Low structural panel elevation, dialog and directional drawer roles preserve their original values. Auth/Drawer still use their paper tint and original shadow direction/depth; they were not recolored to generic white/blue. Admin's dark palette/overlay treatment retains its scoped namespace.

## J. Legacy aliases

[TOKEN-MAP.md](.tmp/design-repair-phase3-20261015/TOKEN-MAP.md) distinguishes KEEP/ALIAS/MIGRATE/DEFER/EXPRESSIVE EXCEPTION. `surface`, `surface-ice`, `surface-border`, `surface-border-soft`, `surface-shadow`, `page-base`, `font-ui` and exact-equivalent customer white remain compatibility adapters. Remaining cart/account/Admin values retain their owners until broader equivalence/runtime evidence exists. No legacy token was deleted.

## K. Representative migration

| Area | BEFORE → CHANGE → AFTER | Owner / why |
|---|---|---|
| Catalog | Discovery role implicit; author11 → named discovery + meta12 | Customer/shared card, preserve discovery emphasis |
| Account/Profile | Task title24.48/22 → shared28/24; helper12 unchanged role; shape16 alias | Account owner; coherent task hierarchy, preserve long-name anatomy |
| Checkout | Title28/650/1.15 → task28/24/700/1.25; existing group/inset values become roles | Customer owner; matches task hierarchy without changing shipping/payment flow |
| Notifications | Title28/1.5 and time11 → task title + time12 | Notification owner; same grid and selected/unread distinction |
| Shared BookCard | Type15/14/16 and metadata11 → card15/meta12; retained family variant and navy32 action | Component owner, independent native interactions retained |
| Header | Literal nav/gap → exact named roles | Header owner; no geometry/identity redesign |
| Auth/Drawer | Paper/shadow/shape literals → same semantic variants | Existing overlay style owner; no lifecycle refactor |
| Admin Categories/Common | Title/intro exact values map to compact roles; header label11→12; inset16 stays | Admin owner; representative screen, not whole-Admin standardization |
| Alice/Rewards | Regression only | Expressive source/art/scene metrics preserved |

Shared Account/Common Admin headings naturally affect their other consumers. Those consumers retain layouts/palettes, but complete screenshot coverage of every business form/module is not claimed. Broader component migration, duplicate emergency cascade cleanup and full density architecture are **DEFERRED — REQUIRES LARGER MIGRATION**.

## L. Visual evidence

Fresh **31 BEFORE +31 AFTER** cover Home, Catalog, Detail, Cart, Checkout, Account, Notifications, Payment, Rewards at1440×1000/390×844; Profile long name at390/360 with actual image and placeholder; Auth/Drawer; Admin Categories/dialog; Alice0/1/2. No historical Phase 1/2 screenshot serves as this BEFORE. Separate regression captures are labeled as such.

31 comparison sheets and12 grayscale hierarchy sheets derive from those actual pairs. Grayscale supports hierarchy review, not contrast certification. Full images remain available; not every screenshot must remain pixel-equal.

Intended differences: task title hierarchy, shared card metrics,12px useful metadata/table labels. Unintended family change was corrected. Header geometry/action order, meaningful control mapping and expressive assets are unchanged in checked cases. Four bounded Rewards banner/gift crops have max channel delta0; not a claim of whole-page pixel equivalence. Alice display family and palettes are retained; timeline/asset source was not edited in Phase 3.

## M. Accessibility

Final evidence includes **579 computed/geometry/family/metadata/overflow assertions**, not579 independent features. No failed assertion. Actual browser functional checks measure10 critical pairs: author5.62, placeholder5.47, input boundary3.97, cart counter5.93, navy Add12.54, focus5.30, notice time4.97, selected tab5.30, Profile helper5.62 at both widths. Text checks use4.5 and meaningful boundary/focus3; no whole-site WCAG claim.

No clipping/overlap was found in checked views. Profile full name remains wrapped and complete, helper/action visible at390/360; image and placeholder variants are both captured. Existing intentional BookCard title line clamps remain, with full native link accessible text. Phase 1 focus/foreground aliases remain; no new `!important` or ordinary functional page HEX was introduced.

## N. Phase 1 regression

PASS in checked cases: critical computed contrast; shared navy/32px Add action; Profile long-name/card anatomy; Notification outer width/x equal Header, timestamp/selected/unread semantics; Auth/Drawer paper/readability; Rewards accessibility values/art. Exact pairs are in `functional-verification.json`; comparisons/metrics in `foundation-verification.json`.

## O. Phase 2 regression

| Gate | Result | Evidence |
|---|---|---|
| Dialog | PASS | Actual Auth/Drawer/Admin trap, Escape, restore/backdrop and cart route; nested-helper/busy contract |
| BookCard | PASS | Enter detail/Add, Space/mouse Add in three contexts; supplemental Tab order/single quantity/disabled/cover click |
| Mobile nav | PASS | 390/360 disclosure/hidden/Escape/restore and links; no wordmark overlap |
| Cinematic | PASS |9 dedicated native hash/full reload/visible geometry/Header focus/Tab departure/mouse/Arrow/mobile destination checks |

Phase 2 JS/native anatomy/lifecycle/visibility-versus-input separation was retained. No production preventScroll or ancestor card navigation handler was introduced.

## P. Build/tests

- Final production build: TypeScript/Vite PASS,1701 modules; existing >500KB bundle warning remains.
- Existing frontend suite:67/67 PASS; no Phase 3 expectation changes.
- Main Phase 2 behavior regression:28/28 PASS; cinematic runs separately rather than duplicate timing traces.
- Focused supplement:9/9 PASS.
- Nested modal/busy contract:3 grouped contracts PASS using the actual hook.
- Dedicated cinematic:9/9 PASS.
- Functional contrast/grid/name check:5 grouped cases/10 measured pairs PASS.
- Foundation runtime comparison:579 assertions PASS; final captures have no JS errors, broken images or horizontal overflow.

Temporary QA was corrected for the existing avatar API contract and pending-request teardown; these were fixture issues, not changes to business APIs or weakened production assertions. An intermediate CSS separator mistake in the migration helper was corrected and the final production build passed. Actual failed/partial runs are not presented as final PASS.

## Q. DISCOVERED — OUT OF PHASE 3

| Issue | Reproduction/evidence | Estimate | Owner | Future phase |
|---|---|---|---|---|
| Admin muted/overline and some small status controls remain legacy | Original audit + Categories screenshot/source; broad palette/type not migrated | P1/P2 by actual context; not newly certified | admin-polish/Common consumers | Bounded Admin accessibility/control audit |
| Recommendation article/legacy unreachable review modal | Phase 2 report/source; no shared BookCard nested conflict | P2 candidate | HomePage/Reviews | Native component/lifecycle audit |
| >500KB bundle | Final build warning; no measured user latency claim | P2 investigation | Frontend bundle | Performance task |

No out-of-scope feature repair was performed.

## R. Intentionally not changed

Business/calculations/pricing/inventory/auth/payment/orders/points; backend/API/schema/migrations; art/assets/tier identity; font families/files; Header desktop capsule/branding/actions; Alice timelines and Phase 2 scene authority; whole Admin redesign; global radius/shadow/spacing replacement; full component library; broad CSS/import cleanup. The unrelated campaign report edit remains intact.

## S. Recommended Phase 4

Use the documented roles for bounded remaining component/control variants, prioritize measured Admin/legacy semantic gaps and extend responsive/assistive-technology coverage. Keep compatibility aliases until consumer and dynamic-property evidence permits removal. Treat whole CSS architecture, expressive composition and bundle/performance as separate scopes. Do not implement these recommendations automatically.
