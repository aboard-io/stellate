// The genre evaluation's scorer (docs/STELLATE88.md 25): what build/s88genreeval measured (DIR/measures.jsonl) against
// tools/genre_targets.json, a genre at a time (its seeds averaged), its style from ui/stellate.js B.styleOf.
//   node tools/genre_eval.js DIR [--before DIR0] [--html build/genre-eval.html] [--worst 40] [--wavs DIR0/wav,DIR/wav]
// Writes DIR/scores.json and prints the ranking: the worst genres, the dimensions they miss and by how much, and the misses
// grouped into root causes (with --before: before and after, side by side). --html writes the scorecard.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const dir = args[0];
if (!dir || dir.startsWith('--')) { console.error('usage: node tools/genre_eval.js DIR [--before DIR0] [--html FILE] [--worst N]'); process.exit(1); }
global.window = {};
require(path.join(ROOT, 'ui/model.js'));
const band = require(path.join(ROOT, 'ui/stellate.js'));
band.setGenres(JSON.parse(fs.readFileSync(path.join(ROOT, 'ui/genres.json'))));
const T = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/genre_targets.json')));
const DIMS = Object.keys(T.dims);
const clamp01 = x => Math.max(0, Math.min(1, x));
const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN;

// one song's dimensions from its measures
function dimsOf(r) {
  const m = r.master, d = {};
  d.lufs = m.lufs; d.plr = m.plr; d.lra = m.lra; d.side = m.side; d.lowCorr = m.lowCorr;
  d.flat = Math.log10(Math.max(1e-6, m.flatness)); d.onsets = m.onsetsPerBeat; d.centroid = m.centroid;
  d.drr = m.drr; d.t60 = m.t60; d.low100 = m.low100;
  const pitched = r.tracks.filter(t => !t.silent && !['drums', 'bass', 'voice'].includes(t.role) && t.lufs > -60);
  const drv = t => 0.7 * clamp01((Math.log10(Math.max(1e-6, t.flatness)) + 3) / 1.7) + 0.3 * clamp01((12 - t.crest) / 6);
  if (pitched.length) { const top = pitched.reduce((a, t) => drv(t) > drv(a) ? t : a); d.drive = drv(top); d.driveTrack = top.sound; }
  const v = r.tracks.find(t => !t.silent && t.role === 'voice' && (t.f0frames | 0) > 50);
  if (v) { d.f0 = v.f0; d.rough = v.rough; d.voiceRel = v.rel; d.voiceSound = v.sound; }
  return d;
}
// a genre's target: its style's ranges, its own on top
function targetOf(name) {
  const own = T.genres[name] || {};
  const style = own.style || band.styleOf(name);
  const t = Object.assign({}, T.styles[style] || {});
  for (const k of DIMS) if (own[k]) t[k] = own[k];
  return { style, ranges: t, listed: !!T.genres[name] };
}
// a miss: how far outside the range, in the dimension's scale (signed: negative under, positive over)
function miss(k, v, range) {
  const D = T.dims[k];
  if (!range || v == null || !isFinite(v)) return null;
  let [lo, hi] = range, x = v;
  if (D.log) { x = Math.log2(Math.max(1e-3, v)); lo = Math.log2(Math.max(1e-3, lo)); hi = Math.log2(Math.max(1e-3, hi)); }
  if (x < lo) return -(lo - x) / D.scale;
  if (x > hi) return (x - hi) / D.scale;
  return 0;
}
const causeOf = (k, m) => { const D = T.dims[k]; return D.group || D.cause[m < 0 ? 0 : 1].replace(/ \(.*\)$/, ''); };
function score(dirX) {
  const rows = fs.readFileSync(path.join(dirX, 'measures.jsonl'), 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l));
  const by = new Map();
  for (const r of rows) { if (!by.has(r.genre)) by.set(r.genre, []); by.get(r.genre).push(dimsOf(r)); }
  const out = {};
  for (const [name, ds] of by) {
    const tg = targetOf(name), g = band.genre(name) || {};
    const vals = {}, misses = {};
    for (const k of DIMS) {
      const xs = ds.map(d => d[k]).filter(x => x != null && isFinite(x));
      if (!xs.length) continue;
      vals[k] = mean(xs);
      const m = miss(k, vals[k], tg.ranges[k]);
      if (m != null) misses[k] = m;
    }
    const ks = Object.keys(misses), dist = ks.length ? Math.sqrt(mean(ks.map(k => misses[k] * misses[k]))) : 0;
    out[name] = { name, family: g.family, style: tg.style, listed: tg.listed, swing: g.swing | 0, vals, misses, dist: Math.round(dist * 100) / 100,
      score: Math.round(100 * Math.exp(-dist / 2)), driveTrack: ds[0].driveTrack || '', voice: ds[0].voiceSound || '' };
  }
  return out;
}
const fmt = (k, v) => v == null || !isFinite(v) ? '' : k === 'centroid' || k === 'f0' ? String(Math.round(v)) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2);
const now = score(dir);
fs.writeFileSync(path.join(dir, 'scores.json'), JSON.stringify(now));
const before = opt('--before') ? score(opt('--before')) : null;
const N = +opt('--worst', 40);
const ranked = Object.values(now).sort((a, b) => b.dist - a.dist);
const rankedB = before ? Object.values(before).filter(x => now[x.name]).sort((a, b) => b.dist - a.dist) : null;
const meanDist = s => mean(Object.values(s).filter(x => now[x.name]).map(x => x.dist));
const causes = (s, names) => {
  const c = {};
  for (const n of names) for (const [k, m] of Object.entries(s[n].misses)) if (Math.abs(m) >= 1) { const key = causeOf(k, m); c[key] = c[key] || { n: 0, sum: 0, genres: new Set() }; c[key].n++; c[key].sum += Math.abs(m); c[key].genres.add(n); }
  return Object.entries(c).sort((a, b) => b[1].sum - a[1].sum);
};
console.log(`${ranked.length} genres scored (${dir}); mean distance ${meanDist(now).toFixed(2)}` + (before ? `, before ${meanDist(before).toFixed(2)}` : ''));
const worstNames = (rankedB || ranked).slice(0, N).map(x => x.name);
console.log(`\nThe worst ${N}${before ? ' (by the before ranking)' : ''}: distance, score, and the dimensions that miss (value, misses in scale units)`);
for (const n of worstNames) {
  const a = now[n], b = before && before[n];
  const ms = Object.entries((b || a).misses).filter(([, m]) => Math.abs(m) >= 1).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1]));
  console.log(`  ${n.padEnd(14)} ${a.style.padEnd(13)} ${b ? b.dist.toFixed(2) + ' -> ' : ''}${a.dist.toFixed(2)}  ` +
    ms.map(([k, m]) => `${T.dims[k].label} ${b ? fmt(k, b.vals[k]) + '>' : ''}${fmt(k, a.vals[k])} (${m > 0 ? '+' : ''}${m.toFixed(1)}${b && a.misses[k] != null ? '>' + a.misses[k].toFixed(1) : ''})`).join(', '));
}
console.log('\nRoot causes over the worst ' + N + ' (misses of a scale unit or more: count, summed size' + (before ? ', before -> after' : '') + ')');
const cA = new Map(causes(now, worstNames)), cB = before ? causes(before, worstNames) : [...cA];
for (const [k, v] of cB) {
  const a = before ? cA.get(k) : v, info = T.causes[k] || {};
  console.log(`  ${k.padEnd(28)} ${String(v.n).padStart(3)} ${v.sum.toFixed(0).padStart(5)}${before ? ` -> ${String(a ? a.n : 0).padStart(3)} ${(a ? a.sum : 0).toFixed(0).padStart(5)}` : ''}   ${info.fix || ''}`);
}
console.log('\nOver all ' + ranked.length + ' genres:');
const cAll = new Map(causes(now, Object.keys(now))), cAllB = before ? causes(before, Object.keys(before)) : [...cAll];
for (const [k, v] of cAllB) { const a = before ? cAll.get(k) : v; console.log(`  ${k.padEnd(28)} ${String(v.n).padStart(4)} ${v.sum.toFixed(0).padStart(6)}${before ? ` -> ${String(a ? a.n : 0).padStart(4)} ${(a ? a.sum : 0).toFixed(0).padStart(6)}` : ''}`); }

// ---------------------------------------------------------------- the scorecard
const html = opt('--html');
if (html) {
  const data = { dims: Object.fromEntries(DIMS.map(k => [k, { label: T.dims[k].label, unit: T.dims[k].unit, what: T.dims[k].what }])),
    after: now, before, styles: T.styles, wavs: (opt('--wavs') || '').split(',').filter(Boolean), dir, beforeDir: opt('--before') || '',
    worst: worstNames, causesWorst: { before: cB.map(([k, v]) => [k, v.n, Math.round(v.sum)]), after: [...cA].map(([k, v]) => [k, v.n, Math.round(v.sum)]) },
    causeFix: Object.fromEntries(Object.entries(T.causes).map(([k, v]) => [k, v.fix])) };
  const wavList = data.wavs.map(d => fs.existsSync(d) ? fs.readdirSync(d).filter(f => f.endsWith('.wav')).sort().map(f => path.join(d, f)) : []).flat();
  data.wavFiles = wavList;
  fs.writeFileSync(html, page(data));
  console.log('\n' + html);
}
function page(data) {
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>STELLATE 88: the genre evaluation</title>
<style>
body{font:14px/1.45 -apple-system,system-ui,sans-serif;margin:24px auto;max-width:1400px;padding:0 16px;color:#1d1d1f;background:#fafaf8}
h1{font-size:22px;margin:0 0 4px}h2{font-size:17px;margin:28px 0 8px}h3{font-size:15px;margin:22px 0 6px}
p,li{max-width:900px}code{font-size:12px}
table{border-collapse:collapse;font-size:12px;margin:4px 0 12px;background:#fff}
th,td{padding:3px 6px;border-bottom:1px solid #e4e4e0;text-align:right;white-space:nowrap}
th{cursor:pointer;background:#f0f0ec;position:sticky;top:0;font-weight:600}th:hover{background:#e2e2dc}
td:first-child,th:first-child,td.l{text-align:left}
td.ok{color:#2b7a3d}td.m1{background:#fff1d6}td.m2{background:#ffd9b3}td.m3{background:#ffb8a8}
.sc{font-weight:600}.small{color:#666;font-size:12px}.ctl{margin:8px 0}button{font:inherit;padding:3px 10px;margin-right:6px}
</style></head><body>
<h1>STELLATE 88: the genre evaluation</h1>
<p class="small">Each genre's BAND song (seeds 7 and 11), as BUILD makes and SMART MIXes it, rendered for 40 seconds from its first section after the intro and measured by <code>build/s88genreeval</code>. The targets are in <code>tools/genre_targets.json</code>, keyed on the genre's style (<code>B.styleOf</code>). A cell shows the measured value; its colour shows how far outside the target range it falls, in units of the dimension's scale: none, 1 to 2, 2 to 4, over 4. SCORE is 100 &times; e<sup>-distance/2</sup>, and the distance is the RMS of the misses. Click a heading to sort.</p>
<p class="small">Renders: after <code>${esc(data.dir)}</code>${data.beforeDir ? `, before <code>${esc(data.beforeDir)}</code>` : ''}.</p>
<h2>Listen</h2><ul id="wavs"></ul>
<h2>The worst 40, before and after</h2><div id="worst"></div>
<h2>Root causes over the worst 40</h2><div id="causes"></div>
<h2>Every genre</h2>
<div class="ctl">Group by <button data-g="family">FAMILY</button><button data-g="style">STYLE</button> &nbsp; Show <button data-v="after">AFTER</button><button data-v="before">BEFORE</button> <span class="small">(a family is the genre row's template lineage; a style is how its records sound, and what the targets key on)</span></div>
<div id="tables"></div>
<h2>The dimensions</h2><table id="dims"></table>
<script>
const D = ${JSON.stringify(data)};
const $ = s => document.querySelector(s);
const keys = Object.keys(D.dims);
const f = (k, v) => v == null || !isFinite(v) ? '' : (k === 'centroid' || k === 'f0') ? Math.round(v) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2);
const cls = m => m == null ? '' : Math.abs(m) < 1e-9 ? 'ok' : Math.abs(m) < 2 ? 'm1' : Math.abs(m) < 4 ? 'm2' : 'm3';
let group = 'family', view = 'after';
function table(rows, id) {
  const head = '<tr><th>GENRE</th><th>' + (group === 'style' ? 'FAMILY' : 'STYLE') + '</th><th>SCORE</th><th>DIST</th>' + keys.map(k => '<th title="' + D.dims[k].what.replace(/"/g, '') + '">' + D.dims[k].label + '</th>').join('') + '</tr>';
  const body = rows.map(r => '<tr><td>' + r.name + '</td><td class="l">' + (group === 'style' ? r.family : r.style) + '</td><td class="sc">' + r.score + '</td><td>' + r.dist.toFixed(2) + '</td>' +
    keys.map(k => '<td class="' + cls(r.misses[k]) + '" data-v="' + (r.vals[k] == null ? '' : r.vals[k]) + '" title="' + (r.misses[k] != null ? 'miss ' + r.misses[k].toFixed(2) : 'no target') + '">' + f(k, r.vals[k]) + '</td>').join('') + '</tr>').join('');
  return '<table id="' + id + '">' + head + body + '</table>';
}
function sortable(t) {
  t.querySelectorAll('th').forEach((th, c) => th.onclick = () => {
    const rows = [...t.querySelectorAll('tr')].slice(1), num = c >= 2, dir = th.dataset.d = th.dataset.d === '1' ? '-1' : '1';
    rows.sort((a, b) => { const x = a.children[c], y = b.children[c]; const p = num ? parseFloat(x.dataset.v ?? x.textContent) : x.textContent, q = num ? parseFloat(y.dataset.v ?? y.textContent) : y.textContent;
      return (num ? ((isNaN(p) ? -1e9 : p) - (isNaN(q) ? -1e9 : q)) : String(p).localeCompare(String(q))) * dir; });
    rows.forEach(r => t.appendChild(r));
  });
}
function render() {
  const S = view === 'before' && D.before ? D.before : D.after, groups = {};
  Object.values(S).forEach(r => { const g = r[group] || '?'; (groups[g] = groups[g] || []).push(r); });
  $('#tables').innerHTML = Object.keys(groups).sort().map((g, i) => {
    const rows = groups[g].sort((a, b) => b.dist - a.dist), note = group === 'style' && D.styles[g] ? ' <span class="small">' + D.styles[g].note + '</span>' : '';
    return '<h3>' + g + ' (' + rows.length + ', mean score ' + Math.round(rows.reduce((s, r) => s + r.score, 0) / rows.length) + ')' + note + '</h3>' + table(rows, 't' + i);
  }).join('');
  document.querySelectorAll('#tables table').forEach(sortable);
}
document.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { group = b.dataset.g; render(); });
document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { view = b.dataset.v; render(); });
render();
$('#wavs').innerHTML = D.wavFiles.map(p => '<li><code>' + p + '</code></li>').join('') || '<li>none rendered</li>';
const W = D.worst.map(n => { const a = D.after[n], b = D.before ? D.before[n] : null;
  const ms = Object.entries((b || a).misses).filter(([, m]) => Math.abs(m) >= 1).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1]));
  return '<tr><td>' + n + '</td><td class="l">' + a.style + '</td><td>' + (b ? b.score : '') + '</td><td class="sc">' + a.score + '</td><td class="l">' +
    ms.map(([k, m]) => D.dims[k].label + ' ' + (b ? f(k, b.vals[k]) + ' &rarr; ' : '') + f(k, a.vals[k]) + ' (' + (m > 0 ? '+' : '') + m.toFixed(1) + (a.misses[k] != null && b ? ' &rarr; ' + a.misses[k].toFixed(1) : '') + ')').join('; ') + '</td></tr>'; }).join('');
$('#worst').innerHTML = '<table id="tw"><tr><th>GENRE</th><th>STYLE</th><th>BEFORE</th><th>AFTER</th><th>MISSES (value before &rarr; after, miss in scale units)</th></tr>' + W + '</table>';
sortable($('#tw'));
const ca = Object.fromEntries(D.causesWorst.after.map(x => [x[0], x]));
$('#causes').innerHTML = '<table><tr><th>CAUSE</th><th>MISSES BEFORE</th><th>SIZE BEFORE</th><th>MISSES AFTER</th><th>SIZE AFTER</th><th>WHO FIXES IT</th></tr>' +
  D.causesWorst.before.map(([k, n, s]) => '<tr><td>' + k + '</td><td>' + n + '</td><td>' + s + '</td><td>' + (ca[k] ? ca[k][1] : 0) + '</td><td>' + (ca[k] ? ca[k][2] : 0) + '</td><td class="l">' + (D.causeFix[k] || '') + '</td></tr>').join('') + '</table>';
$('#dims').innerHTML = '<tr><th>DIMENSION</th><th>UNIT</th><th>WHAT</th></tr>' + keys.map(k => '<tr><td>' + D.dims[k].label + '</td><td>' + D.dims[k].unit + '</td><td class="l" style="white-space:normal">' + D.dims[k].what + '</td></tr>').join('');
</script></body></html>
`;
}
