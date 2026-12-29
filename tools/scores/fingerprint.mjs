// SPDX-License-Identifier: MIT
import { gunzipSync } from 'node:zlib';

// One byte per pitch-class change. Hold the elapsed ticks separately, so
// repeated attacks and octave doublings don't destroy an alignment.
const delta = x => (x % 12 + 12) % 12;
export function line(intervals) {
  return String.fromCharCode(...intervals.map(delta).filter(Boolean));
}

export function openings(row) {
  return [...new Set([row.tune_open, row.tune, row.tune_mid]
    .filter(Boolean).map(s => line(s.split(' ').map(Number))))];
}

export function fingerprint(row, blob) {
  const streams = new Map(), top = new Map(), drums = [];
  let pitched = false;
  function add(events) {
    let prev, last, s = '', ticks = '';
    for (const t of [...events.keys()].sort((a,b) => a-b)) {
      const n = events.get(t);
      if (prev != null) {
        const d = delta(n-prev);
        if (!d) continue;
        s += String.fromCharCode(d);
        ticks += String.fromCharCode(Math.min(255,t-last));
      }
      last = t;
      prev = n;
    }
    if (s.length >= 8 && !streams.has(s)) streams.set(s, ticks);
  }
  // Read data tuples only. Never run SPL during indexing.
  if (blob?.[0] === 31) for (const track of gunzipSync(blob).toString().split(/^# ---- /m).slice(1)) {
    const events = new Map();
    let start = 0;
    const drum = /mode: "DRUM/.test(track);
    for (const pat of track.matchAll(/"len": (\d+), notes: \[([\s\S]*?)\]\s*}/g)) {
      if (drum) {
        for (const m of pat[2].matchAll(/\[(\d+), "([^"]+)"([^\]]*)\]/g))
          drums.push((start + Number(m[1])) + ':' + m[2] + m[3]);
      } else {
        for (const m of pat[2].matchAll(/\[(\d+), "([A-G])([#b]?)(-?\d+)"/g)) {
          const t = start + Number(m[1]);
          const n = 12 * Number(m[4]) + 'C D EF G A B'.indexOf(m[2])
            + (m[3] === '#' ? 1 : m[3] ? -1 : 0);
          events.set(t, Math.max(n, events.get(t) ?? n));
          pitched = true;
        }
      }
      start += Number(pat[1]);
      if (events.size >= 1024) break;
    }
    add(events);
    for (const [t,n] of events) top.set(t, Math.max(n, top.get(t) ?? n));
  }
  add(top);
  if (!pitched && drums.length) return { lines: [], drums: drums.sort().join('|') };
  if (!streams.size) for (const s of openings(row)) streams.set(s, '');
  return { lines: [...streams].map(([s,t]) => ({s,t})), pitched };
}
export const splLines = blob => fingerprint({},blob).lines.map(x => x.s);

function extend(a,b,i,j,step) {
  let score = 0, best = 0;
  while (i >= 0 && j >= 0 && i < a.length && j < b.length && best-score < 5) {
    if (a[i] === b[j]) score++;
    else {
      score -= 2;
      if (a[i+step] === b[j] && a[i+2*step] === b[j+step]) i += step;
      else if (a[i] === b[j+step] && a[i+step] === b[j+2*step]) j += step;
    }
    best = Math.max(best,score);
    i += step;
    j += step;
  }
  return best;
}

// Score rhythm at the aligned seed and its continuation, allowing a uniform
// change of time scale. Low diversity ostinatos cannot establish identity.
function checkSeed(x,y,i,j,best) {
  const a=x.s, b=y.s;
  if (Math.min(a.length,b.length) <= best.score) return;
  const left = extend(a,b,i-1,j-1,-1);
  const right = extend(a,b,i+7,j+7,1);
  const n = 7 + left + right;
  if (n <= best.score) return;
  const stretch = a.slice(i-left,i+7+right);
  const diversity = new Set(stretch).size;
  if (diversity < 4 || (diversity < 6 && (stretch+stretch).indexOf(stretch,1) <= n/2)) return;
  let rhythm = null;
  if (x.t && y.t) {
    let same = 0, total = 0;
    for (let k=-Math.min(left,10); k<Math.min(7+right,20)-1; k++) {
      if (a[i+k] !== b[j+k]) continue;
      total++;
      if (x.t.charCodeAt(i+k)*y.t.charCodeAt(j+k+1) ===
          y.t.charCodeAt(j+k)*x.t.charCodeAt(i+k+1)) same++;
    }
    rhythm = same/total;
  }
  Object.assign(best,{score:n,rhythm,diversity,coverage:n/Math.min(a.length,b.length),
    longerCoverage:n/Math.max(a.length,b.length)});
}

// Reuse scratch space. Seven four-bit intervals are an exact 28-bit key.
// Index every voice at once instead of rescanning every pair of parts.
const heads = new Int32Array(65536), stamps = new Uint32Array(65536);
let epoch = 0, links = new Int32Array(8192), positions = new Int32Array(8192);
export function alignment(a,b) {
  const best = {score:0,rhythm:null,diversity:0,coverage:0};
  ++epoch;
  let at = 0;
  for (let part=0; part<b.length; part++) {
    const s=b[part].s;
    let h=0;
    for (let j=0; j<s.length; j++) {
      h=((h<<4)|s.charCodeAt(j)) & 0xfffffff;
      if (j<6) continue;
      if (++at===links.length) {
        const l=new Int32Array(at*2), p=new Int32Array(at*2);
        l.set(links); p.set(positions);
        links=l; positions=p;
      }
      const slot=(h^(h>>>13))&65535;
      links[at]=stamps[slot]===epoch ? heads[slot] : 0;
      stamps[slot]=epoch;
      positions[at]=(part<<16)|(j-6);
      heads[slot]=at;
    }
  }
  for (const x of a) {
    if (x.s.length<=best.score) continue;
    let h=0, skip=0;
    for (let i=0; i<x.s.length; i++) {
      h=((h<<4)|x.s.charCodeAt(i)) & 0xfffffff;
      if (i<6 || i<skip) continue;
      const slot=(h^(h>>>13))&65535;
      if (stamps[slot]!==epoch) continue;
      const seed=x.s.slice(i-6,i+1);
      let hits=0;
      for (let k=heads[slot]; k && hits<5; k=links[k]) {
        const p=positions[k], j=p&65535, y=b[p>>>16];
        if (!y.s.startsWith(seed,j)) continue;
        if (!hits && new Set(seed).size<3) break;
        hits++;
        checkSeed(x,y,i-6,j,best);
        skip=i+4;
      }
      if (best.score>=x.s.length) break;
    }
  }
  return best;
}
export const similarity = (a,b) => alignment([{s:a}],[{s:b}]).score;

// Count document frequency, not repeats within a score. Keep the rarest
// overlapping shingles per score. Collisions can only nominate comparisons.
export function matches(lines, visit) {
  const mask = (1<<24)-1, limit = 72;
  const counts = new Uint32Array(mask+1);
  function grams(streams) {
    const seen = new Set();
    for (const {s} of streams) {
      let h = 0;
      for (let j=0; j<s.length; j++) {
        h = Math.imul(h,17) + s.charCodeAt(j) | 0;
        if (j>=9) h = h-Math.imul(s.charCodeAt(j-9),17**9) | 0;
        if (j>=8) seen.add((h^(h>>>16)) & mask);
      }
    }
    return seen;
  }
  for (const streams of lines) for (const h of grams(streams)) counts[h]++;
  const heads = new Int32Array(mask+1), next = new Int32Array(1+lines.length*limit);
  const owners = new Int32Array(next.length);
  let at = 0;
  for (let i=0; i<lines.length; i++) {
    const votes = new Map();
    const seeds = [...grams(lines[i])].filter(h => counts[h]>1)
      .sort((a,b) => counts[a]-counts[b] || a-b).slice(0,limit);
    for (const h of seeds) {
      const weight = Math.log2(1+256/counts[h]);
      // Bound the posting walk for ubiquitous accompaniment figures.
      let left = 256;
      for (let k=heads[h]; k && left--; k=next[k]) {
        const j = owners[k];
        votes.set(j,(votes.get(j)||0)+weight);
      }
      next[++at] = heads[h];
      owners[at] = i;
      heads[h] = at;
    }
    for (const [j,weight] of votes) if (weight>=22) visit(i,j,weight);
  }
}

// One inserted note breaks two intervals. For a promising but interrupted
// alignment, compare pitches directly with a local, gapped alignment.
// Try transpositions witnessed by at least one shared four-step figure.
export function pitchScore(a,b) {
  function pitches({s}) {
    const p = new Uint8Array(Math.min(128,s.length+1));
    for (let i=1;i<p.length;i++) p[i]=(p[i-1]+s.charCodeAt(i-1))%12;
    return p;
  }
  const row=new Int16Array(129);
  let best=0;
  for (const x of a) {
    const p=pitches(x);
    for (const y of b) {
      if (Math.min(p.length,y.s.length+1)<=best/2) continue;
      const q=pitches(y);
      let tried=0;
      for (let k=0;k<p.length-4;k++) {
        const j=y.s.indexOf(x.s.slice(k,k+4));
        if (j<0 || j>=q.length-4) continue;
        const shift=(q[j]-p[k]+12)%12;
        if (tried & (1<<shift)) continue;
        tried |= 1<<shift;
        row.fill(0);
        for (const n of p) {
          let prev=0;
          const pc=(n+shift)%12;
          for (let z=1;z<=q.length;z++) {
            const up=row[z];
            row[z]=Math.max(0,prev+(pc===q[z-1]?2:-3),up-2,row[z-1]-2);
            prev=up;
            best=Math.max(best,row[z]);
          }
        }
        if (best>=64) return best/2;
      }
    }
  }
  return best/2;
}
