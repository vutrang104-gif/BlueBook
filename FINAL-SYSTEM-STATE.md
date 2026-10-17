# BlueBook final system state

Closure date:16 October2026, Asia/Bangkok. Branch nguyentrang3, existing uncommitted working tree retained. **STABLE within the documented repair scope; CLOSED WITH BACKLOG.** This is the current ownership map; Phase reports remain historical evidence, not competing current contracts.

## Foundations

| Concern | Current owner | Contract / boundary |
|---|---|---|
| Canonical tokens and customer grid | `frontend/src/site-shell.css` | Semantic foreground/action/focus/status, surfaces/borders/radius/elevation, type/spacing/density;1400px maximum and24/12px outer gutters |
| Compatibility adapters | `site-shell.css`, `customer-experience.css`, existing module namespaces | surface/surface-ice/border/shadow/page-base/font-ui/bluebook-muted aliases remain supported; no blanket rename |
| Typography | site-shell type roles; scoped component/domain consumers | Task28/24, discovery responsive36/30/28, section19, card15, metadata12, body14, nav13; Admin title30/body13.5; family/weight/leading/tracking included |
| Density | foundation control/inset roles | Comfortable44, compact40, BookCard Add32; existing multi-chip/list/table/editorial anatomy may differ |
| Admin palette/compact composition | `admin-polish.css` | Existing light/dark variables; data-admin-mutation opt-in maps semantic roles for Categories/Authors/UserDetail |
| Expressive presentation | cinematic, Rewards and Membership owners | Art/scene/tier palettes and depth remain intentional exceptions |

109 custom-property names defined in site-shell were reviewed:107 have static var references; page-edge and bluebook-accent-ink have no static references but predate current HEAD diff. Kept; no speculative dead-token removal. Static counts do not prove complete runtime coverage.

## Core components

| Family | Authority | Deliberate limits |
|---|---|---|
| Action | `components/Action.tsx` + `components/core-controls.css` | Native button, primary/secondary/danger, density, named stable busy; async owner remains caller |
| Field/surface/status treatment | `components/core-controls.css` | Explicit native data attributes, not universal React wrappers; validation stays domain-owned |
| BookCard | `components/books/BookCard.tsx` + `book-card.css` | Independent native detail link/Add; grids/covers/clamps remain page composition; Home editorial family preserved |
| Toast | `components/Toast.tsx`; `qa-fixes.css` presentation/placement | Existing status/alert, dismissal/timing; Admin mobile bottom placement; no new feedback framework |
| Blocking dialog mechanics | `components/useModalLifecycle.ts` | LoginModal, CartDrawer, Admin Common consume stack/trap/restore/lock/busy; do not infer every legacy dialog is migrated |
| Account task dialog | `pages/account/AccountModal.tsx` | Existing portal/header/body/footer and lifecycle retained; arbitrary mixed-owner nesting not certified |
| Admin popup helper/style | `admin/components/useSelectorPopup.ts`, `selector-controls.css` | Only popup dismissal/active-list scrolling shared by AuthorMultiSelect/BookFilter; values/keys/data remain local |

## Customer domains

| Domain | Current composition / state owner | Final classification |
|---|---|---|
| Home | HomePage, home renderer registry/CinematicHome | Recommendation native Link repaired in final phase; cinematic/editorial direction PRESERVED |
| Catalog/detail | Catalog page + BookDetail + shared BookCard | Native independent actions/readable roles REPAIRED/MIGRATED; no eligibility/pricing change |
| Commerce | CartPage, CheckoutPage, OrdersPage, OrderDetailView, RefundsPage; commerce.css and payment/order presentation helpers | Explicit Action/Field/status/copy MIGRATED; local COD/ledger/state evidence only; provider NOT CERTIFIED |
| Account | AccountLayout and Profile/Security/Addresses/Vouchers; account-contracts.css | Native routes, task/control/feedback contracts MIGRATED; Profile390/360 prior bounded evidence |
| AddressForm | features/addresses/AddressForm.tsx | Native fields consume optional density; customer administrative selectors retained, full accessibility/upstream audit DEFERRED |
| Membership/Rewards | MembershipPage/account expressive rules; RewardsPage/features/rewards/rewards.css | Functional readability MIGRATED; tier/game assets/formulas PRESERVED; period wording DOMAIN REVIEW |

## Admin

Categories create/rename/archive/restore use local synchronous guard, busy Action and existing Modal policy (Phase7). Author autocomplete/Review BookFilter popup semantics and Promotions/Campaign searchable-list form behavior repaired (Phase8). Authors availability and UserDetail password reset independently reproduced and repaired with separate owner-local busy/ref states (Phase9). Their API/security rules remain unchanged.

Other books/author profile uploads, inventory, order transitions, promotions workflows, user profile/status, moderation, withdrawals, campaigns and native filters retain their existing owners. Inventory/source review is not broad runtime/dark/accessibility certification. No universal mutation or selector architecture exists or is needed for closure.

## Evidence and boundaries

Phase1–9 reports record accumulated verified scope. Phase10 reran only Home recommendation navigation/new-tab and desktop/mobile composition, plus standard build/unit checks. It did not revalidate all old features. Shared owners remain byte-identical to the Phase10 entry snapshot; only HomePage changed. Backend/API/domain/security policy/assets unchanged by final phase.

**REPAIRED:** verified contrast/reflow/interaction/mutation defects. **MIGRATED:** documented native Action/Field/type/status consumers. **PRESERVED:** expressive identity and business rules. **DEFERRED:** owned backlog below. **NOT CERTIFIED:** whole-site WCAG/full Admin/all responsive combinations, provider integration, performance and backend distributed concurrency.

See [developer handoff](BLUEBOOK-DESIGN-SYSTEM-HANDOFF.md), [outcome summary](BLUEBOOK-REPAIR-SUMMARY.md), [owned backlog](BLUEBOOK-POST-REPAIR-BACKLOG.md) and [final closure report](DESIGN-SYSTEM-REPAIR-PHASE10-FINAL.md).
