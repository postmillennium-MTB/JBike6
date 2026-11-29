(function (root) {
  'use strict';

  // The speed ruler: one strip under the root-locus plot that lays the bike's behavior along a forward-speed line.
  // Speeds are in m/s. `factor` converts to the display unit (mph 2.23694, km/h 3.6, m/s 1).
  // The same hex colors are repeated from instrument-ui.css because canvas code cannot read CSS variables.
  const C = { ink: '#0d1226', muted: '#586079', rule: '#c3c8d4', panel: '#e8eaee', select: '#1747e6',
    bad: 'rgba(224, 48, 30, 0.10)', good: 'rgba(22, 138, 74, 0.14)', badText: '#b82416', goodText: '#0b6b33' };
  const PAD = { left: 16, right: 16 };
  const LABELS = {
    weave: ['Wobble grows', 'Wobble'], stable: ['Balances itself', 'Steady'],
    capsize: ['Falls over slowly', 'Falls'], unstable: ['Does not balance itself at these speeds', 'No balance']
  };

  // Split [minSpeed, maxSpeed] into regimes with the same rules plain-language.js uses.
  function segments(o) {
    const { vw, vc, minSpeed, maxSpeed } = o;
    const hasVw = Number.isFinite(vw) && vw < maxSpeed;
    const hasVc = Number.isFinite(vc) && vc <= maxSpeed;
    if (!(hasVw && (!hasVc || vc > vw))) return [{ kind: 'unstable', from: minSpeed, to: maxSpeed }];
    const out = [];
    if (vw > minSpeed) out.push({ kind: 'weave', from: minSpeed, to: vw });
    out.push({ kind: 'stable', from: Math.max(vw, minSpeed), to: hasVc ? vc : maxSpeed });
    if (hasVc && vc < maxSpeed) out.push({ kind: 'capsize', from: vc, to: maxSpeed });
    return out;
  }

  function regimeAt(o, v) {
    const seg = segments(o).find(s => v >= s.from && v <= s.to);
    return seg ? seg.kind : 'unstable';
  }

  // Tick values in the display unit: a step of 1, 2, 5 or 10 that keeps the labels from crowding.
  function ticks(o, factor, maxLabels) {
    const lo = o.minSpeed * factor, hi = o.maxSpeed * factor, n = maxLabels || 10;
    const raw = (hi - lo) / n;
    const step = [1, 2, 5, 10, 20, 50].find(s => s >= raw) || 100;
    const major = [];
    for (let d = Math.ceil(lo / step - 1e-9) * step; d <= hi + 1e-9; d += step) major.push(Math.round(d * 1e6) / 1e6);
    return { step, major };
  }

  const xOf = (v, o, width) => PAD.left + ((v - o.minSpeed) / Math.max(1e-9, o.maxSpeed - o.minSpeed)) * (width - PAD.left - PAD.right);
  const speedAt = (x, o, width) => {
    const t = (x - PAD.left) / Math.max(1, width - PAD.left - PAD.right);
    return o.minSpeed + Math.max(0, Math.min(1, t)) * (o.maxSpeed - o.minSpeed);
  };

  function describe(o, fmt) {
    const f = typeof fmt === 'function' ? fmt : v => String(v);
    const segs = segments(o);
    let s = 'Speed ruler from ' + f(o.minSpeed) + ' to ' + f(o.maxSpeed) + '. ';
    s += segs.map(g => ({
      weave: 'Below ' + f(g.to) + ' the front end wobbles and the wobble grows.',
      stable: 'From ' + f(g.from) + ' to ' + f(g.to) + ' the bike balances itself.',
      capsize: 'Above ' + f(g.from) + ' it falls over slowly.',
      unstable: 'The bike does not balance itself anywhere in this range.'
    }[g.kind])).join(' ');
    if (Number.isFinite(o.testSpeed)) {
      const k = regimeAt(o, o.testSpeed);
      s += ' Your test speed of ' + f(o.testSpeed) + ' is in the ' + { weave: 'wobble', stable: 'balancing', capsize: 'slow-fall', unstable: 'non-balancing' }[k] + ' range.';
    }
    return s;
  }

  // Draw the strip. width and height are CSS pixels; the caller has already scaled the context.
  function draw(ctx, width, height, o, opts) {
    const factor = (opts && opts.factor) || 1, unitLabel = (opts && opts.unitLabel) || 'm/s';
    const f = (opts && opts.fmt) || (v => v.toFixed(1));
    const X = v => xOf(v, o, width);
    const bandTop = 28, bandBot = 60, barTop = 66, barBot = 88, numY = 106, markY = 126;
    ctx.save();
    ctx.textBaseline = 'alphabetic';
    // Regime bands, each named in words so color is never the only cue.
    const segs = segments(o);
    for (const g of segs) {
      ctx.fillStyle = g.kind === 'stable' ? C.good : C.bad;
      ctx.fillRect(X(g.from), bandTop, X(g.to) - X(g.from), bandBot - bandTop);
    }
    ctx.strokeStyle = C.rule; ctx.lineWidth = 1; ctx.strokeRect(PAD.left + 0.5, bandTop + 0.5, width - PAD.left - PAD.right - 1, bandBot - bandTop - 1);
    // The ruler: a bar with ticks and numbers in the display unit.
    ctx.fillStyle = C.panel; ctx.fillRect(PAD.left, barTop, width - PAD.left - PAD.right, barBot - barTop);
    ctx.strokeStyle = C.ink; ctx.lineWidth = 1; ctx.strokeRect(PAD.left + 0.5, barTop + 0.5, width - PAD.left - PAD.right - 1, barBot - barTop - 1);
    const t = ticks(o, factor, Math.max(4, Math.floor(width / 54)));
    ctx.font = '500 12px "IBM Plex Mono", monospace'; ctx.fillStyle = C.ink; ctx.textAlign = 'center';
    ctx.strokeStyle = C.ink;
    t.major.forEach(d => {
      const x = Math.round(X(d / factor)) + 0.5;
      const crowded = x > width - PAD.right - 44;
      ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x, barTop); ctx.lineTo(x, barTop + 9); ctx.stroke();
      if (!crowded) ctx.fillText(String(d), x, numY);
    });
    ctx.font = '12px "Archivo", sans-serif'; ctx.fillStyle = C.muted; ctx.textAlign = 'right';
    ctx.fillText(unitLabel, width - PAD.right, numY);
    // Weave and capsize marks, carried from the bands down through the ruler to a labelled value.
    const marks = segments(o).filter(g => g.kind === 'weave' || g.kind === 'capsize' || g.kind === 'stable');
    const edges = [];
    marks.forEach(g => { if (g.kind === 'weave') edges.push({ v: g.to, good: true, name: 'weave' }); if (g.kind === 'capsize') edges.push({ v: g.from, good: false, name: 'capsize' }); });
    const placed = [];
    edges.forEach(e => {
      const x = Math.round(X(e.v)) + 0.5;
      ctx.strokeStyle = e.good ? '#168a4a' : '#e0301e'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(x, bandTop); ctx.lineTo(x, barBot + 10); ctx.stroke();
      ctx.fillStyle = e.good ? C.goodText : C.badText; ctx.font = '600 12px "IBM Plex Mono", monospace'; ctx.textAlign = 'center';
      const label = e.name + ' ' + f(e.v);
      const w = ctx.measureText(label).width;
      const cx = Math.max(PAD.left + w / 2, Math.min(width - PAD.right - w / 2, x));
      const clash = placed.some(r => cx - w / 2 < r.r + 8 && cx + w / 2 > r.l - 8);
      ctx.fillText(label, cx, clash ? markY + 18 : markY);
      placed.push({ l: cx - w / 2, r: cx + w / 2 });
    });
    // The test speed: a blue pin on the ruler with its value above the bands.
    if (Number.isFinite(o.testSpeed) && o.testSpeed >= o.minSpeed && o.testSpeed <= o.maxSpeed) {
      const x = Math.round(X(o.testSpeed)) + 0.5;
      ctx.strokeStyle = C.select; ctx.lineWidth = 1.6; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(x, bandTop - 4); ctx.lineTo(x, barTop); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = C.select; ctx.fillRect(x - 7, barTop + 3, 14, barBot - barTop - 6);
      ctx.strokeStyle = C.ink; ctx.lineWidth = 1; ctx.strokeRect(x - 6.5, barTop + 3.5, 13, barBot - barTop - 7);
      ctx.font = '600 13px "Archivo", sans-serif'; ctx.fillStyle = C.select;
      const label = 'Your speed: ' + f(o.testSpeed), w = ctx.measureText(label).width;
      const right = x + 8 + w <= width - PAD.right;
      ctx.textAlign = right ? 'left' : 'right';
      ctx.fillText(label, right ? x + 8 : x - 8, bandTop - 8);
    }
    // Band names last, with a paper halo so a marker line never cuts through a word.
    for (const g of segs) {
      const bad = g.kind !== 'stable';
      ctx.font = '600 13px "Archivo", sans-serif'; ctx.textAlign = 'center';
      const room = X(g.to) - X(g.from) - 12, [long, short] = LABELS[g.kind];
      const text = ctx.measureText(long).width <= room ? long : (ctx.measureText(short).width <= room ? short : '');
      if (!text) continue;
      const cx = (X(g.from) + X(g.to)) / 2;
      ctx.lineWidth = 4; ctx.strokeStyle = bad ? '#f6e3e1' : '#dcebe2'; ctx.lineJoin = 'round'; ctx.strokeText(text, cx, bandTop + 21);
      ctx.fillStyle = bad ? C.badText : C.goodText; ctx.fillText(text, cx, bandTop + 21);
    }
    ctx.restore();
  }

  const api = { segments, regimeAt, ticks, speedAt, xOf, describe, draw, HEIGHT: 150 };
  if (root) root.JBike6SpeedRuler = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
