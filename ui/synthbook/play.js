// THE SYNTH BOOK, HEARD: a record of the book made into a song of one track, so that the page (ui/synthbook/page.js) and the
// audit in node (tools/synthbook.mjs) play the same thing in the same engine. It never touches the open song.
// Defines S88SynthbookPlay:
//   settings(name)            the settings the source itself declares, by name: [{ name, about, now, lo, hi, choices }]
//                             NAME is a sound of the library ("patches:clarinet-model") or a drawing ("page:theremin")
//   await song(record, o)     the song. o.set { name: value } on top of the record's own sound, o.notes, o.gain in dB
//   works(name), through(page, { set, input, on })   whether NAME is an effect; the song of a dry sound (DRY) through it, or past it
//   riff(record)              its notes and how fast: { notes, len, bpm }
// A record says a setting by the name its source gives it: a layer's as its panel shows it (TONGUE), any other of the
// sound by its place (patch.sympathy). A drawing's are the controls drawn on it (vibDepth), or a place in its rack.
// "model" is the model itself: what shape of pipe, which instrument's strings.
(function (root) {
'use strict';
const clone = (/** @type {unknown} */ v) => JSON.parse(JSON.stringify(v));
const M = () => root.S88, O = () => root.S88Ops;
const pageOf = (/** @type {string} */ name) => root.S88SynthbookLab.PAGES.find(p => 'page:' + p.id === name);
const fold = (/** @type {string} */ s) => String(s).toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^-|-$/g, '');

// ---- a sound of the library
const kept = new Map(), bodies = new Map();
/** a model of the engine by itself, in one layer of a plain patch: "op:SPECTRA.GRAINS", "op:OSC"; or a layer of the library: "ops:Glass grains" */
const layer = (/** @type {string} */ name) => /^ops?:/.test(name);
async function oneLayer(/** @type {string} */ name) {
  const m = M(), [type, which] = name.slice(name.indexOf(':') + 1).split('.'), models = (m.KINDS[type] || {}).models || [];
  let op = null;
  if (name.startsWith('ops:')) {
    const item = root.S88Library.get(name), all = item && await root.S88L.presetsReady('ops');
    op = item && (root.S88Library.named(all || root.S88L.loadPresets('ops'), item.name) || {}).op;
  } else if (m.OPTYPES.includes(type) && (!which || models.includes(which))) op = { type, wave: Math.max(0, models.indexOf(which)), level: 100, ratio: 3, keytrack: 1 };
  if (!op) throw new Error('The engine has no ' + name);
  const song = root.S88Audition.plain(root.S88Audition.sample(() => [], { notes: [] }));
  song.tracks[0].patch = m.patch({ name: name.slice(0, 24), algo: 11, cut: 127, ops: [m.op(clone(op))] });
  return song;
}
/** the song of a library sound with no notes in it, made once */
async function bare(/** @type {string} */ name) {
  if (!kept.has(name) && layer(name)) kept.set(name, await oneLayer(name));
  if (!kept.has(name) && name.startsWith('thing:')) {
    const song = await bare('op:OSC'); kept.set(name, O().applyAll(song, root.S88Hosts.mountOps(song, 0, 'tabletop', { state: tableOf(name) })));
  }
  if (!kept.has(name)) {
    const item = root.S88Library.get(name);
    if (!item) throw new Error('The library has no ' + name);
    const ops = await root.S88SoundKinds.itemOps(0, item);
    const song = root.S88Audition.plain(root.S88Audition.sample(ops, { notes: [] })), patch = song.tracks[0].patch;
    // (an instrument keeps its own controls alone; the book shows what is behind them)
    if (patch?.instrument) {
      bodies.set(name, patch.instrument.id);
      song.tracks[0].patch = M().patch(root.S88FitJob.resonator(patch));
    }
    kept.set(name, song);
  }
  return clone(kept.get(name));
}
/** what a layer calls each of its settings, and where it is */
function layerOf(op, k) {
  if (op.instrument) {
    const def = M().INSTRUMENTS[op.instrument];
    return Object.keys(def.limits).map((key, i) => ({
      name: key, path: ['instrument', 'controls', key], lo: def.limits[key][0],
      hi: def.limits[key][1], def: def.defaults[i], about: ''
    }));
  }
  const { own, says } = root.S88Settings.layer(op), out = [];
  const models = (M().KINDS[op.type] || {}).models;
  if (models) out.push({ name: 'model', path: ['ops', k, 'wave'], choices: models.map(fold), about: '' });
  for (const key of own) {
    const s = root.S88Schema.at(['tracks', 0, 'patch', 'ops', k, key]);
    if (!s || !('min' in s)) continue;
    const { label, about } = says[key];
    out.push({ name: fold(label || key), path: ['ops', k, key], lo: s.min, hi: s.max, def: s.def, about: about || '' });
  }
  return out;
}
/** the settings of an instrument that is one module of a rack (racks:bellwether), each by the name its unit gives it. LO, HI and NOW
 *  are the engine's own */
const machine = (/** @type {string} */ name) => /^(racks|thing):/.test(name);
/** "thing:gong" is a thing of the Table, alone on it, tied to the way out: the keys play it, or, where something has to go in, the track does */
const T = () => root.S88Tabletop, onTable = tr => (tr.host?.id === 'tabletop' ? tr.host.state.things.find(q => !T().plain(q.kind)) : null);
function tableOf(/** @type {string} */ name) {
  const k = T().kind(name.slice(6)); if (!k || T().plain(k.id)) throw new Error('The Table has no ' + name);
  return T().state({ things: [['in', -60, 0, 0], [k.id, 0, 0, k.faces ?? 90], ['out', 60, 0, 0]].map(([kind, x, y, turn], slot) => ({ slot, kind, x, y, turn, set: {} })),
    strings: [...(k.ins.length ? [[0, 0, 1, 0]] : []), ...(k.outs.length ? [[1, 0, 2, 0]] : [])], from: k.ins.length && k.id !== 'marimba' ? 'TRACK' : 'KEYS', chosen: 1 });
}
// Some fitted Room players expose only loudness. Let the book isolate
// the bands of their sound with the track's own equalizer.
function roomKnobs(track) {
  const thing = onTable(track), kind = T().kind(thing.kind);
  const knobs = kind.dials.map(d => ({ name: d.id, label: d.name, about: d.about || '', lo: 0, hi: 100, def: d.rest, now: T().value(thing, d.id), shown: v => T().shown(d, v) }));
  if (kind.native === 'fitted' || kind.id === 'needleplate') {
    for (const band of ['low', 'mid', 'high', 'cut', 'top']) {
      const def = M().EQ_DEFAULTS()[band] ?? 0;
      knobs.push({ name: 'eq.' + band, label: band, lo: 0, hi: 127, def, now: track.eq?.[band] ?? def });
    }
  }
  return knobs;
}
const knobsOf = (song, t = 0) => (onTable(song.tracks[t]) ? roomKnobs(song.tracks[t]) : root.S88Hosts.params(song, t).filter(q => !q.main && /\.i_[a-z0-9_]+\.v$/.test(q.key)).map(q => ({
  name: q.key.replace(/^.*\.i_([a-z0-9_]+)\.v$/, '$1'), label: q.label, about: '', key: q.key, scale: q.scale, lo: q.min / q.scale, hi: q.max / q.scale, now: q.value / q.scale, def: q.def / q.scale })));
function turn(song, set, t = 0) {
  for (const [name, value] of Object.entries(set)) {
    const q = knobsOf(song, t).find(k => k.name === name);
    if (!q) throw new Error('This instrument has no setting ' + name);
    if (typeof value !== 'number' || value < q.lo - 1e-9 || value > q.hi + 1e-9) throw new Error(name + ' cannot be ' + value);
    if (onTable(song.tracks[t])) {
      if (name.startsWith('eq.')) {
        const eq = { ...M().EQ_DEFAULTS(), ...song.tracks[t].eq, on: 1, [name.slice(3)]: value };
        song = O().apply(song, O().set(['tracks', t, 'eq'], eq));
        continue;
      }
      const { host } = song.tracks[t], thing = onTable(song.tracks[t]), things = host.state.things.map(x => (x === thing ? { ...x, set: { ...x.set, [name]: value } } : x));
      song = O().apply(song, O().set(['tracks', t, 'host'], { ...host, state: T().state({ ...host.state, things }) })); continue;
    }
    const { ops, error } = root.S88Hosts.setOps(song, t, q.key, value * q.scale);
    if (error) throw new Error(error);
    song = O().applyAll(song, ops);
  }
  return song;
}
/** every place in a song's sound that NAME means: one in each layer that has it */
function placesOf(song, /** @type {string} */ name, t = 0) {
  const patch = song.tracks[t].patch;
  if (name.startsWith('patch.')) {
    const path = name.slice(6).split('.').map(k => (/^\d+$/.test(k) ? +k : k)), s = root.S88Schema.at(['tracks', 0, 'patch', ...path]);
    return s && 'min' in s ? [{ name, path, lo: s.min, hi: s.max, def: s.def, about: '' }] : [];
  }
  return M().layers(patch).flatMap((op, k) => (op.type === 'OFF' ? [] : layerOf(op, k))).filter(s => s.name === name);
}
const valueAt = (song, path) => path.reduce((o, k) => (o == null ? o : o[k]), song.tracks[0].patch);
function put(song, set, t = 0) {
  for (const [name, value] of Object.entries(set)) {
    const places = placesOf(song, name, t);
    if (!places.length) throw new Error('This sound has no setting ' + name);
    for (const { path, choices, lo, hi } of places) {
      const v = choices ? choices.indexOf(value) : value;
      if (choices ? v < 0 : !(v >= lo && v <= hi)) throw new Error(name + ' cannot be ' + value);
      song = O().apply(song, O().set(['tracks', t, 'patch', ...path], v));
    }
  }
  return song;
}

// ---- an effect, on a dry sound
const works = (/** @type {string} */ name) => /^(effect|circuit):/.test(name);
const circuits = new Map();
async function machineOf(/** @type {string} */ name) {
  const m = M(), [, kind, id] = /^(\w+):(.+)$/.exec(name);
  if (kind === 'circuit') {
    if (!circuits.has(id)) circuits.set(id, JSON.parse(await root.S88L.fetchText('micro/' + id + '.json') || 'null'));
    const c = circuits.get(id);
    if (!c) throw new Error('There is no ' + name);
    return { circuit: c, insert: m.insert({ type: 'USER', prog: 0, p: c.defaults.slice(0, 16) }), params: c.knobs.slice(0, 16).map((k, i) => ({ id: fold(k), label: k, min: 0, max: 100, def: c.defaults[i] })) };
  }
  const t = m.INSERT_TYPES.find(x => x.name === id);
  if (!t || id === 'OFF') throw new Error('The engine has no ' + name);
  return { insert: m.insert({ type: id }), params: t.params };
}
/** the insert as SET has it. Its settings go by the id each has in the engine's own table, and "mix" is how much of it is heard */
function dialled({ insert, params }, set) {
  for (const [name, value] of Object.entries(set)) {
    const i = params.findIndex(q => q.id === name), q = name === 'mix' ? { min: 0, max: 100 } : params[i];
    if (!q) throw new Error('This effect has no setting ' + name);
    if (typeof value !== 'number' || value < q.min || value > q.max) throw new Error(name + ' cannot be ' + value);
    if (name === 'mix') insert.mix = value; else insert.p[i] = value;
  }
  return insert;
}
/** the dry sounds, each a round of two bars. "track" is the chosen track of the open song, with what it has on it */
const DRY = {
  voice: { sound: 'patches:soprano-sung', riff: 'E4- G4 A4 G4- _ E4 D4 E4 G4 E4 D4- _- ' },
  drums: { sound: 'kits:boom-kit' },
  chord: { sound: 'patches:poly-synth', riff: 'C3+G3+D#4- _ C3+G3+D#4 _- C3+G3+D#4 _ G#2+D#3+C4- _ G#2+D#3+C4 _-' },
  noise: { sound: 'op:OSC', riff: 'C3= _- C3= _- C3-' }
};
async function dry(input) {
  if (input === 'track') return chosen();
  const d = DRY[input] || DRY.chord;
  let s;
  if (d.riff) {
    s = await bare(d.sound);
    if (input === 'noise') s.tracks[0].patch.ops[0].wave = M().W.NOISE;
    const { notes, len } = notesOf(d.riff);
    Object.assign(s.tracks[0].patterns[0], { len, notes: notes.map(n => M().note(n)) });
    s.bpm = 110;
  } else {
    if (!kept.has(d.sound)) kept.set(d.sound, root.S88Audition.plain(root.S88Audition.sample(await root.S88SoundKinds.itemOps(0, root.S88Library.get(d.sound)), {}, { drums: true })));
    s = clone(kept.get(d.sound));
  }
  s.tracks[0].inserts = [];
  return s;
}
function chosen() {
  const m = M(), open = m.song, t = root.S88App?.t ?? root.S88C?.ctx?.().t ?? 0, tr = open && open.tracks[t], pat = tr && tr.mode !== 4 && (tr.patterns[tr.cur || 0]?.notes.length ? tr.patterns[tr.cur || 0] : tr.patterns.find(p => p.notes.length));
  if (!pat) throw new Error(root.S88L10n.t('synthbook-track-is-empty'));
  const s = root.S88Audition.plain(root.S88Audition.sample(() => [], { notes: [] }));
  Object.assign(s, { bpm: open.bpm, swing: open.swing, micro: clone(open.micro || []), tables: clone(open.tables || []) });
  s.tracks[0] = { ...s.tracks[0], ...clone(tr), sends: [], sendPre: [], clips: [], mute: 0, solo: 0, cur: 0, patterns: [clone(pat)] };
  return s;
}
/** the round of a dry sound through the effect; through: false, past it */
async function through(record, { set = {}, input = record.input || 'chord', on = true } = {}) {
  const s = await dry(input), it = await machineOf(record.sound), insert = dialled(it, { ...record.set, ...set });
  insert.on = on ? 1 : 0;
  if (it.circuit) { s.micro = [...(s.micro || []), it.circuit]; insert.prog = s.micro.length - 1; }
  s.tracks[0].inserts = [...(s.tracks[0].inserts || []).filter(x => x && x.type !== 'OFF'), insert];
  return s;
}

// ---- a drawing of the book: its rack, or its drum machine, set as the drawing is
const built = new Map();
async function rackOf(page) {
  if (built.has(page.id)) return built.get(page.id);
  const L = root.S88L, src = await L.fetchText(page.rackPath);
  if (!src) throw new Error('The rack of ' + page.title + ' could not be read');
  const lib = async n => await L.fetchText('spl/libraries/' + n + '.spl') || L.fetchText('spl/libraries/modular/' + n + '.spl');
  const r = await root.S88Racks.run(src, { lib });
  if (!r.ok || !r.built.length) throw new Error(r.error || page.title + ' made no voice');
  built.set(page.id, r.built[0]);
  return r.built[0];
}
async function rackFor(page, set) {
  const Lab = root.S88SynthbookLab, R = root.S88Racks, sheet = Lab.sheetOf(page), places = new Map();
  for (const [name, value] of Object.entries(set)) {
    if (name in sheet) sheet[name] = value;
    else if (name.includes('/')) places.set(name, value);
    else throw new Error('The drawing of ' + page.title + ' has no ' + name);
  }
  let rack = { kit: true };
  if (page.kit) await root.S88L.presetsReady('kits');
  else {
    const b = await rackOf(page);
    let graph = clone(b.graph);
    Lab.set(graph, new Map([...Lab.places(page, sheet), ...places]));
    graph = R.retire(graph); // (what a drawing sets is no longer a knob of the rack's)
    const name = page.title.slice(0, 24), entry = R.entry(graph, name, b.about, b.entry && b.entry.gain);
    if (entry.error) throw new Error(entry.error);
    rack = { ...b, graph, entry, name };
  }
  return { rack, sheet };
}
async function drawn(page, set) {
  const Lab = root.S88SynthbookLab, { rack, sheet } = await rackFor(page, set);
  let song = root.S88Audition.plain(root.S88Audition.sample(() => [], { notes: [] }));
  song = O().applyAll(song, Lab.mount(song, 0, rack, page, sheet));
  return { song: root.S88Audition.plain(song), tune: Lab.tuneOf(page, sheet), bpm: Lab.bpmOf(page, sheet) };
}

// ---- the riff, and the song
const LONG = { '': 4, ',': 2, ';': 1, '-': 8, '=': 16 };
/** a riff as a record writes it: names of notes, a chord joined by +, a rest as _, and how long each is after it:
 *  nothing a beat, , a half, ; a quarter, - two, = four. A ! after it makes it heavy, a ? light. "G4 A4, B4, D5- _" */
function notesOf(text) {
  const notes = [];
  let at = 0;
  for (const word of text.trim().split(/\s+/)) {
    const m = /^([A-G0-9#b+_-]+?)([!?]?)([,;=-]?)$/.exec(word);
    if (!m) throw new Error('The riff has a note that cannot be read: ' + word);
    const l = LONG[m[3]];
    if (m[1] !== '_') for (const n of m[1].split('+')) notes.push({ s: at, n: keyOf(n), l: l * 0.94, v: { '!': 122, '?': 52 }[m[2]] || 92 });
    at += l;
  }
  return { notes, len: Math.ceil(at / 16) * 16 };
}
const STEPS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function keyOf(/** @type {string} */ name) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(name + ' is not a note');
  return STEPS[m[1]] + { '#': 1, b: -1, '': 0 }[m[2]] + 12 * (+m[3] + 1);
}
/** the riff of a record; a drawing plays the tune that is drawn */
async function riff(record) {
  const page = pageOf(record.sound);
  if (record.play?.riff) return { ...notesOf(record.play.riff), bpm: record.play.bpm };
  if (!page && record.record) {
    const t = await root.S88L.fetchText(`synthbook/records/${record.record}.json`);
    const rec = t && JSON.parse(t);
    if (rec?.play?.riff) return { ...notesOf(rec.play.riff), bpm: rec.play.bpm || 110 };
  }
  if (!page) return null;
  const { tune, bpm } = await drawn(page, record.set || {});
  return { ...tune, bpm };
}
async function song(record, { set = {}, notes = null, len = 32, bpm = 120, gain = 0 } = {}) {
  const page = pageOf(record.sound), all = { ...record.set, ...set };
  let s, own = notes;
  if (page) {
    const d = await drawn(page, all);
    s = d.song;
    // (steps are part of the drawing: with one taken out, they are other notes)
    if (page.notes && !record.play.riff) { own = notes && notes.length ? d.tune.notes : notes; if (own) len = d.tune.len; }
  } else if (machine(record.sound)) s = turn(await bare(record.sound), all);
  else s = put(await bare(record.sound), all);
  s.bpm = bpm;
  const p = s.tracks[0].patterns[0];
  p.len = len;
  p.notes = (own || []).map(n => M().note(n));
  // (at one loudness: the trim is on the track, after the sound)
  // Some Table machines sound even without a key and bypass patch gain.
  const trim = record.trim ?? (record.sound === 'thing:paired-disc' ? -14 : 0);
  s.master = Math.round(Math.min(127, s.master) * 10 ** (trim / 20));
  s.tracks[0].patch.gain = Math.max(-24, Math.min(24, (s.tracks[0].patch.gain || 0) + gain));
  return s;
}
/** what puts PAGE on track T of SONG, with its settings as SET has them: the ops of one step */
async function opsOf(record, set, song, t) {
  const all = { ...record.set, ...set }, name = record.sound;
  if (works(name)) {
    const it = await machineOf(name), insert = dialled(it, all), at = (song.tracks[t].inserts || []).filter(x => x && x.type !== 'OFF');
    const out = [];
    if (it.circuit) { const has = (song.micro || []).findIndex(m => m && m.name === it.circuit.name); insert.prog = has < 0 ? (song.micro || []).length : has; if (has < 0) out.push(O().set(['micro'], [...(song.micro || []), it.circuit])); }
    return [...out, O().set(['tracks', t, 'inserts'], [...at, insert])];
  }
  const page = pageOf(name);
  if (page) {
    if (page.kit) await root.S88L.presetsReady('kits');
    const { rack, sheet } = await rackFor(page, all);
    return root.S88SynthbookLab.mount(song, t, rack, page, sheet);
  }
  let first;
  // A pinned lesson also uses exposed resonator controls on fitted
  // patches. Carry that same patch over so the edits have a target.
  if (layer(name) || (record.pins && name.startsWith('patches:'))) first = [O().set(['tracks', t, 'mode'], 0), O().replaceSound(['tracks', t, 'patch'], (await bare(name)).tracks[0].patch)];
  else if (name.startsWith('thing:')) first = root.S88Hosts.mountOps(song, t, 'tabletop', { state: tableOf(name) });
  else first = await root.S88SoundKinds.itemOps(t, root.S88Library.get(name));
  if (typeof first === 'function') first = first(song);
  const there = O().applyAll(song, first), done = machine(name) ? turn(there, all, t) : put(there, all, t);
  // Dials edit only their own settings on the newly loaded track.
  return first.concat(O().diff(there.tracks[t], done.tracks[t], ['tracks', t]));
}
/** the settings a source declares */
async function settings(/** @type {string} */ name, set = {}) {
  if (works(name)) {
    const it = await machineOf(name), x = dialled(it, set);
    return [...it.params.map((q, i) => ({ name: q.id, label: q.label, about: '', lo: q.min, hi: q.max, def: q.def, now: x.p[i], ...(q.list ? { list: q.list } : {}) })),
      { name: 'mix', label: 'MIX', about: '', lo: 0, hi: 100, def: 100, now: x.mix }];
  }
  const page = pageOf(name);
  if (page && page.customMount) {
    // (it has no sheet: its settings are the places in its rack, as "walnut.i_cutoff/v")
    const { song: s } = await drawn(page, set);
    return root.S88Hosts.params(s, 0).filter(q => !/^k\//.test(q.key)).map(q => { const k = q.scale || 1; return { name: q.key.replace(/^.*>/, '').replace(/\.(\w+)$/, '/$1'), label: q.label, about: '', lo: q.min / k, hi: q.max / k, def: q.value / k, now: q.value / k }; });
  }
  if (page) {
    const sheet = root.S88SynthbookLab.sheetOf(page);
    return [...root.S88SynthbookLab.controls(page.id)].map(([k, c]) => ({ name: k, label: c.name, about: '', lo: 0, hi: 1, now: set[k] ?? sheet[k], flag: c.flag }));
  }
  if (machine(name)) return knobsOf(turn(await bare(name), set));
  const s = put(await bare(name), set), seen = new Map();
  M().layers(s.tracks[0].patch).forEach((op, k) => {
    if (op.type === 'OFF') return;
    for (const q of layerOf(op, k)) if (!seen.has(q.name)) seen.set(q.name, { ...q, now: valueAt(s, q.path) ?? q.def });
  });
  return [...seen.values()].map(q => (q.choices ? { ...q, now: q.choices[q.now || 0] } : q));
}
const API = { body: (/** @type {string} */ name) => bodies.get(name), opsOf, machine, works, machineOf, dialled, through, dry, DRY, settings, song, riff, keyOf, notesOf, pageOf, placesOf, bare };
root.S88SynthbookPlay = API;
if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
