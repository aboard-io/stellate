// THE SYNTH BOOK, HEARD: a record of the book made into a song of one track, so that the page (ui/synthbook/page.js) and the
// audit in node (tools/synthbook.mjs) play the same thing in the same engine. It never touches the open song.
// Defines S88SynthbookPlay:
//   settings(name)            the settings the source itself declares, by name: [{ name, about, now, lo, hi, choices }]
//                             NAME is a sound of the library ("patches:clarinet-model") or a drawing ("page:theremin")
//   await song(record, o)     the song. o.set { name: value } on top of the record's own sound, o.notes, o.gain in dB
//   riff(record)              its notes and how fast: { notes, len, bpm }
// A record says a setting by the name its source gives it: a layer's as its panel shows it (TONGUE), any other of the
// sound by its place (patch.sympathy). A drawing's are the controls drawn on it (vibDepth), or a place in its rack.
// "model" is the model itself: what shape of pipe, which instrument's strings.
(function (root) {
'use strict';
const clone = v => JSON.parse(JSON.stringify(v));
const M = () => root.S88, O = () => root.S88Ops;
const pageOf = name => root.S88SynthbookLab.PAGES.find(p => 'page:' + p.id === name);
const fold = s => String(s).toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^-|-$/g, '');

// ---- a sound of the library
const kept = new Map();
/** the song of a library sound with no notes in it, made once */
async function bare(name) {
  if (!kept.has(name)) {
    const item = root.S88Library.get(name);
    if (!item) throw new Error('The library has no ' + name);
    const ops = await root.S88SoundKinds.itemOps(0, item);
    kept.set(name, root.S88Audition.plain(root.S88Audition.sample(ops, { notes: [] })));
  }
  return clone(kept.get(name));
}
/** what a layer calls each of its settings, and where it is */
function layerOf(op, k) {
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
const machine = name => String(name).startsWith('racks:');
const knobsOf = song => root.S88Hosts.params(song, 0).filter(q => !q.main && /\.i_[a-z0-9_]+\.v$/.test(q.key)).map(q => ({
  name: q.key.replace(/^.*\.i_([a-z0-9_]+)\.v$/, '$1'), label: q.label, about: '', key: q.key, scale: q.scale, lo: q.min / q.scale, hi: q.max / q.scale, now: q.value / q.scale, def: q.def / q.scale }));
function turn(song, set) {
  for (const [name, value] of Object.entries(set)) {
    const q = knobsOf(song).find(k => k.name === name);
    if (!q) throw new Error('This instrument has no setting ' + name);
    if (typeof value !== 'number' || value < q.lo - 1e-9 || value > q.hi + 1e-9) throw new Error(name + ' cannot be ' + value);
    const { ops, error } = root.S88Hosts.setOps(song, 0, q.key, value * q.scale);
    if (error) throw new Error(error);
    song = O().applyAll(song, ops);
  }
  return song;
}
/** every place in a song's sound that NAME means: one in each layer that has it */
function placesOf(song, name) {
  const patch = song.tracks[0].patch;
  if (name.startsWith('patch.')) {
    const path = name.slice(6).split('.').map(k => (/^\d+$/.test(k) ? +k : k)), s = root.S88Schema.at(['tracks', 0, 'patch', ...path]);
    return s && 'min' in s ? [{ name, path, lo: s.min, hi: s.max, def: s.def, about: '' }] : [];
  }
  return patch.ops.flatMap((op, k) => (op.type === 'OFF' ? [] : layerOf(op, k))).filter(s => s.name === name);
}
const valueAt = (song, path) => path.reduce((o, k) => (o == null ? o : o[k]), song.tracks[0].patch);
function put(song, set) {
  for (const [name, value] of Object.entries(set)) {
    const places = placesOf(song, name);
    if (!places.length) throw new Error('This sound has no setting ' + name);
    for (const { path, choices, lo, hi } of places) {
      const v = choices ? choices.indexOf(value) : value;
      if (choices ? v < 0 : !(v >= lo && v <= hi)) throw new Error(name + ' cannot be ' + value);
      song = O().apply(song, O().set(['tracks', 0, 'patch', ...path], v));
    }
  }
  return song;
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
async function drawn(page, set) {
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
function keyOf(name) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(name + ' is not a note');
  return STEPS[m[1]] + { '#': 1, b: -1, '': 0 }[m[2]] + 12 * (+m[3] + 1);
}
/** the riff of a record; a drawing plays the tune that is drawn */
async function riff(record) {
  const page = pageOf(record.sound);
  if (record.play.riff) return { ...notesOf(record.play.riff), bpm: record.play.bpm };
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
  s.master = Math.min(127, s.master);
  s.tracks[0].patch.gain = Math.max(-24, Math.min(24, (s.tracks[0].patch.gain || 0) + gain));
  return s;
}
/** the settings a source declares */
async function settings(name, set = {}) {
  const page = pageOf(name);
  if (page) {
    const sheet = root.S88SynthbookLab.sheetOf(page);
    return [...root.S88SynthbookLab.controls(page.id)].map(([k, c]) => ({ name: k, label: c.name, about: '', lo: 0, hi: 1, now: set[k] ?? sheet[k], flag: c.flag }));
  }
  if (machine(name)) return knobsOf(turn(await bare(name), set));
  const s = put(await bare(name), set), seen = new Map();
  s.tracks[0].patch.ops.forEach((op, k) => {
    if (op.type === 'OFF') return;
    for (const q of layerOf(op, k)) if (!seen.has(q.name)) seen.set(q.name, { ...q, now: valueAt(s, q.path) ?? q.def });
  });
  return [...seen.values()].map(q => (q.choices ? { ...q, now: q.choices[q.now || 0] } : q));
}
const API = { machine, settings, song, riff, keyOf, notesOf, pageOf, placesOf, bare };
root.S88SynthbookPlay = API;
if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
