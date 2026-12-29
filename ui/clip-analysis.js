// What a recording says about itself: where its attacks are, its tempo, and where its bars begin (44.10). Runs in a worker
// (the page's thread goes on), or as a library. Defines S88ClipAnalysis: onsets(x, rate) -> [frame], hits(x, rate), tempo(x, rate, onsets)
// -> { bpm, sure (0..1), beat (a beat's frame), down (a bar's) }.   worker: {x, rate} -> {hits, tempo}
(function (root) {
'use strict';
const HOP = 128;
/** how much louder each hop is than the ones just before, in three bands, and the low band's own
 * @param {Float32Array} x @param {number} rate */
function novelty(x, rate) {
  const n = Math.floor(x.length / HOP), kLow = 1 - Math.exp(-2 * Math.PI * 150 / rate), kMid = 1 - Math.exp(-2 * Math.PI * 2000 / rate);
  const e0 = new Float32Array(n), e1 = new Float32Array(n), e2 = new Float32Array(n), E = [e0, e1, e2];
  let a = 0, a2 = 0, b = 0, peak = 1e-9;
  for (let h = 0; h < n; ++h) {
    let lo = 0, mi = 0, hi = 0;
    for (let i = h * HOP; i < (h + 1) * HOP; ++i) { const v = x[i] ?? 0; a += kLow * (v - a); a2 += kLow * (a - a2); b += kMid * (v - b); lo += a2 * a2; const m = b - a2, t = v - b; mi += m * m; hi += t * t; }
    e0[h] = lo; e1[h] = mi; e2[h] = hi; peak = Math.max(peak, lo + mi + hi);
  }
  const all = new Float32Array(n), low = new Float32Array(n), back = Math.max(2, Math.round(0.012 * rate / HOP)), floor = peak * 1e-5;
  for (let h = 0; h < n; ++h) for (let k = 0; k < 3; ++k) {
    const band = E[k];
    if (!band) continue;
    let was = 0; for (let j = 1; j <= back; ++j) was = Math.max(was, h - j >= 0 ? (band[h - j] ?? 0) : 0);
    const cur = band[h] ?? 0;
    const d = Math.max(0, Math.log10((cur + floor) / (was + floor)));
    all[h] = (all[h] ?? 0) + d; if (!k) low[h] = Math.sqrt(Math.max(0, cur - was)); // (the low band's as it is, not against what came before: a kick is loud there, a snare is not)
  }
  return { all, low, n, E };
}
/** the attacks, to about a millisecond
 * @param {Float32Array} x @param {number} rate */
function onsets(x, rate, nov = novelty(x, rate), sensitivity = 50) {
  const { all, n, E } = nov, w = Math.round(0.03 * rate / HOP), wide = Math.round(0.25 * rate / HOP), out = [];
  const sum = new Float64Array(n + 1); for (let h = 0; h < n; ++h) sum[h + 1] = sum[h] + all[h];
  for (let h = 0; h < n; ++h) {
    const lo = Math.max(0, h - wide), hi = Math.min(n, h + wide), mean = (sum[hi] - sum[lo]) / (hi - lo);
    const scale = 2 ** ((50 - sensitivity) / 25);
    if (all[h] < 0.35 * scale || all[h] < mean * 2.5 * Math.sqrt(scale)) continue;
    let top = true; for (let j = Math.max(0, h - w); j <= Math.min(n - 1, h + w) && top; ++j) if (all[j] > all[h] || (all[j] === all[h] && j < h)) top = false;
    if (!top) continue;
    // back to where it begins: the first sample past a tenth of the way from the quiet before to the loudest of the attack
    const a = Math.max(0, (h - 3) * HOP), b = Math.min(x.length, (h + 3) * HOP); let loud = 0, quiet = 0;
    for (let i = Math.max(0, a - HOP * 2); i < a; ++i) quiet = Math.max(quiet, Math.abs(x[i]));
    for (let i = a; i < b; ++i) loud = Math.max(loud, Math.abs(x[i]));
    let at = a; while (at < b && Math.abs(x[at]) < quiet + (loud - quiet) * 0.1) ++at;
    if (loud > quiet && (!out.length || at - out[out.length - 1] > 0.03 * rate)) out.push(at);
  }
  void E; return out;
}
/** The attacks that are hits: [{ at, loud }], from the first sample of each. What is held can beat against itself, and onsets
 * takes that for attacks. A hit is louder after than before by 3.5 dB, over 15 ms: in all of it, or in its highs. */
function hits(x, rate) {
  const wide = Math.round(0.015 * rate), back = Math.round(0.006 * rate), out = [];
  const rises = at => {
    const before = [0, 0, 0], after = [0, 0, 0];
    for (let i = Math.max(2, at - wide); i < Math.min(x.length, at + wide); ++i) {
      const to = i < at ? before : after, one = x[i] - x[i - 1], two = one - x[i - 1] + x[i - 2];
      to[0] += x[i] ** 2;
      to[1] += one ** 2;
      to[2] += two ** 2;
    }
    return after.some((e, k) => e > 1e-9 && e > before[k] * 2.24);
  };
  for (const found of onsets(x, rate)) {
    let loud = 0, at = found;
    for (let i = found; i < Math.min(x.length, found + 0.03 * rate); ++i) loud = Math.max(loud, Math.abs(x[i]));
    while (at > found - back && at > 0 && Math.abs(x[at]) > loud * 0.003) --at;
    if (loud && rises(at)) out.push({ at, loud });
  }
  return out;
}
/** the tempo between 70 and 180: the spacing the attacks repeat at, then made exact by a line through the beats it finds */
function tempo(x, rate, hits, nov = novelty(x, rate)) {
  const { all, low, n } = nov, hz = rate / HOP;
  if (n < hz * 1.5 || !hits || hits.length < 4) return null;
  const mean = all.reduce((a, v) => a + v, 0) / n, s = new Float32Array(n); // (each attack a small hump, so near misses count)
  for (let h = 0; h < n; ++h) { const v = Math.max(0, all[h] - mean); if (v > 0) for (let j = -4; j <= 4; ++j) if (h + j >= 0 && h + j < n) s[h + j] = Math.max(s[h + j], v * (1 - Math.abs(j) / 5)); }
  const ac = lag => { const a = Math.floor(lag), f = lag - a; let t = 0; for (let h = 0; h + a + 1 < n; ++h) t += s[h] * (s[h + a] * (1 - f) + s[h + a + 1] * f); return t / (n - a); };
  const zero = ac(0) || 1, like = b => { const lag = 60 / b * hz; let v = 0, k = 0; for (const m of [1, 2, 4]) if (lag * m < n * 0.6) { v += ac(lag * m); ++k; } return k ? v / k * Math.exp(-0.5 * (Math.log2(b / 118) / 0.7) ** 2) : 0; };
  let first = 0, bpm = 120, sum = 0, count = 0;
  for (let b = 70; b < 180; b *= 1.004) { const v = like(b); sum += v; ++count; if (v > first) { first = v; bpm = b; } }
  // a tempo's phase: where a comb of its beats finds the most, then a line through the attacks near its half beats, tighter each time
  const settle = (/** @type {number} */ b) => {
    let per = 60 / b * rate, off = 0, top = -1;
    for (let o = 0; o < per; o += HOP) { let v = 0; for (let t = o; t < x.length; t += per) v += s[Math.min(n - 1, Math.round(t / HOP))]; if (v > top) { top = v; off = o; } }
    for (const tight of [0.18, 0.1, 0.05]) {
      let k0 = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
      for (const h of hits) { const k = Math.round((h - off) / per * 2) / 2, d = h - off - k * per; if (Math.abs(d) > per * tight) continue; ++k0; sx += k; sy += h; sxx += k * k; sxy += k * h; }
      const det = k0 * sxx - sx * sx; if (k0 < 4 || det <= 0) break;
      const p = (k0 * sxy - sx * sy) / det; if (Math.abs(p / per - 1) > 0.05) break; per = p; off = (sy - p * sx) / k0;
    }
    let on = 0; for (const h of hits) { const q = (h - off) / per * 4; if (Math.abs(q - Math.round(q)) < 0.2) ++on; }
    return { per, off, on: on / hits.length };
  };
  // that tempo and those it is taken for (two against three, twice, half): the one whose sixteenths the attacks are on
  let pick = null, best = -1;
  for (const m of [1, 1.5, 2 / 3, 4 / 3, 3 / 4, 2, 0.5]) { const b = bpm * m; if (b < 70 || b >= 180) continue; const g = settle(b), v = like(b) * Math.max(0.01, g.on - 0.35) ** 2; if (v > best) { best = v; pick = g; } }
  if (!pick) return null;
  let { per, off } = pick;
  off = ((off % per) + per) % per; if (off > per - 0.02 * rate) off -= per;
  // the bar: which beat of four has the most low sound beginning on it
  const bar = [0, 0, 0, 0]; let k = 0;
  for (let t = off; t < x.length; t += per, ++k) { const c = Math.round(t / HOP); let v = 0; for (let j = -3; j <= 5; ++j) if (c + j >= 0 && c + j < n) v = Math.max(v, low[c + j]); bar[k % 4] += v; }
  let d = 0; for (let j = 1; j < 4; ++j) if (bar[j] > bar[d] * 1.05) d = j;
  return { bpm: 60 * rate / per, beat: Math.max(0, Math.round(off)), down: Math.max(0, Math.round(off + d * per)), sure: Math.max(0, Math.min(1, (pick.on - 0.4) / 0.6)) * Math.min(1, first / zero * 3 + first / (sum / count) / 6) };
}
const api = { onsets, hits, tempo, novelty, all: (x, rate, sensitivity=50) => { const nov = novelty(x, rate), hits = onsets(x, rate, nov, sensitivity); return { hits, tempo: tempo(x, rate, hits, nov) }; } };
root.S88ClipAnalysis = api; if (typeof module !== 'undefined') module.exports = api;
if (typeof window === 'undefined' && typeof importScripts === 'function') try { importScripts('faults.js'); } catch { /* it works without it */ }
if (typeof window === 'undefined' && typeof importScripts === 'function') root.onmessage = e => { try {
  const {x,rate,sensitivity,part}=e.data;
  if(part==null) return root.postMessage(api.all(x,rate,sensitivity));
  if(!root.referenceMath) importScripts('os/app/reference-math.js');
  const analyze=root.referenceMath.spectrum(rate), mono=new Float32Array(2048);
  const levels=new Uint8Array(192*Math.ceil(x.length/2048));
  for(let j=0;j*2048<x.length;j++) for(let ch=0;ch<2;ch++) {
    for(let i=0;i<2048;i++) {
      mono[i]=x[j*2048+2*i-1024+ch]||0;
    }
    const bands=analyze(mono);
    for(let i=0;i<96;i++) levels[(2*j+ch)*96+i]=Math.max(0,Math.min(255,((bands[i]??0)+85)*3));
  }
  root.postMessage({part,levels},[levels.buffer]);
} catch (err) { root.S88Faults?.error('', err); root.postMessage({ error: String(err instanceof Error ? err.message : err) }); } };
})(typeof self !== 'undefined' ? self : globalThis);
