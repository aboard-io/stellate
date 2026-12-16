// STELLATE 88: LO-RES's VOICE operator (spec 13.6, 13.7, 21), no page of its own: SOUND has three more views for a
// VOICE operator's choir director (its OPERATOR view links to them): CHOIR (what it sings, the words being NOTES's;
// the singers and their engines, how they sing together), SINGER (the throat and the pitch as bars) and VOWEL (the
// vowel square by touch, its pull and its path), THROAT (the tract as it sings, or the cube and the singer in it).
(function () {
'use strict';
const M = window.S88, K = window.S88K, D = window.S88D, V = window.S88V, C = window.S88C, LO = /** @type {S88LoRes} */ (V.lo);
const ENG_SHORT = ['K', 'T', 'F', 'C', 'M'];
/** @returns {Partial<Operator>} */
const voiceOp = () => (V.patch().ops || [])[window.S88App.voiceK()] || {};
LO.opts['voice.singerEngine'] = () => ['RESON', 'TUBE', 'FOF', 'CUBE', 'VOX-ML', 'SUNG'];
LO.gets['voice.singerEngine'] = a => { const o = voiceOp(), e = (o.seng || [])[a.s | 0]; return e != null && e >= 0 ? e : o.engine | 0; };
LO.opts['voice.wave'] = () => D.tableSets(M.song).map(s => s.name);
LO.gets['voice.wave'] = () => Math.max(0, D.tableSets(M.song).findIndex(s => s.name === voiceOp().table));
LO.opts['voice.pathLoop'] = () => ['ONCE', 'LOOP', 'BACK AND FORTH'];
LO.gets['voice.pathLoop'] = () => /** @type {number} */ ((voiceOp().morph || {}).loop) | 0;
// (the vowel square's path: a VOICE operator, a point aimed, then its legs and its switches)
const MAKE = /** @type {any[]} */ ([['op.kind', { type: 'VOICE' }]]), AIM = MAKE.concat([['voice.aim', {}]]), PATH = AIM.concat([['voice.aimPoint', {}]]);
LO.PATHS = LO.PATHS || {};
LO.PATHS['voice.aimPoint'] = AIM;
['voice.leg', 'voice.pathOn', 'voice.pathClear', 'voice.pathLoop'].forEach(id => { LO.PATHS[id] = PATH; });
LO.EXCLUDE = LO.EXCLUDE || {};
LO.EXCLUDE['voice.wide'] = 'LO-RES shows an operator a page at a time: a VOICE operator is always whole there';
LO.EXCLUDE['voice.values'] = "HI-RES's THE SINGER turned to THE VOICE: LO-RES has THE VOICE as a view of its own";

// SOUND's views of a VOICE operator (lo-sound.js reads them: LO.VOICE_VIEWS before it adds the page)
const LYRIC = /** @type {any[]} */ (['voice.say']);
LO.VOICE_VIEWS = [
  { key: 'choir', name: 'CHOIR', linked: true, parent: 'op', covers: LYRIC.concat(['voice.singers', 'voice.harmony', 'voice.engine', 'voice.singerEngine', 'voice.just', 'voice.scatter', 'voice.spread', 'voice.blend', 'voice.stage', 'voice.inhale', 'voice.shape', 'voice.diction', 'voice.cons', 'voice.legato']) },
  { key: 'singer', name: 'SINGER', linked: true, parent: 'op', covers: ['voice.type', 'voice.style', 'voice.glottis', 'voice.wave', 'voice.wavePos', 'voice.len', 'voice.rd', 'voice.effort', 'voice.ring', 'voice.open', 'voice.tongue', 'voice.nasal', 'voice.breath', 'voice.growl', 'voice.fry',
    'voice.vib', 'voice.rate', 'voice.coarse', 'voice.fine', 'voice.vibRate', 'voice.vibReg', 'voice.scoop', 'voice.overshoot', 'voice.whistle', 'voice.wharm'] },
  { key: 'vowel', name: 'VOWEL', linked: true, parent: 'op', covers: ['voice.square', 'voice.aimPoint', 'voice.pull', 'voice.vowel', 'voice.aim', 'voice.pathOn', 'voice.pathClear', 'voice.pathLoop', 'voice.leg'] },
  { key: 'throat', name: 'THROAT', linked: true, parent: 'op', covers: ['voice.show'] }, // (14.4, 47.3: the tract as it sings, the cube and the singer in it, the square: HI-RES's three tabs)
  // THE VOICE: the voice's own values (HI-RES's THE SINGER turned over), the VOICES list and SAVE
  { key: 'own', name: 'THE VOICE', linked: true, parent: 'op', covers: ['voice.keep'].concat(window.S88App.VOICE_FIELDS.map(k => 'voice.own.' + k)) },
];
// the VOICES list: the factory's and yours (the HI-RES menu's items, a row each)
LO.SHEETS.voices = () => ({ title: 'VOICES', items: /** @type {LoItem[]} */ (window.S88App.voiceItems().map(it => it.sep ? (it.label ? { head: it.label } : null) : it.cmd === 'voice.keep' ? { label: 'SAVE THIS VOICE…', icon: 'save', cmd: 'voice.keep' } : { label: /** @type {CommandArgs} */ (it.args).name, cmd: it.cmd, args: it.args }).filter(Boolean)) });
// (the rest: a VOICE operator chosen first, so OPERATOR links to the three views)
['voice.wave', 'voice.wavePos'].forEach(id => { LO.PATHS[id] = MAKE.concat([['voice.glottis', { value: 1 }]]); }); // (a wavetable glottis)
LO.VOICE_VIEWS.forEach(vw => vw.covers.forEach(id => { if (id.startsWith('voice.') && !LO.PATHS[id]) LO.PATHS[id] = MAKE; }));
LO.voiceView = (r, p, v) => {
  if (!LO.VOICE_VIEWS.some(x => x.key === v)) return false;
  const b = LO.header(r, p), pt = V.patch(), k = window.S88App.voiceK(), o = pt.ops[k] || {}, tr = V.tr(), /** @type {LoRows} */ rows = [];
  if (k < 0) { // no singer yet: an operator made one (the first empty, else the one chosen)
    const free = Math.max(0, (pt.ops || []).findIndex(q => !q || (q.type || 'OFF') === 'OFF')), kk = (pt.ops || []).some(q => !q || (q.type || 'OFF') === 'OFF') ? free : (V.U || {}).op | 0;
    rows.push({ text: 'NO SINGER IN THIS SOUND', col: 'g4' });
    rows.push({ btn: { cmd: 'op.kind', args: { k: kk, type: 'VOICE' }, label: 'MAKE ' + 'ABCD'[kk] + ' A VOICE', icon: 'oVOICE' } });
  } else if (v === 'choir') {
    const words = V.W ? V.W.summary(tr) : ''; // (the words are NOTES's: what it sings, and SAY IT)
    rows.push({ row: [{ label: words ? '“' + words + '”' : 'NO WORDS YET', col: words ? 'ink' : 'g5', w: '3fr' }, { btn: { cmd: 'voice.say', label: 'SAY IT', icon: 'speaker' } }] });
    rows.push({ row: [{ num: 'voice.singers', label: 'SINGERS' }, { pick: 'voice.harmony', label: 'SING' }], h: 34 });
    rows.push({ pick: 'voice.engine', label: 'ENGINE' });
    rows.push({ row: [0, 1, 2, 3].map(s => s < (o.choir || 1) ? { pick: 'voice.singerEngine', args: { s }, label: String(s + 1), fmt: (/** @type {number} */ q) => ENG_SHORT[q] } : { label: '' }) });
    rows.push({ head: 'TOGETHER' });
    ['voice.just', 'voice.scatter', 'voice.spread', 'voice.blend', 'voice.stage', 'voice.inhale', 'voice.shape', 'voice.diction', 'voice.cons', 'voice.legato'].forEach(cmd => rows.push({ bar: cmd, col: 'select' }));
  } else if (v === 'own') {
    rows.push({ row: [{ btn: { cmd: 'lo.sheet', args: { kind: 'voices' }, label: 'VOICES', icon: 'star' } }, { btn: { cmd: 'voice.keep', label: 'SAVE', icon: 'save' } }] });
    window.S88App.VOICE_FIELDS.forEach(k => rows.push({ bar: 'voice.own.' + k, col: 'select' }));
  } else if (v === 'throat') {
    // the picture the height of the page (nothing to scroll), HI-RES's three tabs a column beside it
    const h = Math.max(84, b.h - LO.GAP), bw = 72, show = (/** @type {number} */ (V.U.voiceThroat) | 0);
    rows.push({ h, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w) => { const pw = w - bw - LO.GAP, bh = Math.min(LO.ROW + 8, Math.floor((h - 2 * LO.GAP) / 3));
      [1, 2, 0].forEach((sv, i) => LO.btn('lo.vc.show' + sv, x + pw + LO.GAP, y + i * (bh + LO.GAP), bw, bh, { cmd: 'voice.show', args: { v: sv }, label: ['SQUARE', 'THROAT', 'CUBE'][sv], icon: null, col: 'select' }));
      if (show === 1) V.tractView('lo.vc.tract', x, y, pw, h);
      else if (show === 2) V.cubeView('lo.vc.cube', x, y, pw, h, { touch: LO.MIN });
      else { const side = Math.min(pw, h); V.vowelSquare('lo.vc.sq', x + (pw - side) / 2, y, side, { legs: false }); } } });
  } else if (v === 'singer') {
    rows.push({ row: [{ pick: 'voice.type', label: 'VOICE' }, { pick: 'voice.style', label: 'STYLE' }] }, { row: [{ pick: 'voice.glottis', label: 'GLOTTIS' }] });
    if ((o.glottis | 0) === 1) rows.push({ row: [{ pick: 'voice.wave', label: 'WAVE' }, { bar: 'voice.wavePos', col: 'select' }] });
    ['voice.len', 'voice.rd', 'voice.effort', 'voice.ring', 'voice.open', 'voice.tongue', 'voice.nasal', 'voice.breath', 'voice.growl', 'voice.fry'].forEach(cmd => rows.push({ bar: cmd, col: 'select' }));
    rows.push({ head: 'THE PITCH' });
    ['voice.coarse', 'voice.fine', 'voice.vib', 'voice.rate', 'voice.vibRate', 'voice.vibReg', 'voice.scoop', 'voice.overshoot', 'voice.whistle', 'voice.wharm'].forEach(cmd => rows.push({ bar: cmd, col: 'select' }));
  } else {
    const side = 112;
    rows.push({ h: side, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w) => V.vowelSquare('lo.vc.sq', x + (w - side) / 2, y, side, { legs: false }) });
    rows.push({ row: [{ btn: { cmd: 'voice.aim', label: 'AIM' } }, { btn: { cmd: 'voice.pathOn', label: 'ON' } }, { btn: { cmd: 'voice.pathClear', label: 'CLEAR' } }] });
    rows.push({ bar: 'voice.pull', col: 'select' });
    rows.push({ bar: 'voice.vowel', col: 'select' });
    rows.push({ pick: 'voice.pathLoop', label: 'AT THE END' });
    const st = (o.morph && o.morph.stages && o.morph.stages.every(q => q.x != null || q.y != null) && o.morph.stages) || [];
    st.forEach((s, j) => rows.push({ row: [{ label: 'LEG ' + (j + 1) + '  ' + K.ms(s.time || 400) }, { btn: { cmd: 'voice.leg', args: { k: j, steps: -4 }, label: 'SHORTER' } }, { btn: { cmd: 'voice.leg', args: { k: j, steps: 4 }, label: 'LONGER' } }] }));
  }
  LO.form('lo.vc.' + v, b, rows.concat(k >= 0 ? LO.audRows() : []));
  return true;
};
})();
