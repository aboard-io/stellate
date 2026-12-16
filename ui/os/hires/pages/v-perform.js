// STELLATE 88: performing (docs/STELLATE88.md 14.2, 14.3). Not a page: PERFORM is a view of ARRANGE, and MIX is played
// the same way. Here: the performance controls (a track's level, pan, filter, drive, envelope, decay, age, sends and
// strip EQ), each a bar-slider (the PERFORM cell: a bar in the track's colour; drag, the wheel, double-click resets,
// right-click clears its lane, a red L when a lane moves it). A move is a gesture smoothed in time (JUMP, STEP, a beat,
// a bar, two bars, four bars); with RECORD on it is written into the playing pattern as a lane (ONCE, LOOP or
// PING-PONG). The PERFORM panel: RECORD and how gestures play, SMOOTH, the master's bars and the
// REMIX. A track's row in the PERFORM view: its header (name, mute, solo, pattern, FOLLOW) and its bars (the SET).
// The scenes launch from ARRANGE's SCENES row. The STELLATE 88 has no knobs: values are bar-sliders (and faders in the master).
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, G = window.S88G, K = window.S88K, D = window.S88D, L = window.S88L, V = window.S88V, U = V.U, C = window.S88C, O = window.S88Ops, E = window.S88Edits;
const clamp = Host.clamp;
const { rnd, PERF, MASTER, REMIX, SLICES, LENS, LEN_BARS, RX, remixStop, rxRunning, rxState, smoothNow, ctl, ctlMaster, valueOf, setOps, PLAYS, heard, recordLane, okTrack, curPat } = window.S88App.performParts; // (os/app/perform.js)
// the engine's TRANSITION (its remix) when it has one; else the stutter, for STUTTER (the others need the new engine).
// LATCH: armed for the scene's end, its length up to it (quant END); HOLD: at once, while held
/** @param {string} mode */
function remixStart(mode) {
  const x = RX(); x.mode = mode; x.t0 = K.now(); x.seen = 0; x.bars = LEN_BARS[x.len] + (mode === 'SPLICER' ? 1 : 0); // SPLICER: and the bar it records
  const o = { length: M.REMIX_LENGTHS[x.len], quant: x.hold ? '1/16' : 'END', mix: x.mix, target: x.target, seed: x.seed, hold: !!x.hold, slice: SLICES[x.slice || 0], amount: x.amount, edit: M.REMIX_EDITS[x.edit || 0] };
  L.api('remix', mode, o).then(r => { if (r === null && mode === 'STUTTER') L.api('stutter', true, 2, x.mix); });
}
/** @param {PerfCtl} c @param {number} value @param {boolean} final @param {string | undefined} smooth @param {CommandArgs} [a] */
function gesture(c, value, final, smooth, a = {}) {
  const sm = smooth || (K.mouse.shift ? 'JUMP' : smoothNow()); value = clamp(Math.round(value), c.min, c.max);
  // a strip with no EQ yet: the engine has none to ramp, so the first move writes one into the song (flat, then this)
  if (c.P && 'eq' in c.P && c.P.eq && O.get(M.song, c.path.slice(0, -1)) == null && !(a.record != null ? a.record : !!U.perform.record !== !!K.mouse.alt)) return setOps(c, value);
  const track=c.t==null?null:M.song.tracks[c.t];
  const step0=track && c.t!=null && M.playSteps?.[c.t]>=0
    ? M.playSteps[c.t]+(M.trackState?.[c.t]?.pass||0)*track.patterns[track.cur||0].len
    : Math.floor(M.transport?.posSteps||0);
  const mo = /** @type {MotionUi} */ (U.perform.motion && U.perform.motion.param === String(c.key) ? U.perform.motion :
    (U.perform.motion = { param:String(c.key), t0:K.now(), pts:[], from:valueOf(c), step0 }));
  mo.pts.push([Math.round(K.now() - mo.t0), value]);
  U.perform.targets[c.key] = value;
  const record = a.record != null ? !!a.record : !!U.perform.record !== !!K.mouse.alt, play = PLAYS[a.play != null ? a.play : U.perform.play] || 'ONCE';
  // HOLD (not recording): the move is heard while you hold the bar (each move a ramp, smoothed), and goes back to where
  // it was when you let go (smoothed the same); the song is not changed
  const hold = !!U.perform.hold && !(record && c.t != null);
  if (hold) {
    if (!final) { if (c.i >= 0) V.ramp(c.i, value, sm); else return valueOf(c) === value ? [] : setOps(c, value); return []; }
    delete U.perform.targets[c.key]; U.perform.motion = null;
    if (c.i >= 0) { V.ramp(c.i, mo.from, sm); return []; }
    return valueOf(c) === mo.from ? [] : setOps(c, mo.from);
  }
  if (!final) return (sm === 'JUMP' || c.i < 0) && !(record && c.t != null) ? (valueOf(c) === value ? [] : setOps(c, value)) : [];
  delete U.perform.targets[c.key]; U.perform.motion = null;
  const pts = heard(mo, value, sm, play);
  if (record && c.t != null && c.P.lane) return recordLane(c.t, c.P.lane, { pts, step0: mo.step0 }, c, play);
  if (c.i < 0) return valueOf(c) === value ? [] : setOps(c, value);
  // the engine: ONCE ramps over the SMOOTH length in musical time (Engine::ramp); LOOP and PING-PONG play the motion
  if (play !== 'ONCE' && M.call && pts.length > 1) { M.call('motion', c.i, pts, play); return []; }
  V.ramp(c.i, value, sm);
  return M.call != null ? (sm === 'JUMP' && valueOf(c) !== value ? setOps(c, value) : []) : setOps(c, value);
}
/** @param {number} t @param {string} k @param {number} x @param {number} y */
function cellMenu(t, k, x, y) {
  const dest = V.destFor ? V.destFor('perform.gesture', { t, k }) : null;
  const items = (dest ? [{ cmd: 'mod.modulate', args: { dst: dest.id, t } }, { cmd: 'lane.automate', args: { dst: dest.id, t } }] : /** @type {{ cmd: string, args: CommandArgs }[]} */ ([])).concat([{ cmd: 'perform.clearLane', args: { t, k } }, { cmd: 'perform.clearTrack', args: { t } }, { cmd: 'perform.stop', args: {} }]);
  C.exec('menu.perfCell', { open: () => K.openMenu('pf.cmenu', x, y, 230, items.map(it => Object.assign(C.itemOpts(it.cmd, it.args), it)), -1, i => C.exec(items[i].cmd, items[i].args), null, 'menu.perfCell') });
}
C.defs('arrange', [
  // the PERFORM view: which bars, a row opened to all of them, left and right through ALL
  
  
  
  
  
  
  
  
  
  
  { id: 'perform.gesture', args: { final: 'bool', k: 'str', play: 'int?', record: 'int?', smooth: 'str?', t: 'int', value: 'int' }, label: 'A GESTURE', noIcon: 'a bar', when: (c, a) => okTrack(c, a) && !!ctl(a.t, a.k),
    tip: (c, a) => { const P = PERF.find(p => p.k === a.k) || PERF[0]; return `${(c.s.tracks[a.t] || c.tr).name} ${P.tip}${U.perform.record ? ', recording' : ''}`; },
    gen: (c, r) => { const P = PERF[rnd(r, PERF.length)], t = rnd(r, c.s.tracks.length), cc = ctl(t, P.k); return cc ? { t, k: P.k, value: cc.min + rnd(r, cc.max - cc.min + 1), final: true, record: rnd(r, 2), play: rnd(r, 3) } : null; },
    run: (c, a) => gesture(/** @type {PerfCtl} */ (ctl(a.t, a.k)), a.value, a.final, a.smooth, a) },
  
  
  { id: 'perform.master', args: { final: 'bool', k: 'str', value: 'int' }, label: 'A MASTER FADER', noIcon: 'a bar', when: (c, a) => MASTER.some(m => m.k === a.k) && !!ctlMaster(a.k), tip: (c, a) => /** @type {Record<string, string>} */ ({ MASTER: 'Master volume', RETURNA: 'Effect A return', RETURNB: 'Effect B return', RETURNC: 'Effect C return' })[a.k] || 'Master',
    gen: (c, r) => ({ k: MASTER[rnd(r, 4)].k, value: rnd(r, 101), final: true }), run: (c, a) => gesture(/** @type {PerfCtl} */ (ctlMaster(a.k)), a.value, a.final, a.smooth, Object.assign({}, a, { record: 0 })) },
  // TRANSITION (it was REMIX, and STUTTER before): a pad a mode; LATCH arms it for the scene's end (its length, up to
  // there: pressed again, the same pad lets it go, another while it runs does nothing); HOLD runs it while held, at once
  { id: 'remix.pad', args: { mode: 'str', on: 'bool?' }, label: (c, a) => a.mode || 'TRANSITION', icon: (c, a) => (REMIX.find(m => m[0] === a.mode) || [])[1] || 'stutter', when: (c, a) => REMIX.some(m => m[0] === a.mode), on: (c, a) => RX().mode === a.mode,
    tip: (c, a) => (REMIX.find(m => m[0] === a.mode) || [])[3] || '', gen: (c, r) => ({ mode: REMIX[rnd(r, REMIX.length)][0], on: r() < 0.6 }),
    run: (c, a) => { const x = RX(); if (a.on === false || (!x.hold && x.mode === a.mode)) return remixStop(); if (!x.hold && x.mode && rxRunning()) return; remixStart(a.mode); } },
  
  
  
  
  
  
  
  
  
  
  { id: 'scene.capture', args: {}, label: 'ADD SCENE', short: 'ADD SCENE', icon: 'plus', when: c => E.sceneRoom(c.s), whyNot: c => E.sceneRoom(c.s) ? '' : E.SCENES_FULL, tip: 'Save the playing patterns and mutes as a new scene', gen: () => ({}),
    run: c => { const cap = E.captureScene(c.s, { color: G.TRACK[c.s.scenes.length % 8] }); Host.say('Added ' + /** @type {SpliceOp} */ (cap[0]).items[0].name); return cap; } },
  
  
]);

// ======================================================================= a bar-slider (the PERFORM cell)
// The machine's bar (K.bar): its value the song's, an amber mark where a move is going, a move a gesture (smoothed,
// recorded with RECORD on; the release ends it). cl: a control; o {id, col, label, lane, cmd, args (with value, final
// and smooth), tip, menu (right-click), dest}
V.perfBarOpts = (cl, o) => ({ get: () => valueOf(cl), min: cl.min, max: cl.max, def: cl.def, mid: !!(cl.P && 'mid' in cl.P && cl.P.mid), col: o.col, label: o.label, fmt: o.fmt, target: U.perform.targets[cl.key],
  lane: o.lane, dest: o.dest, tip: o.tip, cmd: o.cmd, args: o.args, cmds: o.menu ? [o.cmd, 'menu.perfCell'] : [o.cmd], menu: o.menu, kind: 'perf',
  set: (value, final, smooth) => C.exec(o.cmd, Object.assign({}, o.args, { value, final }, smooth != null && 'smooth' in ((C.get(o.cmd) || {}).args || {}) ? { smooth } : {}), // (a master fader takes no SMOOTH)
    { merge: K.drag ? 'drag:' + K.drag.t0 : null }) });
/** @param {PerfCtl} cl @param {number} x @param {number} y @param {number} w @param {number} h @param {HiPerfBar & { id: string }} o */
const bar = (cl, x, y, w, h, o) => K.bar(o.id, x, y, w, h, V.perfBarOpts(cl, o));
// the master volume, as a bar (the transport row, on every page; PERFORM's OUT and MIX's MASTER are the same level)
V.masterBar = (x, y, w, h, o = {}) => { const cl = ctlMaster('MASTER'); if (cl) bar(cl, x, y, w, h, { id: o.id || 't.master', col: 'play', label: o.label || 'VOL', cmd: 'perform.master', args: { k: 'MASTER' }, tip: 'Master volume' }); };
// a track's control as a bar: idp the id's prefix ('pf' on PERFORM, 'mx' on MIX)
V.perfCell = (t, k, x, y, w, h, o = {}) => {
  const cl = ctl(t, k); if (!cl) return;
  const lane = (curPat(C.ctx(), t) || {}).lanes || [], has = lane.some(l => l.dst === cl.P.lane);
  bar(cl, x, y, w, h, { id: (o.idp || 'pf') + '.' + k + '.' + t, col: o.col || G.TRACK[t % 8], label: o.label, fmt: o.fmt, lane: has, cmd: 'perform.gesture', args: { t, k }, dest: V.destFor ? V.destFor('perform.gesture', { t, k }) : null,
    tip: C.tipOf('perform.gesture', { t, k }) + (has ? '. Has a lane' : ''), menu: (mx, my) => cellMenu(t, k, mx, my) });
};
 // its bars
// the names over the bars' columns, in the ruler's row (ALL: left and right on a trackpad slide them)
V.perfColHeads = (x, y, w, h) => {
  const keys = V.perfKeys(), cw = w / keys.length, all = V.perfSlides();
  keys.forEach((k, j) => K.elide('pf.ch' + j, x + j * cw + 3, y + h / 2, cw - 6, (PERF.find(P => P.k === k) || {}).name || k, 'g3', 'small'));
  if (all) K.region(x, y, w, h, { id: 'pf.heads', cmd: 'perform.slide', tip: 'Scroll the controls', hwheel: px => { if (slideBar) slideBar.hwheel(px); } });
};
/** @type {ScrollbarHandle | null} */
let slideBar = null;
V.perfSlideBar = (x, y, w, area) => { slideBar = K.scrollbar('pf.sb', x, y, w, K.SB(), { pos: U.perform.slide | 0, view: V.PERF_COLS, total: PERF.length, cmd: 'perform.slide', tip: 'Scroll the controls', area,
  set: v => C.exec('perform.slide', { by: v - (U.perform.slide | 0) }) }); };
// (a row is its track's: its lit buttons take the colour, K.owner)
V.perfRow = (ti, x, y, w, h, base) => { K.owner(G.TRACK[ti % 8]); perfRow(ti, x, y, w, h, base); K.owner(null); };
/** @param {number} ti @param {number} x @param {number} y @param {number} w @param {number} h @param {number} base */
function perfRow(ti, x, y, w, h, base) {
  // (every row's controls one size, whatever the row's height: a taller row, fewer tracks sharing ARRANGE's height, is
  // grey above them, the controls at its foot)
  const s = M.song, t = s.tracks[ti], col = G.TRACK[ti % 8], sel = ti === U.track, hw = V.PERF_HEAD, bh = Math.min(base - 5, K.H), by = V.rowFoot(y, base, bh);
  const silent = window.S88App.trackListen(s,t).silent;
  G.fill(x, y, w, h - 1, sel ? 'g13' : 'g11'); G.fill(x, y, K.STRIPE, h - 1, col);
  const f = K.flow(x + 7, by, 2);
  K.region(f.x, y, 46, base - 1, { id: 'pf.tn' + ti, cursor: 'finger', cmd: 'track.select', tip: 'Select ' + t.name, click: () => C.exec('track.select', { t: ti }) });
  K.elide('pf.tnl' + ti, f.take(46), by + bh / 2, 46, t.name, silent ? 'g6' : 'ink', 'small');
  K.muteSolo(['pf.mute' + ti, 'pf.solo' + ti], ti, f.take(K.MS_ROW), by, K.MS_ROW, bh, { iconSize: 12 }); f.take(K.MS_ROW);
  const q = M.trackState && M.trackState[ti] ? M.trackState[ti].queued : -1;
  K.pick('pf.pat' + ti, f.take(30), by, 30, bh, { cmd: 'pattern.queue', args: { t: ti, value: t.cur }, opts: t.patterns.map(p => p.name), short: v => String(v + 1), get: () => t.cur || 0, set: v => C.exec('pattern.queue', { t: ti, value: v }), tip: C.tipOf('pattern.queue', { t: ti }) + (q >= 0 ? ' (queued)' : ''), ink: q >= 0 ? 'recDk' : 'ink', menuW: 120 });
  if (t.mode !== 3) { const fo = t.follow || 'DEGREE';
    K.menuButton('pf.f' + ti, f.take(28), by, 28, bh, { cmd: 'menu.follow', icon: null, label: ['OFF', 'DEG', 'SEM', 'TON'][Math.max(0, V.FOLLOWS.indexOf(fo))], on: fo !== 'OFF', col: 'amber', ink: 'ink', inkOff: 'recDk', font: 'small', menuW: 210, tip: t.name + (fo !== 'OFF' ? ' follows the chords: ' + fo : ' does not follow the chords'), items: () => V.followItems(ti) }); }
  else { // a drum track: its pads, small (dim: silent now); a click lists them to mute or solo
    const px = f.take(28);
    K.button('pf.pads' + ti, px, by, 28, bh, { cmd: 'menu.pads', args: { t: ti }, label: '', icon: null, tip: 'Mute or solo the pads of ' + t.name, click: () => V.padMenu('pf.padmenu', px, by + bh + 1, ti) });
    for (let k = 0; k < 8; ++k) G.fill(px + 3 + k * 3, by + 3, 2, bh - 6, V.padOff(t, k) ? 'g8' : col);
  }
  if (V.tableOpOf && V.tableOpOf(ti) >= 0 && base >= 17) V.cubeGlyph(ti, x + hw - 36, by + Math.round((bh - 16) / 2), 'pf.cube' + ti); // its TABLE, live
  K.button('pf.open' + ti, x + hw - 16, by, 14, bh, { cmd: 'perform.expand', args: { t: ti }, label: '', flat: true, iconSize: 12 });
  // the bars of the SET
  const keys = V.perfKeys(), cw = (w - hw) / keys.length;
  keys.forEach((k, j) => V.perfCell(ti, k, Math.round(x + hw + j * cw + 2), by, Math.round(cw) - 4, bh, { idp: 'pf' }));
  if (U.perform.open !== ti) return;
  // opened: every control, named, five a line; the strip EQ's switch
  const gy = y + base + 2, per = 5, gw = (w - 8 - 34) / per;
  K.button('pf.eq' + ti, x + 6, gy, 30, 14, { cmd: 'track.eqOn', args: { t: ti }, font: 'small', icon: null });
  PERF.forEach((P, j) => { if (j >= 15) return; V.perfCell(ti, P.k, Math.round(x + 40 + (j % per) * gw), gy + Math.floor(j / per) * 18, Math.round(gw) - 4, 14, { idp: 'pfx', label: P.short + ' ' }); });
  if (t.mode !== 3) return;
  // a drum track: every pad, to mute (its name) or solo (S); a pad silent now is dimmed
  const py = gy + 3 * 18, pw = (w - 8 - 40) / 4;
  K.label('pf.padsl' + ti, x + 6, py + 8, 32, 'PADS', 'g4', 'small');
  for (let k = 0; k < 8; ++k) {
    const px = Math.round(x + 40 + (k % 4) * pw), ww = Math.round(pw) - 4, off = V.padOff(t, k), yy = py + (k >> 2) * 18;
    const face=V.drumFace(t,k), icon=V.padBit(t,'padMute',k)?'mixMute':face.icon;
    const room=ww-15-(icon?19:6), name=V.padName(t,k);
    K.button('pf.pm' + ti + '.' + k, px, yy, ww - 15, 14, { cmd: 'pad.mute', args: { t: ti, pad: k }, label: G.fit(G.tw(name,'small')<=room?name:face.label,room,'small'), icon, font: 'small', inkOff: off ? 'g3' : 'ink', on: false, face: off ? 'g10' : null });
    K.button('pf.ps' + ti + '.' + k, px + ww - 14, yy, 14, 14, { cmd: 'pad.solo', args: { t: ti, pad: k }, label: '', icon: 'mixSolo', col: 'amber', ink: 'ink' });
  }
}

// how moves are timed (PERFORM's bars, MIX's, the master): RECORD, ONCE / LOOP / PING-PONG, STOP, SMOOTH (a beat to eight
// bars), LATCH or HOLD. One state, and one home: PERFORM's panel. Returns the height used
V.movesBlock = (ix, yy, iw) => {
  const y0 = yy, DH = 14, DR = DH + 3; // (under RECORD a dense table: 14 high)
  K.button('pf.rec', ix, yy, iw - 26, K.H, { cmd: 'perform.record', col: 'rec', acc: 'rec', ink: 'white', font: 'small' });
  K.button('pf.stop', ix + iw - 22, yy, 22, K.H, { cmd: 'perform.stop', label: '' }); yy += K.H + 3;
  const need = (/** @type {string} */ s) => Math.ceil(G.tw(s, 'small')) + 6, pp = Math.max(58, need('PING-PONG')); // (a button's words and its air; the look's font may be wider)
  const plw = [Math.floor((iw - pp - 4) / 2), Math.floor((iw - pp - 4) / 2), pp];
  K.seg('pf.play', ix, yy, iw, DH, { items: [0, 1, 2].map(v => ({ cmd: 'perform.play', args: { v } })), widths: plw, idOf: v => 'pf.play' + v, font: 'small' }); yy += DR;
  const per = 4, sw = (iw - 2 * (per - 1)) / per, sl = D.SMOOTH_SHORT || D.SMOOTH;
  // (four alike; or, where a row's words do not fit that, each as wide as its words ask and the rest shared)
  const sx = sl.map((s, v) => { const r0 = v - v % per, row = sl.slice(r0, r0 + per); if (row.every(q => need(q) <= Math.round(sw) - 1)) return [Math.round(ix + (v % per) * (sw + 2)), Math.round(sw) - 1];
    const spare = (iw - 2 * (per - 1) - row.reduce((a, q) => a + need(q), 0)) / per, x0 = row.slice(0, v % per).reduce((a, q) => a + need(q) + spare + 2, ix); return [Math.round(x0), Math.round(x0 + need(sl[v]) + spare) - Math.round(x0) - 1]; });
  D.SMOOTH.forEach((sm, v) => K.button('pf.smooth.' + v, sx[v][0], yy + Math.floor(v / per) * (DH + 2), sx[v][1], DH, { cmd: 'perform.smooth', args: { v }, label: (D.SMOOTH_SHORT || D.SMOOTH)[v], col: 'amber', ink: 'ink', font: 'small', icon: null, dbl: () => C.exec('perform.smooth', { v: 1 }) }));
  yy += 2 * (DH + 2) + 1;
  const hw = (iw - 2) / 2;
  K.seg('pf.mhold', ix, yy, iw, DH, { items: [0, 1].map(v => ({ cmd: 'perform.hold', args: { v } })), widths: [Math.floor(hw), Math.floor(hw)], idOf: v => v ? 'pf.mhold' : 'pf.mlatch', font: 'small' }); yy += DR;
  return yy - y0;
};
// ======================================================================= the live panel in PERFORM
V.perfPanel = (x, y, w, h) => {
  K.owner(null); // (the song's)
  G.bevel(x, y, w, h, true, 'g12'); G.frame(x - 1, y - 1, w + 2, h + 2, 'g5');
  const ix = x + 5, iw = w - 10; let yy = y + 5;
  yy += V.movesBlock(ix, yy, iw) + 2;
  // the master's bars: the output and the three returns
  MASTER.forEach((F, k) => { const cl = ctlMaster(F.k); if (!cl) return; bar(cl, ix, yy, iw, 14, { id: 'pf.m' + k, col: F.col, label: F.name, cmd: 'perform.master', args: { k: F.k }, tip: C.tipOf('perform.master', { k: F.k }) }); yy += 16; });
  yy += 4;
  remix(ix, yy, iw, y + h - yy - 4);
};
// ======================================================================= the map (docs/HIG.md 13): FORM's scenes, to play
// The same map as ARRANGE's FORM: each scene a fixed place (A.formOf). A tap on a scene goes there (form.go, after a
// double-click's wait); REC on its strip records the scenes gone to as a path (form.take), and stopped, the take is the
// song's form. The song's
// form is drawn faint beside the take; the point is where the song is (the scene looping, or walked along the form;
// stopped, the chosen section).
// It is under 110 px high, so SLICES: each face a pad of two axes to tap
const MAP_IDS = ['pf.map.slices']; // (under 110 px high: SLICES, docs/HIG.md 13)
/** @param {number} x @param {number} y @param {number} w @param {number} h */
V.perfMap = (x, y, w, h) => {
  const s = M.song, A = window.S88App, f = A.formOf(s), T = M.transport || {}, take = A.formTakeNow();
  const sceneAt = (/** @type {number[]} */ p) => { let best = -1, d0 = Infinity; f.at.forEach((q, i) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); if (d < d0) { d0 = d; best = i; } }); return best; };
  const bpm = Math.max(20, s.bpm || 120), form = { places: f.places, loop: -1, rel: -1, name: 'THE FORM' };
  const tk = take.list.filter((/** @type {any} */ q) => f.at[q.i]).map((/** @type {any} */ q, /** @type {number} */ k, /** @type {any[]} */ a) => { const p = f.at[q.i], prev = a[k - 1]; return { x: p[0], y: p[1], z: p[2], time: !prev ? 0 : prev.bar != null && q.bar != null && q.bar > prev.bar ? (q.bar - prev.bar) * f.barMs : 4 * f.barMs }; });
  const sel = f.places[U.arrange.at | 0], live = !V.playing() ? (sel ? [sel.x, sel.y, sel.z] : null) : T.mode !== 'SONG' ? (f.at[M.status && M.status.scene >= 0 ? M.status.scene : s.curScene] || null) : K.cube.songAt('pf.map', form, { ms: M.heardSteps() * 15000 / bpm });
  /** @type {CubePathEdit} */
  const pe = { cmds: ['form.go', 'form.go', 'form.go'],
    add: (i, p) => { const n = sceneAt(p); if (n >= 0) C.exec('form.go', { i: n }); },
    move: (i, p) => { const n = sceneAt(p); if (n >= 0 && take.list[i]) take.list[i].i = n; },
    del: i => { take.list.splice(i, 1); } };
  const desc = (/** @type {CubeViewName} */ v) => /** @type {CubeDesc} */ ({ dims: [2, 2, 2], axes: ['PARTS PLAYING', 'NOTES A BAR', 'PITCH'], fmt: f.fmt, title: 'SCENES', views: [v], view: v, bar: false, lattice: 'marks',
    marks: s.scenes.map((sc, i) => ({ name: sc.name, at: f.at[i] })), live: live ? live.slice(0, 3) : null,
    read: (px, py, pz) => { const n = sceneAt([px, py, pz]); return n < 0 ? null : { label: s.scenes[n].name }; },
    paths: [{ places: tk, loop: -1, rel: -1, name: take.on ? 'THE TAKE' : tk.length ? 'THE LAST TAKE' : '' }, form], edit: 0, pathEdit: pe });
  w = Math.min(w, (h - 16) * 4 + 16); // (as wide as its four faces)
  K.cubeBar('pf.map', x, y, w, Object.assign(desc('slices'), { of: MAP_IDS, viewButton: false, take: { cmd: 'form.take', on: take.on, tip: take.on ? 'Stop: the scenes gone to become the song\'s sections' : 'Record the scenes you go to, and the bars between them' } }));
  K.cube(MAP_IDS[0], x, y + 16, w, h - 16, desc('slices'));
};
// the TRANSITION panel: the mode pads, how long, HOLD or LATCH, on what, the mix, the seed, and where it is: armed (when
// it starts, beside the title), then through its length
/** @param {number} x @param {number} y @param {number} w @param {number} h */
function remix(x, y, w, h) {
  const R = RX(), cols = Math.ceil(REMIX.length / 6), pw = Math.floor((w - (cols - 1) * 2) / cols), ph = 18;
  const was = rxState();
  K.label('pf.rxt', x, y + 5, w, 'TRANSITION', 'ink', 'ui');
  if (was.text) K.label('pf.rxst', x, y + 5, w, was.text, was.armed ? 'rec' : 'g5', 'small', 'right');
  REMIX.forEach(([mode, icon, col], k) => {
    const px = x + (k % cols) * (pw + 2), py = y + 12 + Math.floor(k / cols) * (ph + 2);
    K.button('pf.rx' + k, px, py, pw, ph, { cmd: 'remix.pad', args: { mode }, label: '', icon: icon, iconSize: 16, col, ink: 'ink', acc: col, hold: R.hold ? on => C.exec('remix.pad', { mode, on }) : null, click: R.hold ? null : () => C.exec('remix.pad', { mode }) });
  });
  let yy = y + 12 + Math.ceil(REMIX.length / cols) * (ph + 2) + 2;
  // where it is: the bar fills over its length
  G.fill(x, yy, w, 5, 'well'); if (R.mode && was.f > 0) G.fill(x + 1, yy + 1, (w - 2) * was.f, 3, 'rec');
  K.region(x, yy, w, 5, { id: 'pf.rxbar', tip: was.tip });
  yy += 8;
  K.pick('pf.rxlen', x, yy, w, 14, Object.assign(C.bind('remix.len'), { label: 'LEN', opts: LENS.map(l => l + (l === '1' ? ' BAR' : l.includes('/') ? '' : ' BARS')), def: 2 })); yy += 17;
  K.button('pf.rxl', x, yy, w / 2 - 1, 14, { cmd: 'remix.hold', args: { v: 0 }, font: 'small' }); K.button('pf.rxh', x + w / 2 + 1, yy, w / 2 - 1, 14, { cmd: 'remix.hold', args: { v: 1 }, font: 'small' }); yy += 17;
  K.pick('pf.rxtg', x, yy, w, 14, Object.assign(C.bind('remix.target'), { label: 'ON', opts: ['MASTER'].concat(M.song.tracks.map(t => t.name)), short: (/** @type {number} */ v) => v ? String(v) : 'MST' })); yy += 17;
  K.slider('pf.rxmix', x, yy, w, 14, Object.assign(C.bind('remix.mix'), { label: 'MIX', lw: 30, vw: 26, min: 0, max: 100, def: 100, col: 'rec' })); yy += 17;
  // CHOPPER's and SPLICER's: the slice, the edit, how chopped
  // (each its own row, its name whole: side by side, SL and ED read as one word, SLED)
  K.pick('pf.rxsl', x, yy, w, 14, Object.assign(C.bind('remix.slice'), { label: 'SLICE', opts: SLICES, short: (/** @type {number} */ v) => ['SHR', '1/4', '1/8', '1/16', '1/32'][v], def: 0 })); yy += 17;
  K.pick('pf.rxed', x, yy, w, 14, Object.assign(C.bind('remix.edit'), { label: 'EDIT', opts: M.REMIX_EDITS, short: (/** @type {number} */ v) => ['RND', '2+4', 'PUSH', 'LAST', 'HREV', '1x2'][v], def: 0 })); yy += 17;
  K.slider('pf.rxamt', x, yy, w, 14, Object.assign(C.bind('remix.amount'), { label: 'CHOP', lw: 32, vw: 26, min: 0, max: 100, def: 50, col: 'rec' })); yy += 17;
  if (yy + 14 <= y + h + 4) { K.field('pf.rxseed', x, yy, w - 24, 14, Object.assign(C.bind('remix.seed'), { label: 'SEED', min: 1, max: 999, def: 1 })); K.button('pf.rxdice', x + w - 20, yy, 20, 14, { cmd: 'remix.dice', label: '' }); }
}

})();
