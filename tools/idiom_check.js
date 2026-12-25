// The idiom check (docs/STELLATE88.md 28.10): every genre BAND builds, held to what its style must be. The composer
// takes Stellate's mode and cycles literally (twelve-bar blues came out mixolydian, its V minor); here each style family
// has rules a song of it must keep (blues: a twelve-bar of dominant sevenths and a blues-scale lead; jazz: sevenths,
// ii-V motion, swing; flamenco: Phrygian, a major I, the Andalusian cadence; reggae: the offbeat skank and the one
// drop; bossa: sevenths over a syncopated bass; metal: power chords, a minor or Phrygian mode; gospel: sevenths;
// country: I IV V in a major key, a train beat ...). Built with one seed, measured on the song as it plays (B.flatten).
//   node tools/idiom_check.js [--seed N] [--all] [--ui DIR]     (--all: every miss listed; exits 1 on any)
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const UI = process.argv.includes('--ui') ? path.resolve(process.argv[process.argv.indexOf('--ui') + 1]) : path.join(ROOT, 'ui');   // (--ui DIR: another composer, to compare)
const band = require(path.join(UI, 'stellate.js'));
band.setGenres(JSON.parse(fs.readFileSync(path.join(UI, 'genres.json'))));
const P = f => JSON.parse(fs.readFileSync(path.join(UI, 'presets', f)));
band.usePresets({ patches: P('patches.json'), kits: P('kits.json') });
const args = process.argv.slice(2), seed = +(args[args.indexOf('--seed') + 1] || 7) || 7, all = args.includes('--all');
const mod = (a, n) => ((a % n) + n) % n;
const SEVENTHS = new Set(['7', 'M7', 'MAJ7', 'MIN7', '9', 'MIN9', 'M7B5', 'MAJ9', '13', '11']);
const BLUE = [0, 3, 5, 6, 7, 10], PENT = [0, 3, 5, 7, 10], PMAJ = [0, 2, 4, 7, 9];
const MINORISH = ['MINOR', 'PHRYGIAN', 'HARMONIC MIN', 'DORIAN', 'PENTA MINOR', 'BLUES', 'HIJAZ', 'LOCRIAN'];

// what a built song is, as the rules read it
function facts(s) {
  const g = band.genre(s.band.genre), { steps: BN, beat: BT, starts } = band.pulse(g.meter), mem = s.band.members;
  const notes = m => mem[m] >= 0 ? band.flatten(s, mem[m]) : [];
  const chords = [].concat(...(s.progs || []).map(p => p.chords));
  const seq = []; (s.sections || []).forEach(x => { const sc = s.scenes.find(q => q.id === x.scene), p = sc && (s.progs || []).find(q => q.id === sc.prog); if (p) p.chords.forEach(c => seq.push(c)); });
  const lead = notes(3).flatMap((ns, bar) => ns.map(x => ({ ...x, bar }))), keys = notes(2), bass = [].concat(...notes(1).filter(Boolean)), drums = notes(0);
  const words = s.band.words || [];
  const groove = drums.map((b, i) => ['GROOVE', 'BUSIER'].includes((words[i] || [])[0]) ? b || [] : null).filter(Boolean);
  const onBeats = (bars, pad) => { let a = 0, n = 0; bars.forEach(b => { for (const i of starts) { n++; if (b.some(x => x.s === i && x.n === pad)) a++; } }); return n ? a / n : 0; };
  const keysOn = [].concat(...Array.from(keys).map((b, i) => ['THEME', 'AGAIN', 'GROWS', 'LANDS', 'CARRIES', 'SPARSER', 'ANSWER'].includes((words[i] || [])[2]) ? b || [] : [])).map(x => x.s);
  const stacks = []; keys.forEach(b => { const at = {}; (b || []).forEach(x => (at[x.s] = at[x.s] || []).push(x.n)); Object.values(at).forEach(v => { if (v.length > 1) stacks.push(v.sort((p, q) => p - q)); }); });
  // the chord under each bar of the song, as its dominant seventh's notes in the key
  const under = []; (s.sections || []).forEach(x => { const sc = s.scenes.find(q => q.id === x.scene), p = sc && (s.progs || []).find(q => q.id === sc.prog), bars = [];
    if (p) p.chords.forEach(c => { for (let b = 0; b < Math.max(1, (c.beats || 4) / 4); b++) bars.push(c); });
    for (let b = 0; b < x.bars; b++) { const c = bars.length ? bars[b % bars.length] : null, root = c ? [0, 2, 4, 5, 7, 9, 11]['I II III IV V VI VII'.split(' ').indexOf(String(c.deg).toUpperCase())] : undefined; under.push(root == null ? [] : [0, 4, 7, 10].map(n => mod(root + n, 12))); } });
  const pcOf = x => mod(x.n - s.key - (s.band.lift && x.bar >= s.band.lift.bar ? s.band.lift.by : 0), 12);
  return { g, s, BN, BT, chords, seq, lead,
    bluesLead: lead.length ? lead.filter(x => BLUE.includes(pcOf(x)) || (under[x.bar] || []).includes(pcOf(x))).length / lead.length : 1, bass, keys, drums, groove, words,
    leadPcs: lead.map(pcOf),
    sevenths: chords.length ? chords.filter(c => SEVENTHS.has(String(c.q).toUpperCase()) || c.q === '7').length / chords.length : 0,
    degs: new Set(chords.map(c => String(c.deg).toUpperCase())),
    has: (deg, q) => chords.some(c => c.deg === deg && (!q || c.q === q)),
    iiV: seq.some((c, i) => /^ii$/i.test(c.deg) && seq[i + 1] && /^V$/i.test(seq[i + 1].deg)),
    kickFloor: onBeats(groove, 0), snareBack: (() => { let a = 0, n = 0; groove.forEach(b => { if (BT !== 4) return; n += 2; [4, 12].forEach(i => { if (b.some(x => x.s === i && (x.n === 1 || x.n === 2))) a++; }); }); return n ? a / n : 0; })(),
    uneven: new Set(starts.map((t, i) => (starts[i + 1] ?? BN) - t)).size > 1,   // (2+2+2+3: no two and four to land on)
    keysOff: keysOn.length ? keysOn.filter(t => t % (2 * BT) !== 0).length / keysOn.length : 0,   // (the skank: off the half-time downbeats, on the backbeats or the offbeats)
    bassOff: bass.length ? bass.filter(x => x.s % BT !== 0).length / bass.length : 0,
    power: stacks.length ? stacks.filter(v => v.every((n, i) => !i || [0, 5, 7].includes(mod(n - v[0], 12)))).length / stacks.length : 1,
    driven: ['CRUNCH', 'DRIVE', 'FUZZ', 'CRUSH'].includes(g.amp),
    swing: s.swing > 50 || g.meter === '128', ones: chords.length && new Set(chords.map(c => c.deg)).size === 1,
    drumWords: new Set([].concat(...words.map(w => w[0] || ''))) };
}
const share = (pcs, set) => pcs.length ? pcs.filter(p => set.includes(p)).length / pcs.length : 1;
// [family, does it apply (style, name), [rule name, test(facts) -> true when kept]]
const RULES = [
  ['blues', (st, n) => (st === 'blues' || /BLUES|BOOGIE(?:WOOGIE| ROCK)|SHUFFLE/.test(n)) && !/HAMBONE|FIELD HOLLER|ZYDECO|RHYTHM/.test(n), [
    ['every chord a dominant seventh', f => f.chords.every(c => c.q === '7')],
    ['the twelve-bar: I7 IV7 V7', f => f.has('I', '7') && f.has('IV', '7') && f.has('V', '7')],
    ['the song in the BLUES scale', f => f.s.scale === 'BLUES'],
    // (a boogie's right hand is crushed and rolled on the chords, their major thirds and all)
    ['the lead on the blues scale or the chord under it', f => f.bluesLead >= 0.9],
    ['a shuffle', f => f.swing]]],
  ['jazz', (st, n) => (st === 'jazz' || st === 'vintage') && /JAZZ|BEBOP|BOP|SWING|BIG BAND|HEAD|STANDARD/.test(n) && !/ACID|NU JAZZ|ETHIO|INDO|MODAL|FUSION|SMOOTH|LATIN|JAZZ-FUNK|JAZZ RAP|CRIME|NORDIC|CAPE|J JAZZ/.test(n), [
    ['extended chords (sevenths, ninths)', f => f.sevenths >= 0.7], ['ii-V motion', f => f.iiV], ['swing', f => f.swing]]],
  ['bossa', (st, n) => /BOSSA/.test(n), [['major and minor sevenths', f => f.sevenths >= 0.7], ['a syncopated bass', f => f.bassOff >= 0.25 || f.bass.some(x => x.s % f.BT === f.BT - 1 || x.l >= 3)]]],
  ['flamenco', (st, n) => /FLAMENCO|RUMBA FLAMENCA|SEVILLANAS|BULERIA/.test(n), [
    ['Phrygian', f => ['PHRYGIAN', 'HIJAZ', 'HARMONIC MIN'].includes(f.s.scale)], ['the I major (the major third)', f => f.chords.some(c => c.deg === 'I' && ['MAJ', '7', 'MAJ7'].includes(c.q))],
    ['the Andalusian cadence (iv bIII bII I)', f => f.seq.some((c, i) => /^iv$/i.test(c.deg) && f.seq[i + 1] && /^III$/i.test(f.seq[i + 1].deg))]]],
  ['reggae', (st, n) => st === 'reggae' && /REGGAE|ROOTS|ROCKSTEADY|LOVERS|ONE DROP/.test(n) && !/REGGAETON/.test(n), [
    ['the offbeat skank', f => f.keysOff >= 0.55], ['the kick on three (one drop, rockers or steppers)', f => f.drumWords.has('ONEDROP') || f.groove.some(b => b.some(x => x.s === f.BN / 2 && x.n === 0))]]],
  ['ska', (st, n) => st === 'reggae' && /\bSKA\b/.test(n), [
    ['the offbeat skank', f => f.keysOff >= 0.55]]],
  ['metal', (st, n) => st === 'metal' || st === 'extreme-metal', [
    ['power chords (no thirds)', f => !f.driven || f.power >= 0.95], ['a minor or Phrygian mode (glam: major)', f => MINORISH.includes(f.s.scale) || (/GLAM/.test(f.g.name) && ['MIXOLYDIAN', 'MAJOR'].includes(f.s.scale))]]],
  ['gospel', (st, n) => st === 'gospel', [['sevenths', f => f.sevenths >= 0.5], ['a passing diminished', f => f.chords.some(c => /DIM|M7B5/.test(c.q))]]],
  ['country', (st, n) => /COUNTRY|CTRY|BLUEGRASS|HONKY|OUTLAW|NASHVILLE|WEST SWING|AMERICANA|TRUCKER/.test(n), [
    ['I IV V', f => ['I', 'IV', 'V'].every(d => f.degs.has(d))], ['a major key', f => ['MAJOR', 'MIXOLYDIAN', 'PENTA MAJOR'].includes(f.s.scale)],
    ['a train beat (eighths on the snare or the hats)', f => !f.groove.length || f.groove.some(b => b.filter(x => x.n === 1 || x.n === 3).length >= 6)]]],
  ['four on the floor', (st, n) => /HOUSE|TECHNO|TRANCE|DISCO|HI-NRG|EURODANCE|ACID|BIGROOM|ITALO/.test(n) && !/FOOTWORK|GQOM|WITCH|ROCK|JAZZ|FUNK|KWAITO|AMAPIANO|BREAKS|HARDCORE/.test(n), [['a kick on every beat', f => !f.groove.length || f.kickFloor >= 0.9]]],
  ['backbeat', (st, n) => ['rock', 'hard-rock', 'pop', 'soul', 'punk', 'grunge'].includes(st) && !/SKATE|DOO-WOP|CROONER|BALLAD|ALT R&B|QUIET STORM|SLOWCORE/.test(n), [['the snare on two and four', f => !f.groove.length || f.uneven || f.snareBack >= 0.7]]],
  ['punk', (st, n) => st === 'punk', [['fast', f => f.s.bpm >= 140 || /PROTO|SKA/.test(f.g.name)], ['power chords', f => !f.driven || f.power >= 0.95]]],
  ['latin', (st, n) => st === 'latin' && /SALSA|MAMBO|SON CUBANO|TIMBA|GUAJIRA|DESCARGA/.test(n), [['a syncopated (tumbao) bass', f => f.bassOff >= 0.3]]],
  ['hip hop', (st, n) => st === 'hip-hop' && /BOOM BAP|HIP-HOP|HIP HOP|CONSCIOUS|G-FUNK|JAZZ RAP|INSTR HIP|GOLDEN/.test(n), [['the backbeat', f => !f.groove.length || f.snareBack >= 0.7], ['a swung or laid-back pocket', f => f.swing || f.drums.some(b => (b || []).some(x => x.o > 0))]]],
  ['trap', (st, n) => st === 'trap', [['hats in sixteenths or rolls', f => f.drums.some(b => (b || []).filter(x => x.n === 3).length >= 8 || (b || []).some(x => x.n === 3 && x.r > 1))]]],
  ['funk', (st, n) => st === 'funk' && /FUNK|GO-GO/.test(n), [['a sixteenth-note groove', f => [].concat(...f.groove).filter(x => x.s % 2 === 1).length + f.bass.filter(x => x.s % 2 === 1).length >= 8]]],
  ['dub', (st, n) => st === 'dub', [['echo throws', f => f.s.tracks.some(t => t.patterns.some(q => (q.lanes || []).some(l => l.dst === 'SEND ' + 'ABC'[band.BAND_SLOTS.indexOf(1)])))], ['the bass up front of a one drop or steppers', f => f.bass.length > 0]]],
  ['classical', (st, n) => ['classical', 'orchestral'].includes(st) && !/SCORE|TRAILER|SUSPENSE|HORROR|DRAMA|EPIC|NEWS|STING/.test(n), [['a cadence (V to I)', f => f.seq.some((c, i) => /^V7?$/i.test(c.deg) && f.seq[i + 1] && /^I$/i.test(f.seq[i + 1].deg)) || f.seq.some((c, i) => /^V$/i.test(c.deg) && /^i$/.test((f.seq[i + 1] || {}).deg || ''))]]],
  ['synthpop', (st, n) => st === 'synthpop', [['a drum machine', f => ['Boom kit', 'Club kit', 'Twelve-bit kit, sampled', 'Electro kit', 'Electronic kit, sampled', 'Rhythm box kit', 'Lo-fi kit, sampled', 'Boom kit, sampled'].includes(f.s.tracks[f.s.band.members[0]] ? f.s.tracks[f.s.band.members[0]].sound : 'Boom kit')]]],
  ['chant', (st, n) => st === 'chant' && !/ZEMA/.test(n), [['no drummer', f => f.s.band.members[0] < 0 || !f.drums.some(b => b && b.length)]]],
  ['changes', (st, n) => !(band.ONE_IS_RIGHT || /^$/).test(n) && !['chant', 'techno'].includes(st), [['more than one chord', f => !f.ones]]],
];
// Share the same tests with the multi-seed audit. A genre covered only by
// the fallback chord-count rule has no style-specific test.
function familiesFor(name) {
  const st = band.styleOf(name);
  return RULES.filter(([, applies]) => applies(st, name));
}
function check(s, families = familiesFor(s.band.genre)) {
  const f = facts(s), failed = [], tests = [];
  for (const [family, , rules] of families) for (const [label, test] of rules) {
    const kept = test(f);
    tests.push({ family, label, kept });
    if (!kept) failed.push(family + ' / ' + label);
  }
  return { families: families.map(([name]) => name), failed, tests };
}
module.exports = { check };
if (require.main === module) {
  const t0 = Date.now(), misses = [], byRule = {};
  let checked = 0;
  for (const { name } of band.genres()) {
    const fams = familiesFor(name);
    if (!fams.length) continue;
    let s; try { s = band.build(null, { genre: name, seed, dials: { bends: 0 } }); } catch (e) { misses.push([name, 'build', e.message]); continue; }
    checked++;
    for (const { family, label, kept } of check(s, fams).tests) {
      const k = family + ': ' + label; byRule[k] = byRule[k] || { n: 0, miss: [] }; byRule[k].n++;
      if (!kept) { byRule[k].miss.push(name); misses.push([name, family, label]); }
    }
  }
  console.log('idiom check: ' + checked + ' genres held to their families\' rules (seed ' + seed + ')');
  for (const [k, v] of Object.entries(byRule)) console.log('  ' + (v.miss.length ? 'MISS ' : 'ok   ') + k.padEnd(60) + ' ' + (v.n - v.miss.length) + '/' + v.n + (v.miss.length ? '  ' + v.miss.slice(0, all ? 999 : 8).join(', ') + (v.miss.length > 8 && !all ? ' ...' : '') : ''));
  const worst = {}; misses.forEach(([n]) => { worst[n] = (worst[n] || 0) + 1; });
  const w = Object.entries(worst).sort((a, b) => b[1] - a[1]).slice(0, 15);
  if (w.length) console.log('the worst: ' + w.map(([n, k]) => n + ' (' + k + ')').join(', '));
  console.log((misses.length ? misses.length + ' misses' : 'all applicable checks passed') + ', ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  console.log(misses.length ? 'IDIOM CHECK FAILED' : 'IDIOM CHECK PASSED');
  process.exitCode = misses.length ? 1 : 0;
}
