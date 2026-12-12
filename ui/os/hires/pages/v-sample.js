// STELLATE 88 page: SAMPLE. The library by category (a click on an instrument plays it: the zone nearest middle C, or
// the note last played; the arrow keys walk the list and play each), the waveform with its slices, chopping, slices
// to a kit, importing, resampling, and the tape: the last thirty seconds, always.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, G = window.S88G, K = window.S88K, D = window.S88D, L = window.S88L, P = window.S88PNG, V = window.S88V, U = V.U, C = window.S88C, O = window.S88Ops;
const clamp = Host.clamp;
const { peakOf, listNow, zoneFor, audition, CHOP_BY } = window.S88App.sampleParts; // (os/app/sample.js)
V.add({ key: 'sample', name: 'SAMPLE', icon: 'pSample', tip: 'Browse, chop, import and record samples', draw });
// where this sample is playing now (the engine's status.playPos, M.playPos[t]: [{op, kind, sample, pos, loop, rev}]): a
// line on the waveform for each voice playing it, the loop shaded; nothing while the engine does not say
/** @param {number} si @param {Sample | null | undefined} s @param {number} x @param {number} y @param {number} w @param {number} h */
V.samplePlayhead = (si, s, x, y, w, h) => {
  const all = M.playPos; if (!all || !s || !s.data) return;
  const len = s.data.length, frac = (/** @type {number} */ v) => v <= 1 ? v : v / len;
  for (const list of Array.isArray(all) ? all : []) for (const p of list || []) {
    if (!p || (p.kind && p.kind !== 'SAMPLE') || !(p.sample === si || p.sample === s.name)) continue;
    if (Array.isArray(p.loop)) { const a = frac(p.loop[0]), b = frac(p.loop[1]); G.alpha(0.18); G.fill(Math.round(x + a * w), y, Math.max(1, Math.round((b - a) * w)), h, 'glide'); G.alpha(1); }
    const f = Math.max(0, Math.min(1, frac(p.pos || 0))), px = Math.round(x + f * w); // (pos is where it reads: REV runs it backwards)
    G.fill(px, y, 1, h, 'white'); G.fill(px - 1, y, 3, 2, 'amber'); G.fill(px - 1, y + h - 2, 3, 2, 'amber');
  }
};

C.defs('sample', [
  
  
  { id: 'sample.import', args: {}, label: 'IMPORT', short: 'IMPORT', icon: 'import', tip: 'Import samples or an instrument (WAVs by note, SFZ, SoundFont), or drop them', gen: () => ({}), run: () => importWav() },
  
  
  
  { id: 'sample.next', args: {}, label: 'NEXT INSTRUMENT', icon: 'down', keys: ['down'], tip: 'Play the next instrument', gen: () => ({}), run: () => step(1) },
  { id: 'sample.prev', args: {}, label: 'PREVIOUS INSTRUMENT', icon: 'up', keys: ['up'], tip: 'Play the previous instrument', gen: () => ({}), run: () => step(-1) },
  
  
  
  
  
  
  
]);
/** @param {number} d */
function step(d) {
  const l = listNow(); if (!l.length) return;
  const i = l.findIndex((/** @type {SampleGroup} */ g) => g.group === U.sample.sel), j = clamp(i < 0 ? 0 : i + d, 0, l.length - 1);
  U.sample.sel = l[j].group; audition(l[j]);
  const sc = K.scrolls['sm.list']; if (sc) { const vis = 14; if (j < sc.v) sc.v = j; if (j >= sc.v + vis) sc.v = j - vis + 1; }
}

/** @param {Rect} r */
function draw(r) {
  const cats = D.sampleCats(), groups = D.sampleGroups();
  const c = V.header(r, 'SAMPLE', 'pSample');
  K.textField('sm.q', r.x + 140, r.y + 4, 200, 18, Object.assign(C.bind('sample.search'), { set: (/** @type {string} */ v) => C.exec('sample.search', { value: v }), allowEmpty: true, placeholder: 'search the library…', max: 24 }));
  if (U.sample.q) K.button('sm.qx', r.x + 344, r.y + 4, 22, 18, { cmd: 'sample.clearSearch', label: '' });
  K.button('sm.cube', r.x + r.w - 436, r.y + 4, 138, 18, { cmd: 'table.cube', font: 'small', on: !!(M.cubeJob && M.cubeJob.state === 1), label: M.cubeJob && M.cubeJob.state === 1 ? 'RESAMPLING ' + (M.cubeJob.done | 0) + '/32' : 'RESAMPLE TO CUBE' }); // (section 46)
  K.button('sm.audio', r.x + r.w - 294, r.y + 4, 92, 18, { cmd: 'go.audio', label: 'AUDIO', icon: 'mAUDIO' });
  K.button('sm.import', r.x + r.w - 196, r.y + 4, 92, 18, { cmd: 'sample.import' });
  K.button('sm.resample', r.x + r.w - 98, r.y + 4, 92, 18, { cmd: 'sample.resample', acc: 'rec' });
  if (typeof U.sample.cat !== 'string' || !cats.includes(U.sample.cat)) U.sample.cat = cats[0];
  const q = (U.sample.q || '').toUpperCase().trim();
  const cw = 112;
  K.list('sm.cats', c.x + 6, c.y, cw, c.h - 6, { n: cats.length, rowH: 22, sel: q ? -1 : cats.indexOf(U.sample.cat), cmd: 'sample.cat',
    draw: (k, x, y, w, h, hv, sel) => { const n = groups.filter(g => g.cat === cats[k]).length; G.icon('folder', x + 4, y + 5, sel ? 'white' : 'g4'); K.label('sm.c' + k, x + 20, y + h / 2, w - 48, cats[k], sel ? 'white' : 'ink'); K.label('sm.cn' + k, x + w - 28, y + h / 2, 24, String(n), sel ? 'white' : 'g6', 'small', 'right'); },
    click: k => C.exec('sample.cat', { cat: cats[k] }), tip: k => C.tipOf('sample.cat', { cat: cats[k] }) });
  const list = listNow();
  if (U.sample.sel == null || typeof U.sample.sel !== 'string' || !groups.some(g => g.group === U.sample.sel)) U.sample.sel = list.length ? list[0].group : null;
  const lx = c.x + 6 + cw + 6, lw = 246;
  K.list('sm.list', lx, c.y, lw, c.h - 6, { n: list.length, rowH: 30, sel: list.findIndex((/** @type {SampleGroup} */ g) => g.group === U.sample.sel), cmds: ['sample.audition', 'sample.use'],
    draw: (k, x, y, w, h, hv, sel) => { const g = list[k]; G.icon(U.sample.audition === g.group ? 'speaker' : 'oSAMPLE', x + 4, y + 9, sel ? 'white' : 'g4');
      K.elide('sm.n' + k, x + 20, y + 10, w - 26, g.group, sel ? 'white' : 'ink');
      K.elide('sm.d' + k, x + 20, y + 22, w - 26, (q ? g.cat + ' · ' : '') + (g.zones > 1 ? g.zones + ' ZONES · ' : '1 ZONE · ') + D.keyRange(g), sel ? 'white' : 'g5', 'small'); },
    click: k => C.exec('sample.audition', { group: list[k].group }), dbl: k => C.exec('sample.use', { group: list[k].group }), tip: k => C.tipOf('sample.audition', { group: list[k].group }) });
  if (!list.length) K.label('sm.empty', lx + 10, c.y + 20, lw - 20, q ? 'No matches' : U.sample.cat === 'USER' ? 'Import, or cut the tape' : 'None here', 'g5');
  const grp = groups.find(g => g.group === U.sample.sel), si = grp ? zoneFor(grp, U.sample.last || 60) : -1, s = M.samples[si], wx = lx + lw + 10, ww = c.x + c.w - 6 - wx;
  const wh = 230; G.well(wx, c.y, ww, wh, 'well'); V.sampleShown = si; // (the zone the waveform shows)
  if (s && grp) {
    const pk = peakOf(si, Math.floor(ww)); G.fill(wx, c.y + wh / 2, ww, 1, 'wellLine2');
    if (pk) for (let x = 0; x < Math.floor(ww); ++x) { const lo = pk[x * 2], hi = pk[x * 2 + 1]; G.fill(wx + x, Math.round(c.y + wh / 2 - hi * (wh / 2 - 6)), 1, Math.max(1, Math.round((hi - lo) * (wh / 2 - 6))), 't3'); }
    G.clip(wx, c.y, ww, wh);
    if (s.slices) s.slices.forEach((p, k) => { const x = wx + p / s.data.length * ww; G.fill(x, c.y, 1, wh, 'amber'); K.elide('sm.sl' + k, x + 2, c.y + 8, 20, String(k + 1), 'amber', 'small'); });
    const lp = window.S88App.sampleLoopOf(s);
    if (lp.loop >= 0) { const x = wx + lp.loop / s.data.length * ww; G.fill(x, c.y, 1, wh, 'glide');
      // (section 62) the loop shaded, its XFADE before its end in amber; a library loop the song moved (62.5) where it moved to
      const le = lp.loopEnd > lp.loop ? lp.loopEnd : s.data.length, xe = wx + le / s.data.length * ww, xo = (V.patch() || { ops: [] }).ops[V.drum() ? 0 : U.op];
      G.alpha(0.12); G.fill(x, c.y, Math.max(1, xe - x), wh, 'glide'); G.alpha(1);
      const xf = xo && xo.type === 'SAMPLE' && xo.xfade > 0 ? Math.min(le - lp.loop, lp.loop, xo.xfade / 1000 * (s.rate || 32000)) : 0;
      if (xf > 0) { G.alpha(0.3); G.fill(xe - xf / s.data.length * ww, c.y, Math.max(1, xf / s.data.length * ww), wh, 'amber'); G.alpha(1); } }
    if (U.sample.loopsOf === si) (U.sample.loops || []).forEach((/** @type {{ start: number, end: number }} */ q, k) => { const on = k === (U.sample.loopAt | 0);
      for (const f of [q.start, q.end]) G.fill(wx + f / s.data.length * ww, c.y + wh - (on ? 14 : 8), 1, on ? 14 : 8, on ? 'white' : 'g6'); });
    V.samplePlayhead(si, s, wx, c.y, ww, wh);
    G.unclip();
    K.elide('sm.t', wx + 8, c.y + 12, ww - 16, grp.group + ' · ' + grp.zones + (grp.zones > 1 ? ' ZONES' : ' ZONE') + ' · ' + D.keyRange(grp), 'wellText', 'ui');
    K.elide('sm.t2', wx + 8, c.y + 26, ww - 16, s.name + ' · ROOT ' + M.noteName(s.root || 60) + ' · ' + (s.rate || 32000) + ' HZ · ' + (s.data.length / (s.rate || 32000)).toFixed(2) + ' S', 'wellDim', 'small');
  }
  K.region(wx, c.y, ww, wh, { id: 'sm.wave', cmd: 'sample.audition', tip: 'Click to listen. Amber lines mark slices', click: () => grp && C.exec('sample.audition', { group: grp.group }) });
  const ay = c.y + wh + 10, ac = K.cols(wx, ww, ['3fr', '2fr', '2fr'], 4);
  K.button('sm.use', ac[0][0], ay, ac[0][1], 24, { cmd: 'sample.use', args: {}, primary: true });
  K.button('sm.play', ac[1][0], ay, ac[1][1], 24, { cmd: 'sample.play' });
  // ROOT: the key the operator (or pad) plays the sample at its own pitch, shown on the keyboard
  const top = V.patch(), tk = V.drum() ? 0 : U.op, top2 = top && top.ops && top.ops[tk];
  if (top2 && top2.type === 'SAMPLE') K.field('sm.root', ac[2][0], ay + 3, ac[2][1], 18, Object.assign(C.bind('op.value', { k: tk, key: 'root' }), { label: 'ROOT', get: () => V.sampleRoot(top2), fmt: M.noteName, def: -1, min: -1, max: 127 }));
  const by = ay + 30, bc = K.cols(wx, ww, ['2.2fr', '1.2fr', '1.4fr', '1.4fr'], 4);
  K.pick('sm.chopBy', bc[0][0], by, bc[0][1], 24, Object.assign(C.bind('sample.chopBy'), { label: 'CHOP BY', opts: CHOP_BY.map((/** @type {{ id: string }} */ x) => x.id), set: (/** @type {number} */ i) => C.exec('sample.chopBy', { value: i }), cols: 2 }));
  K.button('sm.chop', bc[1][0], by, bc[1][1], 24, { cmd: 'sample.chop', args: {} });
  K.button('sm.keys', bc[2][0], by, bc[2][1], 24, { cmd: 'sample.toKeys' });
  K.button('sm.kit', bc[3][0], by, bc[3][1], 24, { cmd: 'sample.toKit' });
  // (section 62) the vintage path: an ERA at once, or INTERP, CODEC and XFADE apart; the loop finder
  const VT = window.S88App.VINTAGE, vy = by + 30, vc = K.cols(wx, ww, ['1.6fr', '1.2fr', '1.2fr', '1fr'], 4);
  K.pick('sm.era', vc[0][0], vy, vc[0][1], 24, Object.assign(C.bind('sample.era'), { label: 'ERA', opts: VT.ERAS.map((/** @type {{ id: string, tip: string }} */ x) => ({ label: x.id, tip: x.tip })), set: (/** @type {number} */ i) => C.exec('sample.era', { value: i }) }));
  K.pick('sm.interp', vc[1][0], vy, vc[1][1], 24, Object.assign(C.bind('sample.interp'), { label: 'INTERP', opts: VT.INTERPS.map((/** @type {{ id: string, tip: string }} */ x) => ({ label: x.id, tip: x.tip })), set: (/** @type {number} */ i) => C.exec('sample.interp', { value: i }) }));
  K.pick('sm.codec', vc[2][0], vy, vc[2][1], 24, Object.assign(C.bind('sample.codec'), { label: 'CODEC', opts: VT.CODECS.map((/** @type {{ id: string, tip: string }} */ x) => ({ label: x.id, tip: x.tip })), set: (/** @type {number} */ i) => C.exec('sample.codec', { value: i }) }));
  if (top2 && top2.type === 'SAMPLE') K.field('sm.xfade', vc[3][0], vy + 3, vc[3][1], 18, Object.assign(C.bind('op.value', { k: tk, key: 'xfade' }), { label: 'XFADE', get: () => top2.xfade || 0, fmt: C.fmt.ms, def: 0, min: 0, max: 1000 }));
  const ly = vy + 30, lc = K.cols(wx, ww, ['1fr', '1fr', '1.6fr'], 4);
  K.button('sm.loopFind', lc[0][0], ly, lc[0][1], 24, { cmd: 'sample.loopFind' });
  K.button('sm.loopNext', lc[1][0], ly, lc[1][1], 24, { cmd: 'sample.loopNext' });
  // (62.5) the ERA an imported sample takes as it goes on
  K.pick('sm.impEra', lc[2][0], ly, lc[2][1], 24, Object.assign(C.bind('sample.importEra'), { label: 'IMPORT ERA', opts: [{ label: 'NONE', tip: 'Imports go on as they are' }].concat(VT.ERAS.map((/** @type {{ id: string }} */ x) => ({ label: x.id, tip: 'Imports go on as ' + x.id }))), set: (/** @type {number} */ i) => C.exec('sample.importEra', { value: i }) }));
  tape(wx, c.y + c.h - 50, ww, 44);
  const uy = ly + 34, uh = c.y + c.h - 60 - uy;
  if (uh > 40) { G.fill(wx, uy, ww, uh, 'g12'); G.frame(wx, uy, ww, uh, 'g6'); K.label('sm.ul', wx + 8, uy + 10, ww - 16, 'ON THIS TRACK', 'g4', 'small');
    const pts = V.drum() ? (V.tr().kit || []) : [V.tr().patch];
    let yy = uy + 22; pts.forEach((p, k) => p && p.ops.forEach((/** @type {Operator} */ o, /** @type {number} */ j) => { if (o.type !== 'SAMPLE' || yy > uy + uh - 12) return; K.elide('sm.u' + k + j, wx + 8, yy, ww - 16, (V.drum() ? 'PAD ' + (k + 1) + ' ' + p.name : p.name) + ' · ' + 'ABCD'[j] + ' · ' + D.sampleLabel(o) + ' · ROOT ' + M.noteName(V.sampleRoot(o)) + ((o.slices || []).length && o.slice !== -1 ? ' · ' + o.slices.length + ' SLICES' + (o.slice === -2 ? ' BY KEY' : '') : ''), 'ink'); yy += 14; })); }
}
// IMPORT: one file or several (an instrument: WAVs named by note, an SFZ with its samples, a SoundFont), the way a
// drop takes them (ui/os/shell/drop.js); a platform without importFiles picks one
async function importWav() {
  const exts = ['wav', 'aif', 'aiff', 'mp3', 'flac', 'sf2', 'sfz'];
  let fs = await L.api('importFiles', exts);
  if (!Array.isArray(fs)) { const f = await L.api('importFile', exts); fs = f && f.base64 ? [f] : null; }
  if (!fs || !fs.length) return null;
  if (!M.importSample) { Host.say('Importing is not available here'); return null; }
  await V.openFiles(fs.filter((/** @type {{ name: string, base64?: string } | null} */ f) => f && f.base64).map((/** @type {{ name: string, base64: string }} */ f) => ({ name: f.name, bytes: P.fromB64(f.base64) })));
  return null;
}
/** @param {number} x @param {number} y @param {number} w @param {number} h */
function tape(x, y, w, h) {
  G.fill(x, y, w, h, 'g2'); G.frame(x, y, w, h, 'black');
  K.label('sm.tape', x + 8, y + 10, w - 16, 'TAPE · LAST 30 S', 'g11', 'small');
  const tx = x + 6, tw = w - 12, ty = y + 18, th = h - 22;
  G.fill(tx, ty, tw, th, 'black');
  const env = M.tapeEnvelope ? M.tapeEnvelope(Math.floor(tw)) : null;
  if (env) for (let i = 0; i < env.length; ++i) { const hh = Math.min(th / 2, env[i] * th); if (hh > 0.3) G.fill(tx + i, Math.round(ty + th / 2 - hh), 1, Math.max(1, Math.round(hh * 2)), 't3'); }
  for (let sec = 0; sec <= 30; sec += 5) G.fill(tx + tw - sec / 30 * tw, ty, 1, 3, 'g6');
  const sel = U.tapeSel;
  if (sel) { const a = Math.min(sel[0], sel[1]), b = Math.max(sel[0], sel[1]); G.alpha(0.4); G.fill(a, ty, Math.max(1, b - a), th, 'amber'); G.alpha(1); }
  K.region(tx, ty, tw, th, { id: 'sm.tapeg', cursor: 'cross', cmd: 'tape.grab', tip: C.tipOf('tape.grab'),
    down: mx => { U.tapeSel = [mx, mx]; }, move: mx => { if (U.tapeSel) U.tapeSel[1] = clamp(mx, tx, tx + tw); },
    up: () => { if (!U.tapeSel) return; const a = Math.min(...U.tapeSel), b = Math.max(...U.tapeSel); U.tapeSel = null; if (b - a < 2) return; C.exec('tape.grab', { back: (tx + tw - a) / tw * 30, len: (b - a) / tw * 30 }); } });
}
})();
