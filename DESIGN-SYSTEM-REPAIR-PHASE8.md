# BlueBook Design System Repair — Phase 8

## A. Phase status

**PASS within bounded Admin selector/form scope.** Repository umbalamana-2205/BlueBook-v2, branch nguyentrang3. Continued current working tree; Phase1–7 changes preserved. No reset/checkout/discard/rebase, commit or push. No Phase9 execution or whole-Admin accessibility/theme certification.

| Area | Status |
|---|---|
| Selector inventory/classification | PASS |
| Native category/creative controls | KEEP; representative runtime PASS |
| Author autocomplete / Reviews BookFilter | PASS in documented scenarios |
| Promotions / Campaign searchable lists | PASS; native list anatomy retained |
| Keyboard/focus, relevant Modal, mobile390 | PASS |
| Touched light/dark states | PASS within measured scope |
| Author quick-create duplicate submit | PASS; independently reproduced and repaired |
| Authors availability / Users reset | DEFERRED — NOT REPRODUCED |

## B. Files changed

Seven production files differ from fresh Phase8 source-before:

- `frontend/src/admin/components/AuthorMultiSelect.tsx`: unique ARIA IDs, active/selected semantics, keyboard/focus/popup fixes and local quick-create guard.
- `frontend/src/admin/components/BookFilter.tsx`: mounted active descendant, popup/focus/clear and loading/error keyboard handling.
- `frontend/src/admin/components/PromotionTargetSelect.tsx`: named search, Enter prevention, selection focus and disabled controls.
- `frontend/src/admin/components/CampaignBookPicker.tsx`: search Enter prevention and scoped style opt-in.
- `frontend/src/admin/pages/PromotionsPage.tsx`: existing busy feeds only target-selector disabled props.
- New `frontend/src/admin/components/useSelectorPopup.ts`: shared dismissal/list-scroll mechanics for the two actual popup owners.
- New `frontend/src/admin/components/selector-controls.css`: explicit opt-in Admin selector semantic styling.

No shared Action/Field/Modal/Toast/shell/Admin-wide CSS, Categories, customer, API client, backend/schema or dependency changes. Added this report and relevant local evidence under `.tmp/design-repair-phase8-20261016/`; artifacts remain local/ignored.

## C. Impact map

[IMPACT-MAP](.tmp/design-repair-phase8-20261016/IMPACT-MAP.md) was created before production edits and updated for the independently reproduced quick-create, Campaign Enter and Promotions focus defects. Only Books editor, Reviews filter, Promotions targets/form and Campaign picker/native dependency were browser-tested. Shared popup helper is imported by two Admin selectors only; CSS requires opted-in selector roots under bo-shell.

## D. Selector inventory

[Inventory](.tmp/design-repair-phase8-20261016/ADMIN-SELECTOR-INVENTORY.md) traces source owners, data and abstraction decisions. Actual families: AuthorMultiSelect, BookFilter, PromotionTargetSelect, CampaignBookPicker, native category/filter/creative selects, native disclosure actions and separate date/release dialogs. No Admin province/ward or user selector found. Province/ward belongs to customer AddressForm and was not migrated.

## E. Classification

Author: multi-value editable autocomplete plus separate quick-create action. Reviews filter: single-value editable combobox. Promotions targets: always-visible searchable list of native buttons with selected chips. Campaign books: paginated searchable native-button list with pressed selection. Native category/creative controls stay native. No forced combobox roles on list/disclosure controls. Each family's KEEP/SHARE STYLE/SHARE HELPER/DEFER decision and deliberate non-extraction is in [contract](.tmp/design-repair-phase8-20261016/ADMIN-SELECTOR-CONTRACT.md).

## F. Reproduced defects

Fresh baseline13 traces covered both themes at1440x1000 and390x844 plus Campaign Enter. Independent quick-create and selection-focus reproductions added:

- Author Escape closed parent Modal; active result falsely reported selected; no active descendant; Tab entered result buttons.
- Mouse author commitment reopened popup through bubbling root click.
- Two repeated Enter activations emitted two held author-create POSTs.
- BookFilter error/ArrowDown could reference an option absent from DOM. Its existing Tab dismissal already worked and was kept.
- Promotions search Enter submitted form and lacked label association; Space selection removed focused result and focus fell to BODY outside Modal.
- Campaign search Enter submitted form.
- Dark active styling/focus were weak; final computed QA additionally found legacy dark placeholder override at4.40:1.

[Issue matrix](.tmp/design-repair-phase8-20261016/SELECTOR-ISSUE-MATRIX.md), before JSON and fresh screenshots record evidence. No historical image was reused as a new baseline.

## G. Native controls kept

Books required category select and Campaign dependent creative/disabled placement remain native with unchanged option values, filtering, compatibility and validation. Representative runtime checks pass. Other native Admin filters are source-inventoried, not all runtime-certified. Date dialogs and Common details disclosure are distinct patterns, not migrated.

## H. Custom selector fixes

Author uses per-instance IDs and an actual active descendant. Results exclude committed chips, so uncommitted result aria-selected is false; active styling remains separate. Result buttons leave the Tab sequence; separate quick-create remains a native keyboard action. Click selection closes and restores input focus. Create has a synchronous owner-local guard, separate creating state, readonly query and disabled chip removal while pending; original API and archived-author handling remain.

BookFilter exposes only mounted option IDs, consumes pending Enter without stale commitment, preserves selected display on Escape, and returns input focus on clear. Shared helper changes popup scrollTop to keep active row visible, without scrolling page/dialog.

Promotions search is named, Enter cannot submit, and selecting/removing targets returns focus to search. Existing page busy disables search/select/remove while retaining data. Campaign search Enter alone is consumed. No universal selector, new fetching library, portal, positioning library or z-index escalation.

## I. Keyboard/focus

Actual Tab/Shift+Tab, ArrowDown/Up, Enter, Space and Escape paths are recorded in [KEYBOARD-TRACES](.tmp/design-repair-phase8-20261016/KEYBOARD-TRACES.md). Author/review active option stays mounted and visible; hidden options are not tabbable. Native list buttons keep their native key behavior. Home/End remain normal text-editing keys; no new key model imposed. Input focus, committed values and appropriate modal trigger restoration are asserted.

## J. Form semantics

Selection Enter emits0 unintended form submissions in tested owners. Books native required description rejects an incomplete form with0 save requests; after completing it, existing save receives1 request with correct authorIds and category shape. Controlled save failure releases disabled selector and retains author.

Quick-create: repeated pending Enter emits1 request, controlled409 resets readonly state, deliberate retry emits1 new request and creates exactly1 DB author. Promotions pending retains target IDs; controlled409 recovers; actual local retry saves correct category-scoped promotion. Scope changes continue clearing incompatible targets. No validation/domain/payload rule changed, no new page-wide mutation guard or optimistic update.

## K. Modal interaction

Open selector Escape is captured only for an event within that selector, before the existing modal document handler. It closes popup while preserving modal and committed value. Next Escape uses unchanged Modal lifecycle; trigger restoration and containment are checked in the actual Books editor. No shared modal hook edits, so no automatic Categories/nested historical suite. Promotions selection focus repair prevents the reproduced focus escape from the dialog.

Existing parent busy semantics remain. Quick-create is a local async owner, not a new global modal state machine; general unmount/concurrent-parent-mutation behavior is not certified.

## L. Mobile

Affected families checked at390x844 and representative1440x1000. Popup stays within viewport, active-row navigation scrolls its own list, and captures report no horizontal document overflow/broken images. Multi-chip container can grow naturally; compact Admin fields remain, with no blanket44px migration. No390 layout failure justified an additional360 pass; Profile/mobile galleries were not recreated.

## M. Touched dark states

Checked input/placeholder, focus outline, open popup, hovered/active option, selected chip, lookup error/loading and relevant disabled/pending form state. Scoped styles use existing semantic selection/foreground/boundary/focus/disabled roles and existing Admin surfaces. No status role reused for mere selection and no new token palette.

Legacy dark placeholder rule initially overrode the semantic adapter (4.40:1); final narrowly scoped selector restores the semantic placeholder. Across completed measured text pairs, minimum **5.30:1**. Final style groups cover all four selector families after that CSS correction. This is touched-state coverage only, not whole-Admin dark/WCAG certification.

## N. Accessibility

Verified names, roles, expanded state, mounted active descendant, active versus committed selection, focus, associated author/filter alerts, native key paths and popup/modal priority. Always-visible searchable lists remain native button groups; native selects retain platform semantics. Existing form-level errors remain form-level when not field-specific. Pattern decisions follow the [W3C combobox guidance](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/); no assistive-technology/full WCAG claim.

## O. Business/data boundary

**Business/API changed: NO. New dependency/framework: NO.** Existing API calls and payload expressions across changed owners match source-before; API client, Books/Reviews/Campaign parent rules and shared contracts stay byte-identical in16 source invariants. No backend/schema/domain/permissions/eligibility changes.

**LOCAL CONTROLLED DATA VERIFIED** through real local API and disposable PostgreSQL schema for success, controlled responses for errors/loading. No production/customer mutation. External administrative dataset is not used by these Admin controls; upstream availability is not certified. Interrupted QA fixture cleanup was verified against exact temporary schema name and two synthetic Phase8 markers before removal.

## P. Targeted regression only

| Run | Why necessary |
|---|---|
| Books author keyboard/error,8 theme/viewport groups | Directly changed selector; actual parent Modal/form |
| Reviews BookFilter,4 groups | Directly changed ARIA/error/focus/clear/list-scroll |
| Promotions,4 groups | Directly changed name/Enter/focus/disabled and page busy wiring |
| Author quick-create/Books payload,1 group | Independent duplicate reproduction; request/DB/native validation gate |
| Campaign picker/native dependency,1 group | Changed search Enter; preserve existing native creative dependency |
| Final visual/focus/loading,2 theme groups | New scoped selector CSS and final dark placeholder specificity correction |
| Source invariants16; fast unit suite73 | Bound change scope and standard project validation |

Merged browser evidence has **20/20 groups PASS**. After Promotions focus fix, its groups plus blocked Reviews/quick-create assertions were rerun; unchanged Author keyboard/error and Campaign results remain from the completed earlier run. Final style groups verify the final build's isolated placeholder correction. Raw provenance is preserved; no failing harness result is silently counted as passed.

Intentionally NOT rerun: Categories mutation suite, Cinematic9/9, Alice, Rewards, Profile390/360, BookCard, Commerce, Account, Membership and customer Header. No dependency path from these opt-in Admin changes to their behavior; shared Action/Field/Modal/Toast/global shell remain unchanged. No full historical gallery recreation.

## Q. Tests/build

Production TypeScript/Vite build PASS; existing73 frontend tests PASS; source invariants16/16; git diff --check PASS with existing line-ending notices. Browser errors/broken images0 in completed evidence;39 relevant AFTER screenshots support behavior assertions. Existing >500KB chunk warning remains. QA builds isolated under artifact directory after shared dist startup/missing-module issues; no backend source edits.

Harness corrections: native option roles initially overlapped custom list assertions; scope was narrowed to actual custom list. Missing required Books description correctly blocked submission, then completed for payload test. Color assertions wait for existing150ms transition to settle. These corrections preserve criteria rather than change working production rules. [Test summary](.tmp/design-repair-phase8-20261016/TEST-SUMMARY.md) and [machine browser evidence](.tmp/design-repair-phase8-20261016/browser-verification.json) provide details.

## R. DISCOVERED — OUT OF PHASE 8

Authors availability and Users reset remain source-observed pending gaps without independent runtime reproduction here: **DEFERRED — NOT REPRODUCED**. General stale search errors/unmount races or cross-client idempotency need separate evidence/ownership; no broad async architecture replacement attempted. Customer province/ward accessibility and external data behavior remain a separate family outside Admin scope. Native filter labels beyond representative controls are not whole-Admin certified.

## S. Known findings carried forward

Categories guard retains Phase7 status; unchanged, not rerun. Whole-Admin status/dark certification deferred. Membership fixed01/01/2026 description versus backend lifetime completed-order aggregate remains **KNOWN DOMAIN/COPY REVIEW REQUIRED**; no copy/formula change. Home clickable ancestor and bundle>500KB remain deferred. External payment remains **LOCAL/FIXTURE VERIFIED ONLY** from prior phases; not provider-certified or retested here.

## T. Deferred

Unrelated Admin mutations, full customer specialized selector audit, broad Admin native-label/status audit, upstream dataset/provider availability, cross-form async/unmount architecture, real production/payment testing and performance work. No new UI dependency/global framework was necessary; no stop-rule boundary crossed.

## U. Recommendation for Phase 9

Choose one independently bounded follow-up: reproduce Authors availability or Users reset pending issue, or audit customer AddressForm province/ward interaction with local controlled data. Review Membership period wording separately with the domain owner. Keep impact-based testing; no Phase9 implementation performed.

[Artifact README](.tmp/design-repair-phase8-20261016/README.md) · [Targeted before/after gallery](.tmp/design-repair-phase8-20261016/index.html) · [Impact map](.tmp/design-repair-phase8-20261016/IMPACT-MAP.md)
