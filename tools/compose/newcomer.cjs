// A GUEST VISITS: a list of steps from a file is done in the app, and each says what is on the screen after it. The first screen is an
// empty song, with the library and the lessons in the menu at the left. The sheet is all that a guest needs to know.
//   node tools/compose/newcomer.cjs --sheet           what can be done, and what the first screen shows
//   node tools/compose/newcomer.cjs STEPS.json        { steps: [["find", "warm pad"], ["use", 1], ["play"]] }
'use strict';
const fs = require('node:fs'), { screen } = require('./screen.cjs'), { say, page } = require('./house.cjs');
const DOES = {
  press: 'Press what is on the screen, by its words or by the name in [brackets]: ["press", "next"]',
  leave: 'Leave a lesson or a room, for the song: ["leave"]',
  track: 'Bring a track of the song to the front, by its name: ["track", "Bass"]',
  find: 'Look for anything in the library by words, a sound, a beat, a song, an effect, a lesson, a command: ["find", "sad strings"]',
  use: 'Use the row of that number, of what was found last: ["use", 3]. A sound, an effect or a beat goes on the track in front',
  answer: 'What a command that was found asks for: ["answer", "96"], before the "use" of it',
  play: 'Play the song or stop it: ["play"]',
  undo: 'Take the last change back: ["undo"]',
  offer: 'Do what the page offers, by its number: ["offer", 1]',
};

(async () => {
  const s = await screen(), { g, C, library: B } = s, W = page();
  /** @type {ScreenEntry[]} */ let rows = [];
  /** @type {string | null} */ let answer = null;
  W.S88Host.use({ prompt: (q, then) => { if (answer == null) say(`   it asks: ${q.title}${q.text ? '. ' + q.text : ''}`); else then(answer); answer = null; } });
  const shown = () => {
    const l = s.see(), many = l.length > 70 ? [...l.slice(0, 45), null, ...l.slice(-20)] : l;
    return many.map(x => (x ? `${x.words.slice(0, 70)}${x.k ? ` [${x.k}]` : ''}` : `… ${l.length - 65} more …`)).join(' | ');
  };
  const song = () => `The song: ${s.song().name}, ${Math.round(s.song().bpm)} beats a minute, ${s.song().sections.reduce((n, q) => n + q.bars, 0)} bars. ` + s.song().tracks.map((tr, t) => {
    const p = tr.patterns[g.patAt(g.U.k, t)];
    return `${t === g.U.t ? '>' : ''}${tr.name} (${tr.mode === 3 ? 'kit' : tr.patch?.name || 'recording'}): ${p?.notes.length || 0} notes${p?.mangles?.length ? ` and ${p.mangles.length} rules that write or change them` : ''}`;
  }).join(', ') + `. Chords ${chords()}. ${s.playing ? 'It plays.' : 'It is still.'}`;
  const offers = () => C.help.next({ most: 4 }).filter(h => !h.ask?.length);
  const chords = () => (s.song().progs[0]?.chords ?? []).map(c => c.deg || c.root).join(' ');
  const screenful = () => {
    if (g.entered.startsWith('library/')) { // (a shelf that is open: its things can be used by their number)
      const shelf = B.shelves.find(x => x.id === g.entered.split('/')[1]); rows = [];
      return `   the shelf ${shelf?.name || shelf?.id}: ` + (shelf?.families || []).map(f => `${f.name}: ${f.items.slice(0, 12).map(e => `${rows.push(e)}. ${e.name}`).join(', ')}`).join('\n   ');
    }
    if (s.doc.querySelector('dialog') || g.entered && !g.entered.startsWith('library/') || s.doc.querySelector('.tcard')) return `   it says: ${s.words().slice(0, 700)}\n   can be pressed: ${shown()}${s.doc.querySelector('.tcard') ? '\n   ' + song() : ''}`;
    const l = offers();
    return `   ${song()}${l.length ? `\n   offers: ${l.map((h, i) => `${i + 1}. ${C.labelOf(h.command, h.args)}: ${h.why}`).join(' | ')}` : ''}`;
  };
  /** @type {Record<string, (arg?: string | number) => unknown>} */ const does = {
    press: q => s.tap(String(q)), leave: () => g.leave(),
    track: q => { const t = s.song().tracks.findIndex(tr => tr.name.toLowerCase().includes(String(q).toLowerCase())); if (t < 0) throw Error('there is no such track'); g.U.t = t; W.S88App.U.track = t; },
    find: q => { rows = []; const l = B.found(String(q)); say(l.length ? l.map(x => `   ${x.name || x.id}: ` + x.items.slice(0, B.few).map(e => `${rows.push(e)}. ${e.name}${e.says ? ` (${e.says})` : ''}`).join(', ')).join('\n') : '   nothing is found'); return true; },
    use: async n => {
      const e = rows[Number(n) - 1]; if (!e) throw Error('there is no such row');
      if (e.open && !e.use) { await g.enter(e.id); return; }
      const did = await B.use(e, W.S88LibraryPreview.target(e, s.song().tracks, g.U.t));
      if (did === false) throw Error('it did nothing');
    },
    answer: q => { answer = String(q); }, play: () => g.play(), undo: () => C.exec('edit.undo'),
    offer: async n => { const h = offers()[Number(n) - 1]; if (!h) throw Error('there is no such offer'); await C.exec(h.command, h.args, { confirmed: true }); },
  };
  s.anew(); s.start();
  if (process.argv[2] === '--sheet') {
    say('The first screen of a music program, on a phone, for somebody who opens it for the first time.\n\nA step is one of these:');
    for (const v of Object.values(DOES)) say('  ' + v);
    say('\nThe first screen\n' + screenful());
    process.exit();
  }
  /** @type {{ steps: [string, ...(string | number)[]][] }} */ const { steps } = JSON.parse(fs.readFileSync(process.argv[2] ?? '', 'utf8')), last = Math.max(0, steps.length - (Number(process.argv[3]) || steps.length)); let bad = 0;
  const out = process.stdout.write.bind(process.stdout);
  for (const [i, [id, ...args]] of steps.entries()) {
    process.stdout.write = i < last ? () => true : out;
    say(`${i + 1}. ${id} ${args.map(x => JSON.stringify(x)).join(' ')}`); s.said.length = 0; let why = '';
    try { const step = does[id]; if (!step) throw Error(`there is no step called ${id}`); await step(...args); await s.settle(); await s.pass(id === 'play' ? 4000 : 1200); } catch (e) { ++bad; why = e instanceof Error ? e.message : String(e); }
    if (why) say('   NO: ' + why.slice(0, 400));
    if (s.said.length) say('   it says: ' + s.said.join(' / '));
    if (id !== 'find') say(screenful());
  }
  const w = s.weigh(); say(`\n${steps.length} steps, ${bad} refused, ${w.motions} presses`);
  process.exit();
})().catch(e => { say(String(e.stack)); process.exit(1); });
