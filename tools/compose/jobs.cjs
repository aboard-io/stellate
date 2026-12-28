// JOBS PLAYED ON THE PAGE'S OWN CONTROLS (page.cjs), AND WHAT THEY COST. A job is what somebody wants, the way a hand goes to it
// today, and a check that says what is still missing. Each is played at a desk and on a phone.
//   { id, asks, way: [[what is wanted next, async (p, phone) => ...], ...], lacks: (song, first, p) => [what is missing, ...] }
// The numbers: motions of the hand; how far it goes, in thousands of px; scrolls; views opened to get there (a tab of the dock, another
// track, the finder); menus opened; letters typed; what was refused; motions that did nothing; steps that the page has no way for; and
// the steps where help had something to offer next.
//   LOG=1 prints every motion. JOB=duck plays one job.
'use strict';
const { spawn } = require('child_process'), { availableParallelism } = require('os');
const { page } = require('./page.cjs'), say = t => process.stdout.write(t + '\n');

/** eight tracks of eight bars that somebody has just finished writing: every fader where it stood, nothing panned, nothing in a room */
async function band(b) {
  const { C } = b, O = window.S88Ops, names = ['DRUMS', 'BASS', 'KEYS', 'PAD', 'PERC', 'LEAD', 'VOICE', 'TEXTURE'];
  await C.run('song.init');
  for (const [t, id] of [[0, 'kits:boom-kit'], [1, 'patches:acid-bass'], [3, 'patches:saw-lead'], [5, 'patches:square-lead'], [6, 'patches:vowel-pad']]) {
    const r = await C.run('library.use', { id, t }); if (!r.ok) throw Error(r.why);
  }
  const s = JSON.parse(JSON.stringify(b.M.song)), n = (s, n, l, v = 100) => ({ s, n, l, v });
  const PLAYS = [[n(0, 0, 1), n(4, 1, 1), n(8, 0, 1), n(12, 1, 1), n(2, 3, 1, 70), n(6, 3, 1, 70), n(10, 3, 1, 70), n(14, 3, 1, 70)], [n(0, 36, 6), n(8, 36, 4), n(12, 39, 4)], [n(0, 60, 4), n(0, 63, 4), n(0, 67, 4)],
    [n(0, 48, 16, 80), n(0, 55, 16, 80), n(0, 63, 16, 80)], [n(3, 0, 1, 60), n(11, 1, 1, 60)], [n(4, 72, 4), n(8, 75, 8)], [n(0, 67, 8), n(8, 70, 8)], [n(0, 84, 16, 50)]];
  s.tracks.forEach((tr, t) => { tr.name = names[t]; tr.patterns[0].notes = PLAYS[t]; });
  s.name = 'REHEARSAL'; s.sections = [{ scene: 's1', bars: 8 }]; 
  // (three buses with an effect each, as many songs have them)
  await C.run('song.load', { song: s, fresh: true });
  for (const type of ['DELAYLAB', 'MODLAB', 'VERBLAB']) { const r = await C.run('bus.add', { type }); if (!r.ok) throw Error(r.why); }
  await C.run('song.load', { song: JSON.parse(JSON.stringify(b.M.song)), fresh: true });
}

/** one job, once */
async function play(job, phone) {
  const p = await page({ phone, song: job.song || band }), first = JSON.parse(JSON.stringify(p.S())), hand = p.C.hand, A = window.S88App;
  const cost = { motions: 0, travel: 0, scrolls: 0, views: 0, menus: 0, letters: 0, refused: 0, nothing: 0, 'no way': 0, offered: 0 }, stuck = [];
  // (a view that opens and a menu are seen as they come)
  let view = p.view(), shown = null;
  const watch = p.watch = () => { const v = p.view(); if (v !== view) { ++cost.views; view = v; } const m = p.g.root.querySelectorAll('.pl-pop').at(-1) || null; if (m && m !== shown) ++cost.menus; shown = m; };
  const from = hand.log.length;
  for (const [want, does] of job.way) {
    const at = hand.log.length;
    try { await does(p, phone, A); } catch (e) { stuck.push(`${want}: ${e.message}`); ++cost['no way']; if (process.env.TRACE) say(e.stack); }
    if (process.env.LOG) { say(`   ${want}`); for (const m of hand.log.slice(at)) say(`      ${m.hand} ${m.on} ${Math.round(m.travel || 0)} ${(m.did || []).join(' ')}${m.ok === false ? ' NO: ' + m.why : ''}`); }
    if (p.C.help.next({ most: 3 }).length) ++cost.offered;
  }
  const log = hand.log.slice(from); cost.motions = log.length; cost.letters = p.letters;
  cost.travel = Math.round(log.reduce((n, m) => n + (m.travel || 0), 0) / 100) / 10; cost.scrolls = log.filter(m => m.hand === 'scroll').length;
  cost.refused = log.filter(m => m.ok === false).length ; cost.nothing = log.filter(m => m.hand !== 'scroll' && m.idle).length;
  const lacks = job.lacks(p.S(), first, p, A).filter(Boolean);
  return { cost, lacks, stuck, motions: log, steps: job.way.length, faults: p.faults };
}
/** the command line of a player: each job at a desk and on a phone, as many at once as there are cores */
async function rehearse(jobs) {
  const [, , id, where] = process.argv;
  if (where) { const r = await play(jobs.find(q => q.id === id), where === 'phone'); return say(JSON.stringify({ ...r, motions: 0 })); }
  const asked = jobs.filter(q => process.env.JOB ? process.env.JOB === q.id : !q.held || process.argv.includes('--held')), all = { motions: 0, views: 0, menus: 0, 'no way': 0, refused: 0, done: 0 };
  const todo = asked.flatMap(job => ['desk', 'phone'].map(at => ({ job, at, out: '' }))), wait = [...todo];
  const one = async () => {
    for (let q; (q = wait.shift());) await new Promise(done => {
      const c = spawn(process.execPath, [process.argv[1], q.job.id, q.at], { stdio: ['ignore', 'pipe', 'inherit'] });
      c.stdout.on('data', d => { q.out += d; }); c.on('close', done);
    });
  };
  await Promise.all(Array.from({ length: +process.env.JOBS || availableParallelism() }, one));
  for (const { job, at, out } of todo) {
    if (at === 'desk') say(`${job.id}: ${job.asks}`);
    const lines = out.trim().split('\n'), told = lines.findLastIndex(l => l.startsWith('{"cost"')); if (told < 0) throw Error(`${job.id}, ${at}: it did not end\n${out.slice(-600)}`); const r = JSON.parse(lines.splice(told, 1)[0]);
    for (const l of lines) say(l);
    say(`  ${at.padEnd(5)} ${r.lacks.length ? 'NOT DONE' : 'done'}  ${Object.entries(r.cost).map(([k, v]) => `${k} ${v}`).join(', ')} (of ${r.steps} steps)`);
    for (const [name, l] of [['lacks', r.lacks], ['no way', r.stuck], ['fault', r.faults]]) for (const x of l) say(`    ${at} ${name}: ${x}`);
    for (const k of ['motions', 'views', 'menus', 'no way', 'refused']) all[k] += r.cost[k];
    if (!r.lacks.length) ++all.done;
  }
  say(`all: ${Object.entries(all).map(([k, v]) => `${k} ${v}`).join(', ')} of ${todo.length}`);
}
module.exports = { band, play, rehearse };
