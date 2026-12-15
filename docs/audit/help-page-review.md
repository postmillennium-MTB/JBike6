# Review of the original JBike6 help file

**Source:** `JBhelp.htm` (JBike6 Help, February 08, 2015), from the authors' JBike6 web folder at Cornell. The link that prompted this review points at the License section (`#_Toc148410745`), so that section and the license text were also read against how this app is published.
**Reviewed:** December 2026. **Code:** `tests/help-page-claims.test.js` (15 tests, all passing; the full suite is 329).

## Method
1. Read the whole help file (about 100,000 characters, 56 printed pages), sorting each statement as testable against the app's model, a statement about the MATLAB program's interface, or a statement of background.
2. For every testable statement, wrote a test that runs the app's own model code (cut out of `index.html`, as the other reference tests do) and checks the statement numerically.
3. Compared the License section and `LICENSE-JBike6.md` with how the app is hosted and named.

The original Schwinn Crown parameters come from `original Matlab files/JBini_files/JBini_Schwinn_Crown.m`, through the same fixture the MATLAB audit uses. The app's own preset called "Schwinn Crown (Original Default)" is a different bike (see `MODEL_AUDIT.md`, "Differences that are not bugs"), so it is not used here.

## Result in one line
Every testable physical statement in the help held, with two statements that are looser than the help makes them sound. The help's worked example is reproduced to its printed four decimals. The app did not enforce the help's parameter limits on JSON import; that is now fixed. The license text raises two questions that the attribution lines do not answer (below).

## Statements that held
| Help section | Statement | How it was checked | Result |
| --- | --- | --- | --- |
| Interpretation | The Schwinn Crown example: weave speed 5.2770 m/s, capsize speed 7.9807 m/s | App model with the original ini values and g = 9.80665 m/s² | 5.27695 and 7.98074 m/s. Match to the four printed decimals |
| Interpretation | 0 to 1 m/s: four real eigenvalues, two positive and two negative | Eigenvalues at 0.5 m/s | 4.96, -2.77, -6.87, 2.87. Held |
| Interpretation | Up to the weave speed: growing oscillation | Eigenvalues at 3 m/s | 2.00 ± 1.78i. Held |
| Interpretation | Between weave and capsize: all real parts negative | Eigenvalues at 6.5 m/s | All four negative. Held |
| Interpretation | Above capsize: one small positive real eigenvalue, oscillation damped | Eigenvalues at 10 m/s | +0.098 real, and a damped pair. Held |
| Double Root Speeds | The oscillating pair appears near 1 m/s | `analyzeStability` double roots | 0.99 m/s. Held |
| Introduction | Always four eigenvalues: all real, two real and a pair, or two pairs | Every preset, 0 to 30 m/s in 0.25 steps, conjugate pairs checked | Held |
| Bike Parameters | Trail is the horizontal distance defined in the help | Trail the app computes from the fork offset | 0.090968 m, equal to the ini value |
| More on Parameters | Scaling all masses and inertias leaves eigenvalues unchanged | Masses and inertias × 3, four speeds | Identical to 1e-9 |
| More on Parameters | A shrunk bike behaves the same over a shrunk speed range | All lengths × 0.5, inertias × 0.25 | Speeds scale by exactly √0.5 (1e-6) |
| More on Parameters | Wheel radius is irrelevant if contact points, Izz/r and trail are fixed | Wheels with no mass of their own, radius × 0.7 and × 1.3 | Identical to 1e-9. See the caveat below |
| Parameter Limitations | Head angle gives identical results 360° apart (uv coordinates) | Head angle + 360° | Identical to 1e-9 |
| More on Parameters | Principal axis angle: +180° is identical; +90° with I11 and I22 swapped is identical | Frame body | Identical to 1e-9 |
| Rear steering | A negative speed mirrors the eigenvalues about the imaginary axis | λ(-v) against -λ(v) at 0.5, 4 and 10 m/s | Held (equations only; the app's sweep starts at 0) |
| Gravity | Zero-speed eigenvalues change with g; at high speed only the capsize root changes noticeably | g = 9.80665 against 1.62 | Zero-speed roots scale as √g (ratio 2.46). At 20 m/s the capsize root changes by a factor of five and the other roots by 1 to 4 percent |
| Background and Theory | Non-minimum phase: to turn right you first turn left | Lean response to a steer-right ramp at 6.5 m/s, integrated with RK4 | Lean goes left while the steer ramps in, then settles to the right. Held |
| Verification | The equations match the Meijaard, Papadopoulos, Ruina and Schwab benchmark | Benchmark preset against the paper's Table 2 | Weave 4.29238, capsize 6.02426. Also covered by `paper-benchmark.test.js` |
| Linearized equations | Lean to the right positive, steer to the left positive (MATLAB) | Not new: `matlab-model.test.js` checks the off-diagonal sign flip against the app's steer-right convention | Eigenvalues identical, as `CLAUDE.md` states |

## Statements that are looser than they read
1. **Wheel radius.** The help says wheel radius is irrelevant when the contact point and the inertia-to-radius ratio are fixed "while wheel-plus-assembly mass and cm are unchanged". That condition is not enough when the wheels have mass. With the Schwinn's real wheel masses and a 20 percent larger wheel (Izz scaled with radius, trail fixed) the weave speed moves by 0.44 percent and the capsize speed by 0.8 percent, because the wheel's own mass sits at a different height. It is exact only for massless wheels. This matters for the app's wheel lab, whose size changes are always in the "wheel with mass" case, so a wheel-size change legitimately moves the stable window by a small amount.
2. **Frequency.** The help says the oscillation frequency is "proportional to the magnitude of the complex number". The frequency is set by the imaginary part, f = Im λ / 2π. The magnitude also includes the real part, so the two differ when the oscillation is growing or decaying fast (at 3 m/s on the Schwinn, |λ| = 2.68 and Im λ = 1.78). The app reads the imaginary part.
3. **The worked-example numbers depend on g.** The help prints 5.2770 and 7.9807 without saying which g was used. They match g = 9.80665 m/s². With g = 9.81, which `matlab-model.test.js` uses, the same bike gives 5.2779 and 7.9821.

## Differences between the help and the app (not errors in either)
- **Parameter limits are not enforced on JSON import.** The help lists limits (wheelbase not zero, wheel diameters and g above zero, mass not negative, inertia triangle inequalities) and says JBike6 reports an error when they are broken. Before the fix, the app's sliders kept ordinary use inside sensible ranges, but the Configuration JSON box accepted any numbers. It checks only that `wheelbase` and `headAngleDeg` are numbers. In a browser run, these five edits were each accepted with "Configuration applied successfully." and no error, and no `NaN` or `Infinity` appeared on screen:

  | Edit | What the page showed |
  | --- | --- |
  | wheelbase = 0 | weave speed "0.0 mph" |
  | rider mass = -70 kg | weave speed "None" |
  | front wheel diameter = 0 | weave speed "None" |
  | g = 0 | weave speed "2.3 mph" |
  | frame I11 = I22 = 1, Izz = 5 (violates I11 + I22 ≥ Izz) | weave speed "15.5 mph" |

  For wheelbase = 0 the stiffness matrix contains `Infinity`. These results are meaningless, and the page reports them as results. This was the one item here that a user could trip over. It is now fixed: `parameter-limits.js` checks the limits before the configuration is applied, and the JSON box shows "Not applied." with the reason. The same five edits are rejected in a browser run, and the page keeps the previous bike. `tests/parameter-limits.test.js` covers it, including that every preset passes.
- **Tipping moment.** The help warns when the combined center of mass is ahead of the front contact point (a real bike would tip forward). The app has no such warning.
- **"Maximum stability" and "total stability".** The help's two comparison numbers are not in the app. The app shows the self-stable window, the weave and capsize speeds and the doubling time instead. The help's "total stability" is a sum of eigenvalues scaled by 10 times the speed step, which depends on the step size, so it is not a good number to copy.
- **Controllability rule of thumb.** The help suggests a bike is rideable if its right-half-plane eigenvalues stay inside a circle of radius 4.0. It gives no source. The app deliberately has no pass/fail threshold (`CLAUDE.md`, "Reaction time").
- **Negative speeds and speed steps.** The help allows negative speeds and as few as two steps. The app's sweep starts at 0 and uses 51 to 301 steps.
- **MATLAB-interface features** (saving `.m` and `.mat` files, plot styles, accelerator keys, the legend, double-root method choice, printing) are not part of a browser app and were not compared.
- **Head angle in xy coordinates.** The help says the result repeats every 180° in xy coordinates. The app takes the fork's center of mass in uv coordinates only, so only the 360° statement applies.

## Wording errors in the help (no effect on results)
"visa versa" (vice versa), "trial negative" (trail negative), "BJini" in the file-naming paragraph (JBini elsewhere), "Jbike6", "MATLABs", and "it will not launching the GUI". Footnote [2] reads "page 35" with no source named.

## The License section and the license text
The section says use is "licensed to you by the authors and limited by the license agreement", that you agreed to it on download, and that a copy ships in `license.txt`. `LICENSE-JBike6.md` is that text. Reading it against how the app is published gives two things to settle with the authors. This is a reading of the text, not legal advice.

1. **Who the licensors are.** Section 1 defines "The Authors" as Arend L. Schwab and Jim Papadopoulos. The copyright line names four people (Schwab, Papadopoulos, Ruina and Dressel). A permission email sent only to Dr. Dressel may not reach the people the license names. Consider addressing Professors Schwab and Papadopoulos as well, or asking Dr. Dressel who should answer.
2. **The name "JBike6".** The license ends with "JBike6 is a trademark of the Authors in the United States and/or other countries". The app, the repository and the website page all use that name. The email draft does not mention the name. Consider adding a line asking whether the name may be used, or whether a different name is preferred.
3. **Copying and modified versions.** Section 1 counts "modified versions" and Documentation as part of the Software. Sections 2 and 4 allow copying only for installed use and one backup, require the same copyright notices on any copy, and bar sublicensing or letting the Software be "copied onto another user's computer". A public web app, and the verbatim `original Matlab files/` folder in a public repository, are the points where that wording needs the authors' agreement. That is the question the email asks, and the draft is right to ask it. Until they answer, the credit lines at the top of the page and in the footer show attribution, but they do not replace permission.

Section 6 (no warranty) and section 7 (limited liability) are also worth a visible line in the app. The footer links the license but does not say that the software is provided as is.

## Suggestions
In order of value. The JSON-import check from the first draft of this list is done (see above); these two are not.
1. Add the email lines above: the trademark question, and addressing Schwab and Papadopoulos.
2. Add a tipping warning when the combined center of mass is ahead of the front contact point. The model already computes the combined center of mass.

## Not covered
The GUI mechanics and file formats in the help; the "Running without the GUI" and "Control System Toolbox" appendices (the latter is covered by `control-lab-transfer.test.js`); the glossary and index; whether the app's own wording was adapted from the help's wording (the Control tab's reference card says "Adapted from" the authors' control-theory page and links to it).
