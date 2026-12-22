// STELLATE 88 page: SOUND. One voice of the ISD-88, made calm: the algorithm as one small picture you click to choose
// from all twelve; four operators as four simple cards (the kind as a coloured picture, its one most important
// control, its level, everything else and a short envelope); and the voice: glide and accent, the filter, the DAC.
// Every action is a command; every edit is ops on the selected track's sound (on a drum track, the selected pad's).
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, G = window.S88G, K = window.S88K, D = window.S88D, L = window.S88L, V = window.S88V, U = V.U, C = window.S88C, O = window.S88Ops, E = window.S88Edits;
const { OPN, clamp, rnd, PP, opOf, chainOk, tabOf, OPF, ENVF, f, opBind, envBind, pBind, MORPH_MODES, AXES, morphMode, tableSetOf, morphEnvOf, axisDrivers, ENV_HANDLES } = window.S88App.soundParts; // (os/app/sound.js)
V.add({ key: 'sound', name: 'SOUND', icon: 'pSound', tip: 'The track\'s sound: algorithm, operators, filter', draw });

// ======================================================================= pop-overs (shared with TABLE), open in the store
Object.defineProperty(V, 'pop', { get: () => U.pop, set: v => { U.pop = v; }, configurable: true });
V.popover = (id, x, y, w, h, title, body) => {
  if (U.pop !== id) return null;
  const CR = V.CR; x = clamp(Math.round(x), CR.x + 4, CR.x + CR.w - w - 6); y = clamp(Math.round(y), CR.y + 4, CR.y + CR.h - h - 6);
  K.region(CR.x, CR.y, CR.w, CR.h, { id: 'pop.away', modal: true, cmd: 'pop.close', tip: 'Click outside to close', click: () => C.exec('pop.close') });
  const r = K.panel(x, y, w, h, title, { col: 'g2', icon: 'more16' });
  K.region(x, y, w, h, { id: 'pop.bg', tip: title });
  body(r);
  return r;
};

 
/** @param {Operator} op @returns {number[]} */
const dimsOfOp = op => { const set = tableSetOf(op); return set && V.tableLo ? V.tableLo.dimsOf(set) : [1, 1, 1]; };
/** @param {Operator} op @param {number} a @returns {string} */
const axisNameOf = (op, a) => { const set = tableSetOf(op); return set && V.tableLo ? V.tableLo.axisName(set, a) : AXES[a]; };
// the axis a new MORPH envelope moves: the cube's TIME, else its Z (a set of one row: X)
/** @param {Operator} op */
const morphAxisFor = op => { const d = dimsOfOp(op); if (d[1] < 2 && d[2] < 2) return 'X'; const i = [0, 1, 2].find(a => d[a] > 1 && axisNameOf(op, a) === 'TIME'); return AXES[i != null ? i : 2]; };
V.morph = { MODES: MORPH_MODES, AXES, mode: morphMode, envOf: morphEnvOf, axisFor: morphAxisFor, drivers: axisDrivers, axisName: axisNameOf, dims: dimsOfOp };

C.defs('sound', [
  
  
  
  
  // track sounds (section 22; the song's `sounds`): the track's other sounds, for a section to switch to
  
  
  
  
  
  
  
  
  
  
  
  // the card's two tabs (section 30): the operator's sound, or its MANGLE chain (with one, it plays the chain's notes as a layer)
  
  
  
  
  
  
  // MORPH (14.8): its mode; an envelope's depth and axis; which envelope the card's box shows
  { id: 'op.morphMode', args: { k: 'int', value: 'int' }, label: 'MORPH', noIcon: 'a choice', when: (c, a) => !!opOf(c, a.k) && opOf(c, a.k).type === 'TABLE' && a.value >= 0 && a.value < 3,
    tip: 'Moves through the table with an envelope (ENV) or along a path set on TABLE (AUTO)', get: (c, a) => morphMode(opOf(c, a.k)), gen: (c, r) => ({ k: rnd(r, 4), value: rnd(r, 3) }),
    run: (c, a) => { const op = opOf(c, a.k), v = a.value | 0; if (v === morphMode(op)) return [];
      const m = Object.assign(D.newMorph(), O.clone(op.morph || {}));
      if (v === 0) m.on = 0;
      else if (v === 2) { m.on = 1; m.mode = 'AUTO'; }
      else { const e = morphEnvOf(op); Object.assign(m, { on: 1, mode: 'ENV', env: e.env, depth: e.depth, axis: op.morph && op.morph.axis ? op.morph.axis : morphAxisFor(op) }); U.tableFace[a.k] = 1; }
      return [O.set(PP(c).concat('ops', a.k, 'morph'), m)]; } },
  
  
  
  
  
  
  
  
  
  
  
  
  // a chopped SAMPLE operator's slice (section 31): 0 WHOLE (-1), 1 BY KEY (-2), then slice 1, 2 ... (0, 1 ...)
  
  
  
]);

/** @param {Rect} r */
function draw(r) {
  const tr = V.tr(), drum = tr.mode === 3, pt = V.patch();
  // (docs/HIG.md 5) the header: the sound's name, then its actions from the right; the track's kind, set once, under MORE
  const anchor = () => { const h = K.hits.find(q => q.id === 'snd.preset') || { x: r.x + Math.floor(r.w / 3), y: r.y + 4 }; return { id: 'snd.preset', x: h.x, y: h.y + 19, w: 220 }; };
  const modeName = D.MODE_NAME(tr.mode) || 'POLY';
  const c = /** @type {any} */ (V.header(r, 'SOUND', 'pSound', { col: G.tc(U.track, 'd'), actions: [
    { id: 'snd.preset', menu: () => presetItems(drum ? { for: 'kit' } : { for: 'patch' }, null, anchor()), cmd: 'menu.soundPreset', icon: drum ? 'mDRUMS' : 'star', label: drum ? 'KITS' : 'PRESET', menuW: 220, w: 84 },
    { id: 'snd.kind', label: modeName, menu: [0, 1, 2, 3].map(v => ({ cmd: 'track.mode', args: { v }, label: 'TRACK KIND: ' + ['POLY', 'MONO', 'DRUMS', 'AUDIO'][v] })), cmd: 'menu.trackKind', w: 72, icon: D.MODE_ICON[tr.mode] || 'mPOLY' },
    { id: 'snd.init', cmd: 'sound.init', w: 60 }, { id: 'snd.save', cmd: 'sound.keep', w: 60 },
    { id: 'snd.sounds', cmd: 'menu.sounds', label: (tr.sounds || []).length ? 'SOUNDS ' + ((tr.sounds || []).length + 1) : 'SOUNDS', font: 'small', menuW: 230, w: 84,
      menu: () => /** @type {MenuItem[]} */ ([{ cmd: 'sound.add' }]).concat((tr.sounds || []).length ? [{ sep: true, label: 'TRACK SOUNDS' }] : [], ...(tr.sounds || []).map((g, i) => [{ cmd: 'sound.edit', args: { p: i + 1 } }, { cmd: 'sound.remove', args: { p: i + 1 } }])) },
  ] }));
  // how the sound looks, beside its name (docs/HIG.md 9)
  if (c.hw >= 190) { G.well(c.hx + 144, r.y + 4, 44, 18); G.waveArt(D.soundArt(pt), c.hx + 146, r.y + 6, 40, 14, 'wellText'); K.region(c.hx + 144, r.y + 4, 44, 18, { id: 'snd.look', tip: 'How this sound looks: its wave inside its envelope' }); }
  K.textField('snd.name', c.hx, r.y + 4, Math.min(140, c.hw), 18, Object.assign(C.bind('sound.name'), { max: 14, elide: true }));
  let y = c.y;
  if (tr.mode === 4) { K.label('snd.audio', c.x + 10, y + 14, c.w - 20, 'An AUDIO track plays its clips: its sound here is kept, silent. AUDIO edits the clips.', 'g4'); K.button('snd.goaudio', c.x + 10, y + 30, 120, 24, { cmd: 'go.audio', label: 'AUDIO', icon: 'mAUDIO', primary: true }); return; }
  if (drum) { // the pads, and the selected pad's sound (drum sounds only)
    const cs = K.cols(c.x + 6, c.w - 12, Array(8).fill('1fr').concat([116]), 4);
    cs.slice(0, 8).forEach(([x, w], i) => {
      const id = 'snd.pad' + i, on = U.pad === i, kit = /** @type {any[]} */ (tr.kit); // (a drum track has its kit)
      K.button(id, x, y, w, 18, { cmd: 'sound.pad', args: { pad: i }, label: '', icon: null, on, col: G.TRACK[U.track % 8], ink: 'ink' }); // (its name is the label: no icon under it)
      K.elide(id + '.n', x + 4, y + 9, w - 8, (i + 1) + ' ' + (kit[i] ? kit[i].name : ''), on && G.look === 'smooth' ? 'black' : 'ink', 'small'); // a pad's name is data: shortened to fit
    });
    const [px, pw] = cs[8];
    K.menuButton('snd.padsnd', px, y, pw, 18, { cmd: 'menu.padSound', menuW: 240, items: () => presetItems({ for: 'pad', pad: U.pad }) });
    y += 24;
  }
  // ---- the algorithms: all twelve as small diagrams across the row (the current one lit); a click chooses one
  const layers = M.opLayers ? M.opLayers(pt, tr.mode) : [];
  const A0 = D.ALGOS[pt.algo] || D.ALGOS[0], A = D.algoPlayed(A0, layers, pt), kinds = pt.ops.map(o => o.type || 'OFF');
  const sx0 = c.x + 6, sw0 = c.w - 12, gap = 3, tw = Math.floor((sw0 - gap * 11) / 12), th = 42; // (short: the operator cards below need the height)
  D.ALGOS.forEach((al, i) => {
    const tx = sx0 + i * (tw + gap), on = pt.algo === i, id = 'snd.alg' + i, hv = K.isHover(id);
    K.bevel3(tx, y, tw, th, K.isDrag(id), on ? (G.look === 'smooth' ? 'mCardHi' : 'white') : hv ? 'g13' : 'g12');
    if (on) K.selFrame(tx, y, tw, th);
    G.algoArt(on ? A : al, tx + 13, y + 4, tw - 17, th - 8, { kinds: on ? kinds : null, ink: on ? 'ink' : 'g4' }); // (the current one as it plays: a layer lifted out)
    K.label(id + '.n', tx + 2, y + 8, 12, String(i + 1), on ? 'ink' : 'g4', 'small');
    K.region(tx, y, tw, th, { id, cursor: 'finger', cmd: 'sound.algo', tip: C.tipOf('sound.algo', { value: i }), click: () => C.exec('sound.algo', { value: i }), dbl: () => C.exec('sound.algo', { value: 11 }) });
  });
  y += th + 4;
  // the current one's name; and what a note of this sound takes from the pool (section 22)
  // (with MANGLE chains: the track's own note, and each layer's note, apart)
  const lift = new Set(layers.map(l => l.op)), opCost = (/** @type {Operator} */ o) => M.patchCost({ ops: [o] });
  const cost = layers.length ? pt.ops.reduce((a, o, k) => a + (lift.has(k) ? 0 : opCost(o)), 0) : V.patchCost ? V.patchCost(pt) : 0;
  const hd = cost + (cost === 1 ? ' SLOT' : ' SLOTS') + ' A NOTE' + layers.map(l => ' · ' + OPN[l.op] + ' ' + opCost(pt.ops[l.op]) + ' A NOTE').join(''), hw = Math.ceil(G.tw(hd, 'small')) + 4;
  const offs = pt.ops.map(o => (o.type || 'OFF') === 'OFF'), oc = K.cols(c.x + 6, c.w - 12, offs.every(Boolean) ? ['1fr', '1fr', '1fr', '1fr'] : offs.map(f => f ? 46 : '1fr'), 8); // (an empty slot: its tile alone)
  const fmw = V.fmWideOp ? V.fmWideOp() : -1; // (an FM6 or FM4 operator's editor, all four wide: v-fm.js)
  const wide = fmw >= 0 ? fmw : V.voiceWideOp && V.voiceWideOp(pt) >= 0 ? V.voiceWideOp(pt) : -1; // (a VOICE operator expanded: the choir director, all four wide)
  const an = (pt.algo + 1) + ' · ' + A0.name + (layers.length ? ' · ' + layers.map(l => OPN[l.op]).join(' ') + ' LIFTED OUT' : ''), mx = sx0 + sw0 - hw - 60, aw = Math.min(Math.ceil(G.tw(an, 'ui')) + 4, mx - sx0 - 8);
  K.label('snd.algn', sx0, y + 7, aw, an, 'ink', 'ui');
  K.more('ops', mx, y, 54, { tip: 'Each operator\'s unison, sub, pitch mod, pan, velocity and envelope as numbers' }); // (docs/HIG.md 4: set once a sound)
  K.label('snd.algo.h', sx0 + sw0 - hw, y + 7, hw, hd, 'g5', 'small', 'right');
  const fc = filterCube(pt);
  pageStrip(pt, sx0 + aw + 12, y + 1, mx - 8 - (sx0 + aw + 12), wide < 0 ? oc : null, fc);
  y += 16;
  const voiceH = wide >= 0 ? 112 : 132, oh = c.y + c.h - voiceH - 8 - y; // (an operator expanded keeps the room: the filter's cube still WIRE at 112)
  if (wide >= 0) opCard(tr, pt, wide, c.x + 6, y, c.w - 12, oh, A, layers);
  else oc.forEach(([x, w], k) => opCard(tr, pt, k, x, y, w, oh, A, layers));
  voice(tr, pt, c.x + 6, c.y + c.h - voiceH, c.w - 12, voiceH, drum);
  // ---- the pop-overs, over everything
  const KC = 5; // (the kinds, five across: they fit the page)
  for (let k = 0; k < 4; ++k) {
    const [x] = oc[k], op = pt.ops[k];
    const racks = window.S88App.modularRacks ? window.S88App.modularRacks() : [], shown = D.OPTYPES.filter((/** @type {string} */ ty) => ty !== 'TABLE' && ty !== 'PD'), cols = 4, rows = Math.ceil((shown.length + (racks.length ? 3 : 2)) / cols); // (docs/CUBE.md: TABLE and PD are shapes of OSC)
    V.popover('kind' + k, x, y + 44, cols * 72 + 16, rows * 62 + 34, 'OPERATOR ' + OPN[k] + ' IS…', p => {
      // MODULAR, after the kinds: a rack built and played on this operator LIVE (os/app/modular.js), chosen next
      if (racks.length) {
        const i = shown.length + 2, tx = p.x + (i % cols) * 72, tyy = p.y + Math.floor(i / cols) * 62, h2 = K.isHover('op' + k + '.modular');
        K.bevel3(tx, tyy, 68, 58, false, h2 ? 'white' : 'g12');
        G.icon('studioEast', tx + 22, tyy + 9, 'ink', 'amber', 24);
        K.label('op' + k + '.modularl', tx + 2, tyy + 48, 64, 'MODULAR', 'ink', 'small', 'center');
        K.region(tx, tyy, 68, 58, { id: 'op' + k + '.modular', cursor: 'finger', cmd: 'pop.open', args: { id: 'modular' + k }, tip: 'Oscillators, filters and envelopes as modules, patched with cables', click: () => { U.pop = 'modular' + k; } });
      }
      { // CHIP, a kind too: the operator as a channel of an old sound chip (os/app/chip.js)
        const i = shown.length + 1, tx = p.x + (i % cols) * 72, tyy = p.y + Math.floor(i / cols) * 62, on = !!chipVoice(pt, k), h2 = K.isHover('op' + k + '.chipkind');
        K.bevel3(tx, tyy, 68, 58, false, on ? 'g13' : h2 ? 'white' : 'g12'); if (on) K.selFrame(tx, tyy, 68, 58);
        G.well(tx + 14, tyy + 8, 40, 28); G.waveArt(q => (q < 0.25 ? 1 : -1) * 0.8, tx + 16, tyy + 10, 36, 24, 'wellText');
        K.label('op' + k + '.chipkindl', tx + 2, tyy + 48, 64, 'CHIP', 'ink', 'small', 'center');
        K.region(tx, tyy, 68, 58, { id: 'op' + k + '.chipkind', cursor: 'finger', cmd: 'chip.op', tip: C.tipOf('chip.op', { k }), click: () => { C.exec('pop.close'); C.exec('chip.op', { k }); } });
      }
      { // NOISE, a kind: the OSC that plays a noise
        const i = shown.length, tx = p.x + (i % cols) * 72, tyy = p.y + Math.floor(i / cols) * 62, on = isNoise(op), h2 = K.isHover('op' + k + '.noisekind');
        K.bevel3(tx, tyy, 68, 58, false, on ? 'g13' : h2 ? 'white' : 'g12'); if (on) K.selFrame(tx, tyy, 68, 58);
        G.well(tx + 14, tyy + 8, 40, 28); G.waveArt(q => { const x = Math.sin((Math.floor(q * 41) + 1) * 12.9898) * 43758.5453; return ((x - Math.floor(x)) * 2 - 1) * 0.9; }, tx + 16, tyy + 10, 36, 24, 'wellText');
        K.label('op' + k + '.noisekindl', tx + 2, tyy + 48, 64, 'NOISE', 'ink', 'small', 'center');
        K.region(tx, tyy, 68, 58, { id: 'op' + k + '.noisekind', cursor: 'finger', cmd: 'op.kind', tip: C.tipOf('op.kind', { k, type: 'NOISE' }), click: () => C.exec('op.kind', { k, type: 'NOISE' }) });
      }
      shown.forEach((/** @type {string} */ ty, /** @type {number} */ j) => {
        const i = D.OPTYPES.indexOf(ty), tx = p.x + (j % cols) * 72, tyy = p.y + Math.floor(j / cols) * 62, on = (ty === 'OSC' ? isOsc(op) : (op.type || 'OFF') === ty) && !chipVoice(pt, k), h2 = K.isHover('op' + k + '.type' + i);
        K.bevel3(tx, tyy, 68, 58, false, on ? 'g13' : h2 ? 'white' : 'g12'); if (on) K.selFrame(tx, tyy, 68, 58);
        G.icon('T_' + ty, tx + 18, tyy + 5, 'ink', null, 32);
        K.label('op' + k + '.tyl' + i, tx + 2, tyy + 48, 64, ty, 'ink', 'small', 'center');
        const cost = (M.OP_COST || {})[ty] || 0; // (what it takes from the pool: section 22)
        if (cost) K.label('op' + k + '.tyc' + i, tx + 44, tyy + 9, 20, String(cost), 'g4', 'small', 'right');
        K.region(tx, tyy, 68, 58, { id: 'op' + k + '.type' + i, cursor: 'finger', cmd: 'op.kind', tip: C.tipOf('op.kind', { k, type: ty }), click: () => C.exec('op.kind', { k, type: ty }) });
      });
    });
    V.popover('modular' + k, x, y + 44, 300, racks.length * 52 + 34, 'OPERATOR ' + OPN[k] + ' IS A MODULAR', p => {
      racks.forEach((rk, i) => {
        const ry = p.y + i * 52, h2 = K.isHover('op' + k + '.rack' + i);
        K.bevel3(p.x, ry, p.w, 48, false, h2 ? 'white' : 'g12');
        G.icon(rk.icon, p.x + 8, ry + 8, 'ink', 'amber', 32);
        K.label('op' + k + '.rackt' + i, p.x + 48, ry + 12, p.w - 54, rk.title, 'ink', 'ui');
        G.wrap(rk.about, p.w - 54, 'small').slice(0, 2).forEach((l, j) => K.elide('op' + k + '.racka' + i + '.' + j, p.x + 48, ry + 26 + j * 9, p.w - 54, l, 'g5', 'small'));
        K.region(p.x, ry, p.w, 48, { id: 'op' + k + '.rack' + i, cursor: 'finger', cmd: 'op.modular', args: { k, name: rk.id }, tip: C.tipOf('op.modular', { k, name: rk.id }),
          click: () => { C.exec('pop.close'); C.exec('op.modular', { k, name: rk.id }); } });
      });
    });
  }
}
// presets that fit where you are (V.presetPicker): a kit on a drum track, drum sounds for a pad, patches elsewhere
// a ROM card's presets are not in the list itself (it would need an eighth column): one line a card, which opens
// that card's own list in its place (card: that card's). When the list still needs more columns than the screen has
// at its names' width (the patches, on a small screen), a category is one line too, opening its own list (cat)
/** @param {PresetContext} cx @param {string | null} [card] @param {{ id: string, x: number, y: number, w: number }} [at] @param {string} [only] @returns {MenuItem[]} */
function presetItems(cx, card, at, only) {
  const pk = V.presetPicker(cx), items = /** @type {MenuItem[]} */ ([]), cardOf = (/** @type {PresetItem} */ it) => /** @type {string | undefined} */ (it.rec && it.rec.card);
  /** the list a line opens, in the menu's place @param {string | null} c @param {string} [k] */
  const sub = (c, k) => () => { if (!at) return; const m = presetItems(cx, c, at, k).map(x => x && x.cmd ? Object.assign(C.itemOpts(x.cmd, x.args), x) : x); K.openMenu(at.id, at.x, at.y, at.w, m, -1, i => { const s = m[i]; if (s && s.cmd) C.exec(s.cmd, s.args); else if (s && s.act) s.act(); }); };
  if (pk.for === 'patch' && !card && !only) items.push({ cmd: 'sound.init', label: 'INIT' });
  const own = pk.items.filter(it => (card ? cardOf(it) === card : !cardOf(it)) && (!only || it.cat === only)), cards = card || only ? [] : [...new Set(pk.items.map(cardOf).filter(c => c !== undefined).filter(Boolean))];
  if (card) items.push({ sep: true, label: card + ' CARD' });
  const head = items.length;
  let cat = null;
  for (const it of own) { if (it.cat !== cat) { items.push({ sep: true, label: it.cat }); cat = it.cat; } items.push(Object.assign({ cmd: 'preset.load', args: Object.assign({ name: it.name }, cx), hint: it.src === 'USER' ? 'USER' : '', art: it.rec && it.rec.patch ? D.soundArt(it.rec.patch) : undefined }, pk.for === 'pad' ? { label: (it.rec.patch && it.rec.patch.name) || it.name, icon: 'oDRUM' } : pk.for === 'patch' ? { icon: null } : {})); } // (a sound's list: no star on each, so seven columns hold the names)
  if (cards.length) items.push({ sep: true, label: 'ROM CARDS' });
  for (const c of cards) items.push({ label: c + ' CARD', hint: String(pk.items.filter(it => cardOf(it) === c).length), act: sub(c) });
  if (!pk.items.length) items.push({ label: 'NONE LOADED', disabled: true });
  // too many for the screen at the names' width (K.drawMenu would squeeze the columns and cut the names): by category
  if (at && !card && !only) {
    const need = Math.max(...items.map(it => G.tw(it.label || '', 'ui') + (it.art ? 48 : it.icon ? 34 : 18) + (it.hint ? G.tw(it.hint, 'small') + 12 : 0)));
    if (items.length > Math.max(1, Math.floor((G.W - 8) / need)) * Math.floor((G.H - 40) / K.H)) {
      // (the INIT category holds INIT alone, the menu's first line already: not a second INIT under CATEGORIES)
      const cats = [...new Set(own.map(it => it.cat))].filter(k => !(pk.for === 'patch' && k === 'INIT' && own.filter(it => it.cat === k).every(it => it.name === 'INIT')));
      items.splice(head, items.length - head - (cards.length ? cards.length + 1 : 0), { sep: true, label: 'CATEGORIES' },
        ...cats.map(k => ({ label: k, hint: String(own.filter(it => it.cat === k).length), act: sub(null, k) })));
    }
  }
  if (pk.for === 'patch' && !card && !only) gmItems(items, at);
  return items;
}
// THE GM CARD (section 58): one line, which opens its 128 programs and its kit by family; put in from here when out
/** @param {MenuItem[]} items @param {{ id: string, x: number, y: number, w: number }} [at] */
function gmItems(items, at) {
  const A = window.S88App, M = window.S88;
  // (one line, under ROM CARDS: the list's columns are full)
  if (!items.some(x => x.sep && x.label === 'ROM CARDS')) items.push({ sep: true, label: 'ROM CARDS' });
  if (!M.cardIn || !M.cardIn('GM')) items.push({ cmd: 'machine.gm', label: 'THE GM CARD: PUT IN' });
  else items.push({ label: 'THE GM CARD', hint: '129', act: () => {
    if (!at) return;
    const sub = /** @type {MenuItem[]} */ ([]);
    for (const f of A.gmFamilies()) { sub.push({ sep: true, label: f.name }); for (const p of f.programs) sub.push({ cmd: 'sound.gm', args: { value: p }, label: A.gmLabel(p), icon: null }); }
    sub.push({ sep: true, label: 'DRUMS' }, { cmd: 'sound.gm', args: { value: 128 }, label: A.gmLabel(128), icon: null });
    const full = sub.map(x => x && x.cmd ? Object.assign(C.itemOpts(x.cmd, x.args), x) : x);
    K.openMenu(at.id, at.x, at.y, at.w, full, -1, i => { const s = full[i]; if (s && s.cmd) C.exec(s.cmd, s.args); });
  } });
  // Universal BUILT v2 instruments: all 128 GM + 47-zone GM Drums + 7 Surreal Hybrids (zero sample RAM)
  if (A.builtGmFamilies) items.push({ label: 'UNIVERSAL GM (BUILT)', hint: '129', act: () => {
    if (!at) return;
    const sub = /** @type {MenuItem[]} */ ([]);
    for (const f of A.builtGmFamilies()) { sub.push({ sep: true, label: f.name }); for (const p of f.programs) sub.push({ cmd: 'sound.builtGm', args: { value: p }, label: A.builtGmLabel(p), icon: null }); }
    sub.push({ sep: true, label: 'DRUMS' }, { cmd: 'sound.builtGm', args: { value: 128 }, label: A.builtGmLabel(128), icon: null });
    const full = sub.map(x => x && x.cmd ? Object.assign(C.itemOpts(x.cmd, x.args), x) : x);
    K.openMenu(at.id, at.x, at.y, at.w, full, -1, i => { const s = full[i]; if (s && s.cmd) C.exec(s.cmd, s.args); });
  } });
  if (A.builtHybrids) items.push({ label: 'SURREAL HYBRIDS', hint: String(A.builtHybrids().length), act: () => {
    if (!at) return;
    const sub = /** @type {MenuItem[]} */ ([{ sep: true, label: 'SURREAL HYBRIDS' },
      ...A.builtHybrids().map(h => ({ cmd: 'sound.builtHybrid', args: { name: h.id }, label: h.label, icon: null }))]);
    const full = sub.map(x => x && x.cmd ? Object.assign(C.itemOpts(x.cmd, x.args), x) : x);
    K.openMenu(at.id, at.x, at.y, at.w, full, -1, i => { const s = full[i]; if (s && s.cmd) C.exec(s.cmd, s.args); });
  } });
}

// ======================================================================= an operator, as a card
/** @param {Track} tr @param {Patch} pt @param {number} k @param {number} x @param {number} y @param {number} w @param {number} h @param {AlgoDef} A @param {{ op: number }[]} [layers] */
// the chip voice an operator plays as (0: none): an OSC the sound's chip has taken for a channel
/** @param {Patch} pt @param {number} k */
// (docs/CUBE.md) the one oscillator: a TABLE, or an OSC not yet a cube (a library wave, a chip's or a driver's); NOISE: the OSC on a noise
/** @param {Operator} op */
const isNoise = op => (op.type === 'OSC' && M.isNoiseWave(op.wave | 0)) || (op.type === 'TABLE' && op.table === 'NOISE');
/** @param {Operator} op */
const isOsc = op => (op.type === 'TABLE' || op.type === 'OSC') && !isNoise(op);
/** @param {Operator} op */
const kindName = op => isNoise(op) ? 'NOISE' : op.type === 'TABLE' ? 'OSC' : op.type || 'OFF';
// a generated set's wave where the operator stands: the two shapes around X mixed, at Y
/** @param {Operator} op */
const genFn = op => { const n = M.GEN[op.table].length, fx = Math.max(0, Math.min(1, (op.pos || 0) / 127)) * (n - 1), x0 = Math.min(n - 1, Math.floor(fx)), a = Math.abs(fx - Math.round(fx)) <= 0.03 ? 0 : fx - x0, xa = a ? x0 : Math.round(fx), y = op.posY == null ? 64 : op.posY;
  const z = op.posZ || 0;
  return (/** @type {number} */ q) => M.genWave(op.table, xa, y, q, z) * (1 - a) + (a ? M.genWave(op.table, Math.min(n - 1, xa + 1), y, q, z) * a : 0); };
// (docs/CUBE.md, HIG 9) an oscillator's cube: the kit's (K.cube), described. Its lattice (the set's dims), its wrapped
// axes, the point (X, Y and Z, each its op.value), where the engine reads it now (M.cubePos), the wave at any place
// (read), the set's named shapes (marks), the sound's paths (the one its PATH setting names is edited: the point is
// then the path's), in the operator's own colour; WANDER, RETRACE, and its corner's EXPAND over the page
const CUBE_COL = /** @type {Colour[]} */ (['opOSC', 'opTABLE', 'opFM', 'opPD']);
/** @param {Operator} op @returns {number[]} */
const cubeDims = op => { const gen = !!M.GEN[op.table], set = D.tableSets(M.song).find(q => q.name === op.table);
  return gen ? (op.table === 'NOISE' ? [2, 4, 4] : [M.GEN[op.table].length, 2, 1]) : ((/** @type {any} */ (set || {})).user || {}).dims || (M.TABLE_ROM.find(q => q.name === op.table) || {}).dims || [set ? set.frames.length : 1, 1, 1]; };
// the wave at a place of the operator's set (X, Y, Z 0..127), as the engine mixes the corners
/** @param {Operator} op @param {number[]} d @returns {(x: number, y: number, z: number) => CubeRead} */
const cubeRead = (op, d) => {
  if (M.GEN[op.table]) return (px, py, pz) => ({ wave: genFn(/** @type {Operator} */ (Object.assign({}, op, { pos: px, posY: py, posZ: pz }))) });
  const set = D.tableSets(M.song).find(q => q.name === op.table), fr = set ? set.frames : [];
  const ax = (/** @type {number} */ v, /** @type {number} */ n, /** @type {boolean} */ w) => { if (n <= 1) return [0, 0, 0]; const f = w ? v / 128 * n : v / 127 * (n - 1), i = Math.floor(f); return [w ? i % n : Math.min(n - 1, i), w ? (i + 1) % n : Math.min(n - 1, i + 1), f - i]; };
  return (px, py, pz) => { const X = ax(px, d[0], !!op.wrapX), Y = ax(py, d[1], !!op.wrapY), Z = ax(pz, d[2], !!op.wrapZ);
    const at = (/** @type {number} */ i, /** @type {number} */ j, /** @type {number} */ k, /** @type {number} */ q) => { const f = fr[i + d[0] * (j + d[1] * k)]; return f ? f[Math.min(255, Math.floor(q * 256))] : 0; };
    return { wave: q => { let v = 0; for (const [i, wi] of [[X[0], 1 - X[2]], [X[1], X[2]]]) for (const [j, wj] of [[Y[0], 1 - Y[2]], [Y[1], Y[2]]]) for (const [k, wk] of [[Z[0], 1 - Z[2]], [Z[1], Z[2]]]) { const wt = wi * wj * wk; if (wt > 1e-4) v += at(i, j, k, q) * wt; } return v; } }; };
};
// an oscillator's cube, described (the page's one strip speaks for it: snd.k, docs/HIG.md 13 "Sizes"). tabbed: its views
// are tabs over it (the CUBES studio's), so it shows the one chosen and has no view button of its own. Laid over the
// page large (its corner's EXPAND, K.cube.overlay), its own rows beside it: opExtra
/** @param {Operator} op @param {number} k @param {boolean} [tabbed] @returns {CubeDesc} */
function opCubeDesc(op, k, tabbed) {
  const pt = V.patch(), d = cubeDims(op), gen = !!M.GEN[op.table], paths = /** @type {SoundPath[]} */ (/** @type {any} */ (pt).paths || []), drive = ((op.drive || 0) | 0) - 1;
  const live = (M.cubePos && M.cubePos[U.track] || [])[k], plive = (M.pathPos && M.pathPos[U.track]) || [];
  const names = gen ? ['SHAPE', M.GEN_Y[op.table], (M.GEN_Z || {})[op.table] || 'Z'] : [0, 1, 2].map(a => G.fit(axisNameOf(op, a), 54, 'small'));
  const marks = gen ? M.GEN[op.table].map((n, i, all) => ({ name: n, at: [all.length > 1 ? 127 * i / (all.length - 1) : 0, 0, 0] })) : [];
  void tabbed;
  return { dims: d, wrap: [!!op.wrapX, !!op.wrapY, !!op.wrapZ], axes: names, origin: [(op.originX || 0) | 0, (op.originY || 0) | 0, (op.originZ || 0) | 0],
    point: ['pos', 'posY', 'posZ'].map(key => opBind(k, key)), live: live ? [live[0], live[1], live[2] || 0] : null, read: cubeRead(op, d), marks,
    paths: paths.map((p, n) => ({ places: p.places || [], loop: p.loop, rel: p.rel, live: plive[n] || null, col: n === drive ? undefined : 'wellDim' })),
    edit: drive >= 0 && drive < paths.length ? drive : null, pathEdit: drive >= 0 && drive < paths.length ? V.cubePathEdit(drive) : null,
    col: CUBE_COL[k & 3], lay: { k }, audition: { cmd: 'sound.audition' }, title: OPN[k],
    wander: { cmd: 'cube.wander', args: { k } }, record: { cmd: 'paths.record', args: { k } }, extra: opExtra(k), library: { sound: true } };
}
// (docs/CUBE.md, HIG 6) an oscillator's own rows beside its cube laid over the page: the wave set and the level, the path
// it walks (making, naming, copying and deleting paths is the PATHS panel's alone: docs/HIG.md 7), how it is read (MIX
// or STEP), which axes are circles, where the whole cube is moved to (ORIGIN). Where it stands is the point and its fields
/** @param {number} k @returns {(x: number, y: number, w: number) => number} */
const opExtra = k => (lx, y0, lw) => {
  const op = V.patch().ops[k], col = CUBE_COL[k & 3], paths = /** @type {SoundPath[]} */ (/** @type {any} */ (V.patch()).paths || []);
  let yy = y0;
  const head = (/** @type {string} */ id, /** @type {string} */ s) => { K.label('op' + k + '.fh.' + id, lx, yy + 6, lw, s, 'g4', 'small'); yy += 12; };
  head('set', 'THE WAVE SET');
  mainControl(V.tr(), op, k, lx, yy, lw); yy += K.ROW;
  K.slider('op' + k + '.flevel', lx, yy, lw, 18, opBind(k, 'level', { lw: 44, vw: 28, col })); yy += K.ROW + 4;
  head('path', 'ITS PATH');
  const pname = (/** @type {number} */ v) => v ? (paths[v - 1] && paths[v - 1].lib) || 'PATH ' + v : 'NONE'; // (a library path by its name)
  K.pick('op' + k + '.drive', lx, yy, lw, 18, opBind(k, 'drive', { label: 'PATH', lw: 36, opts: ['NONE'].concat(paths.map((_, n) => pname(n + 1))), short: pname }));
  yy += K.ROW + 4; head('read', 'HOW IT IS READ');
  const rc = K.cols(lx, lw, ['1fr', '1fr'], 4);
  ['MIX', 'STEP'].forEach((lab, v) => K.button('op' + k + '.rule' + v, rc[v][0], yy, rc[v][1], 18, { cmd: 'op.value', args: { k, key: 'rule', value: v }, label: lab, icon: null, on: ((op.rule || 0) | 0) === v, font: 'small',
    tip: v ? 'Play the nearest frame alone, a step at a time' : 'Blend the frames round the point' })); yy += K.ROW;
  const wc = K.cols(lx, lw, [44, '1fr', '1fr', '1fr'], 4), names = [0, 1, 2].map(a => G.fit(axisNameOf(op, a), wc[1][1] - 8, 'small'));
  K.label('op' + k + '.wrapl', wc[0][0], yy + 9, wc[0][1], 'WRAP', 'ink', 'small');
  ['wrapX', 'wrapY', 'wrapZ'].forEach((key, a) => { const on = !!(/** @type {any} */ (op))[key];
    K.button('op' + k + '.' + key, wc[a + 1][0], yy, wc[a + 1][1], 18, { cmd: 'op.value', args: { k, key, value: on ? 0 : 1 }, label: 'XYZ'[a], icon: null, on, font: 'small', tip: names[a] + (on ? ' is a circle: click for two ends' : ' has two ends: click to make it a circle') }); });
  yy += K.ROW;
  K.label('op' + k + '.origl', wc[0][0], yy + 9, wc[0][1], 'ORIGIN', 'ink', 'small');
  ['originX', 'originY', 'originZ'].forEach((key, a) => K.field('op' + k + '.' + key, wc[a + 1][0], yy, wc[a + 1][1], 18, opBind(k, key, { label: undefined, bare: true })));
  yy += K.ROW;
  return yy - y0;
};
// bar: false on SOUND's cards (the page's strip is theirs); a page of its own (the CUBES studio) gives it its own
/** @param {Operator} op @param {number} k @param {number} x @param {number} y @param {number} w @param {number} h @param {boolean} [tabbed] @param {boolean} [bar] */
function opCube(op, k, x, y, w, h, tabbed, bar = true) {
  const desc = opCubeDesc(op, k, tabbed);
  if (tabbed) desc.views = [K.cube.viewOf('op' + k + '.cube', desc, w, h)];
  if (!bar) Object.assign(desc, { bar: false, recKey: 'snd.k' });
  K.cube('op' + k + '.cube', x, y, w, h, desc);
}
// does operator k's card show its cube (and so not SHAPE and WIDTH as bars: the cube is the point, docs/HIG.md 9, 13)
/** @param {Patch} pt @param {number} k @param {number} w */
const cardCube = (pt, k, w) => { const op = pt.ops[k]; if (!op || op.type !== 'TABLE') return false; const gen = !!M.GEN[op.table];
  return !((U.tableFace[k] | 0) && !gen) && !(gen && morphMode(op) === 1) && !K.isMore('ops') && w >= 150; };
// (docs/HIG.md 13, "One main cube a page") THE FILTER's own rows beside its cube laid over the page: its kind, shape and
// drive; the song's PATHS there drop onto it (the filter walks the path)
/** @type {(x: number, y: number, w: number) => number} */
const filterExtra = (lx, y0, lw) => {
  let yy = y0;
  K.label('v.fh.kind', lx, yy + 6, lw, 'THE FILTER', 'g4', 'small'); yy += 12;
  for (const key of ['filter', 'fshape', 'drive']) { K.control('v.f.' + key, lx, yy, lw, K.H, 'patch.value', { key }, { lw: 50 }); yy += K.ROW; }
  return yy - y0;
};
V.opCube = opCube; // (the CUBES studio draws the keys' cube big)
V.opCubeDesc = opCubeDesc; // (LO-RES SOUND draws the same cube, LO.cube)
V.filterCube = pt => filterCube(pt); // (LO-RES SOUND's THE FILTER: the same cube, LO.cube)
// a set's cube, for any page: its lattice and the wave at a place (an LFO's set, the gallery's)
V.cubeOfSet = { dims: (/** @type {string} */ name) => cubeDims(/** @type {Operator} */ (/** @type {unknown} */ ({ table: name }))), read: (/** @type {string} */ name, /** @type {number[]} */ d, /** @type {Operator | undefined} */ op) => cubeRead(/** @type {Operator} */ (/** @type {unknown} */ (Object.assign({}, op || {}, { table: name }))), d) };
// an LFO's cube (docs/CUBE.md, the LFO cube), as a glyph on its chip or the face of its panel on MOD: its set (LFO SHAPES
// unless SET chose another), where it stands (SHAPE, and Y when the set has it: a closed-form shape at its place), the
// set's shapes as named places (a click goes there, a drag between blends), the cycle read at the point; where its SHAPE
// routes have it now (the engine's lfoPos), and the sound path routed to its SHAPE, along X, with its moving point
/** @param {Lfo} L @param {number} k @param {boolean} [hands] the point dragged, REC and WANDER (MOD) */
V.lfoCube = (L, k, hands) => { const name = L.table || 'LFO SHAPES', d = cubeDims(/** @type {Operator} */ (/** @type {unknown} */ ({ table: name }))), pl = M.lfoPlace(L.shape | 0);
  const at = (L.shape | 0) === 13 ? [L.pos || 0, L.posY || 0, 0] : [pl >= 0 ? M.lfoPlacePos(pl) : 0, 0, 0];
  const marks = name === 'LFO SHAPES' ? M.LFO_PLACE_SHAPES.map((sh, i) => ({ name: M.LFO_SHAPES[sh], at: [M.lfoPlacePos(i), 0, 0] }))
    : M.GEN[name] ? M.GEN[name].map((n, i) => ({ name: n, at: [M.genPos(name, i), 0, 0] })) : [];
  const lv = /** @type {number[] | null} */ (((/** @type {any} */ (M).lfoPos || [])[U.track] || [])[k] || null), moved = !!lv && Math.abs(lv[0] - at[0]) + Math.abs(lv[1] - at[1]) > 0.5;
  const pt = V.patch(), n = window.S88App.lfoPath ? window.S88App.lfoPath(k) : -1, sp = n >= 0 ? (/** @type {SoundPath[]} */ (/** @type {any} */ (pt).paths || []))[n] : null, plive = ((M.pathPos && M.pathPos[U.track]) || [])[n];
  const up = (/** @type {number} */ x) => Math.max(0, Math.min(127, x + at[0])); // (the path is the rise over where the LFO stands)
  // a place said by its shapes: on one, its name; between two, both (SAW UP/SAW DOWN)
  const nameAt = (/** @type {number} */ x) => { if (!marks.length) return null; const f = x / 127 * (marks.length - 1), i = Math.floor(f + 1e-6), a = marks[Math.min(i, marks.length - 1)], b = marks[Math.min(i + 1, marks.length - 1)];
    return Math.abs(f - Math.round(f)) < 0.02 ? marks[Math.round(f)].name : a.name + '/' + b.name; };
  const rd = cubeRead(/** @type {Operator} */ (/** @type {unknown} */ ({ table: name })), d), read = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => { const q = rd(x, y, z), nm = nameAt(x); return q && nm ? Object.assign({}, q, { label: nm }) : q; };
  const paths = sp && hands ? [{ places: (sp.places || []).map(q => Object.assign({}, q, { x: up(q.x), y: at[1], z: 0 })), loop: sp.loop, rel: sp.rel, axis: /** @type {'x'} */ ('x'),
    live: plive ? [up(plive[0]), at[1], 0, plive[3], plive[4], plive[5]] : null, name: sp.lib || 'PATH ' + (n + 1) }] : [];
  return /** @type {CubeDesc} */ ({ dims: d, axes: ['SHAPE', 'Y', 'Z'], col: 't3', title: name, read, marks, paths, fmt: [(/** @type {number} */ v) => nameAt(v) || String(Math.round(v)), null, null],
    point: hands ? [C.bind('lfo.pos', { k }), d[1] > 1 && C.can('lfo.posY', { k }) ? C.bind('lfo.posY', { k }) : null, null] : null, live: hands ? (moved ? [lv[0], lv[1], 0] : null) : (moved ? [lv[0], lv[1], 0] : at),
    wander: hands ? { cmd: 'lfo.wander', args: { k } } : null, record: hands ? { cmd: 'lfo.record', args: { k } } : null,
    view: 'slices', views: ['slices', 'frames', 'wire'] }); }; // (a row: SLICES its pad alone, the cycle at the point beside it)
/** @param {Patch} pt @param {number} k */
const chipVoice = (pt, k) => { const ch = /** @type {any} */ (pt).chip, op = pt.ops[k] || {}; return ch && op.type === 'OSC' && Array.isArray(ch.voice) ? ch.voice[k] | 0 : 0; };
/** @param {Track} tr @param {Patch} pt @param {number} k @param {number} x @param {number} y @param {number} w @param {number} h @param {AlgoDef} A @param {{ op: number }[]} [layers] */
function opCard(tr, pt, k, x, y, w, h, A, layers = []) {
  const op = pt.ops[k], t = op.type || 'OFF', heard = A.out.includes(k), sel = U.op === k;
  const lifted = layers.find(l => l.op === k), c = C.ctx(), tab = tabOf(c, k);
  const tc = /** @type {Colour} */ (t === 'TABLE' ? 'opOSC' : 'op' + t); // (one oscillator, one colour)
  G.fill(x + 3, y + 3, w, h, 'black');
  G.bevel(x, y, w, h, true, sel ? 'g13' : 'face'); G.frame(x - 1, y - 1, w + 2, h + 2, sel ? 'ink' : 'g5');
  const sm = G.look === 'smooth';
  if (sm) {
    G.fill(x + 1, y + 1, w - 2, 42, 'mPanelHi');
    if (t !== 'OFF') G.fill(x + 1, y + 1, w - 2, 3, tc);
    G.fill(x + 1, y + 43, w - 2, 1, 'mBorder');
  } else {
    G.fill(x + 1, y + 1, w - 2, 42, t === 'OFF' ? 'g9' : tc); G.fill(x + 1, y + 43, w - 2, 1, 'ink');
  }
  const kh = K.isHover('op' + k + '.kind') || U.pop === 'kind' + k;
  K.bevel3(x + 4, y + 4, 36, 36, U.pop === 'kind' + k, kh ? (sm ? 'mCtrlHi' : 'white') : 'g12');
  G.icon('T_' + (t === 'TABLE' ? 'OSC' : t), x + 6, y + 6, 'ink', sm && t !== 'OFF' ? tc : null, 32);
  K.region(x + 3, y + 3, 38, 38, { id: 'op' + k + '.kind', cursor: 'finger', cmd: 'pop.open', tip: 'Choose the kind of operator ' + OPN[k], click: () => { U.op = k; C.exec('pop.open', { id: 'kind' + k }); } });
  if (t === 'OFF' && w < 60) { K.elide('op.t' + k, x + 4, y + 52, w - 8, OPN[k] + ' OFF', 'g4', 'small'); return; } // (an empty slot: the tile that chooses its kind, and its letter)
  const wideHere = (t === 'VOICE' && V.voiceWideOp && V.voiceWideOp(pt) === k) || (V.fmIs(op) && V.fmWideOp() === k); // (its NARROW button beside the name)
  const starHere = t !== 'OFF' && t !== 'VOICE' && !V.fmIs(op) && !M.KINDS[t]; // (OPERATOR SOUNDS' star, left of INIT and COPY; a modelled kind's over its radar, 57.9)
  // Keep the role readable even on a four-card row with preset, reset and copy controls.
  const role = lifted ? 'LAYER' : !heard && t !== 'OFF' ? 'MODULATOR' : '';
  const nw = w - (starHere ? 118 : 96);
  K.elide('op.t' + k, x + 48, y + (role ? 8 : 14), nw, OPN[k] + ' ' + (chipVoice(pt, k) ? 'CHIP' : kindName(op)), 'ink', 'ui');
  if (role) K.elide('op.role' + k, x + 48, y + 20, nw, role, sm ? 'mMuted' : 'ink', 'small');
  K.region(x + 44, y + 1, wideHere ? w - 200 : w - (starHere ? 114 : 92), chainOk(c, k) ? 25 : 42, { id: 'op.sel' + k, /* (above the tabs, when it has them) */ cmd: 'op.select', tip: 'Select operator ' + OPN[k] + (lifted ? ', playing its own notes' : role ? ', a modulator' : ''), click: () => C.exec('op.select', { k }) });
  // OPERATOR SOUNDS: this kind's own presets, into this operator alone
  if (starHere) K.menuButton('op.preset' + k, x + w - 66, y + 6, 19, 14, { cmd: 'menu.opPreset', args: { k }, icon: 'star', label: '', flat: true, menuW: 200, items: () => { U.op = k; return presetItems({ for: 'op', op: k }, null, { id: 'op.preset' + k, x: x + w - 66, y: y + 22, w: 200 }); } });
  K.button('op.init' + k, x + w - 44, y + 6, 19, 14, { cmd: 'op.init', args: { k }, label: '', flat: true });
  K.button('op.copy' + k, x + w - 22, y + 6, 19, 14, { cmd: 'op.copy', args: { k }, label: '', flat: true });
  // DRIVEN (section 38): the driver's tables that reach this operator; a click opens them
  const by8 = V.drv ? V.drv.drivenBy(pt, k) : [];
  if (by8.length) K.button('op.drv' + k, x + w - 46, y + 25, 42, 14, { cmd: 'sound.toDriver', label: 'DRIVEN', icon: null, font: 'small', on: true, col: 'amber', ink: 'ink',
    tip: 'Driven by ' + by8.join(', ').replace(/, ([^,]*)$/, ' and $1') + '. Click to edit them on DRIVER' });
  // its two tabs (section 30): SOUND, and MANGLE (its own chain; the count when it has one). Not on a drum track, nor OFF
  if (chainOk(c, k)) { const n = (op.mangles || []).length;
    K.tabs('op' + k + '.tab', x + 48, y + 27, Math.min(150, w - 48 - (by8.length ? 50 : 6)), 14, ['SOUND', 'MANGLE'].map(tb => ({ id: 'op' + k + '.tab.' + tb, cmd: 'op.tab', args: { k, tab: tb }, icon: null,
      label: tb === 'MANGLE' && n ? 'MANGLE ' + n : tb })), { font: 'small', col: tc }); }
  const bx = x + 6, bw = w - 12, by = y + 50, foot = y + h - 24;
  if (t === 'OFF') {
    K.button('op' + k + '.choose', bx, by + 14, bw, 24, { cmd: 'pop.open', args: { id: 'kind' + k }, icon: 'plus', label: 'CHOOSE A KIND', tip: 'Choose the kind of operator ' + OPN[k] });
    return;
  }
  if (tab === 'MANGLE') { manglePanel(tr, op, k, bx, by, bw, y + h - 6, !!lifted); return; }
  if (V.fmIs(op) && V.fmWideOp() === k) { // (the FM editor: v-fm.js)
    K.button('op' + k + '.wide', x + w - 150, y + 14, 100, 18, { cmd: 'fm.wide', args: { k }, label: 'NARROW', font: 'small', iconSize: 16 });
    V.fmPanel(op, k, bx, by - 4, bw, y + h - 6 - (by - 4)); return;
  }
  if (t === 'VOICE' && V.voiceWideOp && V.voiceWideOp(pt) === k) { // (the choir director: v-voice.js)
    K.button('op' + k + '.wide', x + w - 150, y + 14, 100, 18, { cmd: 'voice.wide', args: { k }, label: 'NARROW', font: 'small' });
    V.voicePanel(op, k, bx, by - 4, bw, y + h - 6 - (by - 4)); return;
  }
  // everything at once (no MORE): the main control and the level, the rest, then the envelope, short
  front(tr, op, k, bx, by, bw, y + h - 6 - by, heard, tc, A);
}
// an operator's MANGLE tab (docs/STELLATE88.md 30): its own chain, in the same strip NOTES edits a pattern's chain with
// (V.mangleStrip, the mangle commands with { op: k }), over a line that says what it does
/** @param {Track} tr @param {Operator} op @param {number} k @param {number} bx @param {number} by @param {number} bw @param {number} bottom @param {boolean} lifted */
function manglePanel(tr, op, k, bx, by, bw, bottom, lifted) {
  const what = lifted ? 'A LAYER: ITS OWN NOTES' : 'NO MANGLES: THE TRACK\'S NOTES';
  G.icon(lifted ? 'T_MANGLE' : 'pPattern', bx + 2, by + 1, lifted ? 'ink' : 'g6', null, 16);
  K.elide('op' + k + '.acts', bx + 22, by + 9, bw - 22, what, lifted ? 'ink' : 'g5', 'small');
  K.region(bx, by, bw, 18, { id: 'op' + k + '.layer', tip: lifted ? 'Lifted out of the algorithm, ' + OPN[k] + ' plays these mangled notes on its own' : 'Add a mangle and ' + OPN[k] + ' plays its own notes, a layer over the rest' });
  V.mangleStrip(tr, op.mangles || [], bx, by + 26, bw, { op: k }, { rows: true, bottom });
}
// an operator the driver's WAVE or PULSE table drives, while a note sounds (status drvRow: [.., ticks, wave, width]):
// the wave and the width (0..1) it plays this tick; else null
/** @param {number} k @returns {{ wave: number, pw: number } | null} */
function drivenNow(k) {
  const pt = V.patch(), d = pt.drv, op = pt.ops[k] || {}; if (!d || !V.drv) return null;
  const live = V.drv.liveOf({ drum: V.tr().mode === 3 }); if (!live || live.length < 8) return null;
  const on = (/** @type {string} */ t) => { const T = d[t]; return T && Array.isArray(T.rows) && T.rows.length && (((T.ops == null ? 1 : T.ops) >> k) & 1); };
  if (!on('wave') && !on('pulse')) return null;
  return { wave: on('wave') && live[6] >= 0 ? live[6] : op.wave | 0, pw: on('pulse') && live[7] >= 0 ? live[7] / 4095 : (op.pw != null ? op.pw : 50) / 100 };
}
// the one control that matters most, per kind
/** @param {Track} tr @param {Operator} op @param {number} k @param {number} x @param {number} y @param {number} w */
function mainControl(tr, op, k, x, y, w) {
  const t = op.type, id = 'op' + k + '.';
  const thumb = (/** @type {((p: number) => number) | null} */ fn) => { G.well(x + w - 38, y, 38, 18); if (fn) G.waveArt(fn, x + w - 36, y + 2, 34, 14, 'wellText'); };
  switch (t) {
    case 'OSC': // the wave, by family (section 31), and its picture at its SHAPE
      if (chipVoice(V.patch(), k)) { // a chip channel: which one (OFF: an oscillator again), and MACROS, the ticks that play it
        K.pick(id + 'chipv', x, y, w - 44 - 62, 18, Object.assign(C.bind('chip.voice', { k }), { label: undefined, opts: window.S88App.chipParts.VOICES }));
        K.button(id + 'macros', x + w - 44 - 60, y, 58, 18, { cmd: 'sound.toChip', label: 'MACROS', icon: null, font: 'small' });
        thumb(D.waveFn(op.wave | 0, (op.pw != null ? op.pw : 50) / 100, op.partials)); break; }
      K.menuButton(id + 'wave', x, y, w - 44, 18, { cmd: 'menu.opWave', label: D.waveName(op.wave | 0), icon: null, menuW: 600, cols: 3, items: () => V.waveItems(k, op) });
      { const dv = drivenNow(k); // (driven and sounding: the wave and width its tables set this tick, in amber)
        if (dv) { G.well(x + w - 38, y, 38, 18); G.waveArt(V.drv.waveFn('OSC', dv.wave, dv.pw), x + w - 36, y + 2, 34, 14, 'amber'); K.region(x + w - 38, y, 38, 18, { id: id + 'drvwave', tip: 'The wave the driver sets now, tick by tick' }); }
        else thumb(D.waveFn(op.wave | 0, (op.pos || 0) / 127, op.partials)); }
      break;
    case 'FM': { // RATIO, or HZ when FIXED; the switch between them beside it
      if (op.fixed) K.field(id + 'hz', x, y, w - 50, 18, opBind(k, 'hz'));
      else K.pick(id + 'ratio', x, y, w - 50, 18, opBind(k, 'ratio', { opts: D.RATIOS.map(v => 'x ' + v), cols: 2 }));
      K.button(id + 'fixed', x + w - 46, y, 46, 18, { cmd: 'op.value', args: { k, key: 'fixed', value: op.fixed ? 0 : 1 }, label: 'FIXED', on: !!op.fixed, col: 'amber', ink: 'ink', tip: op.fixed ? 'Back to a ratio of the note' : 'A fixed pitch in hertz' });
      break; }
    case 'TABLE': { // the one oscillator: its shape (a generated set's, or a wave set), and its picture where it stands
      const gen = !!M.GEN[op.table], sets = D.tableSets(M.song), set = sets.find(q => q.name === (op.table || 'SAW')) || sets[0];
      const lv = C.when('op.live', { k }) ? 42 : 0; // (52: LIVE beside the set printed from a voice design)
      const zw = op.table === 'NOISE' ? M.GEN.BASICS[Math.round((op.posZ || 0) / 127 * 3)] : '';
      const name = zw ? ((op.pos || 0) < 2 ? 'NOISE' : (op.pos || 0) > 125 ? zw : 'NOISE + ' + zw) : gen ? (Math.abs((op.pos || 0) / 127 * (M.GEN[op.table].length - 1) - M.genFrame(op.table, op.pos)) <= 0.03 ? M.GEN[op.table][M.genFrame(op.table, op.pos)] : op.table + ' BETWEEN') : op.table || 'SAW';
      K.menuButton(id + 'table', x, y, w - 44 - lv, 18, { cmd: 'menu.opWave', label: G.fit(name, w - 44 - lv - 22, 'ui'), icon: null, menuW: 600, cols: 3, items: () => window.S88App.shapeItems(k, op) });
      if (lv) K.button(id + 'live', x + w - 44 - lv + 2, y, lv - 4, 18, { cmd: 'op.live', args: { k }, label: 'LIVE', icon: null, on: !!op.live, col: 'amber', ink: 'ink' });
      const fr = !gen && set && set.frames.length ? set.frames[Math.min(set.frames.length - 1, Math.round((op.pos || 0) / 127 * (set.frames.length - 1)))] : null;
      const cram = op.table === 'CHIP RAM' ? ((/** @type {any} */ (V.patch()).chip || {}).wram || []) : null, cw = cram && cram.length ? cram[Math.min(cram.length - 1, Math.round((op.pos || 0) / 127 * (cram.length - 1)))] : null;
      thumb(cw ? p => ((cw[Math.min(31, Math.floor(p * 32))] || 0) - 7.5) / 7.5 : gen ? genFn(op) : fr ? p => fr[Math.floor(p * 255.99)] : null);
      if (!gen) K.region(x + w - 38, y, 38, 18, { id: id + 'totable', cursor: 'finger', cmd: 'op.toTable', tip: 'Open the wavetable on the TABLE page', click: () => C.exec('op.toTable', { k }) });
      else K.region(x + w - 38, y, 38, 18, { id: id + 'look', tip: 'The wave where SHAPE and ' + M.GEN_Y[op.table] + ' stand' });
      break; }
    case 'PD': { K.pick(id + 'wave', x, y, w - 44, 18, opBind(k, 'wave', { label: undefined, opts: D.PD_SHAPES, get: () => Math.min(op.wave || 0, D.PD_SHAPES.length - 1), tip: 'Phase-distortion shape' }));
      const dv = drivenNow(k);
      if (dv) { G.well(x + w - 38, y, 38, 18); G.waveArt(V.drv.waveFn('PD', dv.wave), x + w - 36, y + 2, 34, 14, 'amber'); K.region(x + w - 38, y, 38, 18, { id: id + 'drvwave', tip: 'The shape the driver sets now, tick by tick' }); }
      else thumb(p => Math.sin(2 * Math.PI * (p < 0.2 ? p / 0.2 * 0.5 : 0.5 + (p - 0.2) / 0.8 * 0.5))); break; }
    case 'PLUCK': K.pick(id + 'wave', x, y, w, 18, opBind(k, 'wave', { label: 'PLUCK', opts: D.PLUCK_EXC, get: () => Math.min(op.wave || 0, 3), tip: 'What plucks the string' })); break;
    case 'SAMPLE': K.menuButton(id + 'smp', x, y, w, 18, { cmd: 'menu.opSample', label: G.fit(D.sampleLabel(op), w - 20, 'ui'), menuW: 160, items: () => sampleCats(k, op) }); break;
    case 'VOICE': {
      K.button(id + 'wide', x, y, w, 18, { cmd: 'voice.wide', args: { k }, icon: 'oVOICE', label: 'EXPAND THE CHOIR', font: 'small', tip: C.tipOf('voice.wide', { k }) });
      break; }
    case 'DRUM': K.pick(id + 'model', x, y, w, 18, opBind(k, 'wave', { label: 'DRUM', opts: D.DRUMS, get: () => Math.min(op.wave || 0, D.DRUMS.length - 1), tip: 'Drum model', cols: 2 })); break;
    default: if (M.KINDS[t]) K.pick(id + 'model', x, y, w, 18, opBind(k, 'wave', { label: t, opts: M.KINDS[t].models.map(modelOpt), get: () => Math.min(op.wave || 0, M.KINDS[t].models.length - 1), tip: 'Its model', cols: M.KINDS[t].models.length > 5 ? 2 : 1 })); break; // (spec 57)
  }
}
// a kind's model as a menu line: where the model is a wave (SPLICE's sustain), its picture beside it, as the OSC's waves
// have theirs (the one menu of waves, shared)
/** @param {string} name @returns {MenuItem} */
const modelOpt = name => { const w = M.WAVES.indexOf(name === 'SQUARE' ? 'PULSE' : name); return w >= 0 ? { label: name, art: D.waveFn(w, 0.5) } : { label: name }; };
/** @param {Track} tr @param {Operator} op @param {number} k @param {number} x @param {number} y @param {number} w @param {number} h @param {boolean} heard @param {Colour} tc @param {AlgoDef} [al] */
function front(tr, op, k, x, y, w, h, heard, tc, al) {
  mainControl(tr, op, k, x, y, w);
  K.slider('op' + k + '.level', x, y + 24, w, 18, opBind(k, 'level', { lw: 44, vw: 28, col: tc, tip: heard ? 'Level' : 'Modulation amount' }));
  const cube = cardCube(V.patch(), k, w) && h >= 160; // (room for the cube under two rows)
  const ry = y + 48 + back(op, k, x, y + 48, w, heard, tc, cube, h - 48) * 22;
  if (op.type === 'DRUM') {
    K.field('op' + k + '.dec', x, ry, w, 18, envBind('op', k, 'd', { label: 'DECAY', lw: undefined, min: 10, max: 3000, step: 10, tip: 'Decay time' }));
    drumPic(op, x, ry + 24, w, y + h - ry - 24, tc);
  } else if (op.type === 'TABLE' && (U.tableFace[k] | 0) && !M.GEN[op.table]) { // the MORPH face (14.8): its envelope, or what the automorph does
    const mm = morphMode(op);
    if (mm === 1) envBox(morphEnvOf(op).env, 'op' + k + '.menv', x, ry + 2, w, y + h - ry - 2, 'opTABLE', 'morph', k);
    else G.wrap(mm === 2 ? 'The automorph runs its path of ' + ((op.morph.stages || []).length) + ' legs. Set it on TABLE.' : 'MORPH ENV moves the table with an envelope.', w, 'small')
      .slice(0, 3).forEach((l, i) => K.label('op' + k + '.mtext' + i, x, ry + 10 + i * 12, w, l, 'g3', 'small'));
  } else if (V.fmIs(op)) { // (70: its own envelopes, per operator: the algorithm here, EDIT for the rest)
    const fm = V.fmVoice(op), alg = fm[V.fmG(op.type, 'ALG')], dh = y + h - ry - 2;
    if (dh >= 30) { V.fmDiagram(op.type, alg, x, ry + 2, w, dh); K.region(x, ry + 2, w, dh, { id: 'op' + k + '.fmalg', cursor: 'finger', cmd: 'fm.wide', args: { k }, tip: 'Algorithm ' + (alg + 1) + '. Click to edit the voice', click: () => C.exec('fm.wide', { k }) }); }
  } else if (op.type === 'TABLE' && M.GEN[op.table] && morphMode(op) === 1 && !K.isMore('ops') && y + h - ry - 2 >= 40) { // (the note's envelope, and the shape's beside it)
    const hw = Math.floor((w - 6) / 2), eh = y + h - ry - 2;
    envBox(op.env, 'op' + k + '.env', x, ry + 2, hw, eh, tc, 'op', k);
    envBox(morphEnvOf(op).env, 'op' + k + '.menv', x + hw + 6, ry + 2, w - hw - 6, eh, 'amber', 'morph', k, true, eh);
  } else if (cube) { // (its cube, moving, beside its envelope: the point is SHAPE, WIDTH and Z, so no bars for them)
    const eh = Math.min(150, y + h - ry - 2), cw = Math.min(Math.floor(w * 0.6), Math.round(eh * 1.15));
    opCube(op, k, x, ry + 2, cw, eh, false, false);
    envBox(op.env, 'op' + k + '.env', x + cw + 6, ry + 2, w - cw - 6, y + h - ry - 2, tc, 'op', k);
  } else if (op.type === 'PIANO') { // (PIANO owns its own string decay and felt damper — no dead ADSR: docs/PIANO.md)
    pianoActionBox(op, k, x, ry + 2, w, y + h - ry - 2, tc);
  } else { envBox(op.env, 'op' + k + '.env', x, ry + 2, w, y + h - ry - 2, tc, 'op', k); if (!heard && al && op.type !== 'OFF' && y + h - ry - 2 >= 60) modNote(k, al, x, ry + 2, w); }
}
// a modulator's envelope shapes the tone of the operators it modulates; their own envelopes end the note (Paul,
// 2026-12-12: "i set release to 6.5 seconds and it's over in a fraction of one second", on a modulator). Said on its
// well, in the corner, so a long release here is not taken for the note's
/** @param {number} k @param {AlgoDef} al @param {number} x @param {number} y @param {number} w */
function modNote(k, al, x, y, w) {
  const to = al.mods.map((m, j) => m.includes(k) ? OPN[j] : '').filter(Boolean); if (!to.length) return;
  const t = 'SHAPES ' + to.join(' '), tw = Math.ceil(G.tw(t, 'small')) + 5, x0 = x + w - tw - 2;
  G.fill(x0, y + 2, tw, 11, 'black'); K.label('op' + k + '.modnote', x0 + 3, y + 8, tw, t, 'amber', 'small'); // (no region of its own: the envelope's corners stay draggable under it)
}
// PIANO's honest action view: its physical string ring and felt-damper release (no dead ADSR; velocity scales the hammer)
/** @param {Operator} op @param {number} k @param {number} x @param {number} y @param {number} w @param {number} h @param {Colour} tc */
function pianoActionBox(op, k, x, y, w, h, tc) {
  if (h < 22) return;
  G.well(x, y, w, h);
  const hard = (op.pos == null ? 64 : op.pos) / 127, lid = (op.breath == null ? 96 : op.breath) / 127;
  const strike = (op.posY == null ? 55 : op.posY) / 127, symp = (op.snap == null ? 50 : op.snap) / 127;
  const n = Math.max(12, Math.round(w - 6)), pts = /** @type {number[][]} */ ([]);
  const tau = 0.25 + (1 - hard * 0.35) * 0.45 + symp * 0.25, dampX = 0.72;
  for (let i = 0; i <= n; ++i) {
    const u = i / n;
    const amp = u < dampX ? Math.exp(-u / tau) : Math.exp(-dampX / tau) * Math.exp(-(u - dampX) * 14);
    const bright = 0.55 + 0.45 * lid;
    pts.push([x + 3 + u * (w - 6), Math.round(y + h - 4 - (h - 14) * amp * bright)]);
  }
  G.poly(pts.concat([[x + w - 3, y + h - 4], [x + 3, y + h - 4]]), null, 1, true, tc);
  G.poly(pts, 'wellHi', 1);
  const dx = Math.round(x + 3 + dampX * (w - 6));
  G.dots([[dx, y + 3], [dx, y + h - 4]], 'wellLine2', 2, 2, 1);
  const sx = Math.round(x + 6 + strike * (w - 16) * 0.35);
  G.disc(sx, y + h - 6, 2.5, 'amber');
  if (h >= 36) K.label('op' + k + '.paction', x + 5, y + 8, w - 10, 'STRINGS + DAMPER · VEL -> HAMMER', 'wellText', 'small');
  K.region(x, y, w, h, { id: 'op' + k + '.pianoact', tip: 'Physical string decay and felt damper: note velocity sets hammer speed (no ADSR)' });
}
/** @param {Operator} op @param {number} x @param {number} y @param {number} w @param {number} h @param {Colour} tc */
function drumPic(op, x, y, w, h, tc) {
  if (h < 24) return;
  G.well(x, y, w, h);
  const d = op.env.d || 400, pts = /** @type {number[][]} */ ([]);
  for (let i = 0; i <= w - 4; ++i) { const tt = i / (w - 4) * 1500; pts.push([x + 2 + i, Math.round(y + h - 3 - (h - 6) * Math.exp(-tt / (d * 0.35)))]); }
  G.poly(pts.concat([[x + w - 2, y + h - 3], [x + 2, y + h - 3]]), null, 1, true, tc); G.poly(pts, 'wellHi', 1);
  K.region(x, y, w, h, { id: 'op.dpic', tip: 'Decay' });
}
// a kind's fields that are not numbers: each its own control on the card (spec 57)
const KIND_OWN = ['partials', 'sample', 'table', 'fm'];
// (57.9) a modelled kind's numbers as the radar's spokes: each its op.value binding (the M badge, MODULATE, the same
// destination as ever), the value of the sound it was loaded as (the dotted outline), and the reach of what moves it.
// The model's own fields only (M.kindFields): a field another model has drops out of the shape
/** @param {Operator} op @param {number} k @returns {RadarSpoke[]} */
V.kindSpokes = (op, k) => { const ref = window.S88App.opRef(k).op, App = window.S88App;
  return M.kindFields(op).filter(q => !KIND_OWN.includes(q[0])).map(([key, label, tip]) => { const b = opBind(k, key, { label, tip }), v = b.get(), rv = /** @type {Record<string, unknown>} */ (ref)[key];
    return Object.assign(b, { id: 'op' + k + '.' + key, ghost: typeof rv === 'number' ? rv : b.def != null ? b.def : null, mod: b.dest && App.modReach ? App.modReach(b.dest, v, b.min, b.max) : null }); }); };
// the back of the card: everything else
/** @param {Operator} op @param {number} k @param {number} x @param {number} y @param {number} w @param {boolean} heard @param {Colour} tc @param {boolean} [withCube] the card shows its cube @param {number} [room] the height under y the card has */
function back(op, k, x, y, w, heard, tc, withCube = false, room = 0) {
  const t = op.type, g = /** @type {(row: number, half?: number) => Rect} */ ((row, half) => ({ x: x + (half === 1 ? w / 2 + 3 : 0), y: y + row * 22, w: half != null ? w / 2 - 3 : w, h: 18 }));
  /** @param {string} id @param {Rect} cell @param {string} key @param {object} [extra] */
  const F = (id, cell, key, extra) => K.field('op' + k + '.' + id, cell.x, cell.y, cell.w, cell.h, opBind(k, key, extra));
  /** @param {string} id @param {Rect} cell @param {string} key @param {object} [extra] */
  const Pk = (id, cell, key, extra) => K.pick('op' + k + '.' + id, cell.x, cell.y, cell.w, cell.h, opBind(k, key, extra));
  /** @param {string} id @param {{ x: number, y: number, w: number }} cell @param {string} key @param {string} [label] */
  const T = (id, cell, key, label) => K.button('op' + k + '.' + id, cell.x, cell.y, cell.w, 18, { cmd: 'op.value', args: { k, key, value: op[key] ? 0 : 1 }, label: label || f(OPF, key)[0], on: !!op[key], col: tc, ink: 'ink', tip: f(OPF, key)[5] });
  let row = 0; const more = K.isMore('ops');
  // RATIO, or HZ when FIXED, the switch beside it (both ways: FIXED lit is HZ, off is RATIO), then FINE
  const ratio = () => {
    const c0 = g(row, 0), tw = 34, cell = Object.assign({}, c0, { w: c0.w - tw - 2 });
    if (op.fixed) F('hz', cell, 'hz', { label: cell.w >= 90 ? 'HZ' : undefined }); // (narrow, the number alone: FIXED lit beside it says hertz)
    else Pk('ratio', cell, 'ratio', { label: undefined, opts: D.RATIOS.map(v => 'x' + v), cols: 2 });
    K.button('op' + k + '.fixed', c0.x + c0.w - tw, c0.y, tw, 18, { cmd: 'op.value', args: { k, key: 'fixed', value: op.fixed ? 0 : 1 }, label: 'FIXED', font: 'small', on: !!op.fixed, col: 'amber', ink: 'ink',
      tip: op.fixed ? 'Back to a ratio of the note' : 'A fixed pitch in hertz' });
    F('fine', g(row, 1), 'fine'); row++;
  };
  const pmod = (/** @type {((c: Rect) => void) | undefined} */ other = undefined) => { if (!more) return; F('pmod', g(row, 0), 'pmod', { label: 'P MOD' }); if (other) other(g(row, 1)); row++; };
  // UNISON and SPRD; then CHORUS (spec 57.1: the unison by a ratio) beside what the card puts with it, or alone
  const chorus = (/** @type {Rect} */ c) => K.field('op' + k + '.chorus', c.x, c.y, c.w, c.h, C.bind('op.chorus', { k }, { label: c.w < 130 ? 'CHOR' : 'CHORUS' })); // (x1.005 wants the room: CHORUS only on a wide card)
  const uni = (/** @type {boolean} */ withChorus) => { if (!more) return; F('uni', g(row, 0), 'unison'); F('det', g(row, 1), 'detune'); row++; if (withChorus) { chorus(g(row, 0)); row++; } };
  const panVel = () => { if (!more) return; F('pan', g(row, 0), 'pan'); F('vel', g(row, 1), 'vel'); row++; };
  switch (t) {
    case 'OSC': { // section 31: a noise's TONE and DENSITY; a library wave's SHAPE; ADDITIVE's partials; SUB and PITCH MOD
      const wv = op.wave | 0, noise = M.isNoiseWave(wv), clocked = [6, 7, 36, 37, 38].includes(wv);
      const add = wv === M.W.ADDITIVE; // (its partials where PW or SHAPE would be: the card holds five rows)
      if (noise) {
        F('tone', g(row, 0), 'pos', { label: 'TONE', tip: 'Darker as it goes up' });
        if (wv === M.W.VELVET || wv === M.W.CRACKLE) F('dens', g(row, 1), 'dens'); else if (clocked) F('pmod', g(row, 1), 'pmod', { label: 'P MOD' });
        row++;
        if (clocked) ratio();
      } else {
        if (add) partialsBox(op, k, g(row, 0).x, g(row, 0).y, g(row, 0).w, 18, tc);
        else if ([3, 5, 11, 12].includes(wv)) F('pw', g(row, 0), 'pw');
        else if (M.WAVE_SHAPES[wv]) F('shape', g(row, 0), 'pos', { label: 'SHAPE', tip: wv === M.W.SUPERSAW ? 'How far the seven saws spread' : 'Moves through the wave\'s shapes' });
        F('fb', g(row, 1), 'fb'); row++;
        ratio();
        if (more) { F('sub', g(row, 0), 'sub'); F('pmod', g(row, 1), 'pmod', { label: 'P MOD' }); row++; }
        uni(true);
      }
      panVel(); break; }
    case 'FM': F('fb', g(row, 0), 'fb', { tip: 'Feedback, from sine towards saw and noise' }); F('pos', g(row, 1), 'pos', { label: 'SHAPE', tip: 'Feedback shape' }); row++;
      F('fine', g(row, 0), 'fine'); F('bend', g(row, 1), 'bend'); row++; pmod(chorus); uni(false); panVel(); break;
    case 'TABLE': { // two faces (14.8): TONE (pitch, unison, pan) and MORPH (X, Y and Z named for the cube's axes, what moves
      // each beside it; MORPH's mode, and an envelope's depth and axis); the box under them is the face's envelope
      const face = U.tableFace[k] | 0;
      const mpickG = (/** @type {Rect} */ c) => K.pick('op' + k + '.morph', c.x, c.y, c.w, 18, Object.assign(C.bind('op.morphMode', { k }), { label: 'MORPH', lw: 40, opts: MORPH_MODES, def: 0, short: (/** @type {number} */ v) => MORPH_MODES[v] }));
      if (op.live && C.can('op.rack', { k })) { // (a rack or a voice design played LIVE: an instrument, its own knobs here and the rack a click away)
        row += V.voiceFace('op' + k, k, x, g(row).y, w, tc, true);
        ratio(); panVel(); break;
      }
      if (M.GEN[op.table]) { // a generated set: SHAPE between its shapes, and the setting of them (a pulse's width, the DCW)
        const drv = axisDrivers(V.patch(), k), yn = M.GEN_Y[op.table];
        const sfmt = (/** @type {number} */ v) => { const n = M.GEN[op.table].length, f = v / 127 * (n - 1); return Math.abs(f - Math.round(f)) <= 0.03 ? String(Math.round(f) + 1) : f.toFixed(1); };
        const named = (/** @type {string[]} */ ns) => (/** @type {number} */ v) => { const f = v / 127 * (ns.length - 1); return Math.abs(f - Math.round(f)) <= 0.05 ? ns[Math.round(f)] : f.toFixed(1); };
        const zn = (M.GEN_Z || {})[op.table];
        const wfmt = yn === 'COLOUR' ? named(M.NOISE_COLOURS) : yn === 'DCW' ? undefined : (/** @type {number} */ v) => Math.round(M.genWidth(v) * 100) + '%';
        const stip = 'From ' + M.GEN[op.table].join(' to ').toLowerCase() + ': between two, both at once' + (drv[0] ? '. Moved by ' + drv[0] : '');
        const wtip = (yn === 'COLOUR' ? 'The noise\'s colour: brown, pink, white, violet, and between' : yn === 'DCW' ? 'How far the phase is bent: brighter as it rises' : 'The pulse\'s width: 50% is the square') + (drv[1] ? '. Moved by ' + drv[1] : '');
        if (more) { F('pos', g(row, 0), 'pos', { label: 'SHAPE', fmt: sfmt, tip: stip }); F('posY', g(row, 1), 'posY', { label: yn, def: yn === 'COLOUR' ? 85 : yn === 'DCW' ? 80 : 64, fmt: wfmt, tip: wtip }); row++; } // (as numbers, a row: the fold open holds six)
        else if (!withCube) {
          const vw = zn ? 38 : 26; // (a meta cube's values are names)
          K.slider('op' + k + '.pos', x, g(row).y, w, 18, opBind(k, 'pos', { label: zn ? 'MIX' : 'SHAPE', lw: zn ? 52 : 44, vw, col: tc, fmt: zn ? (/** @type {number} */ v) => Math.round(v / 1.27) + '%' : sfmt, tip: zn ? 'Noise at the left, the wave at the right; between, both' : stip })); row++;
          if (zn) { K.slider('op' + k + '.posZ', x, g(row).y, w, 18, opBind(k, 'posZ', { label: zn, lw: 52, vw, col: tc, def: 0, fmt: named(M.GEN.BASICS), tip: 'The wave at the far end: sine, triangle, saw, pulse, and between' + (drv[2] ? '. Moved by ' + drv[2] : '') })); row++; }
          K.slider('op' + k + '.posY', x, g(row).y, w, 18, opBind(k, 'posY', { label: yn, lw: zn ? 52 : 44, vw: zn ? 38 : 26, col: tc, def: yn === 'COLOUR' ? 85 : yn === 'DCW' ? 80 : 64, fmt: wfmt, tip: wtip })); row++;
        }
        ratio();
        if (more) { if (zn) F('posZ', g(row, 0), 'posZ', { label: zn, def: 0, fmt: named(M.GEN.BASICS) }); else F('fb', g(row, 0), 'fb'); F('sub', g(row, 1), 'sub'); row++; F('pmod', g(row, 0), 'pmod', { label: 'P MOD' }); F('pan', g(row, 1), 'pan'); row++; uni(false); break; } // (five rows: the envelope keeps its numbers and MSEG)
        // what moves the shape by itself: MORPH's mode; as an envelope, how far and along which (X the shape, Y the width)
        if (morphMode(op) === 1) { const c0 = g(row, 0), c1 = g(row, 1), hw = Math.floor(c1.w / 2) - 2;
          mpickG(c0);
          K.field('op' + k + '.mdepth', c1.x, c1.y, hw, 18, Object.assign(C.bind('op.morphDepth', { k }), { label: undefined, min: -100, max: 100, def: 100, fmt: K.signed }));
          K.pick('op' + k + '.maxis', c1.x + hw + 4, c1.y, c1.w - hw - 4, 18, /** @type {PickOpts} */ (Object.assign(C.bind('op.morphAxis', { k }), { label: undefined, opts: zn ? ['MIX', yn, zn] : ['SHAPE', yn], def: 0, short: (/** @type {number} */ v) => [zn ? 'MIX' : 'SHAPE', yn, zn || 'SHAPE'][v] })));
        } else mpickG(g(row));
        row++;
        break;
      }
      K.seg('op' + k + '.face', x, g(row).y, w - 24, 18, { items: [0, 1].map(v => ({ cmd: 'op.face', args: { k, v } })), idOf: v => 'op' + k + '.face' + v, col: tc, ink: 'ink', font: 'small' });
      K.button('op' + k + '.edit', x + w - 22, g(row).y, 22, 18, { cmd: 'op.toTable', args: { k }, icon: 'opentable', iconSize: 12, label: '' }); row++;
      const mpick = (/** @type {Rect} */ c) => K.pick('op' + k + '.morph', c.x, c.y, c.w, 18, Object.assign(C.bind('op.morphMode', { k }), { label: 'MORPH', lw: 40, opts: MORPH_MODES, def: 0, short: (/** @type {number} */ v) => MORPH_MODES[v] }));
      if (!face) { ratio(); if (more) pmod(mpick); else { mpick(g(row)); row++; } uni(true); panVel(); break; } // (MORPH's mode: always there)
      const d = dimsOfOp(op), cube = d[1] > 1 || d[2] > 1, drv = axisDrivers(V.patch(), k), dw = 40;
      (cube ? [0, 1, 2] : [0]).forEach(a => {
        const key = ['pos', 'posY', 'posZ'][a], name = cube ? axisNameOf(op, a) : 'X', cy = g(row).y;
        K.slider('op' + k + '.' + key, x, cy, w - dw - 2, 18, opBind(k, key, { label: G.fit(name, 54, 'ui'), lw: 58, vw: 26, col: tc,
          tip: (cube ? name + ', along ' + AXES[a] : 'Position in the wavetable') + (drv[a] ? '. Moved by ' + drv[a] : '') }));
        K.elide('op' + k + '.drv' + a, x + w - dw, cy + 9, dw, drv[a] || '—', drv[a] ? 'ink' : 'g5', 'small');
        row++;
      });
      mpick(g(row)); row++;
      if (morphMode(op) === 1) {
        const c0 = g(row, 0), c1 = g(row, 1);
        K.field('op' + k + '.mdepth', c0.x, c0.y, c0.w, 18, Object.assign(C.bind('op.morphDepth', { k }), { label: 'DEPTH', lw: 40, min: -100, max: 100, def: 100, fmt: K.signed }));
        K.pick('op' + k + '.maxis', c1.x, c1.y, c1.w, 18, /** @type {PickOpts} */ (Object.assign(C.bind('op.morphAxis', { k }), { opts: AXES.map((/** @type {string} */ n, /** @type {number} */ a) => n + ' ' + axisNameOf(op, a)), def: 2, short: (/** @type {number} */ v) => AXES[v] }))); // (its label: its short, AXIS)
        row++;
      }
      break; }
    case 'PD': K.slider('op' + k + '.pos', x, g(row).y, w, 18, opBind(k, 'pos', { label: 'DCW', lw: 34, vw: 28, def: 64, col: tc, tip: 'Distortion amount' })); row++; ratio(); pmod(chorus); uni(false); panVel(); break;
    case 'PLUCK': F('pos', g(row, 0), 'pos', { label: 'BRIGHT', def: 80, tip: 'Brightness' }); F('damp', g(row, 1), 'damp'); row++; ratio(); pmod(); panVel(); break;
    default: if (M.KINDS[t]) { // (spec 57) a kind's fields, from the engine's table (M.KINDS): what it plays (a sample, a set, its partials, an FM voice) two a row; its numbers one radar (57.9) under the sound its shape was loaded as and KEEP; then pitch and pan
      const fs = M.kindFields(op), own = fs.filter(q => KIND_OWN.includes(q[0])), nums = fs.filter(q => !KIND_OWN.includes(q[0]));
      own.forEach(([key, label], i) => { const c = g(row + (i >> 1), i & 1);
        if (key === 'partials' && window.S88App.isResynth(op)) { rsBox(op, k, c.x, c.y, c.w - 58, 18, tc); K.button('op' + k + '.rs', c.x + c.w - 56, c.y, 56, 18, { cmd: 'op.resynth', args: { k }, label: 'ANALYSE', font: 'small', icon: null }); } // (57.8: what was kept, or the drawn ones while it is found live)
        else if (key === 'partials') partialsBox(op, k, c.x, c.y, c.w, 18, tc);
        else if (key === 'fm') K.button('op' + k + '.fm', c.x, c.y, c.w, 18, { cmd: 'fm.wide', args: { k }, label: window.S88Fm.name(t, V.fmVoice(op)) || label, icon: null, font: 'small' }); // (70: the voice by name; EDIT opens it wide)
        else if (key === 'sample') { const sl = D.sampleLabel(op); K.menuButton('op' + k + '.smp', c.x, c.y, c.w, 18, { cmd: 'menu.opSample', label: G.fit(sl === 'NONE' ? (label === 'ATTACK' ? 'CHOOSE AN ATTACK' : 'CHOOSE A SAMPLE') : sl, c.w - 20, 'ui'), menuW: 160, items: () => sampleCats(k, op) }); } // (none chosen: say so, never a blank button)
        else if (key === 'table') { const sets = D.tableSets(M.song); K.pick('op' + k + '.table', c.x, c.y, c.w, 18, { cmd: 'op.table', opts: sets.map(s => s.name), get: () => Math.max(0, sets.findIndex(s => s.name === (op.table || 'SAW'))), set: v => C.exec('op.table', { k, value: v }), def: 0, tip: C.tipOf('op.table', { k }) }); } });
      const odd = (own.length & 1) === 1 && M.kindUnison(op); // (an odd count leaves half a row: CHORUS goes there)
      if (odd) chorus(g(row + (own.length >> 1), 1));
      row += (own.length + 1) >> 1;
      if (nums.length) { // the shape's row: the sound it was loaded as (its outline), a pick of the kind's sounds, and KEEP
        const ref = window.S88App.opRef(k), sy = g(row).y, kw = 44, at = { id: 'op' + k + '.shapes', x, y: sy + 20, w: 200 };
        K.menuButton('op' + k + '.shapes', x, sy, w - kw - 4, 18, { cmd: 'menu.opPreset', args: { k }, icon: 'star', label: G.fit(ref.name || 'SOUNDS', w - kw - 44, 'ui'), menuW: 200, items: () => { U.op = k; return presetItems({ for: 'op', op: k }, null, at); } });
        K.button('op' + k + '.keep', x + w - kw, sy, kw, 18, { cmd: 'op.keep', args: { k }, label: 'KEEP', icon: null, font: 'small' });
        row++;
        // the radar as tall as the card spares (the envelope keeps 56 px), in whole rows; too small for its names, its bars
        const sp = V.kindSpokes(op, k), after = 1 + (more ? (M.kindUnison(op) ? (odd ? 1 : 2) : 0) + 1 : 0), min = K.radarRowsH(sp.length);
        let rh = Math.min(Math.max(min, room - (row + after) * 22 - 56), 200, Math.round(w * 0.8));
        rh = Math.max(1, Math.round((rh + 4) / 22)) * 22 - 4;
        if (!K.radarFits(sp, w, rh)) rh = min;
        K.radar('op' + k + '.radar', x, g(row).y, w, rh, sp, { col: tc });
        row += (rh + 4) / 22;
      }
      ratio(); if (M.kindUnison(op)) uni(!odd); panVel(); } // (57.2: its unison, where its model takes one)
      break;
    case 'SAMPLE':
      Pk('rr', g(row), 'rrMode', { opts: M.RRMODES || ['ONE SAMPLE'] }); row++;
      if ((op.slices || []).length) K.pick('op' + k + '.slice', g(row, 0).x, g(row, 0).y, g(row, 0).w, 18, Object.assign(C.bind('op.slice', { k }), { label: undefined, opts: V.sliceOpts(op), set: (/** @type {number} */ i) => C.exec('op.slice', { k, value: i }), cols: 2 }));
      else F('start', g(row, 0), 'start');
      F('pmod', g(row, 1), 'pmod', { label: 'P MOD' }); row++;
      F('coarse', g(row, 0), 'coarse'); F('fine', g(row, 1), 'fine'); row++;
      { const c = g(row, 0), q = c.w / 2 - 1; T('kt', { x: c.x, y: c.y, w: q }, 'keytrack'); T('rev', { x: c.x + q + 2, y: c.y, w: q }, 'rev', 'REV'); } // (five rows: the card holds no more)
      F('root', g(row, 1), 'root', { get: () => V.sampleRoot(op) }); row++;
      panVel(); break;
    case 'VOICE':
      // (six rows, as the card holds: the ENGINE and the BREATH share one, COARSE and FINE the singers' tuning)
      K.pick('op' + k + '.eng', g(row, 0).x, g(row, 0).y, g(row, 0).w, 18, Object.assign(C.bind('voice.engine', { k }), { label: 'ENG', lw: 28 })); F('breath', g(row, 1), 'breath'); row++;
      Pk('vt', g(row), 'voiceType', { opts: D.VOICE_TYPES, cols: 2 }); row++;
      F('choir', g(row, 0), 'choir'); Pk('harm', g(row, 1), 'harmony', { label: undefined, opts: D.HARMONY }); row++;
      F('vowel', g(row, 0), 'vowel'); F('cons', g(row, 1), 'cons'); row++;
      F('coarse', g(row, 0), 'singCoarse'); F('fine', g(row, 1), 'singFine'); row++;
      panVel(); break;
    case 'DRUM':
      F('pos', g(row, 0), 'pos', { label: 'TONE', def: 64, tip: 'Tone' }); F('snap', g(row, 1), 'snap'); row++;
      F('tune', g(row), 'fine', { label: 'TUNE', tip: 'Tuning' }); row++;
      panVel(); break;
  }
  return row;
}
// ADDITIVE's sixteen partials as bars: drag across them to draw (section 31); one undo step a drag
V.partialsBox = (op, k, x, y, w, h, tc) => partialsBox(op, k, x, y, w, h, tc);
V.rsBox = (op, k, x, y, w, h, tc) => rsBox(op, k, x, y, w, h, tc);
// ADD RESYNTH's kept analysis (57.8): a bar a partial at its loudest, the noise last in grey, each drawn to set it (its own
// envelope kept, scaled); with nothing kept, the drawn partials (MORPH's other end) and LIVE over them
/** @param {Operator} op @param {number} k @param {number} x @param {number} y @param {number} w @param {number} h @param {Colour} tc */
function rsBox(op, k, x, y, w, h, tc) {
  const rs = op.rs;
  if (!rs) { partialsBox(op, k, x, y, w, h, tc); K.label('op' + k + '.rslive', x + w - 30, y + h / 2, 28, 'LIVE', 'g6', 'small'); return; }
  const n = 17, bw = (w - 4) / n, id = 'op' + k + '.rsparts';
  G.well(x, y, w, h);
  for (let i = 0; i < n; ++i) { const v = i < 16 ? window.S88App.rsPeak(rs, i) : rs.n || 0, bh = Math.round((h - 4) * v / 100); if (bh > 0) G.fill(Math.round(x + 2 + i * bw), y + h - 2 - bh, Math.max(1, Math.round(bw) - 1), bh, i < 16 ? tc : 'g6'); }
  const at = (/** @type {number} */ mx, /** @type {number} */ my) => ({ h: clamp(Math.floor((mx - x - 2) / bw), 0, n - 1), value: clamp(Math.round((y + h - 2 - my) / (h - 4) * 100), 0, 100) });
  const draw = (/** @type {number} */ mx, /** @type {number} */ my) => C.exec('op.rsPartial', Object.assign({ k }, at(mx, my)), { merge: 'rsparts:' + (K.drag ? K.drag.t0 : 0) });
  K.region(x, y, w, h, { id, cmd: 'op.rsPartial', cursor: 'pencil', tip: C.tipOf('op.rsPartial', { k, h: 0 }), down: draw, move: draw });
}
/** @param {Operator} op @param {number} k @param {number} x @param {number} y @param {number} w @param {number} h @param {Colour} tc */
function partialsBox(op, k, x, y, w, h, tc) {
  const ps = Array.isArray(op.partials) ? op.partials : [100], n = 16, bw = (w - 4) / n, id = 'op' + k + '.parts';
  G.well(x, y, w, h);
  for (let i = 0; i < n; ++i) { const v = ps[i] || 0, bh = Math.round((h - 4) * v / 100); if (bh > 0) G.fill(Math.round(x + 2 + i * bw), y + h - 2 - bh, Math.max(1, Math.round(bw) - 1), bh, tc); }
  const at = (/** @type {number} */ mx, /** @type {number} */ my) => ({ h: clamp(Math.floor((mx - x - 2) / bw), 0, n - 1), value: clamp(Math.round((y + h - 2 - my) / (h - 4) * 100), 0, 100) });
  const draw = (/** @type {number} */ mx, /** @type {number} */ my) => C.exec('op.partial', Object.assign({ k }, at(mx, my)), { merge: 'parts:' + (K.drag ? K.drag.t0 : 0) });
  K.region(x, y, w, h, { id, cmd: 'op.partial', cursor: 'pencil', tip: C.tipOf('op.partial', { k, h: 0 }), down: draw, move: draw });
}
/** @param {number} k @param {Operator} op @returns {MenuItem[]} */
function sampleCats(k, op) {
  const groups = D.sampleGroups();
  return /** @type {MenuItem[]} */ (D.sampleCats().map(cat => ({ label: cat, icon: 'folder', hint: String(groups.filter(g => g.cat === cat).length), tip: 'Instruments in ' + cat, act: () => {
    const list = groups.filter(g => g.cat === cat), items = /** @type {MenuItem[]} */ (list.map(g => ({ cmd: 'op.sample', args: { k, group: g.group }, hint: g.zones > 1 ? g.zones + 'Z' : '' })));
    if (!items.length) items.push({ label: 'NONE HERE', disabled: true });
    const opts = items.map(it => it.cmd ? Object.assign(C.itemOpts(it.cmd, it.args), it) : it);
    K.openMenu('op.smpl', K.mouse.x - 60, K.mouse.y, 190, opts, list.findIndex(g => g.group === D.sampleLabel(op)), i => { if (items[i] && items[i].cmd) C.exec(items[i].cmd, items[i].args); }, null, 'op.sample');
  } }))).concat(archiveItems(), [{ sep: true }, { cmd: 'go.sample', label: 'THE LIBRARY…', icon: 'pSample', tip: 'Open the SAMPLE page' }]);
}
// THE ARCHIVE CARD (section 76): its samples are categories of their own (SPOKEN, DANCE) once it is in; out, a line puts it in
/** @returns {MenuItem[]} */
const archiveItems = () => (window.S88.cardIn && window.S88.cardIn('ARCHIVE') ? [] : [{ cmd: 'machine.archive', label: 'THE ARCHIVE CARD: PUT IN', icon: null }]);
 // what each handle (pts 1..4) moves: across, then up and down
/** @param {Env} e @param {string} id @param {number} x @param {number} y @param {number} w @param {number} h @param {Colour} col @param {HiEnvWhere} [where] @param {number} [k] */
function envBox(e, id, x, y, w, h, col, where = 'op', k = 0, picOnly = false, picH = 40) {
  // (an operator's: short, a strip of a picture; a card with six rows of settings, on a drum track, has no room for it:
  // the fields alone, A D S R, the corners dragged nowhere)
  // (a short box, a card full of a kind's settings (SPLICE's): the picture still, over one row of A D S R, so every
  // operator shows its envelope the same way; Paul, 2026-12-12: "why doesn't it have a visual envelope?")
  const folded = where === 'op' && !picOnly && !K.isMore('ops') && h >= 24 && !window.S88App.msegPts(e).length; // (the picture alone, as tall as the card allows)
  const compact = !folded && h < 60 && h >= 40 && where === 'op' && w >= 182 && !window.S88App.msegPts(e).length;
  if (compact) { // (the picture on the left, A D S R two by two on the right)
    const pw = Math.round(w * 0.24), fx = x + pw + 5, cs2 = K.cols(fx, w - pw - 5, ['1fr', '1fr'], 4);
    envBox(e, id, x, y, pw, 70, col, where, k, true);
    ['a', 'd', 's', 'r'].forEach((key, i) => K.field(id + '.' + key, cs2[i & 1][0], y + (i >> 1) * 22, cs2[i & 1][1], 18, envBind(where, k, key)));
    return;
  }
  const gh = folded ? Math.min(h, 120) : picOnly ? Math.min(picH, 120) : h < 60 ? 0 : Math.max(14, Math.min(where === 'op' ? 30 : 60, h - 46));
  if (!gh) { const cs = K.cols(x, w, ['1fr', '1fr'], 6); ['a', 'd', 's', 'r'].forEach((key, i) => K.field(id + '.' + key, cs[i & 1][0], y + (i >> 1) * 22, cs[i & 1][1], 18, envBind(where, k, key))); return; }
  const canSeg = where === 'op' || where === 'menv', A2 = window.S88App;
  if (canSeg && A2.msegPts(e).length) return msegBox(e, id, x, y, w, gh, col, /** @type {'op' | 'menv'} */ (where), k);
  G.well(x, y, w, gh, 'well');
  const gid = id + '.g', dragging = K.isDrag(gid) && K.drag && K.drag.env;
  const tot = dragging ? dragging.tot : e.a + e.d + e.r + 300, sx = (/** @type {number} */ v) => Math.round(x + 2 + v / tot * (w - 5)), top = y + 3, bot = y + gh - 3, sy = Math.round(bot - (bot - top) * e.s / 100);
  const pts = [[x + 2, bot], [sx(e.a), top], [sx(e.a + e.d), sy], [sx(e.a + e.d + 300), sy], [sx(e.a + e.d + 300 + e.r), bot]];
  for (let q = 1; q < 4; ++q) G.fill(x + Math.round(q * w / 4), y + 1, 1, gh - 2, 'wellLine');
  G.alpha(0.45); G.fillPoly(pts, col); G.alpha(1);
  G.poly(pts, 'wellHi', 1);
  const near = (/** @type {number} */ mx, /** @type {number} */ my) => { let b = 0, bd = 1e9; for (let i = 1; i < 5; ++i) { const dd = Math.abs(pts[i][0] - mx) + Math.abs(pts[i][1] - my) * 0.5; if (dd < bd) { bd = dd; b = i; } } return b; };
  const live = dragging ? dragging.i : K.over(x, y, w, gh) ? near(K.mouse.x, K.mouse.y) : 0;
  for (let i = 1; i < 5; ++i) { const p = pts[i], s = i === live ? 5 : 3; if (i < 4 || i === live) G.fill(p[0] - (s >> 1), p[1] - (s >> 1), s, s, i === live ? 'ink' : 'wellHi'); }
  const set = (/** @type {string} */ key, /** @type {number} */ v) => { const [, lo, hi] = ENVF[key]; C.exec('env.value', { where, k, key, value: clamp(Math.round(v), lo, hi) }); }; // (no change, no op)
  K.region(x, y, w, gh, { id: gid, cmd: 'env.value', cursor: 'hand', tip: folded ? 'A ' + e.a + 'ms · D ' + e.d + 'ms · S ' + e.s + '% · R ' + e.r + 'ms. Drag the corners' : 'Drag the corners to set attack, decay, sustain and release',
    down: (mx, my) => { const d = /** @type {KitDrag} */ (K.drag); d.env = { i: near(mx, my), tot, a: e.a, d: e.d, s: e.s, r: e.r }; },
    move: (mx, my) => {
      const d = /** @type {KitDrag} */ (K.drag), v = d.env; if (!v) return; // (the kit moves only a drag)
      const dx = Math.round(mx - d.x0), dy = Math.round(my - d.y0), ms = dx * v.tot / (w - 5), pct = -dy / Math.max(1, bot - top) * 100;
      for (const key of ENV_HANDLES[v.i - 1]) set(key, key === 's' ? v.s + pct : v[key] + ms);
    } });
  // (MSEG, section 64: the envelope as points; a TABLE's MORPH envelope stays A D S R)
  if (picOnly || folded) return;
  const below = canSeg && w < 200 && gh + 70 <= h; // (a narrow box, MOD's: MSEG on a row of its own, the fields their width)
  const cs = K.cols(x, w, canSeg && !below ? ['1fr', '1fr', 40] : ['1fr', '1fr'], 6);
  K.field(id + '.a', cs[0][0], y + gh + 4, cs[0][1], 18, envBind(where, k, 'a'));
  K.field(id + '.d', cs[1][0], y + gh + 4, cs[1][1], 18, envBind(where, k, 'd'));
  K.field(id + '.s', cs[0][0], y + gh + 26, cs[0][1], 18, envBind(where, k, 's'));
  K.field(id + '.r', cs[1][0], y + gh + 26, cs[1][1], 18, envBind(where, k, 'r'));
  if (canSeg) K.button(id + '.mseg', below ? x : cs[2][0], below ? y + gh + 48 : y + gh + 4, below ? w : cs[2][1], 18, { cmd: 'env.mseg', args: { where, k }, font: 'small', col: 'amber', ink: 'ink' });
}
// an MSEG (section 64): its points along the well (the sustain point and the loop marked), the picked one's time, level
// and curve below; drag a point to move it (across: its time; up and down: its level)
/** @param {Env} e @param {string} id @param {number} x @param {number} y @param {number} w @param {number} gh @param {Colour} col @param {'op' | 'menv'} where @param {number} k */
function msegBox(e, id, x, y, w, gh, col, where, k) {
  const A2 = window.S88App, ps = A2.msegPts(e), n = ps.length, a = { where, k }, pk = A2.msegPick(a, n);
  G.well(x, y, w, gh, 'well');
  const gid = id + '.g', dragging = K.isDrag(gid) && K.drag && K.drag.env;
  const tot = dragging ? dragging.tot : ps.reduce((s, p) => s + Math.max(0, p[0]), 0) + Math.max(100, e.r || 0), top = y + 3, bot = y + gh - 3;
  const sx = (/** @type {number} */ v) => Math.round(x + 2 + v / Math.max(1, tot) * (w - 5)), lv = (/** @type {number} */ l) => (e.inv ? 100 - l : l);
  const sy = (/** @type {number} */ l) => Math.round(bot - (bot - top) * lv(l) / 100);
  /** @type {number[][]} */
  const xy = [];
  let t = 0;
  ps.forEach(p => { t += Math.max(0, p[0]); xy.push([sx(t), sy(p[1])]); });
  /** @type {number[][]} */
  const line = [[x + 2, sy(0)]];
  let px = x + 2, pl = 0;
  ps.forEach((p, i) => { const c = (p[2] || 0) / 100 * 6, x1 = xy[i][0];
    for (let q = 1; q <= 8; ++q) { const u = q / 8, sh = Math.abs(c) < 1e-3 ? u : (1 - Math.exp(-c * u)) / (1 - Math.exp(-c)); line.push([Math.round(px + (x1 - px) * u), sy(pl + (p[1] - pl) * sh)]); }
    px = x1; pl = p[1]; });
  line.push([sx(tot), sy(0)]);
  for (let q = 1; q < 4; ++q) G.fill(x + Math.round(q * w / 4), y + 1, 1, gh - 2, 'wellLine');
  if (e.ls != null && e.ls >= 0 && e.le != null && e.le > e.ls && xy[e.le]) { G.alpha(0.25); G.fill(xy[e.ls][0], y + 1, Math.max(1, xy[e.le][0] - xy[e.ls][0]), gh - 2, 'select'); G.alpha(1); }
  if (e.sus != null && e.sus >= 0 && xy[e.sus]) G.fill(xy[e.sus][0], y + 1, 1, gh - 2, 'amber');
  G.alpha(0.45); G.fillPoly(line.concat([[sx(tot), bot], [x + 2, bot]]), col); G.alpha(1);
  G.poly(line, 'wellHi', 1);
  const near = (/** @type {number} */ mx, /** @type {number} */ my) => { let b = 0, bd = 1e9; xy.forEach((p, i) => { const dd = Math.abs(p[0] - mx) + Math.abs(p[1] - my) * 0.5; if (dd < bd) { bd = dd; b = i; } }); return b; };
  xy.forEach((p, i) => { const s = i === pk ? 5 : 3; G.fill(p[0] - (s >> 1), p[1] - (s >> 1), s, s, i === pk ? 'ink' : 'wellHi'); });
  K.region(x, y, w, gh, { id: gid, cmd: 'env.point', cursor: 'hand', tip: 'Drag a point across to change its time, up or down for its level',
    down: (mx, my) => { const d = /** @type {KitDrag} */ (K.drag), i = near(mx, my); C.exec('env.pick', { where, k, i }); d.env = { i, tot, t: ps[i][0], l: ps[i][1] }; },
    move: (mx, my) => {
      const d = /** @type {KitDrag} */ (K.drag), v = d.env; if (!v || !ps[v.i]) return;
      const ms = Math.round(mx - d.x0) * v.tot / (w - 5), pct = -Math.round(my - d.y0) / Math.max(1, bot - top) * 100 * (e.inv ? -1 : 1);
      C.exec('env.point', { where, k, i: v.i, key: 't', value: clamp(Math.round(v.t + ms), 0, 30000) });
      C.exec('env.point', { where, k, i: v.i, key: 'l', value: clamp(Math.round(v.l + pct), 0, 100) });
    } });
  const pb = (/** @type {string} */ key, /** @type {string} */ label) => /** @type {any} */ (Object.assign(C.bind('env.point', { where, k, i: pk, key }), { label, lw: 14, min: key === 'c' ? -100 : 0, max: key === 't' ? 30000 : 100, def: key === 'l' ? 100 : key === 't' ? 100 : 0, fmt: key === 't' ? ENVF.a[4] : undefined }));
  // (a card is narrow: the point's time and level, MSEG; its curve, the loop, and the rest in EDIT's menu)
  const r1 = K.cols(x, w, ['1fr', '1fr', 44], 4), ry = y + gh + 4, y2 = y + gh + 26;
  { const o = pb('t', 'T'); if (r1[0][1] < 60) { o.label = undefined; o.lw = 0; } K.field(id + '.pt', r1[0][0], ry, r1[0][1], 18, o); } // (narrow: the time without its letter)
  K.field(id + '.pl', r1[1][0], ry, r1[1][1], 18, pb('l', 'L'));
  K.button(id + '.mseg', r1[2][0], ry, r1[2][1], 18, { cmd: 'env.mseg', args: a, font: 'small', col: 'amber', ink: 'ink' });
  K.field(id + '.pc', r1[0][0], y2, r1[0][1], 18, pb('c', 'C'));
  K.pick(id + '.loop', r1[1][0], y2, r1[1][1], 18, /** @type {PickOpts} */ (Object.assign(C.bind('env.loop', a), { label: undefined, opts: A2.MSEG_LOOPS.map(l => ({ label: l })), short: (/** @type {number} */ v) => ['NONE', 'REPEAT', 'ALT', 'HOLD'][v] || 'NONE' })));
  K.menuButton(id + '.edit', r1[2][0], y2, r1[2][1], 18, { cmd: 'menu.mseg', label: 'EDIT', icon: 'pencil', font: 'small', menuW: 170,
    items: () => /** @type {MenuItem[]} */ (['env.add', 'env.remove', 'env.sus', 'env.ls', 'env.le', 'env.invert'].map(cmd => ({ cmd, args: a }))) });
}
V.envBox = envBox;

// ======================================================================= the page's one cube strip (docs/HIG.md 13, "Sizes")
// The cards' cubes and the filter's draw none of their own: this strip speaks for the cube under the pointer, else the
// selected operator's (else the first card's, else the filter's): what is there, its view, WANDER, RETRACE, REC (one
// REC for all of them, snd.k); each cube's EXPAND is its own corner's
/** @param {Patch} pt @param {number} x @param {number} y @param {number} w @param {number[][] | null} oc the cards' columns (null: one card wide) @param {CubeDesc | null} filt */
function pageStrip(pt, x, y, w, oc, filt) {
  if (w < 60) return;
  const ks = oc ? [0, 1, 2, 3].filter(k => cardCube(pt, k, oc[k][1] - 12)) : [];
  /** @type {[string, () => CubeDesc][]} */
  const all = /** @type {[string, () => CubeDesc][]} */ (ks.map(k => ['op' + k + '.cube', () => opCubeDesc(pt.ops[k], k)])).concat(filt ? [['v.cube', () => /** @type {CubeDesc} */ (filt)]] : []);
  if (!all.length) return;
  const hov = all.find(([id]) => (K.cube.state(id) || /** @type {any} */ ({})).seen), main = hov || all.find(([id]) => id === 'op' + U.op + '.cube') || all[0];
  K.cubeBar('snd.k', x, y, w, Object.assign(main[1](), { of: main[0], recKey: 'snd.k' }));
}
// THE FILTER as a cube (docs/HIG.md 13): CUTOFF across, RESONANCE up, ENV (how far the filter envelope opens it) in
// depth. At any place the response is read (where the envelope takes the cutoff at its height), so each corner shows
// closed, open, ringing; the point is three bound values, dragged by its handle in one undo step. The filter envelope is
// its path, edited on it: a path along CUTOFF (rest, the envelope's height, its sustain, rest again), each place dragged
// along CUT (the height sets ENV, the sustain S, the ends CUT) and its time on the RIBBON (A, D, R), each a drag one undo
// step; its four places are fixed, so empty space still moves the point, and an LFO dropped there moves CUT. The path the filter walks (REC, RETRACE, WANDER on the page's
// strip, or a library path laid on it: PATH n routed to CUTOFF, RESONANCE and ENV, os/app/path.js) is drawn beside it
/** @param {Patch} pt @returns {CubeDesc | null} */
function filterCube(pt) {
  const face = window.S88App.face('voice'); if (!face || !face.cube || face.cube.length !== 3) return null;
  const b = face.cube.map((/** @type {any} */ c) => Object.assign(C.bind(c.cmd, c.args || {}), c.label ? { label: c.label } : {}, { id: 'v.' + K.cellId(c) }));
  const keys = face.cube.map((/** @type {any} */ c) => String((c.args || {}).key || '')), filt = keys.join() === 'cut,res,fenv'; // (a face of yours may make another cube: then no response, no envelope)
  if (filt && (pt.filter == null ? 1 : pt.filter) === 0) return null; // (FILTER OFF: nothing to place, so no cube, docs/HIG.md 8)
  // (still: what is read is a response, not a wave, so it does not run)
  /** @type {CubeDesc} */
  const desc = { dims: filt ? [5, 3, 3] : [5, 5, 5], axes: b.map((/** @type {any} */ q, /** @type {number} */ a) => String(q.label || 'XYZ'[a])),
    col: G.TRACK[U.track % 8], point: b, still: filt, audition: { cmd: 'sound.audition' }, title: filt ? 'FILTER' : face.title, views: ['wire', 'slices', 'frames', 'ribbon'] };
  if (!filt) return desc;
  const at = b.map((/** @type {any} */ q) => K.cube.norm(q)), envOf = (/** @type {number} */ z) => z / 127 * 254 - 127, type = pt.filter == null ? 1 : pt.filter, sh = pt.fshape == null ? 64 : pt.fshape;
  const me = pt.menv || { a: 5, d: 300, s: 0, r: 300 }, env = envOf(at[2]), peak = clamp(at[0] + env, 0, 127), held = clamp(at[0] + env * (me.s || 0) / 100, 0, 127);
  const place = (/** @type {number} */ x, /** @type {number} */ t) => ({ x, y: at[1], z: at[2], time: t, smooth: 1 });
  // where the filter is now (the engine's filtPos, its routes, lanes and paths in it): the amber ring, when it is elsewhere
  const fl = /** @type {number[] | null} */ ((M.filtPos || [])[U.track] || null), now = fl ? b.map((/** @type {any} */ q, /** @type {number} */ a) => clamp((fl[a] - q.min) * 127 / ((q.max - q.min) || 1), 0, 127)) : null;
  const live = now && now.some((/** @type {number} */ v, /** @type {number} */ a) => Math.abs(v - at[a]) >= 1) ? now : null;
  // the path the filter walks: its places are the motion above the filter's own CUT, RES and ENV, in their units
  const fn = window.S88App.filterPath(), sp = fn >= 0 ? (/** @type {SoundPath[]} */ (/** @type {any} */ (pt).paths || []))[fn] : null, plive = (M.pathPos && M.pathPos[U.track]) || [];
  const up = (/** @type {number[]} */ v) => v.map((q, a) => clamp(at[a] + q * 127 / ((b[a].max - b[a].min) || 1), 0, 127));
  /** @type {CubePath[]} */
  const walked = sp && (sp.places || []).length ? [{ places: sp.places.map(q => { const u = up([q.x, q.y, q.z]); return { x: u[0], y: u[1], z: u[2], time: q.time, sync: q.sync, smooth: q.smooth }; }),
    loop: sp.loop, rel: sp.rel, live: plive[fn] ? up(plive[fn].slice(0, 3)) : null, name: sp.lib || 'PATH ' + (fn + 1) }] : [];
  return Object.assign(desc, { live,
    read: (/** @type {number} */ px, /** @type {number} */ py, /** @type {number} */ pz) => { const e = envOf(pz), to = Math.round(clamp(px + e, 0, 127)); return { wave: D.filterArt(type, to, py, sh), label: to !== Math.round(px) ? 'OPENS TO ' + to : '' }; },
    paths: /** @type {CubePath[]} */ ([{ places: [place(at[0], 0), place(peak, me.a || 0), place(held, me.d || 0), place(at[0], me.r || 0)], rel: 2, loop: -1, axis: 'x', name: 'ENVELOPE' }]).concat(walked),
    edit: 0, pathEdit: filterEnvEdit(b, at), record: { cmd: 'filter.record' }, wander: { cmd: 'filter.wander' }, lay: { k: -1 }, // (lay: a library path dropped on it, filter.lay)
    extra: filterExtra, library: { drop: (/** @type {number} */ i, /** @type {any} */ dest) => { if (dest && dest.k === -1) C.exec('filter.lay', { i }); } } });
}
// the filter envelope edited as a path along CUT (docs/HIG.md 13): place 0 and 3 are the filter at rest (CUT), place 1
// the envelope's height (ENV, from CUT), place 2 its sustain (S, a share of the height); the times are A, D and R of the
// envelope that opens it. Four places always (fixed): none is added or taken off, and empty space is the point's
/** @param {any[]} b CUT, RES and ENV, bound @param {number[]} at where they are, 0..127 @returns {CubePathEdit} */
function filterEnvEdit(b, at) {
  const mo = (/** @type {string | undefined} */ m) => m ? { merge: m } : {}, put = (/** @type {any} */ q, /** @type {number} */ v, /** @type {string | undefined} */ m) => { v = clamp(Math.round(v), q.min, q.max); if (v !== q.get()) C.exec(q.cmd, Object.assign({}, q.args, { value: v }), mo(m)); };
  const EK = ['', 'a', 'd', 'r'], cur = () => V.patch().menv || { a: 5, d: 300, s: 0, r: 300 };
  /** @param {number} i @param {number[]} p @param {string} [m] */
  const move = (i, p, m) => { const x = clamp(p[0], 0, 127), env = (b[2].get() - b[2].min) / ((b[2].max - b[2].min) || 1) * 254 - 127;
    if (i === 0 || i === 3) put(b[0], b[0].min + x / 127 * (b[0].max - b[0].min), m); // (the filter at rest)
    else if (i === 1) put(b[2], x - at[0], m); // (the height: how far the envelope opens it, in CUT's own steps)
    else if (i === 2 && Math.abs(env) >= 1) { const s = clamp(Math.round((x - at[0]) / env * 100), 0, 100); if (s !== (cur().s | 0)) C.exec('env.value', { where: 'menv', k: 0, key: 's', value: s }, mo(m)); } };
  return { cmds: ['patch.value', 'env.value'], fixed: true, move,
    time: (i, ms, m) => { const key = EK[i]; if (!key) return; const v = clamp(Math.round(ms), key === 'a' ? 0 : 1, 10000); if (v !== (/** @type {any} */ (cur()))[key]) C.exec('env.value', { where: 'menv', k: 0, key, value: v }, mo(m)); },
    ms: q => +(q.time || 0) };
}

// ======================================================================= the voice
// (docs/HIG.md 6, 9, 12) The panel is a face: ui/spl/faces/voice.spl says what is on it. The filter is its cube (or
// cutoff and resonance one point), the amounts and choices rows of bars; what is set once a song (the converter, the
// tuning, the wear, PARA) is the face's `more`, under MORE. The toolkit draws each command as the control it is.
/** @param {Track} tr @param {Patch} pt @param {number} x @param {number} y @param {number} w @param {number} h @param {boolean} drum */
function voice(tr, pt, x, y, w, h, drum) {
  const face = window.S88App.face('voice') || { title: 'VOICE', rows: [], more: [] }, more = K.isMore('voice');
  const r = K.panel(x, y, w, h, face.title + (more ? ' · ONCE A SONG' : ''), { icon: 'pSound', own: G.TRACK[U.track % 8], right: 64 + 7 * 47 });
  K.more('voice', x + w - 60, y + 2, 54, { tip: 'The converter, the tuning, the wear and PARA' });
  // what can move a value, as chips: drag one onto any control of this page and it moves it (docs/HIG.md 10)
  { const t = U.track, srcs = [2, 3, 12, 13, 1], used = new Set((pt.mod || []).filter(m => m.amt && m.dst && m.dst !== 'OFF').map(m => m.src)), cw = 44;
    srcs.forEach((src, i) => { const lk = [2, 3, 12, 13].indexOf(src), L = (pt.lfo || [])[lk], cube = !!L && ((L.shape | 0) === 13 || M.lfoPlace(L.shape | 0) >= 0); // (an LFO that is a place: its cube, at its smallest)
      K.source('v.src' + src, x + w - 70 - (srcs.length + 2 - i) * (cw + 3), y + 3, cw, 13, { label: M.MOD_SRCS[src].replace('MOD ', '').replace('LFO ', 'L'), art: src === 1 ? D.envFn(pt.menv || {}) : D.lfoArt((L || {}).shape | 0, L),
      pic: cube ? (/** @type {number} */ px, /** @type {number} */ py, /** @type {number} */ pw, /** @type {number} */ ph) => K.cube('v.src' + src + '.cube', px, py, pw, ph, V.lfoCube(/** @type {Lfo} */ (L), lk)) : undefined, on: used.has(src), cmds: ['mod.modulate', 'go.mod'],
      tip: 'Drag onto a control: ' + M.MOD_SRCS[src] + ' moves it. Click for MOD', click: () => C.exec('go.mod'), drop: dest => C.exec('mod.modulate', { dst: dest.id, t: dest.t != null ? dest.t : t, src, stay: true }) }); });
    // the tick tables, which move the pitch, the wave, the pulse and the filter a tick at a time: beside what else moves a value; a click draws them
    const steps = (/** @type {number[]} */ v) => (/** @type {number} */ q) => v[Math.min(v.length - 1, Math.floor(q * v.length))];
    [['snd.chip', 'CHIP', 'sound.toChip', !!(/** @type {any} */ (pt)).chip, [0, 0.5, 1, 0, 0.5, 1, 0, 0.5]], ['snd.driver', 'DRV', 'sound.toDriver', !!pt.drv, [1, 1, 0.3, 0.3, -0.4, -0.4, -1, -1]]].forEach(([id, label, cmd, on, v], i) =>
      K.source(String(id), x + w - 70 - (2 - i) * (cw + 3), y + 3, cw, 13, { label: String(label), art: steps(/** @type {number[]} */ (v)), on: !!on, cmds: [String(cmd)], tip: C.tipOf(String(cmd)), click: () => C.exec(String(cmd)) })); }
  const bound = (/** @type {any} */ c) => Object.assign(C.bind(c.cmd, c.args || {}), c.label ? { label: c.label } : {}, { id: 'v.' + K.cellId(c) });
  let gx = r.x;
  const fc = filterCube(pt);
  if (fc) { // three settings, one place: the filter's cube (the page's strip speaks for it)
    const cw = Math.min(220, Math.round(r.h * 1.8), Math.floor(r.w * 0.3));
    K.cube('v.cube', gx, r.y, cw, r.h, Object.assign(fc, { bar: false, recKey: 'snd.k' })); gx += cw + 12;
  } else if (face.point) { // two settings, one point: the first across, the second up
    const xw = Math.min(170, Math.floor(r.w * 0.22)), a = bound(face.point[0]), b = bound(face.point[1]);
    const filt = a.id === 'v.cut' && b.id === 'v.res'; // (the filter: its response drawn under the point, docs/HIG.md 9)
    K.xy('v.point', gx, r.y, xw, r.h, a, b, { ids: [a.id, b.id], curve: filt ? D.filterCurve(pt.filter == null ? 1 : pt.filter, pt.cut == null ? 127 : pt.cut, pt.res || 0, pt.fshape == null ? 64 : pt.fshape) : undefined }); gx += xw + 12;
  }
  // (a face of yours with a radar: its settings are bars, rows of four over the rows (K.form); the radar edits nothing
  // now. The rows share their columns, so the bars' left edges line up down them: HIG 2. MORE's keep their own: its
  // choices want their width for their segments)
  const rows = more ? face.more : face.radar ? [[{ radar: face.radar }]].concat(face.rows) : face.rows;
  K.form('v', { x: gx, y: r.y, w: r.x + r.w - gx, h: r.h }, rows, { lw: 50, gap: 10, tags: { drum }, grid: !more });
}
 // (LO-RES's SOUND lists the same fields)
})();
