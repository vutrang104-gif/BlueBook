# BlueBook Design System Repair — Phase 2

Date: 14 October 2026, Asia/Bangkok. Repository: `umbalamana-2205/BlueBook-v2`. Branch: **nguyentrang3**, explicitly selected by the user because the local nguyentrang2 predates Phase 1. Baseline commit: `dd8ffc5`. The unrelated working change in `CAMPAIGN-PHASE2C-IMPLEMENTATION.md` was preserved.

Read before source edits: supplied visual audit via the Phase 1 extracted copy, `DESIGN-SYSTEM-REPAIR-PHASE1.md`, its README, owner inventory and browser verification. New evidence: [.tmp/design-repair-phase2-20261014](.tmp/design-repair-phase2-20261014/). Phase 1 artifacts were not overwritten.

## A. Status

| Workstream | Status | Boundary |
|---|---|---|
| Dialog | PASS in the checked mounted implementations | Auth, modal cart drawer, Admin Common; Account/voucher reference behavior; isolated nested-helper test |
| BookCard | PASS | Shared Catalog, Related and Home activation; native link/button anatomy |
| Header/mobile | PASS in 1440/390/360 cases | Primary links, disclosure, active indication, Escape and focus restore |
| Cinematic handoff | PASS in the checked cases | 9/9 dedicated cases: fragment/full reload, visible-stage geometry, Header/Tab, transitions, mobile hash routes |

These are bounded interaction checks, not a claim of whole-site WCAG compliance, every Admin form, every screen reader, or external OAuth/payment integration.

## B. Files changed

Production:

- `components/useModalLifecycle.ts` (new, under frontend/src): behavior-only hook for three proven deficient blocking overlays. No universal modal or new stylesheet.
- `components/LoginModal.tsx`, `components/CartDrawer.tsx`, `admin/components/Common.tsx`: lifecycle, semantic panel refs and actual-backdrop default handling.
- `pages/account/AccountModal.tsx`: only prevent default on a closing backdrop; existing lifecycle retained.
- `components/books/BookCard.tsx`, `components/books/book-card.css`: independent native detail link and Add button, shared stretched hit area/focus owner.
- `components/layout/SiteHeader.tsx`, `site-header.css`: mobile disclosure, active underline, narrow mobile action fit and scene visibility selector.
- `components/home/CinematicHome.tsx`: theme visibility independent of input lock, explicit hash destination/scroll handoff; timeline bodies unchanged.
- `site-shell.css`: inverse Header focus uses the same visible-scene authority; Phase 1 colors/roles unchanged.

Tests: `frontend/tests/bookDetail.spec.cjs` replaces the test of article onClick/stopPropagation with a regression for independent native anatomy. The old test encoded the obsolete clickable-ancestor implementation; this was reported before changing it. Remaining tests/expectations were retained.

Report and temporary QA: this file; reproduction notes; `verify.cjs`, `focused.cjs`, `inventory.cjs`, `modal-contract.cjs`, `cinematic.cjs`, `compare.py`, JSON/logs and screenshots in the artifact folder. The isolated hook fixture bundle is disposable QA, not a production import. The repository currently ignores `.tmp`; artifacts remain local unless explicitly included in a later Git operation.

## C. Reproduced baseline bugs

See [REPRODUCTION.md](.tmp/design-repair-phase2-20261014/REPRODUCTION.md) and `before-verification.json` for exact routes, viewports and event paths.

| Case | Reproduction | BEFORE |
|---|---|---|
| Catalog / Related / Home | 1440×1000, `/books`, `/books/7`, `/`; focus available Add, Enter | Navigates to `/books/6`, `/books/1`, `/books/6` respectively |
| Auth | Guest `/books`; open login, Escape | Remains mounted; initial focus stays on background trigger |
| Mini-cart | `/books`; Add then Escape | Remains mounted, background focus has no modal contract |
| Admin Common | `/admin/categories`; Add category, Escape | Remains mounted; separate BEFORE capture precedes this owner's edit |
| Mobile nav | `/books`, 390×844 and 360×844 | Three main links hidden, no replacement trigger |
| Account reference | `/account/addresses`; Add address, Escape | Correct close/restore; later actual-backdrop click exposes native default focus loss |
| Cinematic focus | Alice state 1, Tab from campaign control | Focus moves to recommendation below stage; native scroll leaves stage, active=false, Header hands off |
| Cinematic hash | Native same-document `/#about` → `/#featured-stage` | Return preparation selects state 2 instead of featured state 1; partial scroll can disable input while scene remains behind Header |

The audit's stronger implication of a wrong stable Header theme after focus moves entirely below the stage is **NOT REPRODUCIBLE ON CURRENT WORKTREE**: in that case paper is appropriate. The input/visible-scene coupling and native hash destination conflict are separately traced. Earlier QA labels saying “hash reload” actually used `page.goto` between fragments on the same document; the dedicated suite also performs a genuine `page.reload`.

## D. Root cause

BookCard's fake link article handles Enter/Space from every descendant. The button keydown bubbles into navigation before its native click can finish. Click-only stopPropagation cannot solve keyboard dispatch.

Auth/Drawer/Common declared or visually implied blocking overlays but had no coherent initial focus, containment, Escape or restoration. Backdrop mousedown has a later native focus default; synchronous unmount restoration alone can be overwritten by it.

Mobile CSS hides the sole primary nav without a replacement. `aria-current` existed but had no corresponding visible indication.

Cinematic `data-cinematic-active` means opening input interception, not scene visibility under the fixed Header. Native hash scroll and async placement can leave these different. A return-preparation branch can also replace an explicit featured destination during scrolling. CSS reused input authority for palette/focus, and the JS listener handled featured clicks without native fragment changes.

## E. Interaction owners

Overlay behavior: useModalLifecycle, with owner-controlled closing/submitting. AccountModal and Checkout voucher retain their own proven lifecycle. Cart mutation remains in StoreContext; availability remains in bookAvailability. Shared BookCard owns link/button hierarchy. SiteHeader owns the nonmodal nav disclosure. CinematicHome owns scene/input/visible geometry and native featured intent; SiteLayout retains route/hash scroll. Header CSS owns palette mapping, shell CSS owns focus role mapping.

## F. Exact implementation

- Fake clickable article → title Link with stretched card hit area + sibling native Add → Enter/Space/click Add dispatch only cart; detail Enter/click routes normally. No event propagation patch is needed.
- Missing modal behavior → small shared hook → initial appropriate control/panel, Tab/Shift+Tab boundaries, focusin containment, Escape, trigger restoration and counted body lock. Only the top shared dialog handles keyboard; busy guards follow existing owner rules. Removed triggers use owner-selected existing Header account/cart controls.
- Backdrop close → prevent default only for an actual closing backdrop → native background focus no longer steals restoration. Content clicks still behave normally.
- Hidden nav → small nonmodal disclosure using the existing links → expanded state, actual links, hidden links excluded from tab order, Escape/route close and trigger restoration. Active uses underline as well as semantics. No fullscreen menu.
- At ≤380px, Bluk remains an accessible coin action with the same live balance text visually hidden to fit the added trigger without wordmark overlap. Desktop and 390px retain visible text; artwork/name/identity remain.
- Input-derived palette → separate `data-cinematic-visible` based on the stage covering Header's lower edge → partial stage retains scene palette/inverse focus even when input interception stops. Final-scene return preparation waits for actual departure. Native hashchange and pending scroll destination retain explicit featured intent. No preventScroll, fixed-blue replacement, or timeline rewrite.

## G. Dialog inventory

| Overlay | Semantic type | Escape | Trap | Restore | Scroll lock | Status |
|---|---|---|---|---|---|---|
| Login/Auth | Blocking modal dialog | Yes | Tab + focusin | Trigger; account fallback after login | Counted | Checked |
| Mini-cart | Modal side drawer: full blocking backdrop + drawer | Yes | Tab + focusin | Add trigger; persistent cart control fallback | Counted | Checked |
| Admin Common | Blocking dialog; forms/confirmations | Yes unless existing busy guard | Tab + focusin | Trigger | Counted | Add-category representative checked |
| AccountModal | Portal blocking dialog | Existing busy guard | Existing Tab cycle | Existing trigger + backdrop fix | Existing saved overflow | Address reference checked; no rewrite |
| Profile/address/security/refund/order confirmations | AccountModal consumers | Inherited | Inherited | Inherited | Inherited | Inventory/source covered; not every business form submitted |
| AccountReviews | AccountModal consumer | Existing busy guard while saving | Inherited | Inherited | Inherited | Mounted review owner; review API rules unchanged |
| Checkout voucher | Blocking picker | Existing yes | Existing | Explicit picker trigger | Existing | Browser cycle/Escape/restore checked |
| Legacy OrderReviewModal | Old custom modal | Missing in source | Missing | Missing | Missing | No mounted call site found; runtime NOT VERIFIED, intentionally not rewritten |
| Notifications panel | Nonmodal anchored dialog/popover | Existing | Existing local navigation | Existing bell | No | Header open/Escape and Bluk route checked; not converted to modal |
| Account dropdown | Nonmodal disclosure | Existing | No modal trap | Existing on Escape | No | Implementation retained |
| Mobile primary nav | Nonmodal disclosure | Yes | Natural document Tab | Trigger on Escape/link close | No | 390/360 checked |
| Rewards help/address combobox/Admin action details | Tooltip/disclosure/combobox/details | Owner-specific | No universal modal rule | Owner-specific | No | Inventoried; not forced into modal hook |

Mini-cart classification follows its actual blocking anatomy, not its name. Busy Account/Admin closure guards protect existing in-flight writes; Auth previously allowed closing while submitting, so this task does not add a business restriction. Nested-hook containment/lock/restore is tested separately; arbitrary mixtures of old/new overlay owners are not claimed certified.

## H. BookCard event matrix

| Context | Input/state | Expected | Actual AFTER | Pass |
|---|---|---|---|---|
| Catalog, Related, Home | Add Enter | Add only | Native click; no detail navigation | Yes |
| Catalog, Related, Home | Add Space | Add once | Quantity increases exactly one in supplemental fixture | Yes |
| Catalog, Related, Home | Add mouse | Add only | Drawer opens on same route | Yes |
| Catalog, Related, Home | Tab detail → Add; Shift+Tab | Logical native order | Link then button, back to link | Yes |
| Catalog, Related, Home | Detail Enter / cover mouse coordinates | Correct detail route | Own href opens; stretched link receives cover hit | Yes |
| Shared component | Disabled/unavailable | No Add | Native disabled blocks; server availability tests retained | Yes in checked cases |

BEFORE trace: BUTTON keydown Enter → ancestor ARTICLE handler → route change; no native click recorded. AFTER: BUTTON keydown Enter → native click → existing addToCart → drawer; keyup; route unchanged. The article has no click/keyboard dispatch. Browser default handles link/button activation.

## I. Header/mobile route matrix

| Viewport | Route access | Keyboard | Active state | Result |
|---|---|---|---|---|
| 1440×1000 | Existing `/books`, `/#featured-stage`, `/#about` | Native links; actions retained | aria-current + underline | Checked |
| 390×844 | Same three links via disclosure | Enter/Space open; Tab links; Escape/restore | Same underline/current semantics | Checked |
| 360×844 | Same links; fitted coin action | Same contract; hidden links not visible/tabbable | Same semantics | Checked |

Account, orders/vouchers, cart, notifications and Rewards remain accessed through existing account/cart/bell/Bluk actions. The nav is nonmodal, so it does not lock background scroll or impose a modal focus trap.

## J. Cinematic state matrix

| State/context | Header theme | Mouse/scroll | Keyboard/hash | Evidence |
|---|---|---|---|---|
| 0 opening | Existing light glass | Existing entry | Existing entry | Paired state0 captures |
| 1 featured | Existing dark `rgba(7,22,43,.72)` | Wheel to 1 | CTA/Arrow/featured hash | Dedicated final verification |
| 2 world | Existing warm `rgba(244,235,217,.88)` | Wheel to 2 | ArrowDown/ArrowUp | Final state2 capture and trace |
| Header focus while scene present | Matching scene palette | No palette replacement | Native Tab through Header | Dedicated trace |
| Content below stage | Existing paper/light | Stage no longer behind Header | Native Tab may scroll below | Visibility false; no focus-scroll suppression |
| Partial-stage geometry | Matching visible scene | Input interception may be false | Separate visibility authority | Dedicated geometric fixture explicitly disables snap temporarily to hold an intermediate scroll position |
| Native featured fragment / genuine reload | Featured destination | Explicit route intent retained | Dedicated repeated checks | Final JSON is authoritative |

The partial-stage geometric fixture is explicitly a controlled owner check, not an unmodified-production native-focus reproduction. Real native Tab, wheel, hash and reload cases are recorded separately.

## K. Accessibility checks

Real browser inputs include Tab, Shift+Tab, Enter, Space and Escape. Assertions inspect document.activeElement, modal containment, trigger restoration, quantity mutation and URL. Auth starts at email; drawer starts at its close control so the user can dismiss/inspect confirmation; Admin starts at a form field when present, otherwise named panel context. Existing Account panel initial focus remains.

Named panels/close buttons use native controls plus appropriate dialog semantics. BookCard has a native Link and named Add button, not nested interactive elements. Focus role colors remain Phase 1; inverse Header focus follows the visible dark scene. The nested-hook test checks top-only Escape, lower lock retention and final overflow restoration. A successful local login and drawer route close have owner fallback focus when their original triggers disappear.

## L. Visual regression

Fresh pairs cover normal Header, Alice 0/1/2, Rewards desktop/390/360, Catalog/Related/Home cards, Auth, drawer and Account reference. Thirteen compare sheets are generated by `compare.py`.

Desktop Header remains x=24, y=16, width=1392, height=64 at 1440px. Logo, desktop action order and core padding are retained; mobile bounds remain x=12, y=9, height=56. The added mobile trigger/expanded panel and active underline are intentional interaction consequences.

Rewards four bounded static banner/gift crops compare with maximum channel delta **0** in the captured pair (`visual-comparison.json`). This does not certify every screenshot pixel or dynamic text. No Rewards/asset source changed. Alice image assets, palette constants, display typography and GSAP timeline bodies were not edited; input/scene handoff is the intentional behavior change. No new horizontal overflow, broken images or JS errors in the final main capture set.

## M. Business regression

Checked: existing local email/password login through the actual modal/API; modal dismissals; Add across three contexts; disabled quick-add; quantity increment; drawer content click/close/backdrop; drawer → cart → checkout; account address reference; voucher open/keyboard/close; Header notifications open/Escape and Bluk route; mobile destination links; Alice mouse/keyboard transitions.

Existing 67 frontend tests cover cart reconciliation/caps, quote races, campaign placement/availability, review publication/edit permissions and operational helpers. No pricing, stock eligibility, cart/quote calculation, auth permissions, orders, payments, points or notification server rule was changed. External Google OAuth and PayOS are not claimed end-to-end verified. QA fixtures use local disposable schemas rather than application/customer data.

## N. Build/tests

- TypeScript + Vite build: PASS. Existing >500KB chunk warning retained.
- Existing frontend suite: **67/67 PASS** after the source changes.
- Main browser acceptance: **28/28 PASS** (`after-verification.json`). Its cinematic trace preceded the final handoff follow-up; use `cinematic-verification.json` for final cinematic behavior.
- Focused browser supplement: **9/9 PASS** (`focused-verification.json`): Tab order, exact single Add quantity, cover coordinates, disabled Add, Account/Auth restore and notification target/unread badge.
- Isolated real-hook browser: **3 contract groups PASS**, including nested dialogs and busy guard (`modal-contract-results.json`).
- Dedicated cinematic suite: **9/9 PASS** (`cinematic-verification.json`); not inferred from the main check count.

Initial failed QA results are retained separately. Wrong fixture labels/intercepted descendant-locator clicks were corrected in temporary tests; real backdrop focus/360px overlap findings were corrected in production owners. No existing assertion was weakened to conceal a regression.

## O. DISCOVERED — OUT OF PHASE 2

| Description | Reproduction/evidence | Severity estimate | Suspected owner | Future phase |
|---|---|---|---|---|
| Legacy review modal has weaker lifecycle, but no mounted use | Source search finds only its export; cannot provide runtime route | Latent P2, not a confirmed live blocker | components/Reviews.tsx | Dead-owner audit before removing/consolidating |
| Home recommendation card still implements a fake article link | Source and Tab trace show ARTICLE focus; it has no nested Add conflict | P2 semantic audit candidate; full behavior not certified here | HomePage recommendations | Native link/control audit |
| Build chunk exceeds 500KB | Final Vite warning | P2 performance investigation; no measured latency claim | Frontend bundle ownership | Separate performance/code-splitting task |

No out-of-scope repair was implemented.

## P. Intentionally not changed

Typography/density migration, full token namespace, page artwork, Rewards gifts/banner/tier palette, Alice display art/palette/timeline bodies, backend/API/database/migrations, commerce/auth/payment/points/order business logic, Admin tables/dashboard, and broad global CSS cleanup. Desktop Header geometry is retained. The two narrow CSS owners consume existing Phase 1 interaction roles rather than introducing page-specific focus colors.

## Q. Recommended next phase

Audit native semantics of remaining custom links/control groups, remaining form-owner/assistive-technology combinations, and then typography/density with its own visual baseline. Review unreachable modal exports before consolidating them. Performance and screen-reader/external OAuth integration checks should have separate acceptance scopes; they were not silently added here.
