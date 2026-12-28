// The stage of Stoats: Excalibur moves the hill, the stoats and what they hit, and hears the finger (ui/lib/excalibur). It is
// told what is on each path and where everybody is; it knows no notes and keeps no time. One picture dot is one dot of the
// canvas, and the page makes each a whole number of the screen's own dots wide, so every edge is sharp. ui/stoats-easel.js paints.
(function (root) {
'use strict';
const Art = root.S88StoatsArt, Land = root.S88StoatsLand, Easel = root.S88StoatsEasel, MARGIN = 12, HEEL = 0.42, REACH = 26, BLINK = 2600;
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
  // (what is drawn is as large as a dot of so many CSS pixels would make it at half the detail; then the screen's own dots are counted)
  let q0 = 2; for (let q = 3; q <= 6; ++q) if ((width / q - MARGIN) / cols >= 23 && height / q / n / rows >= 42) q0 = q;
  const own = root.devicePixelRatio || 1, k = Math.max(1, Math.floor(q0 / 2 * own + 0.01)) / own, foot = Math.ceil(20 / k) + 10, w = Math.floor(width / k), strip = Math.max(Math.floor(height / k / n), rows * 68 + foot), pace = Math.min(120, Math.floor((w - MARGIN * 2) / cols)), left = Math.floor((w - pace * cols) / 2);
  const pitch = Math.min(128, Math.floor((strip - foot) / rows)), top = strip - foot - pitch * rows, side = Math.floor((width - w * k) / 2 * own) / own;
  return { k, side, w, h: strip * n, fold: n, lines, cols, per, strip, pace, left, pitch, rows, x: c => left + (c + HEEL) * pace, y: (row, f) => f * strip + top + pitch * (row + 1), line: i => lines.findIndex(l => i < l.from + l.n) };
}

/** @param {HTMLElement} host @param {{ tap?: (at: any) => void, struck?: (hit: any) => void }} on */
async function create(host, on) {
  const ex = await engineOf(), el = document.createElement('canvas'); el.setAttribute('aria-hidden', 'true'); host.prepend(el);
  // (its warnings are said as ours are: it prints an empty line first. That a frame must be in focus to hear the keys is no matter here:
  // the game takes no keys from it)
  const said = ex.Logger.getInstance(); let lost = false;
  said.clearAppenders();
  said.addAppender({ log(level, args) { const text = args.map(a => a?.message ?? String(a)).join(' '); if (level >= ex.LogLevel.Warn && !/might be in a iframe/.test(text)) root.S88Faults[level > ex.LogLevel.Warn ? 'error' : 'warn']('the picture', args.find(a => a instanceof Error) || text); } });
  const game = new ex.Engine({ canvasElement: el, resolution: { width: 200, height: 200 }, viewport: { width: 400, height: 400 }, displayMode: ex.DisplayMode.Fixed, pixelArt: true, antialiasing: false, snapToPixel: false,
    suppressHiDPIScaling: true, suppressPlayButton: true, suppressConsoleBootMessage: true, grabWindowFocus: false, pointerScope: ex.PointerScope.Canvas, scrollPreventionMode: ex.ScrollPreventionMode.None, physics: false,
    backgroundColor: ex.Color.fromHex('#241a2a'), garbageCollection: true,
    // (a phone takes the picture's memory from a page it has put away. It is made anew when it is given back)
    handleContextLost: e => { e.preventDefault(); lost = true; }, handleContextRestored: () => setTimeout(() => { if (gone) return; lost = false; brush.equip(); folio = scenery = null; on.again?.(); }), configurePerformanceCanvas2DFallback: { allow: false } });
  const clock = game.debug.useTestClock(); await game.start();
  const scene = game.currentScene; scene.camera.anchor?.setTo?.(0, 0); let gone = false, layer = [], P = null, W = null, seen = 0;
  const v = (x, y) => ex.vec(x, y), brush = Easel.easel(ex, game);
  const actor = (x, y, z, draw) => { const a = new ex.Actor({ pos: v(x, y), anchor: v(0, 0), z, collisionType: ex.CollisionType.PreventCollision }); a.graphics.forceOnScreen = true; a.graphics.onPostDraw = draw; scene.add(a); return a; };
  /** all the pictures of one pattern: made when they are wanted, and let go together when another comes. Those that a blow will want in a
   *  moment are made beforehand, a few at a time */
  function portfolio(key, sky) {
    const own = brush.book(sky.air), made = new Map(), later = []; let timer = 0;
    const get = (id, make) => { let g = made.get(id); if (g === undefined) made.set(id, g = (px => (px ? own.put(px) : null))(make())); return g; };
    const work = () => { timer = 0; const t0 = performance.now(); while (later.length && performance.now() - t0 < 5) later.shift()(); if (later.length) timer = setTimeout(work, 24); };
    const winter = !!sky.winter, thing = (who, c, state) => get([who, c.tile, c.count, state === 'still' ? c.chance : 100, state].join(), () => (c.tile === 'burrow' ? Art.burrow(winter) : Art.thing(who, c.tile, { count: c.count, chance: state === 'still' ? c.chance : 100, state: { still: 0, up: 0, hit: 1, spring: 2, after: 3 }[state] })));
    const trunk = (who, o) => get([who, 'trunk', o.lean, o.phase, o.look, o.blink, o.squint].join(), () => Art.trunk(who, { ...o, phase: o.phase / 8, winter })), arm = (who, pose, far, soft) => get([who, pose, far, soft].join(), () => Art.arm(who, pose, far, winter, soft ? 'soft' : 'hit')), leg = (who, dx, dy, toe, far) => get([who, 'leg', dx, dy, toe, far].join(), () => Art.leg(who, dx, dy, toe / 4, far, winter));
    return {
      key, sky, own, get, thing, trunk, arm, leg, one: id => get(id, Art[id]),
      ahead(cells, whos) {
        for (const who of whos) { for (let p = 0; p < 8; ++p) later.push(() => trunk(who, { lean: 1, phase: p })); for (const pose of Art.ARMS) for (const far of [false, true]) later.push(() => arm(who, pose, far, false)); for (const lean of [-1, 3]) for (let p = 0; p < 8; ++p) later.push(() => trunk(who, { lean, phase: p, squint: lean === 3 && who === 'orrin' })); }
        for (const [who, c] of cells) if (c.tile !== 'burrow') { for (const state of ['hit', 'spring', 'after', ...(c.chance < 100 ? ['up'] : [])]) later.push(() => thing(who, c, state)); if (c.chance < 100) later.push(() => get('mole', () => Art.mole(1))); }
        if (!timer) timer = setTimeout(work, 60);
      },
      free() { clearTimeout(timer); later.length = 0; made.clear(); own.free(); },
    };
  }
  // where a finger is, in rows and paces. The engine hears it on the canvas; the canvas keeps a finger that slides off it
  const place = p => { if (!P || !W) return null; const f = Math.max(0, Math.min(P.fold - 1, Math.floor(p.y / P.strip))), c = Math.floor((p.x - P.left) / P.pace); let row = P.rows - 1; for (let r = 0; r < P.rows; ++r) if (p.y <= P.y(r, f) + 10) { row = r; break; } return c < 0 || c >= P.lines[f].n ? null : { row, c: P.lines[f].from + c }; };
  let held = null;
  const pointers = game.input.pointers;
  let by = null; // (the page's own event: whether it is a finger, and which keys are down)
  const tell = (type, e) => { on.tap?.({ type, at: place(e.worldPos), touch: by?.pointerType === 'touch' || by?.pointerType === 'pen', roll: !!(by?.metaKey || by?.ctrlKey) }); };
  pointers.on('down', e => { held = e.pointerId; tell('down', e); }); pointers.on('move', e => { if (held === e.pointerId) tell('move', e); });
  pointers.on('up', e => { if (held === e.pointerId) { held = null; tell('up', e); } }); pointers.on('cancel', e => { held = null; tell('cancel', e); });
  // (the engine keeps every move until its next step, and there is none while nothing is held: kept, they would all be a drag at the next press)
  const wake = e => { by = e; if (e.type === 'pointerdown') el.setPointerCapture(e.pointerId); else if (e.type === 'pointermove' && held == null) { pointers.clear(); return; } if (e.type === 'pointercancel') { held = null; on.tap?.({ type: 'cancel', at: null }); } queueMicrotask(() => { if (!gone) clock.step(1); }); };
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) el.addEventListener(t, wake);
  el.addEventListener('contextmenu', e => e.preventDefault()); // (a long press, and Ctrl with the mouse on a Mac)

  let folio = null, scenery = null, sky = null;
  /** the hill itself: made again only when its ground is other than it was, not for a note */
  function hill(world, plan, F) {
    const s = F.sky, { w, h, fold, strip, pace, cols, lines } = plan, beats = new Set(world.starts), upper = world.rows.map((r, i) => [KIND(r.who), i]).filter(([k]) => k === 'branch').map(([, i]) => i).pop() ?? -1, kinds = world.rows.map((r, i) => i === upper ? 'grass' : KIND(r.who));
    const folds = Array.from({ length: fold }, (_, f) => {
      const y0 = f * strip, { from, n } = lines[f], rows = world.rows.map((r, i) => {
        const at = c => { const step = world.page * plan.per + from + c; return step < r.len && c < n ? Math.round(plan.x(c + r.late(step))) : null; };
        return { kind: kinds[i], y: plan.y(i, f) - y0, room: plan.pitch - 14, paces: Array.from({ length: cols }, (_, c) => at(c)), beats4: Array.from({ length: cols }, (_, c) => c < n && beats.has(from + c)), beats: world.starts.filter(q => q > from && q < from + n).map(q => plan.left + (q - from) * pace) };
      });
      const grass = upper >= 0 ? rows[upper].y : rows[0].y - rows[0].room - 14; // (with nobody up there the grass is above the first hall)
      return { y0, grass, land: upper >= 0 ? rows : [{ kind: 'grass', y: grass, room: 0, paces: [], beats4: [], beats: [] }, ...rows] };
    });
    const key = JSON.stringify([F.key, w, h, plan.k, world.seed, folds.map(q => q.land)]); if (scenery?.key === key) return scenery;
    const put = px => F.own.put(px, true), g0 = folds[0].grass, high = Math.max(44, Math.min(140, Math.round(g0 * 0.6))), wide = w * fold <= 3072 ? w * fold : w, far = [F.key, w, h, plan.k, g0, high].join(), kept = scenery?.far === far ? scenery : null;
    const back = kept ? kept.back : { sky: put(Land.sky(s, g0 + 12, g0)), sun: Land.sun(s, g0), clouds: Land.clouds(s, world.seed & 7).map(p => F.own.put(p)), peaks: put(Land.peaks(s, wide, high + 40)), downs: put(Land.downs(s, wide, high)), wood: put(Land.wood(s, wide, Math.round(high * 0.8))) };
    if (!kept && back.sun) back.sun = { ...back.sun, pic: F.own.put(back.sun.p), p: null };
    const lands = folds.map((q, f) => { const px = Land.ground(s, w, strip, q.land, f * 7 + world.seed), b = Art.bounds(px.back), tops = Art.bounds(px.front), cut = (p, r) => { const c = new Art.Px(p.w, r.h); c.d.set(p.d.subarray(r.y * p.w, (r.y + r.h) * p.w)); return c; };
      return { back: put(cut(px.back, b)), y: q.y0 + b.y, front: put(cut(px.front, tops)), fy: q.y0 + tops.y, bark: q.land.some(r => r.kind === 'branch') ? put(Land.trunk(s, 0, q.grass)) : null }; });
    return { key, far, back, lands, folds, high, wide, lamps: folds.map(q => q.land.map(r => (r.kind === 'tunnel' ? Land.lamps(r, w) : null))).map((l, f) => (upper >= 0 ? l : l.slice(1)).map((x, row) => x && { list: x, roof: folds[f].y0 + folds[f].land[row + (upper >= 0 ? 0 : 1)].y - (plan.pitch - 14) })) };
  }
  /** which light falls at a place on a path */
  const lightAt = (row, f, x, y) => { const l = scenery.lamps[f]?.[row]; return l ? 2 + Math.min(5, Math.floor(Land.glow(x, y, l.list, l.roof) * 1.25 * 6)) : 1; };
  /** a new hill. world: { look: a sky's name, seed, page, starts: the paces of a page on which a beat begins, rows: [{ pad, who, len, cells, labels, late: s => paces }] } */
  async function set(world, plan) {
    if (gone || lost) return false; const key = world.look + world.seed, { w, h, fold, strip, lines } = plan, F = folio?.key === key && folio.own.pages < 14 ? folio : portfolio(key, Land.SKY[world.look] || Land.SKY.spring), before = folio, was = scenery;
    if (F !== folio) scenery = null; const S = hill(world, plan, F), cells = world.rows.flatMap(r => r.cells.filter(Boolean).map(c => [r.who, c]));
    // (the new hill is ready: the old one goes in the same picture)
    for (const a of layer) a.kill(); layer = []; const add = (x, y, z, draw) => { const q = actor(x, y, z, draw); layer.push(q); return q; };
    if (before && before !== F) before.free(); else if (was && was !== S) { const keep = new Set([...Object.values(S.back).flat(), ...S.lands.flatMap(q => [q.back, q.front, q.bark])]); for (const q of [was.back.sky, was.back.peaks, was.back.downs, was.back.wood, ...was.lands.flatMap(l => [l.back, l.front, l.bark])]) if (q && !keep.has(q)) F.own.drop(q); }
    if (!P || P.w !== w || P.h !== h || P.k !== plan.k) { brush.size(w, h); game.screen.resolution = { width: w, height: h }; game.screen.viewport = { width: w * plan.k, height: h * plan.k }; game.screen.applyResolutionAndViewport(); scene.camera.pos = v(w / 2, h / 2); el.style.width = w * plan.k + 'px'; el.style.height = h * plan.k + 'px'; }
    el.style.left = plan.side + 'px'; P = plan; W = world; folio = F; scenery = S; sky = F.sky; const any = S.back.sky, B = S.back;
    add(0, 0, 0, g => far(g, S, B));
    for (const q of S.lands) { add(0, 0, 10, g => brush.show(g, q.back, 0, q.y)); add(0, 0, 22, g => brush.show(g, q.front, 0, q.fy)); if (q.bark) add(0, 0, 30, g => brush.show(g, q.bark, 0, q.y0 ?? S.folds[S.lands.indexOf(q)].y0)); }
    W.things = world.rows.flatMap((r, row) => r.cells.flatMap((c, step) => {
      const n = step - world.page * plan.per; if (!c || n < 0 || n >= plan.per) return [];
      const f = plan.line(n), burrow = c.tile === 'burrow', x = Math.round(plan.x(n - lines[f].from + (burrow ? 0 : r.late(step)))), y = plan.y(row, f), light = lightAt(row, f, x, y - 14), q = { row, step, x, y, now: 'still', cell: c, who: r.who };
      F.thing(r.who, c, 'still'); add(x - Art.THING.x, y - Art.THING.foot + (burrow ? 1 : 0), burrow ? 24 : 16, g => { const pic = q.now === 'down' ? F.one('mole') : F.thing(q.who, c, q.now); brush.show(g, pic, pic.ox, pic.oy, light); });
      if (r.labels?.[step]) add(x + 11, y - 27, 26, g => { const pic = F.one('label'); brush.show(g, pic, pic.ox, pic.oy); });
      return [q];
    }));
    W.walkers = world.rows.map(r => [0, 1, 2].map(() => { const q = { on: false, a: null, x: 0, y: 0, light: 0, parts: [] }; q.a = add(0, 0, 20, g => { if (q.on) for (const [pic, dx, dy] of q.parts) if (pic) brush.show(g, pic, pic.ox + dx, pic.oy + dy, q.light); }); return q; }));
    for (const r of world.rows) { F.trunk(r.who, { lean: 1, phase: 0 }); F.arm(r.who, 'rest', false, false); } F.ahead(cells, world.rows.map(r => r.who));
    add(0, 0, 28, g => fall(g, any)); add(0, 0, 27, g => sparks(g, any)); W.last = null; return true;
  }
  /** what is far away, each at its own pace: the nearer, the faster */
  function far(g, S, B) {
    const { w } = P, s = sky, h = Art.hash, t = air / 1000;
    S.folds.forEach(({ y0, grass }, f) => {
      brush.show(g, B.sky, 0, y0, 0, w); if (s.falls === 'fireflies') for (let i = 0; i < w * grass / 2600; ++i) { const x = h(i, 41 + f) * w, y = h(i, 42 + f) * grass * 0.7, lit = Math.sin(t * (0.6 + h(i, 43)) + i * 2) > -0.75; brush.box(g, B.sky, x, y0 + y, lit && h(i, 44) > 0.93 ? 2 : 1, 1, h(i, 45) > 0.66 && lit ? '#ffffff' : lit ? '#a9b6d8' : '#5d6a9a'); }
      if (B.sun) brush.show(g, B.sun.pic, Math.round((w * S.folds.length * B.sun.x) - f * w) - Math.round(B.sun.pic.w / 2) + 0, y0 + B.sun.y);
      const heavy = ['rain', 'storm'].includes(s.falls), n = Math.ceil(w / (heavy ? 96 : 176)) + 1, round = n * (heavy ? 96 : 176), low = Math.max(10, grass * 0.42 - 30);
      for (let i = 0; i < n; ++i) { const c = B.clouds[(i * 3 + f + (h(i, 51 + f) > 0.5 ? 1 : 0)) % 4], x = ((h(i, 52 + f) * 0.6 + i) * round / n - t * (0.6 + (i % 3) * 0.12)) % round; brush.show(g, c, Math.floor(x < 0 ? x + round : x) - 100, y0 + 4 + Math.floor(h(i, 53 + f) * low)); }
      const strip1 = (pic, y, rate) => { const x = -Math.floor((t * rate + f * w) % pic.w); for (let q = x; q < w; q += pic.w) brush.show(g, pic, q, y); };
      strip1(B.peaks, y0 + grass - S.high - 36, 0.5); strip1(B.downs, y0 + grass - S.high + 16, 1); strip1(B.wood, y0 + grass - Math.round(S.high * 0.8) + 6, 2.4);
    });
  }
  // what comes down, all of it from the time that has gone by, so nothing is kept
  let air = 0;
  const MIST = [[0, 60, 3], [20, 96, 2], [6, 130, 2], [34, 70, 1]];
  function fall(g, any) {
    const { w } = P, kind = sky.falls, h = Art.hash; if (!kind) return; const wrap = (q, m) => ((q % m) + m) % m, dot = (x, y, a, b, c) => brush.box(g, any, x, y, a, b, c);
    scenery.folds.forEach(({ y0, grass }) => {
      const floor = y0 + grass, n = Math.round(w * grass / { rain: 1500, storm: 800, snow: 1300, leaves: 7600, fireflies: 6000, mist: 14000 }[kind]);
      for (let i = 0; i < n; ++i) {
        const speed = 0.7 + h(i, 31) * 0.6, t = air * speed / 1000, x0 = h(i, 32) * w, p0 = h(i, 33);
        if (kind === 'rain' || kind === 'storm') { const storm = kind === 'storm', y = wrap(p0 * grass + t * 460, grass + 14), lean = storm ? 0.5 : 0.15, x = wrap(x0 - y * lean, w), c = storm ? '#a9bccb' : h(i, 34) > 0.5 ? '#c4d6de' : '#94a9b6'; if (y < grass - 8) for (let q = 0; q < (storm ? 3 : 2); ++q) dot(x - q * lean * 4, y0 + y + q * 4, 1, 4, c); else if (y > grass) { const q = Math.floor((y - grass) / 4); dot(x - 2 - q, floor - 1 - q, 1, 1, c); dot(x + 2 + q, floor - 1 - q, 1, 1, c); } }
        if (kind === 'snow') { const x = wrap(x0 + Math.sin(t * 1.3 + i) * 14, w), y = y0 + wrap(p0 * grass + t * 32, grass), big = i % 14; if (big === 0) { dot(x - 1, y, 3, 1, '#ffffff'); dot(x, y - 1, 1, 3, '#ffffff'); } else dot(x, y, big < 4 ? 2 : 1, big < 4 ? 2 : 1, big < 4 ? '#f2f6fb' : '#c6d3e6'); }
        if (kind === 'leaves') { const x = wrap(x0 + Math.sin(t * 1.7 + i) * 24 + t * 12, w), y = y0 + wrap(p0 * grass + t * 28, grass), c = [['#e88d35', '#f8c94e'], ['#c4592a', '#e88d35'], ['#d9a02e', '#fbe08a']][i % 3], q = Math.floor(wrap(t * 3 + i, 4)); if (q === 0) { dot(x, y, 5, 2, c[0]); dot(x + 1, y - 1, 3, 1, c[1]); } else if (q === 1) { dot(x + 1, y - 1, 2, 4, c[0]); dot(x + 2, y - 1, 1, 2, c[1]); } else if (q === 2) { dot(x, y, 4, 1, c[1]); dot(x + 1, y + 1, 3, 1, c[0]); } else { dot(x, y - 1, 2, 2, c[1]); dot(x + 1, y + 1, 2, 2, c[0]); } }
        if (kind === 'fireflies') { const glow = Math.sin(t * 2.2 + i * 2), x = wrap(x0 + Math.sin(t * 0.7 + i) * 28, w), y = floor - 12 - p0 * grass * 0.6 + Math.cos(t * 0.9 + i * 3) * 12; if (glow > 0.2) { dot(x - 1, y, 4, 2, '#8a9a4a'); dot(x, y - 1, 2, 4, '#8a9a4a'); } if (glow > -0.2) dot(x, y, 2, 2, glow > 0.2 ? '#fff6b0' : '#c9c46a'); }
        if (kind === 'mist') { const x = wrap(x0 + t * 10, w + 170) - 170, y = floor - 6 - p0 * grass * 0.5; MIST.forEach(([dx, l, tall], q) => dot(x + dx, y + q * 3, l, tall > 1 ? 1 : 1, q % 2 ? '#dfe3d4' : '#cfd6ca')); }
      }
    });
  }
  // chips, seeds and the star of a blow
  let bits = [];
  function sparks(g, any) {
    for (const b of bits) { const t = (air - b.at) / 1000; if (t < 0) continue;
      if (b.star) { const d = 5 + t * 130, l = b.star * 2 * (1 - (air - b.at) / b.life) + 2; for (const [x, y] of [[1, 0], [-1, 0], [0, -1], [0.7, -0.7], [-0.7, -0.7]]) for (let q = d; q < d + l; ++q) brush.box(g, any, b.x + x * q, b.y + y * q, 2, 2, q > d + l - 2 ? '#ffe08a' : '#fffdf0'); }
      else { const x = b.x + b.dx * t + (b.drift ? Math.sin(t * 3 + b.dx) * 4 : 0), y = b.y + b.dy * t + b.g * t * t; brush.box(g, any, x, y, b.size, b.size, b.c); if (b.drift) { brush.box(g, any, x - 1, y - 3, 3, 1, '#ffffff'); brush.box(g, any, x, y - 2, 1, 2, '#dfe6ee'); } } }
  }
  const CHIPS = { maud: ['#e2b67a', '#96643a', '#f5d79e'], orrin: ['#f5d79e', '#c8925a', '#fff0c8'], alder: ['#eae2d0', '#cdc2b0', '#ea7a72'], tick: ['#ffffff', '#b9c4cf', '#ffdc72'], fenn: ['#a06a3c', '#a06a3c', '#c8925a'], nettie: ['#96643a', '#6f4526', '#e9c077'], bram: ['#fff8c9', '#ffdc6e', '#eab33a'], otto: ['#f0a034', '#ffc95e', '#fff0a8'] };
  function burst(q) {
    const loud = { soft: 0, hit: 1, loud: 2 }[q.cell.tile], y = q.y - [12, 26, 38][loud], n = 3 + loud * 4, seed = q.who === 'fenn'; bits.push({ star: 1 + loud * 2, x: q.x, y, at: air, life: 90 + loud * 40 });
    for (let i = 0; i < (seed ? n * 2 : n); ++i) { const a = Art.hash(q.step * 7 + i, i) * 6.28, v0 = seed ? 18 : 68 + loud * 28; bits.push({ x: q.x, y, dx: Math.cos(a) * v0 + (seed ? 16 : 0), dy: seed ? Math.sin(a) * v0 - 10 : -Math.abs(Math.sin(a)) * v0 - 28, g: seed ? 2 : 240, drift: seed, size: seed ? 1 : i % 3 ? 2 : 3, c: CHIPS[q.who][i % 3], at: air, life: seed ? 1700 : 380 }); }
  }

  // ------------------------------------------------------------ how they walk
  const STRIDE = 18, ease = t => t * t * (3 - 2 * t);
  /** where the feet are, for somebody who has gone `pos` paces: a foot comes down on every pace, stays where it is on the ground while
   *  the body goes over it, and is off again. Between, both are in the air: a pace is longer than a stoat. @returns {{ legs: any[], lift: number, sink: number }} */
  function gait(pos, pace) {
    const near = Math.floor(pos), part = pos - near, down = Math.min(0.55, STRIDE / pace), px = x => Math.round(P.left + (x + HEEL) * P.pace), gone = px(pos), high = Math.min(5, 1.5 + (1 - down) * pace * 0.085), over = part > down ? (part - down) / (1 - down) : 0, lift = Math.round(4 * over * (1 - over) * high), sink = part < down ? Math.round(Math.sin(part / down * Math.PI) * 1.6) : 0, legs = [];
    for (const foot of [near, near - 1]) {
      const t = pos - foot, far = ((foot % 2) + 2) % 2 === 1; // (t: 0 as it comes down, 2 as it comes down again)
      if (t < down) legs.push({ far, dx: 9 - (gone - px(foot)), dy: 0, toe: t > down * 0.7 ? 2 : 0 });
      else { const s = (t - down) / (2 - down), up = Math.sin(s * Math.PI); legs.push({ far, dx: Math.round(-9 + 18 * ease(s) - 4 * Math.sin(Math.min(1, s * 2) * Math.PI)), dy: -Math.round(up * 5 * Math.min(1, pace / 60)), toe: s < 0.4 ? 3 : s > 0.8 ? -1 : 1 }); }
    }
    return { legs: legs.sort((a, b) => (a.far ? 0 : 1) - (b.far ? 0 : 1)), lift, sink };
  }
  const STAND = { legs: [{ far: true, dx: 3, dy: 0, toe: 0 }, { far: false, dx: -3, dy: 0, toe: 0 }], lift: 0, sink: 0 }, TAP = { legs: [{ far: true, dx: -3, dy: 0, toe: 0 }, { far: false, dx: 5, dy: 0, toe: -2 }], lift: 0, sink: 0 };
  /** somebody in their place, put together from what they are made of
   *  @param {any} q @param {string} who @param {number} row @param {number} f @param {number} n where, in paces of the line @param {any} o */
  function pose(q, who, row, f, n, o) {
    const go = o.gait, up = go.lift + (o.hop || 0), x = Math.round(P.left + (n + HEEL) * P.pace) - REACH - (who === 'orrin' ? 6 : 0), y = P.y(row, f), lean = o.lean ?? 1, [sx, sy] = Art.shoulder(who, lean), body = go.sink - up, F = folio, parts = q.parts; let k = 0;
    const put = (pic, dx, dy) => { const p = parts[k] || (parts[k] = [null, 0, 0]); p[0] = pic; p[1] = dx; p[2] = dy; ++k; };
    put(F.arm(who, o.arm || 'rest', true, !!o.soft), sx, sy + body);
    for (const l of go.legs) put(F.leg(who, l.dx, l.dy + (o.hop > 3 && !l.dy ? 2 : 0), l.toe, l.far), 0, -up);
    put(F.trunk(who, { lean, phase: o.phase || 0, look: o.look, blink: o.blink, squint: o.squint }), 0, body); put(F.arm(who, o.arm || 'rest', false, !!o.soft), sx, sy + body);
    parts.length = k; q.on = true; q.light = lightAt(row, f, x + 6, y - 24); q.a.pos = v(x - Art.CELL.x, y - Art.CELL.y); q.a.z = o.aside ? 15 : 20;
  }

  /** somebody else is playing: each goes to a place of its own, stops, turns its head and puts its ears up. Some of them tap a foot,
   *  and there is always one who comes late, at a run @param {any} now @param {number} row @param {(n: number, f: number, stride: number, arm: string) => void} show */
  function hark(now, row, show) {
    const { since, beat } = now.listen, h = Art.hash, some = W.rows.length, last = some > 1 && row === Math.floor(h(W.seed, 91) * some), f = row % P.fold, end = P.lines[f].n * (0.16 + ((row * 0.37 + h(W.seed, 92) * 0.3) % 0.62)), pace = last ? 95 : 190;
    const gone = now.calm ? 1e6 : since - (last ? 2300 + h(W.seed, 93) * 900 : row * 130), at = -1.4 + gone / pace, wag = now.calm ? 0 : Math.floor(since / 260 + row * 3) % 8;
    if (at < end) { if (gone > 0) show(at, f, { gait: gait(at + 8, P.pace), phase: Math.floor(at * 4 + 80) % 8, arm: Math.floor(at + 8) % 2 ? 'rest' : 'rest2' }); return; }
    const ear = (look, tap, blink) => show(end, f, { gait: tap ? TAP : STAND, look, blink, lean: 0, phase: wag, aside: true });
    if (now.calm) return ear('face', false);
    const tap = (row + W.seed) % 3 === 0, turn = Math.floor(beat / 4 + row * 1.7) % 4, down = ((beat % 1) + 1) % 1 < 0.4, wink = (since + row * 700) % BLINK < 130; // (the head goes round every four beats, not all of them together)
    ear(turn === 2 ? 'back' : 'face', tap && !down, turn === 3 || wink);
  }

  /** draw. now: { ms, calm, listen: { since: ms, beat } while the pattern is played to them, rows: [{ pos (paces since they set out, null at rest), pace: ms, sounds(step, lap) }] } */
  function draw(now) {
    if (!W || gone || lost) return; const quiet = now.calm ? now.listen ? 'ears' : 'still' : ''; if (quiet && W.quiet === quiet) return; W.quiet = quiet; // (with less motion it is drawn once)
    const dt = seen ? Math.min(100, Math.max(0, now.ms - seen)) : 0; seen = now.ms; if (!now.calm) air += dt;
    bits = now.calm ? [] : bits.filter(b => air - b.at < b.life);
    W.last = W.last || [];
    W.things.forEach(q => { q.next = 'still'; });
    now.rows.forEach((r, row) => {
      const data = W.rows[row]; if (!data) return; // (another pattern, whose picture is still being made)
      const len = data.len, walkers = W.walkers[row]; let used = 0;
      const show = (n, f, o) => { const q = walkers[used++]; if (q) pose(q, data.who, row, f, n, o); }, rest = () => { for (; used < walkers.length;) walkers[used++].on = false; };
      if (now.listen) { hark(now, row, show); rest(); W.last[row] = null; return; }
      if (r.pos == null || now.calm) { if (W.page === 0) show(0.5 + REACH / P.pace, 0, { gait: STAND, lean: 0, aside: true }); rest(); }
      const pos = r.pos; if (pos == null || now.calm) { W.last[row] = null; return; }
      const q = ((pos % len) + len) % len, lap = Math.floor(pos / len), mine = W.things.filter(x => x.row === row && x.cell.tile !== 'burrow');
      // whatever is near: the arm goes back, comes down as it is heard, and the thing gives
      let arm = '', lean = 1, hop = 0, soft = false, next = 1e9, held = 0;
      for (const x of mine) {
        const at = x.step + data.late(x.step); let d = q - at, l = lap; if (d < -len / 2) { d += len; l -= 1; } else if (d > len / 2) { d -= len; l += 1; } const ms = d * r.pace; if (Math.abs(ms) > 600 && Math.abs(d) > 1.6) continue;
        const there = x.cell.chance >= 100 || r.sounds(x.step, l), n = x.cell.count, part = Math.max(0, Math.min(n - 1, Math.floor(d * n + 1e-6))), since = ms - part * r.pace / n;
        if (!there) { if (d > -1.2 && d < 0.8) x.next = 'down'; continue; }
        if (x.cell.chance < 100 && d > -0.9 && d < 0.8) x.next = 'up';
        // (the arm is given to the blow that is nearest: back, over the top, down on the beat, and a little spring after it)
        const ends = r.pace * (n > 1 ? 1 : 0) + 210; if (ms > -190 && ms < ends) { const near = ms < 0 ? -ms : Math.max(0, since - 70); if (near < next) { next = near; soft = x.cell.tile === 'soft' || n > 1; lean = 1;
          if (ms < 0) { arm = ms < -150 ? 'lift' : ms < -110 ? 'up' : ms < -52 ? 'over' : ms < -24 ? 'fall' : 'fall2'; lean = ms < -52 ? -1 : 1; }
          else { const quick = Math.min(80, r.pace / n * 0.55); arm = since < quick ? 'hit' : part < n - 1 ? (since < quick * 1.4 ? 'back' : 'fall2') : since < 125 ? 'back' : 'ease'; lean = since < 110 ? 3 : 1; }
          hop = x.cell.tile !== 'loud' || n > 1 ? 0 : ms < 0 ? Math.max(0, Math.round(12 * Math.sin(Math.max(0, ms + 140) / 140 * Math.PI / 2))) : Math.max(0, Math.round(12 * Math.cos(Math.min(1, ms / 170) * Math.PI / 2))); } }
        // (a blow stops whoever strikes it for a moment, and they are back in time before the next)
        const free = Math.min(210, r.pace * 0.9), stay = Math.min(48, r.pace * 0.3); if (n === 1 && ms >= 0 && ms < free) held = ms < stay ? ms : stay * (1 - ease((ms - stay) / (free - stay)));
        if (ms >= 0) { if (since < 65) x.next = 'hit'; else if (since < 130) x.next = 'spring'; else if (since < (x.who === 'fenn' ? 460 : x.who === 'orrin' ? 330 : 230)) x.next = 'after'; }
        const key = l + ':' + x.step + ':' + part; if (ms >= 0 && ms < 260 && x.done !== key) { x.done = key; if (W.last[row] != null || ms < 120) { on.struck?.({ pad: data.pad, step: x.step, part, lap: l, ms: now.ms, late: since }); if (!now.calm) burst(x); } }
      }
      W.last[row] = pos;
      // a stride is a pace, and the feet come down on it. The tail goes once round in two
      const late = held / r.pace, walk = gait(pos - late, P.pace), phase = Math.floor(((pos / 2 % 1) + 1) % 1 * 8), from = W.page * P.per, o = { gait: walk, phase, lean, hop, soft, squint: lean === 3 && data.who === 'orrin', arm: arm || (Math.floor(pos * 2) % 2 ? 'rest2' : 'rest') };
      for (const at of [q, q - len, q + len]) for (let f = 0; f < P.fold; ++f) {
        const l = P.lines[f], n = at - late - from - l.from; if (n < -1.3 || n > l.n + 0.9 || at > len + 0.15 && len < W.length || at < -1.3 || at >= len + 1 || (at < 0 && from + f)) continue; show(n, f, o);
      }
      rest();
    });
    for (const q of W.things) q.now = q.next;
    clock.step(dt || 1);
  }
  /** a hill taller than its window is moved with a finger: up and down is the page's then */
  const tall = on => { el.style.touchAction = on ? 'pan-y' : 'none'; };
  return { el, set, draw, tall, place: () => P, get bytes() { return brush.bytes; }, brush, stop() { gone = true; folio?.free(); folio = scenery = null; for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) el.removeEventListener(t, wake); const g = el.getContext('webgl2'); brush.stop(); try { game.stop(); game.dispose(); } catch (e) { /* (it had not begun) */ } g?.getExtension('WEBGL_lose_context')?.loseContext(); el.width = el.height = 0; // (its memory goes now, not when somebody comes to look)
    el.remove(); } };
}
root.S88StoatsStage = { create, layout, fold, HEEL, KIND };
})(window);
