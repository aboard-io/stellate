// STELLATE 88 page: MIX. A strip a track, each the same width however many tracks there are (blank to the right
// when there are few; scrolled when they do not fit): up to three inserts in series, the strip EQ, the sends, the pan,
// the level and the meter, all bars played like PERFORM (a move RECORDs into the pattern as a lane), and the MXA-88's view of the track (its role, five bands, the drive and resonance
// compensation), live from the engine's status. The selected insert slot's editor (with
// the trance gate's sixteen steps), the MXA-88 master (song.mix: glue, tape, mono bass, the limiter, and
// the loudness, true peak and limiter readouts above), the DSP-88's three send effects as a chain (docs/STELLATE88.md
// 3.1: drawn in the chain's order, each feeding the next by its FEED; dragged by the title to reorder).
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, G = window.S88G, K = window.S88K, D = window.S88D, L = window.S88L, V = window.S88V, U = V.U, C = window.S88C, O = window.S88Ops, Doc = window.S88Doc;
const clamp = Host.clamp;
V.add({ key: 'mix', name: 'MIX', icon: 'pMix', tip: 'Levels, sends, inserts, effects and the master', draw });
const SEND_COL = ['t3', 't5', 't6'];
// a strip's width: the room for the machine's eight, the same however many there are (MIX has no track list beside
// it: the strips are the tracks, V.WIDE). Never under 48, the narrowest a strip reads at
let STRIP = 48;
const ROOM = 8, STRIP_MIN = 48, STRIP_MAX = 120, STRIP_READ = 60; // (STRIP_READ: the narrowest a strip's ROLE and OUT read at, ROLE as ROLE_TINY)
// a narrow strip's ROLE, as a desk's scribble strip shortens it
const ROLE_TINY = { AUTO: 'AUTO', DRUMS: 'DRM', BASS: 'BASS', LEAD: 'LEAD', VOICE: 'VOX', PAD: 'PAD', KEYS: 'KEYS', OTHER: 'OTH' };
const App = window.S88App, { tg, S, ROLES, ROLE_SHORT, mixOf, mixStat, dbf, ib, full , COL, SHORT, mixCols, latMs, latOf, latTotal } = App.mixLo; // (os/app/mix.js)
// One identity for a strip, its open editor and the touch list.
V.insertBadge = it => {
  const p = it.type === 'USER' ? M.song.micro?.[it.prog ?? -1] : null;
  const program = p && !p.error && (!p.tool || p.tool === 'MUSIC EFFECT') ? p : null;
  const face = V.effectFace(program);
  const name = face?.title || program?.name || (it.type === 'USER' ? 'DRY' : it.type);
  const art = program ? App.effectIcon(program) : G.fxIcon(it.type);
  const glyph=G.hasIcon(art)?art:'link';
  return {name,program,face,glyph,icon:it.on===0?'mixBypass':glyph};
};
V.insertStrip=(id,it,x,y,w,selected,remove=false)=>{
  const {name,icon}=V.insertBadge(it), off=it.on===0;
  const right=x+w-(remove?12:0), keyed=App.activeKey(M.song,it);
  const width=right-x-19-(keyed?3:0);
  G.fill(x+2,y,w-4,15,off?'g10':COL[it.type] || 'g8');
  G.frame(x+2,y,w-4,15,selected?'white':'black');
  const pillInk = off ? 'g4' : (G.look === 'smooth' ? 'black' : 'ink');
  G.icon(icon,x+3,y+1,pillInk);
  K.elide(id,x+16,y+8,width,G.tw(name,'small')<=width?name:SHORT[it.type] || name,pillInk,'small');
  if (keyed) G.fill(right-5,y+3,2,9,'white');
};
// An insert's SETTING cube (docs/CUBE.md, "Kernel cubes"; os/app/mix.js App.fxAxes): its three settings the point, each
// axis even in its rule's space and said in its units; a drag one undo step. A track's insert: its automation (the
// pattern's INSERT n Pk lanes) the path, REC, WANDER and a library path dropped make it, KEEP keeps it in the library;
// while the song plays the point is where the lanes have it. What it reads, where the engine reads a kernel as a curve
// (FIR ECHO's eight taps). HI-RES's insert editor and LO-RES's INSERTS draw the one description.
V.fxCube = a => {
  const s = M.song, x = V.insList(s, a)[a.slot]; if (!x) return null;
  const axes = App.fxAxes(s, x, x.type === 'USER' ? V.insertBadge(x).face : null, a); if (!axes) return null;
  const track = a.g == null && a.pad == null, col = a.g != null ? V.GROUP_COL[a.g % 2] : G.TRACK[((a.t || 0) | 0) % 8];
  const point = axes.map(ax => { const b = C.bind('insert.param', Object.assign({ k: ax.k }, a));
    const put = (/** @type {number} */ v, /** @type {string | undefined} */ mg) => C.exec('insert.param', Object.assign({ k: ax.k, value: ax.of(v) }, a), mg ? { merge: mg } : {});
    const fmt = (/** @type {number} */ v) => { const p = b.get(); return ax.fmt(ax.at(p) === Math.round(v) ? p : ax.of(v)); }; // (the setting as it is, where the point stands on it)
    return Object.assign({}, b, { get: () => ax.at(b.get()), set: (/** @type {number} */ v) => put(v, undefined), put, min: 0, max: 127, step: 1, def: undefined, opts: undefined, fmt,
      parse: (/** @type {string} */ t) => { const p = ax.parse(t); return p == null ? ax.at(b.get()) : ax.at(p); },
      // (a STEP axis of a few places, by touch: its places to pick, 1/16 .. 1 BAR, not a number to type)
      picks: ax.rule === 'step' ? ((q) => q.length <= 24 ? q : undefined)(Array.from({ length: ax.n + 1 }, (_, p) => ({ v: ax.at(p), label: ax.fmt(p) })).filter((q, i, all) => all.findIndex(o => o.label === q.label) === i)) : undefined }); });
  const mv = track ? App.fxPath(s, a, axes) : null, ps = track && V.playing() ? App.playStep(/** @type {number} */ (a.t)) : null, live = ps != null ? App.fxAt(s, a, axes, ps) : null;
  const taps = x.type === 'FIR ECHO' ? M.firTaps(x) : null; // (its kernel, the eight taps the engine reads)
  // (an effect with a picture: what the cube reads at a place is its picture there, drawn large laid over the page)
  const pictured = !!App.fxPicture(s, x, x.type === 'USER' ? V.effectRead(V.insertBadge(x).program) : null);
  const tools = (/** @type {string} */ cmd) => track ? { cmd, args: a } : null;
  return { dims: axes.map(ax => ax.rule === 'step' ? clamp(ax.n + 1, 2, 9) : 5), axes: axes.map(ax => ax.label), title: x.type === 'USER' ? V.insertBadge(x).name : x.type, col,
    view: 'slices', views: ['wire', 'slices', 'ribbon'], point, live, fmt: point.map(b => b.fmt),
    read: pictured ? (/** @type {number} */ X, /** @type {number} */ Y, /** @type {number} */ Z) => ({ picture: () => /** @type {PictureDesc} */ (V.fxPicture(a, 'mx.fx.read', {}, [X, Y, Z])) })
      : taps ? () => ({ wave: (/** @type {number} */ q) => taps[Math.min(7, Math.floor(q * 8))] / 128, label: 'TAPS' }) : null, still: true,
    paths: mv ? [{ places: mv.places, loop: 0, col: K.cube.light(col), name: 'ITS AUTOMATION', live }] : [],
    record: tools('insert.path'), wander: tools('insert.wander'), audition: track ? { cmd: 'sound.audition' } : null,
    keep: mv ? { cmd: 'paths.save', args: { name: String(x.type).slice(0, 12), places: mv.places, loop: 0 }, label: 'KEEP', tip: 'Keep the effect\'s automation in the library' } : null,
    library: track ? { drop: (/** @type {number} */ i) => C.exec('insert.lay', Object.assign({ i }, a)) } : false };
};
// An insert's PICTURE (docs/PICTURES.md, docs/HIG.md 14), its face where the effect has one (App.fxPicture: an SPL
// effect's picture line, a built-in's M.FX_PICTURE): what it does, measured from its own program at its settings (and,
// while the song plays, where its automation has them), its handles its settings through insert.param, the command the
// cube's drag uses: a drag one undo step. at: the cube's place, laid over the page (what the cube reads there: no
// handles, the point is the cube's). Null where it has none: the SETTING cube stays the face.
V.fxPicture = (a, id, o = {}, /** @type {number[] | undefined} */ at = undefined) => {
  const s = M.song, x = V.insList(s, a)[a.slot]; if (!x) return null;
  const badge = x.type === 'USER' ? V.insertBadge(x) : null, pic = App.fxPicture(s, x, badge ? V.effectRead(badge.program) : null); if (!pic) return null;
  const n = badge ? ((badge.program || { knobs: [] }).knobs || []).length : D.insertParams(x, s).length, ps = badge ? [] : D.insertParams(x, s);
  const p = Array.from({ length: n }, (_, k) => +C.bind('insert.param', Object.assign({ k }, a)).get() || 0);
  const track = a.g == null && a.pad == null, axes = App.fxAxes(s, x, badge ? badge.face : null, a);
  const step = !at && axes && track && V.playing() ? App.playStep(/** @type {number} */ (a.t)) : null; // (null: no step heard yet, the settings as stored)
  const live = step != null && axes ? App.fxAt(s, a, axes, step) : null, pos = at || live;
  const q = p.slice(); if (pos && axes) axes.forEach((ax, i) => { q[ax.k] = ax.of(pos[i]); }); // (the cube's place, or the lanes', as the settings there)
  const def = (/** @type {number} */ k) => badge ? (badge.program && badge.program.defaults && badge.program.defaults[k] != null ? badge.program.defaults[k] : 50) : (ps[k] && ps[k].def != null ? /** @type {number} */ (ps[k].def) : 50);
  // (the handles where the drawing has them: the lanes' settings while they play, as the cube's point does)
  const handles = at ? [] : pic.hs.map(h => ({ role: h.role, value: h.at(q[h.k]), label: h.ax.label, text: h.ax.fmt(q[h.k]), hz: h.ax.hz ? (/** @type {number} */ v) => /** @type {(p: number) => number} */ (h.ax.hz)(v * h.ax.n) : undefined, cmd: 'insert.param', args: Object.assign({ k: h.k }, a), def: h.at(def(h.k)),
    set: (/** @type {number} */ v, /** @type {string | undefined} */ mg) => C.exec('insert.param', Object.assign({ k: h.k, value: h.of(v) }, a), mg ? { merge: mg } : {}) }));
  const keyInfo = x.type === 'COMPRESSOR' && x.key && (x.key.t >= 0 || x.key.hp) ? ' · KEY ' + (x.key.t >= 0 && s.tracks[x.key.t] ? s.tracks[x.key.t].name : 'HPF') : '';
  return { kind: pic.kind, data: K.picture.measure(id, pic.src, pic.knobs(q), pic.kind, { bpm: s.bpm, draft: !!pos && !!(K.drag || live) }), handles,
    col: a.g != null ? V.GROUP_COL[a.g % 2] : G.TRACK[(a.t || 0) % 8], expand: o.expand, touch: o.touch,
    tip: (handles.length === 1 ? 'Drag: ' + handles[0].label : 'What ' + (badge ? badge.name : x.type) + ' does') + keyInfo };
};
/** @type {ScrollbarHandle | null} */
let mixBar = null; // the strips' scroll bar, this frame's (a trackpad over the strips moves it)
// a strip's bars: one height and one gap everywhere (MIX and PERFORM, V.BAR_GAP); a stage's caption; the master's width
const BAR = 12, ROW = BAR + V.BAR_GAP, CAP = 8, MASTER_W = 120;
// the header and the role: where a strip's stages begin. compact (more strips than room, the scroll bar under them):
// the DAC's caption goes and the trim's bands are lower, so the strips keep their rows
const TOP = 34;
V.MIX_STRIP = { BAR, ROW, CAP, TOP, compact: false };
/** @param {Rect} r */
function draw(r) {
  const s = M.song, n = s.tracks.length;
  const gAdd = (s.groups || []).length < (M.MAX_GROUPS || 2); // (section 35: GROUP, in the header while there is room for one)
  // the header: the song's (grey). SMART MIX the one green action; PLACE (section 67) a page of its own
  const stageView = U.mix.view === 1; // (THE STAGE: every track a point, docs/HIG.md 13; the strips' place)
  const c = V.header(r, 'MIX', 'pMix', { views: [0, 1].map(v => ({ id: 'mx.view.' + v, cmd: 'mix.view', args: { v }, label: v ? 'STAGE' : 'STRIPS', icon: null })), actions: [
    { id: 'mx.smart', cmd: 'mix.smart', label: U.mix.busy ? 'MIXING…' : 'SMART MIX', icon: U.mix.busy ? 'loop' : 'smartmix', face: U.mix.busy ? 'amber' : 'plus', disabled: !!U.mix.busy },
    gAdd && { id: 'mx.gadd', cmd: 'group.add', label: 'GROUP' },
    { id: 'mx.place', cmd: 'go.place', label: 'PLACE', icon: 'bullseye' },
    { id: 'mx.reset', cmd: 'mix.flat' }] });
  // the strips, then the master's at the right end of the row (a console's master section); the insert editor under them
  const fxW = 250, areaW = c.w - 12 - fxW - 8, bottomH = 128, sh = c.h - bottomH - 8, stripsW = areaW - MASTER_W - 6;
  // the columns (section 35): the tracks (and a kit's pads when they are open), + TRACK when there is room, the GROUPs
  const cols = mixCols(s), lay = /** @type {HiMixLay[]} */ ([]);
  cols.forEach(q => { if (q.g == null) lay.push(q); });
  if (n < ROOM) lay.push({ addTrack: true }); // (from eight on the strips have the room: ARRANGE and the track list add the rest)
  cols.forEach(q => { if (q.g != null) lay.push(q); });
  const nc = lay.length;
  // the strips' width: the room for eight, however many a song may have; more than eight (nine tracks, a GROUP), all of them
  // narrower so the buses stay in sight (Paul, 2026-12-09: "Once I add eight tracks I can't see my buses"); past
  // the narrowest a strip reads at (STRIP_READ), the scroll bar
  const wide = Math.floor(stripsW / ROOM);
  STRIP = clamp(nc > ROOM ? Math.max(Math.min(wide, STRIP_READ), Math.floor(stripsW / nc)) : wide, STRIP_MIN, STRIP_MAX);
  const fit = Math.floor(stripsW / STRIP);
  U.mix.scroll = clamp(U.mix.scroll, 0, Math.max(0, nc - fit));
  // more strips than room: the machine's scroll bar under them (a strip a step), the strips that much shorter
  const more = nc > fit, ssh = more ? sh - K.SB() - 2 : sh, first = more ? U.mix.scroll : 0, shown = Math.min(nc - first, fit);
  V.MIX_STRIP.compact = more;
  if (stageView) theStage(c.x + 6, c.y, stripsW, sh);
  else {
  K.region(c.x + 6, c.y, stripsW, sh, { id: 'mx.scrollbg', cmd: 'mix.scroll', tip: 'Scroll the strips', hwheel: px => { if (mixBar) mixBar.hwheel(px); } });
  G.clip(c.x + 6, c.y - 1, stripsW, ssh + 2);
  geo.x0 = c.x + 6; geo.first = first; geo.shown = shown; geo.y0 = c.y + TOP + (more ? 1 : 2) * CAP; geo.n = n; geo.lay = lay;
  const source=App.keySource();
  for (let k = first; k < first + shown; ++k) {
    const q = lay[k], x = c.x + 6 + (k - first) * STRIP, w = STRIP - 3;
    K.owner(q.addTrack ? null : q.g != null ? V.GROUP_COL[q.g % 2] : G.TRACK[/** @type {number} */ (q.t) % 8]); // (a strip is its track's: its bars and lit buttons take the colour)
    if (q.addTrack) { // room for another: a strip's worth of + TRACK, where the next strip would stand
      for (let p = 0; p < w; p += 2) { G.fill(x + p, c.y, 1, 1, 'g6'); G.fill(x + p, c.y + ssh - 1, 1, 1, 'g6'); }
      for (let p = 0; p < ssh; p += 2) { G.fill(x, c.y + p, 1, 1, 'g6'); G.fill(x + w - 1, c.y + p, 1, 1, 'g6'); }
      K.menuButton('mx.add', x + 3, c.y + 3, w - 6, 24, { cmd: 'menu.addTrack', primary: true, label: w >= 70 ? undefined : '', menuW: 190, items: () => V.addTrackItems() });
    } else if (q.g != null) V.groupStripDraw(q.g, x, c.y, w, ssh);
    else if (q.pad != null) V.padStripDraw(/** @type {number} */ (q.t), q.pad, x, c.y, w, ssh,source); // (a pad's: its track's)
    else { const t = /** @type {number} */ (q.t); strip(s.tracks[t], t, x, c.y, w, ssh,source); } // (a track's)
  }
  K.owner(null);
  dragGhost();
  G.unclip();
  mixBar = more ? K.scrollbar('mx.sb', c.x + 6, c.y + ssh + 2, stripsW, K.SB(), { pos: first, view: fit, total: nc, cmd: 'mix.scroll', tip: 'Scroll the strips', area: { x: c.x + 6, y: c.y, w: stripsW, h: ssh },
    set: v => C.exec('mix.scroll', { by: v - U.mix.scroll }) }) : null;
  }
  masterStrip(c.x + 6 + areaW - MASTER_W, c.y, MASTER_W, sh);
  const dw = 268; // (section 35: the master EQ, MONO, A/B and the phase meter, beside the insert editor)
  if (U.mix.smart) smartPanel(c.x + 6, c.y + sh + 8, areaW, c.h - sh - 14);
  else { insert(V.tr(), c.x + 6, c.y + sh + 8, areaW - dw - 6, c.h - sh - 14); deskPanel(c.x + 6 + areaW - dw, c.y + sh + 8, dw, c.h - sh - 14); }
  // the DSP-88's chain, down the right side: its header, then the three effects in the chain's order, the feed between
  // each and the next. (How a move of a bar is timed, MOVES, is PERFORM's: one home)
  const fx0 = c.x + c.w - fxW - 6;
  const chY = c.y, gapEnd = () => K.panels.push({ stop: true, at: K.hits.length }); // (what lies between the panels is no panel's)
  gapEnd();
  const fy0 = chY + 22, gap = 17, fh = (c.y + c.h - fy0 - 10 - 2 * gap) / 3;
  fxGeo.y = [0,1,2].map(i=>fy0+i*(fh+gap)); fxGeo.h = fh; fxGeo.gap = gap;
  // The original title owns the drag until release. Show its proposed
  // neighbours without changing the song, the DSP or any send letter.
  const from=K.drag?.moved ? K.drag.fxSlot : undefined, to=fxPlaceAt(K.mouse.y);
  const preview=from!=null && from!==to;
  const order=preview?App.mixLo.fxMove(s,from,to):M.fxOrderOf(s);
  const chain=preview?{...s,fxOrder:order}:s;
  if (preview) {
    G.fill(fx0,chY,fxW,20,'amber');
    K.label('fx.drop',fx0+5,chY+10,fxW-10,'DROP HERE   '+order.map(k=>'ABC'[k]).join('   >   '),'ink','ui','center');
  } else chainHead(fx0,chY,fxW);
  order.forEach((k,i)=>{
    const y=fxGeo.y[i];
    fxSlot(k,i,fx0,y,fxW,fh); gapEnd();
    if (i<2) feedArrow(chain,k,fx0,y+fh,fxW,gap,preview);
  });
  fxGhost(fx0, fxW);
}

// ======================================================================= THE STAGE (docs/HIG.md 13)
// Every track a point in its colour on one stage: LEFT-RIGHT its pan, NEAR-FAR its level (up is nearer), DRY-WET its
// send A. A track PLACE puts is the same point as on PLACE: LEFT-RIGHT its azimuth in front, NEAR-FAR its distance
// (os/app/mix.js, A.stageOwn). A press chooses a track, a drag moves it, one undo step; the chosen track's automation is
// its path (its lanes, one round a pattern), REC or RETRACE make it, and while the song plays each point is where its
// lanes have it. The faders stay under it, a column a track, for exact work.
/** @param {number} x @param {number} y @param {number} w @param {number} h */
function theStage(x, y, w, h) {
  const s = M.song, n = s.tracks.length, t0 = U.track, P = App.placeAxes, F = App.stageFront, fH = 3 * 16 + 12, ch = h - fH - 6;
  /** a track's point: three bound values, PLACE's where PLACE puts it @param {number} t */
  const bindOf = t => {
    const send = C.bind('track.send', { t, k: 0 }, { fmt: (/** @type {number} */ v) => v ? v + '% WET' : 'DRY' });
    if (!App.stagePlaced(s.tracks[t])) return [C.bind('track.pan', { t }), C.bind('track.level', { t }, { fmt: C.fmt.db }), send];
    const pv = (/** @type {string} */ key, /** @type {(v: number) => number} */ val) => (/** @type {number} */ v, /** @type {string | undefined} */ mg) => { if (U.track !== t) V.selectTrack(t); C.exec('place.value', { key, value: val(v) }, mg ? { merge: mg } : {}); };
    const pl = () => App.placeOf(M.song.tracks[t]), az = pv('az', F.az), dist = pv('dist', v => P.m(127 - v));
    return [{ get: () => F.x(pl().az), set: (/** @type {number} */ v) => az(v, undefined), put: az, min: 0, max: 127, step: 1, cmd: 'place.value', args: { key: 'az' }, fmt: (/** @type {number} */ v) => { const a = F.az(v); return a ? (a < 0 ? 'L' : 'R') + Math.abs(a) + '°' : 'AHEAD'; } },
      { get: () => 127 - P.y(pl().dist), set: (/** @type {number} */ v) => dist(v, undefined), put: dist, min: 0, max: 127, step: 1, cmd: 'place.value', args: { key: 'dist' }, fmt: (/** @type {number} */ v) => P.m(127 - v) + ' M' }, send];
  };
  const points = s.tracks.map((tr, t) => { const ps = V.playing() ? App.playStep(t) : null; return { id: 't' + t, name: tr.name, col: /** @type {Colour} */ (G.TRACK[t % 8]), point: bindOf(t), live: ps != null ? App.stageAt(s, t, ps) : null }; });
  const mv = App.stagePath(s, t0), pc = K.cube.light(G.TRACK[t0 % 8]);
  K.owner(null); // (the song's stage: grey; each point its track's colour)
  K.cube('mx.stage', x, y, w, ch, { dims: [3, 5, 3], axes: ['LEFT-RIGHT', 'NEAR-FAR', 'DRY-WET'], title: (s.tracks[t0] || {}).name, view: 'wire', views: ['wire', 'slices', 'ribbon'],
    points, chosen: t0, choose: j => { if (j !== U.track) V.selectTrack(j); },
    paths: mv ? [{ places: mv.places, loop: 0, col: pc, name: 'ITS AUTOMATION', live: points[t0] && points[t0].live }] : [], record: { cmd: 'mix.path' }, wander: { cmd: 'mix.wander' }, audition: { cmd: 'sound.audition' } });
  // the faders: a column a track, LEVEL, PAN and SEND A, in its colour
  const cw = Math.min(STRIP_MAX, Math.floor(w / Math.max(1, n))), fy = y + ch + 6;
  s.tracks.forEach((tr, t) => { const fx = x + t * cw, fw = cw - 4; K.owner(G.TRACK[t % 8]);
    G.fill(fx, fy, fw, 10, t === t0 ? G.TRACK[t % 8] : 'g3'); K.elide('mx.sn' + t, fx + 2, fy + 5, fw - 4, tr.name, t === t0 ? 'ink' : 'white', 'small');
    K.region(fx, fy, fw, 10, { id: 'mx.stsel' + t, cmd: 'track.select', args: { t }, cursor: 'finger', tip: 'Choose ' + tr.name, click: () => C.exec('track.select', { t }) });
    K.slider('mx.slev' + t, fx, fy + 12, fw, 14, C.bind('track.level', { t }, { label: 'LEV', inside: true, fmt: C.fmt.db }));
    K.slider('mx.span' + t, fx, fy + 28, fw, 14, C.bind('track.pan', { t }, { label: 'PAN', inside: true }));
    K.slider('mx.ssnd' + t, fx, fy + 44, fw, 14, C.bind('track.send', { t, k: 0 }, { label: 'A', inside: true })); });
  K.owner(null);
}

// ======================================================================= the DSP-88's chain (3.1)
/** @type {{ y: number[], h: number, gap: number }} */
const fxGeo = { y: [], h: 0, gap: 0 };
// the chain's header: REVERB LAST (lit while the reverbs are last), the DSP-88's revision, its load (22.8)
/** @param {number} x @param {number} y @param {number} w */
function chainHead(x, y, w) {
  const s = M.song;
  G.fill(x, y, w, 20, 'g3'); G.frame(x - 1, y - 1, w + 2, 22, 'ink');
  K.owner(null);
  K.label('fx.chain', x + 6, y + 10, 40, 'CHAIN', 'white', 'ui');
  K.button('fx.rl', x + 48, y + 1, 86, K.H, { cmd: 'fx.reverbLast', font: 'small', icon: null });
  K.button('fx.rev', x + 137, y + 1, 44, K.H, { cmd: 'machine.dsp', font: 'small', icon: null });
  const d = M.dspLoad(s), pc = Math.round(d.load / d.cap * 100);
  K.label('fx.dsp', x + 184, y + 10, w - 188, d.bypassed ? d.bypassed + ' OFF' : 'DSP ' + pc + '%', d.bypassed ? 'rec' : pc > 85 ? 'amber' : 'white', 'small', 'right');
}
// A double arrow skips an empty slot. Each feed is independent of TO MIX.
/** @param {Song} s @param {number} k @param {number} x @param {number} y @param {number} w @param {number} gap @param {boolean} preview */
function feedArrow(s,k,x,y,w,gap,preview) {
  const {to,label,skip,feed}=App.mixLo.fxRoute(s,k);
  if (to<0) {
    K.label('fx.fa'+k,x+24,y+gap/2,w-28,label+(feed?' · FEED '+feed+'% IDLE':''),'g4','small');
    return;
  }
  const col=feed?'amber':'g6', cx=x+12;
  G.fill(cx,y+2,2,gap-6,col);
  for (const dy of skip?[-6,0]:[0])
    for (let q=0;q<3;q++) G.fill(cx-2+q,y+gap-4+dy+q,6-2*q,1,col);
  if (preview) {
    G.fill(x+24,y+3,w-24,gap-4,'well');
    K.label('fx.proposed'+k,x+28,y+gap/2+1,w-32,label+'   '+feed+'%','amber','small');
  }
  else K.slider('fx.feed'+k,x+24,y+4,w-24,gap-5,C.bind('fx.feed',{k},{label,inside:true,col:'amber'}));
}
// which place in the chain a y falls on (a dragged effect lands there)
/** @param {number} my */
const fxPlaceAt = my => { let best = 0; fxGeo.y.forEach((y, i) => { if (my >= y - fxGeo.gap / 2) best = i; }); return best; };
// while an effect is dragged by its title: where it would land is framed
/** @param {number} x @param {number} w */
function fxGhost(x, w) {
  const d = K.drag; if (!d || !d.moved || d.fxSlot == null) return;
  const to = fxPlaceAt(K.mouse.y);
  G.frame(x - 2, fxGeo.y[to] - 2, w + 4, fxGeo.h + 4, to === d.fxSlot ? 'g6' : 'amber', 2);
}
// a stage of the signal's way down a strip: a small caption and a rule, a mark pointing down (the signal goes on below);
// right: a reading at the rule's end
V.mixStage = (...a) => stage(...a); // (v-desk.js: the pad and GROUP strips' stages)
/** @param {string} id @param {number} x @param {number} y @param {number} w @param {string} s @param {string} [right] */
function stage(id, x, y, w, s, right) {
  G.fill(x + 1, y + 2, 5, 1, 'g6'); G.fill(x + 2, y + 3, 3, 1, 'g6'); G.fill(x + 3, y + 4, 1, 1, 'g6');
  const rw = right ? Math.ceil(G.tw(right, 'small')) + 2 : 0, tw = Math.min(Math.ceil(G.tw(s, 'small')), w - 10 - rw);
  K.elide(id, x + 8, y + CAP / 2, w - 10 - rw, s, 'g5', 'small');
  if (right) K.elide(id + '.r', x + w - rw, y + CAP / 2, rw, right, 'g6', 'small');
  const rx = x + 11 + tw, re = x + w - rw - 3;
  if (re > rx) G.fill(rx, y + 3, re - rx, 1, 'faceLo');
}

// a track's strip, top to bottom in the order the engine runs it (src/stellate88/Process.cpp, Engine::mix): the voices
// through the converter (DAC), the inserts in series, the strip EQ (its low cut first), the MXA-88 trim, the pan and the
// level (and mute), the sends (after the fader), and so to the master
/** @param {Track} t @param {number} i @param {number} x @param {number} y @param {number} w @param {number} h */
function strip(t, i, x, y, w, h, /** @type {Insert|undefined} */ source) {
  const col = G.TRACK[i % 8], sel = U.track === i;
  G.bevel(x, y, w, h, true, sel ? 'g13' : 'face'); G.frame(x - 1, y - 1, w + 2, h + 2, sel ? 'ink' : 'g5');
  // the track: its colour, its kind and its name (a click selects it, a double-click renames it), as the track list was
  G.fill(x + 1, y + 1, w - 2, 16, col);
  const wide = w >= 70, {silent,label,reason}=window.S88App.trackListen(M.song,t);
  if (wide) G.icon(source?.key===i?'mixSidechain':D.MODE_ICON[t.mode] || 'mPOLY', x + 4, y + 3, silent ? 'g6' : 'ink');
  const drum = t.mode === 3 && Array.isArray(t.kit), pw = drum ? 17 : 0; // (section 35: a DRUMS track's PADS at the name's end)
  K.elide('mx.n' + i, x + (wide ? 18 : 2), y + 9, w - (wide ? 21 : 4) - pw, t.name, silent ? 'g4' : 'ink', wide ? 'ui' : 'small', wide ? 'left' : 'center');
  if (drum) K.button('mx.pads' + i, x + w - 16, y + 2, 14, 14, { cmd: 'mix.pads', args: { t: i }, label: '', flat: true, face: col, iconSize: 12 });
  if (source?.key===i) G.frame(x+1,y+1,w-2,16,'amber');
  K.region(x, y, w - pw, 18, { id: 'mx.sel' + i, cursor: 'finger', cmds: ['track.select', 'track.rename'], tip: source?.key===i ? App.keyLabel(source)+' · '+App.keyText(M.song,source) : reason ? t.name+' · '+reason : `${t.name}, ${D.MODE_NAME(t.mode)} track on MIDI channel ${t.midiCh || i + 1}`,
    click: () => C.exec('track.select', { t: i }), dbl: () => C.exec('track.rename', { t: i }) });
  // the MXA-88 role (AUTO shows, in grey, what the engine hears it as)
  const role = t.role || 'AUTO', res = mixStat('role', i) || '';
  K.pick('mx.role' + i, x + 2, y + 19, w - 22, 14, Object.assign(C.bind('track.role', { t: i }), { label: undefined, opts: ROLES().map(n => ({ label: n === 'AUTO' && res ? 'AUTO: ' + res : n })), menuW: 110,
    short: (/** @type {number} */ v) => { const RS = /** @type {Record<string, string>} */ (w < 64 ? ROLE_TINY : ROLE_SHORT); return v === 0 ? (RS[res] || 'AUTO') : RS[ROLES()[v]] || '?'; }, ink: role === 'AUTO' ? 'g6' : 'ink' }));
  // the polarity (section 35), at the input
  K.button('mx.ph' + i, x + w - 18, y + 19, 16, 14, { cmd: 'track.phase', args: { t: i }, label: '', iconSize: 12, font: 'small', ink: 'ink' });
  let yy = y + TOP;
  const dac = D.trackDac(M.song, t), own = !!(t.dac && t.dac !== 'SONG');
  if (!V.MIX_STRIP.compact) { stage('mx.st.dac' + i, x + 1, yy, w - 2, 'DAC', w >= 70 ? dac : dac.slice(0, 3));
    K.region(x + 1, yy, w - 2, CAP, { id: 'mx.dac' + i, tip: 'The voices come in through the converter: ' + dac + (own ? ', the track\'s own' : ', the song\'s') + ' (on VOICE)' }); yy += CAP; }
  // (section 69) its latency at the rule's end, when its inserts make it late
  const lat = latOf(i);
  stage('mx.st.ins' + i, x + 1, yy, w - 2, 'INSERTS', lat > 0 ? latMs(lat) : undefined);
  if (lat > 0) K.region(x + 1, yy, w - 2, CAP, { id: 'mx.lat' + i, tip: 'Latency ' + latMs(lat) + (M.pdc !== false ? ': the others wait for it' : ': PDC off, it plays late') });
  yy += CAP;
  // the three insert slots: the type's colour and short name, or an empty + slot
  const list = V.inserts(t);
  for (let k = 0; k < 3; ++k) {
    const it = list[k], id = 'mx.ins' + i + '.' + k, on = sel && U.mix.slot === k, sy = yy + k * 17;
    if (it) {
      V.insertStrip('mx.inl' + i + '.' + k,it,x,sy,w,on,on);
      K.region(x + 2, sy, w - 4, 15, { id, cursor: 'hand', cursorDrag: 'grabbing', ownMenu: true, cmds: ['mix.slot', 'insert.move', 'insert.copy', 'menu.insertSlot'], tip: C.tipOf('mix.slot', { t: i, slot: k }),
        down: (mx, my, e) => { if (e && e.button === 2) { K.drag = null; slotMenu(i, k, mx, my); return; } C.exec('mix.slot', { t: i, slot: k }); /** @type {KitDrag} */ (K.drag).ins = { t: i, slot: k }; }, // (the kit sets K.drag before down)
        move: () => { const d = K.drag; if (d && d.moved) d.h.cursorDrag = K.mouse.alt ? 'grabcopy' : 'grabbing'; },
        up: (mx, my, d) => { if (!d || !d.moved) return; const tg = dropAt(mx, my); if (!tg) return; dropInsert({ t: i, slot: k }, tg, K.mouse.alt); } });
      if (sel && U.mix.slot === k) K.button('mx.irm' + i + '.' + k, x + w - 14, sy, 12, 14, { cmd: 'insert.remove', args: { t: i, slot: k }, label: '', icon: 'del', iconSize: 12, flat: true, face: 'g12' });
    } else if (k === list.length) {
      const hv = K.isHover(id);
      G.fill(x + 2, sy, w - 4, 15, hv ? 'plus' : 'g11'); for (let q = 0; q < w - 4; q += 2) { G.fill(x + 2 + q, sy, 1, 1, 'g6'); G.fill(x + 2 + q, sy + 14, 1, 1, 'g6'); }
      G.icon('plus', x + w / 2 - 6, sy + 1, hv ? 'white' : 'g6');
      K.region(x + 2, sy, w - 4, 15, { id, cursor: 'finger', cmd: 'insert.add', tip: 'Add an insert', click: () => C.exec('insert.add', { t: i, type: 'TRANCE GATE' }) });
    } else G.fill(x + 2, sy, w - 4, 15, 'g12');
  }
  yy += 3 * 17;
  // the strip played like PERFORM (14.2): every value a bar (drag, the wheel; RECORD writes it into the pattern as a
  // lane), each BAR high with V.BAR_GAP under it, the same in every stage
  const bx = x + 2, bw0 = w - 4, cell = (/** @type {string} */ k, /** @type {string} */ label, /** @type {Colour | undefined} */ colr) => { V.perfCell(i, k, bx, yy, bw0, BAR, { idp: 'mx', label, col: colr }); yy += ROW; };
  const eqOff = (t.eq || {}).on === 0;
  stage('mx.st.eq' + i, x + 1, yy, w - 2, 'EQ'); yy += CAP;
  // EQ, and beside it what the EQ does to the sound, in small (docs/HIG.md 9)
  { const ew = bw0 >= 44 ? Math.floor(bw0 * 0.42) : bw0;
    K.button('mx.eq' + i, bx, yy, ew, BAR, { cmd: 'track.eqOn', args: { t: i }, font: 'small', icon: null, label: 'EQ' });
    if (ew < bw0) { const cx = bx + ew + 2, cw = bw0 - ew - 2; G.well(cx, yy, cw, BAR); G.fill(cx + 1, yy + Math.floor(BAR / 2), cw - 2, 1, 'wellLine2'); G.waveArt(D.eqArt(t.eq), cx + 2, yy + 1, cw - 4, BAR - 2, eqOff ? 'wellDim' : 'wellText'); } }
  yy += ROW;
  // (the low cut, a slider: its well drawn the bars' height, so the rows line up)
  K.slider('mx.cut' + i, bx, yy - 1, bw0, BAR + 2, C.bind('track.eqCut', { t: i }, { label: 'LC', inside: true, min: 0, max: 127, def: 0, fmt: v => v > 0 ? String(Math.round(M.eqCutHz(v))) : 'OFF', col: eqOff ? 'g6' : undefined })); yy += ROW;
  [['EQLO', 'LO'], ['EQMID', 'MID'], ['EQMIDF', 'MF'], ['EQHI', 'HI']].forEach(([k, l]) => cell(k, l, eqOff ? 'g6' : undefined));
  stage('mx.st.trim' + i, x + 1, yy, w - 2, 'TRIM'); yy += CAP;
  { const mh = V.MIX_STRIP.compact ? 12 : 20; mxa(i, x + 2, yy, w - 4, mh); yy += mh + V.BAR_GAP; }
  if (label) {
    G.fill(x+2,yy,w-4,CAP,silent?'g4':'amber');
    const state=G.tw(label,'small')<=w-6 ? label : label==='OUT OF SOLO'?'LEFT OUT':label==='BUS MUTED'?'BUS OFF':label;
    K.elide('mx.listen'+i,x+3,yy+CAP/2,w-6,state,silent?'white':'ink','small','center');
  } else stage('mx.st.lev' + i, x + 1, yy, w - 2, 'LEVEL');
  yy += CAP;
  // the pan and, beside it, WIDTH (3.1: from the middle, 100 as it is; 0 mono, 200 wider)
  { const hw = Math.floor((bw0 - V.BAR_GAP) / 2) - 2; // (W the wider: "W 200")
    // (no room for a label and a number: the pan says itself, L10, C, R10)
    V.perfCell(i, 'PAN', bx, yy, hw, BAR, { idp: 'mx', label: '', fmt: K.pan });
    const width=bw0-hw-V.BAR_GAP, prefix=G.tw('W200','small')+8<=width?'W':'';
    K.slider('mx.w' + i, bx + hw + V.BAR_GAP, yy - 1, width, BAR + 2, Object.assign(C.bind('track.width', { t: i }), { label: '', inside: true, min: -100, max: 100,
      get: () => (t.width == null ? 100 : t.width) - 100, set: (/** @type {number} */ v) => C.exec('track.width', { t: i, value: v + 100 }), fmt: (/** @type {number} */ v) => prefix+Math.round(v + 100) }));
    yy += ROW; }
  cell('LEVEL', 'LEV', undefined);
  K.meter(bx, yy, bw0, 5, M.meters && M.meters[i], { segs: 12 }); yy += 5 + V.BAR_GAP;
  stage('mx.st.snd' + i, x + 1, yy, w - 2, 'SENDS'); yy += CAP;
  [['SENDA', 'A'], ['SENDB', 'B'], ['SENDC', 'C']].forEach(([k, l], j) => { // each with its pre/post switch
    V.perfCell(i, k, bx, yy, bw0 - 13, BAR, { idp: 'mx', label: l, col: SEND_COL[j] });
    K.button('mx.pre' + j + '.' + i, bx + bw0 - 12, yy, 12, BAR, { cmd: 'track.sendPre', args: { t: i, k: j }, label: '', flat: true, iconSize: 12, col: SEND_COL[j], ink: 'ink' }); yy += ROW; });
  // MUTE and SOLO at the foot, as on a desk; and then the master
  const bw = (w - 9) / 2, my = y + h - 22 - CAP;
  K.muteSolo(['mx.m' + i, 'mx.s' + i], i, x + 3, my, bw, 18, { gap: 3 });
  // where it goes (section 35): the master or a GROUP, a choice where the caption was
  { const outs = ['MASTER'].concat((M.song.groups || []).map(g => /** @type {string} */ (g.name))), lw = w >= 70 ? 16 : 0;
    if (lw) K.label('mx.to' + i, x + 4, y + h - 6, lw - 2, 'TO', 'g5', 'small');
    // (10 high, off the scale: the strip has no row to spare, and the GROUP and pad strips, v-desk.js, share this foot)
    K.pick('mx.out' + i, x + 2 + lw, y + h - 11, w - 4 - lw, 10, Object.assign(C.bind('track.out', { t: i }), { label: undefined, opts: outs, menuW: 120, short: (/** @type {number} */ v) => outs[v] || 'MASTER', ink: (t.out || 0) > 0 ? 'ink' : 'g5' })); }
}

// the MXA-88 on a strip, its trim: five bands (SUB LOW MID PRESENCE AIR, dB) after the trim, and the level the trim made
// up for the drive and resonance (dB, at the right)
const BANDS = ['SUB', 'LOW', 'MID', 'PRESENCE', 'AIR'];
/** @param {number} i @param {number} x @param {number} y @param {number} w @param {number} [H] */
function mxa(i, x, y, w, H = 20) {
  const b = mixStat('bands', i), comp = mixStat('comp', i);
  G.well(x, y, w, H, 'well');
  const short = (/** @type {number} */ v) => Math.abs(v) >= 9.95 ? (v > 0 ? '+' : '') + Math.round(v) : dbf(v), cs = comp == null ? '' : short(comp);
  const cw = cs ? Math.ceil(G.tw(cs, 'small')) + 4 : 0, bw = (w - 2 - cw) / 5;
  BANDS.forEach((nm, k) => { const v = b ? b[k] : -100, f = clamp((v + 66) / 54, 0, 1), hh = Math.round(f * (H - 4));
    G.fill(Math.round(x + 1 + k * bw), y + H - 2 - hh, Math.max(1, Math.round(bw) - 1), hh, k === 0 ? 't6' : k === 4 ? 't4' : 'play'); });
  // its dynamics now (section 35: a keyed COMPRESSOR pumping, a NOISE GATE shut), dB taken off, over the bands
  const dyn = mixStat('dyn', i);
  if (dyn != null && dyn > 0.05) G.fill(x + 1, y + 1, (w - 2 - cw) * clamp(dyn / 18, 0, 1), 2, 'amber');
  K.region(x, y, w - cw, H, { id: 'mx.bands' + i, tip: M.song.tracks[i].name + ' by band, SUB to AIR' + (dyn != null && dyn > 0.05 ? ', its dynamics taking ' + dyn.toFixed(1) + ' dB off' : '') });
  if (cs) { K.label('mx.cmp' + i, x + w - cw, y + H / 2, cw - 2, cs, 'wellText', 'small', 'right'); K.region(x + w - cw, y, cw, H, { id: 'mx.dip' + i, tip: 'Level made up for drive and resonance, dB' }); }
}
// the loudness, the true peak and the limiter, on the master strip (live): two by two, each a small reading
/** @param {number} x @param {number} y @param {number} w */
function readouts(x, y, w) {
  const v = (/** @type {string} */ k) => mixStat(k), items = /** @type {[string, number | null, string, string][]} */ ([
    ['S', v('lufsS'), 'Short-term loudness', 'LUFS'], ['I', v('lufsI'), 'Integrated loudness since play', 'LUFS'],
    ['TP', v('truePeak'), 'True peak', 'dB'], ['LIM', v('limiter') == null ? null : -v('limiter'), 'Limiter gain reduction', 'dB']]);
  const cs = K.cols(x, w, ['1fr', '1fr'], V.BAR_GAP);
  items.forEach(([k, val, tip, unit], n) => {
    const [ix, iw] = cs[n % 2], iy = y + (n >> 1) * (14 + V.BAR_GAP), hot = k === 'TP' && val != null && val > -1.05 || k === 'LIM' && val != null && val < -3;
    G.well(ix, iy, iw, 14, 'lcd');
    K.label('mx.ro' + k, ix + 3, iy + 7, 18, k, 'lcdDim', 'small');
    K.label('mx.rv' + k, ix + 20, iy + 7, iw - 23, val == null || val < -99 ? '--' : dbf(val), hot ? 'amber' : 'lcdText', 'small', 'right');
    K.region(ix, iy, iw, 14, { id: 'mx.ro.' + k, tip: tip + ', ' + unit });
  });
  return 2 * (14 + V.BAR_GAP);
}
// the master's strip, at the right end of the row: what the strips and the three returns sum into. Always there: the
// level, the glue, the loudness, and the output's meters (left, right) beside the limiter's gain reduction. Under its
// fold (MORE, in its title: K.more('mix.master')), what is set once a song, top to bottom in the order the engine runs
// it (Process.cpp, then Master.cpp): the converter, the song's trim (GAIN; COMP is the tracks' drive and resonance
// compensation), mono bass, the true-peak limiter, the tape, the DAC's bits and dither, the delay compensation
/** @param {number} x @param {number} y @param {number} w @param {number} h */
function masterStrip(x, y, w, h) {
  const m = mixOf(M.song), glue = mixStat('glue');
  K.owner(null); // (the song's)
  G.bevel(x, y, w, h, true, 'g12'); G.frame(x - 1, y - 1, w + 2, h + 2, 'ink');
  G.fill(x + 1, y + 1, w - 2, 16, 'g3'); G.icon('pMix', x + 4, y + 3, 'white');
  K.label('mx.mst', x + 18, y + 9, w - 21 - 48, 'MASTER', 'white', 'ui');
  K.region(x, y, w - 48, 18, { id: 'mx.mhead', tip: 'The master: the tracks and returns, through each stage below in turn' });
  const open = K.more('mix.master', x + w - 46, y + 2, 43, { tip: 'Gain match, mono bass, the limiter, tape, dither and latency' });
  let yy = y + 20;
  const ix = x + 3, iw = w - 6, bt = 38, rest = iw - bt - V.BAR_GAP;
  let RH = K.H; // (what is always there, a control's height; under the fold a dense table, 14)
  const row = () => { const r0 = yy; yy += RH + V.BAR_GAP; return r0; };
  // The stage names the process. The switch says whether it's running, even without colour.
  /** @param {string} id @param {string} cmd @param {number} ry */
  const toggle = (id,cmd,ry) => K.button(id, ix, ry, bt, RH, {
    cmd, font:'small', label:C.buttonOpts(cmd,{}).on ? 'ON' : 'OFF'
  });
  stage('mx.ms.lev', x + 1, yy, w - 2, 'LEVEL'); yy += CAP;
  V.masterBar(ix, row(), iw, RH, { id: 'mx.mlev', label: 'LEV' });
  stage('mx.ms.glue', x + 1, yy, w - 2, 'GLUE'); yy += CAP;
  K.slider('mx.glue', ix, row(), iw, RH, C.bind('mix.glue', {}, { label: 'GLUE', inside: true, tip: C.tipOf('mix.glue') + (glue ? ', now ' + glue.map((/** @type {number} */ g) => g.toFixed(1)).join(' / ') + ' dB' : '') }));
  stage('mx.ms.loud', x + 1, yy, w - 2, 'LOUDNESS'); yy += CAP;
  yy += readouts(ix, yy, iw);
  if (open) {
    RH = 14;
    stage('mx.ms.chips', x + 1, yy, w - 2, 'CONVERTER'); yy += CAP;
    K.pick('mx.chips', ix, row(), iw, RH, Object.assign(C.bind('machine.dac'), { label: 'CHIPS', lw: 40, opts: D.DAC_MODES.map(n => ({ label: n, tip: D.DAC_TIP[n] })) })); // the song's converter, for every track on SONG
    stage('mx.ms.trim', x + 1, yy, w - 2, 'GAIN MATCH'); yy += CAP;
    { const ry = row(); toggle('mx.comp','mix.comp',ry); K.field('mx.gain', ix + bt + V.BAR_GAP, ry, rest, RH, Object.assign(C.bind('mix.gain'), { label: undefined, step: 0.5, fmt: (/** @type {number} */ v) => dbf(v) + ' DB' })); }
    stage('mx.ms.mono', x + 1, yy, w - 2, 'MONO BASS'); yy += CAP;
    { const ry = row(); toggle('mx.mono','mix.monoBass',ry); K.field('mx.monoHz', ix + bt + V.BAR_GAP, ry, rest, RH, Object.assign(C.bind('mix.monoHz'), { label: undefined, dim: !m.monoBass })); }
    stage('mx.ms.lim', x + 1, yy, w - 2, 'LIMITER'); yy += CAP;
    { const ry = row(); toggle('mx.lim','mix.limiter',ry); K.field('mx.ceil', ix + bt + V.BAR_GAP, ry, rest, RH, Object.assign(C.bind('mix.ceiling'), { label: undefined, step: 0.1, dim: !m.limiter })); }
    stage('mx.ms.tape', x + 1, yy, w - 2, 'TAPE'); yy += CAP;
    K.slider('mx.tape', ix, row(), iw, RH, C.bind('mix.tape', {}, { label: 'TAPE', inside: true }));
    stage('mx.ms.dac', x + 1, yy, w - 2, 'DITHER <16 BIT'); yy += CAP;
    { const ry = row(); toggle('mx.dith','mix.dither',ry); K.field('mx.bits', ix + bt + V.BAR_GAP, ry, rest, RH, Object.assign(C.bind('mix.bits'), { label: undefined, fmt: (/** @type {number} */ v) => v + ' BITS' })); }
    // (section 69) the delay compensation, and the output's latency: the PDC's delay and the limiter's lookahead
    stage('mx.ms.pdc', x + 1, yy, w - 2, 'LATENCY'); yy += CAP;
    { const ry = row(); K.button('mx.pdc', ix, ry, bt, RH, { cmd: 'mix.pdc', font: 'small', label: 'PDC' });
      G.well(ix + bt + V.BAR_GAP, ry, rest, RH, 'lcd'); K.label('mx.latv', ix + bt + V.BAR_GAP + 3, ry + RH / 2, rest - 6, latMs(latTotal()), 'lcdText', 'small', 'right');
      K.region(ix + bt + V.BAR_GAP, ry, rest, RH, { id: 'mx.lat', tip: 'Output latency: the inserts\' compensation and the limiter\'s look-ahead' }); }
  }
  stage('mx.ms.out', x + 1, yy, w - 2, 'OUT', 'GR'); yy += CAP;
  // the output's meter and the limiter's gain reduction (0 to 12 dB, down from the top), as tall as the strip has room
  const mh = y + h - 4 - yy, segs = Math.max(4, Math.floor((mh - 2) / 4)), mw = iw - 22;
  const gr = clamp((mixStat('limiter') || 0) / 12, 0, 1);
  K.meterLR(ix, yy, mw, segs * 4 + 1, M.masterLR, { up: true, segs }); // (the toolkit's meters, standing: left, right)
  G.fill(ix + iw - 18, yy, 18, segs * 4 + 1, 'well');
  for (let k = 0; k < segs; ++k) if (k / segs < gr) G.fill(ix + iw - 16, yy + 1 + k * 4, 14, 3, 'amber'); // (k from the top here)
  K.region(ix, yy, mw, segs * 4 + 1, { id: 'mx.mout', tip: 'The output level, left and right' });
  K.region(ix + iw - 18, yy, 18, segs * 4 + 1, { id: 'mx.mgr', tip: 'The limiter\'s gain reduction, 0 to 12 dB' });
}
// the desk's master rows (section 35): the master EQ, MONO, A/B and the phase meter, a panel beside the insert editor
/** @param {number} x @param {number} y @param {number} w @param {number} h */
function deskPanel(x, y, w, h) {
  const r = K.panel(x, y, w, h, 'MASTER EQ · LISTEN', { col: 'g3', icon: 'pMix' });
  V.masterDesk(r.x, r.y, r.w);
}
/** @param {number} x @param {number} y @param {number} w @param {number} h */
function smartPanel(x, y, w, h) {
  // (it covers INSERTS while it is open: a press anywhere outside it closes it, so a slot of a strip is one click away)
  K.transient = { x, y, w, h, close: () => C.exec('mix.smartClose') };
  const S = /** @type {NonNullable<UiState['mix']['smart']>} */ (U.mix.smart), ms = S.master, f1 = (/** @type {number | null | undefined} */ v) => v == null || !isFinite(v) ? '—' : (Math.round(v * 10) / 10).toFixed(1);
  const r = K.panel(x, y, w, h, 'SMART MIX · ' + S.n + ' CHANGE' + (S.n === 1 ? '' : 'S') + (S.stub ? ' · LEVELS ONLY' : ms ? ' · ' + f1(ms.before) + ' > ' + f1(ms.after) + ' LUFS' + (ms.limited ? ' · LIMITED' : '') : ''), { col: 'plusDk', icon: 'smartmix' });
  // UNDO and CLOSE in the panel, a row of their own over the table (nothing on the title bar, nothing past the panel)
  K.button('mx.smundo', r.x + r.w - 52, r.y - 2, 24, 14, { cmd: 'mix.smartUndo', label: '', icon: 'undo', font: 'small' });
  K.button('mx.smclose', r.x + r.w - 24, r.y - 2, 24, 14, { cmd: 'mix.smartClose', label: '', icon: 'windowClose', font: 'small' });
  K.label('mx.smhint', r.x, r.y + 5, r.w - 60, 'Each change says why in its tooltip', 'g4', 'small');
  // (one column when the rows fit in it, so each has room for its changes; two when not)
  const rows = S.report, two = rows.length * 11 > r.h - 28, per = two ? Math.ceil(rows.length / 2) : rows.length, cw = two ? (r.w - 10) / 2 : r.w, rh = Math.min(13, Math.floor((r.h - 28) / Math.max(1, per)));
  const heads = ['TRACK', 'ROLE', 'LEVEL', 'LUFS', 'EQ AND INSERTS'], cols = [0, 0.17, 0.27, 0.39, 0.53];
  (two ? [0, 1] : [0]).forEach(side => heads.forEach((hd, j) => K.label('mx.smh' + side + j, r.x + side * (cw + 10) + cols[j] * cw, r.y + 19, cw * ((cols[j + 1] || 1) - cols[j]) - 4, hd, 'g4', 'small')));
  rows.forEach((q, i) => {
    const side = i < per ? 0 : 1, yy = r.y + 26 + (i % per) * rh + rh / 2, bx = r.x + side * (cw + 10), t = M.song.tracks[q.t] || {}, line = V.smartLine(q);
    const cells = [t.name || '?', q.role || '', q.before === q.after ? String(q.after) : q.before + ' > ' + q.after, q.lufs == null ? '—' : String(Math.round(q.lufs * 10) / 10)];
    cells.forEach((v, j) => K.elide('mx.sm' + i + '.' + j, bx + cols[j] * cw, yy, cw * ((cols[j + 1] || 1) - cols[j]) - 4, v, j === 2 && q.before !== q.after ? 'ink' : 'g3', 'small'));
    // each change of its EQ and inserts, its reason in its tooltip
    const items = V.smartItems(q), x1 = bx + cw - 2;
    let x = bx + cols[4] * cw;
    if (!items.length) K.label('mx.sm' + i + '.4', x, yy, 20, '—', 'g3', 'small');
    items.forEach((it, k) => {
      const w = Math.ceil(G.tw(it.text, 'small')) + 8, last = x + w > x1;
      if (last && k < items.length) { K.label('mx.smm' + i, x, yy, x1 - x, '+' + (items.length - k), 'g3', 'small'); K.region(x, yy - rh / 2, x1 - x, rh, { id: 'mx.smm' + i + '.r', tip: items.slice(k).map(z => z.text).join(', ').slice(0, 78) }); x = 1e9; }
      if (x > x1) return;
      K.label('mx.smi' + i + '.' + k, x, yy, w - 4, it.text, 'ink', 'small');
      K.region(x, yy - rh / 2, w - 2, rh, { id: 'mx.smi' + i + '.' + k + '.r', tip: it.tip });
      x += w;
    });
  });
}

// where an insert dropped lands: a strip, and the slot under the pointer (or the end of its list)
/** @type {{ x0: number, first: number, shown: number, y0: number, n: number, lay?: HiMixLay[] }} */
const geo = { x0: 0, first: 0, shown: 0, y0: 0, n: 0 };
/** @param {number} mx @param {number} my @returns {HiInsAt | null} */
function dropAt(mx, my) {
  const k = Math.floor((mx - geo.x0) / STRIP), q = (geo.lay || [])[geo.first + k]; if (k < 0 || !q || q.t == null || q.pad != null) return null;
  const t = q.t; if (my < geo.y0 - 20 || my > geo.y0 + 3 * 17 + 20) return null;
  return { t, slot: clamp(Math.floor((my - geo.y0) / 17), 0, 2) };
}
/** @param {HiInsAt} from @param {HiInsAt} tg @param {boolean} copy */
function dropInsert(from, tg, copy) {
  const tr = M.song.tracks[tg.t], n = V.inserts(tr).length;
  if (tg.t === from.t && !copy) { const to = clamp(tg.slot, 0, n - 1); if (to !== from.slot) C.exec('insert.move', { t: from.t, slot: from.slot, to }); return; }
  if (n >= 3) { Host.say(tr.name + ' has three inserts already'); return; }
  C.exec(copy ? 'insert.copy' : 'insert.move', { t: from.t, slot: from.slot, toT: tg.t, to: Math.min(tg.slot, n) });
}
// while an insert is dragged: it follows the pointer, and where it would land is lit (red: that strip is full)
function dragGhost() {
  const d = K.drag; if (!d || !d.moved || !d.ins) return;
  const it = V.inserts(M.song.tracks[d.ins.t])[d.ins.slot]; if (!it) return;
  const tg = dropAt(K.mouse.x, K.mouse.y);
  if (tg) { const k = (geo.lay || []).findIndex(q => q.t === tg.t && q.pad == null) - geo.first, n = V.inserts(M.song.tracks[tg.t]).length, same = tg.t === d.ins.t && !K.mouse.alt, ok = same || n < 3, slot = same ? clamp(tg.slot, 0, n - 1) : Math.min(tg.slot, n);
    G.frame(geo.x0 + k * STRIP + 1, geo.y0 + slot * 17 - 1, STRIP - 5, 17, ok ? 'amber' : 'rec', 2); }
  const gx = K.mouse.x + 14, gy = K.mouse.y + 12; // (beside the hand, not under it)
  G.alpha(0.85); G.fill(gx, gy, 41, 15, COL[it.type] || 'g8'); G.alpha(1); G.frame(gx, gy, 41, 15, 'white');
  K.elide('mx.ghost', gx + 3, gy + 8, 36, (K.mouse.alt ? '+ ' : '') + (SHORT[it.type] || it.type), 'ink', 'small');
}
// an insert's right-click menu: remove, move to a track, copy to a track
/** @param {number} t @param {number} k @param {number} x @param {number} y */
function slotMenu(t, k, x, y) {
  const tracks = (/** @type {boolean} */ copy) => M.song.tracks.map((tr, i) => ({ cmd: copy ? 'insert.copy' : 'insert.move', args: { t, slot: k, toT: i }, label: tr.name, disabled: (i === t && !copy) || V.inserts(tr).length >= 3, hint: V.inserts(tr).length >= 3 ? 'FULL' : '' }));
  const sub = (/** @type {boolean} */ copy, /** @type {number} */ mx, /** @type {number} */ my) => { const items = tracks(copy).filter(it => !(it.args.toT === t && !copy)); K.openMenu('mx.instracks', mx, my, 170, items.map(it => Object.assign(C.itemOpts(it.cmd, it.args), it)), -1, i => { if (items[i] && !items[i].disabled) C.exec(items[i].cmd, items[i].args); }, null, copy ? 'insert.copy' : 'insert.move'); };
  /** @type {MenuItem[]} */
  const items = [{ cmd: 'insert.remove', args: { t, slot: k } }, { label: 'MOVE TO…', icon: 'hand', tip: 'Move to another track', act: () => sub(false, x + 20, y) }, { label: 'COPY TO…', icon: 'dup', tip: 'Copy to another track', act: () => sub(true, x + 20, y) }];
  C.exec('menu.insertSlot', { open: () => K.openMenu('mx.insmenu', x, y, 170, items.map(it => it.cmd ? Object.assign(C.itemOpts(it.cmd, it.args), it) : it), -1, i => { const it = items[i]; if (it.cmd) C.exec(it.cmd, it.args); else if (it.act) it.act(); }, null, 'menu.insertSlot') });
}

// Keep the selector, wet/dry balance and key in fixed places. Only the
// program's own controls occupy the four rows between them.
/** @param {Rect} r @param {Insert} it @param {CommandArgs} a @param {Colour} col */
function programPanel(r, it, a, col, /** @type {{x:number,w:number,y:number}} */ picker, /** @type {Set<number>} */ skip) {
  const { program, face } = V.insertBadge(it);
  const binding = C.bind('insert.prog', a), opts = binding.opts;
  if (opts && opts.length > 1) {
    K.pick('mx.iprog', picker.x, picker.y, picker.w - 23, 18, { ...binding, opts, label: '', menuW: 210,
      short: i => G.fit(opts[i]?.label || 'DRY', picker.w - 58, 'small') });
  } else K.elide('mx.iprog0', picker.x, picker.y + 9, picker.w - 23, 'ADD AN EFFECT IN DESIGN', 'g5', 'small');
  K.button('mx.iedit', picker.x + picker.w - 20, picker.y, 20, 18, program
    ? { cmd: 'design.edit', args: { value: it.prog }, label: '' } : { cmd: 'go.design', label: '' });
  const controls = face?.controls || (program?.knobs || []).map(label => ({
    label, scale: /** @type {const} */ ('linear'), low: 0, high: 100, unit: '', tip: ''
  }));
  const order = V.faceRows(controls, controls.map((_, k) => k).filter(k => !skip.has(k))); // (the cube's three are its point)
  const cols = Math.max(2, Math.ceil(order.length / 4));
  const bottom = r.y + r.h - K.H, top = picker.y + 20;
  const rows = Math.max(1, Math.ceil(order.length / cols));
  const step = Math.min(19, Math.floor((bottom - top) / rows));
  const grid = K.grid(r.x, top, r.w, rows * step - 2, cols, rows, 2);
  const gutter = cols===2 ? 6 : 0;
  const duration=App.tapeDuration(a);
  order.forEach(({ k }, i) => {
    const cell = grid(i % cols, Math.floor(i / cols)), def = program?.defaults?.[k] ?? 50;
    if (gutter) {
      if (i%cols) cell.x+=gutter;
      cell.w-=gutter;
    }
    if (k===0 && duration!==null) {
      const w=duration?cell.w:Math.floor(cell.w*.45);
      K.pick('mx.duration',cell.x,cell.y,w,cell.h,C.bind('insert.duration',a,{label:duration?'LOOP':'',short:()=> 'MS',menuW:142}));
      if (duration) return;
      cell.x+=w+5; cell.w-=w+5;
    }
    V.effectControl('mx.ip' + k, cell, controls[k], { ...a, k }, def, col);
  });
  const guide=App.studioGuide(a), y=top+rows*step;
  if (guide?.choices.length && bottom-y>=16) {
    const w=Math.floor((r.w-88)/2);
    K.label('mx.listen',r.x,y+8,80,guide.knob,'ink','small');
    guide.choices.forEach(({args,label,click,on,disabled},i)=>{
      K.button('mx.compare'+i,r.x+84+i*(w+4),y,w,14,{
        cmd:'insert.param',args,label,click,on,disabled,font:'small',icon:null,tip:guide.hint
      });
    });
  }
  const half = Math.floor((r.w - 16) / 2);
  K.slider('mx.imix', r.x, bottom, half, K.H, C.bind('insert.mix', a,
    { label: 'MIX', lw: 42, vw: 36, min: 0, max: 100, def: 100, fmt: K.pct }));
  V.keyRow(a, it, r.x + half + 16, bottom + 1, r.w - half - 16);
}

/** @param {Track} t @param {number} x @param {number} y @param {number} w @param {number} h */
function insert(t, x, y, w, h) {
  // (section 35: the track's inserts, or a GROUP's, or a pad's one, as picked on its strip)
  const sel = V.deskSel(), ti = U.track, list = V.insList(M.song, sel), slot = U.mix.slot = clamp(U.mix.slot, 0, Math.max(0, list.length - 1)), it = list[slot], A = Object.assign({ slot }, sel);
  const who = sel.g != null ? (/** @type {Group[]} */ (M.song.groups)[sel.g] || {}).name : sel.pad != null ? V.padName(t, sel.pad) : t.name, tc = sel.g != null ? V.GROUP_COL[sel.g % 2] : G.TRACK[U.track % 8];
  let r = K.panel(x, y, w, h, '', /* (the track: the strip lit above) */ { col: tc + 'd', own: tc });
  // the title bar: a tab an insert of the track (its type's icon and name, in the order they run), and + for another
  { const tabW = Math.min(170, Math.floor((w - 140) / 3)), ty = y + 2;
    G.icon(App.activeKey(M.song,it)?'mixSidechain':'link', x + 5, y + 4, 'white'); K.elide('mx.itn', x + 20, y + 10, 92, String(who), 'white', 'small');
    list.forEach((q, k) => { const tx = x + 116 + k * (tabW + 2), on = k === slot, ink = on ? 'ink' : 'white', off = q.on === 0;
      G.fill(tx, ty, tabW, on ? 18 : 16, on ? 'face' : 'g3'); G.frame(tx, ty, tabW, on ? 18 : 16, 'ink'); if (on) G.fill(tx + 1, ty + 16, tabW - 2, 3, 'face');
      G.fill(tx + 1, ty + 1, 3, 14, off ? 'g8' : COL[q.type] || 'g8');
      const {name, icon} = V.insertBadge(q);
      G.icon(icon, tx + 7, ty + 2, ink);
      K.elide('mx.itab' + k, tx + 22, ty + 8, tabW - 26, (k + 1) + ' ' + name + (off ? ' (OFF)' : ''), ink, 'small');
      K.region(tx, ty, tabW, 16, { id: 'mx.itab.' + k, cursor: 'finger', cmd: 'mix.slot', tip: C.tipOf('mix.slot', Object.assign({ slot: k }, sel)), click: () => C.exec('mix.slot', Object.assign({ slot: k }, sel)) }); });
    if (list.length < V.insMax(sel)) K.button('mx.iadd', x + 116 + list.length * (tabW + 2), ty + 1, list.length ? 22 : 130, 14, { cmd: 'insert.add', args: Object.assign({ type: list.length ? 'FILTER' : sel.g != null ? 'COMPRESSOR' : sel.pad != null ? 'TRANSIENT' : 'TRANCE GATE' }, sel), label: list.length ? '' : 'ADD AN INSERT', primary: true, font: 'small' }); }
  if (!it) return;
  // (its SETTING cube at the left, the panel's height: the face, its three settings a point; the other settings beside it,
  // as they were: docs/CUBE.md, "Kernel cubes")
  // (an effect with a picture: the picture its face, its handles its settings, EXPAND laying its cube over the page with
  // the picture large beside it; docs/HIG.md 14. The settings its handles move are not bars beside it)
  const axes = App.fxAxes(M.song, it, it.type === 'USER' ? V.insertBadge(it).face : null, A), pic = V.fxPicture(A, 'mx.fx', { expand: axes ? 'mx.fx' : undefined });
  const cubeK = new Set(pic ? (pic.handles || []).map(q => /** @type {number} */ ((q.args || {}).k)) : (axes || []).map(ax => ax.k));
  // (an SPL effect with many controls: the cube small, its face and EXPAND, the controls the room beside it)
  const many = it.type === 'USER' && axes ? ((V.insertBadge(it).face || { controls: [] }).controls.length > 7 || r.w < 560) : false;
  if (axes || pic) { const cw = many ? (pic ? 120 : 64) : Math.round(Math.min(Math.max(2 * r.h, 160), r.w * (it.type === 'USER' ? 0.4 : 0.5)));
    if (pic && !(axes && U.cubeFocus === 'mx.fx')) K.picture('mx.fx', r.x, r.y, cw, r.h, pic);
    else K.cube('mx.fx', r.x, r.y, cw, r.h, /** @type {CubeDesc} */ (V.fxCube(A))); // (laid over the page: here only its place)
    r = { x: r.x + cw + 6, y: r.y, w: r.w - cw - 6, h: r.h }; }
  // A USER insert has two selectors, the insert type and the SPL program (beside the cube, the program's on a row of its own when narrow).
  const user = it.type === 'USER', tw = user ? (axes ? 90 : 122) : Math.max(90, r.w - 5 * 20 - 5 * 3), f = K.flow(r.x, r.y, 3);
  K.pick('mx.itype', f.take(tw), r.y, tw, 18, ib('insert.type', A, () => Math.max(0, D.INSERTS.indexOf(it.type)), { label: axes && tw < 160 ? '' : 'TYPE', opts: App.effectOptions(D.INSERTS, sel.pad != null), def: 0, cols: 4, menuW: 164 }));
  const pw = r.w - tw - 5 * 23 - 3, own = pw >= 100;
  const picker = user ? (own ? { x: f.take(pw), w: pw, y: r.y } : { x: r.x, w: r.w, y: r.y + 20 }) : null;
  K.menuButton('mx.ipre', f.take(20), r.y, 20, 18, { cmd: 'menu.insertPreset', label: '', menuW: 200, disabled: sel.g != null || sel.pad != null, items: () => { const pk = V.presetPicker({ for: 'insert', t: ti, slot }); return pk.items.length ? pk.items.map(p => ({ cmd: 'preset.load', args: { for: 'insert', t: ti, slot, name: p.name }, hint: /** @type {NonNullable<PickRec['insert']>} */ (p.rec.insert).type })) : [{ label: 'NONE YET', disabled: true }]; } });
  K.button('mx.ion', f.take(20), r.y, 20, 18, { cmd: 'insert.bypass', args: A, label: '', ink: 'ink' });
  K.button('mx.iup', f.take(20), r.y, 20, 18, { cmd: 'insert.move', args: Object.assign({ to: slot - 1 }, A), label: '', icon: 'left' });
  K.button('mx.idn', f.take(20), r.y, 20, 18, { cmd: 'insert.move', args: Object.assign({ to: slot + 1 }, A), label: '', icon: 'right' });
  K.button('mx.idel', f.take(20), r.y, 20, 18, { cmd: 'insert.remove', args: A, label: '' });
  if (picker) return programPanel(r, it, A, tc, picker, cubeK);
  const ps = D.insertParams(it, M.song), rest = ps.map((q, k) => k).filter(k => !cubeK.has(k));
  if (!ps.length) return;
  // (beside a cube the panel is narrow: one column when it fits, so a picked name is not cut short; else two, labels narrower)
  const ms = App.insModes(it.type), n = rest.length + 1 + (ms.length ? 1 : 0), RP = 18, below = it.type === 'TRANCE GATE' || it.type === 'FIR ECHO' ? 40 : V.hasKey(it) ? 22 : 0;
  const cols = axes && (r.w < 240 || (r.w < 400 && 22 + n * RP + below <= r.h)) ? 1 : 2, lw = axes && cols === 2 && r.w < 400 ? 56 : 76, rows = Math.ceil(n / cols), grid = K.grid(r.x, r.y + 22, r.w, rows * RP - 4, cols, rows, 4); // (a dense grid: 14 high, 18 apart)
  const g = (/** @type {number} */ i) => grid(i % cols, Math.floor(i / cols)), free = g(rest.length + 1);
  { const cell = g(rest.length); K.slider('mx.imix', cell.x, cell.y, cell.w, 14, C.bind('insert.mix', A, { label: 'MIX', lw, vw: 30, min: 0, max: 100, def: 100, fmt: K.pct })); }
  rest.forEach((k, i) => { const q = ps[k], cell = g(i);
    const get = () => it.p?.[k] ?? q.def ?? 50, a = { ...A, k }, ql = q.list, lab = q.label;
    if (ql) K.pick('mx.ip' + k, cell.x, cell.y, cell.w, 14, ib('insert.param', a, () => clamp(get() | 0, 0, ql.length - 1), { label: lab, lw, opts: ql, def: q.def }));
    else K.slider('mx.ip' + k, cell.x, cell.y, cell.w, 14, ib('insert.param', a, get, { label: lab, lw, vw: 30, min: q.min != null ? q.min : 0, max: q.max != null ? q.max : 100, def: q.def != null ? q.def : 50 })); });
  { if (ms.length) { const cell = free; // (FILTER's, MULTIMODE's: in the cell after MIX, by group)
    K.pick('mx.imode', cell.x, cell.y, cell.w, 14, ib('insert.mode', A, () => clamp((it.mode || 0) | 0, 0, ms.length - 1), { label: 'MODE', lw, opts: ms, def: 0, menuW: 110 })); } }
  if (V.hasKey(it)) V.keyRow(A, it, r.x, r.y + 22 + rows * RP, r.w); // (section 35: what it listens to; section 37: a VOCODER's voice)
  if (it.type === 'TRANCE GATE') {
    const sy = r.y + 22 + rows * RP + 1, [[lx, lw2], [gx, gw]] = K.cols(r.x, r.w, [52, '1fr'], 4), sw = (gw - 4) / 16, psn = V.playStep(U.track);
    K.label('mx.gl', lx, sy + 9, lw2, 'GATE', 'ink', 'small');
    for (let k = 0; k < 16; ++k) K.button('mx.g' + k, gx + k * sw, sy, sw - 2, 18, { cmd: 'insert.gate', args: Object.assign({ k }, A), label: '', col: psn != null && psn % 16 === k ? 'play' : undefined, ink: 'ink' });
  }
  if (it.type === 'FIR ECHO') { // (section 62: its eight taps, a preset's or OWN; moving one makes them OWN)
    const sy = r.y + 22 + rows * RP + 1, [[lx, lw2], [gx, gw]] = K.cols(r.x, r.w, [52, '1fr'], 4), per = (gw - 4) / 8 >= 42 ? 8 : 4, sw = (gw - 4) / per; // (narrow: two rows of four, so 127 fits)
    K.label('mx.firl', lx, sy + 9, lw2, 'TAPS', 'ink', 'small');
    for (let k = 0; k < 8; ++k) K.field('mx.fir' + k, gx + (k % per) * sw, sy + Math.floor(k / per) * 20, sw - 2, 18, ib('insert.fir', Object.assign({ k }, A), () => M.firTaps(it)[k], { min: -128, max: 127, def: k ? 0 : 127 }));
  }
}

/** @param {number} k @param {number} i @param {number} x @param {number} y @param {number} w @param {number} h */
function fxSlot(k, i, x, y, w, h) {
  const s = M.song, fx = /** @type {any[]} */ (s.fx)[k]; // (the schema gives every song its three)
  const idle=i===2 && fx.feed>0;
  const r = K.panel(x, y, w, h, 'ABC'[k] + ' · ' + fx.type, { col: SEND_COL[k] + 'd', own: SEND_COL[k], icon: G.fxIcon(fx.type),right:idle?92:0 });
  if (idle) K.label('fx.idle'+k,x+w-96,y+10,90,'FEED '+Math.round(fx.feed)+'% IDLE','white','small','right');
  // its title is the handle: drag it above or below another to move it along the chain
  K.region(x + 1, y + 1, w - 2, 18, { id: 'fx.drag' + k, cursor: 'hand', cursorDrag: 'grabbing', cmd: 'fx.order', tip: 'Drag to move effect ' + 'ABC'[k] + ' along the chain',
    down: () => { if (K.drag) K.drag.fxSlot = i; }, up: (mx, my, d) => { if (!d || !d.moved) return; const to = fxPlaceAt(my); if (to !== i) C.exec('fx.order', { from: i, to }); } });
  const hc = K.cols(r.x, r.w, ['1fr', 26, 26, 18, 18], 3); // (its type, its presets, INIT, up and down the chain)
  K.pick('fx.type' + k, hc[0][0], r.y, hc[0][1], 18, { cmd: 'fx.type', opts: App.effectOptions(D.FX_TYPES), get: () => Math.max(0, D.FX_TYPES.indexOf(fx.type)), set: v => C.exec('fx.type', { k, value: v }), def: 0, tip: C.tipOf('fx.type', { k }), menuW: 150, cols: 2 });
  K.menuButton('fx.pre' + k, hc[1][0], r.y, 26, 18, { cmd: 'menu.fxPreset', args: { k }, label: '', menuW: 180, items: () => { const pk = V.presetPicker({ for: 'fx' }); return pk.items.length ? pk.items.map(p => ({ cmd: 'preset.load', args: { for: 'fx', slot: k, name: p.name }, hint: /** @type {NonNullable<PickRec['slot']>} */ (p.rec.slot).type })) : [{ label: 'NONE YET', disabled: true }]; } });
  K.button('fx.init' + k, hc[2][0], r.y, 26, 18, { cmd: 'fx.init', args: { k }, label: '' });
  K.button('fx.up' + k, hc[3][0], r.y, 18, 18, { cmd: 'fx.order', args: { from: i, to: i - 1 }, label: '', icon: 'up', disabled: i === 0 });
  K.button('fx.dn' + k, hc[4][0], r.y, 18, 18, { cmd: 'fx.order', args: { from: i, to: i + 1 }, label: '', icon: 'down', disabled: i === 2 });
  // under the type, two columns: the return and the sync (when it has one), then its four settings (its FEED is under it)
  const g = K.grid(r.x, r.y + 22, r.w, Math.min(3 * K.ROW - 4, r.h - 22), 2, 3, 4), cell = (/** @type {number} */ c2, /** @type {number} */ row) => g(c2, row);
  { const c0 = cell(0, 0); K.slider('fx.ret' + k, c0.x, c0.y, c0.w, Math.min(K.H, c0.h), C.bind('fx.ret', { k }, { label: 'TO MIX', inside: true })); }
  if (fx.type === 'OFF') return;
  const sk = D.FX_SYNC[fx.type], syncList = sk === 'RATE' ? D.RATE_SYNC : D.ECHO_SYNC, c1 = cell(1, 0);
  if (sk) {
    K.button('fx.sync' + k, c1.x, c1.y, 40, Math.min(K.H, c1.h), { cmd: 'fx.sync', args: { k }, font: 'small', icon: null });
    if (fx.sync) K.pick('fx.div' + k, c1.x + 43, c1.y, c1.w - 43, Math.min(K.H, c1.h), Object.assign(C.bind('fx.div', { k }), { label: undefined, opts: syncList, get: () => clamp(fx.div == null ? 5 : fx.div, 0, syncList.length - 1), def: 5 }));
  }
  const qd = (M.FX_PARAM_DEFS || {})[fx.type] || []; // (the effects pack's: a list is a pick)
  (D.FX_PARAMS[fx.type] || []).slice(0, 4).forEach((nm, j) => { const c2 = cell(j % 2, 1 + (j >> 1)), q = qd[j], ql = q && q.list;
    if (q && ql) K.pick('fx.p' + k + '.' + j, c2.x, c2.y, c2.w, Math.min(K.H, c2.h), Object.assign(C.bind('fx.param', { k, j }), { label: nm, opts: ql, short: (/** @type {number} */ v) => String(ql[v]).split(' ')[0], get: () => clamp(((fx.p || [])[j] == null ? q.def : fx.p[j]) | 0, 0, ql.length - 1), def: q.def }));
    else K.slider('fx.p' + k + '.' + j, c2.x, c2.y, c2.w, Math.min(K.H, c2.h), C.bind('fx.param', { k, j }, { label: nm, inside: true })); });
}
})();
