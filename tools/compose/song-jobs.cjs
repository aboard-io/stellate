// What the two rehearsals of the song view begin from, and how they are weighed: an eight-bar loop, what plays in each part, and
// the time a hand takes. Used by arrange.cjs, automation.cjs and song-guest.cjs.
'use strict';
const { songDesk } = require('./song-desk.cjs');
const LETTERS = 'DBKL', every = (n, f) => Array.from({ length: n }, (_, i) => f(i));
/** eight bars that go round: drums, a bass, chords and a tune on top */
function loop(s) {
  const put = (t, len, notes) => Object.assign(s.tracks[t].patterns[0], { len, notes: notes.map(([at, n, l = 1, v = 100]) => ({ s: at, n, l, v })) });
  put(0, 16, [[0, 0], [4, 2], [8, 0], [12, 2], ...every(8, i => [i * 2, 6, 1, 70])]);
  put(1, 32, every(8, i => [i * 4, [45, 45, 41, 43][i >> 1], 3]));
  put(2, 64, every(4, i => i).flatMap(i => [57, 60, 64].map(n => [i * 16, n + [0, -4, 3, -2][i], 16, 80])));
  put(3, 128, every(16, i => [i * 8, [76, 74, 72, 71][i % 4] + (i > 7 ? 2 : 0), 6]));
  Object.assign(s.sections[0], { bars: 8 });
  Object.assign(s.scenes[0], { name: 'LOOP' });
  return s;
}
async function onLoop(o) {
  const d = await songDesk(o);
  d.exec = (id, args) => d.C.exec(id, args, { confirmed: true });
  d.C.exec('song.load', { song: loop(d.page.blankSong()), fresh: true });
  Object.assign(d.U, { k: 0, t: 0, mark: null, from: 0, zoom: 1 });
  d.page.paint?.();
  d.pause(); d.redraw();
  d.hand.clear();
  return d;
}
const E = () => window.S88Edits;
/** which tracks are heard in a bar, by their letters: a clip with a note in it lies there */
const heard = (d, bar) => LETTERS.split('').filter((_, t) => d.clip({ t, bar: bar + 0.5 }) && soundsIn(d.song(), t, bar)).join('');
function soundsIn(s, t, bar) {
  const c = window.S88Cells.at(s, t, bar + 0.5);
  return !!c && c.list.some(q => q.pat.notes.length > 0);
}
/** the song as its parts: a name, the bars, and what plays in them. A part that changes inside says each run of bars */
const parts = d => d.song().sections.map((q, k) => {
  const from = E().sectionStart(d.song(), k), long = q.bars * (q.repeat || 1), runs = [];
  for (let b = 0; b < long; ++b) { const w = heard(d, from + b) || '-'; if (runs.at(-1)?.w === w) ++runs.at(-1).n; else runs.push({ w, n: 1 }); }
  return { name: d.page.secName(k).toUpperCase(), bars: long, plays: runs.length === 1 ? runs[0].w : runs.map(r => r.w + r.n).join(' '), into: q.transition?.mode || '' };
});
/** is the song that? What is not as it was asked, in words. A name counts by its first word: VERSE 2 is a verse */
function missing(d, want) {
  const is = parts(d), out = [];
  if (is.length !== want.length) out.push(`${is.length} parts, not ${want.length}: ${is.map(q => q.name).join(', ')}`);
  want.forEach(([name, bars, plays, into], i) => {
    const q = is[i]; if (!q) return;
    if (name && q.name.split(' ')[0] !== name) out.push(`part ${i + 1} is ${q.name}, not ${name}`);
    if (q.bars !== bars) out.push(`${name} ${i + 1} is ${q.bars} bars, not ${bars}`);
    if (q.plays !== plays) out.push(`${name} ${i + 1} plays ${q.plays}, not ${plays}`);
    if (into && !into.split('|').includes(q.into)) out.push(`nothing leads out of ${name} ${i + 1}`);
  });
  return out;
}
/** seconds: a thing found, a thing pressed again, the way there, a drag held, a key, a letter */
function seconds(log) {
  let last = '', sum = 0;
  for (const m of log) {
    if (m.hand === 'type') sum += 0.4 + 0.2 * String(m.by).length;
    else if (m.hand === 'key') sum += 0.28;
    else sum += (m.on === last ? 0.4 : 1.2) + 0.12 * Math.log2(m.travel / 14 + 1) + (m.hand === 'drag' ? 0.3 : 0);
    last = m.on;
  }
  return Math.round(sum);
}
/** the numbers of one job, on one line */
function told(d, name, want) {
  const f = d.weigh(), n = d.hand.log.filter(m => m.hand === 'type').length, menus = d.hand.log.filter(m => /^menu > /.test(m.on)).length;
  return `${name.padEnd(26)}${want.length ? 'NOT DONE' : 'done    '} motions ${String(f.motions).padStart(3)}  menus ${String(menus).padStart(2)}  typed ${n}  switches ${String(f.between).padStart(3)}  scrolls ${String(f.scrolls).padStart(2)}  idle ${String(f.idle).padStart(2)}  refused ${f.refused}  travel ${String(f.travel).padStart(5)}  ${String(seconds(d.hand.log)).padStart(3)} s${want.map(w => '\n    ' + w).join('')}`;
}
/** each job on a table and on a phone, all at once. VERBOSE=1: every motion, and what came of it @param {[string, (d: any) => [string, () => string[]][]][]} jobs */
async function rehearse(jobs, file) {
  const { WIDE, JOB, ALONE } = process.env, wides = WIDE ? [+WIDE] : [1440, 390], picked = jobs.filter(([name]) => !JOB || name.includes(JOB));
  if (!ALONE) { // (each in a node of its own, and what they say in the order of the jobs)
    const { execFile } = require('node:child_process');
    const all = wides.map(wide => picked.map(([JOB]) => new Promise((done, no) => execFile(process.execPath, [file], { env: { ...process.env, ALONE: '1', WIDE: String(wide), JOB }, maxBuffer: 1e8 }, (e, out, err) => (e ? no(Error(err)) : done(out))))));
    for (const [i, l] of all.entries()) { console.log(wides[i] === 1440 ? '1440 by 900, a mouse' : '390 by 844, a finger'); for (const p of l) process.stdout.write(await p); }
    return;
  }
  for (const [name, job] of picked) {
    const d = await onLoop({ wide: wides[0] });
    for (const [step, f] of job(d)) {
      d.hand.clear();
      let want; try { want = f(); } catch (e) { want = ['it broke: ' + e.message]; if (process.env.VERBOSE) console.log(e.stack); }
      console.log('  ' + told(d, step ? '  ' + step : name, want));
      if (process.env.VERBOSE) for (const m of d.hand.log) console.log(`      ${m.hand} ${m.on} ${JSON.stringify(m.at ?? m.by ?? '')} ${m.to ? '> ' + JSON.stringify(m.to) : ''} ${m.keys ? JSON.stringify(m.keys) : ''} ${m.travel} [${(m.did || []).join(' ')}] ${m.ok ? '' : m.why}`);
    }
    if (process.env.VERBOSE && d.said.length) console.log('    said: ' + d.said.join(' | '));
  }
}
module.exports = { E, loop, missing, onLoop, parts, rehearse, seconds, told };
