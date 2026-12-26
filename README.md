# Cubest

CFOP trainer and smart cube timer: OLL, PLL and F2L algorithms with recognition tips, a timer with WCA scrambles and step-by-step solve analysis, an AI coach, and a Guide that shows the best next moves while you solve.

Works with the MoYu WeiLong AI, the XMD Tornado V4 AI and GAN cubes (Gen2/3/4, including the GAN i4) over Web Bluetooth, and as a manual timer without one. Colourblind-friendly by default (protanopia).

**Live:** served by GitHub Pages from the root of this repository.

## Layout

| Path | What |
|---|---|
| `index.html`, `sw.js`, `manifest.webmanifest`, icons | The built site that GitHub Pages serves. **Generated: don't edit by hand.** |
| `src/` | `template.html` contains the markup and base styles. `ui.css`, `analysis.css` and `training.css` style the responsive layouts, themes, analysis and training views. `tools/build.py` lists the JavaScript modules in load order. |
| `src/vendor/` | Third-party code: aes-js (MIT) and min2phase (GPL-3.0) |
| `tools/build.py` | Joins `src/` into `index.html`, writes `sw.js` and the manifest |
| `tests/` | Browser tests (Playwright) with simulated smart cubes; `fixtures/` holds real Bluetooth recordings |

The cube drivers live in `bt.js`. The `smart.js` module manages connection and syncing. The timer and session statistics live in `timer.js`, with persistence in `history.js` and export and import in `backup.js`. See `solveview.js` and `analyze.js` for solve analysis, `guide.js` for Guide mode, `ai.js` for the coach and `casemodal.js` for case practice.

## Browsing algorithms

Use **Grid** to compare diagrams or **List** to scan more algorithms at once. Cubest remembers the layout across PLL, OLL and F2L. Filter by case group or learning status to narrow the selection.

Select a diagram or case name to open recognition tips, alternative algorithms and practice controls. The status button cycles through **New**, **Learning** and **Learned**. Each status has its own label and symbol.

## Personal practice

- **Daily** at `#train/daily` offers ten drills per session per local day. Grading the first one saves the plan. You can close the app and resume after any graded drill. Adaptive practice combines your latest 100 Solo solves in that session with recent misses and due reviews. Recognition and execution histories follow you across sessions. Successful study days extend review intervals to 1, 3, 7, 14 and 30 days. A miss resets the interval.
- **F2L** at `#train/f2l` covers all 41 cases in four slots. Practise recognition, timed insertions, fixed-grip execution or two-pair lookahead. The live gyro checks rotations when available. Lookahead reports the pair splits and the gap before the next smart-cube turn.
- **Cross** at `#train/cross` supports all six colours and exact 1–8 move distances. Use automatic difficulty, practise a timed cross, enter a plan after an optional 15-second inspection or finish with any first pair. Alternate solutions count if the resulting pieces are correct. A half turn counts as one move.

Follow the displayed bottom and front colours before applying setup moves. A synced smart cube starts timing on the first turn after setup. A regular cube works with manual timing and self-grading. Training never adds a solve to Timer records. Drill results and today's plans are saved locally and included in full backups.

`practice.js` schedules reviews and stores results. `drills.js` runs the Trainer interface, with case generation and checks in `pairdrill.js` and `crossdrill.js`.

## Insights and 3D replay

Open **Insights** (**Stats** on phones) to review the Timer’s current session. Drag across the progress chart or use the arrow keys, then select **Review solve**. The chart covers individual results, ao5, ao12, ao50, ao100, CFOP stages, recognition and execution times, turns, TPS and rotations. The range filters the chart, stage breakdown and case comparisons. Averages can include preceding solves needed to complete a rolling window. The records section covers the entire Solo session.

**Cases to review** compares a case with your other cases in the same stage. It needs at least three attempts on each side of the comparison. A case appears when its median time is at least 10% and 0.25 seconds slower. Recognition is estimated from the pause before the first turn. Stage gaps compare your median with your 25th percentile after five attempts. **Most improved** compares the earlier and later halves of at least six attempts. See Help for details. These calculations run locally without an AI key.

Open **Analysis** or select a recorded solve to play it back. Drag the cube to rotate the camera, step through turns or jump to a stage. **Compare with Guide** uses the starting position of that stage. **Retry stage** gives a setup from solved, then times the attempt manually or with a smart cube. Retries and the simulated example are excluded from history. A complete turn recording is required for playback. Manual solves still count towards time trends and averages. If colourblind letters are disabled, a dot identifies each green sticker in replay.

`trends.js` computes the statistics, `insights.js` renders the dashboard and `replay.js` handles playback and retries. New smart-cube solves store the identified F2L case IDs in the analysis. Earlier recordings are checked on demand without rewriting saved history.

## Solve history and backups

The timer tracks Solo and Guided solves separately within each session. Manual solves count towards Solo results. Using the Guide at any point marks that attempt as Guided. Each group has its own averages, stage statistics and coach analysis. Only Solo results earn personal bests. CSV exports include both groups and a Mode column.

On first use, Cubest migrates the browser's existing solves to IndexedDB. The old copy stays in place until the transaction succeeds. There is no fixed limit on session length. Browser storage limits still apply. If a save fails, use **Back up now** before closing the tab. If a second tab has changed the same history, back up the unsaved tab, reload it and import that file to recover new solves.

Use **Settings → Sessions and backups → Back up all data** to save sessions, analysis, case progress, preferred and custom algorithms, practice times and app preferences. API keys, AI settings and remembered Bluetooth addresses remain on the device.

**Import a Cubest file** accepts full backups and older session files. It merges sessions by ID and keeps existing solves with matching date, duration and mode. Local settings and preferred algorithms take precedence. Progress keeps the higher learning status. For practice histories, the app matches equal durations by occurrence count and keeps up to 50 entries per case or algorithm, giving priority to local times. Clearing browser site data removes the local copy.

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
