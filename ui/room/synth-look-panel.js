// A cutting list in the rack's own panel units. No drawing, DOM, listeners or copy of the catalogue.
// Pass the result of S88Racks.run(...).built[i], an entry, or its graph. The list also travels to the
// test room on its own, so the sound engine need not be running to inspect a panel.
(function (root) {
'use strict';
const key = j => j.dir + ':' + j.node + ':' + j.port;
const label = t => t && (root.S88L10n?.fromSource('panel-' + t.toLowerCase().replace(/\W+/g, '-'), t) || t).toUpperCase();
function panel(id, patch) {
  const g = patch?.graph || patch?.entry?.graph || patch;
  if (!g?.nodes) throw Error(id + ' requires a rack graph');
  const R = root.S88Racks, K = root.S88RackCase, F = root.S88RackFaces;
  const rack = g.case ? K.faces(g) : R.rackOf(g), types = new Map(g.nodes.map(n => [n.id, n.type]));
  const dial = (m, k) => F.dial(m, k, R.dial(k, types.get(k.node) || '', m.name));
  const p = { w: 0, h: 0, plates: [], controls: [], words: [], lines: [], cables: [], notes: patch.notes || [] };
  const { put, knob } = hands(p, dial);
  const whole = root.S88Wholes?.list(g) || [];
  const unit = !g.case && !g.matrix && whole.length === 1 && whole[0];
  const m = unit && rack.modules.find(q => q.name === unit.name);
  if (m && rack.modules.every(q => q === m || /^(KEYS|OUT|IN)$/.test(q.name))) {
    const spec = root.S88Classics?.defs[unit.whole.machine || unit.whole.unit || unit.whole.id];
    const book = unit.whole.page && root.S88SynthbookLab?.pageOf(unit.whole.page);
    if (spec?.controls.length) {
      const machine = unit.whole.machine && root.S88DrumMachines.defs[unit.whole.machine];
      classic(p, { ...unit, module: m, spec, machine, voice:patch.voice, track:patch.track }, put, knob, id);
    }
    else if (book?.spec) sheet(p, book, m, put, knob);
    else if (spec || unit.whole.lab) {
      // A panel which is itself a drawing. Its exposed inputs stand under the glass.
      p.w = spec?.w || unit.whole.w; p.h = spec?.h || unit.whole.h;
      const n = Math.min(14, m.knobs.length), rows = Math.ceil(m.knobs.length / n), h = Math.min(90, p.h * .65 / rows);
      p.screen = [18, 18, p.w - 36, p.h - rows * h - 44];
      m.knobs.forEach((k, i) => knob(m, k, { as: 'knob', x: (i % n + .5) * p.w / n, y: p.h - h * (rows - Math.floor(i / n) - .4), w: p.w / n, r: h * .24, cap: '#dcd6be' }));
    }
  }
  if (!p.w) modular(p, g, rack, put, knob, dial);
  if (!p.plates.length) p.plates.push([0, 0, p.w, p.h, '#313941', 'satin']);
  const jacks = new Set(p.controls.filter(q => q.kind === 'jack').map(q => q.param));
  for (const c of rack.cables) if (jacks.has(key(c.from)) && jacks.has(key(c.to))) p.cables.push([key(c.from), key(c.to), c.kind]);
  return p;
}

/** what puts a part and a knob on list P, each knob with the dial its module gives it @param {SynthCut} p @param {SynthCutDialOf} dial @returns {SynthCutHands} */
function hands(p, dial) {
  /** @type {SynthCutHands['put']} */
  const put = (kind, x, y, r, param, extra) => { p.controls.push({ kind, x, y, r, param, ...extra }); };
  /** @type {SynthCutHands['knob']} */
  const knob = (m, k, c) => {
    const d = dial(m, k), kind = c.as || d.kind;
    const as = /^(fader|slider|across|wheel)$/.test(kind) ? 'slider' : /^(choice|knob)$/.test(kind) ? 'knob' : 'switch';
    const r = c.r || (as === 'slider' ? 11 : Math.min(16, (c.w || 30) * .37, (c.h || 32) * .37));
    put(as, c.x, c.y, r, k.node + '.' + k.param, {
      node: k.node, field: k.param, value: k.value, dial: d, model: c.model || (kind === 'choice' ? 'selector' : 'knurl'),
      cap: c.cap, point: c.point, text: label(c.label ?? k.name), width: c.w, height: c.h,
      steps: c.names?.length || d.names?.length, across: kind === 'across', rocker: /switch|paddle/.test(kind)
    });
  };
  return { put, knob };
}

function classic(p, face, put, knob, id) {
  const { spec: s, module: m } = face, line = s.line;
  p.w = s.w; p.h = s.h; p.face = s.face; p.keys = s.keys;
  // Only the visible leaf of a bank occupies its sockets. Wheels beside the keys go on the level key shelf.
  const leaf = face.voice != null ? 'v' + face.voice : s.controls.find(c => c.leaf === 'v0')?.leaf || s.controls.find(c => c.leaf)?.leaf;
  const drum = face.machine && new Map(root.S88DrumMachines.params(face.track).map(q => [q.key,q]));
  for (const c of [...s.controls, ...(s.wheels || []).map(q => ({ ...q, as: 'wheel', h: 92 }))]) {
    if (c.leaf && c.leaf !== leaf) continue;
    if (drum && c.voice) {
      const param = c.voice + '.' + c.k, d = drum.get(param);
      put('knob', c.x, c.y, c.r || 13, param, { text: label(c.label), cap: c.cap, point: c.point, model: c.model,
        width: c.w, drum: true,
        tip: root.S88L10n.t('drum-key-knob-tip', { name: c.voice + ' ' + c.label }),
        dial: { scale: 1, min: d?.min ?? 0, max: d?.max ?? 10 }, value: d?.value ?? 0 });
      continue;
    }
    const k = m.knobs.find(q => c.voice ? q.node === c.voice && q.param === c.k : q.node.endsWith('.i_' + c.k) || q.name === c.k.toUpperCase());
    if (k) knob(m, k, { ...c, as: c.as || 'knob', r: c.r || (!c.as ? 15 : undefined) });
  }
  for (const j of s.jacks || []) {
    const q = m.jacks.find(a => j.o ? a.node.endsWith('.o_' + j.o) : a.node.endsWith('.i_' + j.k + '_in') || j.k === 'in' && a.node.endsWith('.i_in'));
    if (q) put('jack', j.x, j.y, 9, key(q), { text: label(j.label), out: !!j.o });
  }
  // Ask the face for its plates and its engraved rules with a measuring pen. Skip canvas pictures.
  const pen = {
    plate(...a) { p.plates.push(a.slice(0, 6)); return ''; },
    line(...a) { p.lines.push(a); return ''; },
    word(t, x, y, o = {}) { if (o.size >= 9 && t) p.words.push([label(t), x, y, o.size, o.anchor, o.width]); return ''; },
    path: () => '', ink: () => '', screw: () => '', glow: () => '', jewel: () => ''
  };
  if (!s.lay?.box || s.lay.scene || s.lay.box[0]) {
    const body = s.body(pen, face);
    p.glass = /dp-house is-([a-z]+)/.exec(body)?.[1];
    p.arms = (String(body).match(/data-cd-arm=/g) || []).length;
    // A scene can have more than one separate piece of glass in its drawing area. A canvas without a shine is no glass: it draws on the panel itself.
    const holes = [...String(body).matchAll(/<canvas class="dp-light[^>]*?left:([.\d]+)px;top:([.\d]+)px;width:([.\d]+)px;height:([.\d]+)px[^>]*><\/canvas>\s*<i class="dp-shine/g)];
    if (holes.length) p.screens = holes.map(a => a.slice(1).map(Number));
  }
  s.print?.(pen, face);
  p.screen = s.lay?.box;
  if (!p.screen && !s.keys && !line) p.screen = p.plates.find(a => a[2] < p.w * .75 && a[3] > p.h * .5)?.slice(0, 4);
  if (s.programs) {
    // As ui/kit/classic-panel.js places them: a bank's keys, then its programs.
    const q = s.programs, n = q.per || 8, row = !q.first, y = row ? q.y + q.h / 2 : q.y, r = row ? 16 : 10;
    put('switch', q.x + (row ? 99 : 72), y, r, 'program.bank', { cap: q.cap, text: root.S88L10n.t('hud-bank') });
    for (let i = 0; i < n; ++i) put('switch', row ? q.x + 164 + i * 40 : q.first + i * q.by, y, r, 'program.' + i,
      { cap: q.cap, text: String(i + 1), active: q.list?.indexOf(id) % n === i });
  }
  if (line?.pegs) {
    p.steps = 49; p.low = line.low;
    p.keys = { x: line.x, y: s.h - 94, low: line.low, high: line.low + 48, w: line.col * 49 };
    p.screen = [line.x, line.y + 12, line.col * 49, p.keys.y - line.y - 32];
  } else if (s.drums) {
    const D = root.S88ClassicDrums, q = s.drums, b = D.mapBox;
    p.steps = 16;
    p.drums = true;
    p.screen = [b.x, q.y+b.y, b.w, b.h];
    p.screens = [p.screen];
    p.rows = q.order.map(k => face.machine.voices[k][0]);
    for (const [t, x, y] of D.rowWords()) p.words.push([t, x, q.y+y, 13, 'middle', 86]);
    const key = (id, text, x, y, w, h, cap, tip) =>
      put('switch', x, y, w/2, id, { pad: true, height: h, cap, text, tip, drum: true });
    const short = { TAMBOURINE: 'TAMB', SIDESTICK: 'X STK', COWBELL: 'BELL', MARACAS: 'MAR',
      CYMBAL: 'CYM', CLAVES: 'CLV', CABASA: 'CAB', 'CLOSED HAT': 'CL HAT' };
    for (const k of D.layout(q, face.machine)) {
      const text = k.w < 60 && k.id.startsWith('voice.') ? short[k.text] || k.text : k.text.replace(/^(\S+) \1$/, '$1'); // (a pad that is called after its place, once)
      key(k.id, text, k.x, q.y+k.y, k.w, k.h, k.cap, k.tip);
    }
    if (q.at) {
      const { pic, beat } = q.at, cap = q.bench.keys, msg = root.S88L10n.t;
      if (pic) p.screens.push([pic.x, pic.y, pic.w, pic.h]);
      key('before', D.keyWord('beat-prev'), beat.x+25, beat.y+23, 50, 46, cap, msg('drum-beats-before'));
      key('nextBeat', D.keyWord('beat-next'), beat.x+beat.w-25, beat.y+23, 50, 46, cap, msg('drum-beats-next'));
      p.words.push([msg('drum-beats').toUpperCase(), beat.x+beat.w/2, beat.y+30, 15]);
      /** @type {DrumBenchAct[]} */ const acts = q.bench.acts || [];
      acts.forEach(([id, t, tip], i) => key(id, t(), q.at.acts.x + (i + .5) * q.at.acts.w, q.at.acts.y + 24, q.at.acts.w - 8, 48, cap, tip()));
      (q.bench.card || []).forEach(([id, t, tip], i) =>
        key(id, t, 71+i*146, beat.y+23, 94, 46, cap, tip));
    }
  } else if (line) {
    const x = line.x + (line.left || 0), dx = line.col || (s.w - 40) / 16;
    p.steps = 16;
    p.screen = [x, line.y, dx * 16, s.h - line.y - 92];
    for (let i = 0; i < 16; ++i) put('switch', x + (i+.5)*dx, s.h-48, dx*.38, 'step.'+i,
      { pad: true, cap: line.colours?.[i >> 2] || line.caps?.note,
        text: String(i+1), active: p.notes.some(n => n.s === i) });
  }
}

function sheet(p, book, m, put, knob) {
  const s = book.spec;
  p.w = 1180; p.h = 770; p.keys = s.keys;
  p.plates.push([0, 0, p.w, p.h, '#dbd6c8', 'satin']);
  for (const [as, list] of [['knob', s.knobs], ['slider', s.sliders], ['switch', s.rockers]]) for (const c of list || []) {
    const dest = book.wire[c.id]?.split(' ')[0];
    const k = m.knobs.find(q => q.node.split('>').pop() + '/' + q.param === dest);
    const y = c.y + (c.h || 0) / 2, r = c.r || 14;
    if (k) knob(m, k, { ...c, y, r, as, cap: c.color, w: r * 3 });
    else put(as, c.x, y, r, c.id, { text: label(c.label), cap: c.color, height: c.h, value: c.val ?? +c.on });
  }
  for (const b of [...s.bars || [], ...s.steps || [], ...s.drawbars || []]) {
    const dx = b.w / b.count;
    for (let i = 0; i < b.count; ++i) put(b.h < 50 ? 'switch' : 'slider', b.x + (i + .5) * dx, b.y + b.h / 2,
      Math.min(14, dx * .36), b.id + '.' + i, { value: b.def[i], cap: b.color, height: b.h, pad: b.h < 50 });
  }
  p.screens = (s.plots || []).map(q => [q.x, q.y, q.w, q.h]);
}

// An instrument in one piece that stands in a case beside others: its own face, as large as the rows it takes. Its keys and its
// wheels stay behind, for a case has one keyboard.
/** @param {SynthCut} p @param {MicroGraph} g @param {RackModuleExt} m @param {SynthCutDialOf} dial @param {number} x @param {number} y @param {number} w @param {number} h */
function whole(p, g, m, dial, x, y, w, h) {
  /** @type {S88WholesTypedApi} */
  const wholes = root.S88Wholes, unit = wholes.list(g).find(q => q.name === m.name);
  if (!unit || unit.whole.machine) return null;
  /** @type {ClassicPanelDef | undefined} */
  const s = root.S88Classics.defs[unit.whole.unit || unit.whole.id];
  if (!s?.controls.length) return null;
  /** @type {SynthCut} */
  const q = { w: 0, h: 0, plates: [], controls: [], words: [], lines: [], cables: [], notes: [] };
  const { put, knob } = hands(q, dial);
  classic(q, { ...unit, module: m, spec: { ...s, wheels: [] } }, put, knob, '');
  // (its jacks stand in the strip that its keys have left, those that take on the left)
  /** @type {Map<string, string>} */
  const own = new Map(); for (const j of unit.whole.jacks) own.set('.i_' + j.port, j.name); for (const [port, name] of unit.whole.outs) own.set('.o_' + port, name);
  const tail = (/** @type {RackJackT} */ j) => j.node.slice(j.node.lastIndexOf('.')), jacks = m.jacks.filter(j => j.wired || own.has(tail(j)));
  if (!s.jacks?.length) jacks.forEach((j, i) => put('jack', (i + .5) * q.w / jacks.length, q.h - 46, 15, key(j), { text: label(own.get(tail(j)) || j.name), out: j.dir === 'out', width: q.w / jacks.length }));
  const k = Math.min(w / q.w, h / q.h), X = (/** @type {number} */ v) => x + v * k, Y = (/** @type {number} */ v) => y + v * k;
  for (const [a, b, c, d, ...rest] of q.plates) p.plates.push([X(a), Y(b), c * k, d * k, ...rest]);
  for (const [a, b, c, d, ...rest] of q.lines) p.lines.push([X(a), Y(b), X(c), Y(d), ...rest]);
  for (const [t, a, b, size, anchor, wide] of q.words) p.words.push([t, X(a), Y(b), size * k, anchor, wide && wide * k]);
  for (const c of q.controls) p.controls.push({ ...c, x: X(c.x), y: Y(c.y), r: c.r * k, ...(c.width && { width: c.width * k }), ...(c.height && { height: c.height * k }) });
  const screens = p.screens || (p.screens = []); for (const [a, b, c, d] of q.screens || (q.screen ? [q.screen] : [])) screens.push([X(a), Y(b), c * k, d * k]);
  p.glass = p.glass || q.glass;
  return { w: q.w * k, h: q.h * k };
}

function modular(p, g, rack, put, knob, dial) {
  const { S88RackCase: K, S88RackFaces: F, S88RackDress: D, S88HundredPanel: H, S88RackPanel: M, S88Racks: R } = root;
  const places = g.case && new Map(K.places(g).list.map(q => [q.name, q]));
  const rows = [], stride = (g.matrix ? M.PANEL + 60 : K.H + 4) + 12;
  p.modular = true; p.modules = []; p.scale = g.case ? .508 / K.HP : .052;
  for (const m of rack.modules) {
    if (!m.knobs.length && !m.jacks.length) continue;
    const at = places?.get(m.name), row = at?.row ?? (m.name === 'OUT' ? Math.max(0, rows.length - 1) : m.row || 0);
    const x = at ? at.x * K.HP : rows[row] || 0, y = row * stride;
    const own = at?.rows && whole(p, g, m, dial, x, y, at.hp * K.HP, at.rows * stride - 12);
    if (own) { rows[row] = x + own.w; p.w = Math.max(p.w, x + own.w, (g.case?.hp || 0) * K.HP); p.h = Math.max(p.h, y + own.h); continue; }
    const look = R.lookOf(g, F.styleOf(m)), d = k => dial(m, k);
    const layout = g.matrix ? matrix(g, m, dial) : H.has(m) ? H.layout(m, d, false) :
      g.case ? K.panel(m, d) : K.layout(m, d, { face: F.of(m), size: k => F.size(m, k.name) });
    const { w, h } = layout;
    rows[row] = x + w;
    p.w = Math.max(p.w, x + w, (g.case?.hp || 0) * K.HP); p.h = Math.max(p.h, y + h);
    p.plates.push([x + 1, y, w - 2, h, at?.plate || look.plate, look.metal]);
    const first = p.controls.length;
    p.modules.push({ name: m.name, x, y, w, h });
    p.words.push([label(m.name), x + w / 2, y + 16, 9, 'middle', w - 8, D.letters(m)]);
    p.lines.push([x + 5, y + 25, x + w - 5, y + 25]);
    const draw = (a, px, py, cw, ch) => {
      if (!a) return;
      const X = x + px, Y = y + py;
      if (a.jack) return put('jack', X, Y, a.r || 9, key(a.jack), { cap: F.jack(m, a.jack), text: label(a.name), out: a.jack.dir === 'out', width: cw });
      if (!a.knob) return;
      const [model, cap] = D.knobOf(m, a.name, look);
      const r = a.r || a.at?.[2] || Math.min(({ lg: 30, md: 23 })[a.size] || 16, cw * .36, ch * .32);
      knob(m, a.knob, { as: a.kind, x: X, y: Y, w: cw, h: ch, r: a.kind === 'slider' ? 10 : r,
        model: a.at ? (r > 21 ? 'bell' : 'dome') : a.kind === 'choice' ? 'selector' : model,
        cap: ({time:'#1a1b1e',level:'#2d567f',bend:'#8c2a22',chance:'#b8862f'})[a.cap] || a.cap || (a.kind === 'knob' ? cap : D.capOf(m, a.name, look)) });
    };
    for (const c of layout.cells) draw(c.part, c.x + c.w / 2, c.y + 37 + (c.part.jack ? 14 : c.h / 2), c.w, c.h);
    for (const t of layout.tables) for (const q of t.rows) q.cells.forEach((a, i) => draw(a, t.x + t.gutter + t.cw * (i + .5), 37 + q.y + q.h / 2, t.cw, q.h));
    for (const [i, a] of (layout.items?.plates || []).entries()) put('key', x + a[0] + a[2] / 2, y + a[1] + a[3] / 2, a[2] * .45, 48 + i, { pad: true, height: a[3] });
    const lamps = F.lamps(m, g);
    lamps.slice(0, Math.floor(w / 10)).forEach((l, i) => put('lamp', x + w - 6 - i * 10, y + 31, 3, m.name + ':' + l.of, { cap: l.col, active: l.set }));
    for (const q of p.controls.slice(first)) q.mod = m.name;
    if (/\bKEYBOARD\b/.test(m.name)) p.keys = { low: 36, high: 96 };
  }
}

// Matrix slots share the packed module's horizontal registration. Use the lower rail for sockets.
function matrix(g, m, dial) {
  const M = root.S88RackPanel, L = M.pack(M.spec(m, { g, dial }));
  const cells = L.items.map(c => ({ ...c, y: c.y - 13, part: { ...c.c, r: c.r } }));
  m.jacks.forEach((jack, i) => {
    const w = L.W / m.jacks.length;
    cells.push({ x: i * w, y: M.PANEL - 4, w, h: 28, part: { jack, name: jack.name, r: Math.min(w * .4, 8) } });
  });
  return { w: L.W, h: M.PANEL + 60, cells, tables: [] };
}
root.S88SynthPanel = { panel };
})(typeof window !== 'undefined' ? window : globalThis);
