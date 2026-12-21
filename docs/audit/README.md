# Audit documentation

| File | What it is |
| --- | --- |
| [`audit-log.md`](audit-log.md) | The full record: method, each check, each bug, my own mistakes, and the limits |
| [`help-page-review.md`](help-page-review.md) | Review of the original JBike6 help file: which statements hold, which are looser than they read, and what the license text raises |
| [`../../MODEL_AUDIT.md`](../../MODEL_AUDIT.md) | The short summary and results table |
| [`../../CONTROL_THEORY_AUDIT.md`](../../CONTROL_THEORY_AUDIT.md) | The earlier audit of `control-theory.js` |

## Test map
| Test file | Tests | Checks |
| --- | --- | --- |
| `tests/matlab-model.test.js` | 37 | M0, C1, K0, K2 and weave and capsize speeds against the MATLAB port, 18 bikes |
| `tests/paper-benchmark.test.js` | 3 | The benchmark bicycle against the paper's 14-digit matrices and Table 2 |
| `tests/eigen-reference.test.js` | 19 | Root solver and Eigenmode lab against the MATLAB eigenproblem |
| `tests/control-lab-transfer.test.js` | 7 | Displayed G(s) against the state-space matrices |
| `tests/ride-simulator.test.js` | 34 | Ride test and feedback simulation against the exact solution, plus closed-loop poles |
| `tests/design-reference.test.js` | 19 | Double roots and the design-sweep path used by the landscape and optimizer |
| `tests/rider-inertia.test.js` | 9 | Every profile's rider puts the larger inertia first, as all MATLAB riders do, and upright riders lean forward like MATLAB's default rider |
| `tests/teaching-presets.test.js` | 2 | The Minimal Trail-Free and Trail-Only presets against the MATLAB weave speeds of their files, and self-stable just above it |
| `tests/help-page-claims.test.js` | 15 | Statements in the original help file against the model: the Schwinn Crown example, the speed ranges, eigenvalue structure, mass, length, wheel and head-angle invariances, negative speed, gravity, non-minimum phase |
| `tests/parameter-limits.test.js` | 5 | The help file's parameter limits on JSON import: every preset passes, each limit is caught, the check runs before the parameters are replaced |
| `tests/app-features.test.js` | 20 | Gyroscopic multiplier against MATLAB, and wheel auto-scaling laws |
| `tests/accessibility.test.js`, `tests/canvas-descriptions.test.js` | 35 | Text size and contrast floors, touch-target rules, second cues on the charts, chart descriptions (see `docs/accessibility.md`) |
| `tests/geometry-drawing.test.js` | 52 | What the 2D and 3D views draw against the model, total centre of mass against MATLAB, inertia glyph orientation, 3D lean and steer |
| `tests/plain-language.test.js`, `tests/reaction-time.test.js`, `tests/crash-playback.test.js`, `tests/intro.test.js` | 33 | The explanatory text, doubling-time math, crash playback and the introduction toggle |
| `tests/control-theory-audit.test.js` and the rest | 34 | Earlier tests of `control-theory.js` and the interface modules |

Total: 314 at the last count (some rows above are older counts). Each reference-based test fails on the bug it was written for (checked by temporarily reintroducing it). `tests/helpers/recording-canvas.js` is a stand-in canvas that records drawing calls for the geometry tests.
