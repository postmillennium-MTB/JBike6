'use strict';
// The parameter limits from the original JBike6 help file ("Parameter Limitations"), applied when a
// configuration is pasted into the JSON box. Every preset must pass; each limit must be caught.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { validate, summary } = require('../parameter-limits.js');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const presetStart = html.indexOf('{', html.indexOf('const PRESETS = {'));
let depth = 0, presetEnd = presetStart;
for (; presetEnd < html.length; presetEnd++) {
  if (html[presetEnd] === '{') depth++;
  else if (html[presetEnd] === '}' && --depth === 0) break;
}
const PRESETS = vm.runInNewContext('(' + html.slice(presetStart, presetEnd + 1) + ')');
const clone = o => JSON.parse(JSON.stringify(o));
const base = PRESETS.mtb29;
const withEdit = edit => { const p = clone(base); edit(p); return p; };

test('every preset passes the limits', () => {
  for (const [name, preset] of Object.entries(PRESETS)) assert.deepEqual(validate(preset), [], name);
});

test('each limit from the help file is caught, with a plain message', () => {
  const cases = [
    [p => { p.wheelbase = 0; }, /Wheelbase must not be zero/],
    [p => { p.Df = 0; }, /Front wheel diameter must be above zero/],
    [p => { p.Dr = -0.5; }, /Rear wheel diameter must be above zero/],
    [p => { p.g = 0; }, /Gravity must be above zero/],
    [p => { p.rider.m = -70; }, /rider mass must not be negative/],
    [p => { p.frame.I22 = -1; }, /frame inertia I22 must not be negative/],
    [p => { p.rearWheel.Izz = -0.1; }, /rear wheel inertia Izz must not be negative/],
    [p => { Object.assign(p.frame, { I11: 1, I22: 1, Izz: 5 }); }, /frame inertias are not possible/],
    [p => { Object.assign(p.fork, { I11: 9, I22: 1, Izz: 1 }); }, /fork inertias are not possible/],
    [p => { p.wheelbase = 0.5; }, /longer than the two wheel radii/],
    [p => { p.rider.m = 'heavy'; }, /rider mass \(rider\.m\) must be a number/],
    [p => { delete p.frame.I11; }, /frame\.I11/],
    [p => { p.headAngleDeg = NaN; }, /Head angle/],
    [p => { delete p.fork; }, /Fork \(fork\) is missing/]
  ];
  for (const [edit, pattern] of cases) {
    const problems = validate(withEdit(edit));
    assert.ok(problems.some(m => pattern.test(m)), String(pattern) + ' not found in ' + JSON.stringify(problems));
  }
});

test('values on the limit are allowed', () => {
  // A wheel or body with no mass, zero inertia, or inertias that satisfy the triangle rule exactly.
  assert.deepEqual(validate(withEdit(p => { p.rack.m = 0; p.basket.m = 0; })), []);
  assert.deepEqual(validate(withEdit(p => { Object.assign(p.frame, { I11: 1, I22: 1, Izz: 2 }); })), []);
  assert.deepEqual(validate(withEdit(p => { Object.assign(p.rack, { I11: 0, I22: 0, Izz: 0 }); })), []);
  assert.deepEqual(validate(withEdit(p => { p.forkOffsetMm = -20; p.wheelbase = -1.2; })), []);
});

test('the summary names the first problems and counts the rest', () => {
  assert.equal(summary([]), '');
  const many = validate(withEdit(p => { p.wheelbase = 0; p.g = 0; p.Df = 0; p.Dr = 0; p.rider.m = -1; }));
  const text = summary(many);
  assert.match(text, /^Not applied\./);
  assert.match(text, /\(\d+ more problems\.\)$/);
});

test('the JSON box checks the limits before it applies a configuration', () => {
  const handler = html.slice(html.indexOf("getElementById('btnApplyJson')"), html.indexOf('// Window Resize'));
  assert.ok(handler.indexOf('JBike6ParameterLimits.validate') > 0, 'validator is called');
  assert.ok(handler.indexOf('JBike6ParameterLimits.validate') < handler.indexOf('appState.params = merged'), 'validation runs before the parameters are replaced');
  assert.match(html, /<script src="parameter-limits\.js"><\/script>/);
});
