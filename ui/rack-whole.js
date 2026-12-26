// THE FACE OF A WHOLE INSTRUMENT IN A RACK (docs/RACKS.md, Whole instruments). What it is, its engine and its jacks are
// ui/os/core/rack-whole.js. Here it is drawn: its own panel, the very one it has alone (ui/kit/classic-panel.js for a model's,
// ui/synthbook-sheet.js for a drawing of the Synth Book, ui/west-distributor.js for that one), as large as its rows are high, and beside it one narrow plate with its name and
// its jacks, which is the same for all of them. Alone in a rack it is its own panel and nothing else.
//   of(graph, rack)         its instruments, each { name, whole, node, module, spec, page or west, keys: its own keyboard }
//   html(face, o)           one in a case; own(face, o) the panel by itself. O is what the rack page gives: { jack, dial, reading, track, rack, title, lamps, sel, look }
//   bind(el, faces, hand)   every panel under the hand: HAND is { track, turn(name, set, grip, held), done(), note(n, velocity), off(), say(text) }
//   build(whole, lib)       the rack it ships as, built, and its face: for a picture of it
(function (root) {
'use strict';
const W = () => root.S88Wholes, CL = () => root.S88Classics, SH = () => root.S88Sheet, LB = () => root.S88SynthbookLab, PT = () => root.S88Parts, T = () => root.S88True, R = () => root.S88Racks, WD = () => root.S88WestDistributor;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), f = v => String(Math.round(v * 100) / 100);

const of = (g, rack) => W().list(g).flatMap(x => {
  const module = rack.modules.find(m => m.name === x.name), west = x.whole.lab === 'west', page = !west && x.whole.page ? LB().pageOf(x.whole.page) : null, spec = x.whole.page ? null : CL().defs[x.whole.unit]; if (!module || !west && !page && !spec) return [];
  return [{ name: x.name, whole: x.whole, node: x.node, unit: x.whole.id, module, spec, page, west, keys: page ? page.spec.keys : spec && (spec.keys || (spec.line || {}).pegs), graph: g }];
});
/** the only thing in a rack that has no case: { …face }, or null */
const alone = (g, rack) => { const l = g.matrix || g.case ? [] : of(g, rack); return l.length === 1 && !rack.modules.some(m => m.name !== l[0].name && m.name !== 'KEYS' && m.name !== 'OUT') ? l[0] : null; };
const plain = { chapter: '', year: '', subtitle: '', badge: '' }; // (a panel has its name on it, and not the page's notes)
/** its own panel, at its own size */
const own = (face, o) => face.west
  ? `<section class="wh-sheet" data-rk-module="${esc(face.name)}" data-wh-west="${esc(face.name)}" aria-label="${esc(face.name)}" style="width:${face.whole.w}px;height:${face.whole.h}px"><div class="wd-sheet">${WD().picture(root.S88WestLab.faceOf(face))}</div></section>`
  : face.page
  ? `<section class="wh-sheet sb-sheet" data-rk-module="${esc(face.name)}" data-wh-page="${esc(face.name)}" aria-label="${esc(face.name)}" style="width:${face.whole.w}px;height:${face.whole.h}px">${SH().svg(face.page, SH().stateOf(face.page, LB().faceOf(face)), plain)}</section>`
  : CL().html(face, { ...o, rack: face.node.program || o.rack });

// ---- the plate: the name, what it takes, and at its foot what it gives
/** the jacks that go on it, in the order of os/core/rack-whole.js, and any other that has a cord in it: [jack, label] */
function plugs(face) {
  const w = face.whole, node = new Map(face.graph.nodes.map(n => [n.id, n])), port = j => String((node.get(j.node) || {}).port || ''), used = new Set(), list = [], put = (j, label) => { if (j && !used.has(j)) { used.add(j); list.push([j, label || j.name]); } };
  if (w.own) return [];
  const real = face.module.jacks.filter(j => j.kind !== 'j'), ins = real.filter(j => j.dir === 'in'), outs = real.filter(j => j.dir === 'out');
  put(ins.find(j => port(j) === 'pitch')); put(ins.find(j => port(j) === 'gate'));
  for (const q of w.jacks) put(ins.find(j => (q.port ? port(j) === q.port : j.name === q.name)), q.name);
  for (const j of ins) if (j.wired) put(j);
  if (w.outs.length) for (const [p, label] of w.outs) put(outs.find(j => port(j) === p), label); else for (const j of outs) put(j);
  for (const j of outs) if (j.wired) put(j);
  return list;
}
const PLATE = '#c9ccd1', INK = '#17191d', PATCH = '#26282c';
function plate(face, o, s) {
  const w = s.plate, h = s.h, mid = w / 2, list = plugs(face), P = PT(), ink = [], word = (t, x, y, q = {}) => P.print(t, { x, y, size: 5.4, track: 0.2, wide: 1, anchor: 'middle', ...q });
  const outs = list.filter(([j]) => j.dir === 'out'), ins = list.filter(([j]) => j.dir === 'in'), name = face.name;
  const lamps = o.lamps || [], jacks = [], one = ([j, label], y) => {
    const out = j.dir === 'out', lamp = lamps.find(l => l.at && l.at.some(a => a.node === j.node && a.port === j.port)), wide = Math.min(w - 6, P.wide(label, 5.4, 0.2) + 9);
    ink.push(out ? `<path d="M${f(mid - wide / 2)},${f(y - 22)}h${f(wide)}v41h${f(-wide)}z" style="fill:${PATCH};stroke:none"/><g style="--pt-ink:#f1f2f4">${word(label, mid, y - 13)}</g>` : word(label, mid, y - 13));
    jacks.push(`<div class="wh-jack" style="top:${f(y - 13)}px">${o.jack(face.module, j)}</div>${lamp ? `<div class="wh-lamp" style="top:${f(y - 9)}px">${root.S88RackLamps.html([lamp])}</div>` : ''}`);
  };
  const top = w < 40 ? 0 : s.rows > 1 ? 150 : 28, step = Math.min(64, (h - top - 24 - 6 * !!outs.length) / Math.max(1, list.length));
  ins.forEach((q, i) => one(q, top + 28 + step * i)); outs.forEach((q, i) => one(q, h - 30 - step * (outs.length - 1 - i)));
  const tall = s.rows > 1 || w < 40; ink.push(tall ? word(name, mid + 3, (w < 40 ? h / 2 : 84), { size: 8, track: 0.34, turn: -90 }) : word(name, mid, 21, { size: 4.6, track: 0.1 }));
  return `<div class="wh-plate ${P.metal('satin')}" style="width:${f(w)}px;--ink:${INK};--pt-ink:${INK};${P.plate(PLATE, 3, 'satin')}">${P.screw(mid, 8, 1)}${P.screw(mid, h - 8, 2)}<svg class="pt-ink" aria-hidden="true">${ink.join('')}</svg>
    <button type="button" class="rk-title wh-name" data-rk-title="${esc(face.name)}" aria-pressed="${!!o.sel}" aria-label="${esc(face.name)}" title="${esc(face.name)}" style="height:${tall ? (w < 40 ? h : 150) : 28}px"></button>${jacks.join('')}</div>`;
}
const html = (face, o) => {
  const s = W().size(face.whole);
  return `<div class="wh-unit${o.sel ? ' is-sel' : ''}" data-wh="${esc(face.name)}" data-rk-module="${esc(face.name)}" style="width:${f(s.w)}px;height:${f(s.h)}px"><div class="wh-face" style="width:${f(s.face)}px"><div class="wh-scale" style="width:${face.whole.w}px;height:${face.whole.h}px;transform:scale(${s.k.toFixed(5)})">${own(face, o)}</div></div>${plate(face, o, s)}</div>`;
};

// ---- under the hand
let live = null;
let ends = [];
function stop() { for (const end of ends.splice(0)) end(); if (!live) return; root.cancelAnimationFrame(live.frame); live.level.stop(); live.wave.stop(); live = null; }
function bind(el, faces, hand) {
  stop(); CL().bind(el, faces.filter(q => q.spec), hand.track); const list = [];
  for (const q of faces) if (q.west) {
    const box = el.querySelector(`[data-wh-west="${root.CSS.escape(q.name)}"]`); if (!box) continue;
    ends.push(WD().make({ state: root.S88WestLab.faceOf(q), track: hand.track, turn: (set, grip, held) => hand.turn(q.name, set, grip, held), done: hand.done, note: hand.note, off: hand.off, say: hand.say }).face(box));
  }
  for (const q of faces) if (q.page) {
    const box = el.querySelector(`[data-wh-page="${root.CSS.escape(q.name)}"]`), svg = box && box.querySelector('.sb-svg'); if (!svg) continue;
    const st = SH().stateOf(q.page, LB().faceOf(q)); let held = null;
    ends.push(SH().bind(svg, q.page, st, { turn: (set, grip, held) => hand.turn(q.name, set, grip, held), done: hand.done, note: (n, v) => { held = { at: Date.now() }; hand.note(n, v || 104); }, off: () => { held = null; hand.off(); }, say: hand.say }));
    list.push({ svg, page: q.page, st, held: () => held });
  }
  if (!list.length) return;
  // (what moves on a drawing: its scope and its needle are the track's own sound)
  const own = () => (T().sounds(hand.track) ? { t: hand.track } : null), L = live = { frame: 0, level: T().level(own), wave: T().wave(own), needle: T().needle(), pace: T().pace(el) };
  const run = ts => {
    if (live !== L) return; if (!list[0].svg.isConnected) { stop(); return; }
    const secs = L.pace.due(ts); if (secs) { const on = T().sounds(hand.track), loud = T().loud(L.level.rms()), vu = T().still() ? L.needle.at(loud) : L.needle.to(loud, secs), wave = on ? L.wave.samples() : null; for (const q of list) SH().show(q.svg, q.page, q.st, { on, vu, wave, held: q.held(), step: -1 }); }
    L.frame = root.requestAnimationFrame(run);
  };
  run(0);
}

// ---- one to look at, before it is in the rack
const built = new Map();
const build = (whole, o) => {
  if (!built.has(whole.id)) built.set(whole.id, (async () => { const b = await R().run(await o.read('spl/racks/' + whole.rack + '.spl'), { lib: o.lib }); if (!b.ok || !b.built.length) throw new Error(b.error || whole.title); const g = b.built[0].graph; return { graph: g, face: of(g, R().rackOf(g))[0], about: b.built[0].about || '' }; })());
  return built.get(whole.id);
};
root.S88WholeFace = { of, alone, own, html, bind, stop: () => { stop(); CL().letGo(); }, build, plugs };
})(typeof window !== 'undefined' ? window : globalThis);
