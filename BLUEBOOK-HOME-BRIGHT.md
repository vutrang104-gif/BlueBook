# BlueBook bright Home

The opening now uses a soft sky-blue and white atmosphere, navy editorial typography, muted blue italic text, royal-blue primary CTA and a light outlined secondary CTA. The two-column composition remains focused on the headline and book; mobile stacks the book below the copy.

The hero book is a new original vector cover at `frontend/public/home-assets/bluebook-horizons-cover.svg`: a curated BlueBook volume titled “Những chân trời mới”, with a restrained landscape through an arched window, collection typography and a small B emblem. Existing CSS geometry now gives it a blue spine, cream page edges, pale-blue bookmark, restrained reflections and softer shadows. No raster generation or external asset service was used.

The shared capsule header uses a light translucent surface on Home, Rewards and account pages. Its component, real balance data, single Bluk chip, Profile–Bluk–Cart order and navigation remain shared.

The Featured menu now targets its existing campaign transition. With reduced motion, the campaign CTA scrolls to its static section. Existing catalog, promotion content and campaign artwork remain in place.

## Validation

- Production build passed.
- 52 frontend tests passed.
- Home browser QA: 10 checks passed in a disposable PostgreSQL schema using actual authenticated responses.
- Rewards/shared-header regression: 16 browser checks passed, including real balance updates after claims and persistence across routes/reload.
- Screenshots inspected at 1440×900, 1280×800, 1024×768, 768×1024, 390×844 and 360×740. No page overflow, text/book overlap or header overlap; book remains inside these viewports.
- Verified primary CTA, campaign CTA, Featured menu, Books menu, keyboard transitions, reduced-motion navigation, one Bluk control and matching shared Home/Rewards capsule styles.

Artifacts: `frontend/qa-artifacts/home-bright/` includes `before-desktop.png`, `after-1440.png`, responsive screenshots, shared-header screenshots, layout measurements and QA results.
