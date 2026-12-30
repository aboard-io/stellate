// The library's index and its rules (docs/PRESET-LIBRARY.md). tools/presets.js calls build() and check() on what the
// scripts of ui/spl/presets make, and writes ui/presets/library.json.
//   node tools/library.js                 the rules, checked on ui/presets as it is; and how many there are of what
//   node tools/library.js --facts FILE    tools/library-facts.json from a survey (build/s88survey ui > FILE)
'use strict';
const fs = require('fs'), path = require('path');
const models = require('./model-lab-voices.json');
const { fold, waveGroup } = require('../ui/library.js');
const ROOT = path.join(__dirname, '..'), UI = path.join(ROOT, 'ui'), FACTS = path.join(__dirname, 'library-facts.json');
const J = f => JSON.parse(fs.readFileSync(path.join(UI, f), 'utf8'));
const slug = s => fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ---------------------------------------------------------------- the rule for a name
const LONGEST = 24;
// words that keep their capitals inside a name
const PROPER = /^(FM|EP|PWM|VHS|LFO|DC|AM|I|II|III|IV|V|VI|VII|VIII|[A-G]|GM|TV)$/;
// what each maker word promises: an operator of one of these types
const MADE = { 'model': ['PHYS', 'PIANO', 'GUITAR', 'WIND', 'BRASS', 'STRUCK', 'PLUCK', 'VOICE', 'DRUM', 'BOWED', 'WILD', 'HAND', 'NET', 'FORMANT'], 'sampled': ['SAMPLE'], 'cube': ['TABLE', 'VECTOR'],
  'FM': ['FM'], '6-op': ['FM6'], '4-op': ['FM4'], 'sung': ['VOICE'], 'spoken': ['VOICE'], 'built': ['BUILT'], 'synth': null };
const TAGS = ('held short legato glide slide chord harmony arpeggio rhythm accent drone noise hammer mallet strike hit pick finger pluck slap mute palm-mute arco pizzicato '
  + 'tremolo staccato breath vowel aah ooh lyrics spoken swell fall rise scoop growl stab wide vibrato soft decay '
  + 'analog cube fm physical sampled additive spectral formant chaos vector noise-made built sung neural chip '
  + 'bright dark slow fast long low high wide-range heavy mpe').split(' ');
function nameFaults(kind, p) {
  const n = p.name, bad = [], [body, maker, more] = n.split(', ');
  if (n.length > LONGEST) bad.push('longer than ' + LONGEST);
  if (!/^[A-Za-z0-9][A-Za-z0-9 ,-]*$/.test(n) || /  |,\S| $/.test(n)) bad.push('letters, figures, spaces, hyphens and one comma only');
  if (!/^[A-Z0-9]/.test(n)) bad.push('begins with a capital');
  if (more != null) bad.push('one comma at most');
  for (const w of n.split(/[ ,]+/).slice(1)) if (/[A-Z]/.test(w) && !PROPER.test(w)) bad.push('"' + w + '" is not in sentence case');
  if (/\b(1988|88|303|808|909)\b/.test(n)) bad.push('a year or a model number');
  if (kind === 'patches' || kind === 'programs') {
    if (maker != null && kind === 'patches' && !(maker in MADE)) bad.push('"' + maker + '" is not a maker word (' + Object.keys(MADE).join(', ') + ')');
    if (kind === 'programs' && maker) bad.push('use a plain sound name');
    const need = maker && MADE[maker];
    if (need && p.patch && !need.includes(models[p.patch.instrument?.id]?.type) && !(p.patch.ops || []).some(o => need.includes(o.type))) bad.push('says ' + maker + ' and has no such operator');
  }
  if (kind === 'kits' && p.cat !== 'Init' && !/ kit$/.test(body)) bad.push('ends in "kit"');
  if (kind === 'chains' && !/ chain$/.test(body)) bad.push('ends in "chain"');
  if (kind === 'drones' && !/ drone$/.test(body)) bad.push('ends in "drone"');
  return bad;
}

/** every rule, on every kind @param {Record<string, any[]>} lists @param {any} lib @returns {string[]} what is wrong */
function check(lists, lib) {
  const bad = [];
  const place = new Map(); // kind/family -> groups
  for (const s of lib.tree) for (const k of s.kinds) for (const f of s.families) place.set(k + '/' + f.name, f);
  for (const [kind, list] of Object.entries(lists)) {
    const own = new Map(), say = (p, w) => bad.push(kind + ': ' + p.name + ': ' + w);
    for (const p of list) { const f = fold(p.name); if (own.has(f)) say(p, 'the name twice'); own.set(f, p); }
    for (const p of list) {
      for (const w of nameFaults(kind, p)) say(p, w);
      const f = place.get(kind + '/' + p.cat);
      if (!f) say(p, 'no family "' + p.cat + '" for ' + kind); else if (!f.groups.includes(p.group)) say(p, 'no group "' + p.group + '" in ' + p.cat);
      if (!p.about || !/\.$/.test(p.about)) say(p, 'about: a sentence'); else if (p.about.length > 120) say(p, 'about: longer than 120');
      for (const t of p.tags || []) if (!TAGS.includes(t)) say(p, 'no tag "' + t + '" (tools/library.js TAGS)');
      if (p.home != null && !(p.home >= 0 && p.home <= 127)) say(p, 'home: a MIDI note');
    }
  }
  for (const s of lib.tree) for (const f of s.families) if (!lib.phrases[f.phrase]) bad.push('tree: ' + f.name + ': no phrase ' + f.phrase);
  const ids = new Set(); for (const it of lib.items) { if (ids.has(it.id)) bad.push('two items ' + it.id); ids.add(it.id); }
  return bad;
}

// ---------------------------------------------------------------- the index
const ENGINE = { OSC: 'analog', PD: 'analog', TABLE: 'cube', VECTOR: 'vector', FM: 'fm', FM4: 'fm', FM6: 'fm', SAMPLE: 'sampled', SPLICE: 'sampled', PHYS: 'physical', PIANO: 'physical', GUITAR: 'physical', WIND: 'physical',
  BRASS: 'physical', STRUCK: 'physical', PLUCK: 'physical', ADD: 'additive', SPECTRA: 'spectral', FORMANT: 'formant', SHAPER: 'chaos', CHAOS: 'chaos', BUILT: 'built', WILD: 'physical', HAND: 'physical', NET: 'physical', VOICE: 'sung', DRUM: 'analog' };
/** the tags read from the sound and its survey, after the ones given by hand */
function tagsOf(kind, p, fact) {
  const t = (p.tags || []).slice(), add = x => { if (!t.includes(x)) t.push(x); };
  if (p.patch?.instrument) add(models[p.patch.instrument.id]?.type === 'BUILT' ? 'built' : 'physical');
  const ops = p.patch ? p.patch.ops || [] : p.op ? [p.op] : p.kit ? p.kit.flatMap(k => k.ops || []) : [];
  for (const o of ops) if (o && ENGINE[o.type]) add(ENGINE[o.type]);
  if (/^Neural\b/i.test(p.name)) add('neural');
  if (p.cat === 'Synth' && p.group === 'Chip' || p.group === 'Chip kit') add('chip');
  if (fact) {
    if (fact.bright > 2400) add('bright'); else if (fact.bright < 420) add('dark');
    if (fact.attack > 180) add('slow');
    if (fact.tail > 1200) add('long');
    if (fact.cpu > 2.5) add('heavy');
  }
  return t;
}
/** @param {Record<string, any[]>} lists what the scripts make, by kind @param {any} T tree.spl's names, {tree, phrases, makers} @param {string[]} files the kinds kept in ui/presets */
function build(lists, T, files) {
  const facts = fs.existsSync(FACTS) ? JSON.parse(fs.readFileSync(FACTS, 'utf8')) : {}, items = [], idOf = (k, n) => {
    // Keep saved Library addresses when a display name changes.
    if (k === 'ops' && n === 'Stemless mute trumpet') return 'ops:harmon-muted-trumpet';
    if (k === 'drones' && n === 'Colored dust drone') return 'drones:coloured-dust-drone';
    return k + ':' + slug(n);
  };
  for (const [kind, list] of Object.entries(lists)) for (const p of list) {
    const fact = (facts[kind] || {})[p.name];
    const it = { id: idOf(kind, p.name), kind, name: p.name, family: p.cat, group: p.group, tags: tagsOf(kind, p, fact), about: p.about };
    if (p.ref != null) it.ref = p.ref;
    if (p.home != null) it.home = p.home;
    if (fact) { it.cost = fact.cpu; if (fact.similar) it.similar = fact.similar.filter(n => list.some(q => q.name === n)).map(n => idOf(kind, n)); }
    items.push(it);
  }
  // the parts: kept where they are, by the names they have there; listed here so that one search finds them
  const nice = s => { const l = String(s).replace(/[_]+/g, ' ').trim(); const m = l === l.toUpperCase() ? l.toLowerCase().replace(/\b(fm|ep|pwm|vhs|wdf|ota|zdf|gtr|tpt)\b/g, x => x.toUpperCase()) : l; return m.charAt(0).toUpperCase() + m.slice(1); };
  const part = (kind, family, group, ref, name, about, tags) => { let id = idOf(kind, String(ref)); if (items.some(i => i.id === id)) return; items.push({ id, kind, name: nice(name), family, group, tags: tags || [], about: about ? nice(about) : '', ref }); };
  const J_SAMPLE_NAMES = new Set(J('samples.json').map(s => fold(s.name)));
  for (const t of J('tables.json')) {
    const name = nice(t.name);
    const taken = items.some(i => fold(i.name) === fold(name)) || J_SAMPLE_NAMES.has(fold(name));
    part('waves', 'Wave cubes', waveGroup(t.name, t.cat), t.name, taken ? name + ' waves' : name, t.frames + ' waves to move through.', ['cube']);
  }
  for (const s of J('samples.json')) part('recordings', 'Recordings', 'Recording', s.name, s.name, 'A recording, ' + nice(s.cat).toLowerCase() + '.', ['sampled']);
  for (const r of J('spl/racks.json').racks) part('racks', 'Racks', 'Rack', r.id, r.title, r.about);
  for (const { file: f } of J('library-index.json').micro) { const p = J('micro/' + f); part('effects', 'Effect circuits', 'Circuit', f.slice(0, -5), p.name, p.about); }
  for (const f of fs.readdirSync(path.join(UI, 'loss')).sort()) if (f.endsWith('.json')) { const p = J('loss/' + f); part('wear', 'Aging machines', 'Machine', f.slice(0, -5), p.title, p.about); }
  return { files, tree: T.tree, phrases: T.phrases, makers: T.makers, items };
}
const text = lib => '{"files":' + JSON.stringify(lib.files) + ',\n"tree":' + JSON.stringify(lib.tree) + ',\n"phrases":' + JSON.stringify(lib.phrases) + ',\n"makers":' + JSON.stringify(lib.makers)
  + ',\n"items":[\n' + lib.items.map(i => JSON.stringify(i)).join(',\n') + '\n]}\n';

// ---------------------------------------------------------------- the survey's facts
/** @param {string} file */
function facts(file) {
  const out = {}, rows = fs.readFileSync(file, 'utf8').trim().split('\n').map(l => JSON.parse(l)), r = (/** @type {number} */ x, /** @type {number} */ n) => Math.round(x * n) / n;
  for (const kind of new Set(rows.map(x => x.kind))) {
    const of = rows.filter(x => x.kind === kind); out[kind] = {};
    for (const x of of) {
      const f = { attack: x.attack, tail: x.tail, bright: x.bright, cpu: r(x.cpu * 100, 100) };
      if (x.shape) { // (the mean difference of two spectra over time, dB; under 14 is worth calling similar)
        const near = of.filter(y => y !== x && y.shape).map(y => { let d = 0; for (let i = 0; i < x.shape.length; i++) d += Math.min(24, Math.abs(Math.max(-60, x.shape[i]) - Math.max(-60, y.shape[i]))); return [d / x.shape.length, y.name]; }).sort((a, b) => a[0] - b[0]);
        f.similar = near.filter(n => n[0] < 14).slice(0, 8).map(n => n[1]);
      }
      out[kind][x.name] = f;
    }
  }
  fs.writeFileSync(FACTS, '{\n' + Object.keys(out).map(k => JSON.stringify(k) + ': {\n' + Object.keys(out[k]).map(n => JSON.stringify(n) + ':' + JSON.stringify(out[k][n])).join(',\n') + '\n}').join(',\n') + '\n}\n');
  return rows.length;
}
module.exports = { build, check, text, slug, nameFaults, LONGEST };

if (require.main === module) {
  const a = process.argv.slice(2);
  if (a[0] === '--facts') { console.log(facts(a[1]) + ' sounds measured; now node tools/presets.js'); process.exit(0); }
  const lib = J('presets/library.json'), lists = {};
  for (const it of lib.items) if (it.group && !['waves', 'recordings', 'racks', 'effects', 'wear'].includes(it.kind)) {
    (lists[it.kind] = lists[it.kind] || []).push(lib.files.includes(it.kind) ? null : Object.assign({ cat: it.family }, it, { tags: undefined }));
  }
  for (const k of lib.files) lists[k] = J('presets/' + k + '.json');
  const bad = check(lists, lib);
  for (const b of bad) console.error(b);
  for (const s of lib.tree) { const of = lib.items.filter(i => s.kinds.includes(i.kind)); console.log(s.shelf.padEnd(12) + String(of.length).padStart(5) + '  ' + s.families.map(f => f.name + ' ' + of.filter(i => i.family === f.name).length).join(', ')); }
  console.log(lib.items.length + ' in the library; ' + (bad.length ? bad.length + ' faults' : 'every name keeps the rule'));
  process.exit(bad.length ? 1 : 0);
}
