// Tests the Stellate band composer (ui/stellate.js) over every genre:
//   node tools/test_band.js [seeds=3] [--dump dir]
// Builds all 516 genres at several seeds and checks: no throw; every note in range; the out-of-key rate (a
// note neither in the song's scale nor in the bar's chord) at most 2%, and the on-beat clash rate (a pitched
// note starting on a beat a semitone (or a seventh or ninth) off another member's sounding note, both not
// chord tones together) at most 3%; members silent when they should play; every genre sound mapped to a preset.
// Reports per family, and writes the first 8 bars of a spread of genres to a text summary.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const band = require(path.join(ROOT, 'ui/stellate.js'));
band.setGenres(JSON.parse(fs.readFileSync(path.join(ROOT, 'ui/genres.json'))));
const P = f => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'ui/presets', f))); } catch (e) { return []; } };
band.usePresets({ patches: P('patches.json'), kits: P('kits.json') });
const args = process.argv.slice(2);
const SEEDS = +(args.find(a => /^\d+$/.test(a)) || 3);
const dumpAt = args.indexOf('--dump') >= 0 ? args[args.indexOf('--dump') + 1] : null;
const depthAt = args.indexOf('--depth') >= 0 ? args[args.indexOf('--depth') + 1] : null; // (what the arranger derived for each genre, to review: section 28)
if (depthAt) { fs.writeFileSync(depthAt, band.genres().map(({ name }) => { const d = band.depthOf(name), g = band.genre(name); return name + ' [' + d.style + ']: ' + (d.why.join('; ') || 'as Stellate made it') + '\n  themes ' + g.themes.join(' | ') + '  cycles ' + JSON.stringify(g.cycles) + (g.form ? '  form ' + g.form : '') + (g.feel ? '  swing ' + g.feel.swing + '/' + g.feel.div : ''); }).join('\n') + '\n'); console.log('wrote', depthAt); process.exit(0); }
const mod = (a, n) => ((a % n) + n) % n;

const pcsOf = name => null; // (chords are checked from song.band.chords via band.chordPcs)
const stats = {}, problems = [], unmapped = new Map(), rangeErr = [];
const patchNames = new Set(band.presets().patches.map(p => p.name)), kitNames = new Set(band.presets().kits.map(k => k.name));

// a member's range: its sound's, or where a genre of the song casts that sound for that member, the cast's (a singer's
// register comes from the genre's vocal style)
function rangeIn(song, snd, m) {
  const names = [song.band.genre].concat((song.band.added || []).map(a => a.genre));
  const rs = names.map(n => band.genre(n)).filter(gg => gg && band.soundFor(gg, m) === snd).map(gg => band.castRange(gg, m));
  return rs.length ? [Math.min(...rs.map(r => r[0])), Math.max(...rs.map(r => r[1]))] : band.rangeFor(snd, m);
}
function analyse(song) {
  // flatten each member's notes to absolute 16th positions
  const g = band.genre(song.band.genre), N = g.meter === '44' ? 16 : 12, BEAT = g.meter === '128' ? 3 : 4;
  const per = [[], [], [], []];
  const who = song.band.members.map((t, m) => [t, m]).concat((song.band.added || []).map(a => [a.track, ['drums', 'bass', 'keys', 'lead'].indexOf(a.role)]));
  who.forEach(([t, m]) => {
    if (t < 0) return;
    band.flatten(song, t).forEach((ns, bar) => (ns || []).forEach(n => per[m].push({ ...n, s: bar * N + n.s, t }))); // (as they sound)
  });
  const res = { notes: 0, out: 0, beatNotes: 0, clash: 0, range: 0, silent: [] };
  const chordPcs = band.chordInfo(song);
  const scale = band.MODES[{ MAJOR: 'ION', DORIAN: 'DOR', PHRYGIAN: 'PHR', LYDIAN: 'LYD', MIXOLYDIAN: 'MIX', MINOR: 'AEO', 'HARMONIC MIN': 'HAR', 'PENTA MAJOR': 'PMAJ', 'PENTA MINOR': 'PENT', BLUES: 'BLUES' }[song.scale]];
  const subj = band.MODES[g.subj] || scale;
  const lift = song.band.lift || { bar: 1e9, by: 0 };
  for (let m = 1; m < 4; ++m) per[m].forEach(n => {
    res.notes++;
    const snd = song.tracks[n.t].sound, r = rangeIn(song, snd, m); // (a singer's register is the genre's vocal style's: section 27)
    if (n.n < r[0] || n.n > r[1] || n.n < 0 || n.n > 127) { res.range++; rangeErr.push(song.band.genre + ' ' + snd + ' ' + n.n); }
    if (m === 3 && n.n > 84 && !band.HIGH.has(snd)) { res.range++; rangeErr.push(song.band.genre + ' lead ' + snd + ' above C6: ' + n.n); }
    const bar = Math.floor(n.s / N), ch = chordPcs(bar, n.s % N), pc = mod(n.n - song.key - (bar >= lift.bar ? lift.by : 0), 12);
    if (!scale.includes(pc) && !subj.includes(pc) && !ch.includes(pc)) res.out++;
    if (n.s % BEAT === 0) {
      res.beatNotes++;
      const others = [];
      for (let k = 1; k < 4; ++k) if (k !== m) per[k].forEach(o => { if (o.s <= n.s && o.s + o.l > n.s) others.push(o.n); });
      if (others.some(o => { const ic = mod(n.n - o, 12); return (ic === 1 || ic === 11) && !(ch.includes(pc) && ch.includes(mod(o - song.key, 12))); })) res.clash++;
    }
  });
  per[0].forEach(n => { if (n.n < 0 || n.n > 7) res.range++; });
  // silent: a member with no notes in the whole song, unless the genre has no drummer
  for (let m = 0; m < 4; ++m) if (song.band.members[m] >= 0 && !per[m].length && !(m === 0 && g.flags.includes('NOKIT'))) res.silent.push(m);
  return res;
}

// the producer (docs/STELLATE88.md 16): every built song has its sends, effects, inserts, EQ, modulation and master
// where the rules say; no route to a destination its patch cannot hear (model.js M.DESTS need); levels within the
// role's range
global.window = global.window || {};
require(path.join(ROOT, 'ui/model.js'));
const M = global.window.S88;
const prodBad = [];
const ROLE_LEVEL = [[25, 100], [20, 100], [20, 100], [20, 100]]; // (the role targets themselves are measured: s88level, tools/band_trims.js) // drums, bass, third chair, lead (dress: the firmware's base and trims, by role)
function hears(patch, id) {
  const d = M.destOf(id); if (!d) return false;
  const ops = patch.ops || [], k = d.group.startsWith('OP ') ? 'ABCD'.indexOf(d.group[3]) : -1, opsIn = k >= 0 ? [ops[k]].filter(Boolean) : ops;
  const routed = src => (patch.mod || []).some(r => r && r.src === src && r.amt && r.dst && r.dst !== 'OFF');
  if ((id === 'CUTOFF' || id === 'RESONANCE' || id === 'KEYTRACK' || id === 'ENV') && !(patch.filter > 0)) return false;
  switch (d.need) {
    case 'TABLE': case 'CUBE': return opsIn.some(o => o.type === 'TABLE');
    case 'FM': return opsIn.some(o => o.type === 'FM');
    case 'UNISON': return opsIn.some(o => (o.unison | 0) > 1);
    case 'PULSE': return opsIn.some(o => o.type === 'OSC' && o.wave === 3);
    case 'SAMPLE': return opsIn.some(o => o.type === 'SAMPLE');
    case 'VOICE': case 'SING': return opsIn.some(o => o.type === 'VOICE');
    case 'PLUCK': return opsIn.some(o => o.type === 'PLUCK');
    case 'DRUM': return opsIn.some(o => o.type === 'DRUM');
    case 'FIXED': return opsIn.some(o => o.fixed);
    case 'LFO1': return routed(2); case 'LFO2': return routed(3); case 'LFO3': return routed(12); case 'LFO4': return routed(13);
    case 'MENV': return routed(1);
    case 'GLIDE': return patch.glide > 0;
    default: return true;
  }
}
function prodCheck(song, name, seed) {
  const g = band.genre(name), say = x => prodBad.push(name + ' seed ' + seed + ': ' + x);
  if (!song.fx || song.fx.length !== 3 || !/HALL|PLATE|ROOM|GATED|SHIMMER|REVERSE|SPRING/.test(song.fx[2].type || '')) say('no reverb on send C');
  if (!song.mix || song.mix.glue == null || song.mix.tape == null) say('no master (song.mix)');
  { // the DSP-88's chain (docs/STELLATE88.md 3.1): A B C (no order of its own), the reverb in C, an echo with a reverb after it feeds it, rev C
    const REV = ['HALL', 'PLATE', 'ROOM', 'GATED', 'SHIMMER', 'REVERSE'], o = [0, 1, 2];
    if (song.fxOrder != null || song.fxPin) say('a chain order of its own (fxOrder): ' + JSON.stringify(song.fxOrder));
    else {
      o.forEach((k, i) => { const f = song.fx[k], next = o.slice(i + 1).map(q => song.fx[q]).find(x => x.type !== 'OFF');
        if (/ECHO|PING-PONG/.test(f.type) && next && REV.includes(next.type) && !(f.feed > 0)) say('the ' + f.type + ' does not feed the ' + next.type); });
    }
    if (!song.machine || song.machine.dsp !== 'C') say('not the DSP-88 rev C');
  }
  const members = song.band.members || [];
  // a genre with a mix profile (16.1): its reverb, the drums' own space on send B and the drums sending to it, its master
  const prof = band.mixProfile(g);
  if (prof && !band.isChant(name)) {
    if (song.band.mixProfile !== prof.id) say('the mix profile ' + prof.id + ' was not applied');
    if (!song.fx[1] || song.fx[1].type !== prof.drums.space) say('send B is not the drums\' ' + prof.drums.space);
    if (members[0] >= 0 && !(song.tracks[members[0]].sends[1] > 0)) say('the drums do not send to their space');
    if (song.mix.glue !== prof.master.glue) say('the master is not the profile\'s');
  }
  members.forEach((t, m) => {
    if (t < 0) return;
    const tr = song.tracks[t], col = (g.colour || [])[m], chant = band.isChant(name);
    const [lo, hi] = ROLE_LEVEL[m];
    if (!(tr.level >= lo && tr.level <= hi)) say(tr.name + ' level ' + tr.level + ' outside ' + lo + '..' + hi);
    if (!Array.isArray(tr.sends) || tr.sends.length !== 3) say(tr.name + ': no sends');
    if (m > 0 && !chant && !tr.eq) say(tr.name + ': no EQ');
    if (col && !chant && ['SOFT', 'HARD', 'FUZZ', 'FOLD', 'CRUSH'].includes(col[0]) && !(tr.inserts || []).some(i => i.type === (col[0] === 'CRUSH' ? 'CRUSHER' : 'DRIVE'))) say(tr.name + ': the colour\'s ' + col[0] + ' insert is missing');
    if (m === 1 && (g.flags || []).includes('ACID') && !(tr.patch && tr.patch.glide > 0)) say('the acid bass does not slide');
    if (col && !chant && m > 0 && col[6] !== 'NONE' && tr.patch && !(tr.patch.mod || []).some(r => r && r.src === 3 && r.amt)) {
      const dst = col[6] === 'WOB' ? 'CUTOFF' : 'x';
      if (!(dst === 'CUTOFF' && !(tr.patch.filter > 0)) && !(col[6] === 'VIB' && (tr.patch.mod || []).some(r => r && r.amt && (r.dst === 'PITCH' || r.dst === 1)))) say(tr.name + ': the colour\'s ' + col[6] + ' LFO has no route');
    }
    (tr.inserts || []).forEach(i => { if (!M.INSERT_TYPES.some(x => x.name === i.type)) say(tr.name + ': an unknown insert ' + i.type); });
    const pats = [tr.patch].concat(tr.kit || []).filter(Boolean);
    pats.forEach(pt => (pt.mod || []).forEach(r => {
      if (!r || !r.amt || !r.src) return;
      const id = M.destId(r.dst);
      if (id === 'OFF') return;
      if (!M.destOf(id)) say(tr.name + ': a route to an unknown destination ' + r.dst);
      else if (!hears(pt, id)) say(tr.name + ' (' + pt.name + '): a route to ' + id + ', which it cannot hear');
    }));
  });
}
const t0 = Date.now();
const scaleBad = [], libBad = [];
const fam = {};
let total = { notes: 0, out: 0, beatNotes: 0, clash: 0, range: 0, songs: 0, silent: 0, fail: 0 };
for (const { name, family } of band.genres()) {
  const g = band.genre(name);
  for (let m = 0; m < 4; ++m) { const s = band.soundFor(g, m); if (!(m ? patchNames : kitNames).has(s)) unmapped.set(s, (unmapped.get(s) || []).concat(name)); }
  for (let seed = 1; seed <= SEEDS; ++seed) {
    let song;
    try { song = band.build(null, { genre: name, seed: seed * 7919, literal: !!process.env.LITERAL }); } catch (e) { total.fail++; problems.push(name + ' seed ' + seed + ': ' + e.stack.split('\n').slice(0, 3).join(' | ')); continue; }
    const r = analyse(song);
    prodCheck(song, name, seed);
    const f = fam[family] = fam[family] || { notes: 0, out: 0, beatNotes: 0, clash: 0, range: 0, songs: 0, silent: 0 };
    for (const k of ['notes', 'out', 'beatNotes', 'clash', 'range']) { f[k] += r[k]; total[k] += r[k]; }
    f.songs++; total.songs++;
    if (r.silent.length) { f.silent++; total.silent++; problems.push(name + ' seed ' + seed + ': silent members ' + r.silent.join(',')); }
    if (r.range) problems.push(name + ' seed ' + seed + ': ' + r.range + ' notes out of range');
    const L = song.band.lift, lifted = (song.progs || []).some(p => p.chords.some(c => c.tr)); // the last-chorus lift is the chords' too
    if (L ? !(song.progs || []).some(p => p.chords.every(c => c.tr === L.by)) : lifted) problems.push(name + ' seed ' + seed + ': the lift is not a lifted chord sequence');
    if (song.v !== 3 || song.clips || !song.sections.length || !song.scenes.length) problems.push(name + ' seed ' + seed + ': not a version 3 song');
    // the scale: the genre's mode on the machine, every mode named (no fallback), the header's choices hold it
    const want = g.scale || band.SCALE_NAME[g.mode];   // (the arranger's overlay can name the scale: the blues, section 28)
    if (!want) scaleBad.push(name + ': mode ' + g.mode + ' has no scale (SCALE_NAME)');
    else if (song.scale !== want) scaleBad.push(name + ' seed ' + seed + ': scale ' + song.scale + ', its mode ' + g.mode + ' is ' + want);
    if (!M.SCALES[song.scale]) scaleBad.push(name + ': scale ' + song.scale + ' is not one of the machine\'s');
    if (seed === 1) { // the CHORDS library leads with the genre: its own changes first, then its style's idioms
      const L = band.chordLibrary(song, 0), cyc = (g.cycles || []).filter(c => c && c.length).length;
      if (!L.length || L[0].genre !== name) libBad.push(name + ': the library does not lead with it (' + (L[0] || {}).genre + ')');
      else if (L[0].items.length < Math.min(1, cyc) + 1 || !L[0].items.every(x => x.chords.length && x.chords.every(c => typeof c.deg === 'string' && c.beats > 0))) libBad.push(name + ': ' + L[0].items.length + ' sequences, or a chord without a degree');
    }
  }
}
const pct = (a, b) => b ? (100 * a / b).toFixed(2) + '%' : '-';
console.log('family'.padEnd(14), 'songs', 'out-of-key', 'clash', 'silent');
for (const [k, f] of Object.entries(fam).sort()) console.log(k.padEnd(14), String(f.songs).padStart(5), pct(f.out, f.notes).padStart(10), pct(f.clash, f.beatNotes).padStart(7), String(f.silent).padStart(6));
console.log('ALL'.padEnd(14), String(total.songs).padStart(5), pct(total.out, total.notes).padStart(10), pct(total.clash, total.beatNotes).padStart(7), String(total.silent).padStart(6), ' failures', total.fail, ' notes', total.notes, ' range errors', total.range);
console.log('unmapped sounds:', unmapped.size ? [...unmapped].map(([s, g]) => s + ' (' + g.length + ': ' + g.slice(0, 3).join(', ') + ')').join('; ') : 'none');
console.log('approximated sounds:\n  ' + Object.entries(band.APPROX || {}).map(([k, v]) => k + ': ' + v).join('\n  '));
if (rangeErr.length) console.log('range: ' + rangeErr.slice(0, 12).join('; '));
if (problems.length) console.log(problems.length + ' problems:\n  ' + problems.slice(0, 40).join('\n  '));
console.log('time', ((Date.now() - t0) / 1000).toFixed(1) + ' s');
// kit sanity: an acoustic band on a drum machine, or a synth band on an acoustic kit, is flagged
const ACOUSTIC_WHO = /UPRIGHT|BASSES|PIANO|ORGAN|STRINGS|HORNS|TRUMPET|SAX|FIDDLE|VIOLIN|CELLO|BANJO|ACCORDION|SQUEEZE|CLARINET|FLUTE|HARP|SITAR|OUD|LUTE|GUITAR|TINES|VIBES|TUBA|BRASS|MANDOLIN/;
const kitFlags = [], kitKept = [];
// looked at and kept: hip hop is the BOOM kit whatever the band samples; gqom is a machine genre; goth's Doktor Avalanche and
// cold wave's boxes were drum machines; rock, prog and metal named so keep a drummer whatever synths the band holds;
// drum and bass is breaks; motorik and new jack bands play live
const KIT_KEPT = new Set(['GQOM', 'ALT HIP-HOP', 'STHN HIP-HOP', 'HIP-HOP SOUL', 'INDUS ROCK', 'ARENA FUNK', 'PROG METAL', 'BOOGIE ROCK', 'ROCK OPERA',
  'COLD WAVE', 'LEEDS GOTH', 'DRUM+BASS', 'MOTORIK', 'STUDIO PROG', 'BLEAK PROG', 'SUITE PROG', 'NEWJACKBAND', 'CONSCIOUS']);
for (const { name } of band.genres()) {
  const g = band.genre(name), kit = band.kitFor(g), eng = i => (g.sounds[i] || '').split(':')[0];
  if (g.flags.includes('NOKIT')) continue;
  const acoustic = (ACOUSTIC_WHO.test(g.who[0] || '') || eng(1) === 'PHYS') && (g.amp !== 'NONE' || ACOUSTIC_WHO.test(g.who[1] || '') || ['SAMPLE', 'WHEEL', 'PHYS'].includes(eng(2))) && !['ANALOG', 'TRIO', 'LOFI'].includes(eng(3));
  const electronic = ['ANALOG', 'TRIO', 'LOFI', 'FM6'].includes(eng(1)) && ['ANALOG', 'TRIO', 'LOFI', 'FM6'].includes(eng(2)) && g.amp === 'NONE' && !ACOUSTIC_WHO.test((g.who[0] || '') + ' ' + (g.who[1] || ''));
  const flag = acoustic && band.MACHINE_KITS.includes(kit) ? name + ' (acoustic band) on ' + kit : electronic && ['STANDARD', 'ROOM', 'POWER', 'JAZZ', 'BRUSH', 'ORCHESTRA'].includes(kit) ? name + ' (synth band) on ' + kit : null;
  if (flag) (KIT_KEPT.has(name) ? kitKept : kitFlags).push(flag);
}
const KITLIST = {}; band.genres().forEach(({ name }) => { const k = band.kitFor(band.genre(name)); KITLIST[k] = (KITLIST[k] || 0) + 1; });
console.log('kits:', JSON.stringify(KITLIST));
console.log('kit sanity: ' + (kitFlags.length ? kitFlags.length + ' FLAGGED:\n  ' + kitFlags.join('\n  ') : 'none flagged') + ' (' + kitKept.length + ' looked at and kept: ' + kitKept.join('; ') + ')');
if (kitFlags.length) problems.push(kitFlags.length + ' genres on the wrong kind of kit');

// addMember (MORE LIKE adds a missing member with it): a chant (and others) with a member added from other genres
const flows = [];
for (const base of ['GREGORIAN', 'ORGANUM', 'CHORALE', 'BOSSA', 'AMBIENT', 'WALTZ']) {
  const s0 = band.build(null, { genre: base, seed: 3 });
  for (const [role, from] of [['drums', 'TRIP HOP'], ['drums', 'TECHNO'], ['drums', 'BOOM BAP'], ['drums', 'DRUM+BASS'], ['drums', 'AFROBEAT'], ['bass', 'DUB'], ['bass', 'HOUSE'], ['keys', 'JAZZ'], ['lead', 'FUNK']]) {
    try {
      const s = band.addMember(s0, { role, genre: from, seed: 5 }), t = s.tracks.length - 1, r = analyse(s);
      const notes = s.sections.filter(sec => { const sc = s.scenes.find(x => x.id === sec.scene); return sc && sc.pats[t] >= 0; }).length;
      if (!notes) problems.push('addMember ' + base + ' + ' + role + ' from ' + from + ': nothing played');
      flows.push(base + '+' + from + ' ' + role + ': ' + pct(r.out, r.notes) + ' out, ' + pct(r.clash, r.beatNotes) + ' clash');
      total.notes += r.notes; total.out += r.out; total.beatNotes += r.beatNotes; total.clash += r.clash;
    } catch (e) { total.fail++; problems.push('addMember ' + base + ' + ' + from + ': ' + e.message); }
  }
}
console.log('flows (addMember):\n  ' + flows.join('\n  '));

// build replaces the song: ACID HOUSE over RIVER keeps nothing of RIVER (its tracks, sounds, effects, chords)
{
  const river = JSON.parse(fs.readFileSync(path.join(ROOT, 'ui/songs/river.json')));
  const s = band.build(river, { genre: 'ACID HOUSE', seed: 7 });
  const rPatches = new Set([].concat(...river.tracks.map(t => [JSON.stringify(t.patch)].concat((t.kit || []).map(k => JSON.stringify(k))))));
  const kept = [];
  s.tracks.forEach(t => { if (rPatches.has(JSON.stringify(t.patch))) kept.push(t.name + "'s patch"); if ((t.lyric || '') && river.tracks.some(r => r.lyric === t.lyric)) kept.push(t.name + "'s lyric"); });
  if (JSON.stringify(s.fx) === JSON.stringify(river.fx)) kept.push('the effects');
  if (s.bpm === river.bpm && s.key === river.key) kept.push('tempo and key');
  if (s.tracks.length !== s.band.members.filter(m => m >= 0).length) kept.push(s.tracks.length + ' tracks for a band of ' + s.band.members.filter(m => m >= 0).length);
  if (!/^ACID HOUSE/.test(s.name)) kept.push('the name ' + s.name);
  const tAcid = s.tracks.find(t => t.patch && /ACID/.test(t.patch.name));
  if (!tAcid) kept.push('no acid bass');
  console.log('ACID HOUSE over RIVER: ' + s.name + ', ' + s.tracks.map(t => t.name + '=' + (t.patch ? t.patch.name : '?') + (t.inserts.length ? '+' + t.inserts.map(i => i.type).join('+') : '')).join(', ') + '; fx ' + s.fx.map(f => f.type).join(', ') + (kept.length ? '; KEPT: ' + kept.join(', ') : '; nothing of RIVER kept'));
  if (kept.length) problems.push('build over RIVER kept: ' + kept.join(', '));
}
// Pitch (Paul: "The viola in taqsim is just endless pitch wobble", "the Oud sounds like an angry cat", "the saxophone
// on Jazz Head ... completely bananas"): every member's vibrato, the patch's and the genre colour's together, one LFO
// at most and 30 cents each way at most; a chair that names its instrument gets it (TAQSIM's OUD is an oud, not the
// LEAD GUITAR its LEADGTR flag used to put there).
const pitchBad = [];
for (const name of band.genres().map(g => g.name || g)) {
  const g = band.genre(name);
  let song; try { song = band.build(null, { genre: name, seed: 7 }); } catch (e) { continue; }
  song.tracks.forEach(t => {
    if (!t.patch || t.mode === 3 || !t.patch.mod) return;
    const vib = t.patch.mod.filter(r => r.dst === 1 && (r.src === 2 || r.src === 3) && r.amt);
    const cents = vib.reduce((a, r) => a + Math.abs(r.amt) * 24, 0);
    if (vib.length > 1 || cents > 30) pitchBad.push(name + ' ' + t.name + ' (' + t.patch.name + '): ' + vib.length + ' vibratos, ' + Math.round(cents) + ' cents');
  });
  const who = (g.who || [])[2], want = who && band.WHO && band.WHO[who];
  const lead = band.soundFor(g, 3);
  if (want && who !== 'LEAD GTR' && lead !== want && !/CHANT|GREGORIAN|ORGANUM/.test(name) && (g.flags || []).includes('LEADGTR')) pitchBad.push(name + ': the ' + who + ' chair plays ' + lead);
}
if (pitchBad.length) { console.log('pitch: ' + pitchBad.length + ' problems'); pitchBad.slice(0, 12).forEach(p => console.log('  ' + p)); }
else console.log('pitch: every member has one vibrato at most, 30 cents at most; named chairs get their instrument');
// the genre's EQ and dynamics (16.1's eq and dyn, docs/STELLATE88.md 17.3): BAND's strips differ by genre (a dub bass deep
// and its highs dark, a house kit bright, jazz near flat, a chant's voices with air); restraint: most members one insert
// or none, a pad none of its own, CRUSHER and the gates only where the genre's colour or kind asks
{
  const eqOf = (s, role) => { const t = s.tracks.find((tr, i) => band.roleOfMember(tr, (s.band.members || []).indexOf(i)) === role); return Object.assign({ low: 64, high: 64, mid: 64 }, (t && t.eq) || {}); };
  const S = n => band.build(null, { genre: n, seed: 3 }), dub = S('DUB'), house = S('HOUSE'), jazz = S('JAZZ'), greg = S('GREGORIAN'), post = S('POST-ROCK');
  if (!(eqOf(dub, 'bass').low > 64 + 5)) prodBad.push('EQ: DUB\'s bass not deep (' + eqOf(dub, 'bass').low + ')');
  if (!(eqOf(dub, 'keys').high < 64 || eqOf(dub, 'pad').high < 64)) prodBad.push('EQ: DUB\'s highs not dark');
  if (!(eqOf(house, 'drums').high > eqOf(dub, 'drums').high + 5)) prodBad.push('EQ: HOUSE\'s hats not brighter than DUB\'s');
  if (!(eqOf(post, 'drums').low > 64 + 5)) prodBad.push('EQ: POST-ROCK\'s drums not huge');
  const dev = s => s.tracks.reduce((a, t) => a + (t.eq ? Math.abs(t.eq.low - 64) + Math.abs(t.eq.mid - 64) + Math.abs(t.eq.high - 64) : 0), 0);
  if (!(dev(jazz) < dev(house))) prodBad.push('EQ: JAZZ not nearer flat than HOUSE');
  if (!greg.tracks.some(t => t.eq && t.eq.high > 64 && t.patch && (t.patch.ops || []).some(o => o.type === 'VOICE'))) prodBad.push('EQ: a chant\'s voices without air');
  const sig = s => JSON.stringify(s.tracks.map(t => t.eq));
  if (new Set([dub, house, jazz, post, greg].map(sig)).size < 5) prodBad.push('EQ: two genres with the same strips');
  // the inserts: how many a member has, over the spread of genres built above
  let members = 0, none = 0, one = 0, many = 0, padIns = 0;
  for (const n of ['DUB', 'HOUSE', 'JAZZ', 'POST-ROCK', 'GREGORIAN', 'METAL', 'BOSSA', 'TECHNO', 'AMBIENT', 'FUNK', 'COUNTRY', 'AFROBEAT']) {
    const s = S(n);
    (s.band.members || []).forEach((t, m) => { if (t < 0) return; const tr = s.tracks[t], k = (tr.inserts || []).length; members++; if (!k) none++; else if (k === 1) one++; else many++; if (band.roleOfMember(tr, m) === 'pad' && (tr.inserts || []).some(x => x.type === 'COMPRESSOR' || x.type === 'TRANSIENT')) padIns++; });
  }
  console.log('inserts: ' + members + ' members over 12 genres: ' + none + ' none, ' + one + ' one, ' + many + ' two or three');
  if (padIns) prodBad.push('inserts: a pad compressed');
  if (many > members / 3) prodBad.push('inserts: too many members with two or more (' + many + ' of ' + members + ')');
  const ins = s => JSON.stringify(s.tracks.map(t => (t.inserts || []).map(x => x.type + x.mix)));
  if (ins(jazz) === ins(house) || ins(dub) === ins(house)) prodBad.push('inserts: two genres with the same');
}
console.log('production: ' + (prodBad.length ? prodBad.length + ' problems:\n  ' + prodBad.slice(0, 20).join('\n  ') : 'every song has its sends, effects, inserts, EQ, modulation (heard) and master; levels within the role ranges'));
// the scale and the chord library, beyond the builds above: MORE LIKE (the target's scale from half way, the notes moved with it), the idioms written in the song's scale
{
  const per = {}; band.genres().forEach(({ name }) => { const m = band.genre(name).mode; per[m] = per[m] || band.SCALE_NAME[m] || 'NONE'; });
  console.log('scales: ' + Object.entries(per).map(([m, sc]) => m + ' ' + sc).join(', '));
  const h = band.build(null, { genre: 'HOUSE', seed: 3 });
  for (const [to, amt] of [['METAL', 60], ['FLAMENCO', 100], ['GAMELAN', 100], ['DUB', 50]]) {
    const m = band.moreLike(h, { genre: to, amount: amt, seed: 3 });
    if (m.scale !== band.scaleOfGenre(to)) scaleBad.push('MORE LIKE ' + to + ' ' + amt + '%: scale ' + m.scale + ', the genre\'s ' + band.scaleOfGenre(to));
    if (band.chordLibrary(m, 0)[0].genre !== to) libBad.push('MORE LIKE ' + to + ': the library does not lead with it');
  }
  const low = band.moreLike(h, { genre: 'METAL', amount: 20, seed: 3 });
  if (low.scale !== h.scale && !/MINOR|DORIAN|PHRYGIAN|HARMONIC/.test(h.scale)) scaleBad.push('MORE LIKE 20%: a major song flipped to ' + low.scale);
  // written in the song's scale: METAL's i bVI bVII in a MAJOR song needs its flats, in PHRYGIAN none
  const maj = Object.assign(band.build(null, { genre: 'HOUSE', seed: 3 }), { scale: 'MAJOR' }), phr = Object.assign(band.build(null, { genre: 'HOUSE', seed: 3 }), { scale: 'PHRYGIAN' });
  const epic = s => (band.genreSequences('METAL', s).find(x => x.name === 'EPIC') || {}).text;
  if (epic(maj) !== 'i bVI bIII bVII' || epic(phr) !== 'i VI III VII') libBad.push('METAL EPIC in MAJOR ' + epic(maj) + ', in PHRYGIAN ' + epic(phr));
  const blues = band.chordLibrary(band.build(null, { genre: 'BLUES', seed: 1 }), 0)[0];
  if (blues.style !== 'BLUES' || !blues.items.some(x => /^I7 IV7 I7 V7 IV7 I7 V7$/.test(x.text))) libBad.push('BLUES: no 12-bar (' + blues.items.map(x => x.text).join(' | ') + ')');
  const fl = band.chordLibrary(band.build(null, { genre: 'FLAMENCO', seed: 1 }), 0)[0];
  if (!fl.items.some(x => x.name === 'ANDALUSIAN')) libBad.push('FLAMENCO: no Andalusian cadence');
  const jz = band.chordLibrary(band.build(null, { genre: 'JAZZ', seed: 1 }), 0)[0];
  if (!['II-V-I', 'RHYTHM CHANGES'].every(n => jz.items.some(x => x.name === n))) libBad.push('JAZZ: no ii-V-I or rhythm changes');
}
console.log('scale: ' + (scaleBad.length ? scaleBad.length + ' problems:\n  ' + scaleBad.slice(0, 20).join('\n  ') : 'every genre built in its own mode\'s scale; MORE LIKE takes the target\'s'));
console.log('chord library: ' + (libBad.length ? libBad.length + ' problems:\n  ' + libBad.slice(0, 20).join('\n  ') : 'every built song\'s library leads with its genre'));
if (scaleBad.length || libBad.length) prodBad.push('the scale or the chord library');
// the style's production (docs/STELLATE88.md 25): every genre has a style; a doubled chair plays its source's part (after
// MORE LIKE too), on its own track, within eight tracks and the pool; SMART MIX gets the style's loudness and space
{
  const styleBad = [];
  let layered = 0;
  for (const { name } of band.genres()) {
    const st = band.styleOf(name);
    if (!band.STYLES.includes(st)) styleBad.push(name + ': no style');
    const o = band.smartMixOpts(name);
    if (!(o.target < -6 && o.target > -24 && o.limit >= 0 && o.profile && typeof o.profile.space === 'number')) styleBad.push(name + ': SMART MIX options ' + JSON.stringify(o));
    const s = band.build(null, { genre: name, seed: 7 });
    if (s.tracks.length > 8) styleBad.push(name + ': ' + s.tracks.length + ' tracks');
    if (band.budget(s).peak > band.POOL) styleBad.push(name + ': over the pool, ' + band.budget(s).peak);
    for (const L of (s.band.layers || [])) {
      ++layered;
      if (JSON.stringify(s.tracks[L.track].patterns) !== JSON.stringify(s.tracks[L.of].patterns)) styleBad.push(name + ': the double plays another part');
      if (s.scenes.some(sc => sc.pats[L.track] !== sc.pats[L.of])) styleBad.push(name + ': the double sits out where its source plays');
      if (Math.sign(s.tracks[L.track].pan) === Math.sign(s.tracks[L.of].pan)) styleBad.push(name + ': the double is not apart from its source');
    }
  }
  const m = band.moreLike(band.build(null, { genre: 'DEATH METAL', seed: 7 }), { genre: 'JAZZ', amount: 100, seed: 3 });
  for (const L of (m.band.layers || [])) if (JSON.stringify(m.tracks[L.track].patterns) !== JSON.stringify(m.tracks[L.of].patterns)) styleBad.push('MORE LIKE: the double kept the old part');
  console.log('style: ' + (styleBad.length ? styleBad.length + ' problems:\n  ' + styleBad.slice(0, 20).join('\n  ') : 'every genre styled; ' + layered + ' doubled chairs in step with their sources, within eight tracks and the pool'));
  if (styleBad.length) prodBad.push(...styleBad);
}
// the composer's depth (docs/STELLATE88.md 28): each item of the round, checked
const depthBad = [];
{
  const bad = x => depthBad.push(x), S = (n, o) => band.build(null, Object.assign({ genre: n, seed: 7 }, o || {}));
  const all = band.genres().map(x => band.genre(x.name)), raw = band.genres().map(x => band.stellateGenre(x.name));
  const tmpl = {}; all.forEach(g => { if (g.family === g.name) tmpl[g.name] = g; });
  // 1. a tune and a colour of its own
  const themes = new Set(all.map(g => JSON.stringify(g.themes))), cols = new Set(all.map(g => JSON.stringify(g.colour)));
  if (themes.size < 500) bad('themes: ' + themes.size + ' distinct sets of 516');
  if (cols.size < 500) bad('colour: ' + cols.size + ' distinct of 516');
  const same = all.filter(g => g.family !== g.name && JSON.stringify(g.themes) === JSON.stringify(tmpl[g.family].themes)).map(g => g.name);
  if (same.length) bad('themes: ' + same.length + ' variants play their template\'s tune (' + same.slice(0, 4).join(', ') + ')');
  if (JSON.stringify(band.genre('HEAVY METAL').themes) === JSON.stringify(band.genre('BLUES').themes)) bad('HEAVY METAL plays BLUES\'s tune');
  if (JSON.stringify(band.genre('SYMPHONY').themes) === JSON.stringify(band.genre('FADO').themes)) bad('SYMPHONY plays FADO\'s tune');
  if (!band.depthOf('HEAVY METAL') || !band.depthOf('HEAVY METAL').why.length) bad('depthOf: HEAVY METAL says nothing of what was derived');
  if (JSON.stringify(raw.find(g => g.name === 'HEAVY METAL').themes) !== JSON.stringify(band.stellateGenre('BLUES').themes)) bad('genres.json changed (the overlay must leave it as Stellate made it)');
  // 2. the changes: one chord only where it is the music
  const one = all.filter(g => g.cycles.every(c => c.every(d => d === 0)));
  const wrongOne = one.filter(g => !band.ONE_IS_RIGHT.test(g.name) && !['chant', 'techno'].includes(band.styleOf(g)));
  if (wrongOne.length) bad('changes: one chord in ' + wrongOne.map(g => g.name).join(', '));
  for (const n of ['HEAVY METAL', 'SEA SHANTY', 'MAMBO', 'NEW ORLEANS', 'DEEP FUNK', 'GOTHIC ROCK', 'APPALACHIAN', 'NURSERY', 'BHANGRA', 'RAI']) { const g = band.genre(n); if (g && new Set(g.cycles[0]).size < 2) bad('changes: ' + n + ' on one chord'); }
  for (const n of ['TECHNO', 'RAGA', 'GAMELAN', 'DRONE', 'GREGORIAN']) { const g = band.genre(n); if (g && new Set([].concat(...g.cycles)).size > 1) bad('changes: ' + n + ' lost its one chord'); }
  // 3. the drummer and the arrangement
  const drumOf = s => s.tracks[s.band.members[0]];
  const fillBars = s => { const f = band.flatten(s, s.band.members[0]); return (s.band.words || []).map((w, b) => w[0] === 'FILL' ? JSON.stringify((f[b] || []).filter(x => x.s >= 8).map(x => [x.s, x.n])) : null).filter(Boolean); };
  const fills = {}; for (const n of ['HEAVY METAL', 'JAZZ', 'REGGAE', 'TRAP', 'SALSA', 'HOUSE', 'BOOM BAP']) fills[n] = new Set(fillBars(S(n)));
  const fk = Object.keys(fills); for (let i = 0; i < fk.length; ++i) for (let j = i + 1; j < fk.length; ++j) if (fills[fk[i]].size && [...fills[fk[i]]].every(x => fills[fk[j]].has(x)) && [...fills[fk[j]]].every(x => fills[fk[i]].has(x))) bad('fills: ' + fk[i] + ' and ' + fk[j] + ' fill alike');
  const bridgeWord = n => { const s = S(n), f = s.band.form.findIndex(x => x.role === 'BRIDGE'); return f < 0 ? null : s.band.words[s.band.form[f].start][0]; };
  const bw = ['ROCK', 'REGGAE', 'HOUSE', 'JAZZ', 'PUNK'].map(bridgeWord).filter(Boolean);
  if (new Set(bw).size < 3) bad('bridges: one feel everywhere (' + bw.join(', ') + ')');
  { const p = S('PUNK'), f = S('IRISH TRAD'), fu = S('FUNK');
    if (!(p.band.form[0].role === 'INTRO' && p.band.form[0].bars === 1 && p.band.words[0][0] === 'COUNT')) bad('intro: PUNK has no count-in');
    if (f.band.form[0].role === 'INTRO') bad('intro: IRISH TRAD does not start cold');
    if (!(fu.band.words[0][0] !== 'OUT' && fu.band.words[0][1] === 'OUT')) bad('intro: FUNK has no drum intro');
    if (!fu.tracks.some(t => t.patterns.some(q => (q.lanes || []).some(l => l.dst === 'LEVEL' && l.vals[0] > l.vals[l.vals.length - 1])))) bad('outro: FUNK does not fade');
    const gh = drumOf(fu).patterns.reduce((a, q) => a + band.notesAtPass(q, 0).filter(x => x.n === 1 && x.v < 45).length, 0);
    if (!gh) bad('ghosts: FUNK\'s snare has no ghost notes'); }
  { const r = S('GLAM ROCK'), d = band.flatten(r, r.band.members[0]); const downs = r.band.form.filter(x => !['INTRO', 'BREAK', 'BUILD', 'TAG'].includes(x.role) && x.start > 0);
    const crashed = downs.filter(x => (d[x.start] || []).some(n => n.s === 0 && (n.n === 4 || n.n === 2))).length; if (crashed < downs.length * 0.8) bad('crash: GLAM ROCK crashes on ' + crashed + ' of ' + downs.length + ' downbeats'); }
  { const h = band.genre('BOOM BAP'), j = band.genre('JAZZ'); if (S('BOOM BAP').band.form.filter(x => x.role === 'VERSE').every(x => x.bars < 16)) bad('forms: BOOM BAP has no 16-bar verses'); if (j.plan === 'HEAD' && j.form !== 'AABA') bad('forms: JAZZ is not AABA'); }
  // 4. builds on the machine's features
  { const h = S('TRANCE'), ls = [].concat(...h.tracks.map(t => [].concat(...t.patterns.map(q => (q.lanes || []).map(l => l.dst)))));
    for (const want of ['CUTOFF', 'LEVEL', 'EQ HIGH']) if (!ls.includes(want)) bad('builds: TRANCE has no ' + want + ' lane');
    if (!ls.some(x => /^INSERT \d P1$/.test(x)) || !h.tracks.some(t => (t.inserts || []).some(i => i.type === 'FILTER' && i.mode === 2))) bad('builds: TRANCE has no HIGH PASS'); }
  { const d = S('DUB'); if (!d.tracks.some(t => t.patterns.some(q => (q.lanes || []).some(l => l.dst === 'SEND A' && Math.max(...l.vals) > Math.min(...l.vals))))) bad('throws: DUB has no echo throws');
    if (!d.tracks.some(t => t.patterns.some(q => q.mangles.some(m => m.type === 'ECHO')))) bad('mangles: DUB has no ECHO'); }
  if (!S('TRAP').tracks.some(t => t.patterns.some(q => q.mangles.some(m => m.type === 'ROLL')))) bad('mangles: TRAP has no ROLL');
  { const PLAYED = ['jazz', 'vintage', 'blues', 'folk', 'world', 'latin', 'soul', 'gospel', 'funk', 'classical', 'rock', 'hard-rock', 'metal', 'punk', 'grunge', 'goth', 'shoegaze', 'post-rock', 'pop'];
    let want = 0, got = 0; band.genres().filter(x => PLAYED.includes(band.styleOf(x.name))).slice(0, 120).forEach(x => { const s = S(x.name), t = s.tracks[s.band.members[0]]; if (!t || t.human) return; want++; if (t.patterns.some(q => q.mangles.some(m => m.type === 'HUMANIZE'))) got++; });
    if (!want || got < want) bad('mangles: HUMANIZE on ' + got + ' of ' + want + ' played kits without a human of their own'); }
  { const n = S('NEO-SOUL'), d = drumOf(n); if (!d.patterns.some(q => q.notes.some(x => x.n === 1 && x.o > 0))) bad('groove: NEO-SOUL\'s snare is not laid back');
    if (!d.patterns.some(q => (q.subs || []).length)) bad('SUBs: NEO-SOUL\'s drums have none');
    if (!d.patterns.some(q => q.notes.some(x => x.c >= 1))) bad('conditions: NEO-SOUL has no conditional notes'); }
  { const dn = drumOf(S('DRUM+BASS')); if (!dn.patterns.some(q => q.notes.some(x => x.n === 3 && x.o < 0))) bad('groove: DRUM+BASS hats are not pushed'); }
  let over = 0, wide = 0;
  for (const { name } of band.genres()) { const s = band.build(null, { genre: name, seed: 3 }); if (s.tracks.length > 8) wide++; if (band.budget(s).peak > band.POOL) over++;
    s.tracks.forEach(t => t.patterns.forEach(q => { (q.subs || []).forEach(u => { if (u.s + u.len > q.len || u.vars.length > 16 || u.vars.some(v => v.rep < 1 || v.rep > 16 || v.notes.some(x => x.s < 0 || x.s >= u.len || x.n < 0 || x.n > u.hi - u.lo))) bad(name + ': a SUB out of its box'); }); if ((q.subs || []).length > 8) bad(name + ': more than 8 SUBs'); (q.lanes || []).forEach(l => { if (l.vals.length !== q.len) bad(name + ': a lane not its pattern long'); }); })); }
  if (wide) bad('budget: ' + wide + ' songs over eight tracks');
  if (over) bad('budget: ' + over + ' songs over the pool');
  // 5. swing and feel
  for (const n of ['SKA', 'REGGAE', 'BOOM BAP', 'SWING', 'NEO-SOUL']) { const s = S(n); if (!(s.swing > 50)) bad('swing: ' + n + ' is straight'); }
  if (S('SWING').swingDiv !== 8) bad('swing: SWING swings 16ths');
  if (band.feelOf('BLUES').div !== 8 || band.feelOf('HIP HOP').div !== 16) bad('feelOf: BLUES on 8ths, HIP HOP on 16ths');
  const straight = all.filter(g => g.meter === '44' && !g.swing && !g.feel).length; if (straight > 260) bad('swing: ' + straight + ' genres straight');
  // 6. the words
  { const m = S('HEAVY METAL'), lead = m.tracks[m.band.members[3]], ws = [].concat(...lead.patterns.map(q => q.notes.filter(x => x.w).map(x => x.w)));
    if (ws.length < 40) bad('words: HEAVY METAL\'s singer sings ' + ws.length + ' syllables');
    if (ws.join(' ').includes('river')) bad('words: HEAVY METAL sings of the river');
    if (lead.lyric) bad('words: the lyric left on the track (the words are on the notes)');
    const banks = new Set(band.genres().slice(0, 200).map(x => band.lyricBankOf(band.genre(x.name)).key)); if (banks.size < 10) bad('words: ' + banks.size + ' banks over 200 genres');
    if (band.lyricBankOf(band.genre('J-POP') || band.genre('CITY POP')).lang !== 'JA') bad('words: J-POP not in Japanese');
    if (band.lyricBankOf(band.genre('REQUIEM') || band.genre('CHORALE')).lang !== 'LA') bad('words: the requiem not in Latin');
    const c = S('SOUL', { lyric: 'paper moon over the sea' }), ct = c.tracks[c.band.sung ? c.band.sung.track : -1];
    if (!ct || !ct.patterns.some(q => q.notes.some(x => x.w === 'paper'))) bad('words: COMPOSE\'s lyric not sung');
    const subbed = [m, c].some(s => s.tracks.some(t => t.patterns.some(q => (q.subs || []).some(u => u.vars.length > 1 && u.vars[1].notes.some(x => x.w)))));
    if (!subbed && !band.genres().slice(0, 60).some(x => { const s = S(x.name); return s.tracks.some(t => t.patterns.some(q => (q.subs || []).some(u => u.vars.length > 1 && u.vars[1].notes.some(n => n.w)))); })) bad('words: no SUB carries a second verse'); }
  { const rap = ['BOOM BAP', 'TRAP', 'CRUNK', 'GRIME', 'DRILL'].map(n => S(n)).find(s => s.band.sung && s.band.sung.rap);
    if (!rap) bad('rap: no rapper among BOOM BAP, TRAP, CRUNK, GRIME, DRILL');
    else { const lw = rap.band.words.map(w => w[3]); if (!lw.includes('RAPS')) bad('rap: no flow in the verses');
      const f = band.flatten(rap, rap.band.sung.track), bars = lw.map((w, b) => w === 'RAPS' ? f[b] || [] : null).filter(Boolean);
      const span = Math.max(...bars.map(b => b.length ? Math.max(...b.map(x => x.n)) - Math.min(...b.map(x => x.n)) : 0)), dens = bars.reduce((a, b) => a + b.length, 0) / bars.length;
      if (span > 7 || dens < 6) bad('rap: a flow of ' + dens.toFixed(1) + ' notes a bar over ' + span + ' semitones'); } }
  // 7. DEVELOP knows the band's words (or the composer says why one is not a bar's change)
  { global.window = global.window || {}; const DW = new Set(global.window.S88.DEVELOP_WORDS), used = new Set();
    for (const n of ['HEAVY METAL', 'JAZZ', 'HOUSE', 'DUB', 'PUNK', 'BOOM BAP', 'BLUES', 'FUNK', 'BOSSA', 'SEA SHANTY']) S(n).band.words.forEach(w => w.forEach(x => x && used.add(x)));
    const miss = [...used].filter(w => !DW.has(w) && !band.NOT_DEVELOP[w]); if (miss.length) bad('DEVELOP: the band writes ' + miss.join(', ') + ', which DEVELOP does not know');
    if (DW.size < 30) bad('DEVELOP: ' + DW.size + ' words'); }
  // 8. COMPOSE's choices
  { const two = S('ROCK', { members: [0, -1, -1, 3] }); if (two.tracks.filter((t, i) => !(t.band && t.band.layer)).length !== 2 || two.band.members[1] !== -1) bad('members: ROCK with drums and lead made ' + two.tracks.length + ' tracks');
    const loop = S('ROCK', { whole: false }); if (loop.band.form.length !== 1) bad('length: a LOOP is ' + loop.band.form.length + ' sections');
    const short = S('ROCK', { bars: 32 }); if (short.band.bars > 40) bad('length: SHORT is ' + short.band.bars + ' bars'); }
}
console.log('depth (section 28): ' + (depthBad.length ? depthBad.length + ' problems:\n  ' + depthBad.join('\n  ') : 'a tune and colour a genre, real changes, a drummer and an arrangement a style, builds on the machine, swing, words, DEVELOP, COMPOSE\'s choices'));
// casting (docs/STELLATE88.md 27): the singer, the bass, the guitar and the kit of a dozen genres, as built
const castBad = [];
{
  const built = name => band.build(null, { genre: name, seed: 1 });
  const memberTrack = (s, m) => s.band.members[m] >= 0 ? s.tracks[s.band.members[m]] : null;
  const vopOf = t => t && t.patch && (t.patch.ops || []).find(o => o && o.type === 'VOICE');
  const leadNotes = s => [].concat(...band.flatten(s, s.band.members[3]).map(b => (b || []).map(n => n.n))).filter(Number.isFinite).sort((a, b) => a - b);
  const med = a => a[a.length >> 1];
  const want = (ok, what) => { if (!ok) castBad.push(what); };
  const singer = (name, f) => { const s = built(name), t = memberTrack(s, 3), v = vopOf(t); want(!!v, name + ': no singer'); if (v) f(s, t, v, leadNotes(s)); };
  singer('DEATH METAL', (s, t, v, ns) => {
    want(v.voiceType === 0 && med(ns) < 55, 'DEATH METAL: the singer is not low (type ' + v.voiceType + ', median ' + med(ns) + ')');
    want((t.patch.drive || 0) >= 50 && (v.choir || 1) >= 2 && (t.patch.speech || {}).vib === 0, 'DEATH METAL: the growl is not rough (drive ' + t.patch.drive + ', choir ' + v.choir + ')');
    want(s.band.cast && s.band.cast.voice === 'GROWL' && s.band.cast.sing.growl >= 60 && s.band.cast.sing.effort >= 80, 'DEATH METAL: no GROWL targets (growl, effort) for the singing voice');
  });
  singer('BLACK METAL', (s, t, v, ns) => want(v.breath >= 60 && (t.patch.drive || 0) >= 60 && med(ns) >= 57, 'BLACK METAL: not a high rasp'));
  for (const name of ['GRAND OPERA', 'BEL CANTO']) singer(name, (s, t, v, ns) => {
    want(v.voiceType === 3 && (t.patch.speech || {}).vib >= 55 && v.breath <= 10 && med(ns) >= 62, name + ': not a trained soprano (type ' + v.voiceType + ', vib ' + (t.patch.speech || {}).vib + ', median ' + med(ns) + ')');
    want(s.band.cast && s.band.cast.sing.singRing >= 80, name + ': no RING target');
  });
  singer('VERISMO', (s, t, v) => want(v.voiceType === 1 && s.band.cast.sing.singRing >= 80, 'VERISMO: not a trained tenor'));
  singer('GOSPEL', (s, t, v) => want((v.voiceType === 2 || v.voiceType === 1) && (t.patch.speech || {}).vib >= 50 && s.band.cast.sing.effort >= 80, 'GOSPEL: not a big chest voice'));
  singer('APPALACHIAN', (s, t, v) => want(v.breath >= 25 && (t.patch.speech || {}).vib <= 15, 'APPALACHIAN: the folk singer is not plain and breathy'));
  singer('K-POP', (s, t, v) => want(v.voiceType >= 2 && v.vowel > 0, 'K-POP: the pop lead is not bright'));
  singer('CRUNK', (s, t, v, ns) => {
    want((t.patch.speech || {}).vib === 0 && ns[ns.length - 1] - ns[0] <= 15, 'CRUNK: the rap is sung (range ' + ns[0] + '..' + ns[ns.length - 1] + ')');
    const sung = [].concat(...t.patterns.map(p => p.notes.filter(x => x.w).map(x => x.w))).join(' ');   // (the words are on the notes, from the rap bank: section 28)
    want(sung.length > 0 && !/river/.test(sung) && !/river/.test(t.lyric || ''), 'CRUNK: the rapper sings the river text');
  });
  // every singer in a man's voice sings in a man's register (Paul: "the singer for death metal appears to be a soprano")
  for (const { name } of band.genres()) {
    const c = band.castOf(name);
    if (c && c.voice && [0, 1].includes(c.voice.op.voiceType) && c.sounds[3] === 'VOX LEAD' && !band.cast().voices[c.voice.style].falsetto) want(c.voice.range[1] <= 74 && c.voice.range[0] <= 57, name + ': a man\'s voice cast in a soprano\'s range ' + c.voice.range);
  }
  // the band: metal's bass is electric and its guitar distorted, played with its amp; techno and house on machines;
  // jazz on an upright; Arabic music on the darbuka; a rock kit has its crash
  for (const name of ['DEATH METAL', 'THRASH METAL', 'HEAVY METAL', 'DOOM METAL', 'PROG METAL', 'PUNK']) {
    const s = built(name), b = memberTrack(s, 1), k = memberTrack(s, 2);
    want(b && /^(PICK|FINGER) BASS$/.test(b.sound), name + ': the bass is ' + (b && b.sound));
    want(k && /DIST|FUZZ|CRUNCH/.test(k.sound) && (k.inserts || []).some(i => i.type === 'DRIVE'), name + ': the guitar is ' + (k && k.sound) + ' without its amp');
    want(band.genre(name) && band.castAmp(band.genre(name)), name + ': no amp for the guitar');
    const d = memberTrack(s, 0);
    want(d && d.kit[2].name === 'CRASH' && s.tracks[s.band.members[0]].patterns.some(p => p.notes.some(n => n.n === 2 && n.s === 0)), name + ': no crash on the downbeats');
  }
  for (const name of ['TECHNO', 'HOUSE', 'ACID HOUSE', 'TRANCE']) { const k = band.kitFor(band.genre(name)); want(band.MACHINE_KITS.includes(k), name + ': on a ' + k + ' kit'); }
  for (const name of ['JAZZ', 'BEBOP', 'SWING'].filter(n => band.genre(n))) { const b = band.soundFor(band.genre(name), 1); want(/UPRIGHT|CONTRABASS/.test(b), name + ': the bass is ' + b); }
  for (const name of ['TARAB', 'MUWASHSHAH', 'ANDALUSI']) want(band.kitFor(band.genre(name)) === 'WORLD PERC', name + ': not on the darbuka and frame drum');
  // the style tag, never the family: HEAVY METAL (family BLUES) is metal, QAWWALI (family COUNTRY) is Indian
  want(band.tagOf(band.genre('HEAVY METAL')) === 'METAL' && band.tagOf(band.genre('QAWWALI')) === 'INDIAN' && band.tagOf(band.genre('IRISH TRAD')) === 'CELTIC', 'style tags: the family leaks through');
  want(band.genres().every(g => band.cast().styles[g.name]), 'style tags: a genre without one');
  // the production style the genre evaluation keys on (B.styleOf): the overlay's (cast.json productionStyle and
  // productionStyleNames) for every genre, the evaluation's own guess only without the overlay
  want(band.genres().every(g => band.STYLES.includes(band.productionStyleOf(band.genre(g.name))) && band.styleOf(g.name) === band.productionStyleOf(band.genre(g.name))), 'production styles: a genre whose B.styleOf is not the overlay\'s');
  want(band.styleOf('DEATH METAL') === 'extreme-metal' && band.styleOf('HEAVY METAL') === 'metal' && band.styleOf('QAWWALI') === 'world' && band.styleOf('SHOEGAZE') === 'shoegaze' && band.styleOf('CARMEN') === 'early', 'production styles: DEATH METAL, HEAVY METAL, QAWWALI, SHOEGAZE, CARMEN');
  { const keep = band.cast(); band.setCast(null);
    want(band.genres().every(g => band.STYLES.includes(band.styleOf(g.name))) && band.tagOf(band.genre('HEAVY METAL')) === band.genre('HEAVY METAL').family, 'without the overlay: the guessed styles and the family');
    band.setCast(keep); }
  // Stellate's own choice wins (section 27.7): every chair the overlay recasts away from B.ownSound / B.ownKit (the
  // composer on Stellate's genre data, no overlay) is recast by a cast.json entry that names that genre, by its whole
  // name, on purpose; the style tag recasts nothing. MINNEAPOLIS lost its synth-funk to a FUNK tag's clav.
  { const C = band.cast(), names = re => re.replace(/[\^$()]/g, '').split('|'), unnamed = [];
    for (const { name } of band.genres()) {
      const g = band.genre(name);
      if (band.kitFor(g) !== band.ownKit(g)) { const r = C.kits.find(([re]) => new RegExp(re).test(name)); if (!r || !names(r[0]).includes(name)) unnamed.push(name + ' kit ' + band.ownKit(g) + ' > ' + band.kitFor(g)); }
      if (band.isChant(name)) continue;
      for (let m = 1; m < 4; ++m) if (band.soundFor(g, m) !== band.ownSound(g, m)) {
        const r = band.castSoundRule(g, m);
        if (!r || !names(r[0]).includes(name)) unnamed.push(name + ' ' + m + ' ' + band.ownSound(g, m) + ' > ' + band.soundFor(g, m));
      }
    }
    want(!unnamed.length, 'Stellate\'s own choice recast by an entry that does not name the genre: ' + unnamed.slice(0, 8).join('; '));
    // a FUNK tag alone recasts nothing: a genre tagged FUNK keeps what the composer gives it
    const tagged = band.genres().map(x => band.genre(x.name)).filter(x => band.tagOf(x) === 'FUNK' && !band.castSoundRule(x, 2));
    want(tagged.every(x => band.soundFor(x, 2) === band.ownSound(x, 2)), 'a FUNK tag recast a keyboard'); }
  // MINNEAPOLIS (Paul: the city's 1980s synth-funk, which Stellate captured pretty well): Stellate's own band, a
  // 12-bit drum machine, its synth bass, its synth pad stabs; the cast only adds the singer, a man's falsetto
  { const s = built('MINNEAPOLIS'), t = m => memberTrack(s, m), v = vopOf(t(3)), ns = leadNotes(s), g = band.genre('MINNEAPOLIS');
    want([0, 1, 2, 3].every(m => t(m).sound === band.soundFor(g, m)) && t(0).sound === '12-BIT' && t(1).sound === 'LADDER BASS' && t(2).sound === 'CHORUS PAD' && [1, 2].every(m => band.soundFor(g, m) === band.ownSound(g, m)), 'MINNEAPOLIS: the band is ' + [0, 1, 2].map(m => t(m).sound).join(', '));
    want(v && v.voiceType === 1 && med(ns) >= 62 && s.band.cast.voice === 'FALSETTO', 'MINNEAPOLIS: the singer is not a falsetto (median ' + med(ns) + ')'); }
  // the clear errors still fixed, by name: an upright bass in metal, Irish trad's gong and its template's gamelan, the
  // COUNTRY family's steel guitar for a sitar
  want(band.soundFor(band.genre('HEAVY METAL'), 1) === 'PICK BASS' && band.soundFor(band.genre('IRISH TRAD'), 1) === 'DRONE STRING' && band.soundFor(band.genre('IRISH TRAD'), 3) === 'VOX LEAD' && band.soundFor(band.genre('CARNATIC'), 2) === 'SITAR' && band.soundFor(band.genre('GOTHIC ROCK'), 1) === 'PICK BASS', 'clear errors: metal\'s upright, Irish trad\'s gong and gamelan, Carnatic\'s steel guitar, gothic rock\'s upright');
  // the genre evaluation's doubled chair (layerSong) is the cast's chair again: its sound, its amp's chain, its role
  { const s = built('DEATH METAL'), L = (s.band.layers || [])[0];
    want(!!L, 'DEATH METAL: no doubled guitar');
    if (L) { const a = s.tracks[L.of], b = s.tracks[L.track]; want(b.sound === a.sound && b.role === a.role && b.role && JSON.stringify(b.inserts) === JSON.stringify(a.inserts), 'DEATH METAL: the double is not its guitar (' + b.sound + ', ' + b.role + ')'); } }
  // the role is written; MORE LIKE casts through the same table
  { const s = built('GOSPEL'); want(s.tracks.every(t => t.role && t.role !== 'AUTO'), 'GOSPEL: a track without its role'); }
}
if (castBad.length) { console.log('casting: ' + castBad.length + ' problems'); castBad.slice(0, 20).forEach(p => console.log('  ' + p)); }
else console.log('casting: the singers (growl, rasp, trained, gospel, folk, pop, rap), metal\'s bass and amp and crash, the machines\' kits, jazz\'s upright, the darbuka, the style tags, the roles');
const okKey = total.out / total.notes <= 0.02, okClash = total.clash / total.beatNotes <= 0.03, okKits = !kitFlags.length && !pitchBad.length && !prodBad.length && !depthBad.length && !castBad.length;
console.log(okKey && okClash && okKits && !total.fail && !total.range ? 'PASS' : 'FAIL');

if (dumpAt) {   // the first 8 bars of a spread of genres, written out to read
  const SPREAD = ['TECHNO', 'HOUSE', 'ACID HOUSE', 'DRUM+BASS', 'DUB', 'BOSSA', 'JAZZ', 'BLUES', 'SLOW BLUES', 'PUNK', 'METAL', 'GOSPEL', 'GREGORIAN', 'ORGANUM', 'CHORALE', 'AMBIENT', 'AFROBEAT', 'REGGAETON', 'MINUET', 'COUNTERPOINT', 'WALTZ', 'TRAP', 'DISCO', 'FUNK', 'BOOM BAP', 'SYNTHPOP', 'COUNTRY', 'FLAMENCO'];
  const lines = [];
  for (const name of SPREAD) {
    const g = band.genre(name); if (!g) { lines.push('# ' + name + ': (no such genre)\n'); continue; }
    const song = band.build(null, { genre: name, seed: 7 });
    lines.push(band.describe(song, band.isChant(name) ? 16 : 8));
    const f = band.isChant(name) ? null : song.band.form.find(x => x.role !== 'INTRO');
    if (f && f.start >= 8) lines.push(band.describe(song, 4, f.start));
  }
  fs.mkdirSync(dumpAt, { recursive: true });
  fs.writeFileSync(path.join(dumpAt, 'band-spread.txt'), lines.join('\n'));
  console.log('wrote', path.join(dumpAt, 'band-spread.txt'));
}
process.exit(okKey && okClash && okKits && !total.fail && !total.range ? 0 : 1);
