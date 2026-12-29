// THE MAP of the room (docs/ROOM-PLAN.md, "Testing through the graph", 1): the kinds of thing, the relations between them, and for each
// relation who can bear it. Said twice, by two that do not know of each other:
//   says   what the thing says of itself: its thing.spl, and its half of the engine
//   asks   what the commands let one do, asked of the commands with the thing standing there
// Where the two differ is a refusal that is missing, or a way in that is shut. tools/room-proof.mjs map writes it as docs/ROOM-PROOF.md.
import { readFileSync, readdirSync } from 'node:fs';
import { names, load } from '../../tools/table-things.mjs';

const wood = new URL('../../src/stellate88/table/', import.meta.url), heads = Object.fromEntries(readdirSync(wood).filter(f => f.endsWith('.h')).map(f => [f, readFileSync(new URL(f, wood), 'utf8')]));
/** the file of a class of the engine's, by the name that thing.spl gives */
const header = native => { const cls = String(native || '').split(/[-_]/).map(q => q.charAt(0).toUpperCase() + q.slice(1)).join(''); return heads[cls + '.h'] || (native && Object.values(heads).find(s => new RegExp(`class ${cls}\\b[^;]*\\{`).test(s))) || ''; };
const LIMBS = ['DRUMHEAD', 'MOUTH', 'SLIDE', 'BOW', 'STOPS', 'PICK', 'WIRES'];
const body = (src, head) => { const i = src.search(head); if (i < 0) return ''; let k = src.indexOf('{', i), n = 0; const from = k; for (; k < src.length; ++k) { if (src[k] === '{') ++n; else if (src[k] === '}' && !--n) break; } return src.slice(from, k + 1); };

/** what sort of thing it is. Everything that joins two is tried between every two sorts */
const CLASS = {
  struck: 'piano marimba vibraphone gong tongues snare kick springdrum chimes', blown: 'automaton trumpet flugelhorn cornett horn tuba bagpipe-trumpet trombone clarinet saxophone airbed pipes', bowed: 'cello harp guitar', electric: 'clavinet', tape: 'tape',
  machine: 'anvil axe boot bow cam cog comb fan fingers flywheel foot geneva mainspring mallets marbles needleplate pegwheel pendulum picks quills robot singwheel slide stepgears sticks tuner', loose: 'ball paper the-drop', optical: 'pane prism lens mirror glasswheel kaleidoscope', end: 'in out',
};
/** (an instrument made of parts, by its family) */
const FAMILY = { woodwind: 'blown', brass: 'blown', string: 'bowed', guitar: 'bowed', hand: 'machine' };
export const classOf = id => { const own = Object.keys(CLASS).find(k => CLASS[k].split(' ').includes(id)), q = own ? null : load(id).instrument; return own || (q ? FAMILY[q.family] || 'struck' : 'none'); };

/** each kind, and what it says of itself */
export const KINDS = names().map(id => {
  const t = load(id).thing, src = header(t.native), player = /: public Player\b/.test(src), has = re => re.test(src), grip = body(src, /bool grip\(/);
  return { ...t, class: classOf(id), player, src: !!src, dials: t.dials, engine: {
    key: has(/void key\(/) && !player, struck: has(/bool struck\(/), heard: has(/w\.heard\(/), knocked: has(/void knocked\(/) || player, wetted: has(/void wetted\(/), wind: has(/w\.wind\(/), blows: has(/blows\(\s*(const )?World/), hits: has(/w\.blow\(/) && !player, prints: has(/w\.hit\(/), hand: has(/void hand\(/),
    grips: LIMBS.filter(l => new RegExp(`\\b${l}\\b`).test(grip)), takes: player ? LIMBS.filter(l => new RegExp(`(?:offers|hold|reach|Part|part)[^;\\n]*\\b${l}\\b`).test(src)) : [] } };
});
/** what the song needs before a thing can stand: a machine is the face of a lab in it */
export const before = id => (id === 'machine' ? [['insert.add', { g: -1, type: 'VERBLAB' }]] : []);
export const kindOf = id => KINDS.find(k => k.id === id);
/** what of a kind can be broken, as room.wear asks for it; a string where nothing else is said */
const BROKEN = { automaton: 'jaw', robot: 'finger', singer: 'leak', baritone: 'leak', choristers: 'leak', giant: 'leak', kettle: 'leak' };
export const breaks = id => BROKEN[id] || 'string';
/** a track can play it: its engine has a use for keys. Not a hand, which needs something to tap, nor the fan and the tremolo wheel, whose own switch gives them to the keys, nor The Drop, whose strings only sing along */
export const plays = k => (k.engine.key || k.id === 'speaker') && !['fan', 'quills', 'tapper', 'the-drop'].includes(k.id);
const plain = k => k.class === 'end', nothing = s => /^Nothing\b/.test(String(s || '').trim());

// ---------------------------------------------------------------- the relations
/** says(k): what the thing says. ask(m, slot, k, other): the command, as [id, args], that would make it so, or null. there(m, slot, k, other): it is so now.
 *  first: what has to be done before, as commands. idle: a refusal that is right (nothing strikes, so there is nothing to write). with: the kinds that may be at the other end, for what joins two. seen: only the engine knows whether it came about (sound.mjs) */
/** where the teeth of two meet, both rims go by as fast: worked out from what the engine is told, and from where the rims are */
const bitten = (m, a, b) => {
  const s = m.table(), told = JSON.parse(m.T.spec(s, m.M.song)).things, [p, q] = [a, b].map(k => ({ rims: m.T.rims(m.T.at(s, k)), pace: told.find(t => t.slot === k)?.train?.[1] ?? 1, arbors: kindOf(m.T.at(s, k).kind).gear.arbors || [] }));
  const meets = p.rims.flatMap((x, i) => q.rims.map((y, j) => [Math.abs(Math.hypot(x.x - y.x, x.y - y.y) - x.r - y.r), i, j])).sort((x, y) => x[0] - y[0])[0]; if (!meets || meets[0] > 0.5) return true; // (joined some other way)
  return Math.abs(p.pace * (p.arbors[meets[1]]?.[2] ?? 1) - q.pace * (q.arbors[meets[2]]?.[2] ?? 1)) < 1e-3;
};
const at = (m, slot) => m.T.at(m.table(), slot), first = (k, of) => k[of]?.[0];
export const RELATIONS = [
  { id: 'stands at', of: 'a track plays it', says: k => plays(k), ask: (m, slot) => ['stand.by', { slot, fresh: true }], there: (m, slot) => m.A.standBy(slot).length >= 1 && m.w.S88Hosts.expand(m.M.song, false).tracks.some(t => t.stands === slot) },
  { id: 'gives', of: 'a string from it', says: k => k.outs.length > 0, with: k => k.ins.length > 0, ask: (m, slot, k, o) => ['room.tie', { from: slot, to: o.slot }], there: (m, slot, k, o) => m.table().strings.some(q => q[0] === slot && q[2] === o.slot && !q[5]) },
  { id: 'takes in', of: 'a string to it', says: k => k.ins.length > 0, with: k => k.outs.length > 0, ask: (m, slot, k, o) => ['room.tie', { from: o.slot, to: slot }], there: (m, slot, k, o) => m.table().strings.some(q => q[0] === o.slot && q[2] === slot && !q[5]) },
  { id: 'belts', of: 'a belt round both', says: k => !!k.belt, with: k => !!k.belt, ask: (m, slot, k, o) => ['room.tie', { from: slot, to: o.slot, belt: true }], there: (m, slot, k, o) => m.table().strings.some(q => q[0] === slot && q[2] === o.slot && q[5]) },
  { id: 'turns', of: 'its teeth in another’s', says: k => !!k.gear, with: k => !!k.gear, ask: (m, slot, k, o) => { const { T } = m, a = at(m, slot), b = at(m, o.slot); return T.rims(a).length && T.rims(b).length ? { near: [slot, o.slot] } : ['room.shift', { slot, x: b.x, y: b.y }]; }, there: (m, slot, k, o) => { const q = m.T.trains(m.table()); return !!q[slot] && q[slot].root === q[o.slot]?.root && bitten(m, slot, o.slot); } },
  { id: 'is pushed', of: 'the rod of a cam turns a dial of it', says: k => k.dials.some(d => (d.curve === 'linear' || d.curve === 'exp') && k.gear?.steps !== d.id), partner: 'cam', ask: (m, slot, k, o) => ({ rod: [o.slot, slot] }), there: (m, slot, k, o) => m.T.leans(m.table(), at(m, o.slot))?.slot === slot },
  { id: 'is struck', of: 'a machine hits it', says: k => k.engine.struck, seen: true, partner: 'mallets', ask: (m, slot, k, o) => ({ beside: [o.slot, slot] }) },
  { id: 'is held', of: 'a player has hold of it', says: k => k.engine.grips.length > 0, seen: true, partner: k => KINDS.find(p => p.player && p.engine.takes.some(l => k.engine.grips.includes(l)))?.id, ask: (m, slot, k, o) => ({ beside: [o.slot, slot] }) },
  { id: 'hears', of: 'it answers what sounds near it', says: k => k.engine.heard, seen: true, ask: () => null },
  { id: 'is blown on', of: 'a fan stands before it', says: k => !nothing(k.when.blown), engine: k => k.engine.wind, seen: true, partner: 'fan', ask: (m, slot, k, o) => ({ beside: [o.slot, slot] }) },
  { id: 'is wet', of: 'water is poured on it', says: k => !nothing(k.when.wet), engine: k => k.engine.wetted, seen: true, ask: (m, slot) => { const t = at(m, slot); return ['room.pour', { x: t.x, y: t.y, grams: 20 }]; }, there: m => !!m.table().pour },
  { id: 'is thrown at', of: 'a brick', says: k => k.solids.length > 0 || !!k.gear, ask: (m, slot) => ['room.throw', { what: 'brick', slot }], there: m => m.table().thrown?.length >= 1 },
  { id: 'has laid on it', of: 'what is put in, on or through it', says: k => !!k.lays?.length, ask: (m, slot, k) => { const what = first(k, 'lays') || 'bolt', q = k.takes?.[0]; return ['room.lay', { slot, what, key: q ? (q.lo + q.hi) / 2 : 60, along: 40 }]; }, there: (m, slot) => at(m, slot).lies?.length > 0 },
  { id: 'is plucked', of: 'a finger on its strings', says: k => !!k.strings, still: true, ask: (m, slot, k) => ['room.pluck', { slot, key: k.strings?.[0] ?? 60, along: 30 }] },
  { id: 'is made of', of: 'a part in another material', says: k => !!k.made?.length, ask: (m, slot, k) => { const q = first(k, 'made'); return ['room.make', { slot, part: q?.part || 'BELL', of: q?.of[1] || 'maple' }]; }, there: (m, slot) => Object.keys(at(m, slot).made || {}).length > 0 },
  { id: 'wears', of: 'it is broken, and mended', says: k => !!k.wears, ask: (m, slot, k) => { const own = Object.entries(k.wear || {}).find(([, v]) => v.depth); return ['room.wear', own ? { slot, what: own[0], which: own[1].at, how: own[1].depth } : { slot, what: breaks(k.id), which: 60, how: 1 }]; }, there: (m, slot) => at(m, slot).worn?.length > 0 },
  { id: 'reads paper', of: 'a roll of it', says: k => !!k.roll, ask: (m, slot) => ['room.roll', { slot, notes: [0, 60, 2, 90, 4, 64, 2, 90, 8, 67, 4, 90], length: 16, again: true }], there: (m, slot) => !!at(m, slot).roll },
  { id: 'has pegs', of: 'a peg at a step', says: k => !!k.pins, ask: (m, slot) => ['room.pin', { slot, step: 3, high: 55 }], there: (m, slot) => at(m, slot).pins.some(q => q[0] === 3) },
  { id: 'is written down', of: 'its strokes as notes', says: k => !!k.prints, engine: k => k.engine.prints, partner: k => (k.belt || k.gear ? 'mainspring' : undefined), first: (m, slot, k, o) => (o ? [['room.tie', { from: o.slot, to: slot, belt: true }]] : []), idle: /no strokes/, ask: (m, slot) => ['room.print', { slot }] },
  { id: 'has a dial', of: 'a dial turned', says: k => k.dials.length > 0, ask: (m, slot, k) => ['room.set', { slot, key: k.main || 'SPEED', value: 37 }], there: (m, slot, k) => at(m, slot).set[k.main] === 37 },
  { id: 'keeps a move', of: 'a dial’s moves, kept', says: k => k.dials.length > 0, ask: (m, slot, k) => ['room.gesture', { slot, key: k.main || 'SPEED', list: [0, 10, 4, 80] }], there: (m, slot) => !!m.table().gestures?.some(g => g[0] === slot) },
  { id: 'has a preset', of: 'all its dials at once', says: k => k.presets.length > 0, ask: (m, slot, k) => ['room.preset', { slot, name: m.T.kind(k.id).presets[0]?.[0] || 'Summer' }] },
  { id: 'is chosen', of: 'the track’s notes go to it', says: k => !plain(k) && !['rack', 'baffle', 'desk', 'machine', 'looper', 'stepseq', 'drumgrid', 'screen', 'projector', 'cloth', 'glitch'].includes(k.id), ask: (m, slot) => ['room.choose', { slot }], there: (m, slot) => m.table().chosen === slot },
];
/** named in the plan, and nothing there bears them yet */
export const TO_COME = { records: 'a string into the tape machine is all there is today (takes in)', shows: 'the television', 'points at': 'the camera', 'looks through': 'the kaleidoscope and the glass' };

// ---------------------------------------------------------------- standing something beside something, by commands alone
/** the commands that bring a wheel into another's teeth, a rod to what it pushes, or a machine within reach. Several places are tried, since something may be in the way.
 *  go(id, args) runs one */
export async function join(m, how, go = m.did) {
  const { T } = m, [what, [a, b]] = Object.entries(how)[0], turns = [0, 90, 180, 270];
  if (what === 'near') for (const w of [0, 360, 45, 315, 90, 270, 135, 180]) {
    const s = m.table(), A = T.at(s, a), B = T.at(s, b), p = T.rims(A)[0], q = T.rims(B)[0], d = p.r + q.r, u = w * Math.PI / 180;
    if (w === 0) { await go('room.turn', { slot: a, value: 0 }); await go('room.turn', { slot: b, value: 180 }); continue; } // (what stands at their rims looks away from the other)
    await go('room.move', { slot: a, x: q.x + Math.cos(u) * d - (p.x - A.x), y: q.y + Math.sin(u) * d - (p.y - A.y) });
    const l = T.trains(m.table()); if (l[a]?.root === l[b]?.root) return;
  }
  if (what === 'rod') for (const w of turns) {
    const s = m.table(), A = T.at(s, a), B = T.at(s, b), u = w * Math.PI / 180, end = T.arm(A) + T.kind(A.kind).lever, half = Math.max(...T.sizeOf(B).slice(0, 2)) / 2;
    await go('room.turn', { slot: a, value: w });
    for (const f of [1, 0.7, 0.4]) { await go('room.move', { slot: a, x: B.x - Math.cos(u) * (end + half * f), y: B.y - Math.sin(u) * (end + half * f) }); if (T.leans(m.table(), T.at(m.table(), a))?.slot === b) return; }
  }
  if (what === 'beside') { const s = m.table(), B = T.at(s, b); await go('room.move', { slot: a, x: B.x, y: B.y + 5 }); }
}

// ---------------------------------------------------------------- the two held against each other
/** whether the commands would do it: true, or why not. The thing stands there already */
const asked = (m, rel, slot, k, o) => { const q = rel.ask(m, slot, k, o); if (!q) return null; if (!Array.isArray(q)) return !!(o && (q.near || q.rod || q.beside)); const c = m.C.checkArgs(q[0], q[1]); if (c.length) return c[0]; return m.C.when(q[0], q[1]) ? true : m.C.whyNot(q[0], q[1]) || 'refused, and not a word'; };
/** the map: { rows: [{ kind, class, cells: { relation: { says, asks, why } } }], differ: [{ relation, kind, says, asks, why }], ms } */
export async function map(m) {
  const t0 = Date.now(), rows = [], differ = [];
  for (const k of KINDS) {
    m.fresh(); await m.did('room.add', { kind: k.id === 'fan' ? 'pendulum' : 'fan', x: 60, y: 60 }); if (k.id === 'fan') await m.did('room.add', { kind: 'harp' }); const other = m.table().things.find(t => t.kind === (k.id === 'fan' ? 'harp' : 'fan'));
    for (const x of before(k.id)) await m.did(...x);
    if (!plain(k)) await m.did('room.add', { kind: k.id });
    const slot = m.table().things.find(t => t.kind === k.id)?.slot, cells = {}; if (slot == null) { differ.push({ relation: 'is there', kind: k.id, says: true, asks: false, why: 'it cannot be stood in the room' }); continue; }
    for (const rel of RELATIONS) {
      const says = !!rel.says(k), engine = rel.engine ? !!rel.engine(k) : null, w = rel.with ? { slot: rel.id === 'gives' ? m.table().things.find(t => t.kind === 'out').slot === slot ? other.slot : m.table().things.find(t => t.kind === 'out').slot : rel.id === 'takes in' ? k.id === 'in' ? other.slot : m.table().things.find(t => t.kind === 'in').slot : other.slot } : null;
      const r = rel.seen || (rel.partner && !rel.first) || rel.id === 'turns' ? null : asked(m, rel, slot, k, w), asks = r === null ? null : r === true;
      cells[rel.id] = { says, asks, engine, why: r === true ? '' : r };
      if (asks !== null && asks !== says) differ.push({ relation: rel.id, kind: k.id, says, asks, why: r === true ? '' : String(r) });
      if (engine !== null && engine !== says) differ.push({ relation: rel.id, kind: k.id, says, engine, why: engine ? 'its thing.spl says nothing of it, and its engine does it' : 'its thing.spl promises it, and its engine has no call for it' });
    }
    rows.push({ kind: k.id, class: k.class, cells });
  }
  return { rows, differ, ms: Date.now() - t0 };
}
