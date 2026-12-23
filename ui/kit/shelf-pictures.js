// The Library's pictures (ui/kit/shelf.js), each drawn from the thing itself: a song's script is run and its sections and
// notes drawn, a rack's patch is built and its modules and cables laid out, a scene is drawn by the video chip, an effect
// is measured in the engine, a document's first example is run. Rooms are photographs (ui/kit/shelf/*.webp).
//   S88ShelfPictures.show({ it, pic, facts, hear, host, jump })      quiet() stops what is heard
(function (root) {
'use strict';
const K = root.S88Kit, h = K && K.h;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const COLOURS = ['#E52521', '#F07C00', '#D4A000', '#00A859', '#0099CC', '#1D5BFF', '#7B2CBF', '#D91E85'];
const f1 = v => +v.toFixed(1), nice = s => root.S88Shelf.nice(s);

// ---- what was fetched or run, kept (a script takes the hidden machine 40 to 150 ms)
const kept = new Map();
const once = (key, make) => { if (!kept.has(key)) { if (kept.size > 60) kept.delete(kept.keys().next().value); kept.set(key, make().catch(e => { kept.delete(key); throw e; })); } return kept.get(key); };
const get = async (path, as = 'text') => { const r = await fetch(path); if (!r.ok) throw new Error(path + ': ' + r.status); return r[as](); };
const text = path => once('text ' + path, () => get(path));
const json = path => once('json ' + path, () => get(path, 'json'));
const ran = path => once('ran ' + path, async () => { const r = await root.S88Songs.run(await text(path)); if (!r.ok) throw new Error(r.error); return r.song; });
const songOf = it => (it.made ? json(it.made) : ran(it.path));

// ================================================================== each kind's picture
/** a song: its sections across the top, then each track's notes in its colour */
function songSvg(song) {
  const u = root.S88DocViews.unroll(song), W = 480, taped = song.tracks.map((t, i) => ({ i, name: t.name, clips: t.clips || [] })).filter(t => t.clips.length && !u.tracks.some(x => x.i === t.i));
  u.tracks.push(...taped.map(t => ({ i: t.i, name: t.name, drums: true, notes: t.clips.map(c => [c.at, 3.5, Math.min(c.len / 44100 * (song.bpm || 120) / 15, ...t.clips.filter(x => x.at > c.at).map(x => x.at - c.at)) - 0.25]) }))); // (sound on tape: a block for each piece)
  const x0 = 64, w = W - x0, top = u.sections.length > 1 ? 18 : 4, rh = u.tracks.length > 6 ? 22 : u.tracks.length > 3 ? 30 : 44, H = top + u.tracks.length * rh + 2, at = s => f1(x0 + s / u.steps * w);
  let out = '';
  u.sections.forEach((s, i) => { const end = i + 1 < u.sections.length ? u.sections[i + 1].at : u.steps, wide = (end - s.at) / u.steps * w;
    if (u.sections.length > 1) out += '<rect x="' + at(s.at) + '" y="0" width="' + f1(wide - 1) + '" height="15" fill="var(--rec)"/>' + (wide > s.name.length * 5.6 + 6 ? '<text x="' + f1(+at(s.at) + 3) + '" y="11">' + esc(nice(s.name)) + '</text>' : '');
    out += '<path d="M' + at(s.at) + ' ' + top + 'V' + H + '" stroke="var(--line)"/>'; });
  u.tracks.forEach((t, i) => {
    const y = top + i * rh, ps = t.notes.map(n => n[1]), lo = t.drums ? 0 : Math.min(...ps), hi = t.drums ? 7 : Math.max(...ps), span = Math.max(t.drums ? 7 : 11, hi - lo), nh = taped.some(x => x.i === t.i) ? rh * 0.6 : Math.max(1.6, (rh - 5) / (span + 1));
    let d = ''; for (const n of t.notes) d += 'M' + at(n[0]) + ' ' + f1(y + 2 + nh / 2 + (rh - 5 - nh) * (1 - (n[1] - lo) / span)) + 'h' + f1(Math.max(1, n[2] / u.steps * w - 0.6));
    out += '<path d="M0 ' + (y + rh - 0.5) + 'H' + W + '" stroke="var(--line)"/><text x="0" y="' + f1(y + rh / 2 + 3.5) + '">' + esc(nice(t.name).slice(0, 11)) + '</text><path d="' + d + '" stroke="' + COLOURS[t.i % 8] + '" stroke-width="' + f1(nh) + '" fill="none"/>';
  });
  return '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="' + u.sections.length + ' sections, ' + u.tracks.length + ' tracks">' + out + '</svg>';
}

/** a rack: its modules in rows, a jack for each cable that leaves or comes, the cables hanging between them */
function patchSvg(graph) {
  const modOf = new Map(graph.nodes.map(n => [n.id, n.mod || ''])), mods = [...new Set(graph.nodes.map(n => n.mod).filter(Boolean))];
  const wires0 = graph.wires.map(w => [modOf.get(w.from) || 'OUT', modOf.get(w.to) || 'OUT']), wires = wires0.filter(([a, b]) => a !== b), all = [...mods.filter(m => mods.length < 10 || wires0.some(w => w[0] !== w[1] && w.includes(m))), 'OUT']; // (of a whole cabinet, the modules a cable reaches)
  const knobs = new Map(all.map(m => [m, graph.nodes.filter(n => n.mod === m && /^(NUMBER|KNOB|CONTROL|HERTZ)$/.test(n.type)).length])), links = new Map(all.map(m => [m, 0]));
  for (const [a, b] of wires) { links.set(a, links.get(a) + 1); links.set(b, links.get(b) + 1); }
  const W = 480, cols = Math.min(all.length, all.length > 16 ? 7 : all.length > 8 ? 6 : Math.max(4, all.length)), gap = 6, mw = (W - gap * (cols - 1)) / cols, mh = 92, rows = Math.ceil(all.length / cols), H = rows * mh + (rows - 1) * 22 + 18, box = new Map(), used = new Map();
  let out = '';
  all.forEach((m, i) => {
    const x = (i % cols) * (mw + gap), y = Math.floor(i / cols) * (mh + 22), words = nice(m === 'OUT' ? 'Out' : m).split(' '), lines = []; box.set(m, [x, y]);
    for (const wd of words) { const l = lines[lines.length - 1]; if (l && (l + ' ' + wd).length * 5.9 < mw - 6) lines[lines.length - 1] = l + ' ' + wd; else lines.push(wd); }
    out += '<rect x="' + f1(x + 0.5) + '" y="' + (y + 0.5) + '" width="' + f1(mw - 1) + '" height="' + (mh - 1) + '" fill="var(--surf)" stroke="var(--ink)"/>' + lines.slice(0, 2).map((l, k) => '<text x="' + f1(x + 4) + '" y="' + (y + 12 + k * 11) + '" class="is-name">' + esc(l.slice(0, Math.floor((mw - 6) / 5.8))) + '</text>').join('');
    const n = Math.min(6, knobs.get(m)), per = Math.max(2, Math.floor((mw - 8) / 14)); for (let k = 0; k < n; ++k) { const cx = x + 10 + (k % per) * 14, cy = y + 35 + Math.floor(k / per) * 14; if (cy < y + 62) out += '<circle cx="' + f1(cx) + '" cy="' + cy + '" r="4.5" fill="var(--rec)" stroke="var(--ink)"/><path d="M' + f1(cx) + ' ' + cy + 'v-4" stroke="var(--ink)"/>'; }
  });
  const jack = m => { const [x, y] = box.get(m), k = used.get(m) || 0, per = Math.max(2, Math.floor((mw - 6) / 9)); used.set(m, k + 1); return [f1(x + 8 + (k % per) * 9), y + mh - 18 + (Math.floor(k / per) % 2) * 9]; };
  const seen = new Set(); let cords = '', holes = '', c = 0;
  for (const [a, b] of wires) { const key = a + '>' + b; if (seen.has(key)) continue; seen.add(key); const [x1, y1] = jack(a), [x2, y2] = jack(b), sag = 14 + Math.min(26, Math.abs(x2 - x1) * 0.12);
    holes += '<circle cx="' + x1 + '" cy="' + y1 + '" r="3" fill="var(--ink)"/><circle cx="' + x2 + '" cy="' + y2 + '" r="3" fill="var(--ink)"/>'; cords += '<path d="M' + x1 + ' ' + y1 + 'C' + x1 + ' ' + (y1 + sag) + ' ' + x2 + ' ' + (y2 + sag) + ' ' + x2 + ' ' + y2 + '" stroke="' + COLOURS[c++ % 8] + '" stroke-width="2" fill="none"/>'; }
  return { used: all.length - 1, svg: '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="' + mods.length + ' modules, ' + seen.size + ' cables">' + out + holes + cords + '</svg>', mods, cables: seen.size };
}

const effectSvg = (unit, tall) => { const e = root.S88Icons.effect(unit.type === 'USER' ? unit.micro.name : unit.type, unit.icon), s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', 'p-fx-svg shelf-fx' + (tall ? ' is-tall' : '')); s.style.setProperty('--u-accent', e.colour); s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'What it does to a sound'); return { el: s, go: () => root.S88FxPictures.paint(s, unit) }; };

const canvas = p => { const c = h('canvas', { width: p.w, height: p.h, role: 'img', 'aria-label': 'The scene' }); c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(p.px), p.w, p.h), 0, 0); return c; };
const list = (name, rows, cls = '') => rows.length && h('section.shelf-in', null, h('h3', null, name), h('ol.sys-prev-olist' + cls, null, ...rows.map(r => h('li', null, r))));
const table = rows => h('dl.shelf-table', null, ...rows.filter(r => r && r[1]).map(([a, b]) => h('div', null, h('dt', null, a), h('dd', null, b))));

const DRAW = {
  async song({ it, facts, put }) {
    const s = await songOf(it), u = root.S88DocViews.unroll(s), r = it.raw || {}, secs = u.steps * 15 / (s.bpm || 120);
    put(songSvg(s)); facts(table([['Tempo', Math.round(s.bpm) + ' BPM'], ['Length', Math.floor(secs / 60) + ':' + String(Math.round(secs % 60)).padStart(2, '0')], ['Key', r.key || ''], ['Tracks', u.tracks.map(t => nice(t.name)).join(', ')], ['Composer', r.composer ? r.composer + (r.year ? ', ' + r.year : '') : ''], ['Original', /^https:/.test(r.source || '') ? h('a', { href: r.source, target: '_blank', rel: 'noopener' }, new URL(r.source).hostname.replace(/^www\./, '')) : ''], ['Licence', r.licence || '']]));
    return s;
  },
  async genre({ it, facts, put, jump }) {
    const G = root.S88GenrePicks, own = it.raw || {}; let e = null;
    for (let i = 0; i < 100 && !(e = G.items().find(x => x.id === (own.name || it.name))); ++i) await new Promise(ok => setTimeout(ok, 50));
    if (!e) e = { id: own.name || it.name }; put(G.big(e));
    const near = (own.kin || []).slice(0, 8);
    facts(table([['Tempo', Math.round(own.bpm || 120) + ' BPM'], ['From', [own.place, own.year].filter(Boolean).join(', ')], ['Players', (own.who || []).map(nice).join(', ')]]), near.length && h('section.shelf-in', null, h('h3', null, 'Near it'), h('div.shelf-near', null, ...near.map(n => h('button.k-pick-link.sys-prev-kin', { onclick: () => jump(n) }, nice(n))))));
  },
  async effect({ it, facts, put }) {
    const [m, src] = await Promise.all([json('micro/' + (it.file || it.id + '.json')), /\.spl$/.test(it.path) ? text(it.path) : '']), s = effectSvg({ type: 'USER', micro: m, icon: it.icon, p: m.defaults, picture: (/^\s*picture\s+(\w+)/m.exec(src) || [])[1] }, true);
    put(s.el); s.go(); facts(table((m.knobs || []).map((k, i) => [nice(k), h('span.shelf-bar', { style: { '--at': (m.defaults[i] || 0) + '%' }, title: String(m.defaults[i]) })])));
  },
  async chain({ it, put }) { const all = (it.units || []).map(u => ({ u, s: effectSvg(u), e: root.S88Icons.effect(u.type) })); put(h('div.shelf-chain', null, ...all.map(({ u, s, e }) => h('figure', null, h('figcaption', { html: root.S88Icons.svg(e.icon, 16) + '<span>' + esc(nice(u.type)) + ', ' + u.mix + '%</span>' }), s.el)))); for (const x of all) x.s.go(); },
  async patch({ it, facts, put }) {
    const s = await ran(it.path), m = (s.micro || []).find(x => x && x.graph); if (!m) throw new Error('no patch'); const p = patchSvg(m.graph);
    put(p.svg); facts(table([['Modules', p.mods.length + (p.used < p.mods.length ? ', ' + p.used + ' patched' : '')], ['Cables', String(p.cables)], ['Knobs', (m.knobs || []).filter(Boolean).map(nice).join(', ')]])); return root.S88DocViews.hasNotes(s) ? s : null;
  },
  async scene({ it, facts, put, live }) {
    const s = await ran(it.path), at = [8, 0, 16, 24], big = await root.S88Songs.picture(s, at[0]); if (!big) throw new Error('no picture'); if (!live()) return;
    put(h('div.shelf-scene', null, canvas(big))); const more = h('div.shelf-frames'); for (const k of at.slice(1)) { const p = await root.S88Songs.picture(s, k); if (!live()) return; if (p) more.append(canvas(p)); }
    const read = root.S88SysPreviews.parsePictureSpl(await text(it.path)); if (!live()) return;
    facts(h('section.shelf-in', null, h('h3', null, 'As it plays'), more), read.sliders.length && table([['Sliders', read.sliders.map(x => nice(x.label)).join(', ')]]));
  },
  async doc({ it, facts, put, live }) {
    const d = root.S88DocCells.read(await text(it.path), it.id), cells = d.cells.filter(c => c.lang === 'spl').slice(0, 4); let from = {}, song = null, said = [], shown = cells[0] || d.cells[0];
    facts(list('In it', d.heads.filter(x => x.level === 2).map(x => x.text).slice(0, 9)));
    if (shown) put(h('pre.shelf-code', null, shown.src.split('\n').slice(0, 14).join('\n')));
    for (const c of cells) { const r = await root.S88Songs.cell(c.src, from); if (!live()) return; if (!r.ok) break; from = { song: r.song, at: r.at, vars: r.vars, defs: r.defs }; said = r.out || []; if (root.S88DocViews.hasNotes(r.song)) { song = r.song; shown = c; break; } if (said.length && c === shown) break; }
    if (!shown) return; const made = song ? h('div', { html: songSvg(song) }) : said.length ? h('pre.shelf-said', null, said.map(x => (Array.isArray(x) ? x[x.length - 1] : typeof x === 'string' ? x : x && x.text || JSON.stringify(x))).slice(0, 6).join('\n')) : '';
    put(h('div.shelf-doc', null, h('pre.shelf-code', null, shown.src.split('\n').slice(0, 14).join('\n')), made)); return song;
  },
  async made({ it, facts, put, live }) { // (a tutorial: what you will have made, from the document that goes with it)
    const t = await root.S88Tutorial.read(await text('tutorials/' + it.id + '.spl')), d = root.S88DocCells.read(await text('docs/play-' + it.id + '.md'), it.id); let from = {};
    facts(list('The first steps', t.steps.map(s => s.goal).slice(0, 4)));
    for (const c of d.cells) { const r = await root.S88Songs.cell(c.src, from); if (!live()) return; if (!r.ok) throw new Error(r.error); from = { song: r.song, at: r.at, vars: r.vars, defs: r.defs }; }
    const p = it.id === 'mirror' ? await root.S88Songs.picture(from.song, 8) : null; put(p ? h('div.shelf-scene', null, canvas(p)) : songSvg(from.song)); return from.song;
  },
  async icons({ put, live }) { await root.S88Icons.ready(); if (live()) put(h('div.shelf-icons', { html: root.S88Icons.names().filter((n, i) => i % 5 === 0 && !/^bt:/.test(n)).slice(0, 60).map(n => root.S88Icons.svg(n, 24)).join('') })); },
  async files({ it, host, put }) { const src = host.getSources ? host.getSources() : {}, all = (src.localSampleFiles || []).slice(0, 30); put(all.length ? h('div.sys-smp-list', null, ...all.map(f => { const p = String(f.path || f.name || f), n = String(f.name || p); return h('div.shelf-file', null, h('button.p-btn', { onclick: () => host.auditionSample(p), 'aria-label': 'Hear ' + n }, 'HEAR'), h('button.p-btn', { onclick: () => host.loadSample(p, n), 'aria-label': 'Load ' + n }, 'LOAD'), h('span', null, n)); })) : h('p.shelf-say', null, it.label + ': open it to list its files.')); },
  async room({ it, facts, put, host, live }) {
    const img = h('img', { src: 'kit/shelf/' + root.S88Shelf.thumb(it) + '.webp', alt: 'The ' + it.label + ' screen', width: 480, height: 300, decoding: 'async' }); put(img);
    img.addEventListener('error', () => { if (live()) put(h('p.shelf-say', null, 'No picture of this one yet.')); });
    const P = root.S88SysPreviews; let steps = [];
    if (/\.spl$/.test(it.path || '')) { const src = await text(it.path); steps = it.kind === 'course' || it.kind === 'fux' ? P.parseCourseSpl(src).phases.map(p => nice(p.title)) : it.kind === 'components' ? [] : P.parseStudioSpl(src).lessons.map(l => nice(l.title)); }
    if (live()) facts(list('In it', steps.slice(0, 9)));
  },
};

// ================================================================== hearing it
let player = null, on = '', turn = 0;
function quiet() { ++turn; if (on) { on = ''; if (player) player.stop(); if (root.S88SysPreviews) root.S88SysPreviews.stopAudition(); } }
function hearButton(box, play) {
  const b = h('button.p-btn', { 'data-sys-prev-audio': '1' }), face = is => { b.innerHTML = root.S88Icons.svg(is ? 'stop' : 'play', 14) + '<span>' + (is ? 'STOP' : 'HEAR') + '</span>'; b.classList.toggle('active', is); };
  face(false); b.addEventListener('click', async () => { if (on) { quiet(); face(false); return; } const mine = ++turn; on = 'yes'; face(true); const ok = await play(is => { if (mine === turn) { face(is); if (!is) on = ''; } }); if (ok === false && mine === turn) { on = ''; face(false); } }); box.replaceChildren(b);
}

let mine = 0, wait = 0;
function show({ it, pic, facts, hear, host, jump }) {
  const at = ++mine, live = () => at === mine && pic.isConnected, kind = pic.dataset.shelfPreview, draw = DRAW[kind];
  const put = x => { if (!live()) return; pic.replaceChildren(); if (typeof x === 'string') pic.innerHTML = x; else pic.append(x); pic.dataset.drawn = '1'; pic.setAttribute('aria-busy', 'false'); }, tell = (...x) => { if (live()) facts.replaceChildren(...x.filter(Boolean)); };
  if (!draw) return; pic.setAttribute('aria-busy', 'true');
  if (kind === 'genre') hearButton(hear, done => { root.S88SysPreviews.auditionGenre(it.raw, it.uid, done); });
  clearTimeout(wait); wait = setTimeout(async () => { // (the arrows run down the list: only where they stop is drawn)
    if (!live()) return;
    try { const song = await draw({ it, facts: tell, put, host, jump, live });
      if (live() && song && root.S88DocViews.hasNotes(song) && root.S88DocPage && root.S88DocPage.player && root.S88Web && root.S88Web.engine) hearButton(hear, () => { player = player || root.S88DocPage.player(); return player.play(it.uid, song); });
    } catch (e) { console.warn('shelf ' + it.uid, e); put(h('p.shelf-say', null, 'Its picture could not be drawn.')); pic.dataset.drawn = 'no'; }
  }, 90);
}
root.S88ShelfPictures = { show, quiet, kinds: () => Object.keys(DRAW), songSvg, patchSvg };
if (typeof module !== 'undefined') module.exports = root.S88ShelfPictures;
})(typeof window !== 'undefined' ? window : globalThis);
