(function (root) {
  'use strict';

  // The parameter limits from the original JBike6 help file ("Parameter Limitations"), checked before a
  // configuration pasted into the JSON box is applied. The original program checked these limits and reported
  // an error; the sliders keep ordinary use inside sensible ranges, but the JSON box accepts any numbers.
  // Each problem is a plain sentence. An empty list means the configuration can be used.
  //
  // Limits checked:
  //   wheelbase: a number, not zero, and longer than the two wheel radii together
  //   wheel diameters and gravity: above zero
  //   every mass: zero or more
  //   every inertia: zero or more; for the frame, rider, rack, fork and basket, no one inertia may
  //     exceed the sum of the other two (I11 + I22 >= Izz, Izz + I11 >= I22, I22 + Izz >= I11)
  // Wheel inertias are only required to be zero or more: the help notes that a wheel geared to a flywheel
  // can break the usual wheel relations.

  const TOLERANCE = 1e-9;

  const BODIES = [
    { key: 'rearWheel', label: 'Rear wheel', fields: ['m', 'Ixx', 'Izz'], triple: null },
    { key: 'frontWheel', label: 'Front wheel', fields: ['m', 'Ixx', 'Izz'], triple: null },
    { key: 'frame', label: 'Frame', fields: ['m', 'x', 'y', 'I11', 'I22', 'Izz'], triple: ['I11', 'I22', 'Izz'] },
    { key: 'rider', label: 'Rider', fields: ['m', 'x', 'y', 'I11', 'I22', 'Izz'], triple: ['I11', 'I22', 'Izz'] },
    { key: 'rack', label: 'Rear rack', fields: ['m', 'x', 'y', 'I11', 'I22', 'Izz'], triple: ['I11', 'I22', 'Izz'] },
    { key: 'fork', label: 'Fork', fields: ['m', 'u', 'v', 'I11', 'I22', 'Izz'], triple: ['I11', 'I22', 'Izz'] },
    { key: 'basket', label: 'Front basket', fields: ['m', 'u', 'v', 'I11', 'I22', 'Izz'], triple: ['I11', 'I22', 'Izz'] }
  ];
  const NONNEGATIVE = new Set(['m', 'Ixx', 'I11', 'I22', 'Izz']);

  const isNumber = x => typeof x === 'number' && Number.isFinite(x);
  const fieldName = (label, field) => {
    if (field === 'm') return label.toLowerCase() + ' mass';
    if (field === 'x' || field === 'y' || field === 'u' || field === 'v') return label.toLowerCase() + ' center of mass ' + field;
    return label.toLowerCase() + ' inertia ' + field;
  };

  function validate(p) {
    const problems = [];
    if (!p || typeof p !== 'object') return ['The configuration is not an object.'];

    // Top-level numbers.
    const top = [['wheelbase', 'Wheelbase'], ['headAngleDeg', 'Head angle'], ['forkOffsetMm', 'Fork offset'],
      ['Df', 'Front wheel diameter'], ['Dr', 'Rear wheel diameter'], ['g', 'Gravity']];
    const missing = top.filter(([k]) => !isNumber(p[k]));
    for (const [k, label] of missing) problems.push(label + ' (' + k + ') must be a number.');

    if (isNumber(p.wheelbase) && p.wheelbase === 0) problems.push('Wheelbase must not be zero.');
    if (isNumber(p.Df) && p.Df <= 0) problems.push('Front wheel diameter must be above zero.');
    if (isNumber(p.Dr) && p.Dr <= 0) problems.push('Rear wheel diameter must be above zero.');
    if (isNumber(p.g) && p.g <= 0) problems.push('Gravity must be above zero.');
    if (isNumber(p.wheelbase) && p.wheelbase !== 0 && isNumber(p.Df) && isNumber(p.Dr) && p.Df > 0 && p.Dr > 0 &&
        Math.abs(p.wheelbase) <= (p.Df + p.Dr) / 2) {
      problems.push('Wheelbase must be longer than the two wheel radii together (' + ((p.Df + p.Dr) / 2).toFixed(3) + ' m), or the wheels overlap.');
    }

    // Bodies.
    for (const body of BODIES) {
      const b = p[body.key];
      if (!b || typeof b !== 'object') { problems.push(body.label + ' (' + body.key + ') is missing.'); continue; }
      for (const f of body.fields) {
        if (!isNumber(b[f])) { problems.push('The ' + fieldName(body.label, f) + ' (' + body.key + '.' + f + ') must be a number.'); continue; }
        if (NONNEGATIVE.has(f) && b[f] < 0) problems.push('The ' + fieldName(body.label, f) + ' must not be negative.');
      }
      if (b.alphaDeg !== undefined && !isNumber(b.alphaDeg)) problems.push('The ' + body.label.toLowerCase() + ' principal axis angle (' + body.key + '.alphaDeg) must be a number.');
      if (body.triple && body.triple.every(f => isNumber(b[f]) && b[f] >= 0)) {
        const [a, c, z] = body.triple.map(f => b[f]);
        if (a + c < z - TOLERANCE * Math.max(1, z) || z + a < c - TOLERANCE * Math.max(1, c) || c + z < a - TOLERANCE * Math.max(1, a)) {
          problems.push('The ' + body.label.toLowerCase() + ' inertias are not possible for a real body: no one of I11, I22 and Izz can be larger than the other two added together.');
        }
      }
    }
    return problems;
  }

  // One line for the status message under the JSON box.
  function summary(problems) {
    if (!problems.length) return '';
    const shown = problems.slice(0, 3).join(' ');
    const more = problems.length > 3 ? ' (' + (problems.length - 3) + ' more problems.)' : '';
    return 'Not applied. ' + shown + more;
  }

  const api = { validate, summary };
  if (root) root.JBike6ParameterLimits = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
