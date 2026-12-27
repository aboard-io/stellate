// SOMEBODY AT THE NOTE EDITOR. They have a piece in their head and a hand that is not perfect: it misses a row now and then, and a key
// is misread. They play back what they wrote, hear most of what is wrong and mend it. At first they know the pencil, the eraser and the
// tracks; a shorter way they learn only when the app offers it, and only when they notice. So what is weighed is the editor and its help.
//   node tools/compose/person.cjs            eight people, with the help's offers and without
//   SEED=3 HELP=1 LOG=1 node tools/compose/person.cjs   one of them, motion by motion
'use strict';
const { spawn } = require('child_process');
const { desk } = require('./desk.cjs'), { PIECE, numbers } = require('./session.cjs');
const random = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const HAND = { shake: 3.6, misread: 0.03, hears: 0.9, notices: 0.5 }; // (px from the middle of a row of 15; of the notes; of the wrong notes; of the offers)

async function person(seed, help) {
  const d = await desk(), { P, C, M, song, hand } = d, r = random(seed), wide = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  const knows = new Set(), key = n => [n.s, n.n, n.l].join(), took = [], learnt = []; let heard = 0, wrongs = 0;
  const now = () => d.pat().notes, inside = (l, a, b) => l.filter(n => n.s >= a * 12 && n.s < b * 12);
  const of = part => PIECE[part].flatMap((_, k) => numbers(P, [PIECE[part][k]], k * 12));
  /** the row that is really pressed for the one that was meant */
  const aim = n => { const off = Math.round(wide() * HAND.shake / 15) + (r() < HAND.misread ? (r() < 0.5 ? 1 : -1) : 0); if (off) ++wrongs; return n + off; };
  /** what the app offers now is looked at: a way is learnt, and a figure is let run on when it goes where the piece does */
  function look(want, a, b) {
    if (!help) return;
    for (const [i, h] of C.help.next({ most: 3 }).entries()) {
      if (h.command === 'pointer.show') { if (!knows.has(h.args.way) && r() < HAND.notices) { d.press('Offer', 120 + i * 300, 440, () => d.run(h.command, h.args)); knows.add(h.args.way); learnt.push(h.args.way); } continue; }
      if (h.command !== 'score.copy' || r() > HAND.notices) continue;
      const good = () => { const has = inside(now(), a, b), w = inside(want, a, b); return w.filter(x => has.some(y => key(x) === key(y))).length; }, was = good();
      d.press('Offer', 120 + i * 300, 440, () => d.run(h.command, h.args));
      if (good() > was) { took.push(`${h.args.bars}>${h.args.to}`); return true; }
      d.key('cmd+z', 'edit.undo');
    }
    return false;
  }
  const add = (n, l = n.l) => { d.tool('roll.draw'); d.note(n.s, aim(n.n), l); };
  const out = n => { if (knows.has('twice')) { hand.reach('notes', n); hand.press('notes', { s: n.s, n: n.n }); if (now().some(x => key(x) === key(n))) hand.press('notes', { s: n.s, n: n.n }); } else { d.tool('roll.eraser'); hand.reach('notes', n); hand.press('notes', { s: n.s, n: n.n }); } };
  /** two bars, as they come */
  function phrase(want, a, b) {
    const w = inside(want, a, b);
    for (let i = 0; i < w.length; ++i) {
      if (now().some(x => key(x) === key(w[i]))) continue;
      let j = i + 1; const way = w[j] && Math.sign(w[j].n - w[i].n);
      while (way && w[j] && w[j].l === w[i].l && w[j].s === w[j - 1].s + w[i].l && Math.sign(w[j].n - w[j - 1].n) === way && Math.abs(w[j].n - w[j - 1].n) < 3 && M.inScale(w[j].n, song())) ++j;
      if (knows.has('run') && j - i > 2 && w[i].l === d.U.len && M.inScale(w[i].n, song())) {
        const mid = q => ({ s: q.s + q.l / 2 - 0.5, n: q.n }), run = w.slice(i, j);
        d.tool('roll.draw'); for (const q of [run[0], run.at(-1)]) hand.reach('notes', mid(q));
        hand.drag('notes', { s: w[i].s, n: w[i].n }, mid(run.at(-1)), { shift: true }, run.slice(1, -1).map(mid)); i = j - 1;
      } else add(w[i]);
      if (look(want, a, b)) break;
    }
  }
  /** it is played, and what is heard to be wrong is mended, until it sounds right */
  function check(want, a, b) {
    for (let round = 0; round < 6; ++round) {
      if (process.env.OLD) { d.key('space', 'transport.play'); d.key('space', 'transport.stop'); } else d.key('alt+space', 'score.hear'); heard += b - a;
      const w = inside(want, a, b), over = inside(now(), a, b).filter(n => !w.some(x => key(x) === key(n))), miss = w.filter(n => !now().some(x => key(x) === key(n)));
      if (!over.length && !miss.length) return;
      for (const n of over) {
        if (r() > HAND.hears || !now().some(x => key(x) === key(n))) continue;
        const to = miss.find(m => m.s === n.s && m.l === n.l && !now().some(x => key(x) === key(m)));
        if (to && knows.has('move')) { for (const q of [n, to]) hand.reach('notes', q); if (d.sel().length > 1) hand.press('notes', { s: n.s, n: n.n }); hand.drag('notes', { s: n.s, n: n.n }, { s: n.s, n: aim(to.n) }, M.inScale(to.n, song()) ? undefined : { own: true }); }
        else { out(n); if (to) add(to); }
        look(want, a, b);
      }
      for (const n of w) if (!now().some(x => key(x) === key(n)) && !now().some(x => x.s === n.s && inside(now(), a, b).filter(y => y.s === n.s).length >= w.filter(y => y.s === n.s).length)) add(n);
    }
  }
  const change = (k, t) => { if (d.U.k === k && knows.has('hands')) d.hand2(t ? 'left' : 'right'); else d.go(k, t); look([], 0, 0); };
  d.press('New piece', 20, 8); d.press('Metre 3/4', 60, 90); d.press('Key G', 60, 130);
  d.press('Begin', 60, 220, () => d.run('score.begin', { meter: '3/4', key: 'G', bars: 8, name: 'MINUET' }));
  for (let i = 0; i < 200 && song().name !== 'MINUET'; ++i) await d.H.tick(5);
  d.U.k = 0; d.U.t = 0; d.run('track.select', { t: 0 });
  const write = part => { const want = of(part); for (let a = 0; a < 8; a += 2) { phrase(want, a, a + 2); check(want, a, a + 2); } };
  write('tune'); change(0, 1); write('bass');
  for (const k of [1, 2]) d.menu('Part ' + k, 'Copy as its own', [['section.own', { k: k - 1 }]], 200 + k * 160, 90);
  const clean = () => { if (now().length) { d.key('cmd+a', 'sel.all'); d.key('delete', 'sel.delete'); } };
  d.go(1, 0); clean(); write('tune2'); d.go(2, 0); clean(); write('tune3'); change(2, 1); clean(); write('bass3');
  const left = [[0, ['tune', 'tune2', 'tune3']], [1, ['bass', 'bass', 'bass3']]].reduce((v, [q, l]) => v + l.reduce((u, part, k) => { const has = song().tracks[q].patterns[song().scenes[k].pats[q]].notes.map(key), want = of(part).map(key); return u + want.filter(x => !has.includes(x)).length + has.filter(x => !want.includes(x)).length; }, 0), 0);
  // about how long it takes: a look and a thought where the hand goes somewhere else, the way there (Fitts), and the listening
  const f = hand.friction(); let time = heard * 3 * 60 / 100, was = '';
  for (const m of hand.log) { time += (m.on === was ? 0.4 : 1.2) + 0.12 * Math.log2(m.travel / 14 + 1) + (m.hand === 'drag' ? 0.3 : 0); was = m.on; }
  if (process.env.LOG) for (const l of hand.log) process.stderr.write([(l.ok ? l.did.length ? '•' : ' ' : '✗'), l.hand, l.on, JSON.stringify(l.at ?? l.by ?? ''), l.to ? '→ ' + JSON.stringify(l.to) : '', l.keys ? Object.keys(l.keys).join('+') : '', l.did.join(' '), l.why || ''].join(' ') + '\n');
  return { seed, help, motions: f.motions, idle: f.idle, scrolls: f.scrolls, between: f.between, slips: wrongs, minutes: Math.round(time / 6) / 10, left, learnt, took };
}
if (process.env.SEED) person(+process.env.SEED, process.env.HELP === '1').then(q => { process.stdout.write(JSON.stringify(q) + '\n'); process.exit(0); }, e => { process.stdout.write('ERR ' + e.stack + '\n'); process.exit(1); });
else (async () => {
  // (the page's own files are read too: what cannot be parsed there is not seen by the desk)
  const { execFileSync } = require('child_process'), path = require('path'), root = path.join(__dirname, '../..');
  for (const f of execFileSync('git', ['diff', '--diff-filter=d', '--name-only', 'HEAD', '--', 'ui/*.js'], { cwd: root }).toString().split('\n').filter(Boolean)) try { execFileSync(process.execPath, ['--check', path.join(root, f)], { stdio: 'pipe' }); } catch (e) { console.log('THE PAGE WOULD NOT START: ' + String(e.stderr).split('\n').slice(0, 5).join(' ')); }
  const jobs = [1, 2, 3, 4, 5, 6, 7, 8].flatMap(s => [0, 1].map(h => [s, h])), out = [], from = Date.now();
  await Promise.all([0, 1, 2, 3].map(async () => { for (let j; (j = jobs.shift());) out.push(await new Promise(f => { const p = spawn(process.execPath, [__filename], { env: { ...process.env, SEED: j[0], HELP: j[1] } }); let s = ''; p.stdout.on('data', x => { s += x; }); p.on('close', () => { const l = s.trim().split('\n').findLast(x => x[0] === '{'); f(l ? JSON.parse(l) : { bad: s.slice(-600) }); }); })); }));
  for (const q of out.filter(x => x.bad)) console.log(q.bad);
  const mean = (l, k) => Math.round(l.reduce((v, x) => v + x[k], 0) / l.length * 10) / 10;
  for (const h of [false, true]) { const l = out.filter(x => x.help === h); if (l.length) console.log(h ? 'with the offers   ' : 'without the offers', ...['motions', 'between', 'scrolls', 'idle', 'slips', 'minutes', 'left'].map(k => `${k} ${mean(l, k)}`)); }
  for (const q of out.filter(x => x.help).sort((a, b) => a.seed - b.seed)) console.log(' ', q.seed, q.motions, 'learnt', q.learnt.join(' ') || 'nothing', '| let run on', q.took.join(' ') || 'nothing');
  console.log(((Date.now() - from) / 1000).toFixed(1) + ' s');
})();
