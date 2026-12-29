import {playerBands} from './targets.mjs';

// Decode both S88PNET1 files, including their own output ranges. Use the
// PlayerNet.h activation approximation, accumulating in JS double precision.
function predict(buf, role) {
  if (buf.toString('ascii', 0, 8) !== 'S88PNET1' || buf.readUInt16LE(10) !== role)
    throw Error('Wrong baseline card');
  const I = buf.readUInt16LE(12), H = buf.readUInt16LE(14), O = buf.readUInt16LE(16);
  let pos = 20;
  const vector = n => Array.from({length:n}, () => { pos += 4; return buf.readFloatLE(pos-4); });
  function matrix(n) {
    const [scale] = vector(1);
    return Float64Array.from({length:n}, () => buf.readInt8(pos++) * scale);
  }
  const gates = Array.from({length:3}, () => [matrix(I*H), matrix(H*H), vector(H)]);
  const W = matrix(H*O), bias = vector(O), lo = vector(O), hi = vector(O);
  if (pos !== buf.length) throw Error('Card length');
  function tanh(x) {
    if (Math.abs(x) > 4.97) return Math.sign(x);
    const q = x*x;
    return x*(135135+q*(17325+q*(378+q)))/(135135+q*(62370+q*(3150+q*28)));
  }
  const sigmoid = x => .5 + .5*tanh(.5*x);
  function row(w, x, i) {
    let sum = 0;
    for (let j = 0; j < x.length; j++) sum += w[i*x.length+j]*x[j];
    return sum;
  }
  return seq => {
    let h = new Float64Array(H);
    return seq.map(({x}) => {
      const gate = ([a,b,c], state, fn) => h.map((_, i) => fn(c[i]+row(a,x,i)+row(b,state,i)));
      const z = gate(gates[0], h, sigmoid), r = gate(gates[1], h, sigmoid);
      const n = gate(gates[2], r.map((v,i) => v*h[i]), tanh);
      h = h.map((v,i) => z[i]*v + (1-z[i])*n[i]);
      return bias.map((v,i) => lo[i]+(hi[i]-lo[i])*sigmoid(v+row(W,h,i)));
    });
  };
}

export function score(buf, role, test) {
  const run = predict(buf, role), player = role < 4;
  const bands = Array(player ? 3 : 24).fill(0);
  let attack = 0, level = 0, frames = 0, starts = 0;
  for (const seq of test) {
    run(seq).forEach((y,t) => {
      const fr = seq[t], i = player ? 0 : 24;
      const got = player ? playerBands(role === 3, y, fr) : y;
      const want = player ? fr.bands : fr.y;
      for (let b = 0; b < bands.length; ++b) bands[b] += Math.abs(got[b]-want[b]);
      const err = Math.abs(y[i]-fr.y[i]);
      if (t < 10) { attack += err; starts++; }
      level += err; frames++;
    });
  }
  const spectral = bands.reduce((s,b) => s+b, 0)/bands.length/frames;
  if (!Number.isFinite(spectral + attack/starts + level/frames)) throw Error('Invalid score');
  return {notes:test.length, frames, spectral, attack:attack/starts, level:level/frames,
    bandMAE:bands.map(b => b/frames)};
}
