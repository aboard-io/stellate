// SOMEBODY WHO LAYS A BASE AND ADJUSTS. Eight rough bars first, playing round; a tune over them; then the base is changed because of
// the tune, and the tune because of the base. Weighed: the motions until something plays, and what each later change costs.
//   node tools/compose/layers.cjs            each change by hand, and with what the app has for it
'use strict';
const { desk } = require('./desk.cjs');
const CHANGES = [['another chord in bar 4', { bars: '4', chords: 'Em' }], ['another chord in bar 6', { bars: '6', chords: 'Am' }], ['all of it as broken chords', { bars: '1-8', style: 'broken' }],
  ['bars 5-6 answer in the minor', { bars: '5-6', chords: 'Em Am' }], ['the last bars walk', { bars: '7-8', style: 'walking' }]];

(async () => {
  const d = await desk(), { M, C, hand, song } = d, key = n => [n.s, n.n, n.l].join(), w = s => process.stdout.write(s + '\n');
  const left = () => song().tracks[1].patterns[0].notes, copy = l => l.map(n => ({ s: n.s, n: n.n, l: n.l })).sort((a, b) => a.s - b.s || a.n - b.n);
  const begin = async () => { d.U.k = 0; d.U.t = 0; await C.run('score.begin', { meter: '3/4', key: 'G', bars: 8 }); d.run('track.select', { t: 0 }); hand.clear(); };
  /** what a hand has to do for these notes to be there, with the pencil, the eraser's double press, and drags */
  const byHand = want => {
    if (d.U.t !== 1) d.hand2('left');
    const has = () => copy(left()), over = has().filter(n => !want.some(x => key(x) === key(n))), at = q => { for (const x of [].concat(q)) hand.reach('notes', x); };
    if (over.length > want.length * 0.7) { d.key('cmd+a', 'sel.all'); d.key('delete', 'sel.delete'); over.length = 0; }
    const free = () => want.filter(x => !has().some(n => key(n) === key(x)));
    for (const n of over.slice()) {
      const to = free().find(x => x.s === n.s && x.l === n.l && !has().some(q => q.s === x.s && q.n === x.n)); if (!to) continue;
      at([n, to]); if (d.sel().length > 1) hand.press('notes', { s: n.s, n: n.n });
      hand.drag('notes', { s: n.s, n: n.n }, { s: n.s, n: to.n }); over.splice(over.indexOf(n), 1);
    }
    for (const n of over) { if (!has().some(q => key(q) === key(n))) continue; at(n); hand.press('notes', { s: n.s, n: n.n }); if (has().some(q => key(q) === key(n))) hand.press('notes', { s: n.s, n: n.n }); }
    if (free().length) d.tool('roll.draw');
    for (const n of free()) d.note(n.s, n.n, n.l);
    return free().length;
  };
  const cost = async f => { const was = hand.log.length, bad = await f(); const l = hand.log.slice(was), q = hand.friction(l); let time = 0, on = ''; for (const m of l) { time += (m.on === on ? 0.4 : 1.2) + 0.12 * Math.log2(m.travel / 14 + 1) + (m.hand === 'drag' ? 0.3 : 0); on = m.on; } return { n: q.motions, time, bad }; };
  /** the chord over a bar is pressed, then another one, or a style */
  const press = (name, x, y, id, args) => { hand.press((hand.put(name, { box: () => ({ x, y, w: 42, h: 36 }), down() {} }), name)); hand.press((hand.put(name + ' >', { box: () => ({ x, y: y + 60, w: 42, h: 36 }), down: () => d.run(id, args) }), name + ' >')); };
  // the notes that each step ends with, worked out first
  await begin(); const first = C.help.next({ most: 1 })[0], goals = [];
  await C.run(first.command, { ...first.args, chords: 'G C D G G C D G' }); goals.push(copy(left()));
  for (const [, a] of CHANGES) { const r = await C.run('score.chord', a); if (!r.ok) throw Error(r.why); goals.push(copy(left())); }
  const rows = [];
  await begin(); hand.clear();
  rows.push(['until a base plays', await cost(() => { const b = byHand(goals[0]); d.key('space', 'transport.play'); return b; })]);
  for (const [i, [name]] of CHANGES.entries()) rows.push([name, await cost(() => byHand(goals[i + 1]))]);
  await begin(); d.run('transport.stop'); hand.clear(); const app = [];
  app.push(await cost(async () => { const h = C.help.next({ most: 1 })[0]; hand.press((hand.put('Offer', { box: () => ({ x: 120, y: 440, w: 280, h: 36 }), down: () => d.run(h.command, { ...h.args, chords: 'G C D G G C D G' }) }), 'Offer')); d.key('space', 'transport.play'); }));
  for (const [, a] of CHANGES) app.push(await cost(async () => {
    const [from, to] = a.bars.split('-').map(Number), l = a.chords?.split(' ');
    if (l) l.forEach((c, i) => press('Chord of bar ' + (from + i), 80 + (from + i) * 160, 500, 'score.chord', { bars: from + i, chords: c }));
    else { if (to - from < 7) hand.drag((hand.put('ruler', { box: () => ({ x: 64, y: 500, w: 1376, h: 20 }), point: q => ({ x: q.bar * 172 - 86, y: 10 }) }), 'ruler'), { bar: from }, { bar: to }); press('Style', 700, 440, 'score.chord', a); }
  }));
  const ok = JSON.stringify(copy(left())) === JSON.stringify(goals.at(-1));
  w('                               by hand            with the base');
  rows.forEach(([name, a], i) => w(name.padEnd(30) + String(a.n).padStart(3) + ' motions ' + a.time.toFixed(0).padStart(3) + ' s   ' + String(app[i].n).padStart(3) + ' motions ' + app[i].time.toFixed(0).padStart(3) + ' s' + (a.bad ? `   (${a.bad} notes not reached)` : '')));
  w(ok ? 'both end with the same notes' : 'THEY DO NOT END WITH THE SAME NOTES');
  process.exit(0);
})().catch(e => { process.stdout.write('ERR ' + e.stack + '\n'); process.exit(1); });
