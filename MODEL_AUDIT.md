# Model audit: app versus the original MATLAB

This is the short version. The full record, with the method, each result, the mistakes made along the way and the limits, is in [`docs/audit/audit-log.md`](docs/audit/audit-log.md). It complements `CONTROL_THEORY_AUDIT.md`, which covers `control-theory.js`.

The audit was done by an AI model with the repository owner, not by a human reviewer, and MATLAB itself was never run. The references are a Python port of the MATLAB files, the published paper in this repo, and the exact solution of the linear equations.

## Results
| Area | Result |
| --- | --- |
| Equations of motion (M0, C1, K0, K2), 18 MATLAB bikes | Agree to about 2e-15 after fixes |
| Benchmark bicycle against the paper (matrices to 14 digits, Table 2) | Agree to 1e-10 (matrices) and 1e-8 (eigenvalues and speeds) after fixes |
| Weave and capsize speeds | Agree with MATLAB to 0.01 m/s or better |
| Double-root speeds | All 34 reference speeds found, none missed, none extra |
| Eigenvalues and mode shapes (Eigenmode lab) | Agree with the MATLAB eigenproblem |
| Ride-test and feedback simulators | Agree with the exact solution to about 1e-8, after a stability fix |
| Control lab transfer function and closed-loop poles | Agree after one fix |
| Landscape and optimization path (parameter to eigenvalue) | Agrees to about 3.5e-15 |
| Gyroscopic multiplier at 0 | Matches MATLAB with zero wheel spin inertia |
| 2D geometry drawing (wheels, steering axis, trail, head angle, fork offset, centres of mass, inertia glyphs) | Agrees with the model to 1e-9 or better, on all presets and MATLAB bikes |
| Total centre of mass | Agrees with MATLAB's `cmt`, in the model and where it is drawn |
| 3D lean and steer | Positive lean tips right, positive steer turns the front wheel right, rigidly about the steering axis |

## Bugs found and fixed
| # | Bug | Effect | PR |
| --- | --- | --- | --- |
| 1 | `S_A` divided by the wheelbase in `assembleWhippleModel` | Wrong stability for every bike with wheelbase other than 1 m. Modern MTB presets showed no self-stable window. Now they show roughly 15.6 to 23 mph | #36 |
| 2 | A group of bodies with no mass lost its inertia | Wrong mass matrix for designs with massless bodies | #36 |
| 3 | Control lab `denG` not monic | Displayed G(s) had the wrong gain by `det(M0)` | #36 |
| 4 | Fixed-step RK4 unstable for stiff systems and high feedback gains | False crashes in the ride test and Control lab | #37 |
| 5 | Benchmark preset carried rounded numbers | About 1e-6 error against the paper | #38 |
| 6 | Generated text claimed an unsupported gyroscopic cause and said "Infinite" for a missing capsize speed | Misleading wording | #38 |
| 7 | Ten chart colors still used the old palette (teal, terracotta), and the pinned-baseline curve was red | Inconsistent colors, and red used for something other than instability | this audit |

## Differences that are not bugs
- **Steer sign.** MATLAB takes steer to the left as positive. The app follows Meijaard et al. (steer right positive). Off-diagonal terms flip sign and the eigenvalues are identical.
- **Display clamp.** Lean and steer are clamped at 1.5 rad in the simulators, which the linear model does not do.
- **Initial conditions.** MATLAB can set initial steer and rates. The app starts from an initial lean.
- **`Rear_wheel_only`** is excluded from the fixture because its eigenvalues lie on the imaginary axis, so stability is numerical noise.

## Open items for the owner
- **Presets named after MATLAB bikes are not those bikes.** The benchmark, "Minimal Trail-Free" and "Trail-Only" match their MATLAB files. The "Original Default" Schwinn, the Burleys and the Chopper are different bikes with MATLAB-style names. Decision by the owner: leave the preset names as they are, and never change the files in `original Matlab files/` (noted in the README). In Dec 2026 the owner asked for the two teaching presets to carry the MATLAB values, because before that neither was self-stable at any speed from 0 to 12 m/s; they now weave-stabilize at 1.87 and 3.12 m/s, matching `A_stable_minimal_bike.ini` (1.8712554538) and `Trail_only.ini` (3.1195868090), checked by `tests/teaching-presets.test.js`. Also in Dec 2026 the riders' roll and yaw inertias were found swapped in every app profile and put the MATLAB way round (see the audit log).
- **Parameter limits on JSON import.** The original help lists limits (wheelbase not zero, positive wheel diameters and g, non-negative masses, inertia triangle inequalities). The Configuration JSON box does not enforce them, and shows results for impossible bikes. See [`docs/audit/help-page-review.md`](docs/audit/help-page-review.md).
- **Earlier published numbers.** Anything published from the app before PR #36 used the buggy model.

## Original help file
The statements in the original JBike6 help file that can be tested against the model were tested (`tests/help-page-claims.test.js`). All held, and the help's worked Schwinn Crown example is reproduced to its printed four decimals. The one gap it found (the Configuration JSON box accepted impossible bikes) is fixed by `parameter-limits.js`. Details, and what the license text raises, are in [`docs/audit/help-page-review.md`](docs/audit/help-page-review.md).

## Not checked
- The stylized frame, fork and handlebar tubes in the drawings. They are a cartoon with no model quantities behind them.
- The 3D camera and perspective, and the rider stance feature.
- The physics of wheel auto-scaling (the reference values have no cited source) and the mullet frame-pitch option, which only changes the head angle.
- The shape of the landscape and optimization displays, and the optimizer's search behavior.
- Stability search resolution: a self-stable window narrower than about 0.14 m/s could be missed.

## Reproducing
`node --test tests/*.test.js` runs all the Node tests (on every push and pull request too, through GitHub Actions). The reference fixtures are regenerated by the scripts in `tests/fixtures/` (needs Python 3 and numpy). See the test map in [`docs/audit/README.md`](docs/audit/README.md).
