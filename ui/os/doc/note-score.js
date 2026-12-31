// NOTES FROM ANOTHER PROGRAM, and notes for one: a score is what a MIDI file (midi-file.js) and a MusicXML file (musicxml.js)
// both say, and this turns a score into a song and a song into a score. No screen and no files. Defines window.S88Score.
// A score, its times in quarter notes from the start:
//   { name, tempos: [{t, bpm}], meters: [{t, num, den}], keys: [{t, fifths, minor, mode?}], marks: [{t, text}], bars?: [{t, len, full}], end, left: [text],
//     parts: [{ id, name, program (0..127, -1 not said), drums, into? (the id of the part whose instrument it plays),
//       level?, pan?, sends?: [a, b, c] (each 0..127), moves?: {LEVEL: [[t, v 0..127]], PAN ...}, notes: [{t, d, n, v, w? (its syllable), b?, p? (bend in
//       semitones and pressure, [t, v, t, v ...] from its start), j? (how it is begun: score-marks.js), how? (4 plucked, 8 muted)}],
//       swell?: [[t, v]] the loudness printed under held notes, solo?: [t] where it is asked to come out }],
//     printed? (a page for a player to shape, not a performance: the song gets a score player), doubles?: [t] its double bars }
//     (a drum part's n is a General MIDI drum key)
//   toSong(score, {patches, kits, into?})   { song, report }: a new song, or the song `into` with the parts added
//   fromSong(song, {from, to, grown})       a score of it, from a sixteenth to a sixteenth, as the patterns are written
//   soundOf(program), programOf(track), guess(name), drumKeys(track), keyOf(fifths, minor, mode), fifthsOf(key, scale)
//
// WHAT THE SONG'S FORMAT ROUNDS (docs/STELLATE88.md 1). A section is whole bars of sixteen sixteenths, so a cut falls only where a bar line of
// the music is on such a line. A tempo starts on a sixteenth, 256 of them at most, 20 to 300 BPM. A song has one time signature and one
// key. A note has any place (its step, and a hundredth of a step or finer), and is 256 steps long at most; a lane has a value a step.
// 16 tracks, 64 patterns a track of 256 steps each, 64 scenes, 16 pads a kit.
(function (root) {
'use strict';
const X = /** @type {any} */ ({}), clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const r2 = (/** @type {number} */ x) => Math.round(x * 100) / 100, r4 = (/** @type {number} */ x) => Math.round(x * 1e4) / 1e4, clone = (/** @type {any} */ x) => JSON.parse(JSON.stringify(x));
const many = (/** @type {number} */ n, /** @type {string} */ one, /** @type {string} */ more = one + 's') => n + ' ' + (n === 1 ? one : more);
const DIVS = [2, 1, 0.5, 4 / 3, 2 / 3], MAX = 16, COLORS = ['ORANGE', 'SKY', 'YELLOW', 'GREEN', 'PINK', 'TEAL', 'PURPLE', 'RED'];
/** @type {Record<string, string>} */
const VOWEL_LABEL = { AH: 'Ah', EH: 'Eh', EE: 'Ee', OH: 'Oh', OO: 'Oo' };
const vowelAt = (/** @type {Song} */ song, /** @type {number} */ t, /** @type {number} */ k) => {
  const tr = (song.tracks || [])[t], sec = (song.sections || [])[k];
  const ov = (sec && Array.isArray(sec.vowel) ? sec.vowel[t] : '') || '';
  const v = ov === 'WORDS' || VOWEL_LABEL[ov] ? ov : (tr && tr.vowel) || 'WORDS';
  return VOWEL_LABEL[v] ? v : 'WORDS';
};

// ======================================================================= sounds: General MIDI's 128 programs, from the single table (gm-table.js)
const Tune = root.S88TuningLine || require('../music/tuning-line.js');
const GMTable = root.S88GmTable || (typeof require === 'function' ? require('./gm-table.js') : null);
const GM = GMTable ? GMTable.entries : [];
X.GM = GM;
// A printed staff can have a default piano program even when the heading
// names the player. Match whole words here. The looser MIDI hints below
// are useful for guessing, but cannot safely replace a written sound.
/** @type {[RegExp,number,string?][]} */
const STAFF = [
  [/\b(?:santur|santoor|santour)\b/,15,'Santur, model'],
  [/\b(?:gayageum|kayagum|kayageum|gayagum)\b/,107,'Gayageum, model'],
  [/\b(?:haegeum|haegum)\b/,110,'Haegeum, model'],
  [/\bgyil\b/,13,'Gyil, model'],
  [/\b(?:janggu|changgu|janggo|changgo)\b/,116,'Janggu, model'],
  [/\b(?:qanun|kanun|qanoon|kanoon)\b/,15,'Qanun, model'],
  [/\b(?:violin bass|bass guitar|electric bass)\b/,33], [/\belectric guitar\b/,27],
  [/\bpan ?(?:flutes?|pipes?)\b/,75], [/\b(?:brass|horn) section\b/,61],
  [/\b(?:corno di bassetto|cor de basset)\b/,71],
  [/\b(?:timp(?:ani|ano|an|s)?|timbales?|pauken?|kettle ?drums?)\b/,47],
  [/\b(?:cor anglais|english horns?|corno ingles[ea]?|englisch ?horn)\b/,69],
  [/\b(?:bass ?clar(?:inet|inette)?s?|bass cl|clarinetto basso|clarinette basse|bassklarinette)\b/,71,'Bass clarinet, model'],
  [/\b(?:contra ?bassoons?|kontrafagott|contrafagotto|contrebasson)\b/,70,'Contrabassoon, model'],
  [/\b(?:bassoons?|bassons?|fag(?:ott[ioe]?)?|bsn|bn)\b/,70],
  [/\b(?:flugelhorns?|fluegelhorn|bugle)\b/,56,'Flugelhorn, model'],
  [/\b(?:muted trumpets?|tromba con sordino)\b/,59],
  [/\b(?:trumpets?|trump|tru|trpts?|tpts?|tp|trompettes?|trompeten?|tromb[ae]|cornets?|cornett[io])\b/,56],
  [/\b(?:trombon[ei]s?|posaunen?|tbn|tbon[es]?|trb|trom)\b/,57],
  [/\b(?:tubas?|euphoniums?|euph|bombardon[ei])\b/,58],
  [/\b(?:horns?|horner|hoerner|waldhorn|corni|corno|cors?|hns?|french hn)\b/,60],
  [/\b(?:soprano sax\w*|(?:sax\w*|sassofon[oi]) soprano|sopransax\w*|s sax)\b/,64],
  [/\b(?:alto sax\w*|(?:sax\w*|sassofon[oi]) (?:alto|contralto)|altsax\w*|a sax)\b/,65],
  [/\b(?:bari(?:tone)? sax\w*|(?:sax\w*|sassofon[oi]) bar[iy]ton[eo]?|baritonsax\w*)\b/,67],
  [/\b(?:sax\w*|sassofon[oi]|tenorsax\w*)\b/,66],
  [/\b(?:clarinet(?:t[ioe])?s?|klarinetten?|klar|clar|cls?)\b/,71],
  [/\b(?:obo[ei]s?|oboen|hautbois|ob)\b/,68],
  [/\b(?:piccol[oi]s?|ottavin[oi]|picc|petite flute)\b/,72],
  [/\b(?:recorders?|blockfloete|blockflote|flauto dolce|flute a bec)\b/,74],
  [/\btin whistle\b/,78,'Tin whistle, model'],
  [/\b(?:flutes?|floeten?|floten?|flaut[oi]|fls?)\b/,73],
  [/\berhu\b/,110,'Erhu, model'], [/\bfiddles?\b/,110],
  [/\bpizzicato (?:section|strings)\b/,45],
  [/\b(?:violoncell[oie]s?|cell[oi]s?|vcs?|vlc)\b/,42],
  [/\b(?:double bass(?:es)?|contrabass(?:[oi]|es)?|contrebasses?|kontrabass|kontrabasse|cb|db)\b/,43],
  [/\b(?:violon alto|violas?|viole|bratschen?|vlas?|va)\b/,41],
  [/\b(?:violins?|violon[s]?|violin[io]|geigen?|violinen?|vlns?|vns?|vl)\b/,40],
  [/\b(?:harps?|harfen?|harpes?|arp[ae])\b/,46],
  [/\b(?:string[s]?|streicher|archi|cordes)\b/,48],
  [/\b(?:guitar[s]?|guitarres?|guitares?|gitarren?|chitarr[ae]|gtr)\b/,24],
  [/\b(?:harpsichord|cembalo|clavecin)\b/,6], [/\b(?:organ[os]?|orgue|orgel)\b/,19],
  [/\b(?:piano|pianoforte|klavier|pno)\b/,0],
  [/\b(?:glockenspiel|glock)\b/,9], [/\b(?:xylophone|xylo)\b/,13], [/\bmarimba\b/,12],
  [/\b(?:vibraphone|vibes)\b/,11], [/\b(?:chimes|tubular bells)\b/,14],
  [/\baccordion\b/,21], [/\b(?:lute|liuto|laute|luth)\b/,24],
  [/\bmandolin[oe]?\b/,25,'Mandolin, model'], [/\b(?:oud|ud)\b/,24,'Oud, model'],
  [/\b(?:saz|baglama)\b/,24,'Saz, model'], [/\btabla\b/,47,'Tabla, model'],
  [/\bbanjo\b/,105], [/\bukulele\b/,24,'Ukulele, model'], [/\bocarina\b/,79],
  [/\b(?:choirs?|chorus|voices?|vocal[s]?|sopran[oi]?s?|altos?|altus|contralto|tenor[ei]?s?|bariton[eo]?s?|basso(?! continuo)|cantus|canto|satb|sop)\b/,52],
];
const percussion = /\b(?:drum ?(?:set|kit)|percussion|percusi[o\u00f3]n|schlagzeug|batter(?:ie|ia)|bateria|tenor drums?)\b/i;
const registerInKey = /^(?:alto|tenor|soprano|baritone)\s+(?:in|en)\s+[a-h]/i;
/** @param {string} name */
function staff(name) {
  if (percussion.test(name) || registerInKey.test(String(name).trim())) return;
  const words = String(name).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/accidental(?:flat|sharp)|[\u266d\u266f#]/g,' ')
    .replace(/\b(?:8|15)(?:va|vb|ma|mb)\b/g,' ')
    .replace(/\d+(?:st|nd|rd|th)?/g,' ').replace(/[^a-z]+/g,' ')
    .replace(/\b(?:(?:in|en) (?:[a-h]b?|si|mi)|(?:[a-h]|si|mi) (?:flat|sharp|bemol)|bb|eb|ab)\b/g,' ')
    .replace(/\s+/g,' ').trim();
  const label = /^(?:db|cb|va)$/.test(words) ? words : words.replace(/\b(?:db|cb|va)\b/g,' ');
  return STAFF.find(([re]) => re.test(label));
}

/** @param {string} name @param {number} players @param {string} [title] */
function partHint(name, players, title = '') {
  return staff(name) || (players === 1 && /^(?:part|staff|track|musicxml part|p)\s*\d*$/i.test(name) ? staff(title) : undefined);
}

// Factory trims at the time of the operator bank (before named models).
// The score stores the sum of this and the arranger's adjustment in dB.
/** @type {Record<string,number>} */
const ORIGINAL_GAIN = {
  "Grand piano, model": 17.81, "Electric grand, model": 0.39, "Upright piano, model": -0.77,
  "Tine piano, model": 1.54, "Reed piano, model": 1.41, "Pluck-reed piano, model": -1.55,
  "Clav, model": 7.98, "Harpsichord, model": 4.87, "Tonewheel organ, model": -0.87,
  "Pipe organ, model": -3.46, "Accordion, model": -3.04, "Bandoneon, model": -8.08,
  "Harmonica, model": -2.82, "Harmonium, model": -4.72, "Melodica, model": -3.01,
  "Sho, model": 3.51, "Khaen, model": 5.26, "Nylon guitar, model": 17.06,
  "Steel guitar, model": 8.16, "Twelve-string, model": 7.2, "Electric guitar, model": 9.59,
  "Muted guitar, model": 13.32, "Guitar harmonics, model": 8, "Overdriven guitar, model": 10.17,
  "Distortion guitar, model": 10.42, "Ukulele, model": 3.59, "Banjo, model": 7.88,
  "Sitar, model": 8.96, "Mandolin, model": 7.9, "Shamisen, model": 3.77,
  "Oud, model": 9.21, "Pipa, model": 8.62, "Biwa, model": 12,
  "Bouzouki, model": 9.18, "Tres, model": 10.29, "Cavaquinho, model": 11.21,
  "Charango, model": 11.39, "Saz, model": 13.04, "Theorbo, model": 9.91,
  "Tumbi, model": 9.6, "Resonator guitar, model": 10.84, "Pedal steel, model": 8.39,
  "Harp, model": 13.81, "Koto, model": 2.84, "Dulcimer, model": 5.79,
  "Guqin, model": 8.41, "Guzheng, model": 12.19, "Qanun, model": 12.79,
  "Plucked cello, model": 5.67, "Upright bass, model": 12.01, "Finger bass, model": 10.24,
  "Picked bass, model": 11.66, "Fretless bass, model": 11.38, "Slap bass, model": 10.32,
  "Popped bass, model": 9.11, "Violin, model": -11.75, "Viola, model": -4.69,
  "Cello, model": -1.24, "Double bass, model": 0.96, "String quartet, model": -8.52,
  "String ensemble, model": -7.19, "Slow strings, model": -6.26, "Tremolo strings, model": -4.78,
  "Pizzicato strings, model": 4.2, "Violin section, model": -15.31, "Viola section, model": 0.57,
  "Cello section, model": -4.3, "Bass section, model": -2.25, "Fiddle, model": -17.27,
  "Bass viol, model": 4.72, "Sarangi, model": 2.84, "Jinghu, model": -9.95,
  "Erhu, model": 4.49, "Trumpet, model": 2.14, "Flugelhorn, model": 6,
  "Muted trumpet, model": 5.48, "Trombone, model": 7.5, "French horn, model": 15.49,
  "Tuba, model": 9.91, "Brass section, model": 3.25, "Cornett, model": 5.55,
  "Plunger trumpet, model": 1.8, "Plunger trombone, model": 6.01, "Flute, model": -1.63,
  "Piccolo, model": -2.13, "Recorder, model": -1.8, "Pan pipes, model": -0.56, "Blown bottle, model": 2.15,
  "Shakuhachi, model": -0.31, "Ocarina, model": 2.11, "Clarinet, model": -1.38,
  "Bass clarinet, model": -2.55, "Oboe, model": 2.7, "English horn, model": -0.39,
  "Bassoon, model": 0.82, "Contrabassoon, model": 0.61, "Soprano sax, model": 1.95,
  "Alto sax, model": 4.72, "Tenor sax, model": 8.78, "Baritone sax, model": 1.8,
  "Subtone tenor sax, model": 11.15, "Growl tenor sax, model": 9.09, "Funk alto sax, model": 6.86,
  "Ney, model": 5.05, "Kaval, model": 4.84, "Quena, model": 2.44,
  "Tin whistle, model": -3.21, "Uilleann pipes, model": -2.7, "Marimba, model": 3.82,
  "Vibraphone, model": 4.43, "Xylophone, model": 3.87, "Glockenspiel, model": 6.27,
  "Steel pan, model": 4.69, "Bell plate, model": -15.67, "Crotales, model": 1.95,
  "Tubular bells, model": 8.29, "Steel disc, model": -16.92, "Celesta, model": 4.83,
  "Music box, model": 6.28, "Kalimba, model": 1.39, "Struck string, built": 1.2,
  "Plucked string, built": 7.9, "Tangent string, built": 2.4, "Bowed bar, built": 7.4,
  "Reed pipe, built": 4.7, "Flute and strings, built": 3.8, "Struck vowel, built": 4.9,
  "Lip-blown pipe, built": 6.9, "Reed flute, built": 4.9, "Kettle drum, built": 7.6,
  "Pickup bass, built": 9.7, "Slap tubes, built": 6.2, "Bowed plate, built": 7.4,
  "Wind harp, built": 2.6, "Prepared piano, built": 5.9, "Handclaps, model": 20.7,
  "Finger snaps, model": 23.53, "Tap shoes, model": 15, "Guiro, model": 7.46,
  "Washboard, model": 7.44, "Sleigh bells, model": 13.47, "Surdo, model": 16.22,
  "Timbales, model": 10.67, "Dhol, model": 10.46, "Tabla, model": 13.18,
  "Pakhawaj, model": 10.77, "Mridangam, model": 11.64, "Kendang, model": 15.58,
  "Cuica, model": 1.49, "Saron, model": 4.92, "Kenong, model": 6.76,
  "Gong ageng, model": 4.4, "Jaw harp, model": 4.54,
};
/** @param {Song} song @param {PresetRec[]} patches @param {string} [title] */
X.scoreSounds = function scoreSounds(song, patches, title = '') {
  const bank = new Map(patches.map(rec => [rec.name, rec]));
  const players = song.tracks.filter(t => !(Number(t.playsInto) >= 0));
  for (const tr of players) {
    const old = tr.patch;
    if (!old || old.instrument || tr.mode === 3 || old.ops?.[0]?.sample === 'GM DRUMS' || percussion.test(tr.name)) continue;
    const hint = partHint(tr.name, players.length, title);
    const piano = /^Grand piano, (model|sampled)$/.test(old.name);
    const sample = /, sampled$/.test(old.name) || old.ops?.[0]?.type === 'SAMPLE';
    const gm = hint && GM[hint[1]];
    const replace = hint && (sample || piano && hint[1] !== 0 || hint[2] && gm?.preset === old.name);
    const name = replace ? hint[2] || gm?.preset : old.name;
    const preset = bank.get(name)?.patch;
    if (!preset || !/,\s*(?:model|built)$/.test(name)) continue;
    const base = ORIGINAL_GAIN[old.name] ?? 0;
    // GM's velocity and tuning adjustments belong to the performance.
    const wheel = old.slop === 0 && old.mod?.some((/** @type {{src:number,amt:number}} */ m) => m.src === 7 && m.amt);
    const program = GM.find(e => e.preset === old.name && e.trim === old.gain)
      || (wheel ? GM.find(e => e.preset === old.name) : undefined);
    const arranged = name === old.name ? program : gm;
    const sound = arranged && arranged.preset === name ? GMTable.patch(arranged.prog, { patches }) : null;
    const patch = sound || root.S88.patch(structuredClone(preset));
    const delta = (old.gain ?? base) - base;
    patch.gain = clamp((preset.gain || 0) + (name === old.name ? delta : 0), -24, 24);
    // The mechanical velocity routes and their compensating trim belong together,
    // including when the wheel identified an older GM part by its preset alone.
    if (sound && arranged && (name !== old.name || old.gain === arranged.trim || arranged.tweak?.mechanical))
      patch.gain = arranged.trim;
    tr.patch = patch;
    if ('sound' in tr && tr.sound === old.name) tr.sound = name;
  }
  for (const tr of song.tracks) {
    const to = tr.playsInto;
    if (typeof to === 'number' && to >= 0 && song.tracks[to]?.patch)
      tr.patch = structuredClone(song.tracks[to].patch);
  }
  return song;
};

// what an instrument is called -> its program, the closest names first
/** @type {[RegExp, number][]} */
const WORDS = [[/drum ?(set|kit)|percussion|^drums?$|schlagzeug|batter/i, 128], [/harpsi|cembalo|clavecin/i, 6], [/clav(i|\b)/i, 7], [/celest/i, 8], [/glocken/i, 9], [/music box/i, 10], [/vibra(ph|harp)|\bvibes/i, 11], [/marimba/i, 12], [/xylo/i, 13], [/tubular|chimes/i, 14], [/dulcimer|zither|santur/i, 15],
  [/honky/i, 3], [/fm piano|electric piano 2|six.operator fm/i, 5], [/tine|electric piano|\be\.? ?p(iano)?\.?( \d+)?$|reed piano/i, 4], [/electric grand/i, 2], [/upright piano|bright/i, 1], [/piano|klavier|keys|flygel/i, 0],
  [/bandoneon|tango/i, 23], [/accordion|akkordeon/i, 21], [/harmonica|mouth organ/i, 22], [/harmonium|reed organ|melodica/i, 20], [/church organ|pipe organ|^organ$/i, 19], [/rock organ|gospel/i, 18], [/percussive organ|jazz organ/i, 17], [/organ/i, 16],
  [/bass guitar|electric bass|finger(ed)? bass|e-?bass/i, 33], [/double bass|contrabass(?!oon)|string bass|kontrabass/i, 43], [/upright|acoustic bass|walking bass/i, 32], [/pick(ed)? bass/i, 34], [/fretless/i, 35], [/slap/i, 36], [/synth bass|acid|squelch/i, 38], [/bass clarinet/i, 71], [/contrabassoon|bassoon|fagott/i, 70], [/bass drum/i, 128],
  [/muted guitar/i, 28], [/overdriv|crunch/i, 29], [/distort|driven|fuzz/i, 30], [/jazz guitar/i, 26], [/clean guitar|electric guitar/i, 27], [/steel guitar|acoustic guitar|twelve-string/i, 25], [/guitar|gitar|lute|ukulele/i, 24], [/mandolin/i, 25], [/banjo/i, 105], [/shamisen/i, 106], [/koto/i, 107], [/kalimba|mbira/i, 108], [/sitar/i, 104], [/bagpipe/i, 109],
  [/fiddle/i, 110], [/erhu/i, 110], [/viola/i, 41], [/violin|violino|geige/i, 40], [/cello|violonc/i, 42], [/pizz/i, 45], [/tremolo str/i, 44], [/harp\b|harfe/i, 46], [/timpan|kettle|pauken/i, 47], [/synth str|string machine/i, 50], [/slow str/i, 49], [/string|quartet|ensemble/i, 48], [/orchestra hit/i, 55],
  [/ooh/i, 53], [/choir|chorus|soprano(?! (sax|rec|clar))|\balto$|\balto,|tenor$|tenor,|bariton$|baritone$|voice|vocal|sung|sing|cantor|chant|gesang/i, 52], [/muted trump/i, 59], [/trumpet|cornet|flugel|trompete/i, 56], [/trombone|posaune/i, 57], [/tuba|euphonium/i, 58], [/horn section|horns|brass/i, 61], [/english horn|cor anglais/i, 69], [/\bhorn|corno/i, 60],
  [/soprano sax/i, 64], [/alto sax/i, 65], [/baritone sax|bari sax/i, 67], [/sax/i, 66], [/oboe/i, 68], [/clarinet|klarinette/i, 71], [/piccolo/i, 72], [/pan ?(flute|pipe)/i, 75], [/shakuhachi/i, 77], [/flute|fl(ö|oe)te/i, 73], [/recorder|blockfl/i, 74], [/whistle/i, 78], [/ocarina/i, 79], [/shehnai|shanai/i, 111],
  [/steel (pan|drum)/i, 114], [/agogo/i, 113], [/woodblock|log drum/i, 115], [/taiko/i, 116], [/bell|crotale/i, 112], [/square lead|chip|pulse/i, 80], [/lead/i, 81], [/warm|pad\b/i, 89], [/bass\b/i, 33], [/arp|poly|synth/i, 90]];
/** A written part label strong enough to correct a default program. @param {string} name */
X.staffProgram = name => staff(name)?.[1];
/** @param {string} name */
X.guess = name => {
  if (percussion.test(name)) return 128;
  if (registerInKey.test(String(name).trim())) return -1;
  const g = GM.findIndex(x => x.name.toLowerCase() === String(name).trim().toLowerCase()); if (g >= 0) return g; const part = staff(name); if (part && (part[2] || ![0, 19, 24, 48].includes(part[1]))) return part[1]; for (const [re, p] of WORDS) if (re.test(String(name || ''))) return p; return part?.[1] ?? -1; };
// Separate parts of a keyboard score. Keep a written staff link, and never match across
// programs, drum kits, ports, banks or numbered players. MIDI often just calls both tracks
// "Piano" (or gives neither a name). Require two complementary registers in the same passage
// before treating such a pair as staves. A pair of MusicXML parts needs explicit hand names.
/** @param {any[]} parts @param {boolean} [midi] */
X.linkHands = (parts, midi = false) => {
  const owners = new Set(parts.map(p => p.into).filter(Boolean)), groups = new Map();
  for (const p of parts) {
    if (p.drums || p.into || owners.has(p.id) || !p.notes.length) continue;
    const name = String(p.name || '').toLowerCase().replace(/[._:-]+/g, ' ').trim();
    if (/\b(pedals?|manual|great|swell|choir|player|primo|secondo)\b/.test(name)) continue;
    const hand = /\b(right(?: ?hand)?|r ?h|r|upper(?: ?staff)?|treble|left(?: ?hand)?|l ?h|l|lower(?: ?staff)?|bass)\b/.exec(name);
    const side = !hand ? 0 : /^(r|upper|treble)/.test(hand[0]) ? 1 : -1;
    const label = hand ? name.replace(hand[0], '').trim() : name;
    const guess = X.guess(label), program = p.program >= 0 ? p.program : guess >= 0 ? guess : 0;
    if (!(program <= 9 || program >= 11 && program <= 13 || program >= 15 && program <= 21 || program === 23 || program === 46)) continue;
    const number = /^(part|track) ?\d+$/.test(label) ? '' : label.match(/(?:^| )(\d+|i{1,3}|iv|a|b|one|two)$/)?.[1] || '';
    const key = [program, p.port || 0, p.bank || 0, label === number ? '' : number].join('/');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ p, side, label, guess });
  }
  for (const group of groups.values()) {
    const high = group.filter((/** @type {any} */ x) => x.side > 0), low = group.filter((/** @type {any} */ x) => x.side < 0);
    if (high.length === 1 && low.length === 1) {
      low[0].p.into = high[0].p.id;
      continue;
    }
    if (!midi || group.length !== 2 || high.length > 1 || low.length > 1) continue;
    const [a, b] = group;
    const plain = (/** @type {any} */ x) => /^(one|two|part ?\d*|track ?\d*|)$/.test(x.label);
    if (!a.side && !b.side && a.label !== b.label && !(plain(a) && plain(b))) continue;
    if (![a, b].every(x => x.side || x.guess >= 0 || plain(x))) continue;
    const range = (/** @type {any} */ x) => {
      let sum = 0, start = Infinity, end = 0;
      for (const n of x.p.notes) { sum += n.n; start = Math.min(start, n.t); end = Math.max(end, n.t + n.d); }
      return { mean: sum / x.p.notes.length, start, end };
    };
    const u = range(a), v = range(b);
    if (Math.abs(u.mean - v.mean) < 9 || u.end <= v.start || v.end <= u.start) continue;
    const [right, left] = u.mean > v.mean ? [a, b] : [b, a];
    if (right.side >= 0 && left.side <= 0) left.p.into = right.p.id;
  }
};

const PLAYS = new Map(); GM.forEach((x, p) => { for (const s of [x.sound, x.light]) if (!PLAYS.has(s.toLowerCase())) PLAYS.set(s.toLowerCase(), p); });
/** the program nearest a track's sound: 0..127, or 128 for drums by their keys @param {any} tr */
X.programOf = tr => {
  if (tr.mode === 3) return 128;
  const p = tr.patch || {};
  if (GMTable) { const got = GMTable.programOf(p); if (got >= 0) return got; }
  const own = String(p.name || ''), hit = PLAYS.get(own.toLowerCase()); if (hit !== undefined) return hit;
  for (const w of [own, tr.name]) { const g = X.guess(w); if (g >= 0 && g < 128) return g; }
  return tr.role === 'BASS' ? 38 : tr.role === 'PAD' ? 89 : tr.mode === 1 ? 81 : 90;
};
/** the library's sound for a program @param {number} p @param {boolean} [light] */
X.soundOf = (p, light) => GMTable ? GMTable.soundOf(p, light) : (light ? GM[clamp(p, 0, 127)].light : GM[clamp(p, 0, 127)].sound);

// ---- drums: General MIDI's drum keys, each with a name and the recording that plays it
const DRUM = /** @type {Record<number, [string, string]>} */ ({ 27: ['High Q', 'STD RIM'], 28: ['Slap', 'SLAPSTICK'], 31: ['Sticks', 'STD RIM'], 32: ['Square click', 'STD RIM'], 33: ['Metronome click', 'STD RIM'], 34: ['Metronome bell', 'HAND BELL'], 35: ['Kick 2', 'STD KICK'], 36: ['Kick', 'STD KICK'], 37: ['Side stick', 'STD RIM'], 38: ['Snare', 'STD SNARE'], 39: ['Clap', 'STD CLAP'], 40: ['Snare 2', 'STD SNARE'],
  41: ['Low floor tom', 'STD TOM LO'], 42: ['Hat', 'STD HAT'], 43: ['High floor tom', 'STD TOM LO'], 44: ['Pedal hat', 'STD PEDAL HAT'], 45: ['Low tom', 'STD TOM MID'], 46: ['Open hat', 'STD OPEN HAT'], 47: ['Low mid tom', 'STD TOM MID'], 48: ['High mid tom', 'STD TOM HI'], 49: ['Crash', 'STD CRASH'], 50: ['High tom', 'STD TOM HI'], 51: ['Ride', 'STD RIDE'], 52: ['China', 'STD CRASH'], 53: ['Ride bell', 'STD RIDE'], 54: ['Tambourine', 'TAMBOURINE'], 55: ['Splash', 'STD CRASH'], 56: ['Cowbell', 'STD COWBELL'], 57: ['Crash 2', 'STD CRASH'], 58: ['Vibraslap', 'VIBRASLAP'], 59: ['Ride 2', 'STD RIDE'],
  60: ['High bongo', 'BONGO'], 61: ['Low bongo', 'BONGO'], 62: ['Muted conga', 'CONGA SLAP'], 63: ['High conga', 'QUINTO'], 64: ['Low conga', 'TUMBA'], 65: ['High timbale', 'STD TOM HI'], 66: ['Low timbale', 'STD TOM MID'], 67: ['High agogo', 'AGOGO'], 68: ['Low agogo', 'AGOGO'], 69: ['Cabasa', 'CABASA'], 70: ['Maracas', 'SHAKER'], 71: ['Short whistle', 'TOY WHISTLE'], 72: ['Long whistle', 'TOY WHISTLE'], 73: ['Short guiro', 'GUIRO'], 74: ['Long guiro', 'GUIRO'], 75: ['Claves', 'CLAVES'], 76: ['High woodblock', 'WOODBLOCK'], 77: ['Low woodblock', 'WOODBLOCK'], 78: ['Muted cuica', 'CONGA SLAP'], 79: ['Open cuica', 'CONGA'], 80: ['Muted triangle', 'TRIANGLE'], 81: ['Triangle', 'TRIANGLE'], 82: ['Shaker', 'BIG SHAKER'], 83: ['Sleigh bell', 'SLEIGH BELLS'], 84: ['Bell tree', 'BELL TREE'], 85: ['Castanets', 'CLAVES'], 86: ['Muted surdo', 'FRAME DRUM'], 87: ['Open surdo', 'FRAME DRUM'] });
X.drumName = (/** @type {number} */ k) => (DRUM[k] || ['Drum ' + k])[0];
const DRUM_WORDS = /** @type {[RegExp, number[]][]} */ ([[/side ?stick|\brim|cross ?stick/, [37, 31]], [/kick|bass drum|\bbd\b/, [36, 35]], [/brush snare/, [40, 38]], [/snare|\bsd\b/, [38, 40]], [/clap/, [39]], [/pedal/, [44]], [/open( hat)?$|open h/, [46]], [/hat|\bhh\b/, [42, 44]], [/floor tom/, [41, 43]], [/low tom/, [45, 41, 43]], [/mid tom/, [47, 48]], [/(high|hi) tom/, [50, 48]], [/tom\b/, [45, 47, 50, 48, 43, 41]], [/ride bell/, [53]], [/ride/, [51, 59]], [/china/, [52]], [/splash/, [55]], [/sleigh/, [83]], [/bell tree/, [84]], [/finger cymb/, [81, 80]], [/crash|cymbal/, [49, 57, 55]], [/gong/, [52, 57]], [/cowbell/, [56]],
  [/tamb|riq/, [54]], [/shaker/, [82, 70]], [/maracas/, [70]], [/cabasa/, [69]], [/claves/, [75]], [/tumba|low conga/, [64]], [/(high|hi) conga|quinto/, [63]], [/conga|djembe/, [63, 64, 62]], [/bongo/, [60, 61]], [/timbale/, [65, 66]], [/agogo/, [67, 68]], [/log drum|low woodblock/, [77, 76]], [/woodblock/, [76, 77]], [/triangle/, [81, 80]], [/guiro/, [73, 74]], [/vibraslap/, [58]], [/whistle/, [72, 71]], [/castanet/, [85]], [/frame drum|bayan|surdo|cajon/, [87, 86]], [/darbuka tek|dayan/, [62, 60]], [/darbuka/, [61, 64]], [/bell/, [56, 53]], [/blip|click/, [33, 32]]]);
/** the drum key each pad of a track is written on, no two alike @param {any} tr @returns {number[]} */
X.drumKeys = tr => {
  const used = new Set(), pads = (tr.kit || []).map((/** @type {any} */ p) => String(p && p.name || '').toLowerCase()), out = /** @type {number[]} */ (Array(Math.max(8, pads.length)).fill(-1)), take = (/** @type {number} */ i, /** @type {number} */ k) => { out[i] = k; used.add(k); };
  pads.forEach((/** @type {string} */ n, /** @type {number} */ i) => {
    const own = Object.keys(DRUM).find(k => DRUM[+k][0].toLowerCase() === n);
    if (own && !used.has(+own)) { take(i, +own); return; }
    const dm = /^drum (\d+)$/.exec(n);
    if (dm && +dm[1] >= 0 && +dm[1] <= 127 && !used.has(+dm[1])) take(i, +dm[1]);
  });
  pads.forEach((/** @type {string} */ n, /** @type {number} */ i) => { if (out[i] >= 0) return; const w = DRUM_WORDS.find(([re]) => re.test(n)), k = w && w[1].find(q => !used.has(q)); if (k) take(i, k); });
  const spare = [36, 38, 39, 42, 46, 45, 37, 56, ...Object.keys(DRUM).map(Number).reverse()]; out.forEach((k, i) => { if (k < 0) take(i, spare[i] && !used.has(spare[i]) ? spare[i] : /** @type {number} */ (spare.find(q => !used.has(q)))); });
  return out;
};
const FAMILY = [[36, 35], [38, 40], [37, 31, 32, 33, 27], [39, 28], [42, 44], [46], [41, 43, 45, 47, 48, 50, 65, 66], [49, 57, 52, 55], [51, 59, 53], [56, 67, 68, 34], [54, 83], [70, 82, 69], [60, 61], [63, 64, 62, 78, 79], [75, 76, 77, 85], [80, 81, 84], [86, 87], [73, 74, 58], [71, 72]];
const near = (/** @type {number} */ k) => { const i = FAMILY.findIndex(f => f.includes(k)); return i < 0 ? 99 : i; };
const LACK = new Set(['POWER TOM LO', 'POWER TOM HI', 'ELEC TOM LO', 'ELEC TOM HI', 'BOOM TOM LO', 'BOOM TOM HI', 'BOOM PEDAL HAT', 'ORCH TOM LO', 'ORCH TOM HI', 'ORCH PEDAL HAT', 'ORCH CRASH']), SETS = /** @type {Record<number, string>} */ ({ 8: 'ROOM', 16: 'POWER', 24: 'ELEC', 25: 'BOOM', 32: 'JAZZ', 40: 'BRUSH', 48: 'ORCH' });
/** a kit of the pads some drum keys need: { kit, at: Map key -> pad, joined: [[key, the key whose pad plays it]] } @param {number[]} keys most used first @param {any} pad a sampled pad to copy @param {number} [set] the kit's program */
X.kitFor = (keys, pad, set = 0) => {
  const kept = keys.slice(0, 16), at = new Map(), joined = /** @type {number[][]} */ ([]), own = SETS[set] || 'STD', order = kept.slice().sort((a, b) => near(a) - near(b) || a - b); order.forEach((k, i) => at.set(k, i));
  for (const k of keys.slice(16)) { const to = order.find(q => near(q) === near(k)) ?? order.reduce((a, b) => Math.abs(b - k) < Math.abs(a - k) ? b : a); at.set(k, at.get(to)); joined.push([k, to]); }
  const kit = order.map(k => { const p = clone(pad), std = (DRUM[k] || ['', 'STD RIM'])[1], got = std.replace(/^STD/, own); p.name = X.drumName(k).slice(0, 24); p.note = k; p.choke = [42, 44, 46].includes(k) ? 1 : 0; p.ops[0].sample = LACK.has(got) ? std : got; return p; });
  return { kit, at, joined };
};

// ======================================================================= keys
const MODE_AT = /** @type {Record<string, number>} */ ({ MAJOR: 0, LYDIAN: 5, MIXOLYDIAN: 7, DORIAN: 2, MINOR: 9, PHRYGIAN: 4, 'PENTA MAJOR': 0, 'PENTA MINOR': 9, 'HARMONIC MIN': 9, BLUES: 9 });
/** a signature as the song's key and scale @param {number} fifths @param {boolean} minor @param {string} [mode] */
X.keyOf = (fifths, minor, mode) => { let scale = String(mode || (minor ? 'minor' : 'major')).toUpperCase(); if (scale === 'IONIAN') scale = 'MAJOR'; if (scale === 'AEOLIAN' || !(scale in MODE_AT)) scale = minor || scale === 'AEOLIAN' ? 'MINOR' : 'MAJOR'; return { key: (((fifths * 7 + MODE_AT[scale]) % 12) + 12) % 12, scale }; };
/** the song's key as a signature: sharps, or flats under 0 @param {number} key @param {string} scale */
X.fifthsOf = (key, scale) => { const major = ((key - (MODE_AT[scale] ?? (/HIJAZ|SHUR|HOMAYUN|PELOG/.test(scale) ? 9 : 0))) % 12 + 12) % 12, f = major * 7 % 12; return f > 6 ? f - 12 : f; };
X.minorish = (/** @type {string} */ scale) => (MODE_AT[scale] ?? (/HIJAZ|SHUR|HOMAYUN|PELOG/.test(scale) ? 9 : 0)) === 9 || scale === 'DORIAN' || scale === 'PHRYGIAN';
/** the likeliest key of some notes, for a file that says none (how long each pitch sounds, against what each key favours) @param {any[]} parts */
X.findKey = parts => {
  const w = Array(12).fill(0); for (const p of parts) if (!p.drums) for (const n of p.notes) w[n.n % 12] += Math.min(4, n.d);
  const P = [[6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]], mean = (/** @type {number[]} */ a) => a.reduce((x, y) => x + y, 0) / 12; let best = { s: -2, key: 0, scale: 'MAJOR' };
  P.forEach((pr, m) => { const pm = mean(pr), wm = mean(w); for (let k = 0; k < 12; ++k) { let a = 0, b = 0, c = 0; for (let i = 0; i < 12; ++i) { const x = pr[i] - pm, y = w[(i + k) % 12] - wm; a += x * y; b += x * x; c += y * y; } const s = a / Math.sqrt(b * c || 1); if (s > best.s + 1e-9) best = { s, key: k, scale: m ? 'MINOR' : 'MAJOR' }; } });
  return { key: best.key, scale: best.scale };
};

// ======================================================================= a score as a song
/** Order and shorten overlapping keys. Only an import folds doubled notes
 * and reports them. An export retains each attack the engine plays. */
function tidy(/** @type {any} */ p, /** @type {any} */ told=null) {
  const out = /** @type {any[]} */ ([]), last = new Map();
  for (const x of p.notes.slice().sort((/** @type {any} */ a, /** @type {any} */ b) => a.t - b.t || a.n - b.n || b.d - a.d)) {
    // Two pattern keys can snap to one unison. Keep their identities
    // distinct on the page so both remain editable.
    const k = x.n + ':' + (x.voice || 1) + ':' + (x.key ?? x.n);
    const h = last.get(k);
    if (told && h && Math.abs(h.t - x.t) < 0.002) { h.d = Math.max(h.d, x.d); h.v = Math.max(h.v, x.v); if (!h.w && x.w) h.w = x.w; told.doubled++; continue; }
    if (h && x.t > h.t && h.t + h.d > x.t) h.d = x.t - h.t;
    const y = { ...x }; out.push(y); last.set(k, y);
  }
  return out;
}
/** down to so many parts: like ones joined first (same instrument, then group, family, category), then shortest left out */
function fit(/** @type {any[]} */ parts, /** @type {number} */ room, /** @type {any} */ told) {
  parts = parts.slice();
  const size = (/** @type {any} */ p) => p.notes.length;
  const progOf = (/** @type {any} */ p) => { const g = p.program >= 0 && p.program < 128 ? p.program : X.guess(p.name); return g >= 0 && g < 128 ? g : 0; };
  const keyAt = (/** @type {any} */ p, /** @type {number} */ level) => {
    if (p.drums) return 'drums';
    const pr = progOf(p), e = GM[pr];
    if (level === 0 || !e) return 'p:' + pr;
    return level === 1 ? 'g:' + e.group : level === 2 ? 'f:' + e.family : 'c:' + e.cat;
  };
  while (parts.length > room) {
    let best = null;
    for (let level = 0; level < 4 && !best; ++level) {
      for (let i = 0; i < parts.length; ++i) for (let j = i + 1; j < parts.length; ++j) {
        const a = parts[i], b = parts[j];
        if (!!a.drums !== !!b.drums || keyAt(a, level) !== keyAt(b, level)) continue;
        const c = size(a) + size(b); if (!best || c < best.c) best = { i, j, c };
      }
    }
    if (best) { const [b] = parts.splice(best.j, 1), a = parts[best.i]; parts[best.i] = { ...a, notes: a.notes.concat(b.notes) }; for (const p of parts) if (p.into === b.id) p.into = a.id; if (parts[best.i].into === a.id) delete parts[best.i].into; told.joined.push(b.name + ' is with ' + a.name); continue; }
    const k = parts.reduce((/** @type {number} */ m, /** @type {any} */ p, /** @type {number} */ i) => size(p) < size(parts[m]) ? i : m, 0), [out] = parts.splice(k, 1); told.out.push(out.name + ' (' + many(size(out), 'note') + ')'); for (const p of parts) if (p.into === out.id) delete p.into;
  }
  return parts;
}
/** the bars of a score that does not list them, from its time signatures. A first one that ends before the next starts is an upbeat */
function barsOf(/** @type {any} */ sc) {
  if (sc.bars && sc.bars.length) return sc.bars;
  const ms = sc.meters.length ? sc.meters : [{ t: 0, num: 4, den: 4 }], full = (/** @type {any} */ m) => m.num * 4 / m.den, at = (/** @type {number} */ t) => ms.filter((/** @type {any} */ m) => m.t <= t + 1e-6).pop() || ms[0], out = [];
  let t = 0; while (t < sc.end - 0.01 && out.length < 2e4) { const m = at(t), next = ms.find((/** @type {any} */ q) => q.t > t + 1e-6), len = next && next.t - t < full(m) - 1e-6 ? next.t - t : full(m), up = !out.length && next && Math.abs(next.t - len) < 1e-6 && len < full(next); out.push({ t, len, full: up ? full(next) : full(m) }); t += len; }
  return out;
}
/** where to cut, in sixteenths, [0 .. total]: on lines of sixteen that are bar lines, at the marks, about eight bars apart */
function cuts(/** @type {Set<number>} */ lines, /** @type {Set<number>} */ marks, /** @type {number} */ total, /** @type {number} */ bar, /** @type {number} */ most) {
  if (!Number.isFinite(bar) || bar < 1) bar = 1;
  for (let want = 8; ; want *= 2) {
    const out = [0], aim = Math.min(most, Math.max(16, Math.round(want * bar / 16) * 16)); let c = 0;
    while (c < total) {
      let end = total; for (let q = c + 16; q < total; q += 16) if (marks.has(q)) { end = q; break; }
      if (end - c <= Math.min(most, aim * 1.25)) { c = end; out.push(c); continue; }
      let best = c + 16, cost = Infinity; for (let q = c + 16; q <= Math.min(end, c + most); q += 16) { const k = Math.abs(q - c - aim) + (lines.has(q) ? 0 : 1000) + (q < end && end - q < aim / 2 ? 24 : 0); if (k < cost) { best = q; cost = k; } }
      c = best; out.push(c);
    }
    if (out.length <= 61 || aim >= most) return out;
  }
}
/** the step a part is written on: sixteenths, unless its notes are thirty-seconds or triplets */
function divOf(/** @type {any[]} */ notes, /** @type {number} */ pad) {
  const off = (/** @type {number} */ D) => notes.reduce((a, x) => { const q = (x.t * 4 + pad) / D; return a + (Math.abs(q - Math.round(q)) > 0.02 ? 1 : 0); }, 0), plain = off(1); if (!plain) return 1;
  let best = 1, n = plain * 0.4; for (const d of [2, 3, 4]) { const k = off(DIVS[d]); if (k < n) { best = d; n = k; } } return best;
}
const same = (/** @type {any} */ a, /** @type {any} */ b) => JSON.stringify(a) === JSON.stringify(b);
/** a window's notes as the shortest pattern that says them: one that goes round is written once */
function shortest(/** @type {any[]} */ notes, /** @type {number} */ len, /** @type {number} */ bar) {
  if (!Number.isFinite(bar) || bar < 1) bar = 1;
  for (let n = bar; n < len; n += bar) { if (len % n || !Number.isInteger(n)) continue; const rounds = Array.from({ length: len / n }, () => /** @type {any[]} */ ([])); for (const x of notes) rounds[Math.floor(x.s / n)].push({ ...x, s: x.s % n }); if (rounds.every(r => same(r, rounds[0]))) return { len: n, notes: rounds[0] }; }
  return { len, notes };
}
const LANES = ['LEVEL', 'PAN', 'CUTOFF', 'RESONANCE', 'DECAY', 'SEND A', 'SEND B', 'SEND C'];
const STRINGS = [40, 41, 42, 43, 44, 45, 48, 49]; // (General MIDI's violin to its string sections)
// Who has a part with words, by its middle key. No man: he is good in a few genres only (ui/cast.json, `him`), so strings have his
// parts. The words stay on the notes, and a person who gives such a track the sound "Baritone, sung" hears him sing them.
const sungBy = (/** @type {number} */ mean) => mean > 68 ? 'Soprano, sung' : mean > 60 ? 'Contralto, sung' : mean > 51 ? 'Viola, model' : 'Cello, model';
const valueAt = (/** @type {number[][]} */ list, /** @type {number} */ t) => { let v = list[0][1]; for (const [a, b] of list) if (a <= t + 1e-6) v = b; else break; return v; };

/** @param {any} score @param {{patches:any[], kits:any[], into?:any}} o */
X.toSong = (score, o) => {
  const M = root.S88, S = root.S88Schema, told = { doubled: 0, joined: /** @type {string[]} */ ([]), out: /** @type {string[]} */ ([]) }, left = (score.left || []).slice();
  let into = o.into || null;
  let scoreSrc = score;
  const isStructured = Array.isArray(score.bars) && Array.isArray(score.playOrder) && score.playOrder.length > score.bars.length && score.writtenBars == null && (score.repeats?.length || score.jumps?.length);
  if (isStructured) {
    const wBars = score.bars, po = score.playOrder;
    const wStarts = /** @type {number[]} */ ([]), wLens = /** @type {number[]} */ ([]);
    let wt = 0;
    for (let i = 0; i < wBars.length; ++i) {
      const l = wBars[i].lenBeats ?? wBars[i].len ?? 4;
      wStarts.push(wt); wLens.push(l); wt += l;
    }
    const pBars = /** @type {any[]} */ ([]);
    let pt = 0;
    for (const wb of po) {
      const l = wLens[wb] ?? 4, m = wBars[wb] || {};
      pBars.push({ wb, srcA: wStarts[wb] ?? 0, dstA: pt, len: l, full: m.full ?? l });
      pt += l;
    }
    const expandNotes = (/** @type {any[]} */ list) => {
      const outNotes = /** @type {any[]} */ ([]);
      for (const pb of pBars) {
        for (const x of list) {
          if (x.rest || x.n < 0) continue;
          const inBar = x.barIndex != null ? x.barIndex === pb.wb : (x.t >= pb.srcA - 1e-4 && x.t < pb.srcA + pb.len - 1e-4);
          if (inBar) outNotes.push({ ...x, t: pb.dstA + Math.max(0, x.t - pb.srcA) });
        }
      }
      return outNotes;
    };
    const expandAt = (/** @type {any[]} */ list) => {
      const outList = /** @type {any[]} */ ([]);
      for (const pb of pBars) {
        for (const x of list || []) {
          if (x.t >= pb.srcA - 1e-4 && x.t < pb.srcA + pb.len - 1e-4) outList.push({ ...x, t: pb.dstA + (x.t - pb.srcA) });
        }
      }
      return outList.length ? outList : (list || []);
    };
    scoreSrc = {
      ...score,
      writtenBars: wBars,
      end: pt,
      bars: pBars.map((pb, idx) => ({ t: pb.dstA, len: pb.len, full: pb.full, barIndex: pb.wb, number: wBars[pb.wb]?.number || String(idx + 1) })),
      tempos: expandAt(score.tempos),
      marks: expandAt(score.marks),
      parts: (score.parts || []).map((/** @type {any} */ p) => ({ ...p, notes: expandNotes(p.notes || p.events || []) })),
    };
  }
  const rawParts = (scoreSrc.parts || []).map((/** @type {any} */ p) => ({ ...p, notes: (p.notes || p.events || []).filter((/** @type {any} */ x) => !x.rest && x.n >= 0) }));
  const list = rawParts.filter((/** @type {any} */ p) => p.notes.length); if (!list.length) throw new Error('There are no notes in it');
  const room = MAX - (into ? into.tracks.length : 0); if (room < 1) throw new Error('This song has 16 sounds already, the most there can be');
  let parts = fit(list, room, told).map(p => ({ ...p, notes: tidy(p, told) }));
  if (told.joined.length) left.push('A song has room for 16 sounds: ' + told.joined.join('; ')); if (told.out.length) left.push('Left out, for want of room: ' + told.out.join(', '));

  // ---- the sound of each, which says too whether a bow heeds how its notes are joined
  const Lib = (/** @type {any[]} */ l, /** @type {string} */ n) => l.find(x => x.name.toLowerCase() === n.toLowerCase()), heavy = parts.length > 7, Marks = root.S88ScoreMarks;
  for (const p of parts) {
    // Resolve the printed name before a GM approximation becomes a named patch.
    const hint = partHint(p.name, parts.length, scoreSrc.name);
    const known = p.program >= 0 && p.program < 128 ? p.program : X.guess(p.name);
    const prog = hint && known <= 0 ? hint[1] : known >= 0 && known < 128 ? known : 0;
    const named = hint?.[2] && hint[1] === prog && Lib(o.patches, hint[2]);
    const mean = p.notes.reduce((/** @type {number} */ a, /** @type {any} */ x) => a + x.n, 0) / p.notes.length, sung = !p.drums && p.notes.some((/** @type {any} */ x) => x.w) && [52, 53, 54, 85, 91].includes(prog);
    const sound = sung ? sungBy(mean) : X.soundOf(prog, heavy), rec = Lib(o.patches, sound) || o.patches.find(x => x.patch);
    // (a string player asked to pluck, or to put the mute on, is one who can: the light sounds are recordings of the bow)
    const hands = STRINGS.includes(prog) && p.notes.some((/** @type {any} */ x) => x.how);
    p.patch = p.drums ? null : named ? clone(named.patch) : sung || !GMTable ? clone(rec.patch) : GMTable.patch(prog, { patches: o.patches, light: heavy && !hands }); p.sound = p.patch && (sung ? rec.name : p.patch.name);
    if (sung && !/sung$/.test(sound)) left.push(p.name + ' is low, so ' + rec.name.split(',')[0].toLowerCase() + ' plays it. The words are kept: choose "Baritone, sung" to hear them');
    p.joins = Marks ? Marks.asked(p.notes, p.patch) : [];
  }

  // ---- the bars, and where the first falls: an upbeat starts part way into a bar, so the bar lines fall where the song's do
  const bars = barsOf(scoreSrc), first = bars[0] || { len: 4, full: 4 }, up = bars.length > 1 && first.full > first.len + 1e-6 ? (first.full - first.len) * 4 : 0, pad = Math.abs(up - Math.round(up)) < 1e-6 ? Math.round(up) : 0;
  let endBeat = 0;
  for (const p of parts) for (const x of p.notes) endBeat = Math.max(endBeat, x.t + x.d);
  const ends = endBeat * 4 + pad, lines = new Set(bars.map((/** @type {any} */ b) => Math.round((b.t * 4 + pad) * 100) / 100)), ms = scoreSrc.meters.length ? scoreSrc.meters : [{ t: 0, num: 4, den: 4 }];
  let total = Math.max(16, Math.ceil(Math.max(ends - 0.05, Math.min((scoreSrc.end || 0) * 4 + pad, ends + 64) - 0.05) / 16) * 16);
  const whole = total; total = Math.min(total, 2e4 - 2e4 % 16); // (longer than any song can be: enough to know it)
  const main = ms.find((/** @type {any} */ m) => Math.abs(m.num * 4 / m.den - first.full) < 1e-6) || ms[0], barSteps = main.num * 16 / main.den;
  const sizes = ms.filter((/** @type {any} */ m, /** @type {number} */ i) => !(pad && i === 0 && m !== main)).map((/** @type {any} */ m) => m.num + '/' + m.den); if (new Set(sizes).size > 1) left.push('A song has one time signature: ' + main.num + '/' + main.den + ' is kept. The notes under ' + [...new Set(sizes)].filter(x => x !== main.num + '/' + main.den).join(', ') + ' are in their right places');
  if (new Set(scoreSrc.keys.map((/** @type {any} */ k) => k.fifths + '/' + !!k.minor)).size > 1) left.push('A song has one key, the first: ' + many(scoreSrc.keys.length - 1, 'key change') + ' left out. The notes are right');

  // ---- the windows, a section each. Into a song: its own sections, and more after them where the notes go on
  const divs = parts.map(p => divOf(p.notes, pad)), marks = new Map(); for (const m of scoreSrc.marks || []) { const q = Math.round(m.t * 4 + pad); const at = m.t < 1e-6 ? 0 : q; if (!marks.has(at)) marks.set(at, m.text); }
  let most = Math.min(256, ...divs.map(d => Math.floor(256 * DIVS[d] / 16) * 16)); if (total / most > 60 && most < 256) { divs.fill(1); most = 256; }
  const win = /** @type {{a:number, b:number, name:string, k:number}[]} */ ([]);
  if (into) {
    const d=root.S88SectionCut.divide(into,most);
    if (d.why) throw new Error(d.why);
    into=d.s;
    let c=0;
    into.sections.forEach((sec,k)=>{
      const a=c;
      c+=sec.bars*16;
      win.push({a,b:c,name:'',k});
    });
    if (total > c) { const more = cuts(new Set([...lines].map(q => q - c)), new Set([...marks.keys()].map(q => q - c)), total - c, barSteps, most); for (let i = 0; i + 1 < more.length; ++i) win.push({ a: c + more[i], b: c + more[i + 1], name: '', k: -1 }); } }
  else { let at = cuts(lines, new Set(marks.keys()), total, barSteps, most); if (at.length > 65 && marks.size) at = cuts(lines, new Set(), total, barSteps, most); if (at.length > 65) { left.push('A song has 64 scenes of 16 bars at most: ' + many(Math.round((whole - at[64]) / 16), 'bar') + ' at the end left out'); at.length = 65; total = at[64]; } for (let i = 0; i + 1 < at.length; ++i) win.push({ a: at[i], b: at[i + 1], name: '', k: -1 }); }
  const label = (/** @type {number} */ a, /** @type {number} */ b) => { const on = bars.map((/** @type {any} */ x, /** @type {number} */ i) => ({ i, a: x.t * 4 + pad, b: (x.t + x.len) * 4 + pad })).filter((/** @type {any} */ x) => x.b > a + 0.01 && x.a < b - 0.01), n0 = pad ? 0 : 1; return on.length ? 'BARS ' + (on[0].i + n0) + (on.length > 1 ? '-' + (on[on.length - 1].i + n0) : '') : 'END'; };
  for (const w of win) w.name = String(marks.get(w.a) || label(w.a, w.b)).slice(0, 24);
  const stray = [...marks.keys()].filter(q => q < total && !win.some(w => w.a === q)).length; if (stray && !into) left.push(many(stray, 'mark') + ' inside a section left out: a section starts on a line of four beats');

  // ---- the notes, in patterns; a pattern said once is used wherever it comes back
  const symbols = /** @type {any[]} */ ([]);
  let cut = 0, lost = 0; const pats = parts.map(() => /** @type {any[]} */ ([])), keysOf = parts.map(() => new Map()), grid = win.map(() => /** @type {number[]} */ ([]));
  parts.forEach((p, i) => {
    let D = DIVS[divs[i]]; const src = p.notes, moves = Object.entries(p.into ? {} : p.moves || {}).filter(([k, v]) => LANES.includes(k) && v.length > 1);
    const sets = p.drums ? (() => { const n = new Map(); for (const x of src) n.set(x.n, (n.get(x.n) || 0) + 1); return X.kitFor([...n].sort((a, b) => b[1] - a[1]).map(x => x[0]), ((o.kits.find(k => k.name === 'Standard kit, sampled') || o.kits[0]).kit[0]), p.program > 0 ? p.program : 0); })() : null; p.made = sets;
    if (sets && sets.joined.length) left.push(p.name + ': a kit has 16 pads, so ' + sets.joined.map((/** @type {number[]} */ [a, b]) => X.drumName(a) + ' plays on ' + X.drumName(b)).join(', '));
    let j = 0; win.forEach((w, k) => {
      const len = Math.round((w.b - w.a) / D), mine = []; while (j < src.length && src[j].t * 4 + pad < w.a - 1e-4) ++j;
      for (; j < src.length && src[j].t * 4 + pad < w.b - 1e-4; ++j) { const x = src[j], q = Math.max(0, (x.t * 4 + pad - w.a) / D), s = Math.min(len - 1, Math.max(0, Math.round(q))), off = r2((q - s) * 100), l = r4(x.d * 4 / D); if (l > 256) ++cut; const n = sets ? sets.at.get(x.n) : clamp(Math.round(x.n), 0, 127);
        const line = (/** @type {number[]} */ b, /** @type {number} */ lo) => { const at = Math.max(1, Math.ceil(b.length / 256)) * 2, z = []; for (let m = 0; m < b.length; m += at) z.push(r4(clamp(b[m] * 4 / D, 0, 1023)), r2(clamp(b[m + 1], lo, 127))); return z.slice(0, 256); }, e = { ...(x.b && x.b.length ? { b: line(x.b, -96) } : {}), ...(x.p && x.p.length ? { p: line(x.p, 0) } : {}) };
        if (x.barIndex != null) {
          const at = { t: i, bar: x.barIndex, step: s };
          const add = (/** @type {string} */ kind, /** @type {any} */ value, pitch = true) => {
            if (value) symbols.push({ ...at, kind, value, ...(pitch ? { n } : {}) });
          };
          add('dy', x.dynamics?.[0], false);
          add('wedge', x.wedge?.type, false);
          add('slur', x.slur?.[0]?.type);
          for (const art of x.articulations || []) add('art', art);
          for (const orn of x.ornaments || []) add('orn', orn);
        }
        mine.push({ s, n, l: clamp(l, 0.01, 256), v: clamp(Math.round(x.v), 1, 127), ...(off ? { o: off } : {}), ...(x.voice > 1 && x.voice <= 4 ? { vc: x.voice } : {}), ...(x.sp != null ? (x.sp ? { sp: clamp(Math.round(typeof x.sp === 'object' ? x.sp.alter : x.sp), -2, 2) } : {}) : x.spell?.alter ? { sp: clamp(Math.round(x.spell.alter), -2, 2) } : {}), ...(Array.isArray(x.tup) && x.tup.length >= 2 ? { tup: x.tup.slice(0, 3).map((/** @type {number} */ v) => clamp(Math.round(v), 1, 16)) } : x.tuplet && x.tuplet.actual > 1 ? { tup: [clamp(Math.round(x.tuplet.actual), 1, 16), clamp(Math.round(x.tuplet.normal || 2), 1, 16)] } : {}), ...(p.joins[j] ? { j: p.joins[j] } : {}), ...(x.fi ? { fi: x.fi } : {}), ...(x.w ? { w: String(x.w).slice(0, 24) } : {}), ...(Object.keys(e).length ? { x: e } : {}) }); }
      if (mine.length > 4096) { lost += mine.length - 4096; mine.length = 4096; }
      if (sets) { const seen = new Set(); for (let m = mine.length - 1; m >= 0; --m) { const id = mine[m].s + '/' + mine[m].n + '/' + (mine[m].o || 0); if (seen.has(id)) mine.splice(m, 1); else seen.add(id); } }
      if (!mine.length) { grid[k][i] = -1; return; }
      const lanes = moves.flatMap(([dst, v]) => { const vals = Array.from({ length: len }, (_, s) => Math.round(clamp(valueAt(/** @type {number[][]} */ (v), (w.a + (s + 0.5) * D - pad) / 4), 0, 127))), start = dst === 'LEVEL' ? p.level : dst === 'PAN' ? p.pan : null; return start != null && vals.every(z => z === start) ? [] : [{ dst, vals, play: 'LOOP', on: 1 }]; });
      const pat = lanes.length ? { len, notes: mine } : shortest(mine, len, barSteps / D), id = JSON.stringify([pat.len, pat.notes, lanes]);
      if (!keysOf[i].has(id)) { keysOf[i].set(id, pats[i].length); pats[i].push({ name: w.name.replace(/^BARS /, ''), ...pat, ...(lanes.length ? { lanes } : {}) }); }
      grid[k][i] = keysOf[i].get(id); });
    if (pats[i].length > 64) { lost += pats[i].slice(64).reduce((a, q) => a + q.notes.length, 0); pats[i].length = 64; for (const g of grid) if (g[i] > 63) g[i] = -1; }
  });
  if (!pats.some(l => l.length)) throw new Error('Its notes start further on than a song can be long');
  if (cut) left.push(many(cut, 'note') + ' cut to 256 steps, the longest there is'); if (lost) left.push(many(lost, 'note') + ' left out: a sound has 64 patterns of 4096 notes at most');

  // ---- the tracks and their sounds
  const quiet = parts.length > 5 ? 72 : 80, seen = new Map(), report = { name: scoreSrc.name || '', bars: bars.length, sections: win.length, notes: 0, parts: /** @type {any[]} */ ([]), left };
  const tracks = parts.map((p, i) => {
    let name = String(p.name || (p.drums ? 'Drums' : GM[Math.max(0, p.program)].name)).trim().slice(0, 21); const n = (seen.get(name.toLowerCase()) || 0) + 1; seen.set(name.toLowerCase(), n); if (n > 1) name += ' ' + n;
    const level = p.level == null ? quiet : clamp(Math.round(p.level / 1.27), 0, 100);
    report.notes += p.notes.length; report.parts.push({ name, sound: p.drums ? many(p.made.kit.length, 'pad') : p.sound, notes: p.notes.length });
    const base = { name, color: COLORS[(i + (into ? into.tracks.length : 0)) % 8], follow: 'OFF', div: divs[i], patterns: pats[i] };
    const to = p.into ? parts.findIndex(q => q.id === p.into) : -1;
    if (to >= 0 && to !== i && !p.drums && !parts[to].into && !parts[to].drums) return { ...base, mode: 'POLY', playsInto: to };
    const c = { ...base, level, pan: p.pan == null ? 0 : clamp(Math.round((p.pan - 64) / 63 * 100), -100, 100), sends: [0, 1, 2].map(k => p.sends && p.sends[k] != null ? clamp(Math.round(p.sends[k] / 1.27), 0, 100) : k === 2 ? p.drums ? 8 : 20 : 0) };
    return p.drums ? { ...c, mode: 'DRUMS', kit: p.made.kit } : { ...c, mode: 'POLY', patch: p.patch };
  });
  if (told.doubled) report.left.push(many(told.doubled, 'doubled note') + ' played once');

  // ---- the tempo: on a sixteenth, 256 of them at most, the smallest changes dropped first
  const tempo = /** @type {{bar:number, bpm:number, to:string}[]} */ ([]); // (HOLD: the engine then has it to the sixteenth, and not to the bar)
  let odd = 0; for (const x of scoreSrc.tempos) { const bpm = r2((root.S88 || require('../../model.js')).bpmIn(x.bpm)); if (Math.abs(bpm - x.bpm) > 0.01) ++odd; const p = { bar: x.t < 1e-6 ? 0 : Math.round(x.t * 4 + pad) / 16, bpm, to: 'HOLD' }; if (p.bar * 16 >= total) continue; const l = tempo[tempo.length - 1]; if (l && l.bar === p.bar) tempo.pop(); const m = tempo[tempo.length - 1]; if (!m || m.bpm !== p.bpm) tempo.push(p); }
  const had = tempo.length; while (tempo.length > 256) { let k = 1, d = Infinity; for (let i = 1; i < tempo.length; ++i) { const e = Math.abs(tempo[i].bpm / tempo[i - 1].bpm - 1) * ((tempo[i + 1] || { bar: total / 16 }).bar - tempo[i].bar); if (e < d) { d = e; k = i; } } tempo.splice(k, 1); }
  if (had > 256) left.push('The tempo changes ' + had + ' times. A song has room for 256: the smallest are left out'); if (odd) left.push(many(odd, 'tempo') + ' brought to between ' + root.S88.BPM_MIN + ' and ' + root.S88.BPM_MAX + ' BPM');
  const bpm = tempo.length && tempo[0].bar === 0 ? tempo[0].bpm : 120, k0 = scoreSrc.keys[0], own = k0 ? X.keyOf(k0.fifths, k0.minor, k0.mode) : X.findKey(parts); if (!k0 && !into) left.push('The file names no key. ' + ['C', 'C sharp', 'D', 'E flat', 'E', 'F', 'F sharp', 'G', 'A flat', 'A', 'B flat', 'B'][own.key] + ' ' + own.scale.toLowerCase() + ' is a guess from its notes');

  /** what the score player goes by, for a page and not a performance: up to where the song ends */
  function playOf() {
    const lines = parts.map(p => ({ notes: p.drums ? [] : p.notes, solo: p.solo, swell: p.swell })); if (!lines.some(p => p.notes.length)) return null;
    const play = Marks.play(lines, { bars, doubles: scoreSrc.doubles }, (/** @type {number} */ t) => r2(Math.min(total, t * 4 + pad))), ph = play.phrases;
    while (ph.length > 4 && ph[ph.length - 4] >= total) ph.splice(ph.length - 4, 2);
    return play;
  }

  // ---- the scenes: a section heard before is the same scene
  const chord = { deg: X.minorish(own.scale) ? 'i' : 'I', q: X.minorish(own.scale) ? 'MIN' : 'MAJ', inv: 0, beats: 16 };
  if (!into) {
    const scenes = /** @type {any[]} */ ([]), sections = /** @type {any[]} */ ([]), at = new Map();
    win.forEach((w, k) => { const id = grid[k].join() + (marks.has(w.a) ? '/' + marks.get(w.a) : ''); if (!at.has(id)) { at.set(id, 's' + (scenes.length + 1)); scenes.push({ id: at.get(id), name: w.name, color: COLORS[scenes.length % 8], pats: grid[k], prog: 'p1' }); } sections.push({ scene: at.get(id), bars: (w.b - w.a) / 16 }); });
    const play = Marks && scoreSrc.printed ? playOf() : null;
    const song = root.S88SongSpl.build({ name: String(scoreSrc.name || 'Imported').slice(0, 24), bpm, key: own.key, scale: own.scale, meter: { num: clamp(main.num, 1, 32), den: [1, 2, 4, 8, 16].includes(main.den) ? main.den : 4 }, ...(tempo.length > 1 ? { tempo } : {}), ...(play ? { play } : {}), swing: scoreSrc.swing || 50, swingDiv: scoreSrc.swingDiv || 16,
      buses: [{name:"Delaylab", color:"TEAL", level:50, inserts:[{type: "DELAYLAB",
    p: [59.749375,40.5,85,0,0,67,0,0,0,100,15,18.75,100,50,0,50,12.5,100,50,0,50,18.75,100,50,0,50,25,100,50,0,50,31.25,100,50,0,50,37.5,100,50,0,50,43.75,100,50,0,50,50,100,50,0,50,56.25,100,50,0,50,62.5,100,50,0,50,68.75,100,50,0,50,75,100,50,0,50,81.25,100,50,0,50,87.5,100,50,0,50,93.75,100,50,0,50,100,100,50,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0],mix: 100,gain: 1.5}]}, {name:"Modlab", color:"SKY", level:60, inserts:[{type: "MODLAB",
    p: [57.679282,26,85,50,100,0,50,50,50,8.333333,0,24,52,50,67,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,0,0,20,50,50,33,45,0,0,100,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0],mix: 100,gain: 14.358}]}, {name:"Verblab", color:"PURPLE", level:65, inserts:[{type: "VERBLAB",
    p: [53.899217,41.5,12,100,18.181818,50,30,0,71.428571,0,64,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,0,42,42,47,100,88.37209,16,75,0,0,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,0,0,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0],mix: 100}]}], progs: [{ id: 'p1', name: 'HOME', chords: [chord], home: chord }], tracks, scenes, sections });
    const scMeta = /** @type {any} */ ({});
    if (scoreSrc.repeats?.length) scMeta.repeats = clone(scoreSrc.repeats);
    parts.forEach((p, i) => {
      const id = 't' + i;
      if (p.transpose) (scMeta.transpose ??= {})[id] = clone(p.transpose);
      if (p.clefs?.length) (scMeta.clefs ??= {})[id] = [{ ...p.clefs[0], staff: 1 }];
    });
    if (scoreSrc.jumps?.length) scMeta.jumps = clone(scoreSrc.jumps);
    if (scoreSrc.marks?.length || symbols.length)
      scMeta.marks = [...clone(scoreSrc.marks || []), ...symbols];
    const wRests = scoreSrc.writtenRests || scoreSrc.rests;
    if (wRests?.length) scMeta.rests = clone(wRests);
    if (scoreSrc.clefs && Object.keys(scoreSrc.clefs).length) scMeta.clefs = clone(scoreSrc.clefs);
    if (scoreSrc.writtenBars?.some((/** @type {any} */ b) => b.num || b.symbol || b.fifths != null || b.barlineRight || b.rehearsal || b.clefChanges?.length)) {
      scMeta.bars = scoreSrc.writtenBars.map((/** @type {any} */ b) => ({
        barIndex: b.barIndex, ...(b.num ? { num: b.num, den: b.den } : {}), ...(b.symbol ? { symbol: b.symbol } : {}),
        ...(b.fifths != null ? { fifths: b.fifths, minor: !!b.minor } : {}), ...(b.barlineRight ? { barlineRight: b.barlineRight } : {}),
        ...(b.rehearsal ? { rehearsal: b.rehearsal } : {}), ...(b.clefChanges?.length ? { clefChanges: clone(b.clefChanges) } : {}),
      }));
    }
    if (scoreSrc.playOrder?.length && (scMeta.repeats?.length || scMeta.jumps?.length)) {
      const wN = scoreSrc.writtenBars?.length || (scoreSrc.playOrder.reduce((/** @type {number} */ a, /** @type {number} */ b) => Math.max(a, b), 0) + 1);
      scMeta.playMap = X.resolveRepeats(wN, scMeta.repeats || [], scMeta.jumps || []);
    }
    if (Object.keys(scMeta).length) song.score = scMeta;
    X.balanceEnsemble(song);
    return { song, report };
  }
  // (a file's own reverb goes to the song's bus with one)
  const Q = root.S88SendsToBuses || require('./sends-to-buses.js'), hall = (into.buses || []).findIndex((/** @type {any} */ b) => Q.kindOf(b) === 'space');
  for (const t of tracks) if ('sends' in t) t.sends = Q.sent(t.sends, [-1, -1, hall], (into.buses || []).length);
  const song = clone(into), added = root.S88SongSpl.build({ name: 'x', buses: [], tracks }).tracks, T0 = song.tracks.length, free = () => { let n = song.scenes.length + 1; while (song.scenes.some((/** @type {any} */ x) => x.id === 's' + n)) ++n; return 's' + n; }, taken = new Map(), old = song.sections, sections = /** @type {any[]} */ ([]);
  for (const t of added) if (t.playsInto != null && t.playsInto >= 0) t.playsInto += T0;
  song.scenes.forEach((/** @type {Scene} */ x) => { x.pats = Array.from({ length: T0 }, (_, t) => x.pats[t] ?? -1).concat(added.map(() => -1)); });
  const fresh = new Set(song.scenes.map((/** @type {Scene} */ x) => x.id));
  win.forEach((w, k) => {
    const row = grid[k] || [];
    const from = w.k >= 0 ? old[w.k] : null, base = from ? from.scene : '', id = base + '/' + row.join(); let to = taken.get(id);
    if (!to) { if (from && fresh.has(base)) { to = base; fresh.delete(base); song.scenes.find((/** @type {Scene} */ x) => x.id === base).pats.splice(T0, added.length, ...row); }
      else { to = free(); const src = from ? clone(song.scenes.find((/** @type {Scene} */ x) => x.id === base)) : { name: w.name, color: COLORS[song.scenes.length % 8], pats: Array(T0).fill(-1), ...(song.progs && song.progs[0] ? { prog: song.progs[0].id } : {}) }; song.scenes.push({ ...src, id: to, pats: src.pats.slice(0, T0).concat(row) }); }
      taken.set(id, to); }
    sections.push({ ...from, scene: to, bars: (w.b - w.a) / 16, repeat: 1 });
  });
  if (song.scenes.length > 64) throw new Error('There is no room: with these parts the song would need ' + song.scenes.length + ' scenes, and 64 is the most');
  if (sections.length > 512) throw new Error('There is no room: the song would have more than 512 sections');
  song.sections = sections; song.tracks = song.tracks.concat(added);
  if (Math.abs(bpm - (into.bpm || 120)) > 0.5 || tempo.length > 1) left.push('This song’s own tempo is kept. The file’s is ' + bpm + ' BPM' + (tempo.length > 1 ? ', and changes' : ''));
  const done = S.readSong(song);
  void M; return { song: done, report: { ...report, name: into.name, added: added.length } };
};

// ======================================================================= ensemble headroom & stereo seating
/** Balance dense multi-voice scores: proportional headroom scaling, gentle semicircular stereo seating + stage depth,
 * cathedral VERBLAB staging for dense vocal ensembles, and an optional ring-out tail section.
 * Idempotent: leaves 1-4 voice scores and intentional panning/reverb untouched.
 * @param {Song} song @param {{ ringOut?: boolean }} [opts] */
X.balanceEnsemble = (song, opts = {}) => {
  if (!song || !Array.isArray(song.tracks) || !song.tracks.length) return song;
  const tracks = song.tracks;
  const isDrum = (/** @type {Track | undefined} */ tr) => tr && (tr.mode === 3 || String(tr.mode) === 'DRUMS');
  const isVocal = (/** @type {Track | undefined} */ tr) => {
    if (!tr || isDrum(tr)) return false;
    if (Array.isArray(tr.patch?.ops) && tr.patch.ops.some((/** @type {{type?:string,wave?:number}} */ o) => o && (o.type === 'VOICE' || (o.type === 'FORMANT' && o.wave === 4)))) return true;
    return /\b(choir|vocal|voice|soprano|alto|contralto|tenor|baritone)\b/i.test(String(tr.patch?.name || ''));
  };
  /** @type {number[]} */
  const sounding = [];
  for (let i = 0; i < tracks.length; ++i) {
    const tr = tracks[i];
    if (tr && (tr.playsInto ?? -1) < 0 && !tr.mute) sounding.push(i);
  }
  if (!sounding.length) return song;

  /** @type {Map<string, Scene>} */
  const sceneMap = new Map();
  for (const sc of song.scenes || []) if (sc && sc.id != null) sceneMap.set(sc.id, sc);
  /** @type {{ sc: Scene, steps: number }[]} */
  const scan = [];
  if (Array.isArray(song.sections) && song.sections.length) {
    /** @type {Map<string, number>} */
    const maxSteps = new Map();
    for (const sec of song.sections) {
      if (!sec || !sceneMap.has(sec.scene)) continue;
      const st = Math.max(0, Number(sec.bars) || 0) * 16;
      if (st > (maxSteps.get(sec.scene) ?? -1)) maxSteps.set(sec.scene, st);
    }
    for (const [id, steps] of maxSteps) {
      const sc = sceneMap.get(id);
      if (sc) scan.push({ sc, steps });
    }
  } else {
    for (const sc of song.scenes || []) if (sc) scan.push({ sc, steps: 0 });
  }

  const pitchSum = new Float64Array(tracks.length);
  const pitchCount = new Uint32Array(tracks.length);
  let peakEnergy = 0;
  let hasPanLane = false;

  for (let ti = 0; ti < tracks.length; ++ti) {
    const tr = tracks[ti];
    if (!tr || !Array.isArray(tr.patterns)) continue;
    for (const pat of tr.patterns) {
      if (pat && Array.isArray(pat.lanes) && pat.lanes.some((l) => l && l.dst === 'PAN')) {
        hasPanLane = true;
        break;
      }
    }
    if (hasPanLane) break;
  }

  for (const { sc, steps: rawSteps } of scan) {
    const pats = sc.pats;
    if (!Array.isArray(pats)) continue;
    let sceneSteps = rawSteps;
    if (!(sceneSteps > 0)) {
      for (let ti = 0; ti < tracks.length; ++ti) {
        const tr = tracks[ti];
        const pi = pats[ti] ?? -1;
        if (!tr || !(pi >= 0) || !Array.isArray(tr.patterns)) continue;
        const pat = tr.patterns[pi];
        if (!pat) continue;
        const D = DIVS[tr.div ?? 1] ?? 1;
        const len = (pat.len || 16) * D;
        if (len > sceneSteps) sceneSteps = len;
      }
    }
    if (!(sceneSteps > 0)) continue;

    /** @type {[number, number][]} */
    const ev = [];
    for (let ti = 0; ti < tracks.length; ++ti) {
      const tr = tracks[ti];
      if (!tr) continue;
      const dst = tr.playsInto != null && tr.playsInto >= 0 ? tr.playsInto : ti;
      const dstTr = tracks[dst];
      if (!dstTr || dstTr.mute) continue;
      const pi = pats[ti] ?? -1;
      if (!(pi >= 0) || !Array.isArray(tr.patterns)) continue;
      const pat = tr.patterns[pi];
      if (!pat || !Array.isArray(pat.notes) || !pat.notes.length) continue;
      const D = DIVS[tr.div ?? 1] ?? 1;
      const patLen = (pat.len || 16) * D;
      if (!(patLen > 0)) continue;
      const drum = isDrum(dstTr);
      const tail = drum ? 0 : 1;
      const trLvl = clamp(dstTr.level ?? 80, 0, 200) / 80;
      const trW = trLvl * trLvl * (drum ? 0.25 : 1);
      if (!(trW > 0)) continue;
      for (let rep = 0; rep * patLen < sceneSteps - 1e-6; ++rep) {
        const base = rep * patLen;
        for (const nt of pat.notes) {
          const t0 = base + (nt.s || 0) * D;
          if (t0 >= sceneSteps - 1e-6) continue;
          const t1 = Math.min(sceneSteps, t0 + Math.max(0.25, (nt.l || 1) * D) + tail);
          const vNorm = clamp(nt.v ?? 80, 1, 127) / 80;
          const w = trW * vNorm * vNorm;
          ev.push([t0, w], [t1, -w]);
          if (rep === 0 && !drum && typeof nt.n === 'number') {
            pitchSum[dst] = (pitchSum[dst] || 0) + nt.n;
            pitchCount[dst] = (pitchCount[dst] || 0) + 1;
          }
        }
      }
    }
    if (!ev.length) continue;
    ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    let cur = 0;
    for (const [,weight] of ev) {
      cur += weight;
      if (cur > peakEnergy) peakEnergy = cur;
    }
  }

  // Headroom scaling: leave 1-4 voice scores untouched; scale dense ensembles down proportionally.
  const peakAmp = Math.sqrt(Math.max(0, peakEnergy));
  if (peakAmp > 2.2) {
    const scale = 2.0 / peakAmp;
    for (const ti of sounding) {
      const tr = tracks[ti];
      if (!tr) continue;
      tr.level = clamp(Math.round((tr.level ?? 80) * scale), 10, 100);
      if (Array.isArray(tr.patterns)) {
        for (const pat of tr.patterns) {
          if (!pat || !Array.isArray(pat.lanes)) continue;
          for (const lane of pat.lanes) {
            if (lane && lane.dst === 'LEVEL' && Array.isArray(lane.vals)) {
              for (let k = 0; k < lane.vals.length; ++k) {
                lane.vals[k] = clamp(Math.round((lane.vals[k] ?? 0) * scale), 0, 127);
              }
            }
          }
        }
      }
    }
  }

  // Gentle semicircular stereo seating & depth only when every sounding track is dead-center with no PAN automation.
  const melodic = sounding.filter(ti => !isDrum(tracks[ti]));
  if (melodic.length >= 3 && !hasPanLane && sounding.every(ti => Math.round(tracks[ti]?.pan || 0) === 0)) {
    const maxPan = Math.min(68, 22 + melodic.length * 4);
    for (const [k,ti] of melodic.entries()) {
      const tr=tracks[ti];
      if (!tr) continue;
      const pos = melodic.length > 1 ? -1 + 2 * k / (melodic.length - 1) : 0;
      let pan = Math.round(pos * maxPan);
      if ((pitchCount[ti] || 0) > 0 && (pitchSum[ti] || 0) / (pitchCount[ti] || 1) < 48) {
        pan = Math.round(pan * 0.45);
      }
      tr.pan = clamp(pan, -100, 100);
      if (tr.depth == null) {
        tr.depth = Math.round(22 + (1 - pos * pos) * 26);
      }
    }
  }

  // Lush Cathedral VERBLAB staging & depth-graded sends for dense vocal/choral scores.
  const buses = Array.isArray(song.buses) ? song.buses : [];
  const spaceIdx = buses.findIndex((b) => b && Array.isArray(b.inserts) && b.inserts.some((ins) => ins && ins.type === 'VERBLAB'));
  const bus=buses[spaceIdx];
  const vb = bus?.inserts?.find((ins) => ins && ins.type === 'VERBLAB');
  const vocalCount = melodic.filter(ti => isVocal(tracks[ti])).length;
  if (bus && vb && melodic.length >= 4 && vocalCount * 2 >= melodic.length) {
    if (Array.isArray(vb.p) && vb.p.length >= 53 && (vb.p[1] ?? 0) < 55) {
      vb.p[0] = 65.470899;
      vb.p[1] = 76;
      vb.p[2] = 38;
      vb.p[6] = 36;
      vb.p[52] = 96;
      bus.level = Math.max(bus.level ?? 65, 78);
    }
    const flatLowSend = melodic.every(ti => (tracks[ti]?.sends?.[spaceIdx] || 0) <= 22);
    if (flatLowSend) {
      for (const [k,ti] of melodic.entries()) {
        const tr = tracks[ti];
        if (!tr) continue;
        const pos = melodic.length > 1 ? -1 + 2 * k / (melodic.length - 1) : 0;
        const sends = Array.isArray(tr.sends) ? tr.sends.slice() : [];
        while (sends.length <= spaceIdx) sends.push(0);
        sends[spaceIdx] = Math.round(32 + (1 - pos * pos) * 12);
        tr.sends = sends;
      }
    }
  }

  // Optional ring-out tail section so the final chord's hall reverb decays naturally.
  if (opts && opts.ringOut && spaceIdx >= 0 && vb && Array.isArray(vb.p) && (vb.p[1] ?? 0) >= 55
      && Array.isArray(song.sections) && song.sections.length > 0
      && Array.isArray(song.scenes) && song.scenes.length < 64 && song.sections.length < 512) {
    const lastSec = song.sections[song.sections.length - 1];
    const lastSc = lastSec && sceneMap.get(lastSec.scene);
    const lastSecSteps = lastSec ? Math.max(1, Number(lastSec.bars) || 1) * 16 : 0;
    if (lastSc && Array.isArray(lastSc.pats) && lastSecSteps > 0) {
      let lastEndStep = 0;
      for (let ti = 0; ti < tracks.length; ++ti) {
        const tr = tracks[ti];
        const pi = lastSc.pats[ti] ?? -1;
        if (!tr || !(pi >= 0) || !Array.isArray(tr.patterns)) continue;
        const pat = tr.patterns[pi];
        if (!pat || !Array.isArray(pat.notes) || !pat.notes.length) continue;
        const D = DIVS[tr.div ?? 1] ?? 1;
        const patLen = (pat.len || 16) * D;
        if (!(patLen > 0)) continue;
        for (let rep = 0; rep * patLen < lastSecSteps - 1e-6; ++rep) {
          const base = rep * patLen;
          for (const nt of pat.notes) {
            const t0 = base + (nt.s || 0) * D;
            if (t0 >= lastSecSteps - 1e-6) continue;
            const t1 = Math.min(lastSecSteps, t0 + Math.max(0.25, (nt.l || 1) * D));
            if (t1 > lastEndStep) lastEndStep = t1;
          }
        }
      }
      if (lastEndStep > 0 && lastSecSteps - lastEndStep < 16) {
        let tailId = 's_tail';
        let n = 2;
        while (song.scenes.some((x) => x && x.id === tailId)) tailId = 's_tail' + (n++);
        const tailBars = clamp(Math.ceil((song.bpm || 120) / 30), 2, 4);
        song.scenes.push({ id: tailId, name: 'REVERB TAIL', color: 'PURPLE', pats: tracks.map(() => -1), prog: song.progs?.[0]?.id || 'p1' });
        song.sections.push({ scene: tailId, bars: tailBars, repeat: 1 });
      }
    }
  }

  return song;
};

// ======================================================================= repeats & playback mapping
/** Resolve written repeats, volta endings, and D.C./D.S./Coda/Fine jumps into linear playOrder.
 * @param {number | any[]} writtenBars @param {any[]} [repeats] @param {any[]} [jumps] */
X.resolveRepeats = (writtenBars, repeats = [], jumps = []) => {
  const N = Array.isArray(writtenBars) ? writtenBars.length : Math.max(0, writtenBars | 0);
  if (!N) return { playOrder: [], barToPlayed: [], playedToBar: [], writtenBars: 0 };
  const marks = Array.from({ length: N }, () => ({
    forward: false, backward: 0, ending: /** @type {number[] | null} */ (null),
    segno: false, coda: false, dacapo: false, dalsegno: false, tocoda: false, fine: false,
    dcTarget: 0, dsTarget: -1, codaTarget: -1, afterRepeat: true,
  }));
  for (const r of (repeats || []).slice().sort((a, b) => (a.fromBar || 0) - (b.fromBar || 0) || (a.toBar || 0) - (b.toBar || 0))) {
    if (!r) continue;
    const a = clamp(r.fromBar | 0, 0, N - 1), b = clamp(r.toBar | 0, a, N - 1);
    const ends = Array.isArray(r.endings) ? r.endings : [];
    const maxPass = Math.max(2, r.times || 2, ...ends.flatMap((/** @type {any} */ e) => e?.passes || []));
    marks[a].forward = true;
    let placedBack = false;
    for (const e of ends) {
      if (!e) continue;
      const ea = clamp(e.fromBar | 0, 0, N - 1), eb = clamp(e.toBar | 0, ea, N - 1);
      const passes = Array.isArray(e.passes) && e.passes.length ? e.passes.map(Number).filter((/** @type {number} */ p) => p >= 1) : [1];
      for (let k = ea; k <= eb; ++k) marks[k].ending = passes;
      if (!passes.includes(maxPass) && b >= eb) { marks[eb].backward = Math.max(marks[eb].backward, clamp(r.times || maxPass, 2, 64)); placedBack = true; }
    }
    if (!placedBack) marks[b].backward = Math.max(marks[b].backward, clamp(r.times || maxPass, 2, 64));
  }
  for (const j of jumps || []) {
    if (!j || !j.kind) continue;
    const b = clamp(j.bar | 0, 0, N - 1), m = marks[b];
    if (j.kind in m) /** @type {any} */ (m)[j.kind] = true;
    if (j.kind === 'dacapo' && j.targetBar >= 0) m.dcTarget = clamp(j.targetBar | 0, 0, N - 1);
    if (j.kind === 'dalsegno' && j.targetBar >= 0) m.dsTarget = clamp(j.targetBar | 0, 0, N - 1);
    if (j.kind === 'tocoda' && j.targetBar >= 0) m.codaTarget = clamp(j.targetBar | 0, 0, N - 1);
    if (j.afterRepeat === 0) m.afterRepeat = false;
  }
  const order = /** @type {number[]} */ ([]);
  let i = 0, from = 0, pass = 1, back = false, allowRepeatAfterJump = false, was = -1;
  const most = (/** @type {number} */ k) => { let a = k, m = 0; while (a > 0 && marks[a - 1].ending) --a; for (; a < N && marks[a].ending; ++a) m = Math.max(m, ...(marks[a].ending || [0])); return m; };
  while (i < N) {
    if (order.length >= 5000) break;
    const m = marks[i];
    if (m.forward && i !== from) { from = i; pass = 1; }
    if (m.ending && !m.ending.includes(back ? most(i) : pass)) { was = i++; continue; }
    if (!m.ending && i && marks[i - 1].ending && was === i - 1 && pass > 1) { pass = 1; from = i; }
    order.push(i); was = i;
    if (m.backward && (!back || allowRepeatAfterJump)) {
      const times = m.ending ? Math.max(2, most(i), m.backward) : m.backward;
      if (pass < times) { ++pass; i = from; continue; }
      if (!(marks[i + 1] && marks[i + 1].ending)) { pass = 1; from = i + 1; }
    }
    if (back && m.fine) break;
    if (back && m.tocoda) { const c = m.codaTarget >= 0 ? m.codaTarget : marks.findIndex((x, k) => x.coda && k > i); if (c >= 0) { i = c; continue; } }
    if (!back && (m.dacapo || m.dalsegno)) {
      back = true; allowRepeatAfterJump = !m.afterRepeat; pass = 1;
      const tgt = m.dacapo ? (m.dcTarget || 0) : (m.dsTarget >= 0 ? m.dsTarget : Math.max(0, marks.findIndex(x => x.segno)));
      from = tgt;
      i = tgt;
      continue;
    }
    ++i;
  }
  const playOrder = order.length ? order : Array.from({ length: N }, (_, k) => k);
  const barToPlayed = Array.from({ length: N }, () => /** @type {number[]} */ ([]));
  playOrder.forEach((w, p) => { if (barToPlayed[w]) barToPlayed[w].push(p); });
  return { playOrder, barToPlayed, playedToBar: playOrder.slice(), writtenBars: N };
};

// A bar owns attacks by their grid step. The offset changes when they
// sound, never which bar a click or a repeat addresses.
function measures(song,meta) {
  // Resolve sparse changes on the written ruler, before any repeat
  // is unfolded. A return can restore the opening key and metre.
  const changes=new Map(), bars=[], m=song.meter||{}, scale=song.scale||'MAJOR';
  (meta.bars||[]).forEach((b,i)=>{ if (b) changes.set(b.barIndex??i,b); });
  const base={num:m.unmetered?4:m.num||4,den:m.unmetered?4:m.den||4,
    fifths:X.fifthsOf(song.key||0,scale),minor:X.minorish(scale)};
  return i=>{
    while (bars.length<=i) {
      const b=changes.get(bars.length), last=bars.at(-1), prev=last?.attrs||base;
      const valid=b?.num>=1 && b.num<=32 && [1,2,4,8,16].includes(b.den);
      const attrs={...b,num:valid?b.num:prev.num,den:valid?b.den:prev.den,
        fifths:b?.fifths??prev.fifths,minor:b?.minor??prev.minor};
      bars.push({start:last?last.start+last.len:0,len:attrs.num*16/attrs.den,attrs});
    }
    return bars[i];
  };
}
const maps=new WeakMap();
X.timeline = (song,heard=undefined,grown=root.S88SubTypes?.bySection(song)) => {
  const cached=maps.get(song);
  if (cached && cached.grown===grown) return cached;
  let meta=song.score||{}, measure=measures(song,meta);
  let end=0;
  const sections=(song.sections||[]).map((sec,k)=>{
    const a=end;
    end+=sec.bars*16*(sec.repeat||1);
    return {a,b:end,k,sec,sc:song.scenes.find(x=>x.id===sec.scene)};
  });
  const compact=[];
  let count=0, written=0;
  if (!meta.playMap) {
    for (const {sec} of sections) {
      const fromBar=count, limit=written+sec.bars*16;
      while (written<limit) written+=measure(count++).len;
      if (written!==limit) { count=0; compact.length=0; break; }
      if (sec.repeat>1) compact.push({fromBar,toBar:count-1,times:sec.repeat});
    }
    if (!count) while (measure(count).start<end) ++count;
  }
  // Compact arrangement repeats are finite by construction. They
  // need no navigation loop guard, even at 256 bars by 64 passes.
  let pm=meta.playMap;
  // Older scores can keep the repeat signs without the derived map.
  // Accept them only if unfolding accounts for the actual arrangement.
  if (!pm && meta.repeats?.length && !meta.jumps?.length) {
    const n=Math.max(...meta.repeats.flatMap(r=>[r.toBar,...(r.endings||[]).map(e=>e.toBar)]))+1;
    if (n>0 && n<=count) {
      const prefix=X.resolveRepeats(n,meta.repeats);
      let size=prefix.playOrder.reduce((sum,w)=>sum+measure(w).len,0), bars=n;
      while (size<end && bars<count) size+=measure(bars++).len;
      if (size===end) pm=X.resolveRepeats(bars,meta.repeats);
    }
  }
  const explicit=!!pm;
  if (!pm) {
    const playOrder=[], writtenBars=Math.max(1,count);
    const barToPlayed=Array.from({length:writtenBars},()=>[]);
    const runs=new Map(compact.map(r=>[r.fromBar,r]));
    for (let w=0;w<writtenBars;) {
      const r=runs.get(w), last=r?.toBar??w;
      for (let i=0;i<(r?.times||1);++i) for (let j=w;j<=last;++j) {
        barToPlayed[j].push(playOrder.length);
        playOrder.push(j);
      }
      w=last+1;
    }
    pm={playOrder,barToPlayed,playedToBar:playOrder,writtenBars};
  }
  let total=0;
  const starts=pm.playOrder.map(w=>{
    const a=total;
    total+=measure(w).len;
    return a;
  });
  // Most repeats are whole cycles of the same pattern under exactly
  // the same harmony. Compare attacks only when those cycles differ.
  function sectionAt(at) {
    let lo=0,hi=sections.length;
    while (lo<hi) { const mid=(lo+hi)>>1; if (sections[mid].b<=at+1e-6) lo=mid+1; else hi=mid; }
    return lo;
  }
  const H=root.S88Heard, L=root.S88Lock || require('./lock.js');
  const spans=heard ?? H?.table(song);
  /** @param {number} a @param {number} b @param {number} len */
  function harmony(a,b,len) {
    if (!spans) return true;
    for (let i=0;i<len;) {
      const x=L.spanAt(spans,a+i), y=L.spanAt(spans,b+i);
      if (x.id!==y.id) return false;
      const next=Math.min(x.to-a,y.to-b);
      if (next<=i) return false;
      i=next;
    }
    return true;
  }
  function signature(t,at,len) {
    const list=[];
    for (let k=sectionAt(at);k<sections.length && sections[k].a<at+len;k++) {
      strikes(t,k,at,at+len,(n,step,i,pos,j,pitch)=>{
        list.push([r4(pos-at),pitch,n.l,n.v,n.vc||1,n.w]);
      });
    }
    return JSON.stringify(list.sort());
  }
  const cycles=new Map();
  function different(w) {
    const passes=pm.barToPlayed[w];
    if (!passes || passes.length<2) return false;
    const a=starts[passes[0]], len=measure(w).len, r=sections[sectionAt(a)];
    for (let j=1;j<passes.length;j++) {
      const b=starts[passes[j]];
      if (r && b+len<=r.b && r.sc && !grown?.some(row=>row?.[r.k])) {
        let periods=cycles.get(r.sc);
        if (!periods) {
          periods=new Set();
          song.tracks.forEach((tr,t)=>{
            const pat=tr.patterns?.[r.sc.pats[t]], div=DIVS[tr.div??1]||1;
            if (pat) for (const size of [pat.len,...(pat.padSteps||[])]) if (size) periods.add(size*div);
            if (pat) for (const n of pat.notes) if (L.every(n)>1)
              periods.add((pat.padSteps?.[n.n]||pat.len)*div*L.every(n));
          });
          cycles.set(r.sc,periods);
        }
        let aligned=true;
        for (const size of periods) if (Math.abs((b-a)/size-Math.round((b-a)/size))>1e-6) aligned=false;
        if (aligned && !(a%16) && !(b%16) && !(len%16) && harmony(a,b,len)) continue;
      }
      if (song.tracks.some((tr,t)=>tr.mode!==4 && signature(t,a,len)!==signature(t,b,len))) return true;
    }
    return false;
  }
  let repeats=explicit ? meta.repeats||[] : compact, expanded=null;
  if (pm.playOrder.length>pm.writtenBars) {
    const changed=new Set();
    for (let w=0;w<pm.writtenBars;w++) if (different(w)) changed.add(w);
    if (changed.size) {
      // Open the containing repeat as a unit. Keep disjoint repeats
      // and their endings. A jump can revisit any part of the score.
      const open=new Set(changed);
      for (const r of repeats) {
        const end=Math.max(r.toBar,...(r.endings||[]).map(e=>e.toBar));
        for (let w=r.fromBar;w<=end;w++) if (changed.has(w)) {
          for (let v=r.fromBar;v<=end;v++) open.add(v);
          break;
        }
      }
      const sources=[], first=new Map(), barToPlayed=[];
      const playOrder=pm.playOrder.map((w,i)=>{
        if (open.has(w)||meta.jumps?.length||!first.has(w)) {
          first.set(w,sources.length); sources.push(w); barToPlayed.push([]);
        }
        const v=first.get(w);
        barToPlayed[v].push(i);
        return v;
      });
      const move=r=>({...r,fromBar:first.get(r.fromBar),toBar:first.get(r.toBar)});
      repeats=meta.jumps?.length ? [] : repeats.filter(r=>!open.has(r.fromBar)).map(r=>({
        ...move(r),...r.endings && {endings:r.endings.map(move)}
      }));
      pm={playOrder,playedToBar:playOrder,barToPlayed,writtenBars:sources.length};
      meta={...meta,playMap:pm,repeats,jumps:[]};
      for (const name of ['marks','rests']) if (meta[name]?.length) {
        const list=meta[name], byBar=new Map();
        for (const x of list) {
          if (!byBar.has(x.bar)) byBar.set(x.bar,[]);
          byBar.get(x.bar).push(x);
        }
        meta[name]=list.filter(x=>x.bar==null).concat(sources.flatMap((w,bar)=>
          (byBar.get(w)||[]).map(x=>({...x,bar}))));
      }
      if (meta.bars?.length) {
        meta.bars=sources.map((w,barIndex)=>({...measure(w).attrs,barIndex}));
        measure=measures(song,meta);
      }
      expanded=meta;
    }
  }
  const bar=w=>{
    const {start,len}=measure(w);
    const passes=(pm.barToPlayed[w]||[]).map(i=>starts[i]);
    const at=passes[0]??(total+start-measure(pm.writtenBars).start);
    return {start,len,passes,at};
  };
  function locate(t,step) {
    const r=step>=-1e-6 && sections[sectionAt(step)];
    if (!r) return null;
    const tr=song.tracks[t], div=DIVS[tr.div??1]||1;
    const p=r.sc?.pats[t]??-1, pat=tr.patterns[p];
    const local=(step-(tr.clock==='FREE'?0:r.a))/div;
    return {...r,p,pat,div,localStep:pat?local%pat.len:local};
  }
  // Drawing and editing visit exactly the same turns, including
  // shorter drum rows and a FREE clock already partway around.
  function attacks(t,k,a,b,made,put) {
    const r=sections[k], tr=song.tracks[t];
    const p=r.sc?.pats[t]??-1, pat=tr.patterns?.[p], div=DIVS[tr.div??1]||1;
    if (!pat) return;
    L.attacks(tr,pat,div,r.a,Math.max(a,r.a),Math.min(b,r.b),made,
      (n,step,i)=>put(n,step,i,p,div),song);
  }
  // Generated notes sound alongside the stored keys but have no editable index.
  function strikes(t,k,a,b,put) {
    const made=grown?.[t]?.[k], tr=song.tracks[t], r=sections[k];
    if (!r.sc || !tr.patterns?.[r.sc.pats[t]]) return;
    if (spans && L.follows(tr))
      return L.play(song,tr,t,r,Math.max(a,r.a),Math.min(b,r.b),made,spans,put);
    attacks(t,k,a,b,made,(n,step,i,p,div)=>{
      L.strikes(n,step,div,(at,j)=>put(n,step,i,at,j,n.n));
    });
  }
  function hits(t,w) {
    const {at,len}=bar(w), out=[];
    for (let k=sectionAt(at);k<sections.length && sections[k].a<at+len;k++)
      attacks(t,k,at,at+len,null,(n,step,i,p,div)=>
        out.push({t,p,i,n,step,bar:w,div,k}));
    return out;
  }
  const map={sections,pm,bar,measure,locate,hits,attacks,strikes,grown,total,starts,
    sectionAt,expanded,repeats,spans,count:pm.writtenBars};
  maps.set(song,map);
  return map;
};

// Marks use local pattern steps. Resolve their old attacks before
// changing the phase or length of a pattern window.
X.remapMarks = (song,after,score,sources) => {
  if (score.marks?.length) {
    const old=X.timeline(song), next=X.timeline({...after,score});
    score.marks=score.marks.map(m=>{
      if (m.bar==null || m.step==null || !song.tracks[m.t]) return m;
      const w=sources?.[m.bar]??m.bar;
      const hit=old.hits(m.t,w).find(h=>h.n.s===m.step && (m.n==null || h.n.n===m.n));
      if (!hit) return m;
      const at=next.bar(m.bar).at+hit.step-old.bar(w).at;
      const loc=next.locate(m.t,at);
      return loc?{...m,step:Math.round(loc.localStep)}:m;
    });
  }
};

// Compile a splice once. Notes, controls, words and ink use the same
// source intervals as score-follow. Reuse intact sections and scenes.
X.syncRepeats = (song,opts={}) => {
  const O=root.S88Ops, E=root.S88Edits, K=root.S88Chalk;
  const old=X.timeline(song), meta=opts.nextScore||old.expanded||song.score||{};
  const Cut=root.S88SectionCut;
  // Carry effective program changes over a deleted section, or back
  // to the beginning of a repeated run. Do not retrigger at each cut.
  let state=song.tracks.map(()=>0), playing=state;
  const sounds=old.sections.map(({sec})=>{
    if (sec.pc) state=state.map((v,t)=>sec.pc[t]>=0?sec.pc[t]:v);
    return state;
  });
  const repeats=opts.repeats??old.repeats, jumps=opts.jumps??meta.jumps??[];
  const N=opts.writtenBars??old.count, pm=X.resolveRepeats(N,repeats,jumps);
  const measure=measures(opts.nextSong||song,meta), runs=[], used=new Map();
  let total=0;
  function push(r,a,len,blank=false) {
    const last=runs.at(-1);
    if (last && blank===last.blank && r===last.r && last.a+last.len===a) last.len+=len;
    else runs.push({r,a,len,blank,start:total});
    total+=len;
  }
  for (const w of pm.playOrder) {
    const i=opts.sources?.[w]??w;
    let left=measure(w).len;

    if (i>=0) {
      const src=old.bar(i), pass=used.get(i)||0;
      used.set(i,pass+1);
      let at=src.passes[pass]??src.at;
      const stop=at+src.len;
      // Never borrow from the following measure when a bar grows,
      // or silently discard attacks when a repeated bar gets shorter.
      if (left<src.len) {
        for (let k=old.sectionAt(at+left);old.sections[k]?.a<stop;++k) {
          let occupied=false;
          for (let t=0;t<song.tracks.length;++t)
            old.attacks(t,k,at+left,stop,null,()=>{ occupied=true; });
          if (occupied) return {ok:false,why:'The shorter measure would cut notes from bar '+(i+1)+'.'};
        }
      }
      for (let k=old.sectionAt(at);left && at<stop && k<old.sections.length;++k) {
        const r=old.sections[k];
        const n=Math.min(left,r.b-at,stop-at);
        push(r,at,n);
        at+=n; left-=n;
        if (left && at===stop) { push(r,at,left,true); left=0; }
      }
    }
    if (left) {
      const next=i<0 ? opts.sources.slice(w+1).find(x=>x>=0) : null;
      const at=next==null?old.total:old.bar(next).at;
      push(old.sections[old.sectionAt(at)]||old.sections.at(-1),at,left,true);
    }
  }
  if (pm.barToPlayed.some(l=>!l.length))
    return {ok:false,why:'A bar is never played'};
  const score={...meta,repeats,jumps,playMap:pm};
  if (!repeats.length) delete score.repeats;
  if (!jumps.length) delete score.jumps;
  if (!repeats.length && !jumps.length && !(total%16)) delete score.playMap;
  if (total%16) {
    const last=runs.at(-1);
    push(last.r,last.a+last.len,16-total%16,true);
  }
  const d=root.S88Piece.draft(opts.nextSong||song), sections=[], pieces=[];
  const fail={ok:false,why:'No room for these bars'};
  if (total>512*256*16) return fail;
  const limit=16*Math.floor(16*Math.min(1,...song.tracks.map(tr=>DIVS[tr.div??1]||1)));
  for (let start=0,i=0;start<total;) {
    const first=runs[i], r=first.r, src=r?.sc;
    const whole=r && !first.blank && first.start===start && first.a===r.a && first.len===r.b-r.a;
    const same=whole && song.tracks.every((tr,t)=>{
      const pat=tr.patterns[src.pats[t]];
      if (!pat || tr.clock!=='FREE' || start===r.a) return true;
      const shift=(start-r.a)/(DIVS[tr.div??1]||1);
      return shift%K.periodOf(pat)===0;
    });
    let end=start;
    const list=[];
    do {
      const run=runs[i], n=Math.min(run.start+run.len-end,
        same?first.len:limit-(end-start));
      const a=run.a+end-run.start;
      list.push({...run,a,len:n,dst:end-start});
      end+=n;
      if (end===run.start+run.len) ++i;
    } while (end%16);
    const bars=(end-start)/16;
    pieces.push(list.map(q=>q.r && !q.blank?{a:q.a,len:q.len}:{a:0,len:q.len,blank:true}));
    const source=list.find(q=>q.r && !q.blank)?.r, scene=source?.sc, pats=[];
    let sec=source?.sec;
    if (!same) {
      const real=list.filter(q=>q.r && !q.blank);
      const settings=({sc})=>{
        const {name,color,id,pats,prog,made,...sound}=sc;
        return sound;
      };
      if (real.some(q=>q.r!==source && (!O.equal(settings(source),settings(q.r)) ||
          !O.equal(sounds[source.k],sounds[q.r.k]))))
        return {ok:false,why:'Different settings in one section'};
      sec={};
      for (const q of real) {
        const cut=Cut.part(q.r.sec,(q.a-q.r.a)/4,q.len/4);
        if (cut.why || !cut.sec) return {ok:false,why:cut.why||'Invalid section cut'};
        if (q===real[0]) sec=cut.sec;
        const tx=cut.sec.transition;
        if (tx && (q.dst || q.len!==end-start)) {
          if (q!==real[0] && sec.transition) return {ok:false,why:'Two transitions would occupy one section.'};
          sec.transition={...tx,beat:q.dst/4+(Cut.turning({...cut.sec,bars:q.len/16,repeat:1})?.from??0)};
        }
      }
      const harmony=Cut.progression(d,list.map(q=>({
        sc:q.r?.sc||song.scenes[0],at:(q.a-(q.r?.a||0))/4,size:q.len/4
      })));
      if (harmony.why) return {ok:false,why:harmony.why};
      for (const [t,tr] of song.tracks.entries()) {
        const div=DIVS[tr.div??1]||1, free=tr.clock==='FREE';
        const spans=list.map(({r,a,len,dst,blank})=>({
          pat:!blank && r && tr.patterns[r.sc.pats[t]], at:r?(a-(free?0:r.a))/div:0,
          size:len/div,dst:dst/div,song,t,k:r?.k
        }));
        if (!spans.some(q=>q.pat)) { pats.push(-1); continue; }
        const phase=free?start/div:0;
        const first=spans[0];
        if (spans.length===1 && (first.at-phase)%K.periodOf(first.pat)===0) {
          pats.push(scene.pats[t]);
          continue;
        }
        const size=(end-start)/div;
        if (spans.some(q=>!Number.isInteger(q.size))) return fail;
        const pat=K.material(tr,size,spans,phase);
        if (pat.notes.length>4096) return {ok:false,why:'A pattern holds at most 4096 notes.'};
        const patterns=d.s.tracks[t].patterns;
        let p=patterns.findIndex(x=>O.equal(x,pat));
        if (p<0) {
          if (patterns.length>=64) return {ok:false,why:'This track already has 64 patterns.'};
          p=patterns.length;
          E.ownPattern(d.s,pat);
          d.add([K.install(O.insert(['tracks',t,'patterns'],p,pat),pat)]);
        }
        pats.push(p);
      }
      const base=scene||{name:'BARS',color:'t0'};
      const id=Cut.scene(d,{...base,pats,prog:harmony.prog});
      if (!id) return {ok:false,why:E.SCENES_FULL};
      sec={...sec,scene:id,bars,repeat:1};
    }
    if (source) {
      const next=sounds[source.k];
      if (next.some((v,t)=>v!==playing[t] && sec.pc?.[t]!==v))
        sec={...sec,pc:next.map((v,t)=>v!==playing[t]?v:sec.pc?.[t]??-1)};
      playing=next;
    }
    sections.push(sec);
    if (sections.length>512) return {ok:false,why:'A song holds at most 512 sections.'};
    start=end;
  }
  let a=0,b=0;
  while (a<sections.length && sections[a]===song.sections[a]) ++a;
  while (b<Math.min(sections.length,song.sections.length)-a &&
    sections.at(-1-b)===song.sections.at(-1-b)) ++b;
  if (a+b!==sections.length || a+b!==song.sections.length) {
    const op=O.splice(['sections'],a,song.sections.length-a-b,sections.slice(a,sections.length-b));
    root.S88ScoreFollow.pieces.set(op,pieces);
    d.add([op]);
  }
  X.remapMarks(song,d.s,score,opts.sources);
  d.add([O.set(['score'],Object.keys(score).length?score:undefined)]);
  return {ok:true,ops:d.ops,playMap:pm};
};

// ======================================================================= a song as a score
const LANE_CC = ['LEVEL', 'PAN', 'CUTOFF', 'RESONANCE', 'DECAY', 'SEND A', 'SEND B', 'SEND C'];
/** What the pen drew, written as a player would like to read it. Only the paper copy is rounded: patternIdx, noteIdx, step and
 * barIndex still name the real attack. One line of the pen is one voice: each note lasts until the next begins, or stops
 * for a rest one can see. @param {any[]} notes @param {any} tr @param {any[]} bars @param {number} grid */
function penned(notes, tr, bars, grid, pen, ink, sourceBars) {
  if (!tr.chalk && !ink) return;
  const lines=[], last=new Map(), loose=[], ends=new Map(), joins=new Map();
  const strokes=tr.patterns.map((p,i)=>new Map((ink?.[i]||p.chalk?.strokes)?.map(q=>[q.id,q])));
  const div=DIVS[tr.div??1]||1;
  for (const n of notes) {
    const pat=tr.patterns[n.patternIdx], raw=pat?.notes[n.noteIdx];
    if (!raw || raw.tup) continue;
    const origin=r4(n.attack-raw.s*div), turn=n.patternIdx+'/'+origin;
    const saved=pen.get([n.trackIdx,sourceBars[n.barIndex]??n.barIndex,raw.s,raw.n].join('/'));
    if (!raw.ink && !saved) {
      if (raw.o || raw.l%1) loose.push({n,turn});
      continue;
    }
    // A stroke can continue into another cell. Starting another
    // cycle of the same pattern always starts a fresh occurrence.
    const id=saved||raw.ink, prev=last.get(id), stroke=strokes[n.patternIdx].get(raw.ink);
    // Stroke numbers are local to a cell. At a cut the two samples
    // share song time, pitch and pressure, even if their ids differ.
    const edge=i=>[stroke.k,r4(origin+stroke.m.at(i)/(root.S88Chalk?.FINE||32)),
      stroke.m.at(i+1),stroke.m.at(i+2)].join('/');
    const join=stroke?.fragment && joins.get(edge(0));
    const across=!stroke && prev && prev.pattern!==n.patternIdx && prev.section+1===n.sectionIdx &&
      prev.end>=n.t-grid && prev.bar+1===n.barIndex;
    const line=prev && (prev.turn===turn || across) ? prev.line : join||[];
    if (!line.length) lines.push(line);
    line.push(n);
    if (stroke?.fragment) joins.set(edge(-3),line);
    last.set(id,{line,turn,pattern:n.patternIdx,section:n.sectionIdx,bar:n.barIndex,end:n.t+n.d});
    if (!ends.has(turn)) ends.set(turn,[]);
    ends.get(turn).push({end:n.t+n.d,n,line});
  }
  // A hand edit retires the ink. Index original releases by turn,
  // then prefer the release nearest this attack and its pitch.
  for (const list of ends.values()) {
    for (const x of list) x.until=x.line.at(-1).t;
    list.sort((a,b)=>a.end-b.end);
  }
  for (const {n,turn} of loose) {
    const list=ends.get(turn)||[];
    let lo=0,hi=list.length;
    while (lo<hi) { const mid=(lo+hi)>>1; if (list[mid].end<n.t) lo=mid+1; else hi=mid; }
    let best=null, distance=Infinity;
    for (let i=Math.max(0,lo-4);i<Math.min(list.length,lo+4);i++) {
      const x=list[i], delta=Math.abs(x.end-n.t);
      if (x.n.t>=n.t || delta>grid || x.until<=n.t) continue;
      const cost=delta+Math.abs(n.n-x.n.n)*.001;
      if (cost<distance) { best=x.line; distance=cost; }
    }
    if (best) best.push(n); else lines.push([n]);
  }
  for (const line of lines) {
    line.sort((a,b)=>a.t-b.t);
    const hits=[];
    for (const n of line) {
      const prev=hits.at(-1);
      if (prev && Math.abs(prev.raw-n.t)<1e-6) prev.notes.push(n);
      else hits.push({raw:n.t,bar:n.barIndex,notes:[n]});
    }
    // Refine only crowded bars. Reserve one slot for each remaining
    // attack, including the last one just before the barline.
    for (let i=0,j;i<hits.length;i=j) {
      for (j=i+1;j<hits.length && hits[j].bar===hits[i].bar;j++);
      const b=bars[hits[i].bar], start=b.beatOffset, end=start+b.lenBeats;
      let unit=grid;
      while ((j-i)*unit>b.lenBeats+1e-6 || (unit>1/128 && j-i>1 && hits[j-2].raw>end-1.5*unit)) unit/=2;
      let min=start;
      for (let k=i;k<j;k++) {
        const h=hits[k];
        h.unit=unit;
        h.t=clamp(start+Math.round((h.raw-start)/unit)*unit,min,end-(j-k)*unit);
        min=h.t+unit;
      }
    }
    const chord=hits.some(h=>h.notes.length>1);
    hits.forEach((h,i)=>{
      const next=hits[i+1]?.t;
      for (const n of h.notes) {
        let end=Math.max(h.t+h.unit,Math.round((n.t+n.d)/h.unit)*h.unit);
        if (!chord && next>h.t && next<end+2*h.unit) end=next;
        n.t=h.t; n.d=end-h.t;
      }
    });
  }
  notes.sort((a,b)=>a.t-b.t || a.n-b.n);
}

/** The notes are the ones heard: a track that follows the chords is written where it sounds, and `key` keeps the key stored in
 *  the pattern where that is another. @param {any} song
 *  @param {{from?:number, to?:number, grown?:any, ink?:any, heard?:any, includeMuted?:boolean, preserveRepeats?:boolean}} [o] from, to:
 *  sixteenths; heard: optional shared timeline from S88Heard.table */
X.fromSong = (song, o = {}) => {
  if (song === root.S88?.song && root.S88.txPlayed) song = root.S88.txPlayed(song);
  const preserveRepeats = !!o.preserveRepeats, timeline=X.timeline(song,o.heard,o.grown), scMeta = timeline.expanded || song.score || null;
  const barsIn = (/** @type {any} */ x) => (x.bars || 4) * (x.repeat || 1);
  const linearAll = (song.sections || []).reduce((/** @type {number} */ a, /** @type {any} */ x) => a + barsIn(x), 0) * 16;
  const m = song.meter || {}, num = clamp(Math.round(m.num) || 4, 1, 32), den = [1, 2, 4, 8, 16].includes(Math.round(m.den)) ? Math.round(m.den) : 4;
  const scale = song.scale || 'MAJOR', fifths0 = X.fifthsOf(song.key || 0, scale), minor0 = X.minorish(scale);

  // Build written vs linear bar traversal
  const fullRange = (o.from == null || o.from <= 0) && (o.to == null || o.to >= linearAll);

  const useCompactScore=preserveRepeats && fullRange && linearAll>0;

  const makeDocBar = (/** @type {number} */ w, /** @type {number} */ bIdx, /** @type {number} */ beatOff, /** @type {any} */ extra = {}) => {
    const {attrs:bm,len}=timeline.measure(w), lenBeats=len/4;
    return {
      number: String(w + 1), barIndex: bIdx, t: beatOff, beatOffset: beatOff, len: lenBeats, lenBeats, full: lenBeats,
      num:bm.num, den:bm.den, fifths:bm.fifths, minor:!!bm.minor, ...(bm.symbol ? { symbol: bm.symbol } : {}),
      ...(bm?.barlineRight ? { barlineRight: bm.barlineRight } : {}),
      ...(bm?.rehearsal ? { rehearsal: bm.rehearsal } : {}),
      ...(bm?.clefChanges ? { clefChanges: clone(bm.clefChanges) } : {}),
      ...extra,
    };
  };

  const secRanges=timeline.sections;
  const sourceBars=[];
  const from = o.from || 0;
  let to = o.to || linearAll;
  const left = /** @type {string[]} */ ([]);
  const parts = /** @type {any[]} */ ([]), into = /** @type {any[]} */ ([]);

  // Build written bar descriptors + playOrder
  let docBars = /** @type {any[]} */ ([]), docPlayOrder = /** @type {number[]} */ ([]), totalWrittenSteps = linearAll;
  if (useCompactScore) {
    const {pm,bar,count:W}=timeline;
    docPlayOrder=pm.playOrder.slice();
    for (let w=0;w<W;++w) {
      const {start,at}=bar(w);
      const sectionIdx=secRanges[timeline.sectionAt(at)]?.k;
      docBars.push(makeDocBar(w,w,start/4,{sectionIdx}));
    }
    totalWrittenSteps=bar(W).start;
    for (const r of timeline.repeats) {
      const a = clamp(r.fromBar | 0, 0, W - 1), b = clamp(r.toBar | 0, a, W - 1);
      docBars[a].repeat = { ...(docBars[a].repeat || {}), forward: true };
      const ends = Array.isArray(r.endings) ? r.endings : [], maxPass = Math.max(2, r.times || 2, ...ends.flatMap((/** @type {any} */ e) => e?.passes || []));
      let backBar = b;
      for (const e of ends) {
        const ea = clamp(e.fromBar | 0, 0, W - 1), eb = clamp(e.toBar | 0, ea, W - 1), passes = e.passes || [1];
        for (let k = ea; k <= eb; ++k) {
          docBars[k].ending = passes.slice();
          if (k === ea) docBars[k].endingStart = passes.slice();
          if (k === eb) docBars[k].endingStop = passes.includes(maxPass) ? 'discontinue' : 'stop';
        }
        if (!passes.includes(maxPass) && b >= eb) backBar = eb;
      }
      docBars[backBar].repeat = { ...(docBars[backBar].repeat || {}), backward: true, times: r.times || maxPass };
    }
    for (const j of scMeta?.jumps || []) {
      const b = clamp(j.bar | 0, 0, W - 1);
      docBars[b].nav = { ...(docBars[b].nav || {}), [j.kind]: j.kind === 'segno' ? 'segno' : j.kind === 'coda' ? 'coda' : true };
    }
  } else {
    // A range is in played sixteenths. Intersect it with the actual
    // measures, including a possible partial measure at either edge.
    const {starts,total,pm}=timeline;
    if (scMeta?.playMap && total>from) to=Math.min(to,total);
    for (let i=0;i<starts.length && starts[i]<to;i++) {
      const a=Math.max(from,starts[i]), b=Math.min(to,starts[i+1]??total);
      if (b<=a) continue;
      const idx=docBars.length, sectionIdx=secRanges[timeline.sectionAt(a)]?.k;
      const db=makeDocBar(pm.playOrder[i],idx,(a-from)/4,{sectionIdx,number:String(i+1)});
      if (b-a<db.full*4) {
        db.len=db.lenBeats=(b-a)/4;
        db.implicit=true;
      }
      sourceBars.push(pm.playOrder[i]);
      docBars.push(db);
      docPlayOrder.push(idx);
    }
  }

  const barAt = (/** @type {number} */ beat) => {
    let lo = 0, hi = docBars.length;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (docBars[mid].beatOffset <= beat + 1e-6) lo = mid;
      else hi = mid;
    }
    return lo;
  };
  const byBar = new Map(), pen=new Map();
  for (const mark of scMeta?.marks || []) {
    if (mark.kind==='pen') {
      pen.set([mark.t,mark.bar,mark.step,mark.n].join('/'),'pen'+mark.value);
      continue;
    }
    if (!mark.kind) continue;
    const key = mark.t + '/' + mark.bar;
    if (!byBar.has(key)) byBar.set(key, []);
    byBar.get(key).push(mark);
  }

  (song.tracks || []).forEach((/** @type {any} */ tr, /** @type {number} */ t) => {
    if (tr.mode === 4) { left.push((tr.name || 'Track ' + (t + 1)) + ' is a recording, and has no notes'); return; }
    if (tr.mute && !o.includeMuted) { left.push((tr.name || 'Track ' + (t + 1)) + ' is muted'); return; }
    const sound = song.tracks[tr.playsInto] || tr;
    const D = DIVS[tr.div ?? 1] || 1, program = X.programOf(sound), drums = program === 128, keys = tr.mode === 3 ? X.drumKeys(tr) : null, notes = /** @type {any[]} */ ([]), moves = /** @type {Record<string, number[][]>} */ ({});
    const emitBarSlice = (/** @type {any} */ sec, /** @type {number} */ k, /** @type {number} */ secAt, /** @type {number} */ sliceFrom, /** @type {number} */ sliceTo, /** @type {number} */ outOffset, /** @type {number} */ barIdx) => {
      const long = barsIn(sec) * 16, sc = secRanges[k].sc, pi = sc && sc.pats ? sc.pats[t] : -1, p = pi != null && pi >= 0 ? (tr.patterns || [])[pi] : null, quiet = sc && sc.padMute && sc.padMute[t] || 0;
      if (p) {
        const steps = Math.round(long / D), first = tr.clock === 'FREE' ? Math.round(secAt / D) : 0;
        timeline.strikes(t,k,sliceFrom,sliceTo,(x,anchor,noteIdx,s,/** @type {number} */ q,/** @type {number} */ pitch)=>{
          if (keys && ((quiet | (tr.padMute || 0)) >> (x.n % keys.length) & 1)) return;
          const reps = Math.max(1, x.r || 1);
          const l = (reps > 1 ? Math.max(0.9 / reps, q + 1 < reps ? 0 : (x.l || 1) - q / reps) : x.l || 1) * D;
          const s1 = Math.max(barIdx>=0 ? 0 : sliceFrom, s), e = x.x || {}, rel = (/** @type {number[]} */ b) => b.map((v, i) => i % 2 ? v : v * D / 4);
          const tBeats = (s1 - sliceFrom + outOffset) / 4, dBeats = Math.max(0.01, Math.min(s + l, barIdx >= 0 ? linearAll : sliceTo) - s1) / 4;
          const key = clamp(Math.round(x.n), 0, 127), n = keys ? key : pitch;
          notes.push({
            ...(n !== key ? { key } : {}),
            t: tBeats, d: dBeats, n: keys ? keys[((Math.round(x.n) % keys.length) + keys.length) % keys.length] : n,
            v: clamp(Math.round((x.v == null ? 100 : x.v) * (1 - q * 0.12)), 1, 127),
            voice: x.vc || 1, staff: 1, barIndex: barIdx >= 0 ? barIdx : barAt(tBeats),
            sectionIdx: k, trackIdx: t, patternIdx: pi, step: x.s, ...(preserveRepeats ? {attack:anchor,...q && {hit:q}} : {}), ...(noteIdx >= 0 ? { noteIdx } : {}),
            ...(x.sp ? { sp: x.sp } : {}),
            ...(Array.isArray(x.tup) && x.tup.length >= 2 ? { tup: x.tup.slice(0, 3), tuplet: { actual: x.tup[0], normal: x.tup[1] } } : {}),
            ...(x.w && !q ? { w: x.w } : {}), ...(x.fi && !q ? { fi: x.fi } : {}), ...(x.j & 12 ? { how: x.j & 12 } : {}),
            ...(e.b && e.b.length ? { b: rel(e.b) } : {}), ...(e.p && e.p.length ? { p: rel(e.p) } : {})
          });
        });
        for (const l of p.lanes || []) if (l.on !== 0 && LANE_CC.includes(l.dst) && l.vals && l.vals.length) { const list = moves[l.dst] = moves[l.dst] || []; for (let s = 0; s < steps; ++s) { const v = l.vals[(first + s) % l.vals.length], q = secAt + s * D; if (v >= 0 && q >= sliceFrom - 1e-6 && q < sliceTo) list.push([(q - sliceFrom + outOffset) / 4, v]); } }
      }
      for (const dst of Object.keys(moves)) if (secAt >= sliceFrom && secAt < sliceTo && !(p && (p.lanes || []).some((/** @type {any} */ l) => l.on !== 0 && l.dst === dst))) { const home = dst === 'LEVEL' ? (tr.level ?? 80) * 1.27 : dst === 'PAN' ? 64 + (tr.pan || 0) * 0.63 : null; if (home != null) moves[dst].push([(secAt - sliceFrom + outOffset) / 4, Math.round(home)]); }
    };

    if (useCompactScore) {
      for (let w=0;w<timeline.count;++w) {
        const {at,len,start,passes}=timeline.bar(w);
        if (!passes.length) continue;
        for (let k=timeline.sectionAt(at);k<secRanges.length && secRanges[k].a<at+len;k++) {
          const sr=secRanges[k];
          emitBarSlice(sr.sec,sr.k,sr.a,at,at+len,start,w);
        }
      }
    } else {
      let at = 0;
      (song.sections || []).forEach((/** @type {any} */ sec, /** @type {number} */ k) => {
        emitBarSlice(sec, k, at, from, to, 0, -1);
        at += barsIn(sec) * 16;
      });
    }

    for (const k of Object.keys(moves)) { const l = moves[k].sort((a, b) => a[0] - b[0]).filter((x, i, a) => !i || x[1] !== a[i - 1][1]); if (l.length) moves[k] = l; else delete moves[k]; }
    const own = sound.tuning && !drums ? Tune.moved(song, sound) : null; // (an instrument tuned by itself may stand elsewhere than the song)
    const tidied = tidy({ notes });
    if (preserveRepeats) penned(tidied, tr, docBars, Math.max(1, D) / 4, pen, o.ink?.[t], sourceBars);
    for (const n of tidied) {
      const raw = tr.patterns[n.patternIdx]?.notes[n.noteIdx];
      const arts = new Set();
      if (raw?.a) arts.add('accent');
      if ((raw?.j & 3) === 3) arts.add('staccato');
      for (const m of byBar.get(t + '/' + (sourceBars[n.barIndex]??n.barIndex)) || []) {
        if (m.step != null && m.step !== n.step || m.n != null && m.n !== raw?.n) continue;
        if (m.kind === 'dy') n.dynamics = [m.value];
        if (m.kind === 'art') arts.add(m.value);
        if (m.kind === 'orn') n.ornaments = [m.value];
        if (m.kind === 'slur') n.slur = [{ number: 1, type: m.value }];
        if (m.kind === 'wedge') n.wedge = { type: m.value, number: 1 };
      }
      if (arts.size) n.articulations = [...arts];
    }
    if (!drums && tidied.length) {
      // Singing on a pure vowel: notation prints the vowel ("Ah") with an extender line across each phrase.
      /** @type {{ t: number, end: number, k: number, vowel: string, breath: boolean, items: { n: number; t: number; d: number; w?: string; extender?: string; sectionIdx?: number }[] }[]} */
      const onsets = [];
      for (const n of tidied) {
        const k = n.sectionIdx ?? 0, v = vowelAt(song, t, k);
        const last = onsets[onsets.length - 1];
        if (last && Math.abs(last.t - n.t) < 0.02 && last.k === k) {
          last.items.push(n);
          if (n.t + n.d > last.end) last.end = n.t + n.d;
          if (n.w === '_') last.breath = true;
        } else {
          onsets.push({ t: n.t, end: n.t + n.d, k, vowel: v, breath: n.w === '_', items: [n] });
        }
      }
      /** @type {typeof onsets} */
      let run = [];
      let runVowel = 'WORDS';
      const flush = () => {
        if (!run.length) return;
        const lbl = VOWEL_LABEL[runVowel];
        run.forEach((on, idx) => {
          on.items.sort((a, b) => b.n - a.n);
          on.items.forEach((q, qi) => {
            if (qi > 0) { delete q.w; delete q.extender; return; }
            if (idx === 0) {
              if (lbl) q.w = lbl;
              if (run.length > 1) q.extender = 'start';
            } else {
              delete q.w;
              q.extender = idx === run.length - 1 ? 'stop' : 'continue';
            }
          });
        });
        run = [];
        runVowel = 'WORDS';
      };
      for (const on of onsets) {
        if (on.vowel === 'WORDS') { flush(); continue; }
        const prev = run[run.length - 1];
        const gap = prev ? on.t - prev.end : 0;
        if (on.breath || (prev && (on.vowel !== runVowel || gap >= 0.99))) {
          flush();
          if (on.breath) {
            on.items.forEach(q => { delete q.extender; q.w = '_'; });
            continue;
          }
        }
        runVowel = on.vowel;
        run.push(on);
      }
      flush();
    }
    const clefMeta = scMeta?.clefs?.['t' + t] || scMeta?.clefs?.[t] || null;
    const meanN = tidied.length ? tidied.reduce((/** @type {number} */ a, /** @type {any} */ x) => a + x.n, 0) / tidied.length : 60;
    const defClef = clefMeta || (drums ? [{ staff: 1, sign: 'percussion', line: 3 }] : meanN < 57 ? [{ staff: 1, sign: 'F', line: 4 }] : [{ staff: 1, sign: 'G', line: 2 }]);
    const transpose = scMeta?.transpose?.['t' + t];
    parts.push({ id: 't' + t, t, trackIdx: t, ...(transpose ? { transpose } : {}), ...(own != null && Math.abs(own - Tune.moved(song, null)) > 1e-9 ? { tuned: own } : {}), name: tr.name || 'Track ' + (t + 1), program: drums ? 0 : program, drums, sound: tr.mode === 3 ? 'Drum kit' : (sound.patch && sound.patch.name) || '', staves: 1, clefs: Array.isArray(defClef) ? defClef : [defClef], level: Math.round((sound.level ?? 80) * 1.27), pan: Math.round(64 + (sound.pan || 0) * 0.63), sends: [0, 1, 2].map(k => Math.round(((sound.sends || [])[k] || 0) * 1.27)), moves, notes: tidied, events: tidied, ...(keys ? { keys } : {}) });
    if (tr.playsInto >= 0) into.push([parts[parts.length - 1], 't' + tr.playsInto]);
  });
  // A band piano can be an empty instrument track. The right hand then heads the
  // staves on the page. Both hands still go out on their own MIDI tracks.
  const groups = /** @type {any[]} */ ([]);
  for (const id of new Set(into.map(x => x[1]))) {
    const owner = parts.find(p => p.id === id);
    const hands = into.filter(x => x[1] === id).map(x => x[0]);
    const head = owner?.notes.length ? owner : hands.find(p => /right hand/i.test(p.name)) || hands[0];
    for (const p of hands) {
      if (owner) p.moves = owner.moves;
      if (p !== head) p.into = head.id;
    }
    if (owner && !owner.notes.length && hands.some(p => p.notes.length)) parts.splice(parts.indexOf(owner), 1);
    const gIds = [head, ...hands.filter(p => p !== head)].filter(p => parts.includes(p)).map(p => p.id);
    if (gIds.length > 1) {
      const idxs = gIds.map(gid => parts.findIndex(p => p.id === gid)).filter(i => i >= 0);
      groups.push({ number: groups.length + 1, symbol: 'brace', partIds: gIds, fromPart: Math.min(...idxs), toPart: Math.max(...idxs), name: head.name });
    }
  }
  // the tempo as it is said, where it steps; a curve, a step at a time
  const pts = (song.tempo || []).slice().sort((/** @type {any} */ a, /** @type {any} */ b) => a.bar - b.bar), map = root.S88 && root.S88.tempoMap ? root.S88.tempoMap(song) : null, tempos = /** @type {any[]} */ ([]), steady = !song.swell && pts.every((/** @type {any} */ p) => (p.to || 'HOLD') === 'HOLD'), say = (/** @type {number} */ s, /** @type {number} */ bpm) => { const l = tempos[tempos.length - 1], t = Math.max(0, s - from) / 4; if (l && l.t === t) l.bpm = bpm; else if (!l || Math.abs(l.bpm - bpm) > 0.005) tempos.push({ t, bpm }); };
  if (!pts.length && !song.swell || !map) say(from, song.bpm || 120); else if (steady) { if (pts[0].bar > 0) say(from, song.bpm || 120); for (const p of pts) if (p.bar * 16 < to) say(Math.round(p.bar * 16), p.bpm); } else for (let s = from; s < to; ++s) say(s, 15 / Math.max(1e-6, map.at(s + 1) - map.at(s)));
  const marks = /** @type {any[]} */ ([]);
  if (useCompactScore) {
    let was = '';
    docBars.forEach((b, _w) => {
      const sec = (song.sections || [])[b.sectionIdx ?? -1], sc = sec && (song.scenes || []).find((/** @type {any} */ x) => x.id === sec.scene), text = b.rehearsal || (sc && sc.name) || '';
      if (text && text + (sec?.scene || '') !== was) marks.push({ t: b.t, text });
      was = text + (sec?.scene || '');
    });
  } else {
    let a = 0, was = '';
    for (const sec of song.sections || []) {
      const sc = (song.scenes || []).find((/** @type {any} */ x) => x.id === sec.scene), text = (sc && sc.name) || '';
      const span = barsIn(sec) * 16;
      if (a + span > from && a < to && text && text + sec.scene !== was) marks.push({ t: Math.max(0, a - from) / 4, text });
      was = text + sec.scene; a += span;
    }
  }
  if (scMeta?.marks?.length) {
    for (const mk of scMeta.marks) {
      const tPos = mk.bar != null && docBars[mk.bar] ? docBars[mk.bar].t : (mk.t ?? 0);
      if (mk.text && !marks.some(x => Math.abs(x.t - tPos) < 1e-4 && x.text === mk.text)) marks.push({ t: tPos, text: mk.text });
    }
    marks.sort((a, b) => a.t - b.t);
  }
  const endBeats = useCompactScore ? totalWrittenSteps / 4 : (to - from) / 4;
  const moved = Tune.moved(song, null);
  const docRepeats = useCompactScore ? clone(timeline.repeats) : [];
  const docJumps = useCompactScore ? clone(scMeta?.jumps || []) : [];
  return { version: '4.0', swing: song.swing, swingDiv: song.swingDiv,
    name: song.name || 'Untitled', meta: {}, bars: docBars, playOrder: docPlayOrder, groups, ...(docRepeats.length ? { repeats: docRepeats } : {}), ...(docJumps.length ? { jumps: docJumps } : {}), tempos, meters: [{ t: 0, num, den }], keys: [{ t: 0, fifths: fifths0, minor: minor0, scale, key: song.key || 0 }], marks, ...(scMeta?.rests?.length ? { rests: clone(scMeta.rests) } : {}), parts, end: endBeats, left,
    ...(Math.abs(moved) > 1e-9 ? { tuned: moved } : {}) }; // (tuned: how far its keys are moved from where the tuning alone has them, in semitones)
};
root.S88Score = X; if (typeof module !== 'undefined' && module.exports) module.exports = X;
})(typeof window !== 'undefined' ? window : globalThis);
