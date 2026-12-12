'use strict';
// The "Minimal Trail-Free" and "Trail-Only" presets carry the values of their MATLAB namesakes
// (A_stable_minimal_bike.m and Trail_only.m). They exist to show that a bicycle can balance
// itself without trail and gyro (minimal) or with trail alone (trail only), so check that they
// still do: the weave speed matches MATLAB, there is no capsize speed, and the bike is
// self-stable just above the weave speed. The model code is cut out of index.html.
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
  '\nthis.api = { assembleWhippleModel, analyzeStability, maxRealEigenvalue };', sandbox);
const { assembleWhippleModel, analyzeStability, maxRealEigenvalue } = sandbox.api;

const presetStart = html.indexOf('{', html.indexOf('const PRESETS = {'));
let depth = 0, presetEnd = presetStart;
for (; presetEnd < html.length; presetEnd++) {
  if (html[presetEnd] === '{') depth++;
  else if (html[presetEnd] === '}' && --depth === 0) break;
}
const PRESETS = vm.runInNewContext('(' + html.slice(presetStart, presetEnd + 1) + ')');
const reference = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'matlab-reference.json'), 'utf8'));

for (const [key, matlabName] of [['minimalStable', 'A_stable_minimal_bike'], ['trailOnly', 'Trail_only']]) {
  test(key + ' preset matches MATLAB ' + matlabName + ' and balances itself', () => {
    const model = assembleWhippleModel(PRESETS[key]);
    const a = analyzeStability(model, 0, 30, 301);
    assert.ok(Math.abs(a.vw - reference[matlabName].vw) < 0.01, 'weave ' + a.vw + ' vs MATLAB ' + reference[matlabName].vw);
    assert.ok(a.vc === null || a.vc === undefined || Number.isNaN(a.vc), 'no capsize speed expected, got ' + a.vc);
    assert.ok(maxRealEigenvalue(model, a.vw + 0.5).maxRe < 0, 'should be self-stable at ' + (a.vw + 0.5).toFixed(2) + ' m/s');
  });
}
