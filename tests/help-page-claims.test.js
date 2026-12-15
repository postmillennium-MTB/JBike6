'use strict';
// Checks statements in the original JBike6 help file (JBhelp.htm, February 2015) against the app's model.
// Each test names the help section it comes from. docs/audit/help-page-review.md lists the results,
// including the statements that are not testable here and the ones that did not hold.
// The model code lives in index.html, so it is cut out of the page and run in a sandbox.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const start = html.indexOf('function combineJBikeBodies');
const analyze = html.indexOf('function analyzeStability');
const end = html.indexOf('\n      // =====', analyze);
assert.ok(start > 0 && analyze > start && end > analyze, 'model code markers not found in index.html');
const sandbox = { Math };
vm.createContext(sandbox);
vm.runInContext('const DEG2RAD = Math.PI / 180;\n' + html.slice(start, end) +
  '\nthis.api = { assembleWhippleModel, analyzeStability, charPolyCoeffs, solvePolynomialRoots };', sandbox);
const { assembleWhippleModel, analyzeStability, charPolyCoeffs, solvePolynomialRoots } = sandbox.api;

const presetStart = html.indexOf('{', html.indexOf('const PRESETS = {'));
let depth = 0, presetEnd = presetStart;
for (; presetEnd < html.length; presetEnd++) {
  if (html[presetEnd] === '{') depth++;
  else if (html[presetEnd] === '}' && --depth === 0) break;
}
const PRESETS = vm.runInNewContext('(' + html.slice(presetStart, presetEnd + 1) + ')');

const reference = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'matlab-reference.json'), 'utf8'));
const R2D = 180 / Math.PI;
const BODIES = ['rearWheel', 'frontWheel', 'frame', 'rider', 'rack', 'fork', 'basket'];
const clone = o => JSON.parse(JSON.stringify(o));

// The original Schwinn Crown from JBini_Schwinn_Crown.m, the bike the help file uses as its worked example.
function paramsFromMatlab(e, g) {
  const rF = e.Dfrontwheel / 2;
  return {
    g, wheelbase: e.wheelbase, headAngleDeg: e.head_angle * R2D,
    forkOffsetMm: (rF * Math.cos(e.head_angle) - e.trail * Math.sin(e.head_angle)) * 1000,
    Df: e.Dfrontwheel, Dr: e.Drearwheel, autoScaleWheels: false, gyroMult: 1,
    rearWheel: { m: e.mrearwheel, Ixx: e.Irearwheel[0], Izz: e.Irearwheel[2] },
    frontWheel: { m: e.mfrontwheel, Ixx: e.Ifrontwheel[0], Izz: e.Ifrontwheel[2] },
    frame: { m: e.mframe, x: e.xcmframe, y: e.ycmframe, I11: e.Iframe[0], I22: e.Iframe[1], Izz: e.Iframe[2], alphaDeg: e.alphaIframe * R2D },
    rider: { m: e.mrider, x: e.xcmrider, y: e.ycmrider, I11: e.Irider[0], I22: e.Irider[1], Izz: e.Irider[2], alphaDeg: e.alphaIrider * R2D },
    rack: { m: e.mrack, x: e.xcmrack, y: e.ycmrack, I11: e.Irack[0], I22: e.Irack[1], Izz: e.Irack[2], alphaDeg: e.alphaIrack * R2D },
    fork: { m: e.mfork, u: e.ucmfork, v: e.vcmfork, I11: e.Ifork[0], I22: e.Ifork[1], Izz: e.Ifork[2], alphaDeg: e.alphaIfork * R2D },
    basket: { m: e.mbasket, u: e.ucmbasket, v: e.vcmbasket, I11: e.Ibasket[0], I22: e.Ibasket[1], Izz: e.Ibasket[2], alphaDeg: e.alphaIbasket * R2D }
  };
}
const ini = reference.Schwinn_Crown.ini;
const schwinn = paramsFromMatlab(ini, 9.80665);

const eigs = (p, v) => solvePolynomialRoots(charPolyCoeffs(assembleWhippleModel(p), v), null);
const speeds = p => { const a = analyzeStability(assembleWhippleModel(p), 0, 12, 301); return [a.vw, a.vc]; };
const sortKey = r => r.re * 1e6 + r.im;
const sorted = list => list.slice().sort((a, b) => sortKey(a) - sortKey(b));
function sameEigenvalues(a, b, tol, label) {
  const x = sorted(a), y = sorted(b);
  x.forEach((r, i) => {
    assert.ok(Math.hypot(r.re - y[i].re, r.im - y[i].im) <= tol * Math.max(1, Math.hypot(r.re, r.im)), label + ': ' + JSON.stringify(x) + ' vs ' + JSON.stringify(y));
  });
}

// ---- Interpretation: the help's worked example -------------------------------------------------------

test('help "Interpretation": the Schwinn Crown example gives weave 5.2770 and capsize 7.9807 m/s', () => {
  const [vw, vc] = speeds(schwinn);
  assert.ok(Math.abs(vw - 5.2770) < 1e-4, 'weave ' + vw);
  assert.ok(Math.abs(vc - 7.9807) < 1e-4, 'capsize ' + vc);
});

test('help "Interpretation": the four speed ranges behave as the help describes', () => {
  // 0 to 1 m/s: four real eigenvalues, two positive-negative pairs, no oscillation.
  let e = eigs(schwinn, 0.5);
  assert.ok(e.every(r => Math.abs(r.im) < 1e-9), 'all real below the first double root');
  assert.equal(e.filter(r => r.re > 0).length, 2);
  assert.equal(e.filter(r => r.re < 0).length, 2);
  // 1 m/s up to the weave speed: positive real parts with an oscillating pair.
  e = eigs(schwinn, 3);
  assert.ok(e.some(r => Math.abs(r.im) > 0.1 && r.re > 0), 'growing oscillation');
  // Between weave and capsize: every real part negative.
  e = eigs(schwinn, 6.5);
  assert.ok(e.every(r => r.re < 0), 'stable window');
  // Above capsize: one small positive real eigenvalue, no oscillation in it.
  e = eigs(schwinn, 10);
  const growing = e.filter(r => r.re > 0);
  assert.equal(growing.length, 1);
  assert.ok(Math.abs(growing[0].im) < 1e-9 && growing[0].re < 0.5, 'slow capsize, real');
  assert.ok(e.some(r => Math.abs(r.im) > 1 && r.re < 0), 'the oscillating pair is damped');
});

test('help "Double Root Speeds": the first complex pair appears near 1 m/s for the Schwinn', () => {
  const a = analyzeStability(assembleWhippleModel(schwinn), 0, 12, 301);
  assert.ok(a.doubleRoots.some(d => d.v > 0.8 && d.v < 1.2), JSON.stringify(a.doubleRoots));
});

// ---- Eigenvalue structure ------------------------------------------------------------------------------

test('help "Introduction": four eigenvalues, all real, two real plus a pair, or two pairs', () => {
  for (const [name, preset] of Object.entries(PRESETS)) {
    for (let v = 0; v <= 30; v += 0.25) {
      const e = eigs(preset, v);
      assert.equal(e.length, 4, name + ' at ' + v);
      const complex = e.filter(r => Math.abs(r.im) > 1e-7).length;
      assert.ok(complex === 0 || complex === 2 || complex === 4, name + ' at ' + v + ': ' + complex + ' complex');
      for (const r of e) {
        if (Math.abs(r.im) > 1e-7) assert.ok(e.some(o => Math.abs(o.re - r.re) < 1e-6 && Math.abs(o.im + r.im) < 1e-6), 'conjugate for ' + name + ' at ' + v);
      }
    }
  }
});

// ---- Parameter statements --------------------------------------------------------------------------------

test('help "Bike Parameters": trail is the horizontal distance the help defines', () => {
  assert.ok(Math.abs(assembleWhippleModel(schwinn).c - ini.trail) < 1e-9);
});

test('help "More on Parameters": scaling every mass and inertia leaves the eigenvalues unchanged', () => {
  const big = clone(schwinn);
  for (const k of BODIES) for (const q of ['m', 'Ixx', 'Izz', 'I11', 'I22']) if (q in big[k]) big[k][q] *= 3;
  for (const v of [0.5, 3, 6.5, 10]) sameEigenvalues(eigs(big, v), eigs(schwinn, v), 1e-9, 'mass x3 at ' + v);
});

test('help "More on Parameters": a shrunk bike behaves the same over a shrunk speed range', () => {
  const s = 0.5;
  const small = clone(schwinn);
  small.wheelbase *= s; small.Df *= s; small.Dr *= s; small.forkOffsetMm *= s;
  for (const k of BODIES) {
    for (const c of ['x', 'y', 'u', 'v']) if (c in small[k]) small[k][c] *= s;
    for (const c of ['Ixx', 'Izz', 'I11', 'I22']) if (c in small[k]) small[k][c] *= s * s;
  }
  const [vw, vc] = speeds(schwinn), [vw2, vc2] = speeds(small);
  assert.ok(Math.abs(vw2 - vw * Math.sqrt(s)) < 1e-6, 'weave ' + vw2);
  assert.ok(Math.abs(vc2 - vc * Math.sqrt(s)) < 1e-6, 'capsize ' + vc2);
});

test('help "More on Parameters": wheel radius is irrelevant when wheel inertia over radius and trail are held fixed', () => {
  // The help states the condition loosely ("wheel-plus-assembly mass and cm unchanged"). It holds exactly
  // when the wheels carry no mass of their own: the contact points, Izz/r and the trail are fixed.
  const light = clone(schwinn);
  for (const k of ['rearWheel', 'frontWheel']) { light[k].m = 0; light[k].Ixx = 0; }
  const hta = light.headAngleDeg / R2D;
  const trail = assembleWhippleModel(light).c;
  const [vw, vc] = speeds(light);
  for (const k of [0.7, 1.3]) {
    const q = clone(light);
    q.Df *= k; q.Dr *= k; q.rearWheel.Izz *= k; q.frontWheel.Izz *= k;
    q.forkOffsetMm = (q.Df / 2 * Math.cos(hta) - trail * Math.sin(hta)) * 1000;
    const [w2, c2] = speeds(q);
    assert.ok(Math.abs(w2 - vw) < 1e-9 && Math.abs(c2 - vc) < 1e-9, 'k=' + k + ': ' + w2 + ', ' + c2);
  }
});

test('help "More on Parameters": with the wheel masses left in, a larger wheel shifts the speeds a little (the help\'s condition is not exact)', () => {
  const hta = schwinn.headAngleDeg / R2D;
  const trail = assembleWhippleModel(schwinn).c;
  const [vw, vc] = speeds(schwinn);
  const q = clone(schwinn);
  q.Df *= 1.2; q.Dr *= 1.2; q.rearWheel.Izz *= 1.2; q.frontWheel.Izz *= 1.2;
  q.forkOffsetMm = (q.Df / 2 * Math.cos(hta) - trail * Math.sin(hta)) * 1000;
  const [w2, c2] = speeds(q);
  assert.ok(Math.abs(w2 - vw) / vw > 0.001 && Math.abs(w2 - vw) / vw < 0.02, 'weave moved by ' + (w2 / vw - 1));
  assert.ok(Math.abs(c2 - vc) / vc > 0.001 && Math.abs(c2 - vc) / vc < 0.02, 'capsize moved by ' + (c2 / vc - 1));
});

test('help "Parameter Limitations": head angle gives identical results 360 degrees apart (uv coordinates)', () => {
  const q = clone(schwinn);
  q.headAngleDeg += 360;
  for (const v of [0.5, 3, 6.5]) sameEigenvalues(eigs(q, v), eigs(schwinn, v), 1e-9, 'head angle + 360');
});

test('help "More on Parameters": a principal axis angle is the same 180 degrees later, or 90 degrees later with I11 and I22 swapped', () => {
  const a = clone(schwinn); a.frame.alphaDeg += 180;
  const b = clone(schwinn); b.frame.alphaDeg += 90; [b.frame.I11, b.frame.I22] = [b.frame.I22, b.frame.I11];
  for (const v of [0.5, 3, 6.5]) {
    sameEigenvalues(eigs(a, v), eigs(schwinn, v), 1e-9, 'alpha + 180');
    sameEigenvalues(eigs(b, v), eigs(schwinn, v), 1e-9, 'alpha + 90, swapped');
  }
});

// ---- Rear steering, gravity -------------------------------------------------------------------------------

test('help "Rear steering": a negative speed mirrors the eigenvalues about the imaginary axis', () => {
  // The app's sweep starts at zero speed, so this checks the equations, not a screen the user can reach.
  for (const v of [0.5, 4, 10]) {
    const plus = eigs(schwinn, v), minus = eigs(schwinn, -v);
    sameEigenvalues(minus, plus.map(r => ({ re: -r.re, im: r.im })), 1e-9, 'v = ' + v);
  }
});

test('help "Gravity": zero-speed eigenvalues scale with the square root of g, and only the capsize root moves much at high speed', () => {
  const moon = clone(schwinn); moon.g = 1.62;
  const e0 = eigs(schwinn, 0), m0 = eigs(moon, 0);
  const big = Math.max(...e0.map(r => r.re)), bigMoon = Math.max(...m0.map(r => r.re));
  assert.ok(Math.abs(big / bigMoon - Math.sqrt(schwinn.g / moon.g)) < 1e-6, 'sqrt(g) scaling');
  const eHi = sorted(eigs(schwinn, 20)), mHi = sorted(eigs(moon, 20));
  const change = eHi.map((r, i) => Math.hypot(r.re - mHi[i].re, r.im - mHi[i].im) / Math.max(1, Math.hypot(r.re, r.im)));
  const capsizeIndex = eHi.reduce((best, r, i) => (r.re > eHi[best].re ? i : best), 0);
  const capsizeShift = Math.abs(eHi[capsizeIndex].re - mHi[capsizeIndex].re) / Math.abs(eHi[capsizeIndex].re);
  assert.ok(capsizeShift > 0.5, 'the capsize root changes by ' + capsizeShift);
  change.forEach((c, i) => { if (i !== capsizeIndex) assert.ok(c < 0.06, 'root ' + i + ' changed by ' + c); });
});

// ---- Interpretation of results --------------------------------------------------------------------------

test('help "Background and Theory": the bike is non-minimum phase, so steering right first leans the bike left', () => {
  // The app takes steer to the right as positive, and lean to the right as positive. The steer angle is
  // prescribed (a smooth 0.05 rad step over 0.3 s) and the lean row of the equations is integrated:
  //   M11 phi'' + v C11 phi' + K11 phi = -(M12 delta'' + v C12 delta' + K12 delta)
  const { M, C1, K0, K2, g } = assembleWhippleModel(schwinn);
  const v = 6.5, d0 = 0.05, ramp = 0.3, dt = 1e-3;
  const K11 = g * K0[0][0] + v * v * K2[0][0], K12 = g * K0[0][1] + v * v * K2[0][1];
  const steer = t => {
    const x = Math.min(t / ramp, 1);
    return [d0 * (3 * x * x - 2 * x * x * x), t < ramp ? d0 * (6 * x - 6 * x * x) / ramp : 0, t < ramp ? d0 * (6 - 12 * x) / (ramp * ramp) : 0];
  };
  const acc = (t, phi, phid) => {
    const [d, dd, ddd] = steer(t);
    return (-(M[0][1] * ddd + v * C1[0][1] * dd + K12 * d) - v * C1[0][0] * phid - K11 * phi) / M[0][0];
  };
  let phi = 0, phid = 0, atRamp = null, late = null;
  for (let i = 0; i < 8000; i++) {
    const t = i * dt;
    const k1p = phid, k1v = acc(t, phi, phid);
    const k2p = phid + k1v * dt / 2, k2v = acc(t + dt / 2, phi + k1p * dt / 2, phid + k1v * dt / 2);
    const k3p = phid + k2v * dt / 2, k3v = acc(t + dt / 2, phi + k2p * dt / 2, phid + k2v * dt / 2);
    const k4p = phid + k3v * dt, k4v = acc(t + dt, phi + k3p * dt, phid + k3v * dt);
    phi += dt / 6 * (k1p + 2 * k2p + 2 * k3p + k4p);
    phid += dt / 6 * (k1v + 2 * k2v + 2 * k3v + k4v);
    if (i === 150) atRamp = phi;
    if (i === 7999) late = phi;
  }
  assert.ok(atRamp < 0, 'lean while the steer is ramping in (0.15 s): ' + atRamp + ' rad should be to the left');
  assert.ok(Math.abs(late) > 1e-4, 'the lean has not settled to a measurable value');
  // Steady-state lean for a held steer angle, from the static balance, is to the right.
  assert.ok(-K12 / K11 * d0 > 0, 'steady lean for a right steer should be to the right');
});

test('help "Verification": the benchmark bicycle matches the published paper (also covered by paper-benchmark.test.js)', () => {
  const [vw, vc] = speeds(PRESETS.benchmark);
  assert.ok(Math.abs(vw - 4.29238253634111) < 1e-6, 'weave ' + vw);
  assert.ok(Math.abs(vc - 6.02426201538837) < 1e-6, 'capsize ' + vc);
});
