'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../speed-ruler.js');
const { createRecorder } = require('./helpers/recording-canvas.js');

const window3 = { vw: 4.3, vc: 6.2, minSpeed: 0.5, maxSpeed: 12, testSpeed: 5 };

test('a bike with a stable window gets wobble, steady and slow-fall bands in order', () => {
  const s = R.segments(window3);
  assert.deepEqual(s.map(x => x.kind), ['weave', 'stable', 'capsize']);
  assert.deepEqual([s[0].from, s[0].to, s[1].to, s[2].to], [0.5, 4.3, 6.2, 12]);
});

test('with no capsize speed the steady band runs to the top of the range', () => {
  const s = R.segments({ vw: 4.3, vc: null, minSpeed: 0.5, maxSpeed: 12 });
  assert.deepEqual(s.map(x => x.kind), ['weave', 'stable']);
  assert.equal(s[1].to, 12);
});

test('a bike that never balances itself is one band', () => {
  assert.deepEqual(R.segments({ vw: null, vc: null, minSpeed: 0.5, maxSpeed: 12 }).map(x => x.kind), ['unstable']);
});

test('bands tile the whole range with no gaps', () => {
  for (const o of [window3, { vw: 4.3, vc: null, minSpeed: 0.5, maxSpeed: 12 }, { vw: 0.2, vc: 9, minSpeed: 0.5, maxSpeed: 12 }]) {
    const s = R.segments(o);
    assert.equal(s[0].from, o.minSpeed); assert.equal(s[s.length - 1].to, o.maxSpeed);
    for (let i = 1; i < s.length; i++) assert.equal(s[i].from, s[i - 1].to);
  }
});

test('regimeAt agrees with the bands', () => {
  assert.equal(R.regimeAt(window3, 2), 'weave');
  assert.equal(R.regimeAt(window3, 5), 'stable');
  assert.equal(R.regimeAt(window3, 9), 'capsize');
});

test('ticks use 1-2-5 steps in the display unit and stay inside the range', () => {
  const t = R.ticks(window3, 2.23694, 10);
  assert.ok([1, 2, 5, 10].includes(t.step));
  assert.ok(t.major.every(d => d >= 0.5 * 2.23694 - 1e-6 && d <= 12 * 2.23694 + 1e-6));
  assert.ok(t.major.length >= 3 && t.major.length <= 12);
});

test('speedAt inverts xOf and clamps to the range', () => {
  const x = R.xOf(5, window3, 800);
  assert.ok(Math.abs(R.speedAt(x, window3, 800) - 5) < 1e-9);
  assert.equal(R.speedAt(-50, window3, 800), 0.5);
  assert.equal(R.speedAt(5000, window3, 800), 12);
});

test('the description names each range and where the test speed sits', () => {
  const t = R.describe(window3, v => v.toFixed(1) + ' m/s');
  assert.match(t, /Below 4\.3 m\/s the front end wobbles/);
  assert.match(t, /From 4\.3 m\/s to 6\.2 m\/s the bike balances itself/);
  assert.match(t, /Above 6\.2 m\/s it falls over slowly/);
  assert.match(t, /test speed of 5\.0 m\/s is in the balancing range/);
});

test('drawing labels the bands, the ruler marks and the test speed, all inside the canvas', () => {
  const rec = createRecorder();
  R.draw(rec.ctx, 800, R.HEIGHT, window3, { factor: 2.23694, unitLabel: 'mph', fmt: v => (v * 2.23694).toFixed(1) + ' mph' });
  const say = rec.texts.map(t => t.s);
  for (const want of ['Wobble grows', 'Balances itself', 'Falls over slowly', 'mph', 'weave 9.6 mph', 'capsize 13.9 mph', 'Your speed: 11.2 mph']) assert.ok(say.includes(want), want + ' not drawn: ' + say.join(' | '));
  assert.ok(rec.texts.every(t => t.y > 0 && t.y < R.HEIGHT), 'text outside the canvas');
});

test('a narrow band falls back to a short label instead of overflowing', () => {
  const rec = createRecorder();
  R.draw(rec.ctx, 400, R.HEIGHT, { vw: 1.2, vc: 6, minSpeed: 0.5, maxSpeed: 12 }, { factor: 1, unitLabel: 'm/s' });
  assert.ok(!rec.texts.some(t => t.s === 'Wobble grows'));
});
