# JBike6

Browser app that computes bicycle stability from the linearized Whipple–Carvallo model. Derived from the 2015 MATLAB JBike6 release. Read `README.md` for the feature list.

## Commands
- Run: open `index.html` directly. No build, no server.
- Test: `node --test tests/*.test.js` (all must pass before a commit). GitHub Actions runs the same command on every push and pull request (`.github/workflows/test.yml`).
- The reference tests (`matlab-model`, `paper-benchmark`, `eigen-reference`, `control-lab-transfer`, `ride-simulator`, `design-reference`, `app-features`, `geometry-drawing`) pull the model and simulator code out of `index.html` by text markers and check it against the original MATLAB, the published paper and the exact solution of the linear system. `geometry-drawing` runs the 2D and 3D drawing functions against a recording canvas (`tests/helpers/recording-canvas.js`) and measures what they draw. If you rename or reorder the functions they cut out, update the markers. `docs/audit/README.md` maps each test to what it checks. Any change to the geometry drawing functions (`drawGeometryCanvas2D`, `drawGeometryCanvas3D` and their helpers) must keep `geometry-drawing` passing. Any change to `assembleWhippleModel`, `combineJBikeBodies`, `charPolyCoeffs`, `computeStateSpaceAndTF`, `runPerturbationSimulation` or `runControlledSimulation` must keep them passing. Regenerate the references with the four `tests/fixtures/make_*_reference.py` scripts (needs numpy; run `make_matlab_reference.py` first). The benchmark preset carries the paper's exact Table 1 values, so do not round them.
- The simulators use fixed-step RK4 with automatic sub-steps for stiff systems (`rk4SubstepCount`). Do not remove the sub-steps: without them stiff designs and high feedback gains blow up and report false crashes.
- Screenshot check: Chromium and Playwright are preinstalled in cloud sessions. Load `file:///.../index.html`. The old tab buttons (`.lab-tab-btn`) are hidden, so switch tabs with `document.querySelector('.lab-tab-btn[data-tab="control"]').click()` through `page.evaluate`.

## Architecture
- Why several files and not one: the PMR build standard prefers a single HTML file, but this app keeps feature modules as separate scripts because the Node tests `require` each module and the reference tests cut code out of `index.html` by text markers. Keep the split. New self-contained features can go in a new root script that follows the same `window.JBike6*` plus `module.exports` pattern.
- `index.html` holds the markup, an inline `<style>` block, the model assembly and all main canvas drawing. Feature modules in the repo root are plain scripts that attach `window.JBike6*` and also export through `module.exports` for the Node tests.
- `instrument-ui.css` loads after the inline styles and overrides them, often with `!important`. Put new visual rules at the end of it.
- `components.css` loads last and holds shared component rules (buttons, form controls, status text, panels, navigation) grouped by component. Only rules that could be moved without changing which rule wins a tie were moved; the rest stay in the two older files. Before and after any CSS move or edit that should not change the look, run `node tests/browser/style-snapshot.js capture before.json` (serve the repo over http first, set `SNAPSHOT_PAGE`), then again after, then `compare before.json after.json`. It must print IDENTICAL.
- `.lab-tab-btn` buttons are hidden routing state. The visible navigation is built by `viz-workspace.js`, and its order is asserted in `tests/viz-workspace.test.js`.
- `.workspace-grid` is hidden on the Control, Landscape and Optimization tabs, so anything meant to show on every tab lives outside it.

## Design rules
- Color is semantic. Blue is selection and interaction, red is instability only, green is stability, ochre is rider and rear assembly. Never use red for a selected or active state.
- Tokens live in `:root` in `instrument-ui.css` (`--select`, `--signal`, `--stable`, `--ochre`, `--ink`, `--paper`). Canvas code cannot read CSS variables, so the same hex values are repeated in the JS, including inside `rgba(...)` strings (search for those too when changing a color): `#1747e6` blue, `#e0301e` red, `#168a4a` green, `#b07a10` ochre, `#0d1226` ink, `#f4f5f7` paper. Change both places together. Text uses the darker text-safe shades below.
- Type: Archivo for everything, IBM Plex Mono for numbers only. Both are bundled in `fonts/` (woff2, with the SIL OFL texts) and declared with `@font-face` in the `<head>` of `index.html`; do not go back to loading them from Google Fonts. Sentence case, no all-caps labels, no letter-spaced eyebrows. `text-transform` is forced to `none` site-wide.
- Accessibility rules, enforced by `tests/accessibility.test.js` and `tests/browser/ux-scan.js`:
  - No text below 12px anywhere: CSS, inline styles, canvas `font` strings, subscripts. Do not add a smaller size.
  - Text must reach 4.5:1 contrast on paper, panel and well. For text use the text-safe shades `--stable-text` `#0b6b33`, `--signal-text` `#b82416`, `--ochre-text` `#805800` (canvas code: the `TEXT_SAFE` map). The brighter colors are for fills, dots and lines only. Do not write a new gray as a hex value, use `--muted`.
  - Color is never the only cue in a chart. On the root-locus plot oscillation is a hollow ring and growth or decay is a filled dot. On the ride-test chart lean is solid and steer is dashed. Keep the legends in step.
  - Every canvas that carries data has `role="img"`, an `aria-label`, and an `aria-describedby` text built by `canvas-descriptions.js` (tested in `tests/canvas-descriptions.test.js`).
  - On phones and touch screens every control is at least 44 x 44px (the block at the end of `instrument-ui.css`; checkboxes count through their 44px label row). The phone header grid rows are `auto`, so tall controls cannot overlap.
  - After any visual change run `node tests/browser/ux-scan.js` (needs Playwright). It measures the rendered page on every tab at phone and desktop width.
- No shadows, no rounded corners, no gradient washes, no dark hero banners, no pill badges. Status is plain colored text. Number steps only when the content is really a sequence.
- Stability view order (owner's decision): 3D geometry (opens in its 3D view) first, then the ride test, then the root-locus plot last. Do not move the plot back to the top without being asked.

## Defaults and header
- The page opens on the profile named by `DEFAULT_PRESET_KEY` in `index.html` (Modern Trail MTB — Full 29"). The `<option selected>` and the header's first "Model" text in the markup must be changed with it. Otherwise the header names one bike for a frame before the script corrects it.
- The Geometry card and the root-locus plot open in their 3D views. After the first `recomputeAll(true)` the load handler clicks `btnGeomMode3D` and `btnRootMode3D`, so the real click path (labels, camera controls, ride simulation) runs. Do not set `geomViewMode` / `rootViewMode` to `'3d'` in `appState` instead: the first draw would run before the model exists.
- The header's "Model" cell and the profile select add "modified" through `syncModelModifiedLabel()` (called at the end of the parameter sync) whenever `appState.params` differs from `PRESETS[appState.presetKey]` by more than `MODIFIED_TOLERANCE`. The wheel-size buttons change only wheel diameters (and, with the pitch option, head angle) and never switch profile on purpose: a profile is a whole bike, and "Full 29\"" the button is not the "Modern Trail MTB" profile. The rider-stance toggle is not a parameter and does not count.
- The strip above the header is the way back to the PMR site. It is a plain link with `target="_top"` (the page is iframed), outside the sticky header so the measured header height is unchanged. The Lucide cycling icon appears on it and before the "JBike6" title, `aria-hidden`.
- The Selected-eigenmode inspector card is `position: fixed`; on windows wider than the 1880px content cap it is anchored to the content's right edge, not the browser's.

## Plain language
- `plain-language.js` turns the stability analysis into sentences shown under the root-locus plot ("What am I looking at?"). Keep wording non-technical and update `tests/plain-language.test.js` with any change.

## Introduction
- The page opens with a one-sentence description and a "Say more" / "Say less" toggle (`.intro` in `index.html`) that reveals two plain-language paragraphs. The wording is the owner's: do not change it without being asked. The toggle script must stay below the elements it uses. `tests/intro.test.js` runs it against stand-in elements.

## JSON import
- `parameter-limits.js` checks a pasted configuration against the original help file's limits before `appState.params` is replaced, and the JSON box shows "Not applied." with plain reasons. Every preset must pass (`tests/parameter-limits.test.js`). Wheel inertias are only required to be zero or more, because the help allows geared flywheels.

## Reaction time
- `reaction-time.js` turns the largest real eigenvalue into a doubling time (ln 2 / Re λ) shown under the stability plot and in the inspector. It describes the bike with nobody steering. Do not present it as a rider model or add a pass/fail threshold without a source.

## Speed ruler
- `speed-ruler.js` draws the strip under the root-locus plot: wobble, balancing and slow-fall bands, a ruler in the display unit, weave and capsize marks, and a blue pin at the test speed. The bands use the same rules as `plain-language.js`. Clicking or dragging it calls `setTestSpeedAndRun`; the Test speed slider stays the keyboard route. Every band is named in words, so color is not the only cue. It describes the bike with nobody steering. Tested in `tests/speed-ruler.test.js`.

## Ride test playback
- `crash-playback.js` owns the crash behavior: a ride counts as crashed when lean passes 45° (the lean chart's limit). Playback slows from 20° lean, holds on the crash, rewinds to the start and stops there. The state machine is pure and tested. `animationLoop` in `index.html` only applies its result.
- Anything that restarts the ride clock must call `resetCrashPlayback()`. Reduced-motion users skip the rewind animation.

## Math
- The MATLAB files in `original Matlab files/` are the source of truth. Do not edit them, and do not rename or retune app presets to "fix" differences from them. The owner has decided to leave preset names as they are. Exception (owner's decision, Dec 2026): "Minimal Trail-Free" and "Trail-Only" carry the values of `A_stable_minimal_bike.ini` and `Trail_only.ini`, because they exist to teach self-stability. `tests/teaching-presets.test.js` checks them against the MATLAB weave speeds. Second exception (owner's decision, Dec 2026): rider inertias in every profile follow MATLAB's convention (I11 the larger; alphaDeg negative for a forward-leaning rider, positive for a reclined one), checked by `tests/rider-inertia.test.js`.
- The MATLAB `K0` already includes gravity. Use `K0 + v²K2` directly and never multiply `K0` by g again (see `CONTROL_THEORY_AUDIT.md`).
- State order is interleaved: `x = [q1, q̇1, q2, q̇2]`.
- Sign conventions differ. MATLAB and `control-theory.js` take steer to the left as positive. The app (`assembleWhippleModel`, the ride test, the Control lab) follows Meijaard et al. (2007), where steer to the right is positive, so a lean to the right is met by a positive steer. The off-diagonal terms of M0, C1, K0 and K2 flip sign between the two, and the eigenvalues are identical.
- `MODEL_AUDIT.md` summarizes how the app's model was checked, what was found and what has not been checked. `docs/audit/audit-log.md` has the full record. Update both when you change anything they describe.

## Git and license
- Develop on the branch the session names, push there, and open a pull request only when asked.
- The original JBike6 license (`LICENSE-JBike6.md`) requires attribution to the authors. Keep the footer credit and the README credit intact.

## Known issues
- The wheel-size sliders show a focus ring in Chromium through the slider thumb. Firefox has no equivalent rule, and this has not been checked there.
- Not reviewed: screen-reader behavior on a real device, and performance.
