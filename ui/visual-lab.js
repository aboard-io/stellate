// THE VISUAL LAB: one path for a picture, laid out in the order it flows. What it is of, what is done to it, one step after the
// other, and the song's video, which it goes into. The picture is drawn as the video draws it (ui/video-engine.js), and every
// change is a command (ui/os/app/lab-visuals.js). Nothing is drawn while nothing moves.
(function (root) {
'use strict';
const msg = root.S88L10n.t, ID = 'visualLab', K = root.S88LabKit, P = root.S88Plain, h = P.h, LONG = 512, REST = 1.3;
const X = () => root.S88VisualLab, VE = () => root.S88VideoEngine, App = () => root.S88App, song = () => root.S88.song, up = root.parent;
const whole = { x: 50, y: 50, w: 100, h: 100, scale: 100, rot: 0, rx: 0, ry: 0, opacity: 100 };
const sceneOf = thing => ({ bg: '#000000', bars: 4, layers: null, objects: [{ id: 'look', layer: 3, visible: true, blend: 'NORMAL', react: 'OFF', start: whole, end: whole, ...thing }] });
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v)), cap = s => { s = String(s).toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); };
const TOOLS = [['SCRATCH', 'visual-tool-scratch', 2], ['INK', 'visual-tool-ink', 4], ['CARMINE', 'visual-tool-carmine', 5], ['PUNCH', 'visual-tool-punch', 24]];
/** the library's things that are a whole picture, on these shelves and in this order. The words that say them are the Video room's */
const SHELVES = [['MOVING', 'visual-moving'], ['CLIP', 'visual-clips'], ['PHOTO', 'visual-photos'], ['PATTERN', 'visual-patterns'], ['DRAWN', 'visual-pictures-drawn'], ['SCENE', 'visual-scenes']];

function build(el, host) {
  const page = root.S88LabStore.page(ID, { moved: s => { st = s; if (!P.dragging) panel(); dirty = true; } }), quiet = root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let st = page.now(), open = st.thing.fx.length ? 1 : 0, shelf = st.thing.kind, tool = 0, dirty = true, gone = false, frame = 0, last = 0, line = null;
  let on = !quiet, bar = REST, stock = [];

  // ================================================================== the picture
  const tell = () => { const names = st.thing.fx.filter(f => !f.off).map(f => App().film.fxOf(f.type)?.name || f.type); view.setAttribute('aria-label', msg('visual-picture-now', { name: st.thing.name, steps: names.join(', ') })); };
  /** what a hand on the picture moves: the middle of the picture, or of the step that is open; or it draws */
  const hold = () => {
    if (!open) return st.thing.kind === 'MOVING' ? { x: 'px', y: 'py' } : null;
    const f = st.thing.fx[open - 1]; if (!f) return null; if (f.type === 'SCRATCH') return { draws: true };
    return f.type === 'BURN' ? { x: open + '.across', y: open + '.down' } : null;
  };
  /** @param {number} x @param {number} y */
  const place = (x, y) => { const q = hold(); if (q?.x) { change(q.x, Math.round(x * 100)); change(q.y, Math.round(y * 100)); values(); } };
  const mark = (x, y) => { const [t, , wide] = TOOLS[tool]; page.run('mark', { step: open, tool: t, wide, at: at(), x, y }); };
  const view = K.stage({ name: '', cls: 'vis-view', grid: [48, 27], move: (x, y) => { if (!hold()?.draws) place(x, y); else dirty = true; },
    key: (x, y) => { if (!hold()?.draws) return; if (!line) line = { x: [x * 100], y: [y * 100] }; else { const l = line; line = null; mark([...l.x, x * 100], [...l.y, y * 100]); } } });
  view.addEventListener('pointerdown', e => {
    const q = hold(); if (e.button || !q) return;
    const r = view.getBoundingClientRect(), at = ev => [clamp((ev.clientX - r.left) / r.width, 0, 1), clamp((ev.clientY - r.top) / r.height, 0, 1)], add = ev => { const [x, y] = at(ev); line.x.push(+(x * 100).toFixed(1)); line.y.push(+(y * 100).toFixed(1)); dirty = true; };
    if (q.draws) line = { x: [], y: [] };
    const go = ev => { if (q.draws) { if (line.x.length < 200) add(ev); } else place(...at(ev)); };
    if (!root.S88Hold.start(e, { move: go, end() { if (!q.draws) return; const l = line; line = null; mark(l.x, l.y); }, cancel() { line = null; st = page.now(); panel(); dirty = true; } })) { line = null; return; }
    go(e);
  });
  const sounding = () => App().playing(), moving = () => on || sounding();
  /** where the film is in the loop of the step that is drawn on, 0 to 1 */
  const at = () => { const every = st.thing.fx[open - 1]?.set?.every || 4; return +(bar % LONG * 4 / every % 1).toFixed(3); };
  /** the lab's picture as the film of the song would show it: a long scene before the song's own, which it can have in it */
  const film = () => { const p = root.S88Video.project(); return { shape: p?.shape || 'WIDE', master: { showLyrics: false }, scenes: [{ ...sceneOf(st.thing), id: '', bars: LONG }, ...(p?.scenes || [])] }; };
  /** the song's tempo with its changes, as the stage and the export have it; null where there are none */
  let timed = null; const tempo = () => { if (timed?.song !== song()) timed = { song: song(), map: root.S88.tempoMap(song()) }; return timed.map; };
  const life = new AbortController();
  const look = () => {
    const cv = root.S88NewSchool.clock(song(), bar), bpm = song().bpm || 120, m = tempo();
    return { signal: life.signal, secs: x => m ? m.at(x * 16) : x * 240 / bpm, selScene: 0, selObjId: '', scrubFrac: 0, syncPlayhead: true, playing: true, songBar: bar % LONG, song: song(), audio: { cv, level: sounding() && root.S88.level ? root.S88.level() : cv.level(), bpm } };
  };
  let settling = false;
  /** while it runs, as fast as this machine can; at rest the very picture that an export has, every part of it waited for */
  async function paint() {
    const V = VE(), p = film(), [w, hh] = V.sizeOf(p.shape); if (view.width !== w || view.height !== hh) { view.width = w; view.height = hh; el.style.setProperty('--shape', String(w / hh)); }
    if (moving()) V.renderFrame(p, look(), view, null); else { if (settling) { dirty = true; return; } settling = true; try { await V.exactFrame(p, look(), view); } catch (e) { root.S88Faults.warn('the Visual Lab', e); } settling = false; if (gone) return; }
    const g = view.getContext('2d');
    if (line?.x.length) { const [t, , wide] = TOOLS[tool], z = w / V.W; g.save(); g.strokeStyle = root.S88VideoSteps.INKS[t]; g.lineWidth = wide * z; g.lineCap = g.lineJoin = 'round'; g.beginPath(); line.x.forEach((x, i) => g[i ? 'lineTo' : 'moveTo'](x * w / 100, line.y[i] * hh / 100)); g.lineTo(line.x.at(-1) * w / 100 + .01, line.y.at(-1) * hh / 100); g.stroke(); g.restore(); }
    if (view.at && hold()?.draws) K.cross(g, view.at.x * w, view.at.y * hh, w / 60);
  }
  let was = null;
  function tick(now) {
    frame = root.requestAnimationFrame(tick); const run = moving();
    if (was !== sounding()) { was = sounding(); player(); }
    if (now - last < 31 || document.hidden) return;
    if (sounding()) bar = root.S88.heardSteps() / 16; else if (on) { const s = Math.min(.25, (now - last) / 1000), m = tempo(); bar = m ? m.step(m.at(bar * 16) + s) / 16 : bar + s * (song().bpm || 120) / 240; }
    last = now; if (!run && !dirty && !view.dirty) return;
    dirty = view.dirty = false; paint().catch(e => { root.S88Faults.error('the Visual Lab', e); on = false; });
  }
  const came = () => { dirty = true; small.again(); };
  up.addEventListener('video-picture', came);

  // ================================================================== small pictures, drawn one at a time while nothing else is to be done
  const small = (() => {
    const list = new Map(); let due = 0, late = [];
    const see = new root.IntersectionObserver(l => { for (const e of l) if (e.isIntersecting) { see.unobserve(e.target); list.set(e.target, e.target.thing); } next(); }, { rootMargin: '90px' });
    const idle = root.requestIdleCallback ? f => root.requestIdleCallback(f, { timeout: 900 }) : f => setTimeout(f, 40);
    const next = () => { if (!due && list.size && !gone) { due = 1; idle(work); } };
    const work = () => {
      due = 0; if (gone) return; const one = list.entries().next().value; if (!one) return; list.delete(one[0]); const [c, thing] = one;
      if (c.isConnected) { const V = VE(), big = work.big || (work.big = document.createElement('canvas')); if (big.width !== V.W || big.height !== V.H) { big.width = V.W; big.height = V.H; }
        let ok = false; try { ok = V.still(big, sceneOf(thing()), .4, 2.2, root.S88NewSchool.clock(song(), REST), { level: .5, bpm: 120 }); } catch (e) { root.S88Faults.error('a small picture', e); ok = true; }
        if (ok) { const g = c.getContext('2d'), k = Math.max(c.width / big.width, c.height / big.height); g.imageSmoothingQuality = 'high'; g.drawImage(big, (c.width - big.width * k) / 2, (c.height - big.height * k) / 2, big.width * k, big.height * k); } else late.push(one); }
      next();
    };
    return { of(thing) { const c = h('canvas', { width: 192, height: 108, 'aria-hidden': 'true' }); c.thing = thing; see.observe(c); return c; }, again() { for (const [c, t] of late) list.set(c, t); late = []; next(); }, redo(box) { for (const c of box.querySelectorAll('canvas')) see.observe(c); }, stop() { see.disconnect(); list.clear(); } };
  })();
  /** one of many, each with its picture */
  const tile = (k, name, thing, now, go, art) => h('button', { type: 'button', class: 'vis-tile', 'data-k': k, 'aria-pressed': now == null ? null : String(!!now), title: name, onclick: go }, thing ? small.of(thing) : h('i', null, P.icon(art || 'curve', 24)), h('span', null, name));

  // ================================================================== its settings
  /** one setting put at a value, by its command: a gesture is one step of undo */
  const change = (key, v) => {
    const s = page.now(), q = root.S88LabStore.get(ID).setting(s, key); if (!q) return; let o = s;
    for (const p of q.path.slice(0, -1)) o = o[p]; o[q.path.at(-1)] = v; page.push(s); st = page.now(); dirty = true;
  };
  const kept = new Map(), values = () => { for (const [key, e] of kept) { const q = root.S88LabStore.get(ID).setting(st, key); if (q) e.tell?.(root.S88LabStore.at(st, q.path)); } };
  const who = m => {
    const name = song().tracks[m.track]?.name || '';
    return { LEVEL: () => msg('visual-level'), BEAT: () => msg('visual-beat'), BAR: () => msg('visual-bar'), TRACK: () => msg('visual-notes-of', { track: name }), LFO: () => msg('visual-lfo-of', { track: name, number: m.lfo + 1 }),
      LINE: () => msg('visual-line-of', { name: lines().find(l => l.id === m.lane)?.name || '' }) }[m.by]();
  };
  const lines = () => (song().automation || []).filter(l => l.target);
  /** what a setting can move with: the sound, the beat, a track's notes or an LFO of its sound, a line of automation */
  function movers(at, key, name, now) {
    const set = o => () => page.run('moves', { control: key, deep: now?.deep ?? 40, ...o }), is = o => !!now && Object.entries(o).every(([k, v]) => now[k] === v), row = o => ({ label: who(o), on: is(o), go: set(o) });
    const sub = (label, list) => list.length > 0 && { label, sub: true, go: () => P.menu(at, [{ head: label }, ...list.map(row)], { label }) }, tracks = song().tracks.map((_, i) => i);
    P.menu(at, [{ label: msg('visual-nothing'), on: !now, go: () => page.run('moves', { control: key }) }, ...['LEVEL', 'BEAT', 'BAR'].map(by => row({ by })),
      sub(msg('visual-tracks'), tracks.map(track => ({ by: 'TRACK', track }))), sub(msg('visual-lfos'), tracks.flatMap(track => (root.S88Movers?.sound({ t: track, pad: -1 })?.lfo || []).slice(0, 4).map((_, lfo) => ({ by: 'LFO', track, lfo })))),
      sub(msg('visual-lines'), lines().map(l => ({ by: 'LINE', lane: l.id })))], { label: msg('visual-moves', { name }) });
  }
  const range = (key, label, o) => {
    const e = root.S88Controls.control({ id: key, k: key, label, min: o.lo, max: o.hi, value: o.now, def: o.def, step: o.step || 1, mid: o.lo < 0 ? 0 : undefined, format: v => Math.round(v * 100) / 100 + (o.unit || ''), set: v => o.set(v) });
    return e;
  };
  function setting(key, label) {
    const q = root.S88LabStore.get(ID).setting(st, key), v = root.S88LabStore.at(st, q.path); if (!q) return null;
    if (q.names) return h('label', { class: 'fld' }, h('b', null, label), h('select', { class: 'pl-pick', 'aria-label': label, 'data-k': key, onchange: e => { change(key, (q.values || q.names)[e.target.selectedIndex]); panel(); } }, q.names.map((n, i) => h('option', { selected: (q.values || q.names)[i] === v }, /^[A-Z ]+$/.test(n) ? cap(n) : n))));
    const e = range(key, label, { lo: q.lo, hi: q.hi, def: q.def, step: q.step, unit: q.show(0).slice(1), now: v, set: n => change(key, n) }); kept.set(key, e);
    const m = X().moverAt(st, key); if (!m) return h('div', { class: 'vis-set' }, e);
    const now = m.of.moves?.[m.k], say = msg('visual-moves', { name: label });
    const b = h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': key + '.by', 'aria-label': say, title: now ? who(now) : say, 'aria-pressed': String(!!now), 'aria-haspopup': 'menu', onclick: () => movers(b, key, label, now) }, P.icon('curve', 16));
    return h('div', { class: 'vis-set' }, e, b, now && h('div', { class: 'vis-by' }, range(key + '.deep', who(now), { lo: -100, hi: 100, def: 40, unit: '%', now: now.deep, set: n => deep(key, n) })));
  }
  const deep = (key, n) => { const s = page.now(), m = X().moverAt(s, key); m.of.moves[m.k].deep = n; page.push(s); st = page.now(); dirty = true; };

  // ================================================================== what it is of
  const things = () => ({
    MOVING: () => root.S88MovingPictures.PICTURES.map(p => ({ id: p.id, name: p.name, thing: { ...st.thing, kind: 'MOVING', pic: p.id, name: p.name } })),
    CLIP: () => stock.filter(x => x.id.startsWith('CLIP:')).map(x => ({ id: x.id.slice(5), name: x.label })), PHOTO: () => stock.filter(x => x.id.startsWith('PHOTO:')).map(x => ({ id: x.id.slice(6), name: x.label })),
    PATTERN: () => stock.filter(x => x.id.startsWith('PATTERN:')).map(x => ({ id: x.id.slice(4), name: x.label })),
    DRAWN: () => (host.getPictures?.() || []).map(p => ({ id: p.id, name: cap(p.name), go: () => drawn(p) })),
    SCENE: () => (root.S88Video.project()?.scenes || []).map((s, i) => ({ id: s.id, name: cap(s.name || msg('visual-scene') + ' ' + (i + 1)) })),
  });
  const OF = { MOVING: 'pic', CLIP: 'clip', PHOTO: 'photo', PATTERN: 'gen', SCENE: 'scene' };
  async function drawn(p) { const clip = await up.S88DawVideo.clipOf(up.S88Surface.page.g, p); if (clip && !gone) page.run('source', { thing: { kind: 'CLIP', clip: clip.clip, name: cap(p.name), tapePrint: clip.tapePrint, clipLook: clip.clipLook, fit: clip.fit } }); }
  const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => {
    const f = file.files[0]; file.value = ''; if (!f) return;
    try { const url = await up.S88DawVideo.shrink(f); if (!gone) page.run('source', { thing: { kind: 'PHOTO', photo: url, name: f.name.replace(/\.[^.]*$/, '').slice(0, 28) } }); } catch { host.toast(msg('video-that-is-not-a-picture-this')); }
  } });
  /** a picture's name, as the library says it where a script has only its id */
  const named = t => (t.name === t[OF[t.kind]] && stock.find(x => x.id === t.kind + ':' + t.name)?.label) || t.name;
  /** the tiles of a shelf. pick(kind, id): what is done with one */
  const shelfOf = (kind, now, pick) => h('div', { class: 'vis-tiles', 'data-scroll': kind }, things()[kind]().map(x => tile(kind + ':' + x.id, x.name, kind === 'DRAWN' ? null : () => ({ ...X().source({ kind, [OF[kind]]: x.id, ...(x.thing || {}) }) }), x.go ? null : now(x.id), x.go || (() => pick(kind, x.id, x.name)), 'curve')));
  const source = () => {
    const l = SHELVES.filter(([k]) => k !== 'SCENE' || things().SCENE().length), t = st.thing;
    const card = [h('div', { class: 'vis-row' }, h('select', { class: 'pl-pick', 'aria-label': msg('visual-picture'), 'data-k': 'shelf', onchange: e => { shelf = e.target.value; panel(); } }, l.map(([k, m]) => h('option', { value: k, selected: k === shelf }, msg(m)))),
      shelf === 'PHOTO' && h('button', { type: 'button', class: 'pl-b', 'data-k': 'own', onclick: () => file.click() }, msg('visual-photo-own'))),
      shelfOf(shelf, id => t.kind === shelf && t[OF[shelf]] === id, (kind, of, name) => page.run('source', { thing: { kind, [OF[kind]]: of, name } }))];
    const own = t.kind === shelf || shelf === 'DRAWN' ? [t.kind === 'MOVING' && setting('palette', msg('visual-colours')), ...X().own(t).map(([k]) => setting(k, root.S88LabStore.get(ID).setting(st, k).name))].filter(Boolean) : [];
    return [...card, own.length > 0 && h('div', { class: 'vis-sets' }, own)];
  };

  // ================================================================== what is done to it
  const strip = f => {
    const n = open, pickOne = b => P.menu(b, [{ label: msg('visual-second-same'), on: !f.with, go: () => page.run('strip', { step: n }) }, ...SHELVES.filter(([k]) => k !== 'DRAWN').map(([k, m]) => { const l = things()[k](); return l.length > 0 && { label: msg(m), sub: true, go: () => P.menu(b, [{ head: msg(m) }, ...l.map(x => ({ label: x.name, on: f.with?.kind === k && f.with[OF[k]] === x.id, go: () => page.run('strip', { step: n, kind: k, of: x.id }) }))], { label: msg(m) }) }; })], { label: msg('visual-second') });
    const b = h('button', { type: 'button', class: 'pl-b', 'data-k': 'second', 'aria-haspopup': 'menu', onclick: () => pickOne(b) }, f.with ? named(f.with) : msg('visual-second-same')); return h('div', { class: 'fld' }, h('b', null, msg('visual-second')), b);
  };
  const pens = f => h('div', { class: 'vis-row' }, P.choice(msg('visual-tools'), TOOLS.map(([, m], i) => [i, msg(m)]), tool, i => { tool = i; panel(); }), f.marks?.length > 0 && h('button', { type: 'button', class: 'pl-b', 'data-k': 'unmark', 'aria-label': msg('visual-unmark'), title: msg('visual-unmark'), onclick: () => page.run('unmark', { step: open }) }, P.icon('undo', 16)));
  const step = (f, i, l) => {
    const n = i + 1, q = App().film.fxOf(f.type), name = q?.name || f.type, is = open === n, to = k => () => { const was = open; if (page.run('shift', { step: n, to: k }) !== false) { open = was === n ? k : was === k ? n : was; panel(); } };
    const head = h('header', null, h('button', { type: 'button', class: 'vis-name', 'data-k': 'step' + n, 'aria-expanded': String(is), onclick: () => { open = is ? -1 : n; line = null; panel(); } }, P.icon(is ? 'up' : 'down', 12), h('b', null, name)),
      ...P.tools({ id: 'step' + n, name, on: !f.off, down: true, power: () => page.run('on', { step: n }), earlier: to(n - 1), later: to(n + 1), first: !i, last: n === l.length, remove: () => { if (open > n) --open; else if (open === n) open = Math.min(n, l.length - 1) || 0; page.run('remove', { step: n }); } }));
    return h('section', { class: 'vis-card' + (f.off ? ' off' : ''), 'aria-label': name }, head, is && h('div', { class: 'vis-in' }, f.type === 'SCRATCH' && pens(f), h('div', { class: 'vis-sets' }, X().knobs(f).map(x => setting(n + '.' + x.k, x.label)), f.type === 'STRIPS' && strip(f),
      h('button', { type: 'button', class: 'pl-b', 'data-k': n + '.seed', onclick: () => { change(n + '.seed', 1 + ((f.seed || 1) * 37 + 11) % 9999); } }, msg('visual-other')))));
  };
  const add = b => {
    const by = new Map(); for (const q of App().film.FX) by.set(q.group || msg('visual-steps'), [...(by.get(q.group || msg('visual-steps')) || []), q]);
    const put = type => () => { if (page.run('add', { type }) !== false) { open = st.thing.fx.length; panel(); el.querySelector(`[data-k="step${open}"]`)?.focus({ preventScroll: true }); } }, rows = l => l.map(q => ({ label: q.name, go: put(q.id) })), near = ['Film', 'Glitch'];
    P.menu(b, [...near.flatMap(g => [{ head: g }, ...rows(by.get(g) || [])]), '-', ...[...by].filter(([g]) => !near.includes(g)).map(([g, l]) => ({ label: g, sub: true, go: () => P.menu(b, [{ head: g }, ...rows(l)], { label: g }) }))], { label: msg('visual-add-step') });
  };

  // ================================================================== where it goes
  const run = (id, a = {}) => root.S88C.exec(ID + '.' + id, a);
  const video = () => {
    const lab = App().visualLab, at = lab.home(), follows = lab.linked(), names = (root.S88Video.project()?.scenes || []).map((s, i) => i + 1 + ' ' + cap(s.name || ''));
    let now = 0; const go = h('button', { type: 'button', class: 'pl-b hot', 'data-k': 'keep', onclick: () => { if (run('keep', at ? {} : { to: now }) === false) panel(); } }, P.icon('film', 16), msg(at ? 'visual-update' : 'visual-put'));
    if (at) return [h('div', { class: 'vis-row' }, go, h('button', { type: 'button', class: 'pl-b', 'data-k': 'go', onclick: () => { up.S88Video.act({ do: 'video_pick', scene: at.i, id: at.id }); up.S88Surface.page.enter('room:video'); } }, msg('visual-open-video')), h('button', { type: 'button', class: 'pl-b', 'data-k': 'new', onclick: () => run('new') }, msg('visual-new')))];
    const list = [...(follows ? [] : [[0, msg('visual-new-scene')]]), ...names.map((n, i) => [i + 1, n])]; now = list.some(x => x[0] === st.to) ? st.to : list[0]?.[0] || 0;
    return [h('div', { class: 'vis-row' }, go, list.length > 1 && h('select', { class: 'pl-pick', 'aria-label': msg('visual-scene'), 'data-k': 'to', onchange: e => change('to', +e.target.value) }, list.map(([v, n]) => h('option', { value: v, selected: v === now }, n))))];
  };

  // ================================================================== the page
  const play = h('button', { type: 'button', class: 'pl-b', 'data-k': 'play', onclick: () => { if (sounding()) host.stopPlayback(); else on = !on; player(); } }), player = () => play.replaceChildren(P.icon(moving() ? 'pause' : 'play', 16), msg(moving() ? 'visual-pause' : 'visual-play'));
  const looks = h('div', { class: 'vis-tiles', role: 'group', 'aria-label': msg('visual-looks') }, X().PRESETS.map(p => tile('look:' + p.id, p.name, () => ({ ...(p.picture ? X().source({ kind: 'MOVING', ...p.picture }) : { ...st.thing }), fx: X().stepsOf(p) }), null, () => { open = 1; line = null; page.run('look', { value: p.id }); })));
  const flow = h('div', { class: 'vis-flow' }), side = h('div', { class: 'vis-side pl' }, flow, file);
  el.replaceChildren(h('div', { class: 'vis' }, h('div', { class: 'vis-show' }, h('div', { class: 'vis-screen' }, view)), h('div', { class: 'vis-under pl' }, h('div', { class: 'vis-row' }, play)), side, h('div', { class: 'vis-looks pl' }, h('h3', { class: 'lab-h' }, msg('visual-looks')), looks)));
  let pictured = '';
  function panel() {
    if (gone) return; if (open > st.thing.fx.length) open = st.thing.fx.length || 0;
    const key = document.activeElement?.dataset?.k, held = flow.contains(document.activeElement) && key, stood = held ? document.activeElement.getBoundingClientRect().top : 0, rolled = new Map([...flow.querySelectorAll('[data-scroll]')].map(e => [e.dataset.scroll, e.scrollTop]));
    kept.clear(); const l = st.thing.fx, first = !open;
    const a = h('button', { type: 'button', class: 'pl-b', 'data-k': 'add', 'aria-haspopup': 'menu', disabled: l.length >= X().MOST, onclick: () => add(a) }, P.icon('plus', 16), msg('visual-add-step'));
    flow.replaceChildren(h('section', { class: 'vis-card', 'aria-label': msg('visual-picture') }, h('header', null, h('button', { type: 'button', class: 'vis-name', 'data-k': 'step0', 'aria-expanded': String(first), onclick: () => { open = first ? -1 : 0; line = null; panel(); } }, P.icon(first ? 'up' : 'down', 12), h('b', null, named(st.thing)))), first && h('div', { class: 'vis-in' }, source())),
      ...l.map(step), a, h('section', { class: 'vis-card', 'aria-label': msg('visual-put') }, h('div', { class: 'vis-in' }, video())));
    for (const e of flow.querySelectorAll('[data-scroll]')) e.scrollTop = rolled.get(e.dataset.scroll) || 0;
    const same = held && flow.querySelector(`[data-k="${root.CSS.escape(key)}"]`);
    // (what was pressed stays under the finger, and out from under the picture, when a step above it has folded)
    if (same) { same.focus({ preventScroll: true }); const over = side.offsetLeft < view.clientWidth ? view.getBoundingClientRect().bottom + 6 : 0; for (const e of [document.body, document.scrollingElement]) e.scrollTop += same.getBoundingClientRect().top - Math.max(stood, over); }
    view.classList.toggle('held', !!hold()); view.classList.toggle('draws', !!hold()?.draws);
    tell(); player(); const { fx, moves, ...pic } = st.thing, now = JSON.stringify(pic); if (now !== pictured) { if (pictured) small.redo(looks); pictured = now; }
  }
  panel(); root.S88VideoPictures.things().then(l => { stock = l; if (!gone) panel(); });
  frame = root.requestAnimationFrame(tick);
  const close = () => { if (gone) return; gone = true; life.abort(); root.cancelAnimationFrame(frame); up.removeEventListener('video-picture', came); small.stop(); page.stop(); P.closeMenu(); };
  root.addEventListener('pagehide', close, { once: true });
  return { close };
}
root.S88VisualLabPage = { build };
root.S88Workshop.builders.visuals = (el, host) => build(el, host).close;
})(window);
