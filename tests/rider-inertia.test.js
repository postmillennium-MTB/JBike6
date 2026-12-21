'use strict';
// Every rider in the original MATLAB bikes (JBini_files) puts the larger principal inertia first
// (Irider = [10.53, 2.47, 12]): a seated person is harder to tip sideways than to turn. Until
// Dec 2026 the app's own profiles had the two the other way round, which made the rider four
// times easier to roll than to yaw. Check that every profile with a rider follows MATLAB, and
// that upright riders lean the same way as MATLAB's default rider.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const presetStart = html.indexOf('{', html.indexOf('const PRESETS = {'));
let depth = 0, presetEnd = presetStart;
for (; presetEnd < html.length; presetEnd++) {
  if (html[presetEnd] === '{') depth++;
  else if (html[presetEnd] === '}' && --depth === 0) break;
}
const PRESETS = vm.runInNewContext('(' + html.slice(presetStart, presetEnd + 1) + ')');
const reference = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'matlab-reference.json'), 'utf8'));

// The product of inertia's sign says which way the rider's body tilts.
const productOfInertia = (I11, I22, alphaRad) => (I11 - I22) * Math.sin(alphaRad) * Math.cos(alphaRad);

test('MATLAB riders put the larger inertia first', () => {
  for (const [name, bike] of Object.entries(reference)) {
    if (bike.ini && bike.ini.mrider > 0) {
      assert.ok(bike.ini.Irider[0] > bike.ini.Irider[1], name);
    }
  }
});

for (const [key, p] of Object.entries(PRESETS)) {
  if (!(p.rider && p.rider.m > 0)) continue;
  test(key + ' rider is harder to roll than to yaw, as in MATLAB', () => {
    assert.ok(p.rider.I11 > p.rider.I22, 'I11 ' + p.rider.I11 + ' should exceed I22 ' + p.rider.I22);
  });
}

test('upright riders lean forward like MATLAB\'s default rider', () => {
  const m = reference.Schwinn_Crown.ini;
  const matlabSign = Math.sign(productOfInertia(m.Irider[0], m.Irider[1], m.alphaIrider));
  for (const key of ['mtb29', 'mulletMX', 'mtb275', 'schwinn']) {
    const r = PRESETS[key].rider;
    assert.equal(Math.sign(productOfInertia(r.I11, r.I22, r.alphaDeg * Math.PI / 180)), matlabSign, key);
  }
});
