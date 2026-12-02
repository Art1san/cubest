# Cubest: notes for working on this repo

- Edit `src/`, never the generated `index.html` / `sw.js` / `manifest.webmanifest` at the root. Rebuild with `python3 tools/build.py` and commit source and build output together.
- Module load order lives in `MODULES` in `tools/build.py`. Modules are plain scripts sharing globals; code that runs at first paint must not touch a `const`/`let` declared in a later module (use hoisted `function` helpers with try/catch, as `guideChecked()` and `aiAutoOn()` do).
- Run `npm test` after changes. Tests drive the built `index.html` with simulated cubes; real Bluetooth recordings are in `tests/fixtures/`.
- The owner is colourblind (protanopia): never rely on red/green or orange/green alone; use the existing palette and letters.
- Cube frame: the cube model has white on U and green on F (WCA scramble orientation). The solver's view (white bottom, yellow top) is a z2 of that; `PHYS` maps face names between them.
- Smart cube protocols are in `src/bt.js`; the Bluetooth log (settings menu, Copy Bluetooth log) is the way to debug a cube on a device you can't test on.
