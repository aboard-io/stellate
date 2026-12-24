// WHAT THE MAP HAS THAT THE SONG'S OWN PAGE HAS NOT (docs/SURFACE.md): the names at the head of each sound, the tools that work on the whole
// song standing over it, the library in its folders at the left (ui/surface-folders.js), and the manual under that. The song grows to
// the right and down, so nothing here moves. (On a phone the library is under the song, and the manual under that.) Defines window.S88SurfaceLand: a function of the page's helpers (g), which gives
// land(w): W is what ui/surface-map.js has laid out, and more is added to it.
(function () {
'use strict';
const msg = window.S88L10n.t;
const Units = window.S88Units;
const M = window.S88, A = window.S88App, C = window.S88C, L = window.S88L, P = window.S88Plain, SI = window.S88SynthIcons, F = window.S88SurfaceFolders, { h, icon } = P;
const GREY = '#4d5358', INK = '#1c1e21', MS = 0.28, HTM = 107;
// the rooms that are for the whole song (ui/rooms.js), each with what it is for
const TOOLS = window.S88L10n.table(() => ([
  ['compose', msg('surface-land-tools-write-a-song'), msg('surface-land-tools-from-a-genre-or-an-idea'), 'pBand'],
  ['harmony', msg('surface-land-tools-all-the-chords'), msg('surface-land-tools-every-chord-and-what-could-come'), 'chord'],
  ['tuning', msg('surface-land-tools-tuning'), msg('surface-land-tools-the-notes-between-the-notes'), 'pTable'],
  ['score', msg('surface-land-tools-score'), msg('surface-land-tools-the-song-on-staves'), 'studyNotes'],
  ['remix', msg('surface-land-tools-remix'), msg('surface-land-tools-its-parts-started-by-hand'), 'loop'],
  ['decks', msg('surface-land-tools-decks'), msg('surface-land-tools-two-songs-and-a-fader'), 'studioTape'],
  ['export', msg('surface-land-tools-export'), msg('surface-land-tools-sound-notes-or-video-as-a'), 'studioPulse']
]));

window.S88SurfaceLand = g => {
const S = () => M.song, { nice, color, U } = g, none = () => '';
const patches = new Map(), patchOf = e => { const i = e.item || {}; if (i.kind !== 'patches') return null; if (!patches.size) for (const p of L.loadPresets('patches') || []) patches.set(String(p.name).toUpperCase(), p.patch || p); return patches.get(String(i.name || e.name).toUpperCase()) || null; };
/** the modules of one of the editor's tabs, laid in BODY (ui/daw.js, drawer) */
function tab(body, name, t) { const was = [U.tab, U.shut, U.t]; U.tab = name; U.shut = false; if (t != null) U.t = t; try { const d = g.drawer(), b = d.querySelector('.body'); b.removeAttribute('data-scroll'); body.replaceWith(b); d.fill(); return b; } finally { [U.tab, U.shut, U.t] = was; } }
/** the song itself: its name, its time and its key, and what is done with it as a whole */
function songCard(body) {
  const s = S(), G = g.G, go = q => () => { if (q.go) q.go(); }, items = window.S88DawFiles.items(g, body).filter(q => q && q.label && !q.omitOnMap);
  body.append(h('div', { class: 'songcard' }, h('div', { class: 'kn' }, h('label', { class: 'fld' }, h('input', { class: 'pl-in', 'aria-label': msg('surface-land-song-name'), value: nice(s.name), maxlength: 24, onchange: e => e.target.value.trim() && g.edit([window.S88Ops.set(['name'], e.target.value.trim())], 'RENAME SONG') }), h('b', null, msg('surface-land-name'))),
    g.K(msg('surface-land-tempo'), ['bpm'], { min: 50, max: 200, def: 120, color: INK, format: v => msg('app-bpm', { n: Math.round(v) }) }), g.K(msg('surface-land-swing'), ['swing'], { min: 50, max: 75, def: 50, color: INK, format: v => Units.percent(v) }), G.pick(msg('surface-land-key'), M.NOTE_NAMES, s.key || 0, i => C.exec('song.modulate', { key: i, scale: S().scale })), G.pick(msg('surface-land-scale'), M.SCALE_NAMES, M.SCALE_NAMES.indexOf(s.scale), i => C.exec('song.modulate', { key: S().key || 0, scale: M.SCALE_NAMES[i] }))),
  h('div', { class: 'acts' }, items.map(q => h('button', { type: 'button', class: 'pl-b', title: q.note || null, onclick: go(q) }, q.label.replace('\u2026', ''))))));
}
return function land(w) {
  const { items, dist, rowY, CH, MOVE, X, songW, busX, H } = w, s = S(), tall = g.tall, add = o => { items.push(o); return o; }, low = CH + 12 + MOVE + 16, [LX, LY0, LW, LH] = tall ? [-600, 0, 13000, 14200] : [-17000, -1500, 14600, 8400],
    end = X.strip.x + X.strip.w;
  // ---- each sound: its head beside its notes, and after its level what is drawn or played as a whole
  const lw = tall ? 190 : 480; let far = end;
  s.tracks.forEach((tr, t) => { const c = color(t), nm = nice(tr.name), top = rowY[t], base = { t, c, of: nm, y: top + low, h: CH }; let x = end + 60;
    add({ id: 't' + t, name: nm, kind: 'track', t, c, icon: SI.of(tr).id, x: 0, y: top, w: songW, h: CH, sig: none });
    add({ ...base, id: `t${t}.head`, name: msg('surface-land-name'), kind: 'head', x: -560, y: top, w: 520, sig: () => g.tick });
    const room = (key, name, words, ic, at = x) => { add({ ...base, id: `t${t}.${key}`, name, words, icon: ic, kind: 'place', room: 'room:' + key, x: at, w: lw, sig: none }); if (at === x) x += lw + 40; };
    if (tr.mode === 4) room('recording', msg('land-record-and-edit'), msg('land-take-it-cut-it-fit-it-to-the-bars'), 'synth:AUDIO', X.source.x);
    else { const host = window.S88Hosts && window.S88Hosts.at(s, t), rack = host && host.kind !== 'drums'; if (host || g.Z.shapeOf(tr)) room('face', msg('land-the-instrument'), host ? nice(host.name) : msg('land-as-large-as-life'), SI.of(tr).id); if (!rack) room('neuron', msg('land-its-voices'), msg('land-and-what-moves-them'), 'synth:VECTOR'); }
    add({ ...base, id: `t${t}.more`, name: msg('app-more'), words: msg('surface-land-tuning-drawn-envelopes-and-the-order'), symbol: SI.of(tr).id, kind: 'drawer', x, w: 1500, sig: () => g.tick, fill: b => { const was = U.t; U.t = t; try { g.D.lay(b, g.withPlugs([], 'sound').concat(g.withPlugs([], 'effects'))); } finally { U.t = was; } } }); far = Math.max(far, x + 1500); });
  // ---- over the song: the song as a whole, and what works on all of it
  const th = 560, tw = tall ? 350 : 900, ty = w.top - 60 - th; let tx = 0; const card = (id, name, words, symbol, cw, fill) => { add({ id, name, words, symbol, of: msg('districts-song'), kind: 'drawer', c: INK, x: tx, y: ty, w: cw, h: th, sig: () => g.tick, fill }); tx += cw + 40; };
  card('song.file', nice(s.name), msg('land-its-tempo-and-key-and-new-open-and-keep'), 'pSong', 660, songCard);
  for (const [key, name, words, ic] of TOOLS) { add({ id: 'room:' + key, name, words, icon: ic, of: msg('districts-song'), kind: 'place', room: 'room:' + key, c: INK, x: tx, y: ty, w: tw, h: th, sig: none }); tx += tw + 40; }
  card('perform', msg('land-perform'), msg('land-moves-to-hold-while-it-plays-and-the-keys'), 'hand', 1500, b => tab(b, 'moves'));
  add({ id: 'mixing', name: msg('surface-land-mixing'), words: msg('surface-land-the-console-groups-and-what-listens'), symbol: 'pMix', of: msg('tabs-mix'), kind: 'drawer', c: INK, x: busX, y: -600, w: 2600, h: 440, sig: () => g.tick, fill: b => tab(b, 'mix') });
  dist.length = 0; const right = busX - 200, bottom = Math.max(...items.filter(i => i.x >= busX).map(i => i.y + i.h)), songBottom = Math.max(H, ...items.filter(i => i.x < right && i.y >= ty).map(i => i.y + i.h));
  dist.push({ id: 'song', name: msg('surface-land-song'), icon: 'pSong', x: -600, y: ty - 40, w: right + 600, h: songBottom - ty + 40 }, { id: 'mix', name: msg('surface-land-mix'), icon: 'pMix', x: busX - 40, y: -640, w: Math.max(w.W, busX + 2600) - busX + 80, h: bottom + 680 },
    { spot: 1, id: 'sound', x: 0, y: low, w: X.colour.x + X.colour.w, h: CH }, { spot: 1, id: 'inserts', x: X.fx.x, y: low, w: end - X.fx.x, h: CH }, { spot: 1, id: 'shared', x: busX, y: 0, w: w.bw, h: bottom }, { spot: 1, id: 'master', x: w.masX, y: w.my, w: w.W - w.masX, h: w.mh });
  // (on a phone the library is under the song, not beside it, and goes down 2000 at a time, so that a new sound seldom moves it)
  const LY = tall ? Math.ceil((Math.max(songBottom, bottom) + 400) / 2000) * 2000 : LY0;
  for (const i of items) i.area = i.x >= busX - 40 ? 'mix' : 'song';
  // ---- the library: every shelf a land, at the left, where the song never reaches
  const roots = []; const folder = (n, up, r) => { const it = add({ id: n.id, name: n.name, icon: n.icon, kind: 'folder', shelf: n.shelf, n: n.n, c: n.c || GREY, up, deep: up ? up.deep + 1 : 0, x: r.x, y: r.y, w: r.w, h: r.h, head: r.head, kids: [], leaf: !n.kids, sig: none }); (up ? up.kids : roots).push(it); return it; };
  const shape = tall ? k => ({ studios: 0.62, racks: 0.62, learn: 0.62, scripts: 0.62, commands: 3 })[k] || 1.25 : k => ({ studios: 1.65, racks: 1.65, learn: 1.65, scripts: 1.65, commands: 3.4 })[k] || 2.1;
  const shelves = ((g.browse || {}).shelves || []), order = ['sounds', 'genres', 'songs', 'effects', 'studios', 'racks', 'learn', 'pictures', 'scripts', 'parts', 'commands'], tree = F.tree(order.map(id => shelves.find(q => q.id === id))
    .filter(Boolean).map(s => ({ ...s, name: window.S88Finder.shelfLabel(s) })), { patchOf });
  for (const [n, x, y, fw, fh] of F.strips(tree.filter(n => n.id !== 'yours'), LX, LY, LW, LH, 1.35)) place(n, x, y, fw - 170, fh - 170); const own = tree.find(n => n.id === 'yours'); if (own) place(own, LX + LW, LY, 1400, 2200);
  function place(n, x, y, fw, fh) { const { folders, tiles } = F.lay(n, x, y, fw, fh, { shape }), of = new Map(); for (const r of folders) of.set(r, folder(r.node, r.up && of.get(r.up), r));
    for (const r of tiles) { const up = of.get(r.up), e = r.e, p = patchOf(e); up.kids.push(add({ id: e.id, name: e.name, about: e.about, of: up.name, kind: 'tile', e, up, shelf: up.shelf, icon: p ? SI.ofPatch(p).id : up.shelf === 'genres' ? up.icon : e.icon || up.icon, c: up.c, x: r.x, y: r.y, w: r.w, h: r.h, sig: () => g.near.sig(e) })); } }
  // ---- the manual, under it: a chapter is as wide as it is long, its words in columns
  let foot = Math.max(H, LY + LH); const book = g.book; if (book) { const HT = 384 * MS, GAP = 10, y0 = LY + LH + 260, all = book.parts.filter(p => p.chapters.length), chapterW = c => (g.chapter(c).cols * 168 + 14) * MS, need = p => p.chapters.reduce((a, c) => a + chapterW(c) + GAP, 0), widest = p => Math.max(420, ...p.chapters.map(c => chapterW(c) + GAP)), PAD = 24, HEAD = 70;
    const top = add({ id: 'manual', name: msg('surface-land-manual'), icon: 'studyCode', kind: 'folder', shelf: 'manual', c: GREY, deep: 0, x: LX, y: y0, w: LW - 170, h: 0, head: 170, n: all.reduce((a, p) => a + p.chapters.length, 0), kids: [], sig: none }); roots.push(top); const full = LW - 250, PG = 50; let sy = y0 + 170;
    /** chapters in lines no wider than W: [[chapter, its width, line, x]] */ const lined = (p, wide) => { let cx = 0, n = 0; return p.chapters.map(c => { const cw = chapterW(c); if (cx && cx + cw > wide + 1) { cx = 0; n++; } const r = [c, cw, n, cx]; cx += cw + GAP; return r; }); }, count = l => l[l.length - 1][2] + 1;
    /** the narrowest a part can be in N lines */ const narrow = (p, n) => { let lo = widest(p), hi = need(p) + GAP; if (count(lined(p, lo)) <= n) return lo; for (let i = 0; i < 16; ++i) { const m = (lo + hi) / 2; if (count(lined(p, m)) <= n) hi = m; else lo = m; } return hi; };
    const rows = []; let row = [], sum = 0; for (const p of all) { const big = need(p) > full * 1.6; if (row.length && (big || sum + need(p) > full * 1.6)) { rows.push(row); row = []; sum = 0; } row.push(p); sum += need(p); } if (row.length) rows.push(row);
    for (const l of rows) { let n = 1, ws; for (;; ++n) { ws = l.map(p => narrow(p, n) + 2 * PAD); if (ws.reduce((a, b) => a + b, 0) + PG * (l.length - 1) <= full || n > 60) break; } const spare = Math.max(0, full - PG * (l.length - 1) - ws.reduce((a, b) => a + b, 0)) / l.length, fh = HEAD + n * (HT + GAP) + PAD; let sx = LX + 40;
      l.forEach((p, i) => { const bw = ws[i] + spare, f = add({ id: 'part.' + p.id, name: p.title, about: p.about, icon: 'studyCode', kind: 'folder', shelf: 'manual', c: GREY, up: top, deep: 1, n: p.chapters.length, x: sx, y: sy, w: bw, h: fh, head: HEAD, kids: [], leaf: true, sig: none }); top.kids.push(f);
        for (const [c, cw, line, px] of lined(p, bw - 2 * PAD)) { const e = g.chapter(c); f.kids.push(add({ id: 'manual.' + c, name: e.title, about: e.about, of: p.title, kind: 'chapter', ms: MS, e, up: f, c: GREY, x: sx + PAD + px, y: sy + HEAD + line * (HT + GAP), w: cw, h: HT, sig: none })); } sx += bw + PG; }); sy += fh + PG; }
    top.h = sy - y0; foot = Math.max(foot, top.y + top.h); }
  for (const r of roots) (function unit(f) { const all = f.kids.map(k => Math.sqrt(k.w * k.h)).sort((a, b) => a - b); f.unit = f.shelf === 'manual' ? (f.leaf ? HTM : 1400) : all[all.length >> 2] || 1; // (by the smaller of them: all can be read when it opens)
    f.kids.forEach(k => { if (k.kids) unit(k); }); })(r);
  return Object.assign(w, { roots, x0: LX - 100, W: dist[1].x + dist[1].w, songEnd: right, top: Math.min(ty, LY, ...roots.map(q => q.y)) - 60, songTop: ty, foot, low });
};
};
})();
