// WHAT PEOPLE CALL THINGS. Somebody who looks for a sound types what they hear, what another place calls it, their own language, or a
// slip of the pen. This says what they mean, in the words that the library has. It knows nothing of any one thing in it.
//   wants(typed, known)    one for each thing asked for: { say, or: [[term, weight, other]] }. An entry fits when it has one of or;
//   other: it is another word than the one typed
//   known.has: does the library have a word with these letters in it? One that it has not may be a slip
// A term with a dot in it is a command, by its id. Pure (tests/find-words.test.mjs). Defines S88FindWords.
(function (root) {
'use strict';
/** they say nothing of what is wanted, as long as something else does */
const LIGHT = new Set(('a an the that this it its my me i is to of in on at and or for with some any more very really bit little please how do can '
  + 'make makes making want need get give add put use something like kind sort type good nice cool sound sounds sounding music song songs track effect effects '
  + 'un una el la los las de del con mas para mi algo le les des du une et plus avec pour mon der die das den ein eine und mit fur mein mehr').split(' '));
// the library's words = what is typed for them. A comma between two of either; what is typed may be several words
const MEANT = `
bass = bajo, basse, bassline, bass line, low end, contrabajo
sub = deep, low, rumble, subby
wobble, growl, dubstep, talking bass = wobbly, wub, wubs, wah wah bass
drum = drums, drummer, percussion, bateria, tambor, tambores, batterie, tambour, tambours, schlagzeug, trommel, trommeln, percusion, beats
drum kit, kits = drum set, drumset, kit
groove, grooves, drum = beat, rhythm, ritmo, rythme, rhythmus, loop, loops, drum loop, drum beat
drum machine = 808, 909, 606, 707, tr808, tr 808, tr909, tr 909, beatbox, electronic drums
kick = bass drum, bombo, grosse caisse, kickdrum
snare = caja, caisse claire, clap, claps, rimshot
cymbal, hat = hihat, hihats, hi hat, hi hats, platillos, cymbale, becken, hat, hats
hand drum, percussion = bongo, bongos, conga, congas, shaker, tambourine, djembe
piano = klavier, flugel, grand, pianoforte, keyboard, clavier, teclado, piano a queue
electric piano, tine piano, reed piano = rhodes, wurly, wurlitzer, epiano, e piano, wurli
harpsichord, clav = clavinet, cembalo, clavecin, clave de cinta
organ = orgel, orgue, organo, hammond, b3, church
accordion = accordeon, acordeon, akkordeon, squeezebox
guitar = guitarra, guitare, gitarre, gitar, strum, strumming
steel guitar, nylon guitar, acoustic guitar = acoustic, unplugged, campfire, strummed
electric guitar, amp = power chords, rock guitar, shredding
strings, section = string, cuerdas, cordes, streicher, orchestra, orchestral, orquesta, orchestre, orchester
violin = violin, violon, violine, geige, viola solo
cello = violoncello, violonchelo, violoncelle, violins low
fiddle = folk violin, fiddles
flute = flauta, querflote, flote, flauto
saxophone, sax = saxo, saxofon, saxofono, saxophon
trumpet = trompeta, trompete, trompette
brass = horns, horn section, metales, cuivres, blechblaser, brassy
voice, choir = vocal, vocals, singer, singing, sing, sung, choir, voz, voces, voix, stimme, stimmen, coro, choeur, chor, angels, angel, angelic, choral, voices, cantar, chanter
speech and robot, vocoder = robot, robotic, robot voice, talkbox, talk box, daft
bell = bells, campana, campanas, cloche, cloches, glocke, glocken, chime, chimes, jingle
music box = lullaby, toy piano, baby
mallets, marimba, xylophone = mallet, xilofono, xylophon
synth = synthesizer, synthesiser, sintetizador, synthe, synthetiseur, keyboard synth
lead = solo, melody, melodia, melodie, supersaw, saw lead
pad = pads, warm pad, background, wash, bed, nappe, flache
pluck = plucked, plucky, pinched
arpeggio = arp, arps, arpeggiator, arpegio, arpege
chip = 8 bit, 8bit, 8-bit, chiptune, arcade, video game, videogame, game, gameboy, retro game, nintendo, console game, pixel
atmosphere, texture = ambience, ambiance, atmospheric, soundscape, airy, floating, ethereal, texture
nature = rain, ocean, sea, birds, bird, wind, water, forest, thunder, waves crashing, lluvia, pluie, regen
hits and sweeps = riser, risers, impact, sweep, uplifter, downlifter, transition, whoosh, boom, explosion, braam, sound fx, sfx
drone = hum, om
acid = 303, tb303, tb 303, squelch, squelchy
slow, dark, minor, blues, ballad, lament = sad, sadness, melancholy, melancholic, crying, emotional, lonely, moody, triste, tristes, traurig, trauriges, melancolico
bright, major, pop = happy, cheerful, joyful, uplifting, feliz, alegre, joyeux, heureux, frohlich, glucklich, summer, sunny
dark, heavy = darker, evil, sinister, oscuro, sombre, dunkel, menacing
horror, ghost, goblin, dark, theremin, witch = spooky, scary, creepy, haunted, halloween, eerie, miedo, gruselig
dream, shimmer, atmosphere, slow, wide = dreamy, heavenly, celestial, hazy, hypnagogic, spacey, spacious
soft, slow, felt, warm = gentle, quiet, mellow, calm, relaxing, relaxed, suave, doux, sanft, peaceful, smooth, tranquil
chill, downtempo, lo-fi, ambient = chill, chilled, chillout, chilling, study, lounge, sleep
lo-fi, tape, record, wear = lofi, low fi, dusty, vintage, nostalgic, old school, worn, warble
tape, drive, tube = warm, warmth, warmer, analogue warmth, saturation, saturated, saturate
sampled, physical = real, realistic, live, natural, authentic
honky-tonk, upright, tine, felt = old, antique, detuned
fat, heavy, sub, unison = phat, thick, huge, big, massive, punchy, chunky, gordo, gros
heavy, drive, fuzz, metal = aggressive, hard, angry, brutal, gritty, dirty, nasty, filthy, crunchy, crunch
bright = shiny, sparkly, sparkle, crisp, brillante, brillant, hell
hall, plate, room, spring, reverb = reverb, reverberation, reverbs, cathedral, big room, space, echoey, hallraum, nachhall, distance, reverbe
echo = delay, delays, eco, slapback, dub delay, verzogerung, repeat
ping-pong = ping pong, bouncing echo
drive, fuzz, amp = distortion, distorted, overdrive, distort, verzerrer, verzerrung, distorsion, saturator
crusher = bitcrusher, bitcrush, bit crusher, bit crush, downsample
chorus, width = widen, wider, widener, stereo width, stereo, mix.width, wide
chorus, flanger, phaser = swirl, swirly, modulation, wavy
filter = eq, equalizer, equaliser, cutoff, muffled, muffle, underwater, under water, ecualizador, egaliseur, low pass, lowpass, high pass, highpass
more attack, tight, compressor = hit harder, harder, more punch, punchier, snap
write my first song = write my own tune, write a tune, write my own song, make a song, make my own music, write a melody
form = end a song, finish a song, ending, song structure, structure
section.add = make it longer, make the song longer, longer song, more bars, extend, new part, add a part
disco, house = french house, filter house, nu disco
compressor = compression, compress, punch, glue, compresor, compresseur, kompressor
limiter, sel.louder, mix.gain, song.master = louder, loud, loudness, volume, boost, volumen, lauter, plus fort, mas fuerte, fuerte, lautstarke, turn it up, turn up, too quiet
sel.louder, track.level, song.master = quieter, softer, turn it down, turn down, too loud, leiser, moins fort, mas bajo
ducking, pumping = sidechain, side chain, sidechaining, duck, pump
de-ess = sibilance, hissing s, ess
correction = autotune, auto tune, tune my voice, tune vocals, pitch correction, in tune, off key
harmonizer = harmonies, harmony vocals, harmonise, harmonize, octaver
pitch = pitch up, pitch down, pitch shift, transpose, sped up, chipmunk
gate, chopper = stutter, chopped up, trance gate, glitch, glitchy, choppy
tremolo, pan = panning, auto pan, trembling
wah = wah wah, wahwah
record, vinyl, dusty = vinyl, crackle, crackling, crackly, gramophone, turntable, record noise, lp
tape = cassette, wow, flutter, vhs
edit.undo = go back, take back, step back, oops, mistake, ctrl z, deshacer, annuler, ruckgangig, revert, undo that
edit.redo = redo, rehacer, retablir, wiederholen
song.bpm, song.tapTempo = tempo, bpm, faster, slower, speed, speed up, slow down, slow it down, slow, beats per minute, tap tempo, mas rapido, rapido, plus vite, schneller, langsamer, velocidad, vitesse, geschwindigkeit
transport.metro = metronome, click, click track, metronomo, metronom, count in
song.export = export, bounce, render, mp3, wav, save as mp3, save as, download, share, save, midi file, exportar, exporter, speichern, guardar, enregistrer sous, save song
audio.record, transport.rec = record, recording, record my voice, microphone, mic, record audio, grabar, aufnehmen, aufnahme, record myself, record vocals, enregistrer
sel.quantize = quantize, quantise, quantization, fix timing, timing, off beat, tighten, snap to grid, snap, out of time, on the grid, in time
sel.copy, sel.paste, sel.dup = copy, paste, duplicate, copy and paste, copiar, pegar, copier, coller, kopieren, einfugen, copy paste
sel.delete = delete, erase, remove, borrar, supprimer, loschen, effacer
song.key, song.scale = key, change the key, change key, key change, scale, tonalidad, tonalite, tonart, tonleiter, escala, gamme
song.meter = time signature, meter, metre, 3 4, 6 8, waltz time, compas, taktart, mesure
song.swing = swing, shuffle, humanize, humanise
song.init = new song, start over, blank song, empty song, neues lied, nueva cancion, nouvelle chanson
transport.toggle = play, stop, pause, reproducir, jouer, abspielen
transport.loop = loop this, repeat this part, loop section
track.add = add a track, new track, another track, nueva pista, nouvelle piste, neue spur
chord = chords, acordes, accords, akkorde, chord progression, progression, harmony
learn = lesson, lessons, tutorial, tutorials, beginner, teach me, course, how to, aprender, apprendre, lernen, leccion
piano, bach, classical = classical, clasica, classique, klassik
drum+bass, jungle = dnb, d n b, drum and bass, drum n bass
hip-hop, boom bap, trap = hip hop, hiphop, rap, rapper, rap beat
house, techno, disco, trance = dance, club, edm, party, rave, dance music
trailer, epichybrid, dramascore, screen = cinematic, film, movie, movie trailer, epic, film score, soundtrack, pelicula, blockbuster
r&b = rnb, r and b
christmas = xmas, holiday, navidad, noel, weihnachten
wedding, waltz, ballad = romantic, love, amor, amour, liebe
`;
const fold = s => { const t = String(s).toLowerCase(); return /[^\0-\x7f]/.test(t) ? t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2018\u2019]/g, "'").replace(/ß/g, 'ss') : t; };
const split = s => s.split(',').map(x => x.trim()).filter(Boolean);
/** what is typed, and the terms it may stand for @type {Map<string, string[]>} */
const table = new Map();
for (const line of MEANT.trim().split('\n')) {
  const [terms, typed] = line.split(' = ').map(split);
  for (const w of typed) table.set(w, [...new Set([...table.get(w) || [], ...terms])]);
}
const LONG = Math.max(...[...table.keys()].map(k => k.split(' ').length));
/** the end of a word in another number or form */
const stem = w => w.length > 4 ? w.replace(/(ings?|ies|es|ed|ly|s|y)$/, '') : w.length > 3 ? w.replace(/s$/, '') : w;
const squeeze = w => w.replace(/(.)\1+/g, '$1');
/** how many letters are wrong, missing, added or changed about, up to MOST */
function slips(a, b, most) {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let before = [], row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; ++i) {
    const next = [i];
    for (let j = 1; j <= b.length; ++j) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], before[j - 2] + 1);
    }
    before = row;
    row = next;
  }
  return row[b.length];
}
/** the word that W is a slip of: of the library's (VOCAB), or of what is typed for them */
function meantBy(w, vocab) {
  if (w.length < 4) return '';
  const a = squeeze(w), most = a.length > 6 ? 2 : 1;
  let best = '', least = most + 1;
  for (const l of [vocab, table.keys()]) for (const v of l) {
    if (v[0] !== w[0] || v.length < 4 || v.includes(' ')) continue;
    const n = slips(a, squeeze(v), most);
    if (n < least) { least = n; best = v; }
  }
  return best;
}
/** @param {string} typed @param {{ has: (w: string) => boolean, vocab: Iterable<string> }} known */
function wants(typed, known) {
  const words = fold(typed).trim().split(/\s+/).filter(Boolean), out = [];
  const terms = (w, weight) => (table.get(w) || []).filter(t => t !== w).map(t => [t, weight, true]);
  for (let i = 0; i < words.length;) {
    let n = Math.min(LONG, words.length - i);
    while (n > 1 && !table.has(words.slice(i, i + n).join(' '))) --n;
    const say = words.slice(i, i + n).join(' ');
    i += n;
    const or = [[say, 1], ...terms(say, 0.8)], root0 = stem(say);
    if (n === 1 && root0 !== say && root0.length > 2) or.push([root0, 0.7], ...terms(root0, 0.6));
    if (n === 1 && !table.has(say) && !known.has(say) && (root0 === say || !known.has(root0))) {
      const slip = meantBy(say, known.vocab);
      if (slip) or.push([slip, 0.7], ...terms(slip, 0.6));
    }
    out.push({ say, or });
  }
  const said = out.filter(x => !LIGHT.has(x.say));
  return said.length ? said : out;
}
const api = { wants, fold, LIGHT };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.S88FindWords = api;
})(typeof window !== 'undefined' ? window : globalThis);
