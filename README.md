# Cubest

CFOP trainer and smart cube timer: OLL, PLL and F2L algorithms with recognition tips, a timer with WCA scrambles and step-by-step solve analysis, an AI coach, and a Guide that shows the best next moves while you solve.

Works with the MoYu WeiLong AI, the XMD Tornado V4 AI and GAN cubes (Gen2/3/4, including the GAN i4) over Web Bluetooth, and as a manual timer without one. Colourblind-friendly by default (protanopia).

**Live:** served by GitHub Pages from the root of this repository.

## Layout

| Path | What |
|---|---|
| `index.html`, `sw.js`, `manifest.webmanifest`, icons | The built site that GitHub Pages serves. **Generated: don't edit by hand.** |
| `src/` | Source: `template.html` (markup and styles) and the JavaScript modules, loaded in the order listed in `tools/build.py` |
| `src/vendor/` | Third-party code: aes-js (MIT) and min2phase (GPL-3.0) |
| `tools/build.py` | Joins `src/` into `index.html`, writes `sw.js` and the manifest |
| `tests/` | Browser tests (Playwright) with simulated smart cubes; `fixtures/` holds real Bluetooth recordings |

Main modules: `bt.js` (smart cube drivers), `smart.js` (connection, syncing, self-correction), `timer.js` (timer, sessions, export), `solveview.js` and `analyze.js` (solve analysis), `guide.js` (CFOP solver and Guide mode), `ai.js` (AI coach), `casemodal.js` (case practice pages).

## Working on it

```sh
npm install                       # Playwright, for the tests
npx playwright install chromium   # once
npm run build                     # src/ -> index.html, sw.js, manifest
npm test                          # all tests; `npm test -- guide` runs matching ones
```

Edit files in `src/`, run `npm run build`, and commit the source **and** the rebuilt `index.html`/`sw.js` together. GitHub Pages publishes the commit within a minute or two; the installed app updates the next time it opens online. The version label in the settings menu is the build time (set `CUBEST_VERSION` to override).

GitHub Actions rebuilds and runs the tests on every push and pull request, and fails if `index.html` doesn't match `src/`.

## Licence

GPL-3.0 (see `LICENSE`), because Cubest includes min2phase and follows csTimer's smart cube protocol code, both GPL-3.0. aes-js is MIT.
