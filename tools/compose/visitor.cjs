// A GUEST AT THE WORDS, AT RECORD OR AT THE GENRE SLIDER: steps from a file are played on the part's own stage, and each says what came
// of it and what the app offers next. The sheet, written from the graph, is all that a guest needs to know.
//   node tools/compose/visitor.cjs --sheet words          what can be asked for (words, record, remix)
//   node tools/compose/visitor.cjs STEPS.json record      { steps: [["words.section", { ... }], ...] }
'use strict';
const fs = require('fs'), w = s => process.stdout.write(s + '\n'), name = n => window.S88Phrase.name(n);
const TUNE = 'c4 d4 e4 f4|g4 e4 c4@2|a4 g4 f4 e4|d4 e4 d4@2', CHORUS = 'g4 g4 a4 g4|e4 e4 d4@2|g4 g4 a4 b4|c5@4';
/** the words on the notes: _ held over the note, . a note with no word; and what found no note */
const held = (d, k, t) => { const p = d.S().scenes[k].pats[t], q = d.S().tracks[t].patterns[p]; return !q ? '' : d.W.onsets(q).map(o => { const n = q.notes[o[0]]; return n.w === '-' || n.w === '_' ? '_' : d.W.text(n) || '.'; }).join(' ') + (d.W.sections(d.S(), t)[k].left ? ` (no note for: ${d.W.sections(d.S(), t)[k].left})` : ''); };
const PARTS = {
  words: {
    says: 'The song: parts 0 VERSE 1, 1 CHORUS, 2 VERSE 2 (the notes of 0), 3 CHORUS (the notes of 1), 4 BRIDGE (no notes). Track 0 sings.',
    sees: /^(words\.(section|flow|tune|shift|voices|set|track)|track\.select|note\.word|cell\.copyNotes|edit\.(undo|redo))$/,
    hand: { 'hand.open': 'Open a part, so that a note is counted in it: { k }' },
    async open() {
      const d = await require('./words-desk.cjs').wordsDesk(); await d.sing([0, 1, 0, 1, -1], [TUNE, CHORUS], ['VERSE 1', 'CHORUS', 'VERSE 2', 'CHORUS', 'BRIDGE']);
      return { d, run: (id, a) => { return d.C.run(id, a || {}); }, does: { 'hand.open': a => { d.U.k = a.k; d.U.t = 0; d.U.tab = 'notes'; d.p.paint(); return { ok: true }; } },
        now: () => d.S().tracks.flatMap((tr, t) => (d.W.sings(tr) ? d.S().sections.map((_, k) => `${tr.name} part ${k}: ${d.notes(k, t).map(n => name(n.n)).join(' ')} | ${held(d, k, t)}`) : [])) };
    },
  },
  record: {
    says: 'The song: one part of 4 bars that goes round, 64 steps. Track 0 PIANO is empty and in front, track 1 is the bass.',
    sees: /^(take\.use|track\.capture|sel\.(all|none|quantize|humanize|legato|delete|set|nudge|louder)|note\.(add|remove|edit)|roll\.snap|edit\.(undo|redo))$/,
    hand: { 'hand.record': 'Press Record: the count and then the part goes round and is recorded; pressed again, it stops', 'hand.play': 'Play the part or stop it, without recording',
      'hand.keys': 'Switch the computer keys on, to play without Record', 'hand.perform': 'Play a line on the keys from the next first beat: { line: "c4 e4 g4 c5|a4@2 ~ c4|...|..." }. A bar between bars, ~ a rest, @2 twice as long, [c4 e4] two in the time of one, [c4,e4] together. The keys reach from c4 to d#5. You are a little early and uneven; { wrong: [2] } plays the third note wrong' },
    async open() {
      const d = await require('./record-desk.cjs').recordDesk(); await d.fresh(); d.M.transport.quant = 0;
      const ok = async f => { await f(); return { ok: true }; };
      return { d, run: (id, a) => { const { U } = window.S88App; U.track = 0; U.page = "notes"; U.roll.editCell = { k: 0, t: 0, p: d.g.patAt(0, 0), existing: true }; return d.C.run(id, a); },
        does: { 'hand.record': () => ok(() => d.p.press('ne:rec')), 'hand.play': () => ok(() => d.p.press('play')), 'hand.keys': () => ok(() => d.p.press('ne:keys')), 'hand.perform': a => ok(() => d.perform(d.read(a.line), { early: 25, sloppy: 20, wrong: a.wrong || [] })) },
        now: () => [`PIANO: ${d.now().map(n => name(n.n) + '@' + n.at.toFixed(2)).join(' ')}`, `takes: ${window.S88App.takes.of(0, d.g.patAt(0, 0)).length}`] };
    },
  },
  remix: {
    says: 'The song: SOUL, with drums, bass and a tune. The layers are feel, drums, bass, harmony, scale, ornament, instruments, formMix. Genres: HOUSE, JAZZ, SAMBA, COUNTRY, TECHNO, REGGAE, BLUES, FUNK, WALTZ and more.',
    sees: /^(band\.slider\w*|note\.edit|song\.bpm|track\.(mute|solo|level)|edit\.(undo|redo))$/, hand: {},
    async open() {
      const d = await require('./remix-desk.cjs').remixDesk(); await d.fresh('SOUL');
      return { d, run: (id, a) => d.C.run(id, a), does: {}, now: () => { const s = d.S(), was = d.line(d.was), here = d.line(s); return [`${s.bpm} bpm, slider ${d.at().position} toward ${d.at().genre}${d.at().blendGenre ? ' + ' + d.at().blendAmount + '% ' + d.at().blendGenre : ''}`, d.at().account.map(a => `${a.id} ${a.pos}`).join(', '), `tune: ${here.filter(x => was.includes(x)).length} of ${was.length} notes where they were`]; } };
    },
  },
};
(async () => {
  const sheet = process.argv[3] === '--sheet', P = PARTS[process.argv[2]], { run, does, now } = await P.open(), C = window.S88C;
  if (sheet) {
    w(P.says + '\n');
    for (const [k, v] of Object.entries(P.hand)) w(`${k}  ${v}`);
    for (const c of Object.keys(require('../../ui/spl/commands.json')).concat('take.use', 'words.tune', 'words.shift', 'band.sliderTune', 'band.sliderPick').filter((id, i, l) => P.sees.test(id) && l.indexOf(id) === i)) {
      const a = C.help.about(c), l = C.argsOf(c, {}, { now: false });
      w(`${c}  ${a?.doc || a?.tip || C.describe(c, {}).tip}`);
      for (const q of l) w(`    ${q.name}${q.optional ? '?' : ''}: ${q.type}${q.tip ? '. ' + q.tip : ''}${q.choices && q.choices.length < 20 ? ' [' + q.choices.map(x => (x && x.value) ?? x).join(', ') + ']' : ''}`);
    }
    process.exit();
  }
  const { steps } = JSON.parse(fs.readFileSync(process.argv[3], 'utf8')); let bad = 0, i = 0;
  for (const [id, args = {}] of steps) {
    const was = window.S88.song; let r;
    try { r = does[id] ? await does[id](args) : id.startsWith('hand.') ? { ok: false, why: `There is no ${id}` } : await run(id, args); } catch (e) { r = { ok: false, why: e.message }; }
    if (!r.ok) ++bad;
    const next = C.help.next({ most: 2 }).map(q => `${q.command} ${JSON.stringify(q.args || {})}: ${q.why}`);
    w(`${++i}. ${id} ${JSON.stringify(args)}\n   ${r.ok ? (window.S88.song !== was ? r.said || 'done' : 'nothing changed' + (r.said ? ': ' + r.said : '')) : 'NO: ' + r.why}${next.length ? '\n   offers ' + next.join('\n   offers ') : ''}\n   ${now().join('\n   ')}`);
  }
  w(`\n${steps.length} steps, ${bad} refused`);
  process.exit();
})().catch(e => { w(String(e.stack)); process.exit(1); });
