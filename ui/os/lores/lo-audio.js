// STELLATE 88: LO-RES AUDIO (docs/STELLATE88.md section 44; HI-RES's AUDIO). CLIPS: the track's clips a row each (a
// tap chooses one), the chosen clip's settings, the takes the machine holds (a tap puts one on the track), IMPORT, the
// track's kind. EDIT: the chosen clip's take, a finger drags across it to select; the tools; GAIN; an effect of the
// track rendered in; TRIM. RECORD: the punch in and out, the count, RECORD and STOP, the input's level.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, G = window.S88G, K = window.S88K, D = window.S88D, V = window.S88V, U = V.U, C = window.S88C, LO = /** @type {S88LoRes} */ (V.lo);
const clamp = Host.clamp;
// (an icon only where it has its two-dot drawing, LO-RES's size: the editor's tools have theirs at 12 and 16 only, so their labels stand alone)
const dots = (/** @type {string | null | undefined} */ icon) => !!icon && G.iconSizes(icon).includes(/16$/.test(icon) ? 32 : 24);
/** @type {LoBtnCell} */
const B = (cmd, args, label, icon, o) => ({ btn: Object.assign({ cmd, args, label, icon: dots(icon) ? icon : null }, o || {}) });
const takeOf = (/** @type {number} */ id) => (M.takes || []).find(x => x.id === id);
const fmtStep = (/** @type {number} */ v) => { const b = Math.floor(v / 16), q = Math.floor((v % 16) / 4); return (b + 1) + '.' + (q + 1) + (v % 4 ? '.' + (v % 4 + 1) : ''); };
LO.EXCLUDE['audio.move'] = "HI-RES's drag of a clip along the bars: LO-RES moves it with the clip's AT (audio.value)";
LO.opts['audio.fx'] = () => (V.AUDIO_FX || []).map((n, k) => { const ins = (V.tr().inserts || [])[k]; return k < 3 && ins ? (k + 1) + ' ' + ins.type : n; });
LO.opts['audio.window'] = () => V.AUDIO_WINDOWS || [];
LO.gets['audio.window'] = () => (U.audio && U.audio.window) ?? 1;
LO.gets['audio.fx'] = () => (U.audio && U.audio.fx) | 0;
const notAudio = (/** @type {Rect} */ b) => { if (V.tr().mode === 4) return false; LO.form('lo.au.not', b, [{ text: 'A ' + D.MODE_NAME(V.tr().mode) + ' TRACK. MAKE IT AN AUDIO TRACK:', col: 'g5' }, { row: [B('track.mode', { v: 3 }, 'AUDIO', 'mAUDIO', { col: 'amber', ink: 'ink' })] }]); return true; };

/** @param {Rect} r @param {LoPage} p */
function clipsView(r, p) {
  const b = LO.header(r, p); if (notAudio(b)) return;
  const tr = V.tr(), a = U.audio, cls = tr.clips || [], cl = cls[a.clip], takes = (M.takes || []).filter(t => t.kind === 'AUDIO');
  const t0 = cl && takeOf(cl.media), rate = (t0 && t0.rate) || 48000;
  const FM = { at: fmtStep, loops: (/** @type {number} */ v) => v + 'X', gain: (/** @type {number} */ v) => (v > 0 ? '+' : '') + v + ' DB', fadeIn: (/** @type {number} */ v) => Math.round(v / rate * 1000) + ' MS', fadeOut: (/** @type {number} */ v) => Math.round(v / rate * 1000) + ' MS' };
  const F = V.AUDIO_CLIPF || {};
  const num = (/** @type {'at' | 'loops' | 'gain' | 'fadeIn' | 'fadeOut'} */ key) => ({ num: 'audio.value', args: { key }, label: F[key][0], o: { min: F[key][1], max: F[key][2], def: F[key][3], step: F[key][4], fmt: FM[key] } });
  LO.form('lo.au.c', b, [
    { row: [B('audio.import', {}, 'IMPORT', 'import'), B('audio.sample', {}, 'SAMPLE', 'oSAMPLE'), B('audio.remove', {}, 'REMOVE', 'trash')] },
    { head: 'CLIPS' },
    ...cls.map((q, k) => { const t = takeOf(q.media); return { row: [B('audio.clip', { k }, fmtStep(q.at || 0) + ' ' + (t ? t.name : 'NO TAKE'), 'mAUDIO', { on: k === a.clip, col: G.TRACK[U.track % 8], ink: 'ink' })] }; }),
    cl ? { head: 'THE CLIP' } : null,
    cl ? { row: [num('at'), num('loops')] } : null,
    cl ? { row: [num('gain'), { btn: Object.assign(C.bind('audio.value', { key: 'lock' }), { cmd: 'audio.value', args: { key: 'lock', value: cl.lock === 0 ? 1 : 0 }, label: cl.lock === 0 ? 'FREE' : 'LOCKED', icon: 'link', on: cl.lock !== 0, click: () => C.exec('audio.value', { key: 'lock', value: cl.lock === 0 ? 1 : 0 }) }) }] } : null,
    cl ? { row: [num('fadeIn'), num('fadeOut')] } : null,
    { head: takes.length ? 'TAKES' : 'NO TAKES' },
    ...takes.map(t => ({ row: [B('audio.place', { id: t.id }, t.name + ' ' + V.fmtTakeLen(t.frames, t.rate), 'plus')] })),
  ]);
}

/** @param {Rect} r @param {LoPage} p */
function editView(r, p) {
  const b = LO.header(r, p); if (notAudio(b)) return;
  const tr = V.tr(), a = U.audio, cl = (tr.clips || [])[a.clip], t = cl && takeOf(cl.media), n = t ? t.frames : 0, TOOLS = V.AUDIO_TOOLS || [];
  const pairs = []; for (let i = 0; i < TOOLS.length; i += 2) pairs.push({ row: TOOLS.slice(i, i + 2).map(x => B('audio.edit', { op: x.op }, x.op, x.icon)) });
  LO.form('lo.au.e', b, [
    { h: 60, draw: (x, y, w, h) => {
      G.well(x, y, w, h, 'well');
      if (!t) { K.elide('lo.au.nt', x + 4, y + h / 2, w - 8, cl ? 'ITS TAKE IS NOT HERE' : 'NO CLIP CHOSEN', 'wellDim', 'small'); return; }
      V.audioWave(x, y + 10, w, h - 12, cl.media, 0, n, 't3');
      const fx = (/** @type {number} */ f) => x + f / Math.max(1, n) * w;
      if (a.sel) { G.alpha(0.35); G.fill(fx(a.sel[0]), y, Math.max(1, fx(a.sel[1]) - fx(a.sel[0])), h, 'amber'); G.alpha(1); }
      K.elide('lo.au.tn', x + 4, y + 6, w - 8, t.name + ' · ' + V.fmtTakeLen(n, t.rate) + (a.sel ? ' · SEL ' + V.fmtTakeLen(a.sel[1] - a.sel[0], t.rate) : ''), 'wellText', 'small');
      K.region(x, y, w, h, { id: 'lo.au.wave', cursor: 'ew', cmd: 'audio.select', tip: 'Drag across to select',
        down: mx => { a.drag = [mx, mx]; }, move: mx => { if (a.drag) a.drag[1] = clamp(mx, x, x + w); },
        up: () => { if (!a.drag) return; const q = a.drag.map(v => Math.round((v - x) / w * n)); a.drag = null; if (Math.abs(q[1] - q[0]) < 2) C.exec('audio.selectNone'); else C.exec('audio.select', { from: Math.min(...q), to: Math.max(...q) }); } });
      if (a.drag) { G.alpha(0.35); G.fill(Math.min(...a.drag), y, Math.abs(a.drag[1] - a.drag[0]), h, 'amber'); G.alpha(1); }
    } },
    { row: [B('audio.selectAll', {}, 'ALL', 'check'), B('audio.selectNone', {}, 'NONE', 'del'), B('audio.trim', {}, 'TRIM', 'ruler'), B('audio.untrim', {}, 'WHOLE', 'jump')] },
    { row: [B('audio.split', {}, 'CUT HERE', 'del'), B('audio.join', {}, 'SPLICE', 'link'), { num: 'audio.angle', label: 'ANGLE', o: { min: 0, max: 500, step: 5, fmt: (/** @type {number} */ v) => v + ' MS' } }] }, // (THE TAPE STUDIO's razor blade)
    ...pairs,
    { row: [{ num: 'audio.gain', label: 'GAIN BY', o: { min: -48, max: 24, step: 0.5, fmt: (/** @type {number} */ v) => (v > 0 ? '+' : '') + v + ' DB' } }, { pick: 'audio.fx', label: 'EFFECT' }] },
    { row: [{ num: 'audio.stretchBy', label: 'STRETCH BY', o: { min: 1.5, max: 1000, step: 0.5, fmt: (/** @type {number} */ v) => v + ' X' } }, { pick: 'audio.window', label: 'WINDOW' }] },
    { row: [B('audio.effect', {}, 'APPLY THE EFFECT', 'bake'), B('audio.cube', {}, 'CUBE', 'cube16')] },
  ]);
}

/** @param {Rect} r @param {LoPage} p */
function recordView(r, p) {
  const b = LO.header(r, p); if (notAudio(b)) return;
  const rec = M.audioRec || {};
  LO.form('lo.au.r', b, [
    { row: [{ num: 'audio.recIn', label: 'PUNCH IN', o: { min: 1, max: 999 } }, { num: 'audio.recOut', label: 'PUNCH OUT', o: { min: 0, max: 999, fmt: (/** @type {number} */ v) => v ? String(v) : 'STOP' } }] },
    { num: 'audio.recCount', label: 'COUNT IN', o: { min: 0, max: 4 } },
    { row: [B('audio.record', {}, 'RECORD', 'rec', { acc: 'rec', on: rec.state > 0, col: 'rec' }), B('audio.recStop', {}, 'STOP', 'stop')] },
    { h: 22, draw: (x, y, w, h) => { K.meter(x, y + 2, w, 6, rec.input || 0, {}); K.elide('lo.au.rs', x + 2, y + 15, w - 4, ['INPUT', 'COUNTING IN', 'RECORDING'][clamp(rec.state | 0, 0, 2)], rec.state === 2 ? 'rec' : 'g4', 'small'); } },
  ]);
}

LO.add({ key: 'audio', name: 'AUDIO', icon: 'mAUDIO', tab: 'more', hi: 'audio', tip: 'An AUDIO track: its clips, the editor, the recorder',
  views: [{ key: 'clips', name: 'CLIPS', covers: ['audio.import', 'audio.sample', 'audio.remove', 'audio.clip', 'audio.value', 'audio.place', 'track.mode'] },
    { key: 'edit', name: 'EDIT', covers: ['audio.select', 'audio.selectAll', 'audio.selectNone', 'audio.trim', 'audio.untrim', 'audio.edit', 'audio.gain', 'audio.stretchBy', 'audio.window', 'audio.fx', 'audio.effect', 'audio.cube', 'audio.split', 'audio.join', 'audio.angle'] },
    { key: 'record', name: 'RECORD', covers: ['audio.recIn', 'audio.recOut', 'audio.recCount', 'audio.record', 'audio.recStop'] }],
  draw(r, p) { const v = LO.viewOf('audio'); if (v === 'edit') editView(r, p); else if (v === 'record') recordView(r, p); else clipsView(r, p); } });
})();
