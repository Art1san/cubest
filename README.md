# Cubest

CFOP trainer and smart cube timer: OLL, PLL and F2L algorithms with recognition tips, a timer with WCA scrambles and step-by-step solve analysis, an AI coach, and a Guide that shows the best next moves while you solve.

Works with the MoYu WeiLong AI, the XMD Tornado V4 AI and GAN cubes (Gen2/3/4, including the GAN i4) over Web Bluetooth, and as a manual timer without one. Colourblind-friendly by default (protanopia).

The [live app](https://art1san.github.io/cubest/) is published from the root of this repository. To preview a local build, run `python3 -m http.server 8765 --bind 127.0.0.1` in the project folder and open [Cubest on localhost](http://localhost:8765/). After the first successful install, the app can launch offline. Your solves and settings are stored separately for each browser and site address.

## Getting around

The five main tabs are **Library**, **Trainer**, **Timer**, **Insights** and **Smart cube**. On phones the bar moves to the bottom and Smart cube is labelled **Cube**. Library and Trainer return to the last section you used while the page is open. Use the question mark in the header to search Help or the info icon beside a page title for related topics.

Sticker letters are on by default. Green, red and orange are marked **G**, **R** and **O**. When letters are off, dots still identify green stickers. Status labels, symbols and line patterns add cues beyond colour.

Move letters are tinted to match the centre of the face before each turn. Start Timer scrambles with white up and Library algorithms with yellow up, both with green facing you. The notation stays the same when the grip changes. Rotations and slices use neutral text.

In Timer, tap a scramble move to mark your place on a regular cube. Tap it again to clear the mark. With a keyboard, tab to the scramble, use Left or Right and press Enter. A smart cube tracks your progress automatically. The next move has a solid outline and underline, and corrections have dashed boxes.

The line under the clock fills as you hold. Release when the timer says **Let go to start**. A finish shows the saved time immediately, with a brief burst of confetti for a completed solve and a larger celebration for a personal best. Your device’s reduced motion setting turns off these timer effects. The move labels, hold instructions and results stay visible.

## Layout

| Path | What |
|---|---|
| `index.html`, `sw.js`, `manifest.webmanifest`, icons | The built site that GitHub Pages serves. **Generated: don't edit by hand.** |
| `src/` | `template.html` contains the markup and base styles. `ui.css`, `analysis.css` and `training.css` style the responsive layouts, themes, analysis and training views. `colours.css` defines the section, move and CFOP stage colours. `tools/build.py` lists the JavaScript modules in load order. |
| `src/vendor/` | Third-party code: aes-js (MIT) and min2phase (GPL-3.0) |
| `tools/build.py` | Joins `src/` into `index.html`, writes `sw.js` and the manifest |
| `tests/` | Browser tests (Playwright) with simulated smart cubes; `fixtures/` holds real Bluetooth recordings |

The cube drivers live in `bt.js`. The `smart.js` module manages connection and syncing. The timer and session statistics live in `timer.js`, with persistence in `history.js` and export and import in `backup.js`. See `solveview.js` and `analyze.js` for solve analysis, `guide.js` for Guide mode, `ai.js` for the coach, `casemodal.js` for case practice and `walkthrough.js` for the move viewer.

## Browsing algorithms

Choose **PLL**, **OLL** or **F2L** in Library. Press `/` to search by name, number or moves. Try `T perm`, `OLL 27` or `R U R' U'`. A wide turn can be written as `r` or `Rw`. Press Enter to open a single match or Escape to clear the search.

Use **Grid** to compare diagrams or **List** to scan more algorithms at once. Cubest remembers the layout across PLL, OLL and F2L. Filter by case group or learning status to narrow the selection.

Select a diagram or case name to open recognition tips, alternative algorithms and practice controls. The status button cycles through **New**, **Learning** and **Learned**. Each status has its own label and symbol.

**Compare** lists turns, rotations, best times and recent means for each algorithm. Choose **View moves** to play an algorithm at different speeds, step through it or select the next move. Drag the cube or use the arrow keys to rotate it. The viewer works without a smart cube and leaves your practice history untouched.

## Finger tricks

Open **Library → a case → View moves**. **Hands** shows translucent white gloves in a right-handed grip. A ring follows the active fingertip. Toggle it off for the larger cube-only view.

- Use the percentage above the cube to change **hand opacity**. The default is 35% over the stickers. The rest of the hand stays more visible. Choose 15% to prioritise the cube or 100% for an opaque grip. Both hand settings are remembered on the device and included in full backups.
- **Solver** shows the grip from slightly above the front face. **Contact** chooses a closer view for each move. At the back of the cube, the right hand appears on your left. A dashed ring shows a hidden fingertip and an arrow traces the current flick.
- Select a move, scrub through it with the slider or choose **Repeat this move**. Set speed to 0.25× for individual contacts. Drag the cube or use the arrow keys to look around. The slider still works with reduced motion.
- Search **Help** for “finger tricks” for direct examples. F2L 4 uses a right-index pinch, Sune uses a left-hand U2 after R, and the H perm alternates right ring and middle fingers on M2.

For a basic grip, rest your thumbs low on the front and wrap the other fingers around the back. Hold with the left hand for R or R′ and the right for L or L′. Flick U with the right index and U′ with the left. For F, pull down with the right index. For F′, push up with the right thumb when it is free.

Try **Sune double flick** at 0.5×. Watch the right index prepare for the pinch during R. At U2 the right wrist is still turned, so the left index and middle fingers take turns pulling the back corner. In **H perm slices**, switch to **Contact** to watch the right ring finger release as the middle finger takes over. Drag the slider to inspect the handover in either direction.

These are suggested executions. The planner considers the whole sequence, including wrist position, regrips and which hand is free. All built-in options are covered. A custom algorithm containing an unsupported move, such as a z rotation, stays in the cube-only viewer. The hand poses are generated procedurally. They do not measure how you hold a physical cube.

The grips draw on [Cubelelo’s finger-trick guide](https://www.cubelelo.com/blogs/cubing/finger-tricks-for-faster-solves-pro-techniques-to-learn), [Alexander Lau’s introduction](https://www.youtube.com/watch?v=rzvW3dI03ws) and [Speedsolving’s A-perm discussion](https://www.speedsolving.com/threads/oll-and-pll-discussion.2373/page-28).

For the techniques behind these examples, see [Jayden McNeill on U pushes and pinches](https://www.jaydenmcneillcubing.com/blog/blog-post-four-9k875) and [the Speedsolving discussion of M2 finger combinations](https://www.speedsolving.com/threads/how-to-do-m-moves-like-a-pro.40427/).

`fingertricks.js` chooses the grip sequence. `handpose.js` times the approach, contact and release of each pad, including the grip for the next move. `handrig.js` solves the joint angles and checks clearance from the moving layers and adjacent fingers. `handskin.js` fits a continuous glove mesh to the joints and smooths the bends. `handrender.js` uses `handgl.js` for WebGL 2 lighting and depth when available, with a Canvas 2D fallback. Both paths apply the chosen opacity once over the stickers. The mesh and joint weights are embedded in the build, loaded on first use and available offline. The white material uses the shape of the glove for lighting and needs no image textures.

The glove geometry and joint weights are adapted from [Miodrag Sejic’s Godot XR Tools hands](https://github.com/GodotVR/godot-xr-tools/tree/6fc5361db295c12b5e51ee5b9fee09751a4458e7/addons/godot-xr-tools/hands) ([CC0 1.0](https://github.com/GodotVR/godot-xr-tools/blob/6fc5361db295c12b5e51ee5b9fee09751a4458e7/addons/godot-xr-tools/hands/License.md)). A normal build reads the checked-in `src/vendor/hand.bin`. To regenerate this asset, run `node tools/pack-hand.cjs <directory>` with the directory containing the original `model/Hand_Nails_R.gltf`. The packer verifies the file hash and uses only Node built-ins.

## Personal practice

- **Daily** at `#train/daily` offers ten drills per session per local day. Grading the first one saves the plan. You can close the app and resume after any graded drill. Adaptive practice combines your latest 100 Solo solves in that session with recent misses and due reviews. Recognition and execution histories follow you across sessions. Successful study days extend review intervals to 1, 3, 7, 14 and 30 days. A miss resets the interval.
- **F2L** at `#train/f2l` covers all 41 cases in four slots. Practise recognition, timed insertions, fixed-grip execution or two-pair lookahead. The live gyro checks rotations when available. Lookahead reports the pair splits and the gap before the next smart-cube turn.
- **Cross** at `#train/cross` supports all six colours and exact 1–8 move distances. Use automatic difficulty, practise a timed cross, enter a plan after an optional 15-second inspection or finish with any first pair. Alternate solutions count if the resulting pieces are correct. A half turn counts as one move.

Follow the displayed bottom and front colours before applying setup moves. A synced smart cube starts timing on the first turn after setup. A regular cube works with manual timing and self-grading. Training never adds a solve to Timer records. Drill results and today's plans are saved locally and included in full backups.

`practice.js` schedules reviews and stores results. `drills.js` runs the Trainer interface, with case generation and checks in `pairdrill.js` and `crossdrill.js`.

## Insights and 3D replay

Open **Insights** to review the Timer’s current session. Drag across the progress chart or use the arrow keys, then select **Review solve**. The chart covers individual results, ao5, ao12, ao50, ao100, CFOP stages, recognition and execution times, turns, TPS and rotations. The range filters the chart, stage breakdown and case comparisons. Averages can include preceding solves needed to complete a rolling window. The records section covers the entire Solo session.

**Cases to review** compares a case with your other cases in the same stage. It needs at least three attempts on each side of the comparison. A case appears when its median time is at least 10% and 0.25 seconds slower. Recognition is estimated from the pause before the first turn. Stage gaps compare your median with your 25th percentile after five attempts. **Most improved** compares the earlier and later halves of at least six attempts. See Help for details. These calculations run locally without an AI key.

Open **Analysis** or select a recorded solve to play it back. Drag the cube to rotate the camera, step through turns or jump to a stage. **Compare with Guide** uses the starting position of that stage. **Retry stage** gives a setup from solved, then times the attempt manually or with a smart cube. Retries and the simulated example are excluded from history. A complete turn recording is required for playback. Manual solves still count towards time trends and averages. Open a manual result to see its scramble, the change from the previous time and available rolling averages.

`trends.js` computes the statistics, `insights.js` renders the dashboard and `replay.js` handles playback and retries. New smart-cube solves store the identified F2L case IDs in the analysis. Earlier recordings are checked on demand without rewriting saved history.

## Solve history and backups

For manual timing, tap the clock or press Space to begin inspection if enabled. Hold until the timer shows **Let go to start**, then release to start. Tap again or press Space to stop. With a connected smart cube, follow the scramble and start with the first turn.

The timer tracks Solo and Guided solves separately within each session. Manual solves count towards Solo results. Using the Guide at any point marks that attempt as Guided. Each group has its own averages, stage statistics and coach analysis. Only Solo results earn personal bests. CSV exports include both groups and a Mode column.

On first use, Cubest migrates the browser's existing solves to IndexedDB. The old copy stays in place until the transaction succeeds. There is no fixed limit on session length. Browser storage limits still apply. If a save fails, use **Back up now** before closing the tab. If a second tab has changed the same history, back up the unsaved tab, reload it and import that file to recover new solves.

Use **Settings → Sessions and backups → Back up all data** to save sessions, analysis, case progress, preferred and custom algorithms, practice times and app preferences. API keys, AI settings and remembered Bluetooth addresses remain on the device.

**Import a Cubest file** accepts full backups and older session files. It merges sessions by ID and keeps existing solves with matching date, duration and mode. Local settings and preferred algorithms take precedence. Progress keeps the higher learning status. For practice histories, the app matches equal durations by occurrence count and keeps up to 50 entries per case or algorithm, giving priority to local times. Clearing browser site data removes the local copy.

## Working on it

```sh
npm install                       # Playwright, for the tests
npx playwright install chromium   # once
python3 tools/build.py            # src/ -> index.html, sw.js, manifest
npm test                          # all tests; `npm test -- guide` runs matching ones
```

Edit the source in `src/`, run `python3 tools/build.py` and commit the rebuilt files alongside your changes. The version in Settings is the build time. Set `CUBEST_VERSION` to override it. Each build has its own offline cache, which is installed on an online visit.

GitHub Actions rebuilds and runs the tests on every push and pull request, and fails if `index.html` doesn't match `src/`.

## Licence

GPL-3.0 (see `LICENSE`), because Cubest includes min2phase and follows csTimer's smart cube protocol code, both GPL-3.0. aes-js is MIT.
