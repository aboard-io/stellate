// THE SINGLE GENERAL MIDI TABLE (docs/GM-MODELS.md).
// One table in one place says what plays each GM program (0..127) and the Channel 10 drum kit (128):
// our physical model ("model"), an ordinary SPL synth patch ("synth"), or the Neural-DDSP network ("network"),
// together with its measured loudness trim (dB, applied via patch.gain), playability tweaks, and measured reason.
// Every consumer (menu, library, MIDI/MusicXML import, repertoire, commands, SPL via gm-table.spl) goes through here.
// No second list. Defines window.S88GmTable (and module.exports in Node).
(function (root) {
'use strict';
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const clone = (/** @type {any} */ x) => JSON.parse(JSON.stringify(x));

const FAMILIES = ["Piano","Chromatic Perc","Organ","Guitar","Bass","Strings","Ensemble","Brass","Reed","Pipe","Synth Lead","Synth Pad","Synth FX","Ethnic","Percussive","Sound FX"];

/** @type {any[]} */
const ENTRIES = [
  {"prog":0,"name":"Acoustic Grand Piano","label":"Acoustic grand","family":"Piano","cat":"Keys","group":"Piano","source":"model","preset":"Grand piano, model","sound":"Grand piano, model","light":"Grand piano, model","trim":18,"reason":"model beats network on held-out notes (21.8 vs 26.5; 1.18% vs 2.36% CPU)","needsHearing":false,"refit":false,"modelPreset":"Grand piano, model"},
  {"prog":1,"name":"Bright Acoustic Piano","label":"Bright grand","family":"Piano","cat":"Keys","group":"Piano","source":"model","preset":"Upright piano, model","sound":"Upright piano, model","light":"Upright piano, model","trim":3.2,"reason":"model beats network on held-out notes (25.8 vs 35.5; 0.79% vs 1.48% CPU)","needsHearing":false,"refit":false,"modelPreset":"Upright piano, model"},
  {"prog":2,"name":"Electric Grand Piano","label":"Electric grand","family":"Piano","cat":"Keys","group":"Piano","source":"model","preset":"Electric grand, model","sound":"Electric grand, model","light":"Electric grand, model","trim":0.9,"reason":"model beats network on held-out notes (11.1 vs 27.3; 0.73% vs 1.55% CPU)","needsHearing":false,"refit":false,"modelPreset":"Electric grand, model"},
  {"prog":3,"name":"Honky-tonk Piano","label":"Honky-tonk","family":"Piano","cat":"Keys","group":"Piano","source":"model","preset":"Honky-tonk piano, model","sound":"Honky-tonk piano, model","light":"Honky-tonk piano, model","trim":9.6,"tweak":{"velLvl":-15},"reason":"model beats network on held-out upright notes (27.3 vs 37.8); three strings a key slipped apart and hard hammers, as the program asks","needsHearing":false,"refit":false,"modelPreset":"Honky-tonk piano, model"},
  {"prog":4,"name":"Electric Piano 1","label":"Electric piano 1","family":"Piano","cat":"Keys","group":"Electric piano","source":"model","preset":"Tine piano, model","sound":"Tine piano, model","light":"Tine piano, model","trim":5.8,"tweak":{"velLvl":-15},"reason":"model beats network on held-out notes (9.1 vs 21.7; 0.21% vs 1.54% CPU)","needsHearing":false,"refit":false,"modelPreset":"Tine piano, model"},
  {"prog":5,"name":"Electric Piano 2","label":"Electric piano 2","family":"Piano","cat":"Keys","group":"Electric piano","source":"model","preset":"FM piano, 6-op","sound":"FM piano, 6-op","light":"FM piano, 6-op","trim":-1.9,"reason":"General MIDI's second electric piano is an FM one: six operators, even to the top key; the recordings held are of a reed piano and cannot judge it","needsHearing":false,"refit":false,"modelPreset":"FM piano, 6-op"},
  {"prog":6,"name":"Harpsichord","label":"Harpsichord","family":"Piano","cat":"Keys","group":"Harpsichord and clav","source":"model","preset":"Harpsichord, model","sound":"Harpsichord, model","light":"Harpsichord, model","trim":1.1,"tweak":{"velOp":90},"reason":"model beats network on five recorded harpsichords, 36 notes held out (15.9 to 33.7 vs 21.6 to 36.9, nearer on each); on the first round's 4 notes 23.2 vs 21.3","needsHearing":false,"refit":false,"modelPreset":"Harpsichord, model"},
  {"prog":7,"name":"Clav","label":"Clav","family":"Piano","cat":"Keys","group":"Harpsichord and clav","source":"model","preset":"Clav, model","sound":"Clav, model","light":"Clav, model","trim":14.5,"tweak":{"velLvl":-50},"reason":"no single notes recorded; the long spectrum against 46 recorded parts 8.0 vs 8.5 dB off, and the network never dies away","needsHearing":true,"refit":false,"modelPreset":"Clav, model","hearingKind":"unmeasured-model"},
  {"prog":8,"name":"Celesta","label":"Celesta","family":"Chromatic Percussion","cat":"Mallets","group":"Music box","source":"model","preset":"Celesta, model","sound":"Celesta, model","light":"Celesta, model","trim":-1.3,"reason":"model beats network on held-out notes (33.7 vs 53.7; 0.16% vs 1.62% CPU)","needsHearing":false,"refit":false,"modelPreset":"Celesta, model"},
  {"prog":9,"name":"Glockenspiel","label":"Glockenspiel","family":"Chromatic Percussion","cat":"Mallets","group":"Mallets","source":"model","preset":"Glockenspiel, model","sound":"Glockenspiel, model","light":"Glockenspiel, model","trim":18.7,"tweak":{"velLvl":-72},"reason":"model beats network on held-out notes (24.4 vs 37.5; 0.24% vs 1.54% CPU)","needsHearing":false,"refit":false,"modelPreset":"Glockenspiel, model"},
  {"prog":10,"name":"Music Box","label":"Music box","family":"Chromatic Percussion","cat":"Mallets","group":"Music box","source":"model","preset":"Music box, model","sound":"Music box, model","light":"Music box, model","trim":-1.4,"tweak":{"velOp":90},"reason":"no recordings held: steel teeth with a clamped bar's partials (1, 6.27, 17.55), let go by a pin in 0.03 ms, so the high ones ring; voiced by ear and rails","needsHearing":false,"refit":false,"modelPreset":"Music box, model"},
  {"prog":11,"name":"Vibraphone","label":"Vibraphone","family":"Chromatic Percussion","cat":"Mallets","group":"Mallets","source":"model","preset":"Vibraphone, model","sound":"Vibraphone, model","light":"Vibraphone, model","trim":16.3,"tweak":{"velLvl":-70},"reason":"model beats network on held-out notes (43.4 vs 46.1; 0.2% vs 1.71% CPU)","needsHearing":false,"refit":false,"modelPreset":"Vibraphone, model"},
  {"prog":12,"name":"Marimba","label":"Marimba","family":"Chromatic Percussion","cat":"Mallets","group":"Mallets","source":"model","preset":"Marimba, model","sound":"Marimba, model","light":"Marimba, model","trim":3.8,"reason":"model beats network on held-out notes (8.4 vs 34.5; 0.19% vs 1.69% CPU)","needsHearing":false,"refit":false,"modelPreset":"Marimba, model"},
  {"prog":13,"name":"Xylophone","label":"Xylophone","family":"Chromatic Percussion","cat":"Mallets","group":"Mallets","source":"model","preset":"Xylophone, model","sound":"Xylophone, model","light":"Xylophone, model","trim":12.5,"tweak":{"velLvl":-64},"reason":"model beats network on held-out notes (34 vs 43.2; 0.01% vs 1.63% CPU)","needsHearing":false,"refit":false,"modelPreset":"Xylophone, model"},
  {"prog":14,"name":"Tubular Bells","label":"Tubular bells","family":"Chromatic Percussion","cat":"Mallets","group":"Bells","source":"model","preset":"Tubular bells, model","sound":"Tubular bells, model","light":"Tubular bells, model","trim":11.5,"tweak":{"velLvl":-28},"reason":"model beats network on held-out notes (12.2 vs 28; 0.12% vs 1.67% CPU)","needsHearing":false,"refit":false,"modelPreset":"Tubular bells, model"},
  {"prog":15,"name":"Dulcimer","label":"Dulcimer","family":"Chromatic Percussion","cat":"Guitar","group":"Harps and zithers","source":"model","preset":"Dulcimer, model","sound":"Dulcimer, model","light":"Dulcimer, model","trim":19,"tweak":{"opVel":30,"velLvl":-70},"reason":"model beats network on held-out notes (20.7 vs 21.0; by the plucked lab 5.4 vs 14.2)","needsHearing":false,"refit":false,"modelPreset":"Dulcimer, model"},
  {"prog":16,"name":"Drawbar Organ","label":"Drawbar organ","family":"Organ","cat":"Keys","group":"Organ","source":"model","preset":"Drawbar organ, model","sound":"Drawbar organ, model","light":"Drawbar organ, model","trim":0.9,"tweak":{"opVel":85},"reason":"no recordings held: tonewheels' own gears, drawbars 3 dB a step, a slow speaker; judged by physics and rails","needsHearing":false,"refit":false,"modelPreset":"Drawbar organ, model"},
  {"prog":17,"name":"Percussive Organ","label":"Percussive organ","family":"Organ","cat":"Keys","group":"Organ","source":"model","preset":"Percussion organ, model","sound":"Percussion organ, model","light":"Percussion organ, model","trim":1.4,"tweak":{"opVel":100},"reason":"no recordings held: the third harmonic struck and gone, contacts' click, the scanner's chorus; judged by physics and rails","needsHearing":false,"refit":false,"modelPreset":"Percussion organ, model"},
  {"prog":18,"name":"Rock Organ","label":"Rock organ","family":"Organ","cat":"Keys","group":"Organ","source":"model","preset":"Rock organ, model","sound":"Rock organ, model","light":"Rock organ, model","trim":-2.5,"reason":"no recordings held: every key into one valve amplifier and one turning speaker; judged by physics and rails","needsHearing":false,"refit":false,"modelPreset":"Rock organ, model"},
  {"prog":19,"name":"Church Organ","label":"Church organ","family":"Organ","cat":"Keys","group":"Organ","source":"model","preset":"Pipe organ, model","sound":"Pipe organ, model","light":"Church organ, sampled","trim":1.6,"tweak":{"opVel":85},"reason":"model beats network on held-out notes (19 vs 20.7; 1.66% vs 1.39% CPU)","needsHearing":false,"refit":false,"modelPreset":"Pipe organ, model"},
  {"prog":20,"name":"Reed Organ","label":"Reed organ","family":"Organ","cat":"Keys","group":"Accordion and reeds","source":"model","preset":"Harmonium, model","sound":"Harmonium, model","light":"Harmonium, model","trim":9.5,"tweak":{"opVel":0,"velLvl":-64},"reason":"model beats network on held-out notes (17.2 vs 24.9; 0.46% vs 1.55% CPU)","needsHearing":false,"refit":false,"modelPreset":"Harmonium, model"},
  {"prog":21,"name":"Accordion","label":"Accordion","family":"Organ","cat":"Keys","group":"Accordion and reeds","source":"model","preset":"Accordion, model","sound":"Accordion, model","light":"Accordion, model","trim":4.6,"tweak":{"velLvl":-45},"reason":"model as near as network over all 34 takes of the held-out keys (17.8 vs 19.3); behind it on the three first takes alone (20.2 vs 12.7)","needsHearing":false,"refit":false,"modelPreset":"Accordion, model"},
  {"prog":22,"name":"Harmonica","label":"Harmonica","family":"Organ","cat":"Keys","group":"Accordion and reeds","source":"model","preset":"Harmonica, model","sound":"Harmonica, model","light":"Harmonica, model","trim":0.4,"reason":"model beats network on held-out notes (12.3 vs 31; 0.51% vs 1.43% CPU)","needsHearing":false,"refit":false,"modelPreset":"Harmonica, model"},
  {"prog":23,"name":"Tango Accordion","label":"Tango accordion","family":"Organ","cat":"Keys","group":"Accordion and reeds","source":"model","preset":"Bandoneon, model","sound":"Bandoneon, model","light":"Bandoneon, model","trim":-0.8,"tweak":{"velLvl":-45},"reason":"no recordings held: two tongues an octave apart and no tremolo; judged by physics and rails","needsHearing":false,"refit":false,"modelPreset":"Bandoneon, model"},
  {"prog":24,"name":"Acoustic Guitar (nylon)","label":"Nylon guitar","family":"Guitar","cat":"Guitar","group":"Acoustic guitar","source":"model","preset":"Nylon guitar, model","sound":"Nylon guitar, model","light":"Nylon guitar, model","trim":20.1,"tweak":{"velLvl":-18},"reason":"model beats network on held-out notes (17.9 vs 31.5; 0.29% vs 1.54% CPU)","needsHearing":false,"refit":false,"modelPreset":"Nylon guitar, model"},
  {"prog":25,"name":"Acoustic Guitar (steel)","label":"Steel guitar","family":"Guitar","cat":"Guitar","group":"Acoustic guitar","source":"model","preset":"Steel guitar, model","sound":"Steel guitar, model","light":"Steel guitar, model","trim":12.8,"tweak":{"velLvl":-15},"reason":"model beats network on held-out notes (12.7 vs 24.2; 0.44% vs 1.55% CPU)","needsHearing":false,"refit":false,"modelPreset":"Steel guitar, model"},
  {"prog":26,"name":"Electric Guitar (jazz)","label":"Jazz guitar","family":"Guitar","cat":"Guitar","group":"Electric guitar","source":"model","preset":"Electric guitar, model","sound":"Electric guitar, model","light":"Electric guitar, model","trim":22.3,"tweak":{"velLvl":-75},"reason":"model beats network on held-out notes (23.9 vs 28.5; 0.3% vs 1.46% CPU)","needsHearing":false,"refit":false,"modelPreset":"Electric guitar, model"},
  {"prog":27,"name":"Electric Guitar (clean)","label":"Clean guitar","family":"Guitar","cat":"Guitar","group":"Electric guitar","source":"model","preset":"Electric guitar, model","sound":"Electric guitar, model","light":"Electric guitar, model","trim":22.2,"tweak":{"velLvl":-75},"reason":"model beats network on held-out notes (9.4 vs 20.3; 0.3% vs 1.52% CPU)","needsHearing":false,"refit":false,"modelPreset":"Electric guitar, model"},
  {"prog":28,"name":"Electric Guitar (muted)","label":"Muted guitar","family":"Guitar","cat":"Guitar","group":"Electric guitar","source":"model","preset":"Muted guitar, model","sound":"Muted guitar, model","light":"Muted guitar, model","trim":15.7,"tweak":{"opVel":60,"velLvl":-65},"reason":"model beats network on 20 held-out notes (6.3 vs 15.9, by the plucked lab); the network holds the note, which is what a muted string does not do","needsHearing":false,"refit":false,"modelPreset":"Muted guitar, model"},
  {"prog":29,"name":"Overdriven Guitar","label":"Overdriven guitar","family":"Guitar","cat":"Guitar","group":"Electric guitar","source":"model","preset":"Overdriven guitar, model","sound":"Overdriven guitar, model","light":"Overdriven guitar, model","trim":6.6,"reason":"the modelled guitar through the modelled amplifier: its long spectrum 3.5 dB from produced guitars, the network 6.5","needsHearing":true,"refit":false,"modelPreset":"Overdriven guitar, model","hearingKind":"unmeasured-model"},
  {"prog":30,"name":"Distortion Guitar","label":"Distortion guitar","family":"Guitar","cat":"Guitar","group":"Electric guitar","source":"model","preset":"Distortion guitar, model","sound":"Distortion guitar, model","light":"Distortion guitar, model","trim":3.2,"reason":"the modelled guitar through the modelled amplifier: its long spectrum 2.0 dB from produced guitars, the network 4.2","needsHearing":true,"refit":false,"modelPreset":"Distortion guitar, model","hearingKind":"unmeasured-model"},
  {"prog":31,"name":"Guitar Harmonics","label":"Guitar harmonics","family":"Guitar","cat":"Guitar","group":"Electric guitar","source":"model","preset":"Guitar harmonics, model","sound":"Guitar harmonics, model","light":"Guitar harmonics, model","trim":14.8,"tweak":{"velLvl":-50},"reason":"model beats network on 3 held-out notes (15.7 vs 36.8)","needsHearing":false,"refit":false,"modelPreset":"Guitar harmonics, model"},
  {"prog":32,"name":"Acoustic Bass","label":"Acoustic bass","family":"Bass","cat":"Bass","group":"Upright bass","source":"model","preset":"Upright bass, model","sound":"Upright bass, model","light":"Upright bass, model","trim":9,"reason":"model beats network on held-out notes (14.9 vs 34.6; 0.43% vs 1.51% CPU)","needsHearing":false,"refit":false,"modelPreset":"Upright bass, model"},
  {"prog":33,"name":"Electric Bass (finger)","label":"Finger bass","family":"Bass","cat":"Bass","group":"Electric bass","source":"model","preset":"Finger bass, model","sound":"Finger bass, model","light":"Finger bass, model","trim":9.9,"reason":"model beats network on held-out notes (17.0 vs 33.3); the notes past the last fret now sound","needsHearing":false,"refit":false,"playabilityFix":true,"modelPreset":"Finger bass, model"},
  {"prog":34,"name":"Electric Bass (pick)","label":"Picked bass","family":"Bass","cat":"Bass","group":"Electric bass","source":"model","preset":"Picked bass, model","sound":"Picked bass, model","light":"Picked bass, model","trim":14.3,"reason":"model beats network on held-out notes (13.4 vs 29.4; 0.42% vs 1.54% CPU)","needsHearing":false,"refit":false,"modelPreset":"Picked bass, model"},
  {"prog":35,"name":"Fretless Bass","label":"Fretless bass","family":"Bass","cat":"Bass","group":"Electric bass","source":"model","preset":"Fretless bass, model","sound":"Fretless bass, model","light":"Fretless bass, model","trim":9.7,"reason":"model beats network on 14 held-out notes (7.1 vs 31.9)","needsHearing":false,"refit":false,"modelPreset":"Fretless bass, model"},
  {"prog":36,"name":"Slap Bass 1","label":"Slap bass 1","family":"Bass","cat":"Bass","group":"Electric bass","source":"model","preset":"Slap bass, model","sound":"Slap bass, model","light":"Slap bass, model","trim":8.6,"tweak":{"velLvl":15},"reason":"model beats network on 11 held-out notes (12.8 vs 30.8)","needsHearing":false,"refit":false,"modelPreset":"Slap bass, model"},
  {"prog":37,"name":"Slap Bass 2","label":"Slap bass 2","family":"Bass","cat":"Bass","group":"Electric bass","source":"model","preset":"Popped bass, model","sound":"Popped bass, model","light":"Popped bass, model","trim":9.9,"reason":"model beats network on 12 held-out notes (11.5 vs 30.9)","needsHearing":false,"refit":false,"modelPreset":"Popped bass, model"},
  {"prog":38,"name":"Synth Bass 1","label":"Synth bass 1","family":"Bass","cat":"Bass","group":"Synth bass","source":"synth","preset":"GM synth bass 1","sound":"GM synth bass 1","light":"GM synth bass 1","trim":-7,"reason":"ordinary synth patch (NaN% vs 1.56% CPU; unheard by a person yet)","needsHearing":true,"hearingKind":"synth","refit":false},
  {"prog":39,"name":"Synth Bass 2","label":"Synth bass 2","family":"Bass","cat":"Bass","group":"Synth bass","source":"synth","preset":"GM synth bass 2","sound":"GM synth bass 2","light":"GM synth bass 2","trim":-9.1,"reason":"ordinary synth patch (NaN% vs 1.67% CPU; unheard by a person yet)","needsHearing":true,"hearingKind":"synth","refit":false},
  {"prog":40,"name":"Violin","label":"Violin","family":"Strings","cat":"Strings","group":"Violin","source":"model","preset":"Violin, model","sound":"Violin, model","light":"Violin, sampled","trim":4.8,"tweak":{"fine":1,"velLvl":-20},"reason":"held-out notes cannot decide: median 20.3 vs 20.4, mean 21.2 vs 20.1, six notes; the model has the bow, the wood and the vibrato (0.51% vs 1.51% CPU)","needsHearing":false,"refit":false,"modelPreset":"Violin, model"},
  {"prog":41,"name":"Viola","label":"Viola","family":"Strings","cat":"Strings","group":"Viola","source":"model","preset":"Viola, model","sound":"Viola, model","light":"Violin, sampled","trim":6.2,"reason":"held-out notes cannot decide: median 30.2 vs 31.3, mean 33.7 vs 31.9, four notes; the model has the bow, the wood and the vibrato (0.5% vs 1.64% CPU)","needsHearing":false,"refit":false,"modelPreset":"Viola, model"},
  {"prog":42,"name":"Cello","label":"Cello","family":"Strings","cat":"Strings","group":"Cello","source":"model","preset":"Cello, model","sound":"Cello, model","light":"Cello, sampled","trim":5,"reason":"model beats network on held-out notes (26.8 vs 28.2; 0.5% vs 1.46% CPU)","needsHearing":false,"refit":false,"modelPreset":"Cello, model"},
  {"prog":43,"name":"Contrabass","label":"Contrabass","family":"Strings","cat":"Strings","group":"Double bass","source":"model","preset":"Double bass, model","sound":"Double bass, model","light":"Low cello, sampled","trim":9.8,"reason":"model beats network on held-out notes (19 vs 23.3; 0.57% vs 1.58% CPU)","needsHearing":false,"refit":false,"modelPreset":"Double bass, model"},
  {"prog":44,"name":"Tremolo Strings","label":"Tremolo strings","family":"Strings","cat":"Strings","group":"Section","source":"model","preset":"Tremolo strings, model","sound":"Tremolo strings, model","light":"Tremolo strings, sampled","trim":0,"reason":"model beats network on two held-out double bass tremolos (26.5 vs 30.8 over eight renders; 1.85% vs 1.68% CPU)","needsHearing":false,"refit":false,"modelPreset":"Tremolo strings, model"},
  {"prog":45,"name":"Pizzicato Strings","label":"Pizzicato strings","family":"Strings","cat":"Strings","group":"Section","source":"model","preset":"Pizzicato strings, model","sound":"Pizzicato strings, model","light":"Pizzicato, sampled","trim":4.1,"tweak":{"velLvl":5},"reason":"model beats network on two held-out plucked double bass notes (34.3 vs 46.6; 1.29% vs 1.63% CPU)","needsHearing":false,"refit":false,"modelPreset":"Pizzicato strings, model"},
  {"prog":46,"name":"Orchestral Harp","label":"Orchestral harp","family":"Strings","cat":"Guitar","group":"Harps and zithers","source":"model","preset":"Harp, model","sound":"Harp, model","light":"Harp, model","trim":15.5,"tweak":{"velLvl":-12},"reason":"model beats network on held-out notes (18.1 vs 26.6; 0.41% vs 1.53% CPU)","needsHearing":false,"refit":false,"modelPreset":"Harp, model"},
  {"prog":47,"name":"Timpani","label":"Timpani","family":"Strings","cat":"Drums","group":"Tuned drum","source":"model","preset":"Kettle drum, built","sound":"Kettle drum, built","light":"Kettle drum, built","trim":5.6,"tweak":{"fine":8},"reason":"model beats network on held-out notes (25.3 vs 43.4; 2.23% vs 1.71% CPU)","needsHearing":false,"refit":false,"modelPreset":"Kettle drum, built"},
  {"prog":48,"name":"String Ensemble 1","label":"String ensemble 1","family":"Ensemble","cat":"Strings","group":"Section","source":"model","preset":"String ensemble, model","sound":"String ensemble, model","light":"String section, sampled","trim":-2,"reason":"no recordings to score: the model has eight players a section, each with their own time, tuning, vibrato and body (2.36% vs 1.6% CPU)","needsHearing":true,"refit":false,"modelPreset":"String ensemble, model"},
  {"prog":49,"name":"String Ensemble 2","label":"String ensemble 2","family":"Ensemble","cat":"Strings","group":"Section","source":"model","preset":"Slow strings, model","sound":"Slow strings, model","light":"Slow strings, sampled","trim":-0.3,"reason":"no recordings to score: the same sections with long soft bows (1.86% vs 1.58% CPU)","needsHearing":true,"refit":false,"modelPreset":"Slow strings, model"},
  {"prog":50,"name":"Synth Strings 1","label":"Synth strings 1","family":"Ensemble","cat":"Strings","group":"Synth strings","source":"synth","preset":"GM synth strings 1","sound":"GM synth strings 1","light":"GM synth strings 1","trim":-5.3,"reason":"ordinary synth patch (NaN% vs 1.47% CPU; unheard by a person yet)","needsHearing":true,"hearingKind":"synth","refit":false},
  {"prog":51,"name":"Synth Strings 2","label":"Synth strings 2","family":"Ensemble","cat":"Strings","group":"Synth strings","source":"synth","preset":"GM synth strings 2","sound":"GM synth strings 2","light":"GM synth strings 2","trim":-0.5,"reason":"ordinary synth patch (NaN% vs 1.56% CPU; unheard by a person yet)","needsHearing":true,"hearingKind":"synth","refit":false},
  {"prog":52,"name":"Choir Aahs","label":"Choir aahs","family":"Ensemble","cat":"Voice","group":"Choir","source":"model","preset":"Choir aahs, model","sound":"Choir aahs, model","light":"Choir aahs, model","trim":-2.2,"tweak":{"velLvl":20},"reason":"model beats network on held-out notes (19.2 vs 24.4): eight singers","needsHearing":false,"refit":false,"modelPreset":"Choir aahs, model"},
  {"prog":53,"name":"Voice Oohs","label":"Voice oohs","family":"Ensemble","cat":"Voice","group":"Choir","source":"model","preset":"Choir oohs, model","sound":"Choir oohs, model","light":"Choir oohs, model","trim":-2.4,"tweak":{"velLvl":20},"reason":"model beats network on held-out notes (26.2 vs 33.9): four singers, the note's centre kept","needsHearing":false,"refit":false,"modelPreset":"Choir oohs, model"},
  {"prog":54,"name":"Synth Choir","label":"Synth choir","family":"Ensemble","cat":"Voice","group":"Choir","source":"synth","preset":"GM synth choir","sound":"GM synth choir","light":"GM synth choir","trim":-6.1,"reason":"ordinary synth patch (NaN% vs 1.47% CPU; unheard by a person yet)","needsHearing":true,"hearingKind":"synth","refit":false},
  {"prog":55,"name":"Orchestra Hit","label":"Orchestra hit","family":"Ensemble","cat":"Texture","group":"Hits and sweeps","source":"model","preset":"Orchestra hit, model","sound":"Orchestra hit, model","light":"Orchestra hit, model","trim":11,"reason":"model: 50 of our own players and sections on one scored stroke, played back by key as an early sampler did; louder than its neighbours on purpose","needsHearing":false,"refit":false,"modelPreset":"Orchestra hit, model"},
  {"prog":56,"name":"Trumpet","label":"Trumpet","family":"Brass","cat":"Brass","group":"Trumpet","source":"model","preset":"Trumpet, model","sound":"Trumpet, model","light":"Trumpet, model","trim":10.7,"tweak":{"velLvl":-30},"reason":"model beats network on held-out notes (8.8 vs 13.2; 1.04% vs 1.66% CPU)","needsHearing":false,"refit":false,"modelPreset":"Trumpet, model"},
  {"prog":57,"name":"Trombone","label":"Trombone","family":"Brass","cat":"Brass","group":"Trombone","source":"model","preset":"Trombone, model","sound":"Trombone, model","light":"Trombone, model","trim":18.9,"tweak":{"velLvl":-45},"reason":"model beats network on held-out notes (12.4 vs 14.4 on the first player, 14.8 vs 18.1 on a second; 0.91% vs 2.29% CPU)","needsHearing":false,"refit":false,"modelPreset":"Trombone, model"},
  {"prog":58,"name":"Tuba","label":"Tuba","family":"Brass","cat":"Brass","group":"Tuba","source":"model","preset":"Tuba, model","sound":"Tuba, model","light":"Tuba, model","trim":16.6,"tweak":{"velLvl":-30,"fine":-4},"reason":"model beats network on held-out notes (17.1 vs 22.8; 0.50% vs 1.45% CPU)","needsHearing":false,"refit":false,"modelPreset":"Tuba, model"},
  {"prog":59,"name":"Muted Trumpet","label":"Muted trumpet","family":"Brass","cat":"Brass","group":"Trumpet","source":"model","preset":"Muted trumpet, model","sound":"Muted trumpet, model","light":"Muted trumpet, model","trim":15.4,"tweak":{"velLvl":-15},"reason":"one held-out note cannot decide (26.5 vs 22.7, the harmonics alike); a harmon mute with its stem out (0.80% vs 1.40% CPU)","needsHearing":true,"hearingKind":"model","refit":false,"modelPreset":"Muted trumpet, model"},
  {"prog":60,"name":"French Horn","label":"French horn","family":"Brass","cat":"Brass","group":"Horn","source":"model","preset":"French horn, model","sound":"French horn, model","light":"French horn, model","trim":16.6,"tweak":{"velLvl":-15},"reason":"model beats network on held-out notes (12.4 vs 21; 1.05% vs 1.44% CPU)","needsHearing":false,"refit":false,"modelPreset":"French horn, model"},
  {"prog":61,"name":"Brass Section","label":"Brass section","family":"Brass","cat":"Brass","group":"Section","source":"model","preset":"Brass section, model","sound":"Brass section, model","light":"Brass section, model","trim":3.9,"tweak":{"velLvl":45},"reason":"two independent trumpets and a trombone, with staggered attacks","needsHearing":true,"hearingKind":"model","refit":false,"modelPreset":"Brass section, model"},
  {"prog":62,"name":"Synth Brass 1","label":"Synth brass 1","family":"Brass","cat":"Brass","group":"Synth brass","source":"synth","preset":"GM synth brass 1","sound":"GM synth brass 1","light":"GM synth brass 1","trim":-7.1,"reason":"ordinary synth patch (NaN% vs 1.47% CPU; unheard by a person yet)","needsHearing":true,"hearingKind":"synth","refit":false},
  {"prog":63,"name":"Synth Brass 2","label":"Synth brass 2","family":"Brass","cat":"Brass","group":"Synth brass","source":"synth","preset":"GM synth brass 2","sound":"GM synth brass 2","light":"GM synth brass 2","trim":-5.3,"reason":"ordinary synth patch (NaN% vs 1.48% CPU; unheard by a person yet)","needsHearing":true,"hearingKind":"synth","refit":false},
  {"prog":64,"name":"Soprano Sax","label":"Soprano sax","family":"Reed","cat":"Woodwind","group":"Saxophone","source":"model","preset":"Soprano sax, model","sound":"Soprano sax, model","light":"Soprano sax, model","trim":11,"tweak":{"velLvl":-45},"reason":"model beats network on held-out notes (14.2 vs 16.6; 0.67% vs 1.46% CPU)","needsHearing":false,"refit":false,"modelPreset":"Soprano sax, model"},
  {"prog":65,"name":"Alto Sax","label":"Alto sax","family":"Reed","cat":"Woodwind","group":"Saxophone","source":"model","preset":"Alto sax, model","sound":"Alto sax, model","light":"Alto sax, model","trim":11.5,"tweak":{"velLvl":-45},"reason":"model beats network on held-out notes (16.4 vs 17; 0.7% vs 1.48% CPU)","needsHearing":false,"refit":false,"modelPreset":"Alto sax, model"},
  {"prog":66,"name":"Tenor Sax","label":"Tenor sax","family":"Reed","cat":"Woodwind","group":"Saxophone","source":"model","preset":"Tenor sax, model","sound":"Tenor sax, model","light":"Tenor sax, model","trim":17.3,"tweak":{"velLvl":-60},"reason":"model beats network on held-out notes (14.2 vs 19.3; 0.71% vs 1.5% CPU)","needsHearing":false,"refit":false,"modelPreset":"Tenor sax, model"},
  {"prog":67,"name":"Baritone Sax","label":"Baritone sax","family":"Reed","cat":"Woodwind","group":"Saxophone","source":"model","preset":"Baritone sax, model","sound":"Baritone sax, model","light":"Baritone sax, model","trim":2.6,"tweak":{"velLvl":30},"reason":"model beats network on held-out notes (12.5 vs 14.5; 0.67% vs 1.54% CPU)","needsHearing":false,"refit":false,"modelPreset":"Baritone sax, model"},
  {"prog":68,"name":"Oboe","label":"Oboe","family":"Reed","cat":"Woodwind","group":"Oboe and bassoon","source":"model","preset":"Oboe, model","sound":"Oboe, model","light":"Oboe, model","trim":6.1,"tweak":{"velLvl":-15},"reason":"model beats network on held-out notes (13.4 vs 15.8; 0.68% vs 1.36% CPU)","needsHearing":false,"refit":false,"modelPreset":"Oboe, model"},
  {"prog":69,"name":"English Horn","label":"English horn","family":"Reed","cat":"Woodwind","group":"Oboe and bassoon","source":"model","preset":"English horn, model","sound":"English horn, model","light":"English horn, model","trim":2.3,"reason":"as good on held-out notes (17.1 vs 15.5 median, 16 vs 16.2 mean) (0.64% vs 1.50% CPU)","needsHearing":true,"hearingKind":"model","refit":false,"modelPreset":"English horn, model"},
  {"prog":70,"name":"Bassoon","label":"Bassoon","family":"Reed","cat":"Woodwind","group":"Oboe and bassoon","source":"model","preset":"Bassoon, model","sound":"Bassoon, model","light":"Bassoon, model","trim":-1.9,"reason":"model beats network on held-out notes (19.9 vs 26.8; 0.72% vs 1.51% CPU)","needsHearing":false,"refit":false,"modelPreset":"Bassoon, model"},
  {"prog":71,"name":"Clarinet","label":"Clarinet","family":"Reed","cat":"Woodwind","group":"Clarinet","source":"model","preset":"Clarinet, model","sound":"Clarinet, model","light":"Clarinet, model","trim":4.8,"tweak":{"velLvl":-45},"reason":"model beats network on held-out notes (14.6 vs 22.8; 0.67% vs 1.49% CPU)","needsHearing":false,"refit":false,"modelPreset":"Clarinet, model"},
  {"prog":72,"name":"Piccolo","label":"Piccolo","family":"Pipe","cat":"Woodwind","group":"Flute","source":"model","preset":"Piccolo, model","sound":"Piccolo, model","light":"Piccolo, model","trim":7.9,"tweak":{"velLvl":-30},"reason":"as good on held-out notes (57.3 vs 56.9 median, 48.7 vs 52.9 mean; harmonics nearer) (0.78% vs 1.19% CPU)","needsHearing":false,"refit":false,"modelPreset":"Piccolo, model"},
  {"prog":73,"name":"Flute","label":"Flute","family":"Pipe","cat":"Woodwind","group":"Flute","source":"model","preset":"Flute, model","sound":"Flute, model","light":"Flute, model","trim":8.8,"tweak":{"velLvl":-45},"reason":"model beats network on held-out notes (12.5 vs 16.8; 0.74% vs 1.44% CPU)","needsHearing":false,"refit":false,"modelPreset":"Flute, model"},
  {"prog":74,"name":"Recorder","label":"Recorder","family":"Pipe","cat":"Woodwind","group":"Flute","source":"model","preset":"Recorder, model","sound":"Recorder, model","light":"Recorder, model","trim":0.5,"tweak":{"velLvl":15},"reason":"model matches network on held-out notes (22 vs 22 on a soprano, 21 vs 22.3 on a second set; 0.61% vs 1.40% CPU)","needsHearing":false,"refit":false,"modelPreset":"Recorder, model"},
  {"prog":75,"name":"Pan Flute","label":"Pan flute","family":"Pipe","cat":"Woodwind","group":"Flute","source":"model","preset":"Pan pipes, model","sound":"Pan pipes, model","light":"Pan pipes, model","trim":0.2,"tweak":{"velLvl":15},"reason":"model beats network on held-out notes (15.1 vs 19.2; 0.75% vs 1.33% CPU)","needsHearing":false,"refit":false,"modelPreset":"Pan pipes, model"},
  {"prog":76,"name":"Blown Bottle","label":"Blown bottle","family":"Pipe","cat":"Woodwind","group":"Flute","source":"model","preset":"Blown bottle, model","sound":"Blown bottle, model","light":"Blown bottle, model","trim":16,"tweak":{"velLvl":-45},"reason":"nearer than the network to the one note there is, which it was set by (14.5 vs 20.9; 0.60% vs 1.49% CPU)","needsHearing":true,"hearingKind":"model","refit":false,"modelPreset":"Blown bottle, model"},
  {"prog":77,"name":"Shakuhachi","label":"Shakuhachi","family":"Pipe","cat":"Woodwind","group":"Flute","source":"model","preset":"Shakuhachi, model","sound":"Shakuhachi, model","light":"Shakuhachi, model","trim":14.6,"tweak":{"velLvl":-45},"reason":"model beats network on held-out notes (8.5 vs 20.3; 0.64% vs 1.41% CPU)","needsHearing":false,"refit":false,"modelPreset":"Shakuhachi, model"},
  {"prog":78,"name":"Whistle","label":"Whistle","family":"Pipe","cat":"Woodwind","group":"Flute","source":"model","preset":"Whistle, model","sound":"Whistle, model","light":"Whistle, model","trim":6.8,"tweak":{"velLvl":15},"reason":"model beats network on held-out notes (13 vs 38.6; 0.60% vs 1.33% CPU)","needsHearing":false,"refit":false,"modelPreset":"Whistle, model"},
  {"prog":79,"name":"Ocarina","label":"Ocarina","family":"Pipe","cat":"Woodwind","group":"Flute","source":"model","preset":"Ocarina, model","sound":"Ocarina, model","light":"Ocarina, model","trim":2.8,"reason":"model matches network on held-out notes (32 vs 31.5) and is 2.3x cheaper (0.61% vs 1.42% CPU)","needsHearing":false,"refit":false,"modelPreset":"Ocarina, model"},
  {"prog":80,"name":"Lead 1 (square)","label":"Square lead","family":"Synth Lead","cat":"Synth","group":"Lead","source":"synth","preset":"GM square lead","sound":"GM square lead","light":"GM square lead","trim":-8,"reason":"ordinary synth patch (NaN% vs 1.46% CPU; unheard by a person yet)","needsHearing":true,"hearingKind":"synth","refit":false},
  {"prog":81,"name":"Lead 2 (sawtooth)","label":"Saw lead","family":"Synth Lead","cat":"Synth","group":"Lead","source":"synth","preset":"GM saw lead","sound":"GM saw lead","light":"GM saw lead","trim":-3.1,"reason":"ordinary synth patch (NaN% vs 1.58% CPU; unheard by a person yet)","needsHearing":true,"hearingKind":"synth","refit":false},
  {"prog":82,"name":"Lead 3 (calliope)","label":"Calliope lead","family":"Synth Lead","cat":"Synth","group":"Lead","source":"synth","preset":"GM calliope lead","sound":"GM calliope lead","light":"GM calliope lead","trim":-3.6,"reason":"ordinary synth patch (NaN% vs 1.54% CPU; unheard by a person yet)","needsHearing":true,"hearingKind":"synth","refit":false},
  {"prog":83,"name":"Lead 4 (chiff)","label":"Chiff lead","family":"Synth Lead","cat":"Synth","group":"Lead","source":"synth","preset":"GM chiff lead","sound":"GM chiff lead","light":"GM chiff lead","trim":-12.9,"reason":"ordinary synth patch (NaN% vs 1.53% CPU; unheard by a person yet)","needsHearing":true,"hearingKind":"synth","refit":false},
  {"prog":84,"name":"Lead 5 (charang)","label":"Charang lead","family":"Synth Lead","cat":"Synth","group":"Lead","source":"synth","preset":"GM charang lead","sound":"GM charang lead","light":"GM charang lead","trim":-4.4,"reason":"ordinary synth patch (NaN% vs 1.53% CPU; unheard by a person yet)","needsHearing":true,"hearingKind":"synth","refit":false},
  {"prog":85,"name":"Lead 6 (voice)","label":"Voice lead","family":"Synth Lead","cat":"Synth","group":"Lead","source":"synth","preset":"GM voice lead","sound":"GM voice lead","light":"GM voice lead","trim":-9.7,"reason":"ordinary synth patch (NaN% vs 1.54% CPU; unheard by a person yet)","needsHearing":true,"hearingKind":"synth","refit":false},
  {"prog":86,"name":"Lead 7 (fifths)","label":"Fifths lead","family":"Synth Lead","cat":"Synth","group":"Lead","source":"synth","preset":"GM fifths lead","sound":"GM fifths lead","light":"GM fifths lead","trim":-5.7,"reason":"ordinary synth patch (NaN% vs 1.51% CPU; unheard by a person yet)","needsHearing":true,"hearingKind":"synth","refit":false},
  {"prog":87,"name":"Lead 8 (bass + lead)","label":"Bass and lead","family":"Synth Lead","cat":"Synth","group":"Lead","source":"synth","preset":"GM bass and lead","sound":"GM bass and lead","light":"GM bass and lead","trim":-7.9,"reason":"ordinary synth patch (NaN% vs 1.54% CPU; unheard by a person yet)","needsHearing":true,"hearingKind":"synth","refit":false},
  {"prog":88,"name":"Pad 1 (new age)","label":"New age pad","family":"Synth Pad","cat":"Synth","group":"Pad","source":"synth","preset":"GM new age pad","sound":"GM new age pad","light":"GM new age pad","trim":-1.7,"reason":"ordinary synth patch (NaN% vs 1.49% CPU; unheard by a person yet)","needsHearing":true,"hearingKind":"synth","refit":false},
  {"prog":89,"name":"Pad 2 (warm)","label":"Warm pad","family":"Synth Pad","cat":"Synth","group":"Pad","source":"synth","preset":"GM warm pad","sound":"GM warm pad","light":"GM warm pad","trim":-3.6,"reason":"ordinary synth patch (NaN% vs 1.68% CPU; unheard by a person yet)","needsHearing":true,"hearingKind":"synth","refit":false},
  {"prog":90,"name":"Pad 3 (polysynth)","label":"Poly pad","family":"Synth Pad","cat":"Synth","group":"Pad","source":"synth","preset":"GM polysynth pad","sound":"GM polysynth pad","light":"GM polysynth pad","trim":-3.7,"reason":"ordinary synth patch (NaN% vs 1.58% CPU; unheard by a person yet)","needsHearing":true,"hearingKind":"synth","refit":false},
  {"prog":91,"name":"Pad 4 (choir)","label":"Choir pad","family":"Synth Pad","cat":"Synth","group":"Pad","source":"synth","preset":"GM choir pad","sound":"GM choir pad","light":"GM choir pad","trim":6.1,"reason":"ordinary synth patch (NaN% vs 1.59% CPU; unheard by a person yet)","needsHearing":true,"hearingKind":"synth","refit":false},
  {"prog":92,"name":"Pad 5 (bowed)","label":"Bowed pad","family":"Synth Pad","cat":"Synth","group":"Pad","source":"synth","preset":"GM bowed pad","sound":"GM bowed pad","light":"GM bowed pad","trim":-4.9,"reason":"ordinary synth patch (NaN% vs 1.52% CPU; unheard by a person yet)","needsHearing":true,"hearingKind":"synth","refit":false},
  {"prog":93,"name":"Pad 6 (metallic)","label":"Metallic pad","family":"Synth Pad","cat":"Synth","group":"Pad","source":"synth","preset":"GM metallic pad","sound":"GM metallic pad","light":"GM metallic pad","trim":-5.1,"reason":"ordinary synth patch (NaN% vs 1.57% CPU; unheard by a person yet)","needsHearing":true,"hearingKind":"synth","refit":false},
  {"prog":94,"name":"Pad 7 (halo)","label":"Halo pad","family":"Synth Pad","cat":"Synth","group":"Pad","source":"synth","preset":"GM halo pad","sound":"GM halo pad","light":"GM halo pad","trim":-7.4,"reason":"ordinary synth patch (NaN% vs 1.46% CPU; unheard by a person yet)","needsHearing":true,"hearingKind":"synth","refit":false},
  {"prog":95,"name":"Pad 8 (sweep)","label":"Sweep pad","family":"Synth Pad","cat":"Synth","group":"Pad","source":"synth","preset":"GM sweep pad","sound":"GM sweep pad","light":"GM sweep pad","trim":-2.1,"reason":"ordinary synth patch (NaN% vs 1.53% CPU; unheard by a person yet)","needsHearing":true,"hearingKind":"synth","refit":false},
  {"prog":96,"name":"FX 1 (rain)","label":"Rain","family":"Synth FX","cat":"Texture","group":"Atmosphere","source":"synth","preset":"GM rain","sound":"GM rain","light":"GM rain","trim":-4.8,"reason":"ordinary synth patch (NaN% vs 1.51% CPU; unheard by a person yet)","needsHearing":true,"hearingKind":"synth","refit":false},
  {"prog":97,"name":"FX 2 (soundtrack)","label":"Soundtrack","family":"Synth FX","cat":"Texture","group":"Atmosphere","source":"synth","preset":"GM soundtrack","sound":"GM soundtrack","light":"GM soundtrack","trim":-0.4,"reason":"ordinary synth patch (NaN% vs 1.54% CPU; unheard by a person yet)","needsHearing":true,"hearingKind":"synth","refit":false},
  {"prog":98,"name":"FX 3 (crystal)","label":"Crystal","family":"Synth FX","cat":"Texture","group":"Atmosphere","source":"synth","preset":"GM crystal","sound":"GM crystal","light":"GM crystal","trim":-6.7,"reason":"ordinary synth patch (NaN% vs 1.54% CPU; unheard by a person yet)","needsHearing":true,"hearingKind":"synth","refit":false},
  {"prog":99,"name":"FX 4 (atmosphere)","label":"Atmosphere","family":"Synth FX","cat":"Texture","group":"Atmosphere","source":"synth","preset":"GM atmosphere","sound":"GM atmosphere","light":"GM atmosphere","trim":0.1,"reason":"ordinary synth patch (NaN% vs 1.5% CPU; unheard by a person yet)","needsHearing":true,"hearingKind":"synth","refit":false},
  {"prog":100,"name":"FX 5 (brightness)","label":"Brightness","family":"Synth FX","cat":"Texture","group":"Atmosphere","source":"synth","preset":"GM brightness","sound":"GM brightness","light":"GM brightness","trim":-7.4,"reason":"ordinary synth patch (NaN% vs 1.51% CPU; unheard by a person yet)","needsHearing":true,"hearingKind":"synth","refit":false},
  {"prog":101,"name":"FX 6 (goblins)","label":"Goblins","family":"Synth FX","cat":"Texture","group":"Atmosphere","source":"synth","preset":"GM goblins","sound":"GM goblins","light":"GM goblins","trim":-1.9,"reason":"ordinary synth patch (NaN% vs 1.48% CPU; unheard by a person yet)","needsHearing":true,"hearingKind":"synth","refit":false},
  {"prog":102,"name":"FX 7 (echoes)","label":"Echoes","family":"Synth FX","cat":"Texture","group":"Atmosphere","source":"synth","preset":"GM echoes","sound":"GM echoes","light":"GM echoes","trim":-5.2,"reason":"ordinary synth patch (NaN% vs 1.5% CPU; unheard by a person yet)","needsHearing":true,"hearingKind":"synth","refit":false},
  {"prog":103,"name":"FX 8 (sci-fi)","label":"Sci-fi","family":"Synth FX","cat":"Texture","group":"Atmosphere","source":"synth","preset":"GM sci-fi","sound":"GM sci-fi","light":"GM sci-fi","trim":-2.6,"reason":"ordinary synth patch (NaN% vs 1.47% CPU; unheard by a person yet)","needsHearing":true,"hearingKind":"synth","refit":false},
  {"prog":104,"name":"Sitar","label":"Sitar","family":"Ethnic","cat":"Guitar","group":"Lutes","source":"model","preset":"Sitar, model","sound":"Sitar, model","light":"Sitar, model","trim":18,"reason":"model beats network on held-out notes (17.0 vs 18.1), the string now touching its bridge","needsHearing":false,"refit":false,"modelPreset":"Sitar, model"},
  {"prog":105,"name":"Banjo","label":"Banjo","family":"Ethnic","cat":"Guitar","group":"Lutes","source":"model","preset":"Banjo, model","sound":"Banjo, model","light":"Banjo, model","trim":9.4,"tweak":{"velLvl":-22},"reason":"model beats network on held-out notes (35.3 vs 46.3; 0.27% vs 1.52% CPU)","needsHearing":false,"refit":false,"modelPreset":"Banjo, model"},
  {"prog":106,"name":"Shamisen","label":"Shamisen","family":"Ethnic","cat":"Guitar","group":"Lutes","source":"model","preset":"Shamisen, model","sound":"Shamisen, model","light":"Shamisen, model","trim":12.5,"tweak":{"opVel":60,"velLvl":-50},"reason":"no recording: strings and skin worked out; it dies away as a shamisen does and the network does not","needsHearing":true,"refit":false,"modelPreset":"Shamisen, model","hearingKind":"unmeasured-model"},
  {"prog":107,"name":"Koto","label":"Koto","family":"Ethnic","cat":"Guitar","group":"Harps and zithers","source":"model","preset":"Koto, model","sound":"Koto, model","light":"Koto, model","trim":10.5,"tweak":{"velLvl":-35},"reason":"model beats network on 8 held-out notes (15.1 vs 24.7)","needsHearing":false,"refit":false,"modelPreset":"Koto, model"},
  {"prog":108,"name":"Kalimba","label":"Kalimba","family":"Ethnic","cat":"Mallets","group":"Music box","source":"model","preset":"Kalimba, model","sound":"Kalimba, model","light":"Kalimba, model","trim":3.2,"tweak":{"velLvl":-18},"reason":"model beats network on held-out notes (18.3 vs 33; 0.16% vs 1.7% CPU)","needsHearing":false,"refit":false,"modelPreset":"Kalimba, model"},
  {"prog":109,"name":"Bagpipe","label":"Bagpipe","family":"Ethnic","cat":"Woodwind","group":"Oboe and bassoon","source":"model","preset":"Bagpipe, model","sound":"Bagpipe, model","light":"Bagpipe, model","trim":-4.7,"tweak":{"velLvl":15},"reason":"model beats network on held-out notes (chanter alone, 12.7 vs 15.7) and has its drones (0.97% vs 1.53% CPU)","needsHearing":true,"hearingKind":"model","refit":false,"modelPreset":"Bagpipe, model"},
  {"prog":110,"name":"Fiddle","label":"Fiddle","family":"Ethnic","cat":"Strings","group":"Fiddles","source":"model","preset":"Fiddle, model","sound":"Fiddle, model","light":"Fiddle, sampled","lightTrim":-2,"trim":-11,"reason":"no recordings to score: the violin model bowed near the bridge, little vibrato (0.47% vs 1.65% CPU)","needsHearing":true,"refit":false,"modelPreset":"Fiddle, model"},
  {"prog":111,"name":"Shanai","label":"Shehnai","family":"Ethnic","cat":"Woodwind","group":"Oboe and bassoon","source":"model","preset":"Shehnai, model","sound":"Shehnai, model","light":"Shehnai, model","trim":4.7,"tweak":{"velLvl":-15},"reason":"model beats network on held-out notes (11 vs 29.1; 0.63% vs 1.40% CPU)","needsHearing":false,"refit":false,"modelPreset":"Shehnai, model"},
  {"prog":112,"name":"Tinkle Bell","label":"Tinkle bell","family":"Percussive","cat":"Mallets","group":"Bells","source":"model","preset":"Crotales, model","sound":"Crotales, model","light":"Crotales, model","trim":11.5,"tweak":{"velLvl":-44},"reason":"model beats network on held-out notes (36.7 vs 45.3; 0.12% vs 1.37% CPU)","needsHearing":false,"refit":false,"modelPreset":"Crotales, model"},
  {"prog":113,"name":"Agogo","label":"Agogo","family":"Percussive","cat":"Mallets","group":"Bells","source":"model","preset":"Agogo, model","sound":"Agogo, model","light":"Agogo, model","trim":8.5,"tweak":{"velLvl":-15},"reason":"model beats network on bells it was not fitted to (37.5 vs 53.9; 0.7% CPU)","needsHearing":true,"refit":false,"modelPreset":"Agogo, model"},
  {"prog":114,"name":"Steel Drums","label":"Steel drums","family":"Percussive","cat":"Mallets","group":"Mallets","source":"model","preset":"Steel pan, model","sound":"Steel pan, model","light":"Steel pan, model","trim":6.8,"tweak":{"velLvl":-45},"reason":"model beats network on held-out notes once refitted (22.4 vs 39.1 hard, 29.0 vs 36.2 middling, 56.6 vs 62.4 soft; 0.55% CPU)","needsHearing":true,"refit":false,"modelPreset":"Steel pan, model"},
  {"prog":115,"name":"Woodblock","label":"Woodblock","family":"Percussive","cat":"Mallets","group":"Mallets","source":"model","preset":"Woodblock, model","sound":"Woodblock, model","light":"Woodblock, model","trim":20,"tweak":{"velLvl":-66},"reason":"model beats network (45.5 vs 59.9, level with it an octave down; 0.6% CPU); some of these strokes were fitted","needsHearing":true,"refit":false,"modelPreset":"Woodblock, model","hearingKind":"unmeasured-model"},
  {"prog":116,"name":"Taiko Drum","label":"Taiko drum","family":"Percussive","cat":"Drums","group":"Tuned drum","source":"model","preset":"Taiko, model","sound":"Taiko, model","light":"Taiko, model","trim":8.3,"reason":"model worked out from published physics, no recording to judge by (0.7% CPU)","needsHearing":true,"refit":false,"modelPreset":"Taiko, model"},
  {"prog":117,"name":"Melodic Tom","label":"Melodic tom","family":"Percussive","cat":"Drums","group":"Tuned drum","source":"model","preset":"Melodic tom, model","sound":"Melodic tom, model","light":"Melodic tom, model","trim":3.6,"tweak":{"velLvl":-15},"reason":"model beats network, four of five strokes on drums it was not fitted to (24.7 vs 52.1; 0.7% CPU)","needsHearing":true,"refit":false,"modelPreset":"Melodic tom, model"},
  {"prog":118,"name":"Synth Drum","label":"Synth drum","family":"Percussive","cat":"Drums","group":"Tuned drum","source":"synth","preset":"GM synth drum","sound":"GM synth drum","light":"GM synth drum","trim":-1,"reason":"ordinary synth patch (NaN% vs 1.73% CPU; unheard by a person yet)","needsHearing":true,"hearingKind":"synth","refit":false,"modelPreset":"Init kit (tom)"},
  {"prog":119,"name":"Reverse Cymbal","label":"Reverse cymbal","family":"Percussive","cat":"Texture","group":"Hits and sweeps","source":"model","preset":"Reverse cymbal, model","sound":"Reverse cymbal, model","light":"Reverse cymbal, model","trim":10.2,"reason":"model: our crash cymbal run backwards to land on the beat (1.3% CPU); no recording to judge by","needsHearing":true,"refit":false,"modelPreset":"Reverse cymbal, model"},
  {"prog":120,"name":"Guitar Fret Noise","label":"Guitar fret noise","family":"Sound FX","cat":"Texture","group":"Hits and sweeps","source":"model","preset":"Fret noise, model","sound":"Fret noise, model","light":"Fret noise, model","trim":3.4,"reason":"model: a finger crossing the windings of a string (0.8% CPU); no recording to judge by","needsHearing":true,"refit":false,"modelPreset":"Fret noise, model"},
  {"prog":121,"name":"Breath Noise","label":"Breath noise","family":"Sound FX","cat":"Texture","group":"Hits and sweeps","source":"model","preset":"Breath noise, model","sound":"Breath noise, model","light":"Breath noise, model","trim":3,"reason":"model: air through a mouth, in then out (0.7% CPU); no recording to judge by","needsHearing":true,"refit":false,"modelPreset":"Breath noise, model"},
  {"prog":122,"name":"Seashore","label":"Seashore","family":"Sound FX","cat":"Texture","group":"Nature","source":"model","preset":"Seashore, model","sound":"Seashore, model","light":"Seashore, model","trim":5.8,"reason":"model: waves that break, run up and drag back (0.8% CPU); no recording to judge by","needsHearing":true,"refit":false,"modelPreset":"Seashore, model"},
  {"prog":123,"name":"Bird Tweet","label":"Bird tweet","family":"Sound FX","cat":"Texture","group":"Nature","source":"model","preset":"Bird tweet, model","sound":"Bird tweet, model","light":"Bird tweet, model","trim":10.4,"reason":"model: a bird's voice, a phrase of its own each time (0.8% CPU); no recording to judge by","needsHearing":true,"refit":false,"modelPreset":"Bird tweet, model"},
  {"prog":124,"name":"Telephone Ring","label":"Telephone ring","family":"Sound FX","cat":"Texture","group":"Hits and sweeps","source":"model","preset":"Telephone, model","sound":"Telephone, model","light":"Telephone, model","trim":1.2,"reason":"model: two bells and a clapper thrown by a coil (0.7% CPU); no recording to judge by","needsHearing":true,"refit":false,"modelPreset":"Telephone, model"},
  {"prog":125,"name":"Helicopter","label":"Helicopter","family":"Sound FX","cat":"Texture","group":"Hits and sweeps","source":"model","preset":"Helicopter, model","sound":"Helicopter, model","light":"Helicopter, model","trim":11,"tweak":{"velLvl":-15},"reason":"model: blade slap, tail rotor and engine, flying (0.8% CPU); no recording to judge by","needsHearing":true,"refit":false,"modelPreset":"Helicopter, model"},
  {"prog":126,"name":"Applause","label":"Applause","family":"Sound FX","cat":"Texture","group":"Hits and sweeps","source":"model","preset":"Applause, model","sound":"Applause, model","light":"Applause, model","trim":12.2,"reason":"model: people clapping one by one before a crowd made of claps, its bands and its unevenness set beside seven recorded audiences","needsHearing":true,"refit":false,"modelPreset":"Applause, model"},
  {"prog":127,"name":"Gunshot","label":"Gunshot","family":"Sound FX","cat":"Texture","group":"Hits and sweeps","source":"model","preset":"Gunshot, model","sound":"Gunshot, model","light":"Gunshot, model","trim":8.2,"reason":"model: a blast wave, then the place answers (0.8% CPU); no recording to judge by","needsHearing":true,"refit":false,"modelPreset":"Gunshot, model"},
];

const DRUMS = {
  prog: 128,
  name: "GM Drum Kit",
  label: "GM drum kit",
  family: "Drums",
  cat: "Drums",
  group: "Drum kit",
  source: "kit",
  preset: "GM drums, built",
  script: "spl/instruments/gm-drums.spl",
  trim: 0,
  reason: "47-zone GM drum kit (18/47 notes also have fitted Struck.cpp skins in drum kit presets)",
  needsHearing: false,
  refit: false,
};

/** @param {number} p */
function profileOf(p) {
  const prog = Math.floor(clamp(p, 0, 127)), fam = Math.floor(prog / 8);
  if (fam === 0 || fam === 1 || fam === 3 || fam === 4 || fam === 13 || fam === 14) {
    let dec = 1.6, sus = 0.08, rel = 0.28;
    if (fam === 1 || fam === 14) { dec = 0.85; sus = 0.04; rel = 0.22; }
    if (prog === 45 || prog === 46 || prog === 47) { dec = 0.9; sus = 0.04; rel = 0.25; }
    return { atk: 0.004, dec, sus, rel, vib: 0.06, breath: 0.16, space: 0.18 };
  }
  if (fam === 5 || fam === 6) {
    if (prog === 45 || prog === 46 || prog === 47 || prog === 55)
      return { atk: 0.005, dec: 0.75, sus: 0.05, rel: 0.26, vib: 0.05, breath: 0.18, space: 0.22 };
    return { atk: 0.09, dec: 0.35, sus: 0.90, rel: 0.55, vib: 0.34, breath: 0.24, space: 0.32 };
  }
  if (fam === 7 || fam === 8 || fam === 9)
    return { atk: 0.032, dec: 0.22, sus: 0.88, rel: 0.22, vib: 0.28, breath: fam === 9 ? 0.36 : 0.24, space: 0.20 };
  if (fam === 11 || fam === 12)
    return { atk: 0.22, dec: 0.60, sus: 0.88, rel: 0.75, vib: 0.26, breath: 0.25, space: 0.42 };
  return { atk: 0.008, dec: 0.25, sus: 0.92, rel: 0.18, vib: 0.15, breath: 0.16, space: 0.20 };
}

/**
 * The network's instrument for GM program p (0..127), in the engine's own form (Instrument.h): the same graph as
 * neural9_instrument in ui/spl/libraries/universal-gm.spl, with one program on both sides of MORPH.
 * tests/gm-models.test.mjs plays every one of them.
 * @param {number} p
 */
function networkInst(p) {
  const k = Math.floor(clamp(p, 0, 127)), pr = profileOf(k);
  const move = (/** @type {string} */ part, /** @type {string} */ param, lo = 0, hi = 1, curve = "linear") => ({ part, param, lo, hi, curve });
  const control = (/** @type {string} */ name, /** @type {string} */ tip, /** @type {any[]} */ ...moves) => ({ name, tip, value: 0.5, moves });
  const net = {
    program: k, morphTarget: k, morph: 0, coreA: 0, coreB: 0, cubeIdx: 0, couple: 0,
    bright: 0.54, breath: pr.breath, warmth: 0.54, vibrato: pr.vib, inharm: 0.35, brassiness: 0.52, unison: 0.5, strike: 0.55,
    pcmA: -1, pcmB: -1, pcmStart: 0, pcmLoop: 1, pcmRev: 0, busIn: 0, busFx: 0,
    level: 0.94, velSens: 0.8, attack: pr.atk, decay: pr.dec, sustain: pr.sus, release: pr.rel,
  };
  return {
    instrument: ENTRIES[k].name,
    parts: [
      { id: "b", kind: "bus", set: { gain: 1 }, fit: [] },
      { id: "dd", kind: "ddsp", set: net, fit: [] },
      { id: "f", kind: "filter.svf", set: { mode: 0, cutoff: 14000, res: 0.12, envAmt: 0.25, envDecay: 0.32, keyTrack: 0.45 }, fit: [] },
      { id: "ch", kind: "chorus.ens", set: { depth: 0.22, rate: 0.72, mix: pr.space }, fit: [] },
    ],
    joins: [{ excite: "dd", on: "b" }],
    radiate: [{ from: "b", to: "f" }, { from: "f", to: "ch" }],
    play: { exciters: ["dd"], dampers: [], soft: 0.28, loud: 1, release: 0.04 },
    controls: [
      control("MORPH", "Morph between the two voices", move("dd", "morph")),
      control("MATTER", "How far the partials stray", move("dd", "inharm")),
      control("DRIVE", "Harmonic drive", move("dd", "brassiness")),
      control("UNISON", "Voices in unison", move("dd", "unison")),
      control("STRIKE", "The attack", move("dd", "strike")),
      control("BRIGHT", "Tone and cutoff", move("dd", "bright"), move("f", "cutoff", 2200, 18000, "exp")),
      control("SPACE", "Breath and width", move("dd", "breath", 0.04, 0.98), move("ch", "mix", 0, 0.65)),
    ],
    lanes: [],
    gain: 0.9,
  };
}

/** Ensure standard GM mod-wheel vibrato route exists without altering CC 1 = 0 sound. @param {any} p */
function ensureModWheel(p) {
  const mods = Array.isArray(p.mod) ? p.mod : (p.mod = []);
  const hasMw = mods.some((/** @type {any} */ m) => m && m.src === 7 && m.amt);
  if (hasMw) return;
  if (!Array.isArray(p.lfo)) p.lfo = [];
  let slot = p.lfo.findIndex((/** @type {any} */ l) => !l || !l.depth);
  if (slot < 0) slot = 0;
  if (!p.lfo[slot]) p.lfo[slot] = { shape: 0, rate: 52, sync: 0, delay: 0, retrig: 1, uni: 0, depth: 0 };
  else if (!p.lfo[slot].depth) p.lfo[slot] = Object.assign({}, p.lfo[slot], { shape: 0, rate: 52, depth: 0 });
  mods.push({ src: 2 + slot, dst: "PITCH", amt: 0.7 });
  mods.push({ src: 7, dst: slot === 0 ? "LFO 1 AMOUNT" : "LFO 2 AMOUNT", amt: 100 });
}

const X = /** @type {any} */ ({
  FAMILIES,
  entries: ENTRIES,
  DRUMS,
  /** @param {number} p */
  entry(p) { return p === DRUMS.prog ? DRUMS : ENTRIES[Math.floor(clamp(p, 0, 127))]; },
  /** @param {number} p */
  nameOf(p) { return p === 128 ? DRUMS.name : ENTRIES[Math.floor(clamp(p, 0, 127))].name; },
  /** @param {number} p @param {boolean} [light] */
  soundOf(p, light) {
    if (p === DRUMS.prog) return DRUMS.preset;
    const e = ENTRIES[Math.floor(clamp(p, 0, 127))];
    return light ? e.light : e.sound;
  },
  networkInst,
  /**
   * Build the ready-to-play Patch for GM program p (0..127, 128 drums) through the single GM table.
   * For "model" and "synth", clones the preset from opts.patches and applies measured trim, tweaks, slop=0, and mod wheel.
   * For "network", builds the network's patch (or falls back to opts.fallback preset if asked).
   * @param {number} p
   * @param {{ patches?: any[], from?: any, name?: string, light?: boolean, forceNetwork?: boolean }} [opts]
   */
  patch(p, opts = {}) {
    const M = root.S88;
    const e = ENTRIES[Math.floor(clamp(p, 0, 127))];
    const patches = opts.patches || [];
    const find = (/** @type {string} */ n) => patches.find((/** @type {any} */ x) => x && x.name && x.name.toLowerCase() === n.toLowerCase());
    if (p === DRUMS.prog) {
      const kit = find(DRUMS.preset);
      if (!kit) return null;
      const patch = clone(kit.patch);
      return M?.patch ? M.patch(patch) : patch;
    }
    let out;
    if (!opts.forceNetwork && (e.source === "model" || e.source === "synth") && e.preset) {
      const want = opts.light && e.light ? e.light : e.preset;
      const rec = find(want) || find(e.preset);
      if (rec && rec.patch) {
        out = clone(rec.patch);
        out.name = (opts.name || rec.name || e.name).slice(0, 24);
        out.slop = 0;
        out.gain = clamp(rec.name === e.light && e.lightTrim != null ? e.lightTrim : e.trim, -24, 24);
        const tw = e.tweak;
        if (out.instrument && tw?.opVel != null) out.modelVelocity = tw.opVel;
        if (out.instrument && tw?.fine != null) out.tuningCents = tw.fine;
        if (tw && out.ops && out.ops[0]) {
          if (tw.fine != null) out.ops[0].fine = (out.ops[0].fine || 0) + tw.fine;
          if (tw.opVel != null) out.ops[0].vel = tw.opVel;
        }
        // A quill or pin releases at nearly fixed displacement. GM's
        // velocity balance belongs in the mix after each individual voice.
        if (tw?.velOp) {
          out.mod = Array.isArray(out.mod) ? out.mod : [];
          out.mod.push({ src: 5, via: 5, dst: "OP A LEVEL", amt: tw.velOp });
        }
        if (tw?.velLvl) {
          out.mod = Array.isArray(out.mod) ? out.mod : [];
          out.mod.push({ src: 5, dst: "LEVEL", amt: clamp(tw.velLvl, -100, 100) });
        }
        ensureModWheel(out);
        return M && M.patch ? M.patch(out) : out;
      }
    }
    const inst = networkInst(e.prog);
    const op = M && M.op
      ? M.op({ type: "BUILT", inst, level: 100, vel: 85, env: { a: 2, d: 400, s: 100, r: 300 } })
      : { type: "BUILT", inst, level: 100, vel: 85, keytrack: 1, ratio: 3, fine: 0, pan: 0, unison: 1, env: { a: 2, d: 400, s: 100, r: 300 } };
    const off = M && M.op ? M.op({}) : { type: "OFF" };
    const base = opts.from ? clone(opts.from) : {};
    out = Object.assign(base, {
      name: (opts.name || e.name).slice(0, 24),
      algo: 11, filter: 0, cut: 127, res: 0, drive: 0, grit: 0, fenv: 0,
      bits: 16, rate: 0, crush: 0, age: 0, glide: 0, level: 90, gain: 0, slop: 0, panMode: 0,
      ops: [op, off, off, off], mod: [],
    });
    ensureModWheel(out);
    return M && M.patch ? M.patch(out) : out;
  },
  /** Identify the GM program (0..127, 128 drums, -1 unknown) from a patch or preset name. @param {any} patch */
  programOf(patch) {
    if (patch?.instrument?.id === 'gm-kit') return DRUMS.prog;
    if (!patch) return -1;
    const ops = root.S88?.layers?.(patch) || patch.ops || [], o0 = ops[0] || {};
    if (o0.type === "SAMPLE" && typeof o0.sample === "string") {
      if (o0.sample === "GM DRUMS") return 128;
      const m = /^GM (\d{3}) /.exec(o0.sample);
      if (m) return +m[1] - 1;
    }
    if (o0.type === "BUILT" && o0.inst && Array.isArray(o0.inst.parts)) {
      const d = o0.inst.parts.find((/** @type {any} */ q) => q && q.kind === "ddsp");
      const n = d && d.set ? d.set.program : -1;
      if (typeof n === "number" && n >= 0 && n < 128) return Math.floor(n);
    }
    const nm = String(patch.name || "").trim().toLowerCase();
    if (!nm) return -1;
    for (const e of ENTRIES) {
      if (e.preset && e.preset.toLowerCase() === nm) return e.prog;
      if (e.name.toLowerCase() === nm || e.label.toLowerCase() === nm) return e.prog;
    }
    for (const e of ENTRIES) {
      if (e.sound.toLowerCase() === nm || e.light.toLowerCase() === nm) return e.prog;
    }
    return -1;
  },
});

root.S88GmTable = X;
if (typeof module !== "undefined" && module.exports) module.exports = X;
})(typeof window !== "undefined" ? window : globalThis);
