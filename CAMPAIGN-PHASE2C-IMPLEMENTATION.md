# Phase 2C — Creative Registry + Template Compatibility

Date: 2026-10-12. Registry/type/placement/renderer work is implemented. **BOOK_SPECIFIC edition auto-validation: NOT IMPLEMENTED**, following the task's stop rule. No schema or migration was added.

## 1. Stable Book identity audit

Reviewed `backend/src/database/migrations.ts`, `notifications.migration.ts`, Book service/API and `SaveBookDto`, plus frontend Book types. A read-only inspection of the local PostgreSQL `public.books` schema confirms the same result:

| Field / candidate                                                                | Exists on Book?      | Unique?                             | Identifies an edition across environments?                       |
| -------------------------------------------------------------------------------- | -------------------- | ----------------------------------- | ---------------------------------------------------------------- |
| `id`                                                                             | Yes                  | Primary key                         | No; generated independently by each database                     |
| `title`, `author`                                                                | Yes                  | No                                  | No; neither is an edition identifier, and matching is prohibited |
| `category_id`                                                                    | Yes                  | No                                  | No; identifies a category                                        |
| `category_slug`, author `slug` in API projections                                | Related objects only | Unique on category/author, not Book | No                                                               |
| ISBN / ISBN13 / SKU / Book slug / Book code / external identifier / edition code | No                   | N/A                                 | Unavailable                                                      |

The remaining columns are description, price, stock, low-stock threshold, image URL, active flag, created timestamp and release schedule/status. The only unique Book index is `books_pkey(id)`.

**Source hiện không có stable Book identity phù hợp để enforce BOOK_SPECIFIC compatibility.** No title matching, author/title matching, fixed Book ID, magic seed, or schema workaround was introduced.

## 2–3. Registry architecture and creative definitions

`backend/src/modules/campaigns/creative-registry.ts` owns immutable code definitions and business checks. The only definition is:

| Key               | Label           | Campaign type  | Placement      | Compatibility | Enabled |
| ----------------- | --------------- | -------------- | -------------- | ------------- | ------- |
| `ALICE_CINEMATIC` | Alice Cinematic | PRODUCT_LAUNCH | HOME_CINEMATIC | BOOK_SPECIFIC | true    |

`GENERIC` is supported in the definition/catalog contract, but no unimplemented generic creative is exposed. No component name is stored in the database.

## 4. Admin API

`GET /api/admin/campaign-creatives`, protected by the existing `AdminGuard`.

Optional validated filters: `type`, `placement`, `bookId`. Type/placement filter the actual enabled catalog. `bookId` validates that the selected Book exists; it does **not** prove edition compatibility.

Alice response includes the required metadata and:

```json
{
  "compatible": null,
  "compatibilityStatus": "NOT_IMPLEMENTED",
  "incompatibilityReason": null,
  "compatibilityNote": "Source hiện không có stable Book identity phù hợp để enforce BOOK_SPECIFIC compatibility."
}
```

`null` explicitly means unknown, not compatible or incompatible. Returning `true` here would claim an edition check that cannot currently be performed. A GENERIC definition would return `true` / `COMPATIBLE`.

The public placement API still sends `creativeKey` and its existing contract; it does not send catalog metadata or the new Admin-only `creativeLabel`.

## 5. Backend validation

Create, merged partial update, and draft publish validate creative existence, enabled flag, campaign type and placement through the server registry. Invalid combinations return HTTP 400, before persistence; transactional updates roll back on failure. Lifecycle/overlap locks and Book/reminder validation remain in place.

Edition matching is deliberately deferred. An existing Admin can still configure Alice against a Book manually, as before; **this phase does not guarantee that the Book is the Alice edition**. Registry validation must not be described as full BOOK_SPECIFIC enforcement.

## 6. Admin UI

New forms start with no creative selected. Book and placement contextualize an API-loaded creative dropdown; there is no raw creative input or hardcoded option list. Options show label, description and compatibility mode. An incompatible option is disabled and displays its reason. API loading/error prevents saving a configurable creative, supports retry, and ignores stale responses after Book changes or unmount.

Alice displays an explicit notice that edition compatibility is unverified and must currently be checked by the Admin. The existing active-campaign edit restrictions are preserved.

Detail/list use the backend-resolved label. Unresolved legacy keys show the raw key with “Creative không còn được hỗ trợ”; they remain readable without crashing.

## 7. Frontend renderer mapping

`frontend/src/components/home/rendererRegistry.tsx` maps `ALICE_CINEMATIC` to the existing `CinematicHome`. `HomePage` delegates rendering to `HomeCampaignRenderer`. Unknown keys, including inherited object names, resolve to the existing baseline with a null campaign. Existing public-contract checks and focus/end/release refresh logic remain in place.

No changes to CinematicHome internals, narrative, assets, GSAP, palettes or CTA implementation.

## 8. Existing campaigns

Read-only local audit found two existing PUBLISHED Alice campaigns (`ALICE_LOCAL_TEST` and `TEST`). Their Book references and campaign records were not modified. Their stable edition compatibility cannot be verified with the current schema, and is reported as pending.

Legacy unknown keys remain in history and the public response; customer rendering falls back to baseline. New invalid keys are rejected; edits/publish cannot silently preserve an unsupported key as a valid new configuration. Cancel, End Early and archive do not run new creative checks or rewrite history.

## 9. Verification

- Backend build: PASS.
- Frontend TypeScript and Vite production build: PASS. Vite/esbuild required execution outside the sandbox because child-process spawning was restricted. Vite reports a bundle-size warning.
- `npm run test:campaigns` in backend: **21/21 PASS**, including real Nest HTTP API requests, Admin authentication, invalid create/update keys, wrong placement/type, filtered catalog, pending compatibility metadata, legacy publish rejection without mutation, public-contract separation, lifecycle, concurrent overlap prevention, checkout/release eligibility, End Early, Cancel, reminder preservation and unchanged legacy rewards/ledger.
- Home and Campaign presentation tests, run in one Node process to avoid sandbox subprocess restrictions: **12/12 PASS**, including renderer mapping, unknown/inherited keys, baseline and existing Alice CTA/DOM, focus refresh and active/scheduled edits.
- Correct Alice edition allowed / another edition rejected: **NOT IMPLEMENTED**; no suitable stable identifier exists.
- Admin browser QA: **11/11 groups PASS**, covering API-backed dropdown, incompatible disabled option/reason, pending identity notice, label and unsupported legacy badge in detail/list, form/API errors, lifecycle, overlap, filters and responsive layouts.
- Home browser QA: **10/10 groups PASS**, covering unknown-key baseline without Alice palettes, existing Alice 0 → 1 → 2, both Header palettes/geometry, reminders, PRODUCT_RELEASED, CTA/Book detail, stock/visibility, End Early/Cancel, expiry refresh, mobile/reduced motion and surrounding Rewards/notifications/cart availability. No browser JavaScript errors.
- Browser QA results and screenshots: `.tmp/campaign-phase2c-admin/` and `.tmp/campaign-phase2c-home/`. Initial navigation/selector test failures were resolved by serving the production build and checking the actual option disabled property; the final runs passed.

Fixtures run in disposable randomly named PostgreSQL schemas, leaving application data unchanged.

## 10. Files changed in this task

Backend:

- `backend/src/modules/campaigns/creative-registry.ts` (new)
- `backend/src/modules/campaigns/dto/list-creatives.dto.ts` (new)
- `backend/src/modules/campaigns/campaigns.module.ts`
- `backend/src/modules/campaigns/campaigns.controller.ts`
- `backend/src/modules/campaigns/campaigns.service.ts`
- `backend/src/modules/campaigns/campaigns.rules.spec.ts`
- `backend/src/modules/campaigns/campaigns.postgres.spec.ts`

Frontend:

- `frontend/src/admin/api.ts`
- `frontend/src/admin/types.ts`
- `frontend/src/admin/campaignPresentation.ts`
- `frontend/src/admin/components/CampaignForm.tsx`
- `frontend/src/admin/components/CampaignCreativeLabel.tsx` (new)
- `frontend/src/admin/pages/CampaignDetailPage.tsx`
- `frontend/src/admin/pages/CampaignsPage.tsx`
- `frontend/src/components/home/rendererRegistry.tsx` (new)
- `frontend/src/pages/HomePage.tsx`
- `frontend/tests/campaignPresentation.spec.cjs`
- `frontend/tests/homeCampaign.spec.cjs`
- `frontend/qa-campaign-admin.cjs`
- `frontend/qa-home-campaign.cjs`

Documentation: this report. Temporary read-only audit helper: `.tmp/phase2c-identity-audit.cjs`.

The workspace already contained extensive changes; these were preserved. No Rewards, Minigame, ledger or probability source was edited in this task.

## 11–13. Migration, identity decision and next step

**No migration or new Book field in this phase.** No `campaign_creatives` table.

Identity alternatives and their migration impact:

| Option                                                   | Migration impact                                                                                                                                                                                                                                                                          |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Immutable unique edition code (**selected by the user**) | Add a nullable Book edition code, backfill verified edition mappings consistently across environments, enforce uniqueness, define immutability, and decide whether all Books must be populated before adding NOT NULL. Requires an authoritative Alice edition code and reviewed mapping. |
| Unique ISBN-13                                           | Add nullable normalized ISBN-13 with uniqueness and format validation, backfill from verified publisher/catalog data; support Books without ISBN and distinguish editions/formats.                                                                                                        |
| External edition ID                                      | Add a source namespace and external edition ID with a composite unique constraint; backfill verified source mappings and define ownership/synchronization.                                                                                                                                |

The user selected immutable, unique edition code shared across environments. This resolves the identity strategy, but the canonical Alice edition code and authoritative per-environment backfill mapping are still required. Next: prepare a separately reviewed edition-identity migration/backfill plan, then bind the Alice registry definition to that code and add positive/negative edition tests at create/update/publish and catalog lookup. Do not infer backfill mappings from titles or fixed DB IDs.
