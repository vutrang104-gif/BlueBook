# BlueBook Design System Repair — Phase 9

## A. Status

**PASS — bounded remaining Admin mutation safety.** Continued current nguyentrang3 working tree in umbalamana-2205/BlueBook-v2, preserving Phase1–8. No reset/checkout/discard/rebase, commit/push or Phase10 implementation. Read Phase7–8 reports, actual owners, API/backend policy and existing Action/Modal/Toast contracts before repair.

| Area | Status |
|---|---|
| Authors availability | PASS — independently reproduced and fixed |
| Users password reset | PASS — independently reproduced and fixed |
| Shared contract impact | Existing contracts consumed; shared implementations unchanged |
| Targeted regression | PASS; no unrelated historical browser suites |

Neither target was forced to KEEP: both emitted duplicate requests in independent runtime evidence. This is not whole-Admin certification.

## B. Files changed

Exactly two production files differ from fresh Phase9 source-before:

- `frontend/src/admin/pages/AuthorsPage.tsx`: availability-only ref/busy state; existing toggle wrapped with guard/finally; compact Action and Modal busy consumers.
- `frontend/src/admin/pages/UserDetailPage.tsx`: reset-only ref/busy/error state; compact Action/Field, readonly pending input, busy Modal and associated local alert.

UsersPage.tsx is the list and remains unchanged; reset lives in UserDetailPage. Existing Authors profile save/upload/show and Users profile/avatar/status handlers are unchanged. No new component/framework/dependency, CSS edit, API client, backend/schema, validation or security rule change. Added this report and local QA evidence under `.tmp/design-repair-phase9-20261016/`; artifacts remain local/ignored.

## C. Impact map

[IMPACT-MAP](.tmp/design-repair-phase9-20261016/IMPACT-MAP.md) was created before production changes. Pending belongs to each actual request owner, separate from unrelated save/upload busy states. Existing Action, Modal busy prop, Toast and Phase7 data-admin-mutation theme adapter suffice without editing them. Therefore Categories, selector consumers, customer shell and other historical features have no changed implementation dependency.

## D. Authors baseline reproduction

Row disclosure -> Archive -> existing confirmation -> AuthorsPage.toggle -> PATCH `/api/admin/authors/:id/availability` with inverted isActive. No pending guard/state in this handler, although author profile save/upload have their own busy state.

Fresh six cases: light desktop1440x1000 mouse/Enter/Space/same-turn, light390x844 mouse and dark390 mouse. Each first activation started a held request; action remained enabled; repeated activation emitted **2 requests**. Same-turn invokes the captured React click callback twice in one browser task before render; native mouse/key paths are separately tested. Controlled409 responses prevented repeated DB side effects during reproduction. One deliberate real local retry then archived the author and preserved existing toast/close/reload.

## E. Authors result

**PASS — FIXED.** Availability-specific synchronous ref blocks re-entry before React renders; render busy feeds native disabled/named aria-busy Action. Guard remains held through the original awaited reload even though success first closes confirmation. `finally` releases after success/failure. Original try/catch, availability semantics, labels/confirmation wording, success Toast and load sequence are unchanged.

After six corresponding cases: **1 held request**, repeats add0, controlled failure releases busy and keeps inline alert; deliberate retry adds exactly**1** request and DB is_active=false. A separate intentional restore emits**1** request and DB is_active=true. Restore is a third intentional operation after failed archive and successful retry, not a duplicate. No author records or history are deleted; unrelated author mutations were not migrated.

## F. Users reset baseline reproduction

Local-provider user detail -> Reset trigger -> password-entry Modal -> UserDetailPage.reset -> PATCH `/api/admin/users/:id/reset-password`. Existing submit had no reset-specific pending protection; profile/avatar busy did not protect it. Existing failure sets page-level error behind the open modal. Existing success clears input/closes; no success Toast exists.

Same six mode/theme/viewport cases independently reproduced **2 held requests**, enabled action and no busy semantics. Same-turn case uses two native form.requestSubmit calls, exercising form-level entry even if submit controls later become disabled. Controlled failure leaves fixture credential unchanged; deliberate real retry succeeds. No credential values, hashes, tokens, payloads or credential responses are recorded.

## G. Users reset result

**PASS — FIXED.** Reset-specific ref/busy state protects the native form entry; input becomes readonly while pending. Existing Modal busy policy blocks close/Escape/backdrop/cancel until request settles. Existing success request/clear/close sequence is unchanged, trigger focus restores, and reopening shows an empty credential field. No new success Toast or credential exposure was introduced.

Existing page error assignment remains; the same failure is also visible as an associated role=alert inside reset dialog. Local error clears at next request entry. Six after cases emit**1** held request with repeated activations adding0, and retry adds**1** real request. In-memory DB checks confirm credential changed and matches the fixture input while provider/role remain unchanged; only booleans are stored. Empty native required submission emits0 requests; existing minLength8/type=password preserved. Google-provider fixture has no reset trigger.

## H. Pending/error/retry semantics

Both owners use existing compact40 Action with stable width/height, named pending label, native disabled and aria-busy=true. Pending cancel/close disabled; actual Modal Tab containment, idle Escape/backdrop and focus restoration checked. No page-global disabled state or shared mutation abstraction.

Error releases ref and render state; action becomes usable and deliberate retry works. Users retains entered credential without logging it; readonly releases on failure. Authors retains the same pending confirmation/error. Authors existing success Toast role=status is checked in the actual flow; Users retains its existing close-only result. Actual light/dark idle, pending, disabled cancel, focus and alert checks pass; minimum measured text contrast **5.47:1**. No whole-Admin dark/WCAG claim.

## I. Business/security boundary

**Business logic: unchanged. Security rules: unchanged. Backend/API: unchanged. New dependency: none.** Availability payload/endpoint, provider restrictions, authorization, credential validation/policy and reset response interpretation remain. Backend generates/stores credentials exactly as before; no token/password generation or new logging behavior.

29 source invariants verify all existing API call/payload expressions, original request/success blocks, Authors original catch, unaffected owner handlers and byte-identical shared/API/selector/Categories sources. Users catch only adds local error presentation alongside existing page assignment. Frontend ref guard is not backend idempotency or cross-client concurrency protection.

Local/disposable synthetic accounts/authors only. Random credential material is held in memory, screenshot password fields are masked, and artifacts contain counters/booleans/geometry/colors only. No production/customer data mutation or environment secrets in evidence. Fixtures clean schema and child services in finally.

## J. Request-count evidence

| Flow | Before repeated pending activation | After pending | Deliberate retry | Safe result evidence |
|---|---:|---:|---:|---|
| Authors availability,6 cases | 2 requests each | 1; repeats+0 | +1 | Archived DB state, existing success toast; separate restore1 request / active state |
| Users reset,6 cases | 2 requests each | 1; repeats+0 | +1 | Credential verified in memory, only booleans stored; provider/role unchanged; close/clear/focus |

After failure and retry, two sequential intentional attempts total; Authors restore is a separate third intent. [Machine evidence](.tmp/design-repair-phase9-20261016/mutation-verification.json), [event traces](.tmp/design-repair-phase9-20261016/ADMIN-MUTATION-EVENT-TRACE.md) and [mutation map](.tmp/design-repair-phase9-20261016/ADMIN-MUTATION-MAP-PHASE9.md) separate both owners and explain native versus controlled same-turn paths.

## K. Targeted regression

| Check run | Why necessary |
|---|---|
| Authors6 after groups | Actual changed owner: slow response, native mouse/keys and same-turn entry, error/retry, Toast, archive/restore DB |
| Users6 after groups | Actual changed reset owner: form entry, busy/error/retry, actual local reset and dialog lifecycle |
| Provider/required validation1 group | Preserve actual native/provider restrictions without changing policy |
| Two-flow presentation4 groups | Existing Action/Modal/theme contracts newly consumed by these two local owners; measure actual focus/busy/feedback |
| Source invariants29 + standard unit suite73 | Bound business/shared-code impact and normal fast project validation |

**Historical browser regressions rerun: NONE.** Intentionally skipped Categories mutation suite, full Phase8 selectors, Cinematic/Alice/Rewards/Profile390/360/BookCard/Commerce/Account/Membership/customer Header. Shared Action, Modal lifecycle, Toast, Admin CSS, selector helpers and global shell are unchanged; no dependency path justifies those suites. Only actual touched modal behavior was tested. No historical full-site gallery recreated.

## L. Build/tests

Production TypeScript/Vite build PASS; frontend tests**73/73**; after mutation/provider groups**13/13**, presentation**4/4**, source invariants**29/29**. Authoritative before reproduction**12/12**. Completed main runs have0 page errors/broken-image findings and no document horizontal overflow.24 before/24 after screenshots cover only the two requested flows, desktop plus390 because controls are available in responsive modals. Build output isolated from baseline preview. Existing >500KB chunk warning retained; git diff --check passes with existing line-ending notices.

Initial QA screenshot mask used the wrong option shape and capture failed without emitting affected password screenshots. Corrected to a locator array before authoritative baseline; subsequent complete runs retained. No production workaround or business-rule weakening to satisfy QA. [Test summary](.tmp/design-repair-phase9-20261016/TEST-SUMMARY.md) includes counts, rationale and security limits.

## M. DISCOVERED — OUT OF PHASE 9

UserDetail retains its pre-existing page-wide error state shared by profile/avatar/reset; this phase adds reset-local visibility without redesigning the whole page's error lifetime. Existing frontend minimum8 versus backend minimum6/format/maximum72 remains unchanged, not silently aligned. Other author profile/upload and user profile/status mutation concurrency, unmount/stale responses and server idempotency require separate reproduction/owner work. No broad mutation migration.

## N. Known findings carried forward

- Membership fixed01/01/2026 description versus backend lifetime completed-order aggregate: **KNOWN DOMAIN/COPY REVIEW REQUIRED**, untouched.
- Home recommendation clickable ancestor, bundle>500KB, customer AddressForm specialized selector audit remain deferred.
- External payment remains **LOCAL/FIXTURE VERIFIED ONLY** from prior phases; no provider certification or payment testing here.
- Broad Admin dark/status/accessibility audit remains deferred.
- Phase7 Categories and Phase8 selectors preserved by unchanged-source checks, not claimed freshly retested.

## O. Phase 10 recommendation

Select one bounded follow-up with explicit ownership: customer AddressForm selector audit using controlled data, or independently reproduce another remaining mutation owner's concurrency. Review Membership period wording/domain separately. Keep impact-based regression, credential-safe evidence and stop at backend/security architecture boundaries. No Phase10 work executed.

[Artifact README](.tmp/design-repair-phase9-20261016/README.md) · [Targeted before/after gallery](.tmp/design-repair-phase9-20261016/index.html) · [Impact map](.tmp/design-repair-phase9-20261016/IMPACT-MAP.md)
