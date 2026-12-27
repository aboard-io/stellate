// A GUEST ARRANGES: a list of commands and hand motions from a file is played on the song view with no page (song-desk.cjs), and each
// says what came of it and what the app would suggest next. The sheet is all that a guest needs to know.
//   node tools/compose/song-guest.cjs --sheet             what can be asked for, written from the graph
//   node tools/compose/song-guest.cjs STEPS.json          { steps: [["section.move", { ... }], ["hand.part", { k, to }], ...] }
'use strict';
const fs = require('fs'), { onLoop, parts, seconds } = require('./song-jobs.cjs'), { inMenu } = require('./arrange.cjs'), w = s => process.stdout.write(s + '\n');
const NAMES = ['Drums', 'Bass', 'Keys', 'Lead'];
const HAND = {
  'hand.part': 'Drag a part along the ruler: { k, to, copy? }. copy: with Alt held, so that the first one stays',
  'hand.partMenu': 'Open the menu of a part and choose a line of it: { k, choose, then?, text? }. Without choose it says what is in it. then: a line of the menu that opens next, such as a transition. text: what is typed, for Rename',
  'hand.partEnd': 'Drag the end of a part: { k, bars }',
  'hand.add': 'The plus after the last part: the last part again, to vary',
  'hand.clip': 'Press a clip or an empty place, or several clips with Shift: { t, bar } or { list: [[t, bar], ...] }',
  'hand.key': 'A key: { key: "delete" | "cmd+d" | "cmd+c" | "cmd+v" | "left" | "right" | "cmd+z" | "escape" }. It works on what is chosen',
  'hand.drag': 'Drag a clip: { t, bar, to, toT?, copy? }',
  'hand.clipEnd': 'Drag the start or the end of a clip: { t, bar, end: "from" | "to", to }',
  'hand.clipMenu': 'Open the menu of a clip and choose: { t, bar, choose }',
  'hand.lane': 'Open the automation of a track and choose what is to move: { t, choose: "Level" | "Pan" | "Cutoff" | "Resonance" | ... }',
  'hand.point': 'Press in a line: a point is put there. { id, bar, val }. val goes from 0 to 1',
  'hand.pointTo': 'Drag a point: { id, bar, to: [bar, val] }',
  'hand.pointOut': 'Press a point twice: it goes. { id, bar }',
  'hand.laneMenu': 'Open the menu of a line and choose: { id, choose }. Without choose it says what is in it',
};
const OF = /^(section\.(add|copy|ghost|move|remove|bars|transition|autoTx|unlink)|scene\.rename|cell\.(move|repeat|trim|split|clear|clearAll|moveAll|set)|auto\.(add|remove|toggle|points|point|pointDel|preset|repeat)|edit\.(undo|redo))$/;
(async () => {
  const d = await onLoop({ wide: 1440 }), { C, hand } = d;
  if (process.argv[2] === '--sheet') {
    w(`The song to begin with is one part of eight bars, LOOP, that four tracks play: ${NAMES.map((n, t) => `t ${t} ${n}`).join(', ')}. k is a part, from 0. A bar is counted from 0.\n`);
    for (const [k, v] of Object.entries(HAND)) w(`${k}  ${v}`);
    for (const c of Object.keys(require('../../ui/spl/commands.json')).filter(id => OF.test(id))) {
      const a = C.help.about(c), l = C.argsOf(c, {}, { now: false });
      w(`${c}  ${a.doc || a.tip || C.describe(c, {}).tip}`);
      for (const q of l) w(`    ${q.name}${q.optional ? '?' : ''}: ${q.type}${q.tip ? '. ' + q.tip : ''}${q.choices ? ' [' + q.choices.map(x => (x && x.value) ?? x).join(', ') + ']' : ''}`);
      for (const x of a.examples || []) w(`    e.g. ${x.say}: ${JSON.stringify(x.args || x.input)}`);
    }
    process.exit();
  }
  const { steps } = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  const start = k => window.S88Edits.sectionStart(d.song(), k), menu = a => { if (a.choose) return d.pick(a.choose); const l = d.items(); d.shut(); return { ok: true, said: l.join(', ') }; };
  const point = a => { const p = d.laneRows().find(q => q.id === line(a.id))?.el.at.points().find(q => Math.abs(q.bar - a.bar) < 0.13); if (!p) throw Error(`There is no point at bar ${a.bar} of ${a.id}`); return { lane: a.id, bar: p.bar, val: p.val }; };
  const line = id => { const l = (d.song().automation || []).map(q => q.id); if (!l.includes(id)) throw Error(`There is no line ${id}: ${l.join(', ') || 'none yet'}`); return id; };
  const does = {
    'hand.part': a => d.rule({ part: a.k }, { bar: start(a.copy || a.to < a.k ? a.to : a.to + 1), parts: true }, a.copy ? { alt: true } : undefined),
    'hand.partMenu': a => { if (!d.song().sections[a.k]) throw Error(`There is no part ${a.k}`); if (a.choose) { const r = inMenu(d, a.k, a.choose); return a.text && r.ok ? d.type(a.text) : a.then && r.ok ? d.pick(a.then) : r; } d.hand.rest('ruler', { part: a.k }); d.pause(); return menu(a); },
    'hand.partEnd': a => d.rule({ part: a.k, end: true }, { bar: start(a.k) + a.bars, parts: true }), 'hand.add': () => d.press('addsec'),
    'hand.clip': a => (a.list || [[a.t, a.bar]]).map(([t, bar], i) => d.at({ t, bar, on: 30 }, i ? { shift: true } : undefined)).map(r => (r.ok ? { ok: true, said: 'chosen' } : r)).at(-1), 'hand.key': a => (d.key(a.key), { ok: true }),
    'hand.drag': a => d.drag({ t: a.t, bar: a.bar, on: 30 }, { t: a.toT ?? a.t, bar: a.to, on: 30 }, a.copy ? { alt: true } : undefined),
    'hand.clipEnd': a => d.drag({ t: a.t, bar: a.bar, end: a.end }, { t: a.t, bar: a.to }), 'hand.clipMenu': a => { d.rest('song', { t: a.t, bar: a.bar, on: 30 }); return menu(a); },
    'hand.lane': a => { d.press(`tr${a.t}.lanes`); if (!d.items().length) d.press(`tr${a.t}.addlane`); const r = menu(a), l = d.song().automation?.at(-1); return a.choose && r.ok && l ? { ok: true, said: 'the line ' + l.id } : r; },
    'hand.point': a => d.at({ lane: line(a.id), bar: a.bar, val: a.val }), 'hand.pointTo': a => d.drag(point(a), { lane: a.id, bar: a.to[0], val: a.to[1] }), 'hand.pointOut': a => d.twice(point(a)),
    'hand.laneMenu': a => { d.press('lane.' + line(a.id)); return menu(a); },
  };
  let bad = 0, changed = 0, i = 0;
  for (const [id, args = {}] of steps) {
    const was = d.song(); let r; d.said.length = 0;
    try { r = does[id] ? does[id](args) || { ok: true } : id.startsWith('hand.') ? { ok: false, why: `There is no ${id}` } : await C.run(id, args); } catch (e) { r = { ok: false, why: e.message }; }
    if (d.items().length) d.shut();
    d.pause();
    const other = d.song() !== was, said = r.said || d.said.at(-1) || ''; if (!r.ok) ++bad; if (other) ++changed;
    const next = C.help.next({ most: 2 }).map(q => `${q.command} ${JSON.stringify(q.args || {})}: ${q.why}`);
    w(`${++i}. ${id} ${JSON.stringify(args)}\n   ${r.ok ? (other ? said || 'done' : 'nothing changed' + (said ? ': ' + said : '')) : 'NO: ' + r.why}${next.length ? '\n   suggests ' + next.join('\n   suggests ') : ''}`);
  }
  w('\nTHE SONG (D drums, B bass, K keys, L lead; DB4 K4: drums and bass for four bars, then keys for four)');
  parts(d).forEach((q, k) => w(`${k}  ${q.name}, ${q.bars} bars from bar ${start(k)}: ${q.plays}${q.into ? ', and out of it ' + q.into : ''}`));
  for (const l of d.song().automation || []) w(`${l.id}  ${NAMES[l.target.track] || ''} ${l.target.param}: ${l.points.map(p => `${p.bar} ${p.val}`).join(', ')}`);
  w(`\n${steps.length} steps, ${bad} refused, ${changed} changed the song, ${seconds(hand.log)} s of hand work`);
  process.exit();
})().catch(e => { w(String(e.stack)); process.exit(1); });
