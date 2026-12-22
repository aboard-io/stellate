// node tools/genre-seeds.js [GENRE ...] > docs/GENRE-SEEDS.tsv
// Only aggregate numbers leave the audit. No mixes or generated songs saved.
'use strict';
const { check } = require('./idiom_check.js');
const band = require('../ui/stellate.js');
const seeds = [1, 2, 7, 8, 87, 88, 9998, 9999];
const dimensions = ['drums', 'rhythm', 'bass', 'lead', 'shape', 'harmony', 'texture'];
const pct = (n, total) => !total ? '' : (n && n * 2000 < total ? '<0.1' : +(100 * n / total).toFixed(1));
// These are literal probes, not tests of whether a piece is "authentic".
// Read a monophonic outline from the highest attack in each pitched part.
function outline(s, m) {
  const bars = band.flatten(s, s.band.members[m]), steps = band.pulse(s.band.meter).steps;
  const top = new Map();
  bars.forEach((events, bar) => events.forEach(x => {
    const t = bar * steps + x.s;
    top.set(t, Math.max(top.get(t) ?? -1, x.n));
  }));
  return [...top].sort(([a], [b]) => a - b);
}
function period(xs) {
  // Require at least two full cycles, allow a partial last cycle.
  for (let k = 1; k * 2 <= xs.length; ++k)
    if (xs.every((v, i) => v === xs[i % k])) return k;
  return null;
}
function intervals(line) {
  return line.slice(1).map(([, n], i) => n - line[i][1]);
}
function probe(s) {
  const name = s.band.genre;
  if (name === 'PIANO SONATA') {
    const roles = new Set(s.band.form.map(f => f.role));
    return 'Section roles ' + [...roles].join('/') + ', explicit key lift ' + (s.band.lift ? 'yes' : 'no');
  }
  if (name === 'SERIAL') {
    const pcs = outline(s, 3).map(([, n]) => n % 12);
    let longest = 0;
    for (let i = 0; i < pcs.length; i++) {
      const seen = new Set();
      for (let j = i; j < pcs.length && !seen.has(pcs[j]); ++j) seen.add(pcs[j]);
      longest = Math.max(longest, seen.size);
    }
    return 'Longest lead run without a repeated pitch class ' + longest;
  }
  if (name === 'ISORHYTHM') {
    const bass = outline(s, 1);
    const color = period(bass.map(([, n]) => n % 12));
    const talea = period(bass.slice(1).map(([t], i) => t - bass[i][0]));
    return 'Exact bass periods in attacks, pitch ' + (color || 'none') + ', spacing ' + (talea || 'none');
  }
  if (name === 'FUGUE') {
    const lines = [1, 2, 3].map(m => outline(s, m)).filter(l => l.length >= 6).sort((a,b) => a[0][0] - b[0][0]);
    if (!lines.length) return 'No six-note outline';
    const subject = intervals(lines[0].slice(0, 6));
    const answers = lines.slice(1).filter(l => {
      const iv = intervals(l);
      return iv.some((_, i) => l[i][0] > lines[0][0][0] && subject.every((d, k) => d === iv[i+k]));
    });
    return 'Other parts echoing the opening five intervals later ' + answers.length;
  }
  if (name === 'COUNTERPOINT') {
    const low = new Set(outline(s, 1).map(([t]) => t)), high = outline(s, 3);
    return 'Lead attacks coinciding with bass ' + pct(high.filter(([t]) => low.has(t)).length, high.length) + '%';
  }
  return '';
}
const row = cells => console.log(cells.join('\t'));
const names = process.argv.slice(2).map(s => s.toUpperCase());
row(['Genre', 'Group', 'Practice', 'Forms', 'Pairs', ...dimensions.map(d => d + ' %'), 'Shape bars compared', 'Shared lead themes', 'Specific checks', 'Missed seeds', 'Review', 'Technique probe at seed 7']);
const all = band.genres().map(r => band.genre(r.name));
const leads = new Map();
for (const g of all) leads.set(g.themes[2], (leads.get(g.themes[2]) || 0) + 1);
for (const name of names.length ? names : all.map(g => g.name).sort()) {
  const g = band.genre(name);
  if (!g) throw Error('Unknown genre ' + name);
  let observation = '';
  const profiles = [], issues = new Set(), missed = [], covered = new Set();
  for (const seed of seeds) {
    const s = band.build(null, { genre: name, seed });
    if (seed === 7) observation = probe(s);
    const { families, failed } = check(band.build(null, { genre: name, seed, dials: { bends: 0 } }));   // (a bend starts between the notes of the scale)
    for (const family of families) if (family !== 'changes') covered.add(family);
    if (failed.length) missed.push(seed);
    for (const reason of failed) issues.add(reason);
    profiles.push(band.seedProfile(s));
  }
  const pairs = profiles.flatMap((a, i) => profiles.slice(i + 1).map(b => band.seedDifference(a, b))).filter(Boolean);
  const total = key => pairs.reduce((n, d) => n + d[key].compared, 0);
  const rates = dimensions.map(key => pct(pairs.reduce((n, d) => n + d[key].changed, 0), total(key)));
  row([name, g.tradition, g.practice || '', new Set(profiles.map(p => p.form)).size,
    pairs.length, ...rates, total('shape'), band.isChant(name) ? '' : leads.get(g.themes[2]) - 1,
    [...covered].join(', '), missed.join(', '), [...issues].join(' | '), observation || '—']);
}
