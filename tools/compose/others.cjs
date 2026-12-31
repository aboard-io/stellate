// MUSIC THAT THE GRAPH WAS NOT SHAPED ON: a nocturne in 6/8, a small invention in 4/4, and a song with drums and loops that is
// there already. What goes wrong here is a fault of the commands. node tools/compose/others.cjs
'use strict';
const fs = require('node:fs'), path = require('node:path');
const { show, sit } = require('./session.cjs');
const { deskHost } = require('./host.cjs');
sit().then(async ({ C, run, next, song }) => {
  const window = deskHost();
  if (!C.help) throw new Error('Missing command help');
  /** @param {string} id @param {object} args */
  const step = async (id, args) => {
    const r = await run(id, args);
    console.log((r.ok ? '•' : '✗') + ' ' + id + ' ' + JSON.stringify(args).slice(0, 110) + '\n     ' + (r.said || r.why || JSON.stringify(r.gave) || '').slice(0, 330) + (r.try ? '   try ' + JSON.stringify(r.try) : ''));
    for (const h of next()) console.log('       ? ' + h.command + ' ' + JSON.stringify(h.args) + (h.ask?.length ? ' + ' + h.ask : '') + ': ' + h.why);
  };
  console.log('\n— a nocturne');
  await step('score.begin', { meter: '6/8', key: 'Em', bpm: 60, bars: 8 });
  await step('score.write', { right: 'b4@5 c5 | b4@3 g4@3 | a4@5 b4 | f#4@6' });
  await step('score.under', { bars: '1-4', style: 'alberti' });
  await step('score.write', { bar: 5, right: 'e5@5 d#5 | e5@3 b4@3 | a4@2 g4 f#4@2 d#4 | e4@6', left: 'c3 g3 e4 c4 g3 e3 | b2 g3 e4 b3 g3 e3 | a2 e3 c4 b2 f#3 d#4 | e2 b2 g3 e3@3' });
  await step('score.change', { bars: 5, hand: 'right', how: 'third' });
  await step('score.read', {});
  await step('score.shade', { from: 'pp', to: 'mf', arch: true, every: 4 });
  console.log(JSON.stringify(show(song())), song().sections.map(s => s.bars));
  console.log('\n— an invention');
  await step('score.begin', { key: 'C', bars: 4 });
  await step('score.write', { right: '[~ c4 d4 e4] [f4 d4 e4 c4] g4 c5 | b4 c5 d5@2' });
  await step('score.copy', { bars: '1-2', to: 3, hand: 'right', into: 'left' });
  await step('score.write', { bar: 3, left: '[~ c3 d3 e3] [f3 d3 e3 c3] g3 g2' });
  await step('score.quicken', { each: 'eighths' });
  await step('score.under', { bars: '1-2', chords: 'C | G H' });
  await step('score.under', { bars: '1-2', chords: 'C | G7 C/E', style: 'walking' });
  await step('score.read', {});
  console.log('\n— a song with drums');
  const s = JSON.parse(fs.readFileSync(path.join(__dirname, '../../ui/songs', 'river.json'), 'utf8'));
  window.S88Doc.load(s);
  await run('track.select', { t: 2 });
  await step('score.read', { bars: '1-2' });
  const before = window.S88Piece.notes(song(), 2, 0, 1 << 20).length, bass = JSON.stringify(window.S88Piece.notes(song(), 1, 0, 1 << 20).map(n => [n.s, n.n]));
  await step('score.write', { bar: 3, right: 'c5 d5 e5 g5' });
  console.log(before, window.S88Piece.notes(song(), 2, 0, 1 << 20).length, 'bass unmoved', bass === JSON.stringify(window.S88Piece.notes(song(), 1, 0, 1 << 20).map(n => [n.s, n.n])));
  await run('track.select', { t: 0 });
  await step('score.write', { bar: 3, right: 'c5 d5 e5 g5' });
  await step('score.under', { bars: '3' });
  await step('note.add', { notes: [{ s: 0, n: 67, l: 1 }] });
  await step('edit.undo', {});
  console.log(JSON.stringify(C.help.friction()).slice(0, 700));
  const t = performance.now(); for (let i = 0; i < 20; ++i) C.help.find('make the left hand quieter'); const u = performance.now(); for (let i = 0; i < 20; ++i) next(); const v = performance.now();
  console.log('find', (u - t) / 20, 'ms, next', (v - u) / 20, 'ms');
  process.exit(0);
}).catch(e => { process.stdout.write('ERR ' + e.stack + '\n'); process.exit(1); });
