// Checks the STELLATE 88 content against the spec (docs/STELLATE88.md) and the library:
//   node tools/check_content.js
// Every preset and song parses; every sample and wavetable named exists; every value is in range; every song's
// clips, scenes and patterns are consistent; every kit has 8 pads. Exits 1 on any error.
'use strict';
const fs = require('fs'), path = require('path');
const UI = path.join(__dirname, '..', 'ui');
const J = f => JSON.parse(fs.readFileSync(path.join(UI, f)));
const errors = [], err = (where, what) => errors.push(where + ': ' + what);
const SAMPLES = new Set(J('samples.json').map(s => s.group));
// (a card's samples count too: THE GM CARD's groups, there when a song puts the card in, section 58)
for (const c of ['gm']) { const k = J('cards/' + c + '.json'); for (const g of k.programs.map(p => p.group).concat([k.drums.group])) SAMPLES.add(g); }
// (and THE ARCHIVE CARD's, section 76: its samples, each its own group)
for (const s of J('cards/archive.json').samples) SAMPLES.add(s.group);
const TABLES = new Set(J('tables.json').map(t => t.name));
const OPTYPES = ['OFF', 'OSC', 'FM', 'TABLE', 'PD', 'PLUCK', 'SAMPLE', 'VOICE', 'DRUM', 'PHYS', 'ADD', 'SPECTRA', 'VECTOR', 'SPLICE', 'SHAPER', 'FORMANT', 'CHAOS', 'FM6', 'FM4', 'PIANO', 'WIND', 'BRASS', 'BUILT', 'GUITAR', 'STRUCK', 'WILD', 'HAND'];
const FX = ['OFF', 'HALL', 'PLATE', 'ROOM', 'GATED', 'ECHO', 'PING-PONG', 'ENSEMBLE', 'FLANGER', 'PHASER', 'CRUSHER', 'DRIVE', 'TAPE ECHO', 'SHIMMER', 'REVERSE',
  'SPRING', 'HARMONIZER', 'ROTARY', 'SPACE', 'RESONATOR']; // (the effects pack's: section 37)
const INSERTS = ['OFF', 'TRANCE GATE', 'CHOPPER', 'FILTER', 'DRIVE', 'CRUSHER', 'AUTOPAN', 'COMPRESSOR', 'TRANSIENT', 'FUZZ', 'DOUBLER',
  'HARMONIZER', 'VOCODER', 'SPRING', 'ROTARY', 'WAH', 'TREMOLO', 'EXCITER', 'FORMANT', 'DE-ESSER', 'RING MOD', 'SPACE', 'TAPE', 'RESONATOR', 'LO-FI', 'VINYL',
  'HALL', 'PLATE', 'ROOM', 'GATED', 'SHIMMER', 'REVERSE', 'ECHO', 'PING-PONG', 'TAPE ECHO', 'ENSEMBLE', 'FLANGER', 'PHASER',
  'PING-PONG II', 'MAIL ECHO', 'WIDER', 'SPONSOR DUCK', 'LAUGH TRACK', 'VHS', 'AUTO-TALENT', 'SHOEBOX', 'BBD', // (section 37.1; BBD 66)
  'HALL 16', 'TANK', 'CLOUD', 'MULTIBAND', 'LIMITER', 'FREQ SHIFT', 'DIODE CLIP', 'GRANULAR', 'AMP', 'POST OFFICE']; // (section 71)
const MANGLES = ['EUCLID', 'GROOVE', 'ARP', 'PROGRESSION', 'ACID', 'THEME', 'FOLLOW', 'SCALE', 'CHORD', 'HARMONY', 'STRUM', 'OCTAVE', 'SLIDE', 'VELOCITY', 'HUMANIZE', 'THIN', 'ROLL', 'ECHO', 'DEVELOP'];
const SCALES = ['MAJOR', 'MINOR', 'DORIAN', 'PHRYGIAN', 'LYDIAN', 'MIXOLYDIAN', 'HARMONIC MIN', 'PENTA MAJOR', 'PENTA MINOR', 'BLUES', 'HIJAZ', 'SHUR', 'HOMAYUN', 'CHAHARGAH', 'PELOG', 'CHROMATIC'];
const COLORS = ['RED', 'ORANGE', 'YELLOW', 'GREEN', 'TEAL', 'SKY', 'PURPLE', 'PINK'];
// the modulation sources and destinations from ui/model.js (round 8: one namespace of named destinations, M.DESTS;
// our files name every route's destination (an old number fails; 2026-12-09); a lane names a destination or one of M.LANES)
global.window = global; require(path.join(UI, 'model.js'));
const MM = window.S88, DEST_IDS = new Set(MM.DESTS.map(d => d.id)), LANE_IDS = new Set(MM.LANES.map(l => l.id).concat(MM.DESTS.map(d => d.id)));
const okSrc = v => typeof v === 'number' ? v >= 0 && v < MM.MOD_SRCS.length : MM.MOD_SRCS.includes(v);
const okDst = v => DEST_IDS.has(v);
const rng = (w, k, v, a, b) => { if (typeof v !== 'number' || !(v >= a && v <= b)) err(w, k + ' = ' + v + ' (want ' + a + '..' + b + ')'); };
const used = { optypes: new Set(), algos: new Set(), samples: new Set(), tables: new Set() };

function checkPatch(w, p) {
  if (!p || typeof p !== 'object') return err(w, 'no patch');
  rng(w, 'algo', p.algo, 0, 11); used.algos.add(p.algo);
  rng(w, 'filter', p.filter, 0, 5); rng(w, 'cut', p.cut, 0, 127); rng(w, 'res', p.res, 0, 100);
  rng(w, 'glideMode', p.glideMode, 0, 2); rng(w, 'accent', p.accent, 0, 100); rng(w, 'bits', p.bits, 8, 16); rng(w, 'rate', p.rate, 0, 3);
  rng(w, 'level', p.level, 0, 100); rng(w, 'note', p.note, 0, 127);
  if (!Array.isArray(p.ops) || p.ops.length !== 4) err(w, 'ops: want 4');
  (p.ops || []).forEach((o, i) => {
    const ow = w + ' op ' + 'ABCD'[i];
    if (!OPTYPES.includes(o.type)) return err(ow, 'type ' + o.type);
    used.optypes.add(o.type);
    rng(ow, 'level', o.level, 0, 100); rng(ow, 'ratio', o.ratio, 0, 19);
    ['a', 'd', 's', 'r'].forEach(k => rng(ow, 'env.' + k, o.env && o.env[k], 0, k === 's' ? 100 : 20000));
    if (o.type === 'SAMPLE') { if (!SAMPLES.has(o.sample)) err(ow, 'no sample ' + o.sample); used.samples.add(o.sample); }
    if (o.type === 'TABLE') { if (!TABLES.has(o.table)) err(ow, 'no table ' + o.table); used.tables.add(o.table); if (o.morph && o.morph.on) o.morph.stages.forEach(s => { if (s.to != null) rng(ow, 'morph.to', s.to, 0, 63); else ['x', 'y', 'z'].forEach(k => rng(ow, 'morph.' + k, s[k] || 0, 0, 127)); }); /* (a frame, or a point in a cube) */ }
    if (o.type === 'OSC' && !(o.wave === 11 || o.wave === 12)) rng(ow, 'wave', o.wave, 0, 7); // (11, 12: PULSE&TRI, PULSE&TRI&SAW)
    if (o.sync != null) rng(ow, 'sync', o.sync, 0, 4);
    if (o.ring != null) rng(ow, 'ring', o.ring, 0, 4);
    if (o.type === 'PD') rng(ow, 'wave', o.wave, 0, 7);
    if (o.type === 'PLUCK') rng(ow, 'wave', o.wave, 0, 3);
    if (o.type === 'DRUM') rng(ow, 'wave', o.wave, 0, 11);
    if (o.type === 'VOICE') { rng(ow, 'choir', o.choir, 1, 4); rng(ow, 'harmony', o.harmony, 0, 4); rng(ow, 'voiceType', o.voiceType, 0, MM.VOICE_TYPES.length - 1); }
    // its MANGLE tab (section 30): a chain of one or two known mangles, on an operator that sounds
    if (o.mangles !== undefined) {
      if (!Array.isArray(o.mangles) || o.mangles.length < 1 || o.mangles.length > 2) err(ow, 'mangles: want a chain of 1 or 2');
      (o.mangles || []).forEach(m => checkMangle(ow, m));
      if (o.type === 'OFF') err(ow, 'a MANGLE chain on an OFF operator');
    }
  });
  (p.lfo || []).forEach((l, i) => { rng(w + ' lfo' + i, 'shape', l.shape, 0, 12); if (l.div != null) rng(w + ' lfo' + i, 'div', l.div, 0, 20); else rng(w + ' lfo' + i, 'sync', l.sync, 0, 12); }); // (section 31.7: `div`; an older `sync` as ever)
  (p.mod || []).forEach((m, i) => { if (!okSrc(m.src)) err(w + ' mod' + i, 'src ' + m.src); if (!okDst(m.dst)) err(w + ' mod' + i, 'dst ' + m.dst + ' (not in M.DESTS)'); rng(w + ' mod' + i, 'amt', m.amt, -100, 100); });
  // the music driver (section 24): its tables' rows in range, a LOOP to a row that is there
  if (p.drv) {
    const d = p.drv, dw = w + ' drv';
    rng(dw, 'rate', d.rate, 0, 4); rng(dw, 'hr', d.hr || 0, 0, 8); rng(dw, 'chord', d.chord || 0, 0, 16);
    ['arp', 'wave', 'pulse', 'filter'].forEach((k, ti) => {
      const rows = (d[k] && d[k].rows) || [];
      if (rows.length > 32) err(dw + ' ' + k, rows.length + ' rows (32 at most)');
      rows.forEach((r, i) => {
        const rw = dw + ' ' + k + ' row ' + i;
        rng(rw, 't', r.t, 1, 255); rng(rw, 'c', r.c, 0, 2);
        if (r.c === 1) { if (!(r.v >= 0 && r.v < rows.length)) err(rw, 'LOOP to row ' + r.v + ' of ' + rows.length); return; }
        if (r.c === 2) return;
        const [a, b] = ti === 0 ? (r.m ? [0, 127] : [-48, 48]) : ti === 1 ? [-1, 12] : ti === 2 ? (r.m ? [-512, 512] : [0, 4095]) : (r.m ? [-32, 32] : [0, 127]);
        rng(rw, 'v', r.v, a, b);
      });
    });
  }
}
function checkInsert(w, ins) { if (!INSERTS.includes(ins.type)) err(w, 'insert ' + ins.type); (ins.p || []).forEach(v => rng(w, 'insert p', v, 0, 100)); rng(w, 'insert mix', ins.mix, 0, 100); }
function checkMangle(w, m) { if (!MANGLES.includes(m.type)) err(w, 'mangle ' + m.type); }
function checkFx(w, f) { if (!FX.includes(f.type)) err(w, 'fx ' + f.type); (f.p || []).forEach(v => rng(w, 'fx p', v, 0, 100)); if (f.feed != null) rng(w, 'fx feed', f.feed, 0, 100); }
// the DSP-88's chain (docs/STELLATE88.md 3.1): a permutation of the slots, when there is one
function checkOrder(w, o) { if (o != null && !(Array.isArray(o) && o.length === 3 && [0, 1, 2].every(k => o.includes(k)))) err(w, 'fxOrder ' + JSON.stringify(o)); }

// presets
const patches = J('presets/patches.json');
if (patches[0].name !== 'Init') err('patches', 'Init is not first');
const names = new Set(); patches.forEach(p => { if (names.has(p.name)) err('patches', 'two called ' + p.name); names.add(p.name); checkPatch('patch ' + p.name, p.patch); });
// the factory programming (docs/STELLATE88.md section 36; now in the presets' scripts, ui/spl/presets): a pitched patch answers velocity in its
// timbre, not only its level (a VELOCITY route, or a modulator that follows velocity); a lead, pad, strings, brass or
// voice has the mod wheel; a brass, lead or pluck has a filter or brightness envelope. A patch flat on purpose says so:
// { name, cat, patch, flat: { vel | wheel | env: 'why' } }
const live = r => r && r.src && r.dst && r.dst !== 'OFF' && r.amt;
const srcIs = (r, name) => r.src === name || MM.MOD_SRCS[r.src] === name;
const dstName = d => d;
function programming(e) {
  const p = e.patch, w = 'patch ' + e.name, flat = e.flat || {};
  Object.keys(flat).forEach(k => { if (!['vel', 'wheel', 'env'].includes(k) || typeof flat[k] !== 'string' || !flat[k].trim()) err(w, 'flat.' + k + ': want vel, wheel or env, and why'); });
  const ops = p.ops.map((o, i) => ({ o, i })).filter(x => x.o.type !== 'OFF');
  if (!ops.some(x => x.o.type !== 'DRUM' && x.o.keytrack)) return; // (unpitched: drums)
  const A = MM.ALGOS[p.algo], mods = ops.filter(x => !A.out.includes(x.i) && A.mods.some(m => m.includes(x.i)));
  const routes = (p.mod || []).filter(live);
  // (FM6 and FM4, spec 70: a whole voice in one operator, its own velocity sensitivities and envelopes in its numbers)
  const fmv = ops.filter(x => (x.o.type === 'FM6' || x.o.type === 'FM4') && Array.isArray(x.o.fm)), fmVel = fmv.some(x => x.o.type === 'FM6' ? [0, 1, 2, 3, 4, 5].some(j => x.o.fm[j * 21 + 15] > 0) : [0, 1, 2, 3].some(j => x.o.fm[j * 13 + 9] > 0));
  // (PIANO, docs/PIANO.md: the velocity is the hammer's speed, the loudness and the brightness both its own; GUITAR,
  // docs/GUITAR.md: the pluck's force and its release's corner the same)
  const vel = routes.some(r => srcIs(r, 'VELOCITY')) || mods.some(x => x.o.vel > 0) || fmVel || ops.some(x => x.o.type === 'PIANO' || x.o.type === 'GUITAR' || x.o.type === 'STRUCK' || x.o.type === 'WILD' || x.o.type === 'HAND');
  const wheel = routes.some(r => srcIs(r, 'MOD WHEEL'));
  const timbre = d => !['PITCH', 'BEND', 'VOICE PAN', 'VOICE VOLUME', 'PATCH LEVEL'].includes(dstName(d));
  const env = (p.filter > 0 && p.fenv) || routes.some(r => srcIs(r, 'MOD ENV') && timbre(r.dst)) || mods.some(x => x.o.env.s < 100 || x.o.env.a >= 10) || fmv.length > 0;
  if (!vel && !flat.vel) err(w, 'no velocity response (a VELOCITY route or a modulator with vel; or flat.vel and why)');
  if ((['Strings', 'Brass', 'Woodwind', 'Voice'].includes(e.cat) || ['Lead', 'Pad'].includes(e.group)) && !wheel && !flat.wheel) err(w, e.cat + ', ' + e.group + ', with no MOD WHEEL route (or flat.wheel and why)');
  if ((e.cat === 'Brass' || ['Lead', 'Pluck and stab', 'Lutes', 'Harps and zithers'].includes(e.group)) && !env && !flat.env) err(w, e.cat + ', ' + e.group + ', with no filter or brightness envelope (or flat.env and why)');
}
patches.forEach(programming);
const kits = J('presets/kits.json');
kits.forEach(k => { if (!Array.isArray(k.kit) || k.kit.length !== 8) err('kit ' + k.name, 'want 8 pads'); k.kit.forEach((p, i) => checkPatch('kit ' + k.name + ' pad ' + i, p)); });
J('presets/fx.json').forEach(f => checkFx('fx ' + f.name, f.fx));
J('presets/inserts.json').forEach(i => checkInsert('insert ' + i.name, i.insert));
J('presets/mangles.json').forEach(m => m.mangles.forEach(x => checkMangle('mangle ' + m.name, x)));
// the big sounds' chains (3.1): each names a sound, inserts and slots that are presets, a permutation, a phrase in range
{
  const fxNames = new Set(J('presets/fx.json').map(f => f.name)), insNames = new Set(J('presets/inserts.json').map(i => i.name)), kitNames = new Set(kits.map(k => k.name));
  J('presets/chains.json').forEach(c => {
    const w = 'chain ' + c.name;
    if (c.sound.patch ? !names.has(c.sound.patch) : !kitNames.has(c.sound.kit)) err(w, 'no sound ' + (c.sound.patch || c.sound.kit));
    (c.inserts || []).forEach(n => { if (!insNames.has(n)) err(w, 'no insert ' + n); });
    if ((c.inserts || []).length > 3) err(w, 'more than three inserts');
    (c.fx || []).forEach(n => { if (n != null && !fxNames.has(n)) err(w, 'no slot ' + n); });
    checkOrder(w, c.fxOrder);
    (c.feeds || []).forEach(v => rng(w, 'feed', v, 0, 100)); (c.sends || []).forEach(v => rng(w, 'send', v, 0, 100)); rng(w, 'width', c.width == null ? 100 : c.width, 0, 200);
    (c.notes || []).forEach(([st, n, l, v]) => { rng(w, 's', st, 0, c.len - 1); rng(w, 'n', n, 0, c.sound.kit ? 7 : 127); rng(w, 'l', l, 1, c.len); rng(w, 'v', v, 1, 127); });
  });
}
J('presets/grooves.json').forEach(g => [g.drums, g.bass].forEach(p => p.notes.forEach(n => { rng('groove ' + g.name, 's', n.s, 0, p.len - 1); rng('groove ' + g.name, 'n', n.n, 0, 127); })));
// the band's sounds all have presets
try {
  const band = require(path.join(UI, 'stellate.js')); band.setGenres(J('genres.json'));
  const kn = new Set(kits.map(k => k.name)), miss = new Set();
  band.genres().forEach(({ name }) => { const g = band.genre(name); for (let m = 0; m < 4; ++m) { const s = band.soundFor(g, m); if (!(m ? names : kn).has(s)) miss.add(s); } });
  if (miss.size) err('band sounds', 'no preset for ' + [...miss].join(', '));
  // the casting overlay (docs/STELLATE88.md 27): every genre a style tag, every style a vocal style, the crash samples
  const cast = band.cast && band.cast();
  if (!cast) err('cast.json', 'not loaded');
  else {
    band.genres().forEach(({ name }) => { const g = band.genre(name); if (!g.tag) err(name, 'no style tag'); if (g.voice && !cast.voices[g.voice]) err(name, 'no voice ' + g.voice); });
    new Set(band.genres().map(({ name }) => band.genre(name).tag)).forEach(t => { if (!cast.singerStyles[t]) err('cast.json', 'no vocal style for the tag ' + t); });
    Object.values(cast.singerStyles).forEach(v => { if (!cast.voices[v]) err('cast.json', 'no voice ' + v); });
    Object.keys(cast.voices).forEach(v => { if (!band.PHRASINGS.includes(cast.phrasing[v])) err('cast.json', 'no phrasing for the voice ' + v); });
    Object.values(cast.crash.kits).forEach(s => { if (!SAMPLES.has(s)) err('cast.json', 'no crash sample ' + s); });
  }
} catch (e) { err('band', e.message); }

// songs
const songs = fs.existsSync(path.join(UI, 'songs')) ? fs.readdirSync(path.join(UI, 'songs')).filter(f => f.endsWith('.json') && f !== 'index.json') : [];
let index = []; try { index = J('songs/index.json'); } catch (e) { if (songs.length) err('songs/index.json', 'missing'); }
index.forEach(e => { if (!songs.includes(e.file)) err('songs/index.json', 'no file ' + e.file); });
songs.forEach(f => {
  const s = J('songs/' + f), w = 'song ' + f;
  if (s.v !== 4) err(w, 'v is not 4'); // (the song's version, ui/os/doc/schema.js)
  rng(w, 'bpm', s.bpm, 20, 300); rng(w, 'swing', s.swing, 50, 75); rng(w, 'key', s.key, 0, 11);
  if (!SCALES.includes(s.scale)) err(w, 'scale ' + s.scale);
  if (!Array.isArray(s.tracks) || s.tracks.length < 1 || s.tracks.length > 8) err(w, 'tracks: 1..8 (docs/STELLATE88.md 22)');
  s.tracks.forEach((t, i) => {
    const tw = w + ' track ' + i + ' ' + t.name;
    if (t.midiCh !== i + 1) err(tw, 'midiCh ' + t.midiCh);
    if (![0, 1, 3].includes(t.mode)) err(tw, 'mode ' + t.mode);
    if (!COLORS.includes(t.color)) err(tw, 'color ' + t.color);
    if (t.mode === 3) { if (!t.kit || t.kit.length !== 8) err(tw, 'a drum track wants a kit of 8'); else t.kit.forEach((p, k) => checkPatch(tw + ' pad ' + k, p)); }
    else checkPatch(tw, t.patch);
    // sounds (section 22): each a patch, or on a drum track a kit of 8
    if (t.sounds && (!Array.isArray(t.sounds) || t.sounds.length > 15)) err(tw, 'sounds: a list of 0 to 15');
    (t.sounds || []).forEach((g, k) => { const gw = tw + ' sound ' + (k + 1) + ' ' + g.name; if (t.mode === 3 && g.kit) { if (g.kit.length !== 8) err(gw, 'a kit of 8'); else g.kit.forEach((p, j) => checkPatch(gw + ' pad ' + j, p)); } else checkPatch(gw, g.patch); });
    if (t.insert) err(tw, 'a single insert (inserts is a list now)');
    if (t.inserts && (!Array.isArray(t.inserts) || t.inserts.length > 3)) err(tw, 'inserts: a list of 0 to 3');
    (t.inserts || []).forEach(ins => checkInsert(tw, ins));
    if (t.mangles) err(tw, 'track mangles (version 3: on the patterns)');
    if (!['OFF', 'DEGREE', 'SEMITONE', 'CHORD TONES'].includes(t.follow)) err(tw, 'follow ' + t.follow);
    if (t.mode === 3 && t.follow !== 'OFF') err(tw, 'a drum track follows ' + t.follow + ' (a drum track\'s FOLLOW is OFF)');
    rng(tw, 'level', t.level, 0, 100); (t.sends || []).forEach(v => rng(tw, 'send', v, 0, 100));
    t.patterns.forEach((p, k) => {
      rng(tw + ' pattern ' + k, 'len', p.len, 1, 64);
      if (p.lane) err(tw + ' pattern ' + k, 'a single lane (version 3: lanes)');
      (p.mangles || []).forEach(m => checkMangle(tw + ' pattern ' + k, m));
      (p.lanes || []).forEach(l => { if (!LANE_IDS.has(l.dst)) err(tw + ' pattern ' + k, 'lane dst ' + l.dst + ' (not a lane or a destination)'); if (!Array.isArray(l.vals) || l.vals.length !== p.len) err(tw + ' pattern ' + k, 'lane values not ' + p.len); if (!['LOOP', 'ONCE', 'PINGPONG'].includes(l.play)) err(tw + ' pattern ' + k, 'lane play ' + l.play); });
      p.notes.forEach(n => {
        if (!(n.s >= 0 && n.s < p.len)) err(tw + ' pattern ' + p.name, 'note step ' + n.s);
        if (t.mode === 3 ? !(n.n >= 0 && n.n <= 7) : !(n.n >= 0 && n.n <= 127)) err(tw + ' pattern ' + p.name, 'note ' + n.n);
        if (!(n.l >= 1) || !(n.v >= 1 && n.v <= 127)) err(tw + ' pattern ' + p.name, 'length or velocity');
      });
    });
    if (t.lyric != null && typeof t.lyric !== 'string') err(tw, 'lyric');
  });
  if (s.clips || s.loop) err(w, 'clips or a loop (version 3: sections)');
  const ids = new Set();
  (s.scenes || []).forEach(sc => { if (ids.has(sc.id)) err(w, 'scene id twice ' + sc.id); ids.add(sc.id); if (sc.pats.length !== s.tracks.length) err(w, 'scene ' + sc.name + ': pats not ' + s.tracks.length); sc.pats.forEach((p, t) => { if (p >= 0 && !s.tracks[t].patterns[p]) err(w, 'scene ' + sc.name + ' pattern ' + p + ' on track ' + t); }); if (sc.prog && !(s.progs || []).some(q => q.id === sc.prog)) err(w, 'scene ' + sc.name + ': no sequence ' + sc.prog); });
  if (!Array.isArray(s.sections) || !s.sections.length) err(w, 'no sections');
  (s.sections || []).forEach((x, i) => { if (!ids.has(x.scene)) err(w, 'section ' + i + ': no scene ' + x.scene); if (!(x.bars >= 1)) err(w, 'section ' + i + ' bars');
    (x.pc || []).forEach((v, t) => { if (t >= s.tracks.length || v < -1 || v > ((s.tracks[t] || {}).sounds || []).length) err(w, 'section ' + i + ': sound change ' + v + ' on track ' + t); }); });
  (s.progs || []).forEach(q => q.chords.forEach((c, i) => { if (!c.deg && !c.root) err(w, 'sequence ' + q.name + ' chord ' + i + ': no degree or root'); if (!(c.beats > 0)) err(w, 'sequence ' + q.name + ' chord ' + i + ': beats'); }));
  (s.fx || []).forEach((x, i) => checkFx(w + ' fx ' + i, x));
  checkOrder(w, s.fxOrder);
  if (!Array.isArray(s.progs)) err(w, 'progs');
  (s.tempo || []).forEach((x, i) => { rng(w, 'tempo bpm', x.bpm, 20, 300); if (!(x.bar >= 0) || (i && x.bar <= s.tempo[i - 1].bar)) err(w, 'tempo map bars'); });
});
console.log('patches', patches.length, ' kits', kits.length, ' songs', songs.length);
console.log('op types used:', [...used.optypes].sort().join(' '), ' algorithms used:', [...used.algos].sort((a, b) => a - b).join(' '));
console.log('samples used:', used.samples.size, ' tables used:', used.tables.size);
if (errors.length) { console.log(errors.length + ' errors:\n  ' + errors.slice(0, 60).join('\n  ')); process.exit(1); }
console.log('OK');
