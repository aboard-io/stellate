// BRASS's bore (src/stellate88/Brass.cpp, docs/WIND.md 9): the input impedance at the lips of the model's mouthpiece,
// delay line and bell reflection (a low-pass at the bell's cutoff, the low cut at the pedal, the 2 Hz all-pass, two
// dispersion all-passes, the walls' loss), and a Nelder-Mead fit of chosen parameters so the resonances 2..n stand on
// the harmonic series of the open horn's missing fundamental (with the valves up and all down, 6 semitones). This is
// how HORNS' fd, fd2 and fPop were found. At 48 kHz, as the model at 48 kHz.
//   node tools/brass_bore.mjs '{"fp":116.54,"fb":1500,"g":0.995,"k":0.0036,"ft":2,"fpop":1000,"qpop":2.5,"fd":370,"fd2":1091,"cut":-8,"qcut":3,"cutr":1}' '["fd","fd2"]' 9
// prints the fitted values, the rms error (cents), and each resonance as cents off its harmonic / its level (dB), the
// first resonance as its ratio to the fundamental / level, for the open horn | the valves down.
const fs = 48000;
const C = (re, im) => ({ re, im });
const mul = (a, b) => C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
const add = (a, b) => C(a.re + b.re, a.im + b.im);
const sub = (a, b) => C(a.re - b.re, a.im - b.im);
const div = (a, b) => { const d = b.re * b.re + b.im * b.im; return C((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d); };
const ex = w => C(Math.cos(w), -Math.sin(w)); // z^-1
function biq(b0, b1, b2, a1, a2, w) { const z1 = ex(w), z2 = ex(2 * w); return div(add(add(C(b0, 0), mul(C(b1, 0), z1)), mul(C(b2, 0), z2)), add(add(C(1, 0), mul(C(a1, 0), z1)), mul(C(a2, 0), z2))); }
function lp(fc, q) { const w = 2 * Math.PI * fc / fs, cw = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al; return [(1 - cw) / 2 / a0, (1 - cw) / a0, (1 - cw) / 2 / a0, -2 * cw / a0, (1 - al) / a0]; }
function peak(fc, q, db) { const A = 10 ** (db / 40), w = 2 * Math.PI * fc / fs, cw = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al / A; return [(1 + al * A) / a0, -2 * cw / a0, (1 - al * A) / a0, -2 * cw / a0, (1 - al / A) / a0]; }
function ap1(ft) { const t = Math.tan(Math.PI * ft / fs); const a = (t - 1) / (t + 1); return w => { const z = ex(w); return div(add(C(a, 0), z), add(C(1, 0), mul(C(a, 0), z))); }; }
function apd(fd) { const t = Math.tan(Math.PI * Math.min(fd, fs * 0.49) / fs), a = (t - 1) / (t + 1); return w => { const z = ex(w); return div(add(C(a, 0), z), add(C(1, 0), mul(C(a, 0), z))); }; }
function horn(p) {
  const Dsp = p.fd ? apd(p.fd) : null; const L = lp(p.fb, 0.7), P = p.cut ? peak(p.fcut, p.qcut, p.cut) : null, A = p.ft ? ap1(p.ft) : null;
  const R = w => { let r = biq(...L, w); if (P) r = mul(r, biq(...P, w)); if (A) r = mul(r, A(w)); if (p.fd2) r = mul(r, apd(p.fd2)(w)); if (Dsp) for (let i = 0; i < (p.nd || 1); ++i) r = mul(r, Dsp(w)); const loss = Math.exp(-p.k * Math.sqrt(w * fs / 2 / Math.PI)); return mul(r, C(-p.g * loss, 0)); };
  const Z = (f, D) => { const w = 2 * Math.PI * f / fs; const Lp = mul(R(w), C(Math.cos(w * D), -Math.sin(w * D))); const Zb = div(add(C(1, 0), Lp), sub(C(1, 0), Lp));
    if (!p.fpop) return Zb; const s = C(0, 2 * fs * Math.tan(w / 2)); const wh = 2 * Math.PI * p.fpop, M = p.qpop / wh, Cc = 1 / (wh * p.qpop);
    const Zt = add(mul(s, C(M, 0)), Zb); return div(C(1, 0), add(mul(s, C(Cc, 0)), div(C(1, 0), Zt))); };
  return { R, Z };
}
const absC = a => Math.hypot(a.re, a.im);
function peaks(h, D, f0, f1) { const out = []; let prev = 0, prev2 = 0, fprev = 0; for (let f = f0; f < f1; f *= 1.0005) { const m = absC(h.Z(f, D)); if (prev > prev2 && prev > m) out.push([fprev, prev]); prev2 = prev; prev = m; fprev = f; } return out; }
// ---- the fit
const base = JSON.parse(process.argv[2]); const keys = JSON.parse(process.argv[3]); const nmax = +process.argv[4] || 8;
function evalp(v, show) {
  const p = { ...base }; keys.forEach((k, i) => p[k] = v[i]);
  for (const k of keys) if (!(p[k] > 0)) return 1e9;
  if (p.qpop > 6 || p.qpop < 0.5) return 1e9;
  let err = 0, out = [];
  for (const semis of [0, 6]) {
    const fp = p.fp * 2 ** (-semis / 12); if (p.cutr) p.fcut = p.cutr * fp; const h = horn(p); const w4 = 2 * Math.PI * 4 * fp / fs, R4 = h.R(w4); let D = (8 * Math.PI + Math.atan2(R4.im, R4.re)) / w4;
    for (let it = 0; it < 5; ++it) { const pk = peaks(h, D, fp * 3.6, fp * 4.4).sort((a, b) => b[1] - a[1])[0]; if (!pk) return 1e9; D *= pk[0] / (4 * fp); }
    const pk = peaks(h, D, fp * 1.6, fp * (nmax + 0.45));
    for (let n = 2; n <= nmax; ++n) { const c = pk.filter(([f]) => Math.abs(f / fp - n) < 0.45).sort((a, b) => b[1] - a[1])[0]; if (!c) { err += 1e4; out.push('x'); continue; } const ce = 1200 * Math.log2(c[0] / fp / n); err += ce * ce; out.push(ce.toFixed(0) + '/' + (20 * Math.log10(c[1])).toFixed(0)); }
    const p1 = peaks(h, D, fp * 0.8, fp * 1.4).sort((a, b) => b[1] - a[1])[0]; if (p1) out.push('r1 ' + (p1[0] / fp).toFixed(2) + '/' + (20 * Math.log10(p1[1])).toFixed(0));
    out.push('|');
  }
  if (show) console.log(JSON.stringify(Object.fromEntries(keys.map((k, i) => [k, +v[i].toPrecision(4)]))), Math.sqrt(err / (2 * (nmax - 1))).toFixed(1), out.join(' '));
  return err;
}
// Nelder-Mead
let x0 = keys.map(k => base[k]); const n = x0.length;
let simplex = [x0]; for (let i = 0; i < n; ++i) { const x = x0.slice(); x[i] *= 1.3; simplex.push(x); }
let vals = simplex.map(x => evalp(x));
for (let it = 0; it < 150; ++it) {
  const ord = vals.map((v, i) => i).sort((a, b) => vals[a] - vals[b]); simplex = ord.map(i => simplex[i]); vals = ord.map(i => vals[i]);
  const c = Array(n).fill(0); for (let i = 0; i < n; ++i) for (let j = 0; j < n; ++j) c[j] += simplex[i][j] / n;
  const xr = c.map((cj, j) => cj + (cj - simplex[n][j])); const fr = evalp(xr);
  if (fr < vals[0]) { const xe = c.map((cj, j) => cj + 2 * (cj - simplex[n][j])); const fe = evalp(xe); if (fe < fr) { simplex[n] = xe; vals[n] = fe; } else { simplex[n] = xr; vals[n] = fr; } }
  else if (fr < vals[n - 1]) { simplex[n] = xr; vals[n] = fr; }
  else { const xc = c.map((cj, j) => cj + 0.5 * (simplex[n][j] - cj)); const fc = evalp(xc); if (fc < vals[n]) { simplex[n] = xc; vals[n] = fc; } else { for (let i = 1; i <= n; ++i) { simplex[i] = simplex[i].map((v, j) => simplex[0][j] + 0.5 * (v - simplex[0][j])); vals[i] = evalp(simplex[i]); } } }
}
evalp(simplex[0], true);
