# sideshore-site

The public website for [Sideshore](https://sideshore.org/), a wind forecast and live-station app for iPhone, iPad and Mac.

- `/`: landing page
- `/privacy/`: privacy policy (App Store privacy URL)
- `/spots/`: wind spot guides (Hood River, Galveston, Corpus Christi, Maui)
- `/support/`: support (App Store support URL)

Plain HTML with inline CSS and JavaScript. No framework. This repo is the source of truth for the site: edit the pages here, and pushing to `main` publishes them.

## Run locally

```sh
npm run serve
# http://127.0.0.1:4173/
```

This builds `_site/` and serves it with `scripts/serve.mjs` (Node, no dependencies). Like Cloudflare, `/privacy` and `/privacy/index.html` redirect to `/privacy/`.

## Tests

```sh
npm ci
npx playwright install chromium webkit   # once
npm test
```

`npm test` runs three steps in order:

1. `npm run test:html`: [html-validate](https://html-validate.org/) (`html-validate:recommended`) on the three pages.
2. `npm run test:static`: Node's test runner on `tests/static.test.mjs`, with acorn for parsing. It checks that the build holds only public files and ships `_headers`, that inline scripts parse, that every local link and image exists, that `og:image` is on `https://sideshore.org/`, and that every image has `alt`, `width` and `height`.
3. `npm run test:e2e`: [Playwright](https://playwright.dev/) in Chromium and WebKit at widths of 390, 834 and 1440, in light and dark mode. Settings are in `playwright.config.mjs`.

`.github/workflows/ci-cd.yml` runs the same steps on every push to `main`, on pull requests against `main`, and when started by hand. If a step fails, it uploads `playwright-report/` and `test-results/` as an artifact for 7 days.

## Deploy

CI doesn't deploy the site. Cloudflare's Git integration (Workers Builds) builds every push to `main` with `npm run build` and publishes `_site/` to https://sideshore.org/. Cloudflare deploys whether or not the GitHub tests pass, so check CI before pushing to `main`.

## Analytics

Cloudflare adds its own cookieless Web Analytics script to the pages at the edge; it isn't in this repo.

The website also uses Google Analytics 4, only after the visitor chooses Allow. `assets/analytics.js` holds the measurement ID, the choice banner and the `app_store_click` event; the privacy policy's "This website" section describes it, so change both together. The app has no analytics.

## Layout

| Path | What |
|---|---|
| `index.html` | Landing page, including the wind-field animation and store-button script. |
| `privacy/` | Privacy policy page and its PDF. |
| `support/` | Support page. |
| `robots.txt`, `sitemap.xml` | For search engines. Add every new page to `sitemap.xml`. |
| `spots/` | Spot guides, styled by `assets/spots.css`. The monthly figures are fixed numbers worked out from NOAA Tides & Currents hourly wind, 2021 to 2025: the share of days with at least three readings of 15 kn or more between 10:00 and 18:00 local standard time. Stations: Galveston 8771341, Corpus Christi 8776139, Maui 1615680. The pages contact no weather service. |
| `assets/` | Icons, screenshots and the social image. |
| `_headers` | Security headers on every response (no framing, HSTS, nosniff, no referrer). Shipped by the build. |
| `scripts/build.mjs` | Copies only the public files into `_site/`. |
| `scripts/serve.mjs` | Local static server for `_site/`, also used by the browser tests. |
| `tests/` | `static.test.mjs` and `e2e/site.spec.mjs`. |

© 2026 Juan Carlos Estévez Rodríguez (JCTec). Screenshots and icon are not licensed for reuse.
