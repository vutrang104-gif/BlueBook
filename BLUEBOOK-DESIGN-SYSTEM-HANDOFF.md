# BlueBook design-system handoff

Repair program closed16 October2026 with an owned backlog. Current implementation, not a new component library. Use [FINAL-SYSTEM-STATE](FINAL-SYSTEM-STATE.md) for ownership and [backlog](BLUEBOOK-POST-REPAIR-BACKLOG.md) for limits.

## A. Architecture

Existing brand/spacing primitives → semantic roles in site-shell → explicit component contracts → domain composition. Consumers opt in rather than replacing every legacy selector. API/domain state remains owned by features; presentation helpers describe existing facts without controlling transactions. Legacy aliases and expressive themes coexist intentionally.

## B. Canonical owners

| Responsibility | File |
|---|---|
| Foundations/grid/type/density | frontend/src/site-shell.css |
| Customer composition/family adapter | customer-experience.css; account-ui.css; existing domain styles |
| Native Action / Field / surface / status contracts | components/Action.tsx; components/core-controls.css |
| Shared composite BookCard | components/books/BookCard.tsx and book-card.css |
| Header geometry/nav/scene palette consumption | components/layout/SiteHeader.tsx and site-header.css |
| Blocking overlay lifecycle | components/useModalLifecycle.ts; actual overlay compositions remain separate |
| Account portal task modal | pages/account/AccountModal.tsx |
| Feedback | components/Toast.tsx; qa-fixes.css for existing presentation/Admin placement |
| Commerce presentation | pages/commerce.css; paymentPresentation.ts; account/orderPresentation.ts |
| Account presentation | pages/account/account-contracts.css |
| Admin palette / mutation semantic adapter | admin-polish.css |
| Admin selector mechanics / opt-in styles | admin/components/useSelectorPopup.ts; selector-controls.css |

Paths above are under frontend/src unless prefixed. main.tsx keeps existing import order, with core/domain contracts after legacy layers. Do not move imports globally merely to make a local override win.

## C. Typography roles

Roles include size, weight, leading and tracking, not just a font-size variable. Task title28px desktop/24px mobile; discovery36px with30/28 responsive steps; section19px; shared card15px; metadata12px; body14px; nav13px. Admin retains title30px/720/1.2 and body13.5px/1.55. UI Inter, existing Header DM Sans and Home editorial serif remain distinct. Metadata12 is a product readability target, not a claimed WCAG minimum font size. Do not globally normalize h1/h2 tags: their hierarchy depends on domain composition.

## D. Density model

Comfortable native form/action44px, compact40px, BookCard icon Add32px. Inline8/group16/section24/heading20 and comfortable24/compact16 insets reflect real anatomy. Customer outer grid has1400 maximum and24/12 gutters. Chips/popups/tables/expressive CTAs can keep their justified sizes; density is not a global min-height rewrite.

## E. Action/Field/Card/Dialog/Toast contracts

**Action:** native button, default type=button; actual submit callers explicitly set type=submit. Variants primary/secondary/danger; comfortable/compact. loading disables, exposes aria-busy and a meaningful name; hidden normal label reserves width. Caller supplies existing busy state and protects synchronous handler entry where needed. Routing uses Link/NavLink, optionally existing style attributes, not button impersonation.

**Field:** keep native label/input/select/textarea. Opt into data-control/data-density. Use associated helper/error IDs; aria-invalid only for a known field-specific failure. General server errors remain alerts/form descriptions. Readonly/disabled is a real control state; pointer-events alone is insufficient. Do not introduce validation or policy while styling.

**Card/surface:** static grouping uses shared style, not a universal Card component. Navigation-only Home recommendation is a native Link. Shared BookCard is composite: native detail link plus independent Add button, no interactive ancestor. Pages still own cover/grid/clamp/editorial composition.

**Dialog:** Auth, Drawer and Admin Common consume useModalLifecycle for initial focus, visible-control Tab containment, top-stack Escape, body lock, restoration and optional busy closure. AccountModal retains its existing portal implementation. Nonmodal nav/menu/popover patterns do not inherit a blocking trap. Verify actual nested families before composing unrelated legacy dialogs; no universal Modal rewrite is authorized by this handoff.

**Toast:** use existing success/error/info API; status for success/info, alert for errors. Existing3000ms/4500ms plus180ms dismissal remains. Admin mobile bottom placement is scoped to Admin; customer placement remains separate. Do not add a reset-success toast to a flow whose result already closes/clears unless product behavior is explicitly changed.

## F. Selector contract

AuthorMultiSelect is a multi-value editable autocomplete plus a separate quick-create action; BookFilter is single-value editable combobox. Active descendant references a mounted option; keyboard-active and committed selection differ. Result options are outside Tab order; input retains focus for arrows/Enter. Escape closes popup before parent modal; list scrolling follows active row without scrolling the page. Only dismissal/list-scroll mechanics are shared.

Promotions/Campaign targets are always-visible searchable native-button lists, not forced comboboxes. Search Enter must not submit the parent form; native Tab/Enter/Space reach selection controls. Promotions selecting/removing returns focus to search; scope/dependent creative rules stay with parent domain. Native selects remain native. Customer AddressForm administrative selectors remain a distinct unaudited family; Admin helper must not be copied blindly across it.

## G. Customer vs Admin differences

Shared semantics do not imply identical palettes, density or composition. Admin keeps compact tables/light-dark surfaces and scoped semantic adapters. Customer task forms are generally comfortable; Header and BookCard have compact exceptions. Data attributes opt into contracts; broad page button selectors must not redefine those states. Existing dark disabled/placeholder specificity overrides are deliberate repair code, not automatically dead duplication.

## H. Expressive exceptions

- Alice: renderer-owned assets, display typography, scene palette, GSAP timelines and visible-scene Header authority.
- Rewards: coin/gift/banner art, game depth and emphasis; functional text/control semantics remain readable.
- Membership: tier artwork/palette/identity and progress formulas; tier identity is not transaction status.
- Home editorial BookCard: existing serif family through scoped type-card-family; shared functional metrics/actions still apply.

Do not repaint these as generic task panels or apply a blanket Header recolor.

## I. Interaction rules

Use native links for navigation and buttons for actions; browser modifier/middle-click behavior must survive. No clickable ancestor wrapping independent controls. Use route links/current state for navigation, pressed native filters for toggles, actual tab model only for same-context panels. Consume existing modal/popup Escape priority and preserve focus deliberately.

Async guards belong to the actual request owner. A synchronous ref gate can protect same-turn entry; render busy supplies feedback, not server idempotency. Release in finally on success/error, keep input as existing UX expects, allow deliberate retry, and verify actual request counts. Do not share profile/upload/reset busy state simply because operations appear on the same page. Never log credential material in QA.

## J. Things future developers must NOT do

- Add page-specific functional save/error/loading colors when an existing semantic role fits.
- Turn route navigation into fake tabs/buttons or restore ancestor key/click dispatch around independent actions.
- Merge customer/Admin control density or all surfaces/radii globally.
- Replace native selects for appearance; invent ARIA that behavior does not implement.
- Treat theme/compatibility declarations or !important as dead without consumer/dynamic/variant/runtime proof.
- Normalize tier/art identity to business status or recolor Header independently of scene visibility.
- Rely only on a late disabled render to prevent duplicate requests; claim backend concurrency safety from a UI guard.
- Fix Membership period or password policy by guessing which side is authoritative.
- Import QA scripts/fixtures into production, expose credentials in screenshots/results, or commit local evidence automatically.

## K. Regression strategy

Create an impact map before tests. Test changed owner and real downstream consumers, not every prior phase. Local Home navigation change needs Home link tests; isolated Admin owner needs its actual modal/request/feedback. Shared Action/Modal/Field/Toast changes require representative affected consumers. No changed dependency means no historical browser rerun. Standard cheap unit suite and production build remain normal validation.

Require fresh baseline only for changed areas. Record behavior/focus/requests/DB booleans before visual evidence; screenshots support, not replace, those assertions. Historical Phase1–9 reports state when/where checks passed; they are not current whole-site certification. This final phase verified Home only plus73 standard tests and build. Preserve local evidence separately; do not sum phase assertion counts into a quality score.

Root handoff/state/summary/backlog/final report are intended repository documentation. Keep Phase1–10 reports as an audit trail; do not delete/rewrite them to hide historical limits. `.tmp` is local/ignored, so its links require this workspace; publishing a curated redacted evidence bundle needs explicit authorization. No commit/push was performed.
