// Decode S88PNET1 files, including their own output ranges. Use the
// PlayerNet.h activation approximation, accumulating in JS double precision.
/** @typedef {[Float64Array, Float64Array, number[]]} GateWeights */
/** @param {Buffer} buf @param {number} role */
function predict(buf, role) {
  if (buf.toString('ascii', 0, 8) !== 'S88PNET1' || buf.readUInt16LE(10) !== role)
    throw Error('Wrong baseline card');
  const I = buf.readUInt16LE(12), H = buf.readUInt16LE(14), O = buf.readUInt16LE(16);
  let pos = 20;
  /** @param {number} n @returns {number[]} */
  const vector = n => Array.from({length:n}, () => { pos += 4; return buf.readFloatLE(pos-4); });
  /** @param {number} n @returns {Float64Array} */
  function matrix(n) {
    const scale = vector(1)[0] ?? 0;
    return Float64Array.from({length:n}, () => buf.readInt8(pos++) * scale);
  }
  /** @type {GateWeights[]} */
  const gates = Array.from({length:3}, () => [matrix(I*H), matrix(H*H), vector(H)]);
  const g0 = gates[0], g1 = gates[1], g2 = gates[2];
  if (!g0 || !g1 || !g2) throw Error('Card gates');
  const W = matrix(H*O), bias = vector(O), lo = vector(O), hi = vector(O);
  if (pos !== buf.length) throw Error('Card length');
  /** @param {number} x */
  function tanh(x) {
    if (Math.abs(x) > 4.97) return Math.sign(x);
    const q = x*x;
    return x*(135135+q*(17325+q*(378+q)))/(135135+q*(62370+q*(3150+q*28)));
  }
  /** @param {number} x */
  const sigmoid = x => .5 + .5*tanh(.5*x);
  /** @param {Float64Array} w @param {ArrayLike<number>} x @param {number} i */
  function row(w, x, i) {
    let sum = 0;
    for (let j = 0; j < x.length; j++) sum += (w[i*x.length+j] ?? 0)*(x[j] ?? 0);
    return sum;
  }
  /** @param {readonly { x: readonly number[]; y: readonly number[] }[]} seq */
  return seq => {
    let h = new Float64Array(H);
    return seq.map(({x}) => {
      /** @param {GateWeights} weights @param {Float64Array} state @param {(v: number) => number} fn */
      const gate = ([a,b,c], state, fn) => h.map((_, i) => fn((c[i] ?? 0)+row(a,x,i)+row(b,state,i)));
      const z = gate(g0, h, sigmoid), r = gate(g1, h, sigmoid);
      const n = gate(g2, r.map((v,i) => v*(h[i] ?? 0)), tanh);
      h = h.map((v,i) => (z[i] ?? 0)*v + (1-(z[i] ?? 0))*(n[i] ?? 0));
      return bias.map((v,i) => (lo[i] ?? 0)+((hi[i] ?? 0)-(lo[i] ?? 0))*sigmoid(v+row(W,h,i)));
    });
  };
}

/** @param {Buffer} buf @param {number} role @param {readonly (readonly { x: readonly number[]; y: readonly number[] }[])[]} test */
export function score(buf, role, test) {
  const run = predict(buf, role);
  /** @type {number[]} */
  const bands = Array(24).fill(0);
  let attack = 0, level = 0, frames = 0, starts = 0;
  for (const seq of test) {
    run(seq).forEach((y,t) => {
      const want = seq[t]?.y;
      if (!want) return;
      for (let b = 0; b < bands.length; ++b) bands[b] = (bands[b] ?? 0) + Math.abs((y[b] ?? 0)-(want[b] ?? 0));
      const err = Math.abs((y[24] ?? 0)-(want[24] ?? 0));
      if (t < 10) { attack += err; starts++; }
      level += err; frames++;
    });
  }
  const spectral = bands.reduce((s,b) => s+b, 0)/bands.length/frames;
  if (!Number.isFinite(spectral + attack/starts + level/frames)) throw Error('Invalid score');
  return {notes:test.length, frames, spectral, attack:attack/starts, level:level/frames,
    bandMAE:bands.map(b => b/frames)};
}
