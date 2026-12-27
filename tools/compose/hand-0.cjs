// THE MINUET BY HAND: every press, drag, scroll and menu, with the editor as it is. First eight bars of tune, then the left hand
// under them, then the strain again quicker, then a third strain for both hands. node tools/compose/hand-0.cjs [--log]
'use strict';
const { desk } = require('./desk.cjs'), { PIECE, numbers } = require('./session.cjs');
desk().then(async d => {
  const { P, song } = d, of = part => PIECE[part].flatMap((_, k) => numbers(P, [PIECE[part][k]], k * 12));
  const write = part => { d.tool('roll.draw'); for (const n of of(part)) { const r = d.note(n.s, n.n, n.l); if (!r.ok || !r.did.length) misses.push([part, n.s, n.n, n.l, r.why || r.did]); } };
  /** @type {any[]} */ const misses = [], mark = [], say = what => mark.push([what, d.hand.log.length]);
  d.menu('Song', 'New song', [['song.init']], 20); d.press('Start again', 640, 460);
  d.menu('Metre', '3/4', [['song.meter', { num: 3, den: 4 }]], 700); d.menu('Key', 'G', [['song.key', { value: 7 }]], 780); d.menu('Scale', 'Major', [['song.scale', { value: 'MAJOR' }]], 840);
  const t = song().tracks.findIndex(x => x.mode === 0);
  d.go(0, t); d.menu('Length', '8 bars', [['pattern.len', { value: 96 }]], 420, 476); say('a new song in three');
  write('tune'); say('the tune');
  d.menu('Track', 'Duplicate', [['track.dup', { t }]], 40, 120 + t * 48); d.go(0, t + 1); d.key('cmd+a', 'sel.all'); d.key('delete', 'sel.delete'); say('a second hand');
  write('bass'); say('the left hand');
  for (const k of [1, 2]) d.menu('Part ' + k, 'Copy as its own', [['section.own', { k: k - 1 }]], 200 + k * 160, 90);
  say('two more parts');
  console.log(song().sections.length, 'parts,', song().sections.map(s => s.bars));
  for (const [k, right, left] of [[1, 'tune2', 'bass'], [2, 'tune3', 'bass3']]) for (const [track, part] of [[t, right], [t + 1, left]]) {
    if (k === 1 && part === 'bass') continue;
    d.go(k, track); d.key('cmd+a', 'sel.all'); d.key('delete', 'sel.delete'); write(part); say(part);
  }
  console.log(JSON.stringify(d.weigh(), null, 1));
  let was = 0; for (const [what, n] of mark) { const f = d.hand.friction(d.hand.log.slice(was, n)); console.log(what.padEnd(22), String(f.motions).padStart(4), 'motions', String(f.scrolls).padStart(3), 'scrolls', String(f.idle).padStart(3), 'idle', String(f.travel).padStart(6), 'px'); was = n; }
  // (what stands in each pattern, against what was meant)
  for (const [q, l] of [[t, ['tune', 'tune2', 'tune3']], [t + 1, ['bass', 'bass', 'bass3']]]) l.forEach((part, k) => {
    const key = n => [n.s, n.n, n.l].join(), has = song().tracks[q].patterns[song().scenes[k].pats[q]].notes.map(key), want = of(part).map(key);
    console.log(part, 'wrong:', want.filter(x => !has.includes(x)).length, 'too many:', has.filter(x => !want.includes(x)).length, JSON.stringify(want.filter(x => !has.includes(x)).slice(0, 6)));
  });
  console.log(misses.length, 'notes missed', JSON.stringify(misses.slice(0, 8)));
  for (const q of [t, t + 1]) console.log(song().tracks[q].name, song().tracks[q].patterns.map(p => p.len + ':' + p.notes.length));
  console.log('wanted', ['tune', 'bass', 'tune2', 'tune3', 'bass3'].map(p => p + ':' + of(p).length).join(' '));
  if (process.argv.includes('--log')) for (const l of d.hand.log) console.log((l.ok ? l.did.length ? '•' : ' ' : '✗'), l.hand, l.on, JSON.stringify(l.at ?? l.by ?? ''), l.to ? '→ ' + JSON.stringify(l.to) : '', l.did.join(' '), l.why || '');
  process.exit(0);
}).catch(e => { process.stdout.write('ERR ' + e.stack + '\n'); process.exit(1); });
