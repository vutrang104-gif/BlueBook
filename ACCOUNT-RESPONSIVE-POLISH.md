# BlueBook Account Responsive Polish

Preview: http://127.0.0.1:5174.

## Root Cause

The bordered Account shell had `min-height: 849px`, copied from desktop presentation geometry. Its narrow-screen rule also enforced `min-height: calc(100dvh - 175px)`. Both stretched short pages internally. An inherited `.address-list { max-width: 820px }` additionally left unused horizontal space at larger widths.

## CSS/Layout Changes

Application changes are confined to `frontend/src/account-ui.css`:

- Both shell minimum heights changed to zero; height remains automatic.
- Account-only root flex layout uses `min-height: 100dvh`, with main taking remaining page space. The inner bordered panel retains its natural content height. Footer remains after content; spare viewport space sits outside the panel.
- Bounded shell/header width is 1536px. Sidebar uses `clamp(220px, 19vw, 272px)` with flexible content. Mobile retains horizontal navigation.
- Content padding responds to width; navigation rows are 44px desktop and 40px mobile.
- Page titles use `clamp(22px, 1.7vw, 26px)`; subtitles are 13px. Heading/subtitle gaps are 20px/8px.
- Address-list width cap removed only within Account.

`frontend/qa-account-ui.cjs` additionally captures 1792×1120 and one-address/empty-address states at all five requested widths. No Account component logic, backend, API or dependencies changed in this follow-up.

## Address Page

Count/section/card gaps tightened to 8–16px. Default address card uses a real grid: flexible primary information and a 172px helper column; footer spans both. Recipient is 15px and full address is 13px. Card height follows content. Helper is in normal grid flow, with 12px padding, subdued text and background. Existing narrow-screen behavior hides the redundant helper.

Dashed add-address action reduced from 116px minimum height to 76px, with 16px padding and a 40px icon. Click target, labels and existing button behavior remain intact.

## Viewports Visually Checked

Actual Edge browser screenshots were opened and visually inspected, in addition to geometry checks:

- 1792×1120: bounded shell/header align; cards use available width; extra height stays outside panel.
- 1440×1024: compact title/helper/action hierarchy; short panel ends after content.
- 1366×768: balanced sidebar/content; compact address cards and accessible actions.
- 1366×600: content naturally scrolls beyond viewport; no forced inner blank surface; modal body scrolls while actions remain accessible.
- 1024×768: reduced padding/sidebar, primary address readable, redundant helper hidden.
- 390×844 additionally checked for navigation, overflow and modal behavior.

Inspected one/multiple/empty Address Book screenshots and representative Membership, Voucher, Refund, Security and Orders screenshots. Long membership/security/refund content intentionally grows and may require scrolling on short laptops. No automatic scaling to fit all content into one viewport was introduced.

Evidence: `frontend/qa-artifacts/account-ui/`, including `addresses-*`, `addresses-one-*`, `addresses-empty-*`, other Account screenshots and `results.json`. These browser artifacts are Git ignored.

## Regression

Account functionality preserved: YES. Live API browser suite passed 20 checks: address validation/edit/delete/default, profile/password forms, vouchers, bank actions, order cancellation, navigation, modal positioning/scrolling, loaded assets, and no JavaScript errors. Address creation uses the live API fixture and the Add Address modal opens/validates; successful UI creation was not separately asserted. Existing funded/higher-tier/review/avatar-upload limitations from Phase 1 still apply.

Production build: PASS (TypeScript + Vite). Existing large-bundle warning remains. `git diff --check`: PASS. Homepage styles/geometry comparison passed; Admin is unchanged and was not live exercised.

Figma modified: NO. Homepage modified: NO. Admin modified: NO. Book Detail/Cart/Checkout modified: NO. Backend modified: NO. Commit/push: NO. Pre-existing workspace changes remain intact.
