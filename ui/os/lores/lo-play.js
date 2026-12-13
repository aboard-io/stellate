// STELLATE 88: LO-RES PLAY (spec 13.6; 14.3's PERFORM, a track at a time). Three views. BARS: the track large (its
// colour, its name, what it plays), the one before and the next a tap or a swipe away, MUTE and SOLO; its patterns as
// chips (a tap queues one for the next bar); three bars of a SET played as PERFORM plays them (perform.gesture:
// smoothed, written into the pattern as a lane with RECORD GESTURES on), or on a drum track its pads (PADS: mute, solo). TRANSITION (REMIX in the code): the pads, armed for the scene's end, and how they run.
// MOVES: how a move of a bar is timed (RECORD, ONCE, LOOP, PING-PONG, SMOOTH, LATCH or HOLD), the recorded lanes to
// clear, the master's bars. Defines V.lo's track header (MIX and NOTES have it too) and its PERFORM bar.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, G = window.S88G, K = window.S88K, D = window.S88D, V = window.S88V, U = V.U, C = window.S88C, LO = /** @type {S88LoRes} */ (V.lo), A = window.S88App;
const clamp = Host.clamp;

// the track header: [<] the track (a tap lists the tracks; a swipe goes to the next) [M] [S] [>]. o.title: in place of
// the track (MIX's master); o.extra: buttons of the page's own after the card ([{id, w, o}]: LO.btn's)
LO.trackHeader = (x, y, w, h, o = {}) => {
  const s = M.song, t = U.track, tr = s.tracks[t], col = o.col || G.TRACK[t % 8];
  LO.btn('lo.prev', x, y, 28, h, { cmd: 'lo.track', args: { d: -1 }, label: '' });
  LO.btn('lo.next', x + w - 28, y, 28, h, { cmd: 'lo.track', args: { d: 1 }, label: '' });
  const bw = o.title || o.noMS ? 0 : 30, cx = x + 30, ex = (o.extra || []).reduce((n, b) => n + b.w + 2, 0), cw = w - 60 - ex - (bw ? 2 * (bw + 2) : 0);
  let bx = cx + cw + 2;
  (o.extra || []).forEach(b => { LO.btn(b.id, bx, y, b.w, h, b.o); bx += b.w + 2; });
  if (bw) {
    K.muteSolo(['lo.mute', 'lo.solo'], o.owner || t, bx, y, bw, h, { btn: LO.btn });
  }
  // the card: the colour, the kind, the name (large), and a line of what it plays
  const id = 'lo.trk', pr = K.isDrag(id) && !/** @type {KitDrag} */ (K.drag).moved;
  K.bevel3(cx, y, cw, h, pr, o.title ? 'g12' : 'g13');
  G.fill(cx + 2, y + 2, K.STRIPE, h - 4, col);
  const group=o.owner?.g, pad=o.owner?.pad, sub=group!=null || pad!=null;
  const owner=sub && o.owner ? V.insName(s,o.owner) : tr.name;
  const prefix=group!=null?'GROUP ':pad!=null?'PAD ':'';
  const name=owner.startsWith(prefix)?owner:prefix+owner;
  const listen=o.title || sub?null:A.trackListen(s,tr), silent=listen?.silent;
  if (!o.title) G.icon(o.icon || D.MODE_ICON[tr.mode] || 'mPOLY', cx + 10, y + (o.owner?7:3), silent ? 'g7' : 'ink');
  // (the name large where the card is tall enough to hold it over the line: the upright screen's)
  const tall = h >= 38;
  const title=o.owner && listen?.label?listen.label+' · '+name:o.title || name;
  K.elide('lo.trk.n', cx + (o.title ? 11 : 25), y + (tall ? 11 : 8), cw - (o.title ? 15 : 29), title, silent ? 'g6' : 'ink', tall ? 'title' : 'small');
  const pat = tr.patterns[/** @type {number} */ (tr.cur)], ps = V.playStep(t), sc = s.scenes[/** @type {number} */ (s.curScene)];
  const line = o.line || listen?.label || ((t + 1) + '/' + s.tracks.length + ' · ' + (pat ? pat.name : '—') + (ps != null && pat ? ' ' + (ps % pat.len + 1) + '/' + pat.len : '') + (sc ? ' · ' + sc.name : ''));
  const indent=o.owner?25:10;
  K.elide('lo.trk.l', cx + indent, y + h - (tall ? 10 : h >= 30 ? 9 : 8), cw - indent - 4, line, o.owner?'g3':'g5', 'small');
  const peak=group!=null ? M.status?.mix?.groups?.[group]?.peak || 0 :
    pad!=null ? M.status?.mix?.pads?.[t]?.[pad] || 0 : M.meters?.[o.title ? M.meters.length - 1 : t];
  K.meter(cx + 10, y + h - 3, cw - 14, 1, peak, { bg: o.title ? 'g12' : 'g13', pad: 0 });
  const picker={kind:o.owner?'insertOwners':'tracks'};
  K.region(cx, y, cw, h, { id, cursor: 'finger', cmds: ['lo.sheet', 'lo.track'], args: picker, tip: o.owner?'Choose a track, group or pad':listen?.reason ? tr.name+' · '+listen.reason : (o.title || name) + '',
    click: (mx, my, d) => { if (d && Math.abs(mx - d.x0) > 24) { C.exec('lo.track', { d: mx < d.x0 ? 1 : -1 }); return; } if (d && d.moved) return; C.exec('lo.sheet', picker); },
    up: (mx, my, d) => { if (d && Math.abs(mx - d.x0) > 24 && !(mx >= cx && mx < cx + cw && my >= y && my < y + h)) C.exec('lo.track', { d: mx < d.x0 ? 1 : -1 }); } });
};

// a PERFORM control as a bar a finger plays (14.3): drag along it (a gesture: smoothed as SMOOTH says, recorded with
// RECORD on), or tap where it should go; up and down scroll the list it is in. A red L: a recorded lane moves it; the
// long press can clear it, type a value, modulate or automate it. k: V.PERF's key; o.master: a master fader
LO.perfBar = (id, t, k, x, y, w, h, o = {}) => {
  const master = !!o.master, cl = master ? V.perfCtlMaster(k) : V.perfCtl(t, k); if (!cl) return null;
  const cmd = master ? 'perform.master' : 'perform.gesture', a0 = master ? { k } : { t, k };
  const lane = !master && ((/** @type {Partial<Pattern>} */ (M.song.tracks[t].patterns[/** @type {number} */ (M.song.tracks[t].cur)] || {}).lanes) || []).some((/** @type {Lane} */ l) => l.dst === cl.P.lane);
  const label = o.label || (V.PERF.find(P => P.k === k) || {}).name || k, dest = !master && V.destFor ? V.destFor('perform.gesture', { t, k }) : null;
  return K.bar(id, x, y, w, h, Object.assign(V.perfBarOpts(cl, { col: o.col || (master ? 'g3' : G.TRACK[t % 8]), label, lane, cmd, args: a0, dest, tip: C.tipOf(cmd, a0) }), {
    touch: true, cmds: undefined, menu: null, extra: lane ? [{ id: 'clear', label: 'CLEAR', cmd: 'perform.clearLane', args: { t, k } }] : null }));
};
const MASTERS = [['MASTER', 'OUT', 'g3'], ['RETURNA', 'RETURN A', 't3'], ['RETURNB', 'RETURN B', 't5'], ['RETURNC', 'RETURN C', 't6']];
const masterRange = (/** @type {string} */ k) => { const i = M.paramIndex ? M.paramIndex(-1, k) : -1, q = M.PARAMS && M.PARAMS[i]; return q ? { min: q.min, max: q.max, def: q.def, i } : null; };

// the patterns as chips: a tap queues one (from the next bar; stopped, it is the one you are on); more than fit: a list
LO.patternChips = (x, y, w, h) => {
  const t = U.track, tr = M.song.tracks[t], n = tr.patterns.length, q = M.trackState && M.trackState[t] ? M.trackState[t].queued : -1, blink = Math.floor(K.now() / 250) % 2 === 0;
  const ws = tr.patterns.map(p => clamp(Math.ceil(G.tw(p.name, 'small')) + 10, 28, 64));
  let cx = x, i = 0;
  for (; i < n; ++i) {
    const room = x + w - cx, last = i === n - 1;
    if (ws[i] > room - (last ? 0 : 30)) break; // (room for the … that lists the rest)
    const p = tr.patterns[i];
    LO.btn('lo.pat.' + i, cx, y, ws[i], h, { cmd: 'pattern.queue', args: { t, value: i }, label: G.fit(p.name, ws[i] - 6, 'small'), on: tr.cur === i, col: G.TRACK[t % 8], ink: 'ink', face: q === i && blink ? 'amber' : null });
    cx += ws[i] + 2;
  }
  if (i < n || !n) LO.btn('lo.pat.more', cx, y, 28, h, { cmd: 'lo.sheet', args: { kind: 'patterns' }, label: '…', icon: null, font: 'title' });
};
LO.smoothNow = () => (M.song.perform && M.song.perform.smooth) || 'STEP';

// ======================================================================= BARS
/** @param {Rect} r */
function bars(r) {
  const t = U.track, tr = M.song.tracks[t], x = r.x + 2, w = r.w - 4;
  const hh = r.h >= 200 ? 40 : 30; // (the upright screen has the room for the name large)
  LO.trackHeader(x, r.y + 1, w, hh);
  const y2 = r.y + hh + 3, sw = 56, vw = 46;
  const tw = 76; // (TRANSITION, whole)
  LO.patternChips(x, y2, w - sw - 2 - 32 - (vw + 2) - (tw + 2), 26);
  LO.btn('lo.p.remix', x + w - sw - 32 - (vw + 2) - (tw + 2), y2, tw, 26, { cmd: 'lo.view', args: { page: 'play', v: 'remix' }, label: 'TRANSITION', icon: null, tip: 'Transition pads: a pad plays the scene\'s last bars' });
  LO.btn('lo.p.moves', x + w - sw - 32 - (vw + 2), y2, vw, 26, { cmd: 'lo.view', args: { page: 'play', v: 'moves' }, label: 'MOVES', icon: null, tip: 'Move timing, recorded lanes, the master' });
  LO.btn('lo.prec', x + w - sw - 32, y2, 30, 26, { cmd: 'perform.record', label: '', col: 'rec', acc: 'rec', ink: 'white' });
  let set = clamp(U.lo.set | 0, 0, LO.SETS.length - 1), next = (set + 1) % LO.SETS.length;
  if (!LO.setOk(set)) set = 0; // (PADS on a track that is not a drum track: the first)
  if (!LO.setOk(next)) next = 0;
  LO.btn('lo.set', x + w - sw, y2, sw, 26, { cmd: 'lo.set', args: { v: next }, label: LO.SETS[set][0] + ' ›', on: false, tip: 'Now ' + LO.SETS[set][2].toLowerCase() + '. Tap for ' + LO.SETS[next][0] });
  if (LO.SETS[set][0] === 'PADS') { pads(x, y2 + 28, w, r.y + r.h - y2 - 29); return; }
  // the bars, large (a drum track has no filter of its own: the ones it has)
  const keys = LO.SETS[set][1].filter(k => V.perfCtl(t, k)), y3 = y2 + 28, bh = 26;
  keys.forEach((k, j) => LO.perfBar('lo.' + k + '.' + t, t, k, x, y3 + j * (bh + 1), w, bh, { label: (V.PERF.find(P => P.k === k) || {}).name }));
  if (!keys.length) K.label('lo.nobars', x + 4, y3 + 13, w - 8, tr.name + ' has none of these: tap ' + LO.SETS[set][0] + ' for others', 'g5', 'small');
}

// a drum track's pads (the SET PADS): two rows of four, a tap on one mutes it (dimmed while it is silent), S solos it
function pads(/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) {
  const t = U.track, tr = M.song.tracks[t], col = G.TRACK[t % 8], cs = K.cols(x, w, ['1fr', '1fr', '1fr', '1fr'], 2), rh = Math.floor((h - 2) / 2), sw = 28;
  for (let k = 0; k < 8; ++k) {
    const c = cs[k & 3], y0 = y + (k >> 2) * (rh + 2), off = V.padOff(tr, k), muted = V.padBit(tr, 'padMute', k), solo = V.padBit(tr, 'padSolo', k), bw = c[1] - sw - 2;
    LO.btn('lo.pm.' + k, c[0], y0, bw, rh, { cmd: 'pad.mute', args: { t, pad: k }, label: '', icon: null, on: false, face: off ? 'g8' : null });
    if (!off) G.fill(c[0] + 3, y0 + rh - 6, bw - 6, 3, col);
    if (muted) G.icon('mute', c[0] + bw - 15, y0 + 3, 'g4');
    K.label('lo.pm.n' + k, c[0] + 3, y0 + rh / 2 - 2, bw - (muted ? 19 : 6), LO.short(V.padShort(tr, k), bw - (muted ? 19 : 6)), off ? 'g6' : 'ink', 'small');
    LO.btn('lo.ps.' + k, c[0] + bw + 2, y0, sw, rh, { cmd: 'pad.solo', args: { t, pad: k }, label: '', col: 'amber', ink: 'ink', on: solo });
  }
}

// ======================================================================= TRANSITION (REMIX in the code)

LO.opts['remix.len'] = () => ['1/4 BAR', '1/2 BAR', '1 BAR', '2 BARS', '4 BARS', '8 BARS'];
LO.opts['remix.target'] = () => ['MASTER'].concat(M.song.tracks.map(t => t.name));
LO.opts['remix.slice'] = () => ['SHRINK', '1/4', '1/8', '1/16', '1/32'];
LO.opts['remix.edit'] = () => M.REMIX_EDITS;
/** @param {Rect} r @param {LoPage} p */
function remix(r, p) {
  const b = LO.header(r, p), R = U.perform.remix, modes = remixModes();
  // (three pads a row where each holds its picture and DOUBLE TIME beside it; two on a narrow screen)
  const per = r.w >= LO.PAIR_W ? 3 : 2;
  const pads = /** @type {LoRow[]} */ ([]); for (let i = 0; i < modes.length; i += per) pads.push({ row: /** @type {LoCell[]} */ (modes.slice(i, i + per).map(m => ({ btn: { cmd: 'remix.pad', args: { mode: m }, label: m, icon: C.iconOf('remix.pad', {mode:m}), iconSize: 16, on: R.mode === m, col: 'amber', ink: 'ink',
    hold: R.hold ? (/** @type {boolean} */ on) => C.exec('remix.pad', { mode: m, on }) : null, click: R.hold ? null : () => C.exec('remix.pad', { mode: m }) } }))).concat(Array(per - Math.min(per, modes.length - i)).fill(null).map(() => ({ draw() {} }))) });
  const now = A.performParts.rxState(); // (armed: when it starts; running: how much is left)
  LO.form('lo.rx', b, pads.concat([
    { text: R.mode && now.text ? R.mode + ' · ' + now.text : R.hold ? 'A PAD PLAYS WHILE HELD' : 'A PAD PLAYS THE SCENE\'S LAST BARS', col: now.armed ? 'rec' : 'g4' },
    { row: [{ pick: 'remix.len', label: 'LENGTH' }, { pick: 'remix.target', label: 'ON' }] },
    { row: [{ btn: { cmd: 'remix.hold', args: { v: 0 }, col: 'select' } }, { btn: { cmd: 'remix.hold', args: { v: 1 }, col: 'select' } }] },
    { bar: 'remix.mix', label: 'MIX', col: 'rec', o: { min: 0, max: 100, def: 100 } },
    { row: [{ pick: 'remix.slice', label: 'SLICE' }, { pick: 'remix.edit', label: 'EDIT' }] },
    { bar: 'remix.amount', label: 'CHOP', col: 'rec', o: { min: 0, max: 100, def: 50 } },
    { row: [{ num: 'remix.seed', label: 'SEED', o: { min: 1, max: 999, def: 1 } }, { w: 60, btn: { cmd: 'remix.dice', label: '', icon: 'dice' } }] },
  ]));
}
// the TRANSITION's modes, as the command knows them
const remixModes = () => { const out = /** @type {string[]} */ ([]); const c = /** @type {CommandSpec} */ (C.get('remix.pad')), ctx = C.ctx(); M.REMIX_MODES.forEach(m => { if (!c.when || c.when(ctx, { mode: m })) out.push(m); }); return out; };

// ======================================================================= MOVES
/** @param {Rect} r @param {LoPage} p */
function moves(r, p) {
  const b = LO.header(r, p), t = U.track, tr = M.song.tracks[t], pat = tr.patterns[/** @type {number} */ (tr.cur)] || { lanes: [] };
  const sm = D.SMOOTH.map((n, v) => ({ btn: { cmd: 'perform.smooth', args: { v }, label: (D.SMOOTH_SHORT || D.SMOOTH)[v], col: 'amber', ink: 'ink' } }));
  const lanes = V.PERF.filter(P => pat.lanes.some((/** @type {Lane} */ l) => l.dst === P.lane));
  LO.form('lo.mv', b, [
    { row: [{ btn: { cmd: 'perform.record', col: 'rec', acc: 'rec', ink: 'white', icon: 'rec' } }, { btn: { cmd: 'perform.stop', icon: 'stop' } }] },
    { row: [0, 1, 2].map(v => ({ btn: { cmd: 'perform.play', args: { v }, col: 'select' } })) },
    { head: 'SMOOTH' },
    { row: sm.slice(0, 4) }, { row: sm.slice(4, 8) },
    { row: [{ btn: { cmd: 'perform.hold', args: { v: 0 }, col: 'select' } }, { btn: { cmd: 'perform.hold', args: { v: 1 }, col: 'select' } }] },
    { head: tr.name + ' · ' + pat.name + ': LANES RECORDED' },
    lanes.length ? null : { text: 'NONE', col: 'g5' },
    ...lanes.map(P => ({ row: [{ label: P.name }, { w: 90, btn: { cmd: 'perform.clearLane', args: { t, k: P.k }, label: 'CLEAR', icon: 'del' } }] })),
    lanes.length ? { btn: { cmd: 'perform.clearTrack', args: { t }, icon: 'trash' } } : null,
    { head: 'THE MASTER' },
    ...MASTERS.filter(([k]) => masterRange(k)).map(([k, n, col]) => ({ draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => LO.perfBar('lo.mv.m.' + k, -1, k, x, y, w, h, { master: true, label: n, col }) })),
  ]);
}

LO.add({ key: 'play', name: 'PLAY', icon: 'pPerform', tab: 'play', hi: 'arrange',
  covers: ['lo.track', 'track.mute', 'track.solo', 'track.select', 'track.add', 'track.addPreset', 'pattern.queue', 'pattern.new', 'pattern.dup', 'pattern.clear', 'pattern.delete', 'cell.newNotes'],
  views: [{ key: 'bars', name: 'BARS', covers: ['lo.set', 'perform.gesture', 'perform.record', 'pad.mute', 'pad.solo'] }, { key: 'remix', name: 'TRANSITION', covers: ['remix.*'] },
    { key: 'moves', name: 'MOVES', covers: ['perform.play', 'perform.stop', 'perform.smooth', 'perform.hold', 'perform.clearLane', 'perform.clearTrack', 'perform.master'] }],
  draw(r, p) { const v = LO.viewOf('play'); if (v === 'remix') remix(r, p); else if (v === 'moves') moves(r, p); else bars(r); } });
})();
