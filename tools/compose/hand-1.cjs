// THE MINUET BY HAND, THE SECOND WAY: both hands on one grid, a figure drawn once and carried along with Alt, and what the graph
// offers taken with a press. The same notes are wanted as in hand-0.cjs. node tools/compose/hand-1.cjs [--log]
'use strict';
const { desk } = require('./desk.cjs'), { PIECE, numbers } = require('./session.cjs');
desk().then(async d => {
  const { P, M, song, hand } = d, of = part => PIECE[part].flatMap((_, k) => numbers(P, [PIECE[part][k]], k * 12)), key = n => [n.s, n.n, n.l].join();
  /** @type {any[]} */ const mark = [], say = what => mark.push([what, hand.log.length]);
  const now = () => d.pat().notes, find = (s, n) => now().findIndex(q => q.s === s && q.n === n);
  /** notes drawn, a run of three or more that goes one way by steps with one stroke */
  const draw = l => {
    if (l.length) d.tool('roll.draw');
    for (let i = 0; i < l.length;) {
      const { s, n, l: long } = l[i]; let j = i + 1;
      const way = j < l.length ? Math.sign(l[j].n - n) : 0;
      while (way && j < l.length && l[j].l === long && l[j].s === l[j - 1].s + long && Math.sign(l[j].n - l[j - 1].n) === way && Math.abs(l[j].n - l[j - 1].n) < 3 && M.inScale(l[j].n, song())) ++j;
      const run = l.slice(i, j), mid = q => ({ s: q.s + long / 2 - 0.5, n: q.n });
      if (run.length < 3 || long !== d.long(s) || !M.inScale(n, song())) { d.note(s, n, long); ++i; continue; }
      for (const q of [run[0], run.at(-1)]) hand.reach('notes', mid(q));
      hand.drag('notes', { s, n }, mid(run.at(-1)), { shift: true }, run.slice(1, -1).map(mid));
      i = j;
    }
  };
  /** some bars of a part are made to be as they are wanted: what is there is kept, a note at the wrong pitch is dragged to the right one, what is over goes, the rest is drawn */
  const mend = (part, a = 0, b = 8) => {
    const inn = n => n.s >= a * 12 && n.s < b * 12, want = of(part).filter(inn), has = now().filter(inn), over = has.filter(n => !want.some(w => key(w) === key(n)));
    if (over.length > 9 && a === 0 && b === 8) { d.key('cmd+a', 'sel.all'); d.key('delete', 'sel.remove'); over.length = 0; }
    for (const n of over.slice()) {
      const w = want.find(q => q.s === n.s && q.l === n.l && !now().some(z => key(z) === key(q)));
      if (!w) continue;
      for (const q of [n, w]) hand.reach('notes', q);
      if (d.sel().length > 1 && d.sel().includes(find(n.s, n.n))) hand.press('notes', { s: n.s, n: n.n }); // (one of many that are chosen: it alone)
      hand.drag('notes', { s: n.s, n: n.n }, { s: n.s, n: w.n }, M.inScale(w.n, song()) ? undefined : { own: true });
      over.splice(over.indexOf(n), 1);
    }
    if (over.length) { d.tool('roll.eraser'); for (const n of over) { hand.reach('notes', { s: n.s, n: n.n }); hand.press('notes', { s: n.s, n: n.n }); } }
    const todo = want.filter(w => !now().some(n => key(n) === key(w)));
    draw(todo);
  };
  /** a box round some bars (Cmd, whichever tool is in hand), and a copy of what is in it carried along and up or down */
  const carry = (part, from, to, dn) => {
    const l = now().filter(n => n.s >= from * 12 && n.s < (from + 2) * 12), hi = Math.max(...l.map(n => n.n)), lo = Math.min(...l.map(n => n.n)), first = l[0];
    // (worth it when more of it is right than has to be mended)
    const free = !M.inScale(first.n + dn, song()), want = of(part).map(key), fits = l.filter(n => want.some(w => w === key({ ...n, s: n.s + (to - from) * 12, n: window.S88App.lock.put(song(), d.U.t, 0, n.n + dn).n }))).length;
    if (free || fits * 2 <= l.length + 2) return;
    hand.reach('notes', { s: from * 12, n: hi + 1 });
    hand.drag('notes', { s: from * 12, n: hi + 1 }, { s: (from + 2) * 12 - 1, n: lo }, { own: true });
    hand.drag('notes', { s: first.s, n: first.n }, { s: to * 12 + first.s - from * 12, n: first.n + dn }, { alt: true });
  };
  // one panel: New piece, the metre, the key, Begin
  d.press('New piece', 20, 8); d.press('Metre 3/4', 60, 90); d.press('Key G', 60, 130);
  d.press('Begin', 60, 220, () => d.run('score.begin', { meter: '3/4', key: 'G', bars: 8, name: 'MINUET' }));
  for (let i = 0; i < 200 && song().name !== 'MINUET'; ++i) await d.H.tick(5); // (the piano is fetched first)
  d.U.k = 0; d.U.t = 0; d.run('track.select', { t: 0 }); say('a new piece for two hands');
  mend('tune', 0, 2); carry('tune', 0, 2, -1); mend('tune', 2, 4); carry('tune', 2, 4, -2); mend('tune', 4, 8); say('the tune');
  d.hand2('left'); mend('bass', 0, 2); carry('bass', 0, 2, -1); mend('bass', 2, 4); carry('bass', 2, 4, -2); mend('bass', 4, 8); say('the left hand');
  for (const k of [1, 2]) d.menu('Part ' + k, 'Copy as its own', [['section.own', { k: k - 1 }]], 200 + k * 160, 90);
  say('two more parts');
  d.go(1, 0); mend('tune2'); say('tune2'); d.go(2, 0); mend('tune3'); say('tune3'); d.hand2('left'); mend('bass3'); say('bass3');
  let was = 0;
  for (const [what, n] of mark) { const f = hand.friction(hand.log.slice(was, n)); console.log(what.padEnd(26), String(f.motions).padStart(4), 'motions', String(f.scrolls).padStart(3), 'scrolls', String(f.idle).padStart(3), 'idle', String(f.travel).padStart(6), 'px'); was = n; }
  const { goings, ...sum } = hand.friction(); console.log(JSON.stringify(sum), JSON.stringify(goings));
  for (const [q, l] of [[0, ['tune', 'tune2', 'tune3']], [1, ['bass', 'bass', 'bass3']]]) l.forEach((part, k) => {
    const has = song().tracks[q].patterns[song().scenes[k].pats[q]].notes.map(key), want = of(part).map(key);
    console.log(part, 'wrong:', want.filter(x => !has.includes(x)).length, 'too many:', has.filter(x => !want.includes(x)).length, has.filter(x => !want.includes(x)).slice(0, 7).join(' '), JSON.stringify(want.filter(x => !has.includes(x)).slice(0, 6)));
  });
  console.log('parts', song().sections.map(s => s.bars), 'refused:', hand.log.filter(l => !l.ok).map(l => l.on + ' ' + l.why).slice(0, 5));
  if (process.argv.includes('--log')) for (const l of hand.log) console.log((l.ok ? l.did.length ? '•' : ' ' : '✗'), l.hand, l.on, JSON.stringify(l.at ?? l.by ?? ''), l.to ? '→ ' + JSON.stringify(l.to) : '', l.keys ? Object.keys(l.keys).join('+') : '', l.did.join(' '), l.why || '');
  process.exit(0);
}).catch(e => { process.stdout.write('ERR ' + e.stack + '\n'); process.exit(1); });
