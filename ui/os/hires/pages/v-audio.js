// STELLATE 88 page: AUDIO (docs/STELLATE88.md section 44). An AUDIO track's clips on the song's bars (a click chooses
// one, a drag moves it by the beat, a drop on another splices the two; an edge dragged in cuts it), the chosen clip's take as a waveform (a drag selects frames), the destructive
// editor's tools on the selection (each makes a new take: UNDO is the song's), an effect of the track rendered in, the
// clip's own settings, the recorder (counted in, punched in and out on the bars) and the takes the machine holds.
// A track of another kind shows how to make it an AUDIO track. Defines the audio.* commands.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, G = window.S88G, K = window.S88K, D = window.S88D, L = window.S88L, V = window.S88V, U = V.U, C = window.S88C, O = window.S88Ops, E = window.S88Edits;
const clamp = Host.clamp;
const { RATE, TOOLS, FX_SRC, st, takeOf, fmtStep, fmtSecs, CLIPF, peaksOf } = window.S88App.audioParts; // (os/app/audio.js)
/** @type {{ k: number, x: number } | null} the blade dragged in from a clip's edge, where it is */
let blade = null;
/** the clip (not k) that clip k dropped at step AT would land on, or -1 */
const landsOn = (/** @type {AudioClip[]} */ cls, /** @type {number} */ k, /** @type {number} */ at, /** @type {number} */ bpm) => {
  const len = V.clipSteps(cls[k], bpm); return cls.findIndex((r, j) => j !== k && at < (r.at || 0) + V.clipSteps(r, bpm) && (r.at || 0) < at + len); };
V.add({ key: 'audio', name: 'AUDIO', icon: 'mAUDIO', parent: 'sample', tip: 'Clips of recorded audio on the bars: record, import, edit', draw });

/** @param {number} x @param {number} y @param {number} w @param {number} h @param {number} id @param {number} from @param {number} to @param {Colour} col */
function wave(x, y, w, h, id, from, to, col) {
  const cols = Math.max(1, Math.floor(w)), d = peaksOf(id, from, to, cols); G.fill(x, y + h / 2, w, 1, 'wellLine2');
  if (!d) return;
  for (let i = 0; i < cols && i * 2 + 1 < d.length; ++i) { const lo = d[i * 2], hi = d[i * 2 + 1]; G.fill(x + i, Math.round(y + h / 2 - hi * (h / 2 - 2)), 1, Math.max(1, Math.round((hi - lo) * (h / 2 - 2))), col); }
}
V.audioWave = wave;

/** @param {Rect} r */
function draw(r) {
  const s = M.song, c = C.ctx(), tr = c.tr, a = st();
  const b = V.header(r, 'AUDIO', 'mAUDIO', G.tc(U.track, 'd'));
  const hx = r.x + 140, hy = r.y + 4;
  K.button('au.import', r.x + r.w - 196, hy, 92, 18, { cmd: 'audio.import' });
  K.button('au.sample', r.x + r.w - 294, hy, 92, 18, { cmd: 'audio.sample' }); // (THE TAPE STUDIO: the instrument chosen on SAMPLE, as a take)
  K.button('au.mode', r.x + r.w - 98, hy, 92, 18, { cmd: 'track.mode', args: { v: 3 }, col: 'amber', ink: 'ink' });
  K.elide('au.trk', hx, hy + 9, r.w - 140 - 308, tr.name + ' · ' + D.MODE_NAME(tr.mode), 'white');
  if (tr.mode !== 4) { K.label('au.not', b.x + 10, b.y + 20, b.w - 20, 'This is a ' + D.MODE_NAME(tr.mode) + ' track. AUDIO (top right) makes it an AUDIO track: it then plays clips of recorded audio on the bars.', 'g4'); return; }
  const cls = tr.clips || []; if (a.clip >= cls.length) a.clip = Math.max(0, cls.length - 1);
  const cl = cls[a.clip], take = cl && takeOf(cl.media), x0 = b.x + 6, w0 = b.w - 12;
  // ---- the bars and the clips
  const bars = Math.max(E.songBars(s), 8, Math.ceil(Math.max(0, ...cls.map(q => (q.at || 0) + V.clipSteps(q, s.bpm || 120))) / 16) + 1), ty = b.y, th = 58, bw = w0 / bars, sx = (/** @type {number} */ st) => x0 + st / 16 * bw;
  G.well(x0, ty, w0, th, 'well');
  for (let k = 0; k <= bars; ++k) { G.fill(x0 + k * bw, ty, 1, k % 4 ? 4 : 8, 'wellLine2'); if (k % 4 === 0 && k < bars && bw * 4 > 24) K.label('au.bar' + k, x0 + k * bw + 3, ty + 8, 30, String(k + 1), 'wellDim', 'small'); }
  K.region(x0, ty, w0, th, { id: 'au.lane', under: true, cmd: 'audio.selectNone', tip: 'The track\'s clips on the song\'s bars', click: () => { if (a.sel) C.exec('audio.selectNone'); } });
  cls.forEach((q, k) => {
    const qx = sx(q.at || 0), qw = Math.max(4, V.clipSteps(q, s.bpm || 120) / 16 * bw), on = k === a.clip, t = takeOf(q.media), cy = ty + 14, ch = th - 18;
    G.fill(qx, cy, Math.min(qw, x0 + w0 - qx), ch, on ? G.TRACK[U.track % 8] : 'g8'); G.frame(qx, cy, Math.min(qw, x0 + w0 - qx), ch, on ? 'white' : 'g4');
    if (t && t.loaded !== false) wave(qx + 1, cy + 10, Math.min(qw, x0 + w0 - qx) - 2, ch - 12, q.media, q.from || 0, q.len > 0 ? (q.from || 0) + q.len : t.frames, on ? 'ink' : 'g4');
    K.elide('au.cn' + k, qx + 3, cy + 6, Math.min(qw, x0 + w0 - qx) - 6, t ? t.name + (t.loaded === false ? ' · NOT LOADED' : '') : 'NO TAKE', on ? 'ink' : 'g3', 'small');
    let dx = 0;
    const vw = Math.max(4, Math.min(qw, x0 + w0 - qx)), onto = q.dragAt != null ? landsOn(cls, k, q.dragAt, s.bpm || 120) : -1;
    K.region(qx, cy, vw, ch, { id: 'au.c' + k, cursor: 'grab', cmds: ['audio.clip', 'audio.move', 'audio.join'], float: true, tip: C.tipOf('audio.clip', { k }) + '. Drag it onto another to splice the two',
      down: mx => { dx = mx - qx; C.exec('audio.clip', { k }); }, move: mx => { q.dragAt = Math.max(0, Math.round((mx - dx - x0) / bw * 4) * 4); },
      up: () => { if (q.dragAt == null) return; const at = q.dragAt, j = landsOn(cls, k, at, s.bpm || 120); delete q.dragAt; if (at === q.at) return;
        // (THE TAPE STUDIO's splice by hand: dropped on a later clip, this one goes back against it; on an earlier, it is butted on after it)
        if (j >= 0) { const later = (cls[j].at || 0) >= (q.at || 0), args = later ? { k, j, back: 1 } : { k: j, j: k }; if (C.when('audio.join', args)) { C.exec('audio.join', args); return; } }
        C.exec('audio.move', { k, at }); } });
    if (q.dragAt != null) { G.alpha(0.5); G.fill(sx(q.dragAt), cy, Math.min(qw, 200), ch, 'amber'); G.alpha(1); if (onto >= 0) G.frame(sx(q.dragAt), cy, Math.min(qw, 200), ch, 'white'); }
    // the razor blade by hand: an edge of the clip dragged in marks where it is cut; let go, it is cut there
    const sp = t ? [q.from || 0, q.len > 0 ? (q.from || 0) + q.len : t.frames] : null;
    if (sp && (q.loops || 1) === 1 && vw > 24) for (const side of [0, 1]) {
      const ex = side ? qx + vw - 5 : qx, at = (/** @type {number} */ x) => Math.round(sp[0] + (x - qx) / qw * (sp[1] - sp[0]));
      K.region(ex, cy, 5, ch, { id: 'au.e' + side + '.' + k, cursor: 'ew', cmd: 'audio.split', args: { k }, float: true, tip: 'Drag in from the edge to cut the clip there',
        down: () => { C.exec('audio.clip', { k }); blade = { k, x: side ? qx + vw : qx }; }, move: mx => { if (blade) blade.x = clamp(mx, qx, qx + vw); },
        up: () => { const b = blade; blade = null; if (b && C.when('audio.split', { k, at: at(b.x) })) C.exec('audio.split', { k, at: at(b.x) }); } });
    }
    if (blade && blade.k === k) G.fill(Math.round(blade.x), cy - 3, 1, ch + 6, 'amber');
  });
  const T = M.transport || {}; if (V.playing() && T.mode === 'SONG') G.fill(sx(M.heardSteps()), ty, 1, th, 'white');
  // ---- the chosen clip's take
  const wy = ty + th + 8, wh = 150, n = take ? take.frames : 0;
  G.well(x0, wy, w0, wh, 'well');
  if (cl && take) {
    wave(x0, wy + 16, w0, wh - 20, cl.media, 0, n, 't3');
    const fx = (/** @type {number} */ f) => x0 + f / Math.max(1, n) * w0, f0 = cl.from || 0, f1 = cl.len > 0 ? f0 + cl.len : n;
    G.alpha(0.25); if (f0 > 0) G.fill(x0, wy, fx(f0) - x0, wh, 'black'); if (f1 < n) G.fill(fx(f1), wy, x0 + w0 - fx(f1), wh, 'black'); G.alpha(1);
    if (a.sel) { G.alpha(0.35); G.fill(fx(a.sel[0]), wy, Math.max(1, fx(a.sel[1]) - fx(a.sel[0])), wh, 'amber'); G.alpha(1); }
    K.elide('au.tn', x0 + 6, wy + 8, w0 - 12, take.name + ' · ' + fmtSecs(n) + ' · ' + M.bytesText(take.bytes) + (take.bpm ? ' · ' + Math.round(take.bpm) + ' BPM' : '') + (a.sel ? ' · SELECTED ' + fmtSecs(a.sel[1] - a.sel[0]) : ''), 'wellText', 'small');
    K.region(x0, wy, w0, wh, { id: 'au.wave', cursor: 'beam', cmd: 'audio.select', tip: 'Drag across to select. The tools work on the selection',
      down: mx => { a.drag = [mx, mx]; }, move: mx => { if (a.drag) a.drag[1] = clamp(mx, x0, x0 + w0); },
      up: () => { if (!a.drag) return; const p = a.drag.map((/** @type {number} */ v) => Math.round((v - x0) / w0 * n)); a.drag = null; if (Math.abs(p[1] - p[0]) < 2) C.exec('audio.selectNone'); else C.exec('audio.select', { from: Math.min(...p), to: Math.max(...p) }); } });
    if (a.drag) { G.alpha(0.35); G.fill(Math.min(...a.drag), wy, Math.abs(a.drag[1] - a.drag[0]), wh, 'amber'); G.alpha(1); }
  } else K.label('au.nt', x0 + 10, wy + wh / 2, w0 - 20, cl ? 'Its take is not on this machine' : 'No clips yet: RECORD, or IMPORT a file, or put a take on the track', 'wellDim');
  // ---- the tools
  const ry = wy + wh + 6, cs = K.cols(x0, w0, Array(TOOLS.length + 2).fill('1fr'), 3);
  TOOLS.forEach((/** @type {{ op: string }} */ t, /** @type {number} */ i) => K.button('au.t' + i, cs[i][0], ry, cs[i][1], 22, { cmd: 'audio.edit', args: { op: t.op }, font: 'small', icon: null }));
  K.button('au.all', cs[TOOLS.length][0], ry, cs[TOOLS.length][1], 22, { cmd: 'audio.selectAll', font: 'small' });
  K.button('au.none', cs[TOOLS.length + 1][0], ry, cs[TOOLS.length + 1][1], 22, { cmd: 'audio.selectNone', font: 'small' });
  const ey = ry + 28, ec = K.cols(x0, w0, ['1.3fr', '1.6fr', '1fr', 8, '1fr', '1fr', '1fr', 8, '1fr'], 4);
  K.field('au.gain', ec[0][0], ey, ec[0][1], 20, Object.assign(C.bind('audio.gain'), { label: 'GAIN', min: -48, max: 24, step: 0.5, fmt: (/** @type {number} */ v) => (v > 0 ? '+' : '') + v + ' DB', set: (/** @type {number} */ v) => C.exec('audio.gain', { value: v }) }));
  K.pick('au.fx', ec[1][0], ey, ec[1][1], 20, Object.assign(C.bind('audio.fx'), { label: 'EFFECT', opts: FX_SRC.map((/** @type {string} */ n2, /** @type {number} */ k) => k < 3 && (tr.inserts || [])[k] ? (k + 1) + ' ' + (tr.inserts || [])[k].type : n2), set: (/** @type {number} */ v) => C.exec('audio.fx', { value: v }) }));
  K.button('au.apply', ec[2][0], ey, ec[2][1], 20, { cmd: 'audio.effect' });
  K.button('au.trim', ec[4][0], ey, ec[4][1], 20, { cmd: 'audio.trim' });
  K.button('au.whole', ec[5][0], ey, ec[5][1], 20, { cmd: 'audio.untrim' });
  K.button('au.rm', ec[6][0], ey, ec[6][1], 20, { cmd: 'audio.remove' });
  K.button('au.cube', ec[8][0], ey, ec[8][1], 20, { cmd: 'audio.cube' }); // (the selection as a cube: section 46)
  // ---- the clip's settings
  const fy = ey + 28, fc = K.cols(x0, w0, ['1fr', '1fr', '1fr', '1fr', '1fr', 80], 6);
  if (cl) {
    /** @type {Record<string, (v: number) => string>} */
    const FM = { at: fmtStep, loops: v => v + 'X', gain: v => (v > 0 ? '+' : '') + v + ' DB', fadeIn: v => Math.round(v / RATE * 1000) + ' MS', fadeOut: v => Math.round(v / RATE * 1000) + ' MS' };
    ['at', 'loops', 'gain', 'fadeIn', 'fadeOut'].forEach((key, i) => { const f = CLIPF[key]; K.field('au.f' + key, fc[i][0], fy, fc[i][1], 20, Object.assign(C.bind('audio.value', { key }), { label: f[0], min: f[1], max: f[2], def: f[3], step: f[4], fmt: FM[key] })); });
    K.toggle('au.lock', fc[5][0], fy, fc[5][1], 20, Object.assign(C.bind('audio.value', { key: 'lock' }), { label: cl.lock === 0 ? 'FREE' : 'LOCKED', set: (/** @type {number} */ v) => C.exec('audio.value', { key: 'lock', value: v ? 1 : 0 }) }));
  }
  // ---- the recorder
  const ky = fy + 30, rec = M.audioRec || {}, kc = K.cols(x0, w0, ['1fr', '1fr', '1fr', '1fr', '1fr', '2fr'], 6);
  K.field('au.in', kc[0][0], ky, kc[0][1], 22, Object.assign(C.bind('audio.recIn'), { label: 'IN', min: 1, max: 999, set: (/** @type {number} */ v) => C.exec('audio.recIn', { value: v }) }));
  K.field('au.out', kc[1][0], ky, kc[1][1], 22, Object.assign(C.bind('audio.recOut'), { label: 'OUT', min: 0, max: 999, fmt: (/** @type {number} */ v) => v ? String(v) : 'STOP', set: (/** @type {number} */ v) => C.exec('audio.recOut', { value: v }) }));
  K.field('au.cnt', kc[2][0], ky, kc[2][1], 22, Object.assign(C.bind('audio.recCount'), { label: 'COUNT', min: 0, max: 4, set: (/** @type {number} */ v) => C.exec('audio.recCount', { value: v }) }));
  K.button('au.rec', kc[3][0], ky, kc[3][1], 22, { cmd: 'audio.record', acc: 'rec', on: rec.state > 0 && rec.track === c.t, col: 'rec' });
  K.button('au.stop', kc[4][0], ky, kc[4][1], 22, { cmd: 'audio.recStop' });
  K.meter(kc[5][0], ky + 4, kc[5][1], 6, rec.input || 0, {});
  K.elide('au.rs', kc[5][0], ky + 17, kc[5][1], ['INPUT', 'COUNTING IN', 'RECORDING ' + fmtSecs((rec.frames || 0) * RATE / Math.max(1, M.sampleRate()))][clamp(rec.state | 0, 0, 2)], rec.state === 2 ? 'rec' : 'g4', 'small');
  // ---- the takes the machine holds
  // ---- the razor blade (THE TAPE STUDIO, os/app/studios.js): the cut, the splice, its angle
  const zy = ky + 30, zc = K.cols(x0, w0, ['1fr', '1.4fr', '1fr', '3fr'], 6);
  K.button('au.cut', zc[0][0], zy, zc[0][1], 20, { cmd: 'audio.split' });
  K.button('au.join', zc[1][0], zy, zc[1][1], 20, { cmd: 'audio.join', label: 'SPLICE THE NEXT ON' });
  K.field('au.angle', zc[2][0], zy, zc[2][1], 20, Object.assign(C.bind('audio.angle'), { label: 'ANGLE', min: 0, max: 500, step: 5, fmt: (/** @type {number} */ v) => v + ' MS', set: (/** @type {number} */ v) => C.exec('audio.angle', { value: v }) }));
  const ly = zy + 28, lh = b.y + b.h - ly - 4, takes = (M.takes || []).filter(t => t.kind === 'AUDIO');
  if (lh > 24) K.list('au.takes', x0, ly, w0, lh, { n: takes.length, rowH: 18, sel: takes.findIndex(t => cl && t.id === cl.media), cmd: 'audio.place',
    draw: (k, x, y, w, h, hv, sel) => { const t = takes[k]; K.elide('au.tk' + k, x + 6, y + h / 2, w - 12, t.name + ' · ' + fmtSecs(t.frames) + ' · ' + M.bytesText(t.bytes) + (t.used ? '' : ' · NOT IN THE SONG') + (t.loaded === false && t.used ? ' · NOT LOADED: NO ROOM' : ''), sel ? 'white' : 'ink', 'small'); },
    click: k => C.exec('audio.place', { id: takes[k].id }), tip: k => C.tipOf('audio.place', { id: takes[k].id }) });
}
})();
