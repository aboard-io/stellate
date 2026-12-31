// A PAGE OF THE SYNTH BOOK (ui/spl/sounds, docs/SYNTH-BOOK.md): the drawing, large; under it, from left to right, what goes in, the few
// dials that matter, and what comes out. The drawing follows the dials and the sound. What is open, turned and heard is the desk's
// (ui/synthbook/desk.js), by command (ui/os/app/synth-book.js). ui/synthbook/page.js mounts it in the book.
// Defines S88SynthbookLeaf: { show(box, host), told(what), stop(), picture(page, w, h) }
(function (root) {
'use strict';
const msg = root.S88L10n.t, Desk = () => root.S88SynthbookDesk, Play = () => root.S88SynthbookPlay, Scene = () => root.S88SketchScene;
const run = (id, args = {}) => root.S88C.exec('synthbook.' + id, args), h = (...a) => root.S88Plain.h(...a);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const FEEDS = ['voice', 'drums', 'chord', 'noise', 'track'], BANDS = 96, SLOTS = 160;
const FEED_KEY = { voice: 'synthbook-feed-voice', drums: 'synthbook-feed-drums', chord: 'synthbook-feed-chord', noise: 'synthbook-feed-noise', track: 'synthbook-feed-track' };
let leaf = null, dry = null;

// ------------------------------------------------------------------------------------------------- the drawing
const shaped = patch => root.S88.layers(patch).find(op => op.type !== 'OFF' && root.S88ModelShapes.of(op)) || null;
/** what PAGE is drawn from, whatever kind of thing it is: a function of (w, h, now) that gives SVG text. SHARE(name): where a dial stands, 0 to 1 */
async function drawer(page, turned = {}, share = () => null) {
  const S = Scene(), set = { ...page.set, ...turned }, label = page.title;
  if (page.draw) return { moves: true, svg: (w, _h, now, small) => S.svg(S.blocks(small ? page.draw.slice(0, 1) : page.draw, w, share, now), { label }) };
  const drawn = Play().pageOf(page.sound);
  if (drawn && !drawn.customMount) {
    const sheet = root.S88SynthbookLab.sheetOf(drawn); for (const k in set) if (k in sheet) sheet[k] = set[k];
    return { sheet: true, svg: () => root.S88Sheet.svg(drawn, root.S88Sheet.stateOf(drawn, sheet)) };
  }
  if (page.sound.startsWith('thing:')) {
    const op = { instrument: page.sound.slice(6) };
    return { photo: root.S88ModelPictures.photo(op), svg: (/** @type {number} */ w, /** @type {number} */ high) =>
      S.svg(S.model(op, null, w, high || Math.round(w * .625)), { label }) };
  }
  const face = page.sound.startsWith('racks:') && (root.S88Wholes?.classicDefs || {})[page.sound.slice(6).replace(/-/g, '')];
  if (face?.controls?.length) return { svg: w => S.svg(S.panel(face, Math.min(w, face.w), share), { label }) };
  if (drawn || page.sound.startsWith('racks:') || /^kits:/.test(page.sound)) return { moves: true, svg: (w, _h, now, small) => S.svg(S.blocks(small ? [['wave', 0.7]] : [['wave', 0.7], ['filter', 0.6, 0.3], ['curve', 0.1, 0.5]], w, share, now), { label }) };
  const patch = (await Play().song(page, { set: turned, notes: [] })).tracks[0].patch, op = shaped(patch);
  const id = Play().body?.(page.sound), source = id ? {instrument:id} : op || patch.ops?.[0];
  const photo = page.section !== 'voices' && root.S88ModelPictures.photo(source, patch);
  if (photo) return { photo, svg: (/** @type {number} */ w, /** @type {number} */ high) =>
    S.svg(S.model(source, patch, w, high), { label, cls:'is-model' }) };
  if (op) return { model: true, svg: (w, high) => S.svg(S.model(op, patch, w, high), { label, cls: 'is-model' }), op };
  const list = S.chain(patch);
  return { moves: true, svg: (w, _h, now, small) => S.svg(S.blocks(small ? list.slice(0, 1) : list, w, () => null, now), { label }) };
}
const keyOf = page => (page.play?.keys ? Play().keyOf(page.play.keys[1]) : 60);
/** a small one, for the contents */
async function picture(page, w = 220, high = 124) { const d = await drawer(page); return d.svg(d.moves ? 300 : w, high, null, true); }

/** the drawing's height: a long thin instrument has a low one */
function tall(op, w) { const { w: across, d: deep } = root.S88ModelShapes.of(op), most = Math.min(400, w * 0.62); return Math.round(clamp(deep > across ? most : w * deep / across + 40, 170, most)); }
async function draw() {
  const l = leaf, D = Desk(); if (!l || !D.page) return;
  const mine = ++l.drawn, made = await drawer(D.page, D.turned, D.share);
  if (leaf !== l || mine !== l.drawn) return;
  l.art = made;
  if (made.photo) {
    const bars = [...l.box.querySelectorAll('.lf-dials .rg')];
    l.sketch.replaceChildren(root.S88ModelPictures.portrait(made.photo, D.page.title, bars));
  } else paint(null);
}
function paint(now) {
  const l = leaf, box = l.sketch, w = box.clientWidth; if (!l.art || l.art.photo || !w) return;
  box.classList.toggle('is-sheet', !!l.art.sheet);
  box.innerHTML = l.art.svg(l.art.sheet ? w : Math.min(w, 980), l.art.op ? tall(l.art.op, Math.min(w, 980)) : 0, now);
}

// ------------------------------------------------------------------------------------------------- what comes out
const hzAt = u => 40 * 400 ** u;
/** the 1024 bins of an analyser as BANDS of a log scale, each its loudest */
function bandsOf(bins, rate = 48000) { return Array.from({ length: BANDS }, (_, i) => { const at = u => hzAt(u) / rate * 2048, a = at(i / BANDS), b = Math.max(a + 0.01, at((i + 1) / BANDS)); if (b - a < 1) { const k = Math.floor(a), t = a - k; return ((bins[k] || 0) * (1 - t) + (bins[k + 1] || 0) * t) / 255; } let top = 0; for (let k = Math.ceil(a); k <= b; ++k) top = Math.max(top, bins[k] || 0); return top / 255; }); }
const fresh = () => ({ spec: new Float32Array(BANDS), env: new Float32Array(SLOTS), n: 0 });
/** what one frame adds to what is remembered of a sound: its spectrum, slowly, and how loud each part of the round is */
function remember(into, seen, slot) {
  const b = bandsOf(seen.bins, seen.sampleRate), k = Math.max(0.03, 1 / ++into.n); for (let i = 0; i < BANDS; ++i) into.spec[i] += (b[i] - into.spec[i]) * k;
  if (slot >= 0) { let top = 0; for (const v of seen.mono) top = Math.max(top, Math.abs(v)); into.env[slot] = into.env[slot] ? into.env[slot] * 0.4 + top * 0.6 : top; }
}
function plot(seen) {
  if (!Desk().page) return; // (a record is open in its place)
  const l = leaf, c = l.canvas, D = Desk(), w = c.clientWidth, high = c.clientHeight, r = Math.min(2, root.devicePixelRatio || 1); if (!w) return;
  if (c.width !== Math.round(w * r)) { c.width = Math.round(w * r); c.height = Math.round(high * r); }
  const g = c.getContext('2d'), fx = D.page.effect; g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, high); g.lineJoin = g.lineCap = 'round';
  const line = (n, f) => { g.beginPath(); for (let i = 0; i < n; ++i) { const x = i / (n - 1) * w, y = f(i); if (i) g.lineTo(x, y); else g.moveTo(x, y); } }, ghost = fx && ghostOf(), INK = '#221e19', RED = '#b3341a';
  g.lineWidth = 1; g.strokeStyle = 'rgba(34,30,25,.22)'; const mid = l.see === 'wave' ? high / 2 : high - 18; g.beginPath(); g.moveTo(0, mid); g.lineTo(w, mid); g.stroke();
  if (l.see === 'spectrum') {
    const y = v => mid - Math.max(0, v) * (mid - 8), now = l.wet;
    g.fillStyle = 'rgba(102,93,81,.9)'; g.font = '11px system-ui, sans-serif'; g.textAlign = 'center'; for (const hz of [100, 1000, 10000]) { const x = Math.log(hz / 40) / Math.log(400) * w; g.fillText(hz < 1000 ? msg('unit-hz', { value: root.S88Units.number(hz) }) : msg('unit-khz', { value: root.S88Units.number(hz / 1000) }), x, high - 4); g.fillRect(x, mid, 1, 4); }
    if (now.n) { line(BANDS, i => y(now.spec[i])); g.lineTo(w, mid); g.lineTo(0, mid); g.closePath(); g.fillStyle = 'rgba(179,52,26,.16)'; g.fill(); line(BANDS, i => y(now.spec[i])); g.strokeStyle = RED; g.lineWidth = 2.2; g.stroke(); }
    if (ghost?.spec) { line(BANDS, i => y(ghost.spec[i])); g.setLineDash([4, 4]); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke(); g.setLineDash([]); }
  } else if (fx) {
    // (one round, from left to right, and over again: what went in stands behind it)
    const top = Math.max(0.05, ...(ghost?.env || [0]), ...l.wet.env), bars = (env, colour, wide) => { g.fillStyle = colour; const s = w / SLOTS; for (let i = 0; i < SLOTS; ++i) { const v = env[i] / top * (high / 2 - 6); if (v > 0.5) g.fillRect(i * s, mid - v, s * wide, 2 * v); } };
    if (ghost?.env) bars(ghost.env, 'rgba(34,30,25,.26)', 1); bars(l.wet.env, 'rgba(179,52,26,.85)', 0.5);
    if (l.slot >= 0) { g.fillStyle = INK; g.fillRect(l.slot / SLOTS * w, 0, 1.5, high); }
  } else if (seen) {
    const m = seen.mono; let from = 0, top = 0.02; for (let i = 1; i < 1000; ++i) if (m[i - 1] <= 0 && m[i] > 0) { from = i; break; } for (let i = 0; i < 1024; ++i) top = Math.max(top, Math.abs(m[from + i] || 0));
    line(256, i => mid - (m[from + i * 4] || 0) / top * (high / 2 - 8)); g.strokeStyle = RED; g.lineWidth = 2.2; g.stroke();
  }
}
const ghostOf = () => leaf.heard[Desk().input] || dry?.[Desk().input] || null;

let last = 0;
function frame(ts) {
  const l = leaf; if (!l) return; if (!Desk().page) { l.raf = 0; return; }
  const D = Desk(), seen = D.sees(); l.raf = 0;
  if (!seen && D.on) { l.raf = root.requestAnimationFrame(frame); return; } // (the engine is still coming)
  if (!seen || !(D.on || D.down.size || ts < l.until)) { l.box.classList.remove('is-on'); l.vu = 0; if (l.art?.moves) paint(null); l.slot = -1; plot(null); return; }
  if (D.on || D.down.size) l.until = ts + 1500; // (what rings on is still seen)
  l.raf = root.requestAnimationFrame(frame);
  if (ts - last < 38) return; last = ts;
  const rms = Math.sqrt(seen.mono.reduce((s, v) => s + v * v, 0) / seen.mono.length), vu = clamp(Math.sqrt(rms) * 1.5, 0, 1); l.vu += (vu - l.vu) * (vu > l.vu ? 0.6 : 0.2);
  // (the time of day: the desk is the page's, and a room's own clock begins when the room does)
  if (D.page.effect && D.song && D.on) { const p = D.song.tracks[0].patterns[0], round = (p.len || 32) / 4 * 60 / D.song.bpm; l.slot = Math.floor(((Date.now() - D.began) / 1000 % round) / round * SLOTS); if (l.slot < 0) l.slot = 0; } else l.slot = -1;
  // (just after a change what is heard is still the old one, partly)
  if (ts > l.settles) { if (D.past) remember(l.heard[D.input] ||= fresh(), seen, l.slot); else remember(l.wet, seen, l.slot); }
  l.box.classList.add('is-on'); l.box.style.setProperty('--vu', l.vu.toFixed(3));
  if (l.art?.moves && !root.S88True?.still?.()) paint({ t: ts / 1000, on: true, vu: l.vu });
  plot(seen);
}
const wake = () => { if (leaf && !leaf.raf) { leaf.until = performance.now() + 2500; leaf.raf = root.requestAnimationFrame(frame); } };

// ------------------------------------------------------------------------------------------------- the page
const button = (cls, name, act, more = {}) => h('button', { type: 'button', class: cls, onclick: act, ...more }, name);
const cap = s => String(s).charAt(0).toUpperCase() + String(s).slice(1).replace(/-/g, ' ');
function sliderOf(q) {
  const D = Desk(), many = q.choices || q.list, whole = many || q.flag, lo = q.choices ? 0 : q.lo, hi = q.choices ? q.choices.length - 1 : q.hi, span = hi - lo;
  const step = whole ? 1 : span > 20 ? 1 : span / 100, at = v => (q.choices ? Math.max(0, q.choices.indexOf(v)) : +v || 0);
  return root.S88Plain.range({ id: q.name, label: q.title, about: q.about || q.title, min: lo, max: hi, step, value: at(D.stands(q)), def: at(q.now), color: '#b3341a',
    format: v => (q.shown ? q.shown(v) : q.choices ? cap(q.choices[Math.round(v)]) : q.list ? cap(String(q.list[Math.round(v)]).toLowerCase()) : q.flag ? msg(v ? 'controls-on' : 'controls-off') : span > 20 ? String(Math.round(v)) : span <= 1.001 ? Math.round((v - lo) / (span || 1) * 100) + '%' : v.toFixed(span > 5 ? 1 : 2)),
    set: v => { run('turn', { name: q.name, value: q.choices ? q.choices[Math.round(v)] : v }); } });
}
function keysOf(page) {
  const mid = keyOf(page), low = clamp(Math.round((mid - 6) / 12) * 12, 12, 96), { whites, keys } = root.S88Keybed.lay(low, low + 12), names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const bed = h('div', { class: 'lf-keys', role: 'group', 'aria-label': msg('synthbook-keys') }, keys.slice().sort((a, b) => a.black - b.black).map(k => h('button', { type: 'button', class: k.black ? 'is-black' : '', 'data-n': k.n, 'aria-label': names[k.n % 12] + (Math.floor(k.n / 12) - 1), style: { left: k.x * 100 + '%', width: k.w * 100 + '%' } })));
  bed.style.setProperty('--whites', whites);
  // (one finger: drawn along the keys it plays them one after another. One that only taps, or is on its way to scroll the page, is told apart by the hold)
  let down = null; const at = e => document.elementFromPoint(e.clientX, e.clientY)?.closest('.lf-keys button'), up = () => { if (down != null) run('key', { value: down, up: true }); down = null; };
  const on = b => { const n = b ? +b.dataset.n : down; if (n === down) return; up(); down = n; run('key', { value: n }); }, tapped = b => { if (!b) return; const n = +b.dataset.n; run('key', { value: n }); setTimeout(() => run('key', { value: n, up: true }), 500); };
  root.S88Hold.over(bed, e => { if (!e.button && root.S88Hold.start(e, { move: q => on(at(q)), end: up, cancel: up })) on(at(e)); }, e => tapped(at(e)));
  bed.addEventListener('click', e => { if (!e.detail) tapped(e.target.closest('button')); });
  return bed;
}
const seg = (name, list) => h('div', { class: 'lf-seg', role: 'group', 'aria-label': name }, list.map(([id, text, act]) => button('', text, act, { 'data-seg': id, 'aria-pressed': 'false' })));
async function show(box, host) {
  stop();
  const D = Desk(), page = D.page, list = await D.sections(), all = list.flatMap(s => s.pages.map(p => ({ id: s.id + '/' + p[0], name: p[1] }))), at = all.findIndex(p => p.id === page.id), sec = list.find(s => s.id === page.section);
  if (D.page !== page) return;
  if (page.effect && !dry) { dry = {}; root.S88L.fetchText('synthbook/pages/dry.json').then(t => { if (t) dry = JSON.parse(t); if (leaf) plot(null); }, () => {}); }
  const drawing = Play().pageOf(page.sound), open = id => () => { host.moved(); run('page', { value: id, stay: true }); }, turn = (p, way) => (p ? h('button', { type: 'button', class: 'bk-turn is-' + way, onclick: open(p.id) }, h('small', null, msg(way === 'before' ? 'synthbook-before' : 'synthbook-after')), p.name) : h('span'));
  const play = h('button', { type: 'button', class: 'bk-play', 'aria-pressed': 'false', 'data-lf-play': true, onclick: () => run(D.on ? 'hush' : 'hear'), html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="is-go" d="M7 4l13 8-13 8z"/><path class="is-stop" d="M6 5h12v14H6z"/></svg><span></span>' });
  const sketch = h('div', { class: 'lf-sketch' }), canvas = h('canvas', { class: 'lf-out', role: 'img', 'aria-label': msg('synthbook-out') }), say = h('p', { class: 'lf-say', 'aria-live': 'polite' });
  const see = page.effect && !/^(echo|rooms|dynamics)$/.test(page.section) || !page.effect && /^(voices|grains)$/.test(page.section) ? 'spectrum' : 'wave';
  const looks = v => () => { leaf.see = v; marks(); plot(D.sees()); };
  const part = (name, title, ...kids) => h('section', { class: 'lf-part is-' + name, 'aria-label': title }, h('h2', null, title), kids);
  const el = h('article', { class: 'lf' },
    h('nav', { class: 'bk-top' }, button('', msg('synthbook-how'), () => { host.moved(); host.contents(''); }), button('lf-sec', sec.name, () => { host.moved(); host.contents(sec.id); }), h('span', { class: 'lf-gap' }),
      button('lf-look', msg('synthbook-by-hand'), () => run('sketch'), { 'data-lf-look': true })),
    h('h1', { tabindex: '-1' }, page.title), sketch,
    h('div', { class: 'lf-row' },
      part('in', msg('synthbook-in'), play, page.effect ? seg(msg('synthbook-in'), FEEDS.map(f => [f, msg(FEED_KEY[f] || 'synthbook-feed-voice'), () => run('feed', { value: f })])) : keysOf(page)),
      part('dials', msg('synthbook-dials'), h('div', { class: 'lf-dials' }, D.dials.map(sliderOf))),
      part('out', msg('synthbook-out'), canvas, h('div', { class: 'lf-ways' }, page.effect && seg(msg('synthbook-out'), [['dry', msg('synthbook-dry'), () => run('past', { value: true })], ['wet', msg('synthbook-wet'), () => run('past', { value: false })]]),
        seg(msg('synthbook-out'), [['wave', msg('synthbook-see-wave'), looks('wave')], ['spectrum', msg('synthbook-see-spectrum'), looks('spectrum')]])))),
    say, h('p', { class: 'lf-words' }, page.say),
    h('div', { class: 'lf-acts' }, button('lf-use', msg('synthbook-use'), () => run('use')), page.record && button('lf-link', msg('synthbook-more'), () => { host.moved(); run('record', { value: page.record, stay: true }); }), drawing && button('lf-link', msg('synthbook-to-drawing'), () => host.drawing(drawing.id))),
    h('nav', { class: 'bk-foot' }, turn(all[at - 1], 'before'), turn(all[at + 1], 'after')));
  box.innerHTML = ''; const outer = h('div', { class: 'bk is-leaf' }, el); box.append(outer);
  leaf = { box: outer, sketch, canvas, say, see, art: null, drawn: 0, raf: 0, until: 0, settles: 0, vu: 0, slot: -1, wet: fresh(), heard: {}, input: D.input };
  let wide = 0; leaf.size = new root.ResizeObserver(() => { const w = sketch.clientWidth; if (w && w !== wide) { wide = w; paint(null); plot(D.sees()); } }); leaf.size.observe(sketch);
  marks(); await draw(); wake();
}
function marks() {
  const l = leaf, D = Desk(), q = s => l.box.querySelector(s), press = (id, on) => q(`[data-seg="${id}"]`)?.setAttribute('aria-pressed', String(!!on)); if (!D.page) return;
  const clean = D.sketchOff(); root.S88Sketch.plain = clean; l.box.classList.toggle('is-clean', clean); q('[data-lf-look]').setAttribute('aria-pressed', String(!clean));
  const play = q('[data-lf-play]'); play.setAttribute('aria-pressed', String(D.on)); play.querySelector('span').textContent = msg(D.on ? 'synthbook-stop' : 'synthbook-hear');
  for (const f of FEEDS) press(f, D.input === f); press('dry', D.past); press('wet', !D.past); press('wave', l.see === 'wave'); press('spectrum', l.see === 'spectrum');
  for (const b of l.box.querySelectorAll('.lf-keys button')) b.classList.toggle('is-down', D.down.has(+b.dataset.n));
  l.say.textContent = D.say; l.say.hidden = !D.say;
}
/** the desk has changed */
function told(what) {
  const l = leaf, D = Desk(); if (!l || !D.page) return;
  if (what === 'turned') { l.wet = fresh(); l.settles = performance.now() + 250; for (const q of D.dials) { const e = l.box.querySelector(`.rg[data-k="${q.name}"]`), v = D.stands(q); if (e && !e.classList.contains('turning')) e.sees(q.choices ? q.choices.indexOf(v) : v); } if (l.art?.photo) { wake(); return; } if (l.art?.moves && D.page.draw) { if (!l.raf) paint(null); } else draw(); wake(); return; }
  marks();
  if (what === 'sketch') { if (!l.art?.photo) draw(); return; }
  if (what !== 'struck') { l.settles = performance.now() + 300; if (l.input !== D.input) { l.wet = fresh(); l.input = D.input; } }
  if (D.on || D.down.size) wake();
}
function stop() { if (!leaf) return; if (leaf.raf) root.cancelAnimationFrame(leaf.raf); leaf.size.disconnect(); leaf = null; }
root.S88SynthbookLeaf = { show, told, stop, picture, bandsOf, BANDS, SLOTS };
})(typeof window !== 'undefined' ? window : globalThis);
