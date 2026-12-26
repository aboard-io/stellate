// The stage of Stoats: Excalibur draws the hill, the stoats and what they hit, and hears the finger (ui/lib/excalibur). It is
// told what is on each path and where everybody is; it knows no notes and keeps no time. One picture dot is one dot of the
// canvas, and the page makes the canvas a whole number of times larger, so every edge is sharp.
(function (root) {
'use strict';
const Art = root.S88StoatsArt, MARGIN = 6, HEEL = 0.42, REACH = 13;
let lib = null;
const engineOf = () => lib || (lib = import(new URL('lib/excalibur/excalibur.min.js', document.baseURI).href));
const KIND = who => ['maud', 'otto'].includes(who) ? 'tunnel' : 'branch';

/** how a page of paces is folded: so few lines as will do, each of whole beats, as even as they can be
 *  @param {number} per paces on a page @param {number[]} starts where its beats begin @param {number} most paces in a line */
function fold(per, starts, most) {
  if (per <= most) return [{ from: 0, n: per }];
  const ends = [...starts.slice(1), per], cut = room => { const out = []; let from = 0, last = 0; for (const e of ends) { if (e - from > room) { if (last === from) return null; out.push({ from, n: last - from }); from = last; if (e - from > room) return null; } last = e; } out.push({ from, n: per - from }); return out; };
  const few = cut(most); if (!few) { const n = Math.ceil(per / Math.ceil(per / most)); return Array.from({ length: Math.ceil(per / n) }, (_, f) => ({ from: f * n, n: Math.min(n, per - f * n) })); }
  for (let room = Math.ceil(per / few.length); room < most; ++room) { const l = cut(room); if (l && l.length === few.length) return l; }
  return few;
}
/** how the hill is laid out in a box: whole dots, paces wide enough for a thumb, the bar folded when they would not be
 *  @param {number} width @param {number} height in CSS pixels @param {number} rows @param {number} per paces on a page @param {boolean} touch
 *  @param {number[]} [starts] the paces on which a beat begins */
function layout(width, height, rows, per, touch, starts = Array.from({ length: Math.ceil(per / 4) }, (_, i) => i * 4)) {
  const need = touch ? 44 : 30, lines = fold(per, starts, Math.max(1, Math.floor((width - 24) / need))), n = lines.length, cols = Math.max(...lines.map(l => l.n));
  let k = 2; for (let q = 3; q <= 6; ++q) if ((width / q - MARGIN * 2) / cols >= 23 && height / q / n / rows >= 42) k = q;
  const foot = Math.ceil(20 / k) + 5, w = Math.floor(width / k), strip = Math.max(Math.floor(height / k / n), rows * 34 + foot), pace = Math.min(60, Math.floor((w - MARGIN * 2) / cols)), left = Math.floor((w - pace * cols) / 2);
  const pitch = Math.min(64, Math.floor((strip - foot) / rows)), top = strip - foot - pitch * rows;
  return { k, w, h: strip * n, fold: n, lines, cols, per, strip, pace, left, pitch, rows, x: c => left + (c + HEEL) * pace, y: (row, f) => f * strip + top + pitch * (row + 1), line: i => lines.findIndex(l => i < l.from + l.n) };
}

/** @param {HTMLElement} host @param {{ tap?: (at: any) => void, struck?: (hit: any) => void }} on */
async function create(host, on) {
  const ex = await engineOf(), el = document.createElement('canvas'); el.setAttribute('aria-hidden', 'true'); host.prepend(el);
  // (its warnings are said as ours are: it prints an empty line first. That a frame must be in focus to hear the keys is no matter here:
  // the game takes no keys from it)
  const said = ex.Logger.getInstance();
  said.clearAppenders();
  said.addAppender({ log(level, args) { const text = args.map(a => a?.message ?? String(a)).join(' '); if (level >= ex.LogLevel.Warn && !/might be in a iframe/.test(text)) root.S88Faults[level > ex.LogLevel.Warn ? 'error' : 'warn']('the picture', args.find(a => a instanceof Error) || text); } });
  const game = new ex.Engine({ canvasElement: el, resolution: { width: 200, height: 200 }, viewport: { width: 400, height: 400 }, displayMode: ex.DisplayMode.Fixed, pixelArt: true, antialiasing: false, snapToPixel: true,
    suppressHiDPIScaling: true, suppressPlayButton: true, suppressConsoleBootMessage: true, grabWindowFocus: false, pointerScope: ex.PointerScope.Canvas, scrollPreventionMode: ex.ScrollPreventionMode.None, physics: false,
    backgroundColor: ex.Color.fromHex('#241a2a'), configurePerformanceCanvas2DFallback: { allow: false } });
  const clock = game.debug.useTestClock(); await game.start();
  const scene = game.currentScene; scene.camera.anchor?.setTo?.(0, 0); let gone = false, layer = [], P = null, W = null, seen = 0;
  const pictures = new Map(), v = (x, y) => ex.vec(x, y);
  /** a canvas as a picture the engine can draw, when it has it */
  const source = async c => { const s = ex.ImageSource.fromHtmlCanvasElement(c); await s.load?.(); await s.ready; return s; };
  const sprite = s => ex.Sprite.from(s);
  const actor = (x, y, z, g) => { const a = new ex.Actor({ pos: v(x, y), anchor: v(0, 0), z, collisionType: ex.CollisionType.PreventCollision }); if (g) a.graphics.use(g); scene.add(a); return a; };
  const sheets = {};
  async function stoats(winter) {
    if (sheets[winter]) return sheets[winter];
    const s = Art.sheet(winter), img = await source(s.el), made = new Map();
    return sheets[winter] = (who, stride, arm) => { const key = who + stride + arm; let g = made.get(key); if (!g) { const q = s.at(who, stride, arm); made.set(key, g = new ex.Sprite({ image: img, sourceView: { x: q.x, y: q.y, width: q.w, height: q.h } })); } return g; };
  }
  /** every picture of a thing a path has, made before it is wanted: as it stands, struck, a moment after, and up or down in its hole */
  const keyOf = (who, c) => [who, c.tile, c.count, c.chance].join();
  async function things(cells) {
    await Promise.all(cells.map(async ([who, c]) => {
      const key = keyOf(who, c); if (pictures.has(key)) return; const make = o => source(Art.canvas(c.tile === 'burrow' ? Art.burrow() : Art.thing(who, c.tile, { count: c.count, ...o }))).then(sprite);
      const [still, hit, after, up] = await Promise.all([make({ chance: c.chance }), make({ state: 1 }), make({ state: 2 }), make({ chance: 100 })]); pictures.set(key, { still, hit, after, up });
    }));
    if (!pictures.has('mole')) { pictures.set('mole', { still: sprite(await source(Art.canvas(Art.mole(1)))) }); pictures.set('label', { still: sprite(await source(Art.canvas(Art.label()))) }); }
  }
  // where a finger is, in rows and paces. The engine hears it on the canvas; the canvas keeps a finger that slides off it
  const place = p => { if (!P || !W) return null; const f = Math.max(0, Math.min(P.fold - 1, Math.floor(p.y / P.strip))), c = Math.floor((p.x - P.left) / P.pace); let row = P.rows - 1; for (let r = 0; r < P.rows; ++r) if (p.y <= P.y(r, f) + 5) { row = r; break; } return c < 0 || c >= P.lines[f].n ? null : { row, c: P.lines[f].from + c }; };
  let held = null;
  const pointers = game.input.pointers;
  let by = null; // (the page's own event: whether it is a finger, and which keys are down)
  const tell = (type, e) => { on.tap?.({ type, at: place(e.worldPos), touch: by?.pointerType === 'touch' || by?.pointerType === 'pen', roll: !!(by?.metaKey || by?.ctrlKey) }); };
  pointers.on('down', e => { held = e.pointerId; tell('down', e); }); pointers.on('move', e => { if (held === e.pointerId) tell('move', e); });
  pointers.on('up', e => { if (held === e.pointerId) { held = null; tell('up', e); } }); pointers.on('cancel', e => { held = null; tell('cancel', e); });
  const wake = e => { by = e; if (e.type === 'pointerdown') el.setPointerCapture(e.pointerId); else if (e.type === 'pointermove' && held == null) return; if (e.type === 'pointercancel') { held = null; on.tap?.({ type: 'cancel', at: null }); } queueMicrotask(() => { if (!gone) clock.step(1); }); };
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) el.addEventListener(t, wake);
  el.addEventListener('contextmenu', e => e.preventDefault()); // (a long press, and Ctrl with the mouse on a Mac)

  let turn = 0, sky = null;
  /** a new hill. world: { look: a sky's name, seed, page, starts: the paces of a page on which a beat begins, rows: [{ pad, who, len, cells, labels, late: s => paces }] } */
  async function set(world, plan) {
    const me = ++turn, s = Art.SKY[world.look] || Art.SKY.spring, { w, h, fold, strip, pace, cols, lines } = plan, beats = new Set(world.starts);
    const upper = world.rows.map((r, i) => [KIND(r.who), i]).filter(([k]) => k === 'branch').map(([, i]) => i).pop() ?? -1;
    const kinds = world.rows.map((r, i) => i === upper ? 'grass' : KIND(r.who));
    const full = document.createElement('canvas'), front = document.createElement('canvas'), edge = document.createElement('canvas'); for (const c of [full, front, edge]) { c.width = w; c.height = h; }
    const drift = [];
    for (let f = 0; f < fold; ++f) {
      const y0 = f * strip, { from, n } = lines[f], rows = world.rows.map((r, i) => {
        const at = c => { const step = world.page * plan.per + from + c; return step < r.len && c < n ? Math.round(plan.x(c + r.late(step))) : null; };
        return { kind: kinds[i], y: plan.y(i, f) - y0, room: plan.pitch - 7, paces: Array.from({ length: cols }, (_, c) => at(c)), beats4: Array.from({ length: cols }, (_, c) => c < n && beats.has(from + c)), beats: world.starts.filter(q => q > from && q < from + n).map(q => plan.left + (q - from) * pace) };
      });
      // (with nobody up there the grass is above the first hall)
      const grass = upper >= 0 ? rows[upper].y : rows[0].y - rows[0].room - 7, put = (c, px, y) => c.getContext('2d').drawImage(Art.canvas(px), 0, y);
      const land = upper >= 0 ? rows : [{ kind: 'grass', y: grass, room: 0, paces: [], beats4: [], beats: [] }, ...rows];
      put(full, Art.sky(s, w, strip, grass, f, fold), y0); put(front, Art.ground(s, w, strip, land, f * 7 + world.seed), y0);
      if (land.some(r => r.kind === 'branch')) put(edge, Art.trunk(s, strip, 0, grass), y0);
      const high = Math.max(24, Math.min(70, Math.round(grass * 0.62)));
      drift.push([Art.clouds(s, w * fold, Math.max(26, Math.min(48, grass * 0.5))), y0, 0.35, 2, f * w], [Art.hills(s, w * fold, high + 14, false), y0 + grass - high - 12, 0.5, 3, f * w], [Art.hills(s, w * fold, high, true), y0 + grass - high + 2, 1.4, 4, f * w]);
      plan.grass = (plan.grass || []).concat(y0 + grass);
    }
    const cells = world.rows.flatMap(r => r.cells.filter(Boolean).map(c => [r.who, c]));
    const [look, back, land, bark, moving] = await Promise.all([stoats(!!s.winter), source(full), source(front), source(edge), Promise.all(drift.map(([px]) => source(Art.canvas(px)))), things(cells)]);
    if (gone || me !== turn) return false;
    // (the new hill is ready: the old one goes in the same picture)
    for (const a of layer) a.kill(); layer = []; const add = (...a) => { const q = actor(...a); layer.push(q); return q; };
    if (!P || P.w !== w || P.h !== h || P.k !== plan.k) { game.screen.resolution = { width: w, height: h }; game.screen.viewport = { width: w * plan.k, height: h * plan.k }; game.screen.applyResolutionAndViewport(); scene.camera.pos = v(w / 2, h / 2); el.style.width = w * plan.k + 'px'; el.style.height = h * plan.k + 'px'; }
    P = plan; W = world; sky = s; add(0, 0, 0, sprite(back)); add(0, 0, 10, sprite(land)); add(0, 0, 30, sprite(bark));
    W.moving = drift.map(([px, y, rate, z, from], i) => ({ rate, from, w: px.w, two: [0, 1].map(n => add(n * px.w, y, z, sprite(moving[i]))) }));
    W.things = world.rows.flatMap((r, row) => r.cells.flatMap((c, step) => {
      const n = step - world.page * plan.per; if (!c || n < 0 || n >= plan.per) return [];
      const f = plan.line(n), burrow = c.tile === 'burrow', x = Math.round(plan.x(n - lines[f].from + (burrow ? 0 : r.late(step)))), y = plan.y(row, f), pic = pictures.get(keyOf(r.who, c)), a = add(x - Art.THING.x, y - Art.THING.foot + (burrow ? 1 : 0), burrow ? 24 : 16, pic.still);
      if (r.labels?.[step]) add(x + 5, y - 13, 26, pictures.get('label').still);
      return [{ row, step, x, y, pic, a, now: 'still', cell: c, who: r.who }];
    }));
    W.walkers = world.rows.map(() => [0, 1, 2].map(() => { const a = add(0, 0, 20); a.graphics.isVisible = false; return a; })); W.look = look;
    fall(); W.last = null; W.flash = []; return true;
  }
  // what comes down, all of it from the time that has gone by, so nothing is kept
  let air = 0;
  function fall() {
    const a = new ex.Actor({ pos: v(0, 0), anchor: v(0, 0), z: 28 }), h = Art.hash, C = c => ex.Color.fromHex(c), kind = sky.falls, inks = { rain: C('#c4d6de'), storm: C('#a9bccb'), snow: C('#ffffff'), leaves: ['#e88d35', '#c4592a', '#f8c94e'].map(C), fireflies: C('#ffe98a'), mist: C('#eef0e2') };
    a.graphics.onPostDraw = g => {
      const { w } = P; if (!kind) return;
      P.grass.forEach((floor, f) => {
        const y0 = f * P.strip, tall = floor - y0, n = Math.round(w * tall / ({ rain: 420, storm: 210, snow: 420, leaves: 1900, fireflies: 1500, mist: 2400 }[kind]));
        for (let i = 0; i < n; ++i) {
          const speed = 0.7 + h(i, 31) * 0.6, t = air * speed / 1000, x0 = h(i, 32) * w, p0 = h(i, 33);
          const wrap = (q, m) => ((q % m) + m) % m, dot = (x, y, a1, b, c) => g.drawRectangle(v(Math.round(x), Math.round(y)), a1, b, c);
          if (kind === 'rain' || kind === 'storm') { const y = wrap(p0 * tall + t * 230, tall), x = wrap(x0 - y * (kind === 'storm' ? 0.5 : 0.15), w); dot(x, y0 + y, 1, Math.min(kind === 'storm' ? 6 : 4, tall - y), inks[kind]); }
          if (kind === 'snow') dot(wrap(x0 + Math.sin(t * 1.3 + i) * 7, w), y0 + wrap(p0 * tall + t * 16, tall), i % 4 ? 1 : 2, i % 4 ? 1 : 2, inks.snow);
          if (kind === 'leaves') dot(wrap(x0 + Math.sin(t * 1.7 + i) * 12 + t * 6, w), y0 + wrap(p0 * tall + t * 14, tall), Math.sin(t * 4 + i) > 0 ? 3 : 2, Math.sin(t * 4 + i) > 0 ? 1 : 2, inks.leaves[i % 3]);
          if (kind === 'fireflies' && Math.sin(t * 2.2 + i * 2) > -0.2) dot(wrap(x0 + Math.sin(t * 0.7 + i) * 14, w), floor - 6 - p0 * tall * 0.7 + Math.cos(t * 0.9 + i * 3) * 6, i % 3 ? 1 : 2, i % 3 ? 1 : 2, inks.fireflies);
          if (kind === 'mist') { const x = wrap(x0 + t * 5, w + 60) - 60, y = floor - 4 - p0 * tall * 0.5; for (let q = i % 2; q < 60; q += 2) dot(x + q, y + (q % 4 ? 1 : 0), 1, 1, inks.mist); }
        }
      });
    };
    scene.add(a); layer.push(a); W.air = a; sparks();
  }
  // chips, seeds and the star of a blow
  let bits = [];
  function sparks() {
    const a = new ex.Actor({ pos: v(0, 0), anchor: v(0, 0), z: 27 }), C = new Map(), ink = c => { let q = C.get(c); if (!q) C.set(c, q = ex.Color.fromHex(c)); return q; };
    a.graphics.onPostDraw = g => { for (const b of bits) { const t = (air - b.at) / 1000; if (t < 0) continue;
      if (b.star) { const r = b.star, d = t * 60; for (const [x, y] of [[1, 0], [-1, 0], [0, -1], [0.7, -0.7], [-0.7, -0.7]]) for (let q = 3 + d; q < 3 + d + r; ++q) g.drawRectangle(v(Math.round(b.x + x * q), Math.round(b.y + y * q)), 1, 1, ink('#fff6e0')); }
      else g.drawRectangle(v(Math.round(b.x + b.dx * t), Math.round(b.y + b.dy * t + b.g * t * t)), b.size, b.size, ink(b.c)); } };
    scene.add(a); layer.push(a);
  }
  const CHIPS = { maud: ['#e6b878', '#9c653c'], orrin: ['#f9dda6', '#c08a50'], alder: ['#fff1d0', '#e27d97'], tick: ['#ffffff', '#f5c53c'], fenn: ['#ffffff', '#dfe6ee'], nettie: ['#d9943c', '#7f6236'], bram: ['#fff0a0', '#f2bd37'], otto: ['#fff6e0', '#93a5b4'] };
  function burst(q) {
    const loud = { soft: 0, hit: 1, loud: 2 }[q.cell.tile], y = q.y - [5, 9, 14][loud], n = 2 + loud * 3; bits.push({ star: 1 + loud * 2, x: q.x, y, at: air, life: 90 + loud * 40 });
    for (let i = 0; i < (q.who === 'fenn' ? n * 2 : n); ++i) { const a = Art.hash(q.step * 7 + i, i) * 6.28, seed = q.who === 'fenn', v0 = seed ? 9 : 34 + loud * 14; bits.push({ x: q.x, y, dx: Math.cos(a) * v0 + (seed ? 8 : 0), dy: seed ? Math.sin(a) * v0 - 5 : -Math.abs(Math.sin(a)) * v0 - 14, g: seed ? 1 : 120, size: i % 3 ? 1 : 2, c: CHIPS[q.who][i % 2], at: air, life: seed ? 1700 : 380 }); }
  }

  /** somebody else is playing: each goes to a place of its own, stops, turns its head and puts its ears up. Some of them tap a foot,
   *  and there is always one who comes late, at a run @param {any} now @param {number} row @param {(n: number, f: number, stride: number, arm: string) => void} show */
  function hark(now, row, show) {
    const { since, beat } = now.listen, h = Art.hash, some = W.rows.length, last = some > 1 && row === Math.floor(h(W.seed, 91) * some), f = row % P.fold, end = P.lines[f].n * (0.16 + ((row * 0.37 + h(W.seed, 92) * 0.3) % 0.62)), pace = last ? 95 : 190;
    const gone = now.calm ? 1e6 : since - (last ? 2300 + h(W.seed, 93) * 900 : row * 130), at = -1.4 + gone / pace;
    if (at < end) { if (gone > 0) show(at, f, Math.floor(gone / 55) % 8, 'carry'); return; }
    if (now.calm) return show(end, f, -3, 'carry');
    const tap = (row + W.seed) % 3 === 0, turn = Math.floor(beat / 4 + row * 1.7) % 4, down = ((beat % 1) + 1) % 1 < 0.4; // (the head goes round every four beats, not all of them together)
    show(end, f, turn === 2 ? (tap && !down ? -7 : -5) : turn === 3 ? -6 : tap && !down ? -4 : -3, 'carry');
  }

  /** draw. now: { ms, calm, listen: { since: ms, beat } while the pattern is played to them, rows: [{ pos (paces since they set out, null at rest), pace: ms, sounds(step, lap) }] } */
  function draw(now) {
    if (!W || gone) return; const quiet = now.calm ? now.listen ? 'ears' : 'still' : ''; if (quiet && W.quiet === quiet) return; W.quiet = quiet; // (with less motion it is drawn once)
    const dt = seen ? Math.min(100, Math.max(0, now.ms - seen)) : 0; seen = now.ms; if (!now.calm) air += dt;
    bits = now.calm ? [] : bits.filter(b => air - b.at < b.life);
    for (const m of W.moving) { const x = -((air / 1000 * m.rate + m.from) % m.w); m.two.forEach((a, n) => { a.pos = v(Math.round(x) + n * m.w, a.pos.y); }); }
    W.last = W.last || [];
    W.things.forEach(q => { q.next = 'still'; });
    now.rows.forEach((r, row) => {
      const data = W.rows[row]; if (!data) return; // (another pattern, whose picture is still being made)
      const len = data.len, walkers = W.walkers[row]; let used = 0;
      const show = (n, f, stride, arm) => { const a = walkers[used++]; if (!a) return; a.graphics.use(W.look(data.who, stride, arm)); a.graphics.isVisible = true; a.z = stride < 0 ? 15 : 20; a.pos = v(Math.round(P.left + (n + HEEL) * P.pace) - REACH - Art.SIZE.x, P.y(row, f) - Art.SIZE.foot); };
      if (now.listen) { hark(now, row, show); for (; used < walkers.length;) walkers[used++].graphics.isVisible = false; W.last[row] = null; return; }
      if (r.pos == null || now.calm) { if (W.page === 0) show(0.5 + REACH / P.pace, 0, r.blink ? -2 : -1, 'carry'); for (; used < walkers.length;) walkers[used++].graphics.isVisible = false; }
      const pos = r.pos; if (pos == null || now.calm) { W.last[row] = null; return; }
      const q = ((pos % len) + len) % len, lap = Math.floor(pos / len), mine = W.things.filter(x => x.row === row && x.cell.tile !== 'burrow');
      // whatever is near: the arm goes back, comes down as it is heard, and the thing gives
      let arm = 'carry';
      for (const x of mine) {
        const at = x.step + data.late(x.step); let d = q - at, l = lap; if (d < -len / 2) { d += len; l -= 1; } else if (d > len / 2) { d -= len; l += 1; } const ms = d * r.pace; if (Math.abs(ms) > 600 && Math.abs(d) > 1.6) continue;
        const there = x.cell.chance >= 100 || r.sounds(x.step, l), n = x.cell.count, part = Math.max(0, Math.min(n - 1, Math.floor(d * n + 1e-6))), since = ms - part * r.pace / n;
        if (!there) { if (d > -1.2 && d < 0.8) x.next = 'down'; continue; }
        if (x.cell.chance < 100 && d > -0.9 && d < 0.8) x.next = 'up';
        if (ms > -170 && ms < -45 && arm === 'carry') arm = 'up'; else if (ms >= -45 && ms < 0) arm = 'half'; else if (ms >= 0 && ms < r.pace * (n > 1 ? 1 : 0) + 160) arm = since < Math.min(90, r.pace / n * 0.6) ? 'hit' : part < n - 1 ? 'half' : 'after';
        if (ms >= 0) { if (since < 80) x.next = 'hit'; else if (since < (x.who === 'fenn' ? 420 : 190)) x.next = 'after'; }
        const key = l + ':' + x.step + ':' + part; if (ms >= 0 && ms < 260 && x.done !== key) { x.done = key; if (W.last[row] != null || ms < 120) { on.struck?.({ pad: data.pad, step: x.step, part, lap: l, ms: now.ms, late: since }); if (!now.calm) burst(x); } }
      }
      W.last[row] = pos;
      // a stride is a pace, and the feet come down on it
      const stride = Math.floor((((pos % 2) + 2) % 2) * 4) % 8, from = W.page * P.per;
      for (const at of [q, q - len, q + len]) for (let f = 0; f < P.fold; ++f) {
        const l = P.lines[f], n = at - from - l.from; if (n < -1.3 || n > l.n + 0.9 || at > len + 0.15 && len < W.length || at < -1.3 || at >= len + 1 || (at < 0 && from + f)) continue; show(n, f, stride, arm);
      }
      for (; used < walkers.length;) walkers[used++].graphics.isVisible = false;
    });
    for (const q of W.things) if (q.next !== q.now) { q.now = q.next; q.a.graphics.use(q.now === 'down' ? pictures.get('mole').still : q.pic[q.now] || q.pic.still); }
    clock.step(dt || 1);
  }
  /** a hill taller than its window is moved with a finger: up and down is the page's then */
  const tall = on => { el.style.touchAction = on ? 'pan-y' : 'none'; };
  return { el, set, draw, tall, place: () => P, stop() { gone = true; for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) el.removeEventListener(t, wake); try { game.stop(); game.dispose(); } catch (e) { /* (it had not begun) */ } el.remove(); } };
}
root.S88StoatsStage = { create, layout, fold, HEEL, KIND };
})(window);
