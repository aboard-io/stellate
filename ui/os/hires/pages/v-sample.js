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
  const cubing = !!(M.cubeJob && M.cubeJob.state === 1);
  const c = V.header(r, 'SAMPLE', 'pSample', { actions: [
    { id: 'sm.cube', cmd: 'table.cube', font: 'small', on: cubing, label: cubing ? 'RESAMPLING ' + (M.cubeJob.done | 0) + '/32' : 'RESAMPLE TO CUBE' }, // (section 46)
    { id: 'sm.audio', cmd: 'go.audio', label: 'AUDIO', icon: 'mAUDIO' },
    { id: 'sm.import', cmd: 'sample.import', label: 'IMPORT' },
    { id: 'sm.resample', cmd: 'sample.resample', label: 'RESAMPLE', acc: 'rec' }] });
  if (typeof U.sample.cat !== 'string' || !cats.includes(U.sample.cat)) U.sample.cat = cats[0];
  const q = (U.sample.q || '').toUpperCase().trim();
  const cw = 112;
  K.list('sm.cats', c.x + 6, c.y, cw, c.h - 6, { n: cats.length, rowH: 22, sel: q ? -1 : cats.indexOf(U.sample.cat), cmd: 'sample.cat',
    draw: (k, x, y, w, h, hv, sel) => { const n = groups.filter(g => g.cat === cats[k]).length; G.icon('folder', x + 4, y + 5, sel ? 'white' : 'g4'); K.label('sm.c' + k, x + 20, y + h / 2, w - 48, cats[k], sel ? 'white' : 'ink'); K.label('sm.cn' + k, x + w - 28, y + h / 2, 24, String(n), sel ? 'white' : 'g6', 'small', 'right'); },
    click: k => C.exec('sample.cat', { cat: cats[k] }), tip: k => C.tipOf('sample.cat', { cat: cats[k] }) });
  const list = listNow();
  if (U.sample.sel == null || typeof U.sample.sel !== 'string' || !groups.some(g => g.group === U.sample.sel)) U.sample.sel = list.length ? list[0].group : null;
  const lx = c.x + 6 + cw + 6, lw = 246, qw = U.sample.q ? lw - 26 : lw;
  K.textField('sm.q', lx, c.y, qw, K.H, Object.assign(C.bind('sample.search'), { set: (/** @type {string} */ v) => C.exec('sample.search', { value: v }), allowEmpty: true, placeholder: 'search the library…', max: 24 }));
  if (U.sample.q) K.button('sm.qx', lx + lw - 22, c.y, 22, K.H, { cmd: 'sample.clearSearch', label: '' });
  K.list('sm.list', lx, c.y + K.ROW, lw, c.h - 6 - K.ROW, { n: list.length, rowH: 30, sel: list.findIndex((/** @type {SampleGroup} */ g) => g.group === U.sample.sel), cmds: ['sample.audition', 'sample.use'],
    draw: (k, x, y, w, h, hv, sel) => { const g = list[k]; G.icon(U.sample.audition === g.group ? 'speaker' : 'oSAMPLE', x + 4, y + 9, sel ? 'white' : 'g4');
      K.elide('sm.n' + k, x + 20, y + 10, w - 26, g.group, sel ? 'white' : 'ink');
      K.elide('sm.d' + k, x + 20, y + 22, w - 26, (q ? g.cat + ' · ' : '') + (g.zones > 1 ? g.zones + ' ZONES · ' : '1 ZONE · ') + D.keyRange(g), sel ? 'white' : 'g5', 'small'); },
    click: k => C.exec('sample.audition', { group: list[k].group }), dbl: k => C.exec('sample.use', { group: list[k].group }), tip: k => C.tipOf('sample.audition', { group: list[k].group }) });
  if (!list.length) K.label('sm.empty', lx + 10, c.y + K.ROW + 20, lw - 20, q ? 'No matches' : U.sample.cat === 'USER' ? 'Import, or cut the tape' : 'None here', 'g5');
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
  // what is done with it, on this track: USE, the chop, the loop; the vintage path (section 62) under MORE, set once
  // a song; then the track's SAMPLE operators, when it has any
  const top = V.patch(), tk = V.drum() ? 0 : U.op, top2 = top && top.ops && top.ops[tk], isS = !!(top2 && top2.type === 'SAMPLE');
  /** @type {string[]} */ const lines = [];
  (V.drum() ? (V.tr().kit || []) : [V.tr().patch]).forEach((p, k) => p && p.ops.forEach((/** @type {Operator} */ o, /** @type {number} */ j) => { if (o.type === 'SAMPLE') lines.push((V.drum() ? 'PAD ' + (k + 1) + ' ' + p.name : p.name) + ' · ' + 'ABCD'[j] + ' · ' + D.sampleLabel(o) + ' · ROOT ' + M.noteName(V.sampleRoot(o)) + ((o.slices || []).length && o.slice !== -1 ? ' · ' + o.slices.length + ' SLICES' + (o.slice === -2 ? ' BY KEY' : '') : '')); }));
  const more = K.isMore('sample.era'), py = c.y + wh + 8, tapeY = c.y + c.h - 50, rowsH = 28 + K.ROW * (more ? 3 : 2);
  const shown = lines.slice(0, Math.max(0, Math.floor((tapeY - 8 - py - 30 - rowsH) / 14))), ph = 30 + rowsH + shown.length * 14;
  const pr = K.panel(wx, py, ww, ph, 'ON THIS TRACK', { own: G.TRACK[U.track % 8], right: 64 });
  K.more('sample.era', wx + ww - 60, py + 2, 54, { tip: 'The vintage path: era, interpolation, codec, and the era imports take' });
  const ay = pr.y, ac = K.cols(pr.x, pr.w, ['3fr', '2fr', '2fr'], 4);
  K.button('sm.use', ac[0][0], ay, ac[0][1], 24, { cmd: 'sample.use', args: {}, primary: true });
  K.button('sm.play', ac[1][0], ay + 3, ac[1][1], K.H, { cmd: 'sample.play' });
  // ROOT: the key the operator (or pad) plays the sample at its own pitch, shown on the keyboard
  if (isS) K.field('sm.root', ac[2][0], ay + 3, ac[2][1], K.H, Object.assign(C.bind('op.value', { k: tk, key: 'root' }), { label: 'ROOT', get: () => V.sampleRoot(top2), fmt: M.noteName, def: -1, min: -1, max: 127 }));
  const by = ay + 28, bc = K.cols(pr.x, pr.w, ['2.2fr', '1.2fr', '1.4fr', '1.4fr'], 4);
  K.pick('sm.chopBy', bc[0][0], by, bc[0][1], K.H, Object.assign(C.bind('sample.chopBy'), { label: 'CHOP BY', opts: CHOP_BY.map((/** @type {{ id: string }} */ x) => x.id), set: (/** @type {number} */ i) => C.exec('sample.chopBy', { value: i }), cols: 2 }));
  K.button('sm.chop', bc[1][0], by, bc[1][1], K.H, { cmd: 'sample.chop', args: {} });
  K.button('sm.keys', bc[2][0], by, bc[2][1], K.H, { cmd: 'sample.toKeys' });
  K.button('sm.kit', bc[3][0], by, bc[3][1], K.H, { cmd: 'sample.toKit' });
  // (section 62) the loop finder, and the loop's XFADE
  const ly = by + K.ROW, lc = K.cols(pr.x, pr.w, ['1fr', '1fr', '1fr'], 4);
  K.button('sm.loopFind', lc[0][0], ly, lc[0][1], K.H, { cmd: 'sample.loopFind' });
  K.button('sm.loopNext', lc[1][0], ly, lc[1][1], K.H, { cmd: 'sample.loopNext' });
  if (isS) K.field('sm.xfade', lc[2][0], ly, lc[2][1], K.H, Object.assign(C.bind('op.value', { k: tk, key: 'xfade' }), { label: 'XFADE', get: () => top2.xfade || 0, fmt: C.fmt.ms, def: 0, min: 0, max: 1000 }));
  let yy = ly + K.ROW;
  if (more) { // an ERA at once, or INTERP and CODEC apart; (62.5) the ERA an imported sample takes as it goes on
    const VT = window.S88App.VINTAGE, vc = K.cols(pr.x, pr.w, ['1.3fr', '1.5fr', '1.2fr', '1.7fr'], 4), tips = (/** @type {{ id: string, tip: string }[]} */ l) => l.map(x => ({ label: x.id, tip: x.tip }));
    K.pick('sm.era', vc[0][0], yy, vc[0][1], K.H, Object.assign(C.bind('sample.era'), { label: 'ERA', opts: tips(VT.ERAS), set: (/** @type {number} */ i) => C.exec('sample.era', { value: i }) }));
    K.pick('sm.interp', vc[1][0], yy, vc[1][1], K.H, Object.assign(C.bind('sample.interp'), { label: 'INTERP', opts: tips(VT.INTERPS), set: (/** @type {number} */ i) => C.exec('sample.interp', { value: i }) }));
    K.pick('sm.codec', vc[2][0], yy, vc[2][1], K.H, Object.assign(C.bind('sample.codec'), { label: 'CODEC', opts: tips(VT.CODECS), set: (/** @type {number} */ i) => C.exec('sample.codec', { value: i }) }));
    K.pick('sm.impEra', vc[3][0], yy, vc[3][1], K.H, Object.assign(C.bind('sample.importEra'), { label: 'IMPORT ERA', opts: [{ label: 'NONE', tip: 'Imports go on as they are' }].concat(VT.ERAS.map((/** @type {{ id: string }} */ x) => ({ label: x.id, tip: 'Imports go on as ' + x.id }))), set: (/** @type {number} */ i) => C.exec('sample.importEra', { value: i }) }));
    yy += K.ROW;
  }
  shown.forEach((l, k) => K.elide('sm.u' + k, pr.x, yy + 5 + k * 14, pr.w, l, 'ink'));
  K.owner(null); K.panels.push({ stop: true, at: K.hits.length }); // (the tape is no panel's)
  tape(wx, tapeY, ww, 44);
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
