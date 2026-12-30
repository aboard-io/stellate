// THE FACE OF A WHOLE INSTRUMENT IN A RACK (docs/RACKS.md, Whole instruments). What it is, its engine and its jacks are
// ui/os/core/rack-whole.js. Here it is drawn: its own panel, the very one it has alone (ui/kit/classic-panel.js for a model's,
// ui/synthbook-sheet.js for a drawing of the Synth Book, ui/west-distributor.js for that one), as large as its rows are high, and beside it one narrow plate with its name and
// its jacks, which is the same for all of them. Alone in a rack it is its own panel and nothing else.
//   of(graph, rack)         its instruments, each { name, whole, node, module, spec, page or west, keys: its own keyboard }
//   html(face, o)           one in a case; own(face, o) the panel by itself. O is what the rack page gives: { jack, dial, reading, track, rack, title, lamps, sel, look }
//   bind(el, faces, hand)   every panel under the hand: HAND is { track, turn(name, set, grip, held), done(), note(n, velocity), off(), say(text) }
//   eyes(faces)             what their panels follow of the sound as it is heard, beside the lamps
//   build(whole, lib)       the rack it ships as, built, and its face: for a picture of it
(function (root) {
'use strict';
const W = () => root.S88Wholes, CL = () => root.S88Classics, SH = () => root.S88Wholes.sheet, LB = () => root.S88SynthbookLab, CD = () => root.S88ClassicDrums, PT = () => root.S88Parts, T = () => root.S88True, R = () => root.S88Racks, WD = () => root.S88Wholes.west;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), f = v => String(Math.round(v * 100) / 100);

/** a drum machine's face: X on track T, or, with TR, a track that is in no song. Its knobs and its beat are the machine's own (ui/kit/classic-drums.js) */
const machine = (x, module, t, tr) => { const place = { track: t, unit: W().headOf(x.node), name: x.name, machine: { id: x.whole.machine, ...root.S88DrumMachines.defs[x.whole.machine] }, ...(tr ? { tr } : {}) }; return { place, module: { ...module, knobs: CD().knobs(place) } }; };
const of = (g, rack, t = -1, tr = null) => W().list(g).flatMap(x => {
  if (x.whole.machine) { const m = rack.modules.find(q => q.name === x.name); return !m || t < 0 && !tr ? [] : [{ name: x.name, whole: x.whole, node: x.node, unit: x.whole.id, spec: CL().defs[x.whole.id], graph: g, ...machine(x, m, t, tr) }]; }
  const module = rack.modules.find(m => m.name === x.name), west = x.whole.lab === 'west', page = !west && x.whole.page ? LB().pageOf(x.whole.page) : null, spec = x.whole.page ? null : CL().defs[x.whole.unit]; if (!module || !west && !page && !spec) return [];
  return [{ name: x.name, whole: x.whole, node: x.node, unit: x.whole.id, module, spec, page, west, keys: page ? page.spec.keys : spec && (spec.keys || (spec.line || {}).pegs), graph: g }];
});
/** the only thing in a rack that has no case: { …face }, or null. NARROW: laid out for a phone, where it has such a layout */
const alone = (g, rack, t, narrow = false) => { const l = g.matrix || g.case ? [] : of(g, rack, t); const q = l.length === 1 && !rack.modules.some(m => m.name !== l[0].name && m.name !== 'KEYS' && m.name !== 'OUT') ? l[0] : null; return q && narrow && q.spec && q.spec.phone ? { ...q, spec: { ...q.spec, ...q.spec.phone } } : q; };
const plain = { chapter: '', year: '', subtitle: '', badge: '' }; // (a panel has its name on it, and not the page's notes)
/** its own panel, at its own size */
const own = (face, o) => face.west
  ? `<section class="wh-sheet" data-rk-module="${esc(face.name)}" data-wh-west="${esc(face.name)}" aria-label="${esc(face.name)}" style="width:${face.whole.w}px;height:${face.whole.h}px"><div class="wd-sheet">${WD().picture(root.S88WestLab.faceOf(face))}</div></section>`
  : face.page
  ? `<section class="wh-sheet sb-sheet" data-rk-module="${esc(face.name)}" data-wh-page="${esc(face.name)}" aria-label="${esc(face.name)}" style="width:${face.whole.w}px;height:${face.whole.h}px">${SH().svg(face.page, SH().stateOf(face.page, LB().faceOf(face)), plain)}</section>`
  : CL().html(face, face.place ? { ...o, ...CD().shown, place: face.place, rack: '' } : { ...o, rack: face.node.program || o.rack });

/** what a panel's hands start from, some of which is on no part of its picture */
const from = face => (face.spec ? JSON.stringify(face.node.config ?? '') : face.west ? JSON.stringify(root.S88WestLab.faceOf(face)) : face.page ? JSON.stringify(SH().stateOf(face.page, LB().faceOf(face))) : '');

// ---- the plate: the name, what it takes, and at its foot what it gives
/** the jacks that go on it, in the order of os/core/rack-whole.js, and any other that has a cord in it: [jack, label] */
function plugs(face) {
  const w = face.whole, node = new Map(face.graph.nodes.map(n => [n.id, n])), port = j => String((node.get(j.node) || {}).port || ''), used = new Set(), list = [], put = (j, label) => { if (j && !used.has(j)) { used.add(j); list.push([j, label || j.name]); } };
  if (w.own) return [];
  const real = face.module.jacks.filter(j => j.kind !== 'j'), ins = real.filter(j => j.dir === 'in'), outs = real.filter(j => j.dir === 'out');
  if (w.machine) for (const q of w.jacks) { put(ins.find(j => port(j) === q.port), q.name); put(outs.find(j => j.name === q.name)); }
  put(ins.find(j => port(j) === 'pitch')); put(ins.find(j => port(j) === 'gate'));
  for (const q of w.jacks) put(ins.find(j => (q.port ? port(j) === q.port : j.name === q.name)), q.name);
  for (const j of ins) if (j.wired) put(j);
  if (w.outs.length) for (const [p, label] of w.outs) put(outs.find(j => port(j) === p), label); else for (const j of outs) put(j);
  for (const j of outs) if (j.wired) put(j);
  return list;
}
const PLATE = '#c9ccd1', INK = '#17191d', PATCH = '#26282c';
/** a drum machine's: a row for each drum, what strikes it on the left and the drum by itself on the right, and at the foot all of it */
function pairs(face, o, s) {
  const w = s.plate, h = s.h, P = PT(), W2 = face.whole, l = plugs(face), top = 48, step = (h - top - 20) / (W2.jacks.length + 1), ink = [], jacks = [], X = [w * .27, w * .73];
  const word = (t, x, y, q = {}) => P.print(t, { x, y, size: 5, track: 0.12, wide: 1, anchor: 'middle', ...q }), put = (q, x, y) => { if (q) jacks.push(`<div class="wh-jack" style="left:${f(x - 15)}px;width:30px;top:${f(y - 13)}px">${o.jack(face.module, q[0])}</div>`); }, find = (dir, name) => l.find(([j, n]) => j.dir === dir && n === name);
  ink.push(word(face.name, w / 2, 21, { size: face.name.length > 14 ? 5 : 5.6, track: 0.1 }), word('STRIKE', X[0], 38, { size: 4.4 }), `<path d="M${f(w * .5)},29V${f(h - 16)}H${f(w - 4)}V29z" style="fill:${PATCH};stroke:none"/><g style="--pt-ink:#f1f2f4">${word('OUT', X[1], 38, { size: 4.4 })}</g>`);
  W2.jacks.forEach((q, i) => { const y = top + step * (i + .5); put(find('in', q.name), X[0], y); put(find('out', q.name), X[1], y); ink.push(`<rect x="${f(w / 2 - 9)}" y="${f(y - 5.5)}" width="18" height="11" rx="2" style="fill:${PLATE};stroke:none"/>`, word(q.name, w / 2, y + 2, { size: 5 })); });
  const y = top + step * (W2.jacks.length + .5); ink.push(`<path d="M4,${f(y - 15)}H${f(w - 4)}V${f(h - 16)}H4z" style="fill:${PATCH};stroke:none"/><g style="--pt-ink:#f1f2f4">${word('L', w * .5 - 6, y + 2, { size: 5 })}${word('R', w * .5 + 6, y + 2, { size: 5 })}</g>`); put(find('out', 'OUT L'), X[0], y); put(find('out', 'OUT R'), X[1], y);
  return [ink, jacks, 28];
}
function plate(face, o, s) {
  const w = s.plate, h = s.h, mid = w / 2, P = PT(); if (face.whole.machine) return board(face, o, s, ...pairs(face, o, s));
  const list = plugs(face), ink = [], word = (t, x, y, q = {}) => P.print(t, { x, y, size: 5.4, track: 0.2, wide: 1, anchor: 'middle', ...q });
  const outs = list.filter(([j]) => j.dir === 'out'), ins = list.filter(([j]) => j.dir === 'in'), name = face.name;
  const lamps = o.lamps || [], jacks = [], one = ([j, label], y) => {
    const out = j.dir === 'out', lamp = lamps.find(l => l.at && l.at.some(a => a.node === j.node && a.port === j.port)), wide = Math.min(w - 6, P.wide(label, 5.4, 0.2) + 9);
    ink.push(out ? `<path d="M${f(mid - wide / 2)},${f(y - 22)}h${f(wide)}v41h${f(-wide)}z" style="fill:${PATCH};stroke:none"/><g style="--pt-ink:#f1f2f4">${word(label, mid, y - 13)}</g>` : word(label, mid, y - 13));
    jacks.push(`<div class="wh-jack" style="top:${f(y - 13)}px">${o.jack(face.module, j)}</div>${lamp ? `<div class="wh-lamp" style="top:${f(y - 9)}px">${root.S88RackLamps.html([lamp])}</div>` : ''}`);
  };
  const top = w < 40 ? 0 : s.rows > 1 ? 150 : 28, step = Math.min(64, (h - top - 24 - 6 * !!outs.length) / Math.max(1, list.length));
  ins.forEach((q, i) => one(q, top + 28 + step * i)); outs.forEach((q, i) => one(q, h - 30 - step * (outs.length - 1 - i)));
  const tall = s.rows > 1 || w < 40; ink.push(tall ? word(name, mid + 3, (w < 40 ? h / 2 : 84), { size: 8, track: 0.34, turn: -90 }) : word(name, mid, 21, { size: 4.6, track: 0.1 }));
  return board(face, o, s, ink, jacks, tall ? (w < 40 ? h : 150) : 28);
}
/** the plate itself: INK and JACKS on it, and its NAME to take hold of, so many px of it */
function board(face, o, s, ink, jacks, name) {
  const w = s.plate, h = s.h, mid = w / 2, P = PT();
  return `<div class="wh-plate ${P.metal('satin')}" style="width:${f(w)}px;--ink:${INK};--pt-ink:${INK};${P.plate(PLATE, 3, 'satin')}">${P.screw(mid, 8, 1)}${P.screw(mid, h - 8, 2)}<svg class="pt-ink" aria-hidden="true">${ink.join('')}</svg>
    <button type="button" class="rk-title wh-name" data-rk-title="${esc(face.name)}" aria-pressed="${!!o.sel}" aria-label="${esc(face.name)}" title="${esc(face.name)}" style="height:${name}px"></button>${jacks.join('')}</div>`;
}
const html = (face, o) => {
  const s = W().size(face.whole);
  return `<div class="wh-unit${o.sel ? ' is-sel' : ''}" data-wh="${esc(face.name)}" data-rk-module="${esc(face.name)}" style="width:${f(s.w)}px;height:${f(s.h)}px"><div class="wh-face" style="width:${f(s.face)}px"><div class="wh-scale" style="width:${face.whole.w}px;height:${face.whole.h}px;transform:scale(${s.k.toFixed(5)})">${own(face, o)}</div></div>${plate(face, o, s)}</div>`;
};

// ---- under the hand
let live = null;
/** what the drawings last showed, and of which track @type {{ t: number, now: any } | null} */
let last = null;
let kept = new Map(); // (each drawing that has its hands: what ends them, and what of it moves)
const still = () => { if (!live) return; root.cancelAnimationFrame(live.frame); clearTimeout(live.nap); live.level.stop(); live.wave.stop(); live = null; };
function stop() { for (const q of kept.values()) q.end(); kept.clear(); still(); }
/** FACES in EL under the hand. A drawing that is still the one it was keeps the hands it has */
function bind(el, faces, hand) {
  const was = kept; kept = new Map(); CL().bind(el, faces.filter(q => q.spec), hand.track, hand);
  const put = (box, take) => kept.set(box, was.get(box) || take());
  for (const q of faces) if (q.west) {
    const box = el.querySelector(`[data-wh-west="${root.CSS.escape(q.name)}"]`); if (!box) continue;
    put(box, () => ({ end: WD().make({ state: root.S88WestLab.faceOf(q), track: hand.track, turn: (set, grip, held) => hand.turn(q.name, set, grip, held), done: hand.done, note: hand.note, off: hand.off, say: hand.say }).face(box) }));
  }
  for (const q of faces) if (q.page) {
    const box = el.querySelector(`[data-wh-page="${root.CSS.escape(q.name)}"]`), svg = box && box.querySelector('.sb-svg'); if (!svg) continue;
    put(box, () => {
      const st = SH().stateOf(q.page, LB().faceOf(q)); let held = null;
      const end = SH().bind(svg, q.page, st, { turn: (set, grip, held) => hand.turn(q.name, set, grip, held), done: hand.done, note: (n, v) => { held = { at: Date.now() }; hand.note(n, v || 104); }, off: () => { held = null; hand.off(); }, say: hand.say }); if (last && last.t === hand.track) SH().show(svg, q.page, st, { ...last.now, held: null }); // (a sheet drawn anew is as lit as the one before it: no flash)
      return { end, moves: { svg, page: q.page, st, held: () => held } };
    });
  }
  for (const [box, q] of was) if (!kept.has(box)) q.end();
  const list = [...kept.values()].flatMap(q => q.moves || []);
  if (live && live.list.length === list.length && list.every((q, i) => q === live.list[i])) return;
  still(); if (!list.length) return;
  // (what moves on a drawing: its scope and its needle are the track's own sound)
  const own = () => (T().sounds(hand.track) ? { t: hand.track } : null), L = live = { list, frame: 0, nap: 0, woke: 0, level: T().level(own), wave: T().wave(own), needle: T().needle(), pace: T().pace(el) };
  const run = ts => {
    if (live !== L) return; if (!list[0].svg.isConnected) { stop(); return; }
    // (a second after its last sound nothing on it moves: then it looks a few times a second whether it is played, and draws nothing)
    if (T().sounds(hand.track) || list.some(q => q.held()) || !L.woke) L.woke = ts || 1;
    else if (ts - L.woke > 1000) { L.nap = setTimeout(() => { L.frame = root.requestAnimationFrame(run); }, 120); return; }
    L.frame = root.requestAnimationFrame(run); // (first: a fault in one frame does not stop the rest)
    const secs = L.pace.due(ts); if (secs) { const on = T().sounds(hand.track), loud = T().loud(L.level.rms()), vu = T().still() ? L.needle.at(loud) : L.needle.to(loud, secs), wave = on ? L.wave.samples() : null; last = { t: hand.track, now: { on, vu, wave, held: null, step: -1 } }; for (const q of list) SH().show(q.svg, q.page, q.st, { on, vu, wave, held: q.held(), step: -1 }); }
  };
  run(0);
}

// ---- one to look at, before it is in the rack
const built = new Map();
const build = (whole, o) => {
  if (whole.machine && !built.has(whole.id)) built.set(whole.id, (async () => { // (its own kit, and a bar with nothing in it yet)
    const kit = (root.S88Drawers ? await root.S88Drawers.ready('kits') : JSON.parse(await o.read('presets/kits.json'))).find(k => k.name === whole.kit), g = root.S88RackTracks.bare(whole.id), tr = { mode: 3, kit: kit.kit, cur: 0, shuffle: 0, patterns: [{ name: 'A', len: 16, notes: [], mangles: [], lanes: [], subs: [] }] };
    return { graph: g, face: of(g, R().rackOf(g), -1, tr)[0], about: kit.about }; })());
  if (!built.has(whole.id)) built.set(whole.id, (async () => { const b = await R().run(await o.read('spl/racks/' + whole.rack + '.spl'), { lib: o.lib }); if (!b.ok || !b.built.length) throw new Error(b.error || whole.title); const g = b.built[0].graph; return { graph: g, face: of(g, R().rackOf(g))[0], about: b.built[0].about || '' }; })());
  return built.get(whole.id);
};
/** what a face of FACES shows of the sound itself: readings of its unit's outputs, for ui/kit/rack-lamps.js. SEEN is each as the newest note has it, null in silence */
const eyes = faces => faces.flatMap(q => ((q.spec || {}).eyes || []).map((o, i) => { q.seen = q.seen || q.spec.eyes.map(() => null); return { id: q.name + '|eye ' + o, at: [{ node: W().headOf(q.node) + '.o_' + o, port: 0 }], hear: v => { q.seen[i] = v; } }; }));
root.S88WholeFace = { eyes, of, alone, own, from, html, bind, stop: () => { stop(); CL().letGo(); }, build, plugs };
})(typeof window !== 'undefined' ? window : globalThis);
