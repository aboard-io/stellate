// The casting rule check (docs/STELLATE88.md 27): every genre built (seed 1) and its cast scored against what the genre
// is, by its own name: metal with an upright bass, techno on an acoustic kit, an unrouted metal guitar, a man's voice
// in a soprano's register, an opera singer without a trained voice ... Each broken rule adds its weight; the worst are
// listed with their reasons.
//   node tools/cast_check.js [ui dir] [--worst 30] [--all] [--json out.json]
// The ui dir is any tree's ui/ (to score an older casting the same way: its stellate.js, genres.json and presets).
'use strict';
const fs = require('fs'), path = require('path');
const args = process.argv.slice(2);
const UI = path.resolve(args.find(a => !a.startsWith('--') && !/^\d+$/.test(a) && args[args.indexOf(a) - 1] !== '--json') || path.join(__dirname, '..', 'ui'));
const worstN = args.includes('--worst') ? +args[args.indexOf('--worst') + 1] : 30;
global.window = global.window || {};
require(path.join(UI, 'model.js'));
const band = require(path.join(UI, 'stellate.js'));
band.setGenres(JSON.parse(fs.readFileSync(path.join(UI, 'genres.json'))));
const P = f => JSON.parse(fs.readFileSync(path.join(UI, 'presets', f)));
band.usePresets({ patches: P('patches.json'), kits: P('kits.json') });

// what kind of genre, by its own name (independent of the casting under test)
const ex = (re, not) => n => re.test(n) && !(not && not.test(n));
const K = {
  lowRough: ex(/DEATH METAL|DEATHCORE|GRIND|BRUTAL/),
  rasp: ex(/BLACK METAL/),
  scream: ex(/METALCORE|SCREAMO|^HARDCORE$/),
  heavy: ex(/METAL|THRASH|NWOBHM|GRUNGE|PUNK|HARDCORE|SCREAMO|GREBO|^EMO$|GARAGE ROCK|SLUDGE/, /SKA PUNK|ART PUNK|POST-PUNK|HARDCORERAVE/),
  distGuitar: ex(/METAL|THRASH|NWOBHM|GRUNGE|PUNK|HARDCORE|SCREAMO|GREBO|SLUDGE|GARAGE ROCK|SHOEGAZE/, /ART PUNK|POST-PUNK|GOTHIC METAL|SYMPH METAL|SKA PUNK|HARDCORERAVE/),
  rock: ex(/ROCK|BRITPOP|POWER POP|JANGLE|GOTH|BATCAVE|PROG|GRUNGE|PUNK|METAL|POST-PUNK|COLD WAVE|SHOEGAZE|GLAM|FUSION|^AOR$|MADCHESTER|BAGGY|SLOWCORE/, /ROCK & ROLL|ROCKABILLY|SKIFFLE|PROG FOLK|GOTHSYNTH|NEWWAVE PROG|SYNTH PROG|INDUS ROCK/),
  dance: ex(/HOUSE|TECHNO$|BLEEP|TRANCE|RAVE|EURODANCE|^GARAGE$|UK GARAGE|DUBSTEP|HI-NRG|^ELECTRO$|ELECTRO BODY|BIGROOM|GQOM|AMAPIANO|KWAITO|FOOTWORK|ITALO|^IDM$|DRUM\+BASS|JUNGLE|BREAKBEAT|BIG BEAT|EURODISCO|INDUS DANCE|SYNTHWAVE|OUTRUN|^MELODIC$|TROMSO/, /WITCH HOUSE/),
  breaks: ex(/DRUM\+BASS|JUNGLE|BREAKBEAT|BIG BEAT|AMENBREAK/),
  hiphop: ex(/HIP|^RAP$|TRAP|DRILL|CRUNK|BOOM BAP|GRIME|PHONK|G-FUNK|CHOPPED|MIAMI BASS|FUNK CARIOCA|WITCH HOUSE|REGGAETON|BLOCKPARTY/, /RAP ROCK|HIPLIFE|HIP-HOP SOUL/),
  jazz: ex(/JAZZ|SWING|BEBOP|BIG BAND|BOSSA|HARD BOP|DIXIE|NEWORLEANS|NEW ORLEANS/, /ACID JAZZ|NU JAZZ|SMOOTH JAZZ|JAZZ FUSION|JAZZ-FUNK|JAZZ RAP|ETHIO-JAZZ|WEST SWING/),
  synth: ex(/SYNTHPOP|SYNTHWAVE|NEW WAVE|TECHNO-POP|ELECTROPOP|ROBOT POP|DUSSELDORF|ANALOGUE|COLD WAVE|ITALO|HI-NRG|SYNTH|VAPORWAVE|^CHIP$|BERLINSCHOOL|OUTRUN/),
  trad: ex(/FOLK|BLUEGRASS|COUNTRY|CTRY|APPALACHIAN|SEA SHANTY|IRISH|FIDDLE|OLD-TIME|CAJUN|ZYDECO|FADO|FLAMENCO|TANGO|CHORO|SON CUBANO|MARIACHI|KLEZMER|POLKA|ESTAMPIE|JIG/, /FOLKTRONICA|COUNTRY POP|SYNTH/),
  arabic: ex(/TARAB|TAQSIM|MUWASHSHAH|ANDALUSI|ABBASID|QIYAN|ZAJAL|NUBA|SHAABI|ARABESQUE|FIRQA|OTTOMAN|DASTGAH|TASNIF/),
  classical: ex(/SYMPHONY|CONCERTO|ORATORIO|REQUIEM|GRAND OPERA|VERISMO|BEL CANTO|MUSIKDRAMA|OPERETTA|ROMANTIC|SYMPH POEM|IMPRESSIONIS|BALLET|CONTINUO|STRING QT|NOCTURNE/),
  opera: ex(/GRAND OPERA|BEL CANTO|VERISMO|OPERETTA|MUSIKDRAMA|OPERA SERIA|^LIED$|ORATORIO|BARCAROLLE/),
  gospel: ex(/GOSPEL|SPIRITUALS/, /GOSPEL POP/),
  folkVoice: ex(/FOLK|APPALACHIAN|^BALLAD$|SONGWRITER/, /FOLK ROCK|PROG FOLK/),
  rap: ex(/HIP-HOP$|^RAP$|CRUNK|GRIME|DRILL|TRAP|CONSCIOUS|JAZZ RAP|MIAMI BASS|FUNK CARIOCA|REGGAETON|DANCEHALL|BLOCKPARTY/),
  rockLegacy: ex(/^ROCK & ROLL$|ROCKABILLY|SKIFFLE/),
};
const UPRIGHT = /^(Upright bass|Low cello), /, ELECTRIC = /^(Picked|Finger|Slap|Fretless) bass, /;
const SYNTHBASS = /acid bass|^(Boom sub|Sub|Fat saw|Square|Ladder|FM|Digital wave|Reese|Phase-distortion|String|Synth|Talking) bass/i;
const ACOUSTIC_KITS = ['Standard kit, sampled', 'Room kit, sampled', 'Power kit, sampled', 'Jazz kit, sampled', 'Brush kit, sampled', 'Orchestral kit, sampled', 'Hand drum kit, sampled', 'Acoustic kit, sampled', 'World kit, sampled'];
const MACHINE_KITS = ['Boom kit', 'Club kit', 'Twelve-bit kit, sampled', 'Electro kit', 'Electronic kit, sampled', 'Rhythm box kit', 'Boom kit, sampled', 'Lo-fi kit, sampled'];
const DRIVEN_GTR = /^(Driven|Fuzz|Crunch) guitar, |^Gliding lead guitar$|^Guitar wall$/;
const GUITARISH = /guitar|^Plucked string|twelve-string/i;

function featuresOf(song, g) {
  const mem = song.band.members, tr = m => mem[m] >= 0 ? song.tracks[mem[m]] : null;
  const notes = m => mem[m] < 0 ? [] : [].concat(...band.flatten(song, mem[m]).map(b => (b || []).map(n => n.n))).filter(Number.isFinite).sort((a, b) => a - b);
  const lead = tr(3), vop = lead && (lead.patch && lead.patch.ops || []).find(o => o && o.type === 'VOICE');
  const ln = notes(3), drive = t => t ? Math.max(t.patch ? t.patch.drive || 0 : 0, ...(t.inserts || []).filter(i => i.type === 'DRIVE' && (i.mix == null || i.mix >= 50)).map(i => i.p[0] || 0)) : 0;
  return {
    kit: tr(0) ? tr(0).sound : null, bass: tr(1) ? tr(1).sound : null, keys: tr(2) ? tr(2).sound : null, leadSnd: lead ? lead.sound : null,
    keysDrive: drive(tr(2)), keysAmp: !!tr(2) && (tr(2).inserts || []).some(i => i.type === 'DRIVE'), sings: !!vop && !/whisper|robot|vocoder/i.test(lead.sound || ''), vop, speech: lead && lead.patch && lead.patch.speech || {},
    leadMed: ln.length ? ln[ln.length >> 1] : null, leadDrive: drive(lead), cast: song.band.cast || null,
  };
}
function score(name, f) {
  const bad = [], add = (w, why) => bad.push([w, why]);
  const isMachine = MACHINE_KITS.includes(f.kit), isAcoustic = ACOUSTIC_KITS.includes(f.kit);
  // bass
  if (f.bass) {
    if (K.heavy(name) && (UPRIGHT.test(f.bass) || f.bass === 'Tuba, sampled')) add(3, 'metal/punk with an upright bass (' + f.bass + ')');
    else if (K.heavy(name) && SYNTHBASS.test(f.bass) && !/INDUS|NU METAL/.test(name)) add(2, 'metal/punk with a synth bass (' + f.bass + ')');
    else if (K.rock(name) && !K.heavy(name) && (UPRIGHT.test(f.bass) || f.bass === 'Tuba, sampled')) add(2, 'rock with an upright bass (' + f.bass + ')');
    if (K.dance(name) && UPRIGHT.test(f.bass)) add(3, 'dance music with an upright bass');
    if (K.hiphop(name) && UPRIGHT.test(f.bass) && !/JAZZ RAP/.test(name)) add(2, 'hip hop with an upright bass');
    if (K.jazz(name) && SYNTHBASS.test(f.bass)) add(2, 'acoustic jazz with a synth bass (' + f.bass + ')');
    if (K.synth(name) && UPRIGHT.test(f.bass)) add(3, 'synth music with an upright bass');
    if (K.trad(name) && SYNTHBASS.test(f.bass)) add(2, 'a folk or trad genre with a synth bass (' + f.bass + ')');
    if (K.classical(name) && (SYNTHBASS.test(f.bass) || ELECTRIC.test(f.bass))) add(1, 'an orchestra with a ' + f.bass);
    if (K.rockLegacy(name) && ELECTRIC.test(f.bass)) add(1, "rock and roll's bass is an upright");
  }
  // drums
  if (f.kit) {
    if (K.dance(name) && !K.breaks(name) && isAcoustic) add(3, 'dance music on an acoustic kit (' + f.kit + ')');
    if (K.hiphop(name) && ['Power kit, sampled', 'Jazz kit, sampled', 'Brush kit, sampled', 'Orchestral kit, sampled', 'Hand drum kit, sampled'].includes(f.kit)) add(3, 'hip hop on an acoustic kit (' + f.kit + ')');
    if (K.heavy(name) && (isMachine || ['Jazz kit, sampled', 'Brush kit, sampled', 'Hand drum kit, sampled', 'Orchestral kit, sampled', 'World kit, sampled'].includes(f.kit)) && !/INDUS|NU METAL/.test(name)) add(3, 'metal/punk on a ' + f.kit + ' kit');
    if (K.jazz(name) && isMachine) add(2, 'acoustic jazz on a drum machine (' + f.kit + ')');
    if (K.jazz(name) && f.kit === 'Power kit, sampled') add(1, 'jazz on the power kit');
    if (K.synth(name) && ['Power kit, sampled', 'Jazz kit, sampled', 'Brush kit, sampled', 'Orchestral kit, sampled', 'Hand drum kit, sampled'].includes(f.kit)) add(2, 'synth music on an acoustic kit (' + f.kit + ')');
    if (K.trad(name) && isMachine && f.kit !== 'LO-FI') add(2, 'a folk or trad genre on a drum machine (' + f.kit + ')');
    if (K.classical(name) && (isMachine || f.kit === 'Power kit, sampled')) add(2, 'an orchestra on a ' + f.kit + ' kit');
    if (K.arabic(name) && f.kit === 'Hand drum kit, sampled') add(1, 'Arabic music on congas and bongos (the darbuka and frame drum unused)');
  }
  // guitars
  if (K.distGuitar(name) && f.keys && GUITARISH.test(f.keys) && !DRIVEN_GTR.test(f.keys) && f.keysDrive < 40) add(3, 'heavy music with an undriven guitar (' + f.keys + ')');
  if (K.distGuitar(name) && f.keys && !GUITARISH.test(f.keys) && !/SYMPH|GOTHIC|INDUS|NU METAL|SHOEGAZE|PROTO-PUNK/.test(name) && !/guitar/i.test(f.leadSnd || '')) add(2, 'heavy music without a guitar (' + f.keys + ')');
  if (f.keys && DRIVEN_GTR.test(f.keys) && !f.keysAmp) add(2, 'a ' + f.keys + ' played without its amp (no drive insert, no power chords)');
  if (K.dance(name) && f.keys && /steel guitar|nylon guitar|^Plucked string|accordion/i.test(f.keys)) add(1, 'dance music with an acoustic ' + f.keys);
  // the singer
  if (f.sings && f.vop) {
    const vt = f.vop.voiceType, vib = f.speech.vib == null ? 30 : f.speech.vib, br = f.vop.breath || 0, med = f.leadMed;
    const choir = (f.vop.choir || 1) > 1;
    const rough = f.leadDrive >= 40 || (choir && f.vop.harmony === 1) || ((f.vop.growl || 0) >= 40);
    const falsetto = !!(f.cast && band.cast && band.cast() && (band.cast().voices[f.cast.voice] || {}).falsetto);
    if (!choir && !falsetto && (vt === 0 || vt === 1) && med != null && med > 67) add(2, "a man's voice in a soprano's register (median " + med + ')');
    if ((vt === 2 || vt === 3) && med != null && med < 52) add(2, "a woman's voice in a baritone's register (median " + med + ')');
    if (K.lowRough(name)) { if (med == null || med >= 55) add(3, 'death metal singer not low (median ' + med + ')'); if (!rough) add(3, 'death metal singer not rough'); }
    if ((K.rasp(name) || K.scream(name)) && !rough) add(3, 'an extreme metal singer without grit');
    if (K.opera(name) && !(vib >= 55 && br <= 10 && vt <= 3)) add(3, 'an opera singer untrained (vib ' + vib + ', breath ' + br + ')');
    if (K.gospel(name) && !(vib >= 50 && (vt === 1 || vt === 2))) add(2, 'gospel without a big chest voice (type ' + vt + ', vib ' + vib + ')');
    if (K.folkVoice(name) && !(vib <= 20 && br >= 25)) add(1, 'a folk singer not plain and breathy (vib ' + vib + ', breath ' + br + ')');
    if (K.rap(name) && (vib > 10 || (med != null && med > 64))) add(1, 'a rapper singing (vib ' + vib + ', median ' + med + ')');
  }
  // Stellate's own choice wins (section 27.7): a chair recast away from the composer's own (B.ownSound, B.ownKit: no
  // overlay) only by a cast.json entry that names the genre by its whole name; the style tag recasts nothing
  if (band.ownSound && band.cast()) {
    const C = band.cast(), g = band.genre(name), named = re => re.replace(/[\^$()]/g, '').split('|').includes(name);
    if (band.kitFor(g) !== band.ownKit(g) && !C.kits.some(([re]) => new RegExp(re).test(name) && named(re))) add(3, "Stellate's kit " + band.ownKit(g) + ' recast by no entry naming it');
    for (let m = 1; m < 4; ++m) if (band.soundFor(g, m) !== band.ownSound(g, m)) { const r = band.castSoundRule(g, m); if (!r || !named(r[0])) add(3, "Stellate's " + band.ownSound(g, m) + ' recast by no entry naming it'); }
  }
  return { name, score: bad.reduce((a, x) => a + x[0], 0), bad };
}
const rows = [];
for (const { name } of band.genres()) {
  if (band.isChant(name)) continue;
  const g = band.genre(name), song = band.build(null, { genre: name, seed: 1 });
  const f = featuresOf(song, g);
  rows.push(Object.assign(score(name, f), { cast: [f.kit, f.bass, f.keys, f.leadSnd].join(' / ') + (f.cast ? ' [' + f.cast.voice + ']' : '') }));
}
rows.sort((a, b) => b.score - a.score || (a.name < b.name ? -1 : 1));
const total = rows.reduce((a, r) => a + r.score, 0), flagged = rows.filter(r => r.score > 0).length;
console.log('casting rule check: ' + rows.length + ' genres, ' + flagged + ' break a rule, total ' + total);
(args.includes('--all') ? rows.filter(r => r.score) : rows.slice(0, worstN)).forEach((r, i) => console.log(String(i + 1).padStart(3) + '. ' + r.name.padEnd(14) + ' ' + String(r.score).padStart(2) + '  ' + r.bad.map(x => x[1]).join('; ') + '   {' + r.cast + '}'));
if (args.includes('--json')) fs.writeFileSync(args[args.indexOf('--json') + 1], JSON.stringify(rows, null, 1));
