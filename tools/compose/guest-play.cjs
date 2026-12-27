// A GUEST PLAYS: a list of steps from a file is done on the stage of the drums (drum-desk.cjs) or of a set (live-desk.cjs), and each says
// what came of it and what the app would suggest next. The sheet is all that a guest needs to know.
//   node tools/compose/guest-play.cjs drums --sheet       what can be asked for, written from the graph
//   node tools/compose/guest-play.cjs drums STEPS.json    { steps: [["hand.hit", { ... }], ["drum.fill", { ... }], ...] }
//   node tools/compose/guest-play.cjs live STEPS.json
'use strict';
const fs = require('fs'), w = s => process.stdout.write(s + '\n');
const [kind, file] = process.argv.slice(2), LIVE = kind === 'live';
const HAND = LIVE ? {
  'wait': 'Let the music play: { bars }',
  'hand.pads': 'What the pads of the controller do: { mode: "clips" | "play" | "actions" }',
  'hand.pad': 'Press the pad of a clip: { t, i }, by its track and its part',
  'hand.step': 'Press the button of a part, on the controller: { i }',
  'hand.knob': 'Turn a knob of the controller, 0 to 7: { k, by }, by in hundredths. The knobs are those of the track in front',
} : {
  'hand.hit': 'Press a cell of the grid, which writes a hit there, or takes it away: { step, drum }. step is in sixteenths from 0, drum a row from 0',
  'hand.brush': 'Paint a drum over many cells: { drum, from, to, every }',
  'hand.loud': 'In the lane under the grid, a stroke over the hits of the drum in front: { points: [[step, loudness 1 to 127], ...] }',
  'hand.pad': 'Bring a drum to the front by its name: { drum }',
  'hand.menu': 'Open the menu of a drum\'s row, which says what is in it, or choose one: { drum, choose? }',
  'hand.undo': 'Undo: {}',
};
const FAMILY = LIVE ? /^live\.|^track\.(mute|solo|level)$|^transport\.stop$/ : /^drum\.|^pattern\.(double|len|clear)$|^song\.(swing|bpm)$|^pad\.level$/;
(async () => {
  const d = LIVE ? await require('./live-desk.cjs').liveDesk() : await require('./drum-desk.cjs').drumDesk(), { C } = d;
  const nice = window.S88Settings.nice, song = () => window.S88.song, tr = () => song().tracks[d.U.t], A = window.S88App;
  if (file === '--sheet') {
    for (const [k, v] of Object.entries(HAND)) w(`${k}  ${v}`);
    if (LIVE) { w('\nThe tracks, by their number: ' + song().tracks.map((t, i) => `${i} ${nice(t.name)}`).join(', ')); w('The parts, by their number i, as they come in the song, and who plays in each:'); for (const i of A.live.list()) w(`  ${i} ${nice(song().scenes[i].name)}: ${song().tracks.flatMap((t, k) => (A.live.own(i, k) >= 0 ? [nice(t.name)] : [])).join(', ')}`); }
    else w('\nThe drums, by their row: ' + tr().kit.map((p, i) => `${i} ${nice(p.name)}`).join(', ') + '. The pattern is empty, ' + d.pat().len + ' steps long; a bar is 16');
    w('');
    for (const c of Object.keys(require('../../ui/spl/commands.json')).filter(id => FAMILY.test(id))) {
      const a = C.help.about(c);
      w(`${c}  ${a.doc || a.tip || C.describe(c, {}).tip}`);
      for (const q of C.argsOf(c, {}, { now: false })) w(`    ${q.name}${q.optional ? '?' : ''}: ${q.type}${q.tip ? '. ' + q.tip : ''}${q.choices ? ' [' + q.choices.map(x => (x && x.value) ?? x).join(', ') + ']' : ''}`);
      for (const x of a.examples || []) w(`    e.g. ${x.say}: ${JSON.stringify(x.args || x.input)}`);
    }
    process.exit();
  }
  /** the pattern as rows: a hit is x, a soft one o, a loud one X */
  const rows = () => { const p = d.pat(); return tr().kit.flatMap((k, n) => { const l = p.notes.filter(q => q.n === n); return l.length ? [`     ${nice(k.name).padEnd(10)} ${Array.from({ length: p.len }, (_, s) => { const q = l.find(x => x.s === s); return (s && s % 16 === 0 ? '|' : '') + (q ? (q.v > 110 || q.a ? 'X' : q.v < 80 ? 'o' : 'x') : '.'); }).join('')}`] : []; }).join('\n') || '     empty'; };
  const does = LIVE ? {
    'wait': a => { d.pass(Math.max(0, +a.bars || 0)); }, 'hand.pads': a => d.box.mode(a.mode),
    'hand.pad': a => { const v = d.box.view(), k = v.pads.findIndex(p => p && p.kind === 'clip' && p.t === a.t && p.i === a.i); return k < 0 ? { ok: false, why: v.mode === 'clips' ? 'That clip is not on the pads now' : 'The pads do not play clips now' } : (d.box.pad(k), { ok: true, said: d.box.view().said }); },
    'hand.step': a => { const k = d.box.view().steps.findIndex(p => p && p.i === a.i); return k < 0 ? { ok: false, why: 'That part is not on the buttons now' } : (d.box.step(k), { ok: true, said: d.box.view().said }); },
    'hand.knob': a => { const k = d.box.view().knobs[a.k]; if (!k) return { ok: false, why: 'Nothing on that knob' }; d.box.turn(a.k, a.by); return { ok: true, said: `${d.box.view().track.name}: ${k.name} ${d.box.view().knobs[a.k].text}` }; },
  } : {
    'hand.hit': a => (a.step == null || a.drum == null ? { ok: false, why: 'Give the step and the drum' } : d.hit(a.step, a.drum)), 'hand.brush': a => { for (let s = a.from; s <= a.to; s += a.every || 1) d.hit(s, a.drum); }, 'hand.loud': a => d.loud(a.points), 'hand.pad': a => { d.pad(a.drum); return { ok: true, said: `${nice(tr().kit[A.U.pad].name)} is in front` }; }, 'hand.undo': () => C.run('edit.undo'),
    'hand.menu': a => { const l = d.offers(a.drum).filter(q => q !== '-'), say = q => window.S88L10n.t(q.word), q = l.find(x => say(x) === a.choose); if (a.choose == null) return { ok: true, said: 'The menu has: Level, Next sound, ' + l.map(say).join(', ') }; if (!q) return { ok: false, why: `The menu has no ${a.choose}` }; d.row(a.drum, q.word); },
  };
  /** what plays, by the names of the patterns (a number read as silence) */
  const heardAs = pats => (pats ? pats.map((p, t) => (p < 0 ? '' : `${global.S88.song.tracks[t].name} ${global.S88.song.tracks[t].patterns[p].name}`)).filter(Boolean).join(', ') || 'nothing' : 'stopped');
  if (LIVE) d.box.join();
  const { steps } = JSON.parse(fs.readFileSync(file, 'utf8')); let bad = 0, i = 0;
  for (const [id, args = {}] of steps) {
    const was = song(); let r;
    try { const x = does[id] ? does[id](args) : id.startsWith('hand.') ? { ok: false, why: `There is no ${id}` } : await C.run(id, args); r = x && typeof x === 'object' && 'ok' in x && typeof x.ok === 'boolean' ? x : { ok: x !== false, why: d.box?.view().said }; } catch (e) { r = { ok: false, why: e.message }; }
    if (!r.ok) ++bad;
    if (LIVE) d.pass(id === 'wait' ? 1e-3 : 0.1);
    const next = C.help.next({ most: 2 }).map(q => `${q.command} ${JSON.stringify(q.args || {})}: ${q.why}`), l = LIVE && A.live.now();
    const now = LIVE ? `     bar ${(d.barNow() + 1).toFixed(1)}, heard: ${heardAs(d.heard.at(-1)?.pats)}${l?.was ? '. From the next bar: ' + heardAs(l.pats) : ''}` : song() !== was ? rows() : '     nothing changed';
    w(`${++i}. ${id} ${JSON.stringify(args)}\n   ${r.ok ? (typeof r.gave === 'string' && r.gave) || r.said || 'done' : 'NO: ' + r.why}\n${now}${next.length ? '\n   suggests ' + next.join('\n   suggests ') : ''}`);
  }
  if (LIVE) { w('\nWHAT WAS HEARD'); for (const q of d.heard) w(`  bars ${(q.from + 1).toFixed(1)} to ${(q.to + 1).toFixed(1)}: ${heardAs(q.pats)}`); }
  else w(`\nTHE PATTERN, ${d.pat().len} steps, swing ${song().swing || 50}\n${rows()}`);
  w(`\n${steps.length} steps, ${bad} refused`);
  process.exit();
})().catch(e => { w(String(e.stack)); process.exit(1); });
