// THE FIRST WAY: the minuet with the graph as it was on 26 December 2026. A pattern at first, then the piece made out of it.
'use strict';
const { PIECE, begin, numbers, weigh } = require('./session.cjs');
begin().then(async ({ C, P, log, run, song }) => {
  const loud = (ns, f) => ns.map((n, i) => ({ ...n, v: f(n, i) }));
  // a new song, in three, in G
  for (const id of ['song.new', 'song.init']) await run(id, {}, { confirmed: true });
  await run('song.meter', { num: 3, den: 4 }); await run('song.key', { value: 7 }); await run('song.scale', { value: 'MAJOR' }); await run('song.bpm', { value: 112 });
  // a piano: which track, which sound
  await run('track.select', { t: 2 });
  const found = await run('library.find', { text: 'piano', shelf: 'sounds' });
  const piano = found.items?.find(x => /model/i.test(x.name)) || found.items?.[0];
  await run('library.use', { id: piano?.id, t: 2 });
  await run('go.notes'); await run('roll.draw');
  await run('phrase.put', { text: PIECE.tune.slice(0, 2).join(' | ') }); await run('edit.undo'); // (its bars are of sixteen steps)
  await run('pattern.len', { value: 48 });
  for (let k = 0; k < 4; ++k) await run('note.add', { notes: numbers(P, [PIECE.tune[k]], k * 12) });
  // the other hand: a track of its own that plays the same piano
  await run('track.dup', { t: 2 }); await run('track.select', { t: 3 }); await run('track.playsInto', { t: 3, value: 2 });
  await run('track.rename', { value: 'LEFT HAND' }); await run('pattern.clear');
  for (let k = 0; k < 4; ++k) await run('note.add', { notes: numbers(P, [PIECE.bass[k]], k * 12) });
  // the second four bars, hand by hand
  for (const [t, part] of [[2, 'tune'], [3, 'bass']]) {
    await run('track.select', { t }); await run('pattern.len', { value: 96 });
    for (let k = 4; k < 8; ++k) await run('note.add', { notes: numbers(P, [PIECE[part][k]], k * 12) });
  }
  // the strain again with quicker notes, and the second strain
  for (const [t, parts] of [[2, ['tune2', 'tune3']], [3, ['bass', 'bass3']]]) for (const part of parts) {
    await run('track.select', { t }); await run('pattern.new'); await run('pattern.len', { value: 96 });
    for (let k = 0; k < 8; ++k) await run('note.add', { notes: numbers(P, [PIECE[part][k]], k * 12) });
  }
  // the form: three parts of eight bars
  await run('section.select', { k: 0 }); await run('section.bars', { k: 0, bars: 8 });
  for (let k = 1; k < 3; ++k) { await run('section.add', { at: k, bars: 8 }); }
  for (let k = 0; k < 3; ++k) for (const t of [2, 3]) await run('cell.set', { k, t, p: k });
  // loud and soft: the first beat of each bar, a swell to bar 5
  for (const t of [2, 3]) for (let p = 0; p < 3; ++p) {
    await run('track.select', { t }); await run('pattern.launch', { i: p });
    const ns = song().tracks[t].patterns[p]?.notes || [];
    await run('sel.set', { idxs: ns.map((n, i) => n.s % 12 === 0 ? i : -1).filter(i => i >= 0) }); await run('sel.louder', { by: 12 });
    await run('sel.set', { idxs: ns.map((n, i) => n.s % 12 !== 0 ? i : -1).filter(i => i >= 0) }); await run('sel.louder', { by: t === 3 ? -24 : -10 });
  }
  await run('sel.none');
  await run('transport.from', { bar: 0 });
  console.log(JSON.stringify(weigh(log), null, 1));
  if (process.argv.includes('--log')) for (const l of log) console.log((l.r === false || typeof l.r === 'string' ? '✗' : l.wrote ? '•' : ' ') + ' ' + l.id + ' ' + JSON.stringify(l.args).slice(0, 110) + (l.said.length ? '   → ' + l.said.join(' / ').slice(0, 120) : ''));
  for (const t of [2, 3]) console.log(song().tracks[t]?.name, 'into', song().tracks[t]?.playsInto, song().tracks[t]?.patterns.map(p => p.len + ':' + p.notes.length));
  console.log(song().sections.map(s => s.bars), song().tracks.length, 'tracks', piano?.name);
  process.exit(0);
}).catch(e => { process.stdout.write('ERR ' + e.stack + '\n'); process.exit(1); });
