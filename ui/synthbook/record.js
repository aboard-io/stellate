// THE SYNTH BOOK'S FORM: what a record of the book must hold, and the checker that reads one. A record is a JSON file in
// ui/synthbook/records, in a folder for its family: its id is its path there (model/wind/clarinet). It says what defines a
// sound; the sound itself, its settings and how far they go stay in the source, and a record that repeats one is refused.
// Read by the page (ui/synthbook/page.js), the audit and the index (tools/synthbook.mjs). Defines S88SynthbookForm:
//   FAMILIES                  folder -> the name the contents give it, in the order of the book
//   SHAPE                     every field: what it is, and whether it must be there
//   shape(record, id)         the faults that show in the record alone: [ "defines 2: ..." ]
//   await check(record, id, others)   those, and the faults that only its source shows
//   WEIGHTS, SURE, GOES       the two touches the audit plays; how sure a line of history is; the ways a measure can go
(function (root) {
'use strict';
const FAMILIES = {
  'model/struck': 'Struck', 'model/plucked': 'Plucked', 'model/bowed': 'Bowed',
  'model/wind': 'Reeds and flutes', 'model/free-reed': 'Free reeds', 'model/brass': 'Brass',
  'model/skin': 'Skins', 'model/electric': 'Electric', 'voice': 'Voices',
  'synth/prehistory': 'Before the synthesizer', 'synth/modular': 'Modular', 'synth/analog': 'Analog',
  'synth/digital': 'Digital', 'synth/sampling': 'Sampling', 'effect': 'Effects', 'table': 'Tables'
};
const WEIGHTS = [50, 105];
const LINKS = ['makes', 'shapes', 'stands'];
const GOES = ['up', 'down'];
const SURE = { known: 'on record', likely: 'most likely', told: 'as it is told' };

// ---- what each field is. say: a sentence or more; [n, m] how many characters
const text = (lo, hi) => ({ is: 'text', lo, hi });
const SHAPE = {
  id: { must: true, ...text(3, 80), about: 'its path in the records folder' },
  title: { must: true, ...text(2, 40), about: 'the name at the top of the page' },
  sentence: { must: true, ...text(12, 110), about: 'what it is, in one plain sentence' },
  sound: { must: true, ...text(5, 80), about: 'what plays it: patches:NAME of the library, racks:NAME, op:TYPE[.MODEL], an instrument that is one module, or page:NAME, a drawing' },
  also: { is: 'list', about: 'the other sounds of the library that this record speaks for' },
  set: { is: 'settings', about: 'where the record stands, if not where the source does' },
  chain: { must: true, is: 'chain', about: 'what makes the sound, what shapes it, where it stands' },
  play: { must: true, is: 'play', about: 'the three keys of the audit, a riff of its own, how it wants to be played' },
  question: { must: true, ...text(20, 200), about: 'the one thing to listen for' },
  defines: { must: true, is: 'defines', about: 'the three things without which it is not this sound' },
  strange: { must: true, is: 'strange', about: 'states that no player would choose, each heard at once' },
  relatives: { must: true, is: 'relatives', about: 'other records, or sounds of the library, and why' },
  history: { must: true, is: 'history', about: 'who, where and when; the sources, how sure, and what was inferred' },
  care: { is: 'care', about: 'whose it is, and what to know before playing it' }
};
const isObject = v => !!v && typeof v === 'object' && !Array.isArray(v);
const isText = (v, lo = 1, hi = 1000) => typeof v === 'string' && v.trim() === v && v.length >= lo && v.length <= hi;
const isId = v => typeof v === 'string' && /^[a-z0-9-]+(\/[a-z0-9-]+)+$/.test(v);
const familyOf = id => Object.keys(FAMILIES).find(f => String(id).startsWith(f + '/')) || null;

/** the faults of a record that can be seen without its source */
/** whether a sound is a drum machine that the book draws */
const kitOf = sound => ((root.S88SynthbookLab || { PAGES: [] }).PAGES.find(p => 'page:' + p.id === sound) || {}).kit;
function shape(r, id) {
  if (!isObject(r)) return ['is not a record'];
  const out = [], no = (where, why) => out.push(where + ': ' + why);
  const say = (where, v, lo, hi) => { if (!isText(v, lo, hi)) no(where, `must be ${lo} to ${hi} characters, and is ${typeof v === 'string' ? v.length : 'missing'}`); };
  const only = (where, o, keys) => Object.keys(o).filter(k => !keys.includes(k)).forEach(k => no(where, 'has ' + k + ', which no record has'));
  const each = (where, list, lo, hi, fn) => {
    if (!Array.isArray(list) || list.length < lo || list.length > hi) return no(where, lo === hi ? `must be ${lo}` : `must be ${lo} to ${hi}`);
    list.forEach((x, i) => (isObject(x) ? fn(x, where + ' ' + (i + 1)) : no(where + ' ' + (i + 1), 'is empty')));
  };
  const settings = (where, o) => {
    if (!isObject(o) || !Object.keys(o).length) return no(where, 'must name a setting and what it goes to');
    for (const [k, v] of Object.entries(o)) if (typeof v !== 'number' && typeof v !== 'string') no(where, k + ' must be a number or a name');
  };
  only('the record', r, Object.keys(SHAPE));
  for (const [k, f] of Object.entries(SHAPE)) {
    if (f.must && r[k] == null) no(k, 'is missing: ' + f.about);
    else if (f.is === 'text' && r[k] != null) say(k, r[k], f.lo, f.hi);
  }
  if (id && r.id !== id) no('id', 'must be its path, ' + id);
  if (!isId(r.id) || !familyOf(r.id)) no('id', 'must begin with a family: ' + Object.keys(FAMILIES).join(', '));
  if (r.sentence && !/[.]$/.test(r.sentence)) no('sentence', 'must end with a full stop');
  if (r.question && !/[?]$/.test(r.question)) no('question', 'must be a question');
  if (r.set) settings('set', r.set);
  if (r.also && !(Array.isArray(r.also) && r.also.every(x => isText(x)))) no('also', 'must be names of sounds');
  if (isObject(r.chain)) {
    only('chain', r.chain, LINKS);
    for (const k of LINKS) say('chain ' + k, r.chain[k], 8, 170);
  }
  if (isObject(r.play)) {
    const p = r.play, page = String(r.sound).startsWith('page:');
    only('play', p, ['keys', 'sounds', 'riff', 'bpm', 'how']);
    if (!Array.isArray(p.keys) || new Set(p.keys).size !== 3) no('play', 'needs three different keys');
    if (!page || p.riff) say('play riff', p.riff, 3, 300);
    if ((!page || p.riff) && !(p.bpm >= 30 && p.bpm <= 240)) no('play', 'needs a bpm of 30 to 240');
    say('play how', p.how, 15, 220);
  }
  each('defines', r.defines, 3, 3, (d, w) => {
    only(w, d, ['what', 'listen', 'on', 'at', 'remove', 'then', 'measure']);
    say(w + ' what', d.what, 3, 48);
    say(w + ' listen', d.listen, 20, 240);
    say(w + ' then', d.then, 10, 170);
    if (!LINKS.includes(d.on)) no(w, 'on must be one of ' + LINKS.join(', '));
    if (d.at && !(Array.isArray(d.at) && d.at.length === 2 && d.at.every(v => v >= 0 && v <= 1))) no(w, 'at must be two parts of the picture, across and down, 0 to 1');
    settings(w + ' remove', d.remove);
    const m = d.measure, known = root.S88SynthbookEar && root.S88SynthbookEar.MEASURES;
    if (!isObject(m) || !GOES.includes(m.goes)) no(w, 'measure must say what goes up or down');
    else if (known && !known[m.name]) no(w, `there is no measure ${m.name}: ` + Object.keys(known).join(', '));
    else if (known && !!known[m.name].wants !== (m.of != null)) no(w, `${m.name} ${known[m.name].wants ? 'wants of: ' + known[m.name].wants : 'takes no of'}`);
    // (only a drum machine, where every key is another thing, may be measured at some of its keys)
    if (isObject(m) && m.keys && !(kitOf(r.sound) && Array.isArray(m.keys) && m.keys.length 
      && m.keys.every(k => r.play && (r.play.keys || []).includes(k)))) no(w, 'only a drum machine is measured at some of its keys, and they must be among play keys');
  });
  if (Array.isArray(r.defines) && new Set(r.defines.map(d => JSON.stringify(d && d.remove))).size < r.defines.length) no('defines', 'two are taken away in the same way');
  each('strange', r.strange, 1, 4, (s, w) => {
    only(w, s, ['name', 'say', 'set']);
    say(w + ' name', s.name, 3, 32);
    say(w + ' say', s.say, 10, 170);
    settings(w + ' set', s.set);
  });
  each('relatives', r.relatives, 1, 5, (x, w) => {
    only(w, x, ['to', 'why']);
    say(w + ' to', x.to, 3, 80);
    say(w + ' why', x.why, 10, 150);
  });
  if (isObject(r.history)) {
    const h = r.history;
    only('history', h, ['text', 'sources', 'inferred']);
    each('history sources', h.sources, 1, 6, (s, w) => {
      only(w, s, ['by', 'title', 'year', 'where']);
      say(w + ' title', s.title, 3, 140);
      say(w + ' by', s.by, 3, 90);
      if (!Number.isInteger(s.year)) no(w, 'needs its year');
    });
    each('history text', h.text, 1, 5, (t, w) => {
      only(w, t, ['say', 'sure', 'from']);
      say(w + ' say', t.say, 20, 420);
      if (!SURE[t.sure]) no(w, 'sure must be one of ' + Object.keys(SURE).join(', '));
      if (!Array.isArray(t.from) || !t.from.length || !t.from.every(i => h.sources && h.sources[i])) no(w, 'from must name a source by its place, from 0');
    });
    say('history inferred', h.inferred, 15, 420);
  }
  if (r.care) {
    only('care', r.care, ['whose', 'say']);
    say('care whose', r.care.whose, 3, 140);
    say('care say', r.care.say, 15, 360);
  }
  return out;
}

/** all the faults of a record, with its source open. OTHERS: the ids of the book
 *  @param {any} r @param {string} [id] @param {Iterable<string>} [others] */
async function check(r, id, others = []) {
  const out = shape(r, id), Play = root.S88SynthbookPlay, book = new Set(others);
  if (out.length) return out;
  let own;
  try { own = new Map((await Play.settings(r.sound)).map(s => [s.name, s])); }
  catch (e) { return ['sound: ' + e.message]; }
  const stands = new Map([...own].map(([k, s]) => [k, r.set && k in r.set ? r.set[k] : s.now]));
  const goes = async (where, set, from) => {
    try { await Play.song(r, { set, notes: [] }); }
    catch (e) { out.push(where + ': ' + e.message); }
    for (const [k, v] of Object.entries(set)) if (from.get(k) === v) out.push(`${where}: ${k} already stands at ${v}`);
  };
  if (r.set) await goes('set', r.set, new Map([...own].map(([k, s]) => [k, s.now])));
  for (const [i, d] of r.defines.entries()) await goes('defines ' + (i + 1), d.remove, stands);
  for (const [i, s] of r.strange.entries()) await goes('strange ' + (i + 1), s.set, stands);
  try { r.play.keys.map(Play.keyOf); if (r.play.riff) Play.notesOf(r.play.riff); }
  catch (e) { out.push('play: ' + e.message); }
  const Library = root.S88Library;
  for (const name of r.also || []) if (!Library.get(name)) out.push('also: the library has no ' + name);
  for (const { to } of r.relatives) {
    if (to === r.id) out.push('relatives: it names itself');
    else if (/^ops?:/.test(to)) {
      try { await Play.bare(to); } catch { out.push('relatives: nothing is called ' + to); }
    }
    else if (to.includes(':') ? !Library.get(to) : others && !book.has(to)) out.push('relatives: nothing is called ' + to);
  }
  return out;
}

const API = { FAMILIES, WEIGHTS, LINKS, SURE, SHAPE, shape, check, familyOf };
root.S88SynthbookForm = API;
if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
