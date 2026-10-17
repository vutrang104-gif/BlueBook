# BlueBook Design System Repair — Phase 4

15 October 2026, Asia/Bangkok. Repository `umbalamana-2205/BlueBook-v2`; branch **nguyentrang3**. Baseline is dd8ffc5 **plus the existing Phase 2–3 working changes**, not HEAD alone. The unrelated campaign report was preserved. Work is local; this phase did not commit/push.

Read before production changes: supplied visual audit (its Phase 1 extracted copy), Phase 1–3 actual reports, token/type/density/inventory maps, regression evidence and current source. New baseline captured before edits:31 main +8 component-state screenshots. Initial local database startup/timeouts were resolved; failed capture attempts are not acceptance evidence.

## A. Phase status

**PASS within the representative scope.**

| Family | Status | Boundary |
|---|---|---|
| Action | PASS | Auth, Profile, Checkout; existing BookCard compact action retained |
| Field | PASS | Auth, Profile name, Checkout note, Categories name |
| Card | PASS | Existing BookCard composite; shared static surface treatment for Profile and Categories |
| Tab/Status | PASS | Auth tabs; Categories semantic status; Account/Notifications native navigation retained and verified |
| Toast | PASS | Existing shared provider, customer error and Admin success; reproduced mobile placement repair |
| Dialog visual | PASS | Auth/Account comfortable and Admin compact; existing lifecycle/widths preserved |
| Regression | PASS | Bounded Phase 1–3 gates, cinematic9/9, Profile390/360 |

This is not whole-site/Admin migration, all-screen-reader certification or whole-site WCAG compliance.

## B. Files changed

12 production files relative to the fresh Phase 3 source snapshot:

- New `frontend/src/components/Action.tsx`: small native action with ref forwarding and presentation of existing busy state.
- New `frontend/src/components/core-controls.css`: explicitly opted-in action/field/surface/status/dialog treatment.
- `frontend/src/main.tsx`: imports that owner after existing component CSS.
- `frontend/src/site-shell.css`: seven evidenced action/control foundation roles.
- `frontend/src/components/LoginModal.tsx`: native fields, mismatch association, Auth tabs, Action submit and density marker.
- `frontend/src/pages/account/ProfilePage.tsx`: bounded actions/native field/static surface markers.
- `frontend/src/pages/CheckoutPage.tsx`: place-order Action and native note field.
- `frontend/src/pages/account/AccountModal.tsx`, `frontend/src/admin/components/Common.tsx`: visual density markers only in Phase 4.
- `frontend/src/admin/pages/CategoriesPage.tsx`: compact native field/error description, surface/status markers.
- `frontend/src/components/books/book-card.css`: explicit active treatment; existing disabled appearance retained.
- `frontend/src/qa-fixes.css`: Toast role consumption and reproduced Admin-mobile placement.

Tests/artifacts: new browser component checks and copies of prior regression harnesses under [.tmp/design-repair-phase4-20261015](.tmp/design-repair-phase4-20261015/). No existing frontend test expectations were changed. `source-before/` preserves the fresh source; `source-hashes.json` identifies final changed production files. Existing Phase 2/3 working changes are not attributed to Phase 4.

## C. Component inventory summary

[COMPONENT-INVENTORY.md](.tmp/design-repair-phase4-20261015/COMPONENT-INVENTORY.md) groups existing actions, native/specialized fields, static/navigation/composite cards, navigation/tabs, status/count/tier, feedback and dialogs. It records KEEP, SHARE STYLE, EXTRACT COMPONENT and deliberate exceptions before production changes.

## D. Extraction decisions

Only **Action** is newly extracted: repeated native button anatomy, stable busy label, disabled semantics and focusable native ref justify it. Shared CSS is sufficient for fields and surfaces. Existing BookCard, ToastProvider and modal lifecycle owners remain authoritative. No universal Field/Card/Tabs/Modal library, dependency or folder architecture was introduced. Native navigation remains Link/NavLink, not Action.

## E. Button/action contract

Primary and secondary semantic variants; comfortable44px, compact40px; existing BookCard icon32px stays in its owner. Shared13px/600/1.5 label, radius8, spacing8/16, existing navy/on-color and secondary white/boundary roles. Default, hover, active inset, visible focus and disabled treatment are defined.

Action defaults to native `type=button`; actual Auth/Profile forms explicitly use submit. Loading consumes existing busy state, disables the native control, sets aria-busy, keeps the normal label invisibly in layout and exposes the busy label. Browser verification confirms unchanged button width/height while pending, one request on repeated keyboard input and recovery after a controlled error. Business async handlers are unchanged.

BookCard keeps its existing named Add button, native detail link,32×32/radius8, editorial family and disabled navy/opacity. An attempted disabled recolor failed two Phase 3 invariants and was reverted before final evidence. Destructive/quiet variants outside the representative group remain with existing owners rather than speculative APIs.

## F. Field contract

Native labels/control relationships remain. Explicit `data-control`/density supplies common boundary, focus, placeholder, readonly/disabled and invalid treatment. No new validation rules. Auth's existing confirmation mismatch gets an alert and an ID referenced by that field with aria-invalid; general Auth/Profile failures are described at form level. Categories name references its existing error message. Native required/minLength/maxLength behavior remains.

Password toggle remains keyboard-operable and keeps focus; search, address selectors, voucher behavior and complex combobox-like controls stay specialized. No artificial success state is added. Comfortable/compact geometry is shared without duplicating field semantics.

## G. Card contract

Static grouping, navigational surfaces and composite cards are distinguished. Profile avatar/details and Categories panel opt into the shared surface treatment; existing layout, content, shadows and Admin theme remain. This is **shared style**, not a claimed React Card extraction. BookCard remains the reference composite with independent actions; no ancestor onClick or nested interactive wrapper is introduced.

## H. Tabs/status contract

Auth switches same-context panels: tablist/tab/tabpanel associations, selected state, roving tabindex and ArrowLeft/ArrowRight/Home/End are implemented and tested. Existing mode-reset behavior is retained.

Account links are routes; Notifications links change URL filters. Both already have meaningful native/current semantics and Phase 1 focus/selected treatment; they are **KEEP**, not falsely claimed as migrated components. Categories status uses text plus semantic success/neutral foregrounds and12px metadata. Active/archived is separate from membership identity, category tags and numeric badges. Existing dark-theme overrides remain; this phase does not certify Admin dark mode.

## I. Toast/feedback

ToastProvider already shares success/error/info anatomy between customer and Admin; it is retained. Semantic icon foregrounds, readable copy, spacing and focus consume foundations. Existing3000ms success/info,4500ms error and180ms dismissal timings remain, along with status/alert announcements and native close.

Admin Categories BEFORE390 screenshot reproduces the audit candidate: toast at top12 covers the persistent header. The bounded repair places **Admin mobile** toast at bottom16; AFTER leaves header controls exposed. Customer placement remains unchanged. Feedback is still a temporary overlay, not a guarantee that no underlying content is covered. Customer controlled promotion-error response and actual disposable-DB Admin create verify announcements/dismissal/bounds; Admin auto-dismiss is also checked. No warning variant is invented because the provider has no warning API.

## J. Dialog visual contract

Auth/Account use comfortable24 inset; Admin uses compact16. Existing paper surface, Account surface and Admin theme remain distinct. Radius consumes panel16; direct dialog headings consume section hierarchy where opted in. Existing requested widths and wide Admin option are retained because credential/task/large forms have different content needs. Close action, body/actions structure, backdrop and directional Drawer stay with existing owners. No lifecycle hook was rewritten.

## K. Foundation gaps discovered

Recorded before implementation in the inventory: text-control geometry and action/disabled label roles were missing. Added comfortable44/compact40 heights; action13/600/1.5; disabled foreground/background aliases to existing muted/subtle. All have real production consumers. Compact40 is exercised by Categories fields and available to Action. Existing surface, spacing, radius, focus, primary, selected and status roles are reused. No page-color token, hue scale or unused speculative theme was added.

## L. Representative migration

[COMPONENT-MIGRATION-MAP.md](.tmp/design-repair-phase4-20261015/COMPONENT-MIGRATION-MAP.md) records each before owner, target and actual migration level. [COMPONENT-CONTRACT.md](.tmp/design-repair-phase4-20261015/COMPONENT-CONTRACT.md) records anatomy, variants, states, density, tokens and exceptions.

[39 BEFORE/AFTER pairs](.tmp/design-repair-phase4-20261015/GALLERY.md) include Catalog, detail, Checkout, Account, Notifications, Auth, Mini-cart, Categories, Home, Rewards, Alice0/1/2, form edit/error, Account dialog and Admin toast.31 main pairs +8 state pairs; after-only interaction shots are clearly separated. Runtime JSON includes fonts, dimensions, padding, radius, colors, borders and focus properties. Component verification adds disabled/loading and state contrast measurements.

## M. Customer/Admin density behavior

Customer actions and opted-in fields use44px comfortable minimum; compact Category fields40px. Admin table geometry remains compact; no global control-height reset. Profile keeps its mobile vertical identity anatomy; grids/insets remain page composition. BookCard retains32px icon action. Named density does not imply identical dialog width or art layout.

## N. Expressive exceptions

Alice source/art/timeline unchanged. Rewards banner/gift/art direction unchanged; four bounded static-art crop differences are zero. Membership identity is not a generic status. Home BookCard keeps its named serif editorial family while shared metadata/action semantics remain stable. Header desktop geometry is unchanged.

## O. Accessibility

New component browser checks:9 grouped cases PASS. Actual contrast ratios: primary12.54, hover/active15.10, disabled label5.47, Category success6.94, selected Auth tab5.30, field boundary4.08, error text5.87. Text uses4.5 and meaningful boundary3 thresholds; unchanged BookCard disabled opacity remains its explicit exception. Focus, native mouse/Enter/Space, password toggle and error association are checked, not inferred from screenshots. No whole-site WCAG claim.

## P. Phase 1 regression

PASS: existing foreground/control/focus pairs, Notification grid/time/selected/read semantics, Profile long name and image/placeholder at390/360, BookCard mapping and Rewards functional readability. Functional suite5 groups/10 measured pairs; main fresh captures contain no reported JS errors, broken images or horizontal overflow.

## Q. Phase 2 regression

PASS: main28/28 and focused9/9; dialog Escape/trap/restore/backdrop/lock, nested and busy helper3 groups; BookCard native detail and independent Add via mouse/Enter/Space;390/360 mobile disclosure/access/restore; unchanged real local login flow. Cinematic9/9 checks direct hashes, full reload, partial visibility separate from input lock, Header/native Tab departure and0→1→2.

The first focused catalog cover-click check read the URL before router completion. It passed on rerun; the copied harness now explicitly waits for the native destination before retaining the same assertion. No production code or test expectation was changed to conceal it.

## R. Phase 3 regression

PASS:579 computed/family/geometry/metadata/overflow assertions, zero failures on final AFTER. All recorded font families and Header rectangles retained; author/time/helper sizes and colors retained; BookCard shape/on-color retained. New role ownership remains in shell/component files; opted-in controls use those roles. The count is repeated computed assertions, not579 independent feature tests.

## S. Build/tests

Final TypeScript/Vite production build PASS;1703 modules. Existing67 frontend tests PASS. Main28, focused9, cinematic9, modal3 grouped, functional5, new component9, foundation579: all PASS. `git diff --check` passes (existing line-ending conversion warnings only). Logs/results indexed in the artifact README. Existing >500KB bundle warning remains; performance was not assessed. External OAuth/PayOS are not certified; fixtures use disposable local schemas and controlled error responses.

## T. DISCOVERED — OUT OF PHASE 4

- Categories mutations have no existing busy state: repeated submit is a preexisting risk visible in source; owner CategoriesPage, recommend a separate guarded mutation task. This phase did not invent async architecture or claim those actions support loading.
- Legacy Admin muted/overline/status states outside the Categories sample remain unverified; owner Admin styles/features, expand audit with runtime evidence before migration.
- Existing large bundle remains a performance candidate; owner application build/splitting, measure before repair.
- Earlier Home recommendation clickable ancestor and unused legacy review modal remain prior findings, not silently repaired here.

## U. Intentionally deferred migrations

Full customer/Admin migration, dark Admin certification, destructive/quiet actions, specialized search/combobox, order/refund cards, every overlay viewport, broad legacy CSS cleanup, new frameworks and component-library architecture are deferred. No evidence required a stop-rule API/router/state/campaign rewrite.

## V. Recommendations for Phase 5

Choose another bounded screen with runtime coverage; expand explicit contracts only where anatomy/behavior match. Review Categories mutation guard separately. Test additional Admin dark/feedback contexts and keyboard/screen-reader flows before expanding migration. These recommendations are **not implemented automatically**.

Artifact directory: [.tmp/design-repair-phase4-20261015](.tmp/design-repair-phase4-20261015/README.md). `.tmp` is currently ignored by Git; local evidence has not been uploaded. Business logic/backend/API changed: **NO**. Alice/Rewards art direction changed: **NO**. Header desktop geometry changed: **NO**.
