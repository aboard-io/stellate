// THE CRATES of MILK CRATE (docs/RACK-MACHINES.md): nine crates of sixteen recordings, ten seconds a crate, put at the end of the
// sample library (ui/samples.json, ui/samples.wav) under the category CRATE. Five are played here by Stellate's own modelled drums,
// instruments and machines. Four are played by FluidSynth from FluidR3 GM, by Frank Wen (MIT, ui/CREDITS.txt): STREET and SUNDAY as
// such kits have always been, TWICE and BENT layered, turned round, cut up and sampled again. Nobody's record is in any of them. All
// go through the sampler's own converter, as anything does that is put on a pad (ui/os/core/crate.js): 26,040 a second, twelve bits.
//   S88_ENGINE_DIR=build/next/ FLUID=.../FluidR3_GM.sf2 node tools/make_crates.mjs    plays them all, and writes the library again
// Without FLUID its four crates are left in the library as they are (the bank: tools/sources/sources.json, id fluid; 148 MB, not kept here).
//   S88_ENGINE_DIR=build/next/ node tools/make_crates.mjs hear DIR   a WAV of each in DIR, and the library as it was
import { execFileSync, fork } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const ME = fileURLToPath(import.meta.url), ROOT = new URL('../', import.meta.url), RATE = 48000, BLOCK = 128, WORKERS = 5;

// ---- what is played. [name, seconds, parts, how], and a part is [sound, how loud, notes, its own how]: 'kit:', 'patch:' or 'rack:' and
// its name, 'gm:' and a program from 0, or 'gmkit:' and a kit's, and notes [when, key, how long, how hard]. how: drive, the tape
// pushed; room, 0 to 1; low and high, a low-pass and a high-pass in Hz; up, half tones; fall, the seconds in which it drops by 60 dB;
// rev, backwards; gate [seconds on, seconds off]; twice, sampled first at 45 and that many half tones up, so that the grit is tuned down
const PAD = 0, JAZZ = 'kit:Jazz kit, model', ROOM = 'kit:Room kit, model';
const hit = (pad, v = 112, at = 0) => [[at, PAD + pad, .6, v]];
const chord = (keys, long, v = 100, at = 0, apart = .004) => keys.map((k, i) => [at + i * apart, k, long, v - i % 3 * 4]);
const run = (each, long, keys, v = 100) => keys.flatMap((k, i) => (k == null ? [] : [[i * each, k, long, v + (i % 2 ? -8 : 4)]]));
// one bar of the room's kit at 100, a hair behind the beat, its soft strokes all different
const S16 = 60 / 100 / 4, late = i => i * S16 + (i % 2 ? S16 * .16 : 0);
const BREAK = [[0, 0, 118], [2, 0, 74], [7, 0, 96], [10, 0, 112], [4, 1, 116], [12, 1, 120], [3, 1, 30], [7, 1, 42], [9, 1, 36], [15, 1, 48],
  ...[0, 2, 4, 6, 8, 10, 12].map(i => [i, 3, 84 + (i % 4 ? -18 : 6) + i % 5 * 2]), [5, 3, 40], [14, 4, 92]].map(([i, pad, v]) => [late(i), PAD + pad, .4, v]);
const CRATES = {
  DUST: [
    ['KICK', .42, [[ROOM, 1, hit(0, 120)], [JAZZ, .5, hit(0, 110)]], { drive: 2.2, low: 7000 }],
    ['SNARE', .4, [[ROOM, 1, hit(1, 118)], [JAZZ, .4, hit(1, 120)]], { drive: 2.4, room: .3 }],
    ['CLAP', .34, [['kit:Clap and tap kit, model', 1, hit(0, 120)], ['kit:Clap and tap kit, model', .7, hit(1, 110, .011)]], { drive: 2, room: .35 }],
    ['HAT', .17, [[ROOM, 1, hit(3, 104)], ['kit:Mayfly machine kit', .5, hit(3, 104)]], { drive: 1.5, fall: .34 }],
    ['OPEN', .4, [['kit:Mayfly machine kit', 1, hit(4, 112)], [JAZZ, .4, hit(4, 108)]], { drive: 1.5, high: 3200, fall: .55 }],
    ['TOM', .52, [[ROOM, 1, hit(6, 118)]], { drive: 2, room: .2 }],
    ['RIM', .17, [[ROOM, 1, hit(2, 112)]], { drive: 1.6, room: .2 }],
    ['RIDE', .85, [[JAZZ, 1, hit(7, 104)]], { drive: 1.3 }],
    ['BREAK', 2.4, [[ROOM, 1, BREAK]], { drive: 2.6, room: .22, whole: 1 }],
    ['GHOST', .26, [[ROOM, 1, [...hit(1, 40), ...hit(1, 62, .07)]]], { drive: 1.6, room: .35 }],
    ['LOW KICK', .5, [['kit:Jacquard machine kit', 1, hit(0, 118)], [ROOM, .6, hit(0, 116)]], { drive: 2.2, low: 4500 }],
    ['CRACK', .34, [['kit:Jacquard machine kit', .8, hit(1, 118)], [ROOM, 1, hit(1, 124)], ['kit:Clap and tap kit, model', .4, hit(0, 120, .004)]], { drive: 3, room: .25, up: 2 }],
    ['SHAKER', .16, [['kit:Hand drum kit, model', 1, hit(3, 104)]], { drive: 1.4 }],
    ['CONGA', .36, [['kit:Hand drum kit, model', 1, hit(5, 110)]], { drive: 1.8, room: .2 }],
    ['BELL', .36, [['kit:Hand drum kit, model', 1, hit(7, 112)]], { drive: 1.8, room: .15 }],
    ['CRASH', 1.25, [[JAZZ, .7, hit(7, 124)], ['kit:Mayfly machine kit', .6, hit(7, 116)], [ROOM, .4, hit(7, 116)]], { drive: 1.4, high: 700, fall: 1.9, room: .15 }]],
  BRASS: [
    ['KICK', .3, [[JAZZ, 1, hit(0, 122)]], { drive: 2, low: 6000 }],
    ['SNARE', .28, [['kit:Samba kit, model', .7, hit(1, 118)], [ROOM, 1, hit(1, 116)]], { drive: 2, room: .15, up: 1 }],
    ['CLAP', .26, [['kit:Clap and tap kit, model', 1, hit(1, 118)]], { drive: 2, room: .2 }],
    ['HAT', .15, [[JAZZ, 1, hit(3, 110)], ['kit:Sideboard machine kit', .5, hit(3, 110)]], { drive: 1.5, fall: .3 }],
    ['OPEN', .36, [['kit:Glass machine kit', 1, hit(4, 112)]], { drive: 1.4, fall: .6 }],
    ['TIMBALE', .38, [['kit:Salsa kit, model', 1, hit(5, 116)]], { drive: 1.6, room: .25 }],
    ['CLAVE', .16, [['kit:Hand drum kit, model', 1, hit(6, 112)]], { drive: 1.4, room: .3 }],
    ['COWBELL', .28, [['kit:Hand drum kit, model', 1, hit(7, 118)]], { drive: 1.8, up: 3 }],
    ['NINTH', .62, [['patch:Brass section, model', 1, chord([53, 60, 63, 67, 70], .32, 122)], ['patch:Trumpet, model', .6, chord([75, 79], .3, 118)], ['patch:Baritone sax, model', .5, [[0, 41, .3, 118]]]], { drive: 1.9, room: .35 }],
    ['MAJOR', .9, [['patch:Brass section, model', 1, chord([56, 60, 63, 67], .62, 116)], ['patch:Trombone, model', .6, [[0, 44, .6, 116]]], ['patch:Trumpet, model', .5, [[.01, 75, .6, 116]]]], { drive: 1.9, room: .4 }],
    ['TINES', 1.25, [['patch:Tine piano, model', 1, chord([41, 56, 60, 63, 67], 1, 96, 0, .009)]], { drive: 1.7, room: .2, low: 6500 }],
    ['ORGAN', .5, [['patch:Percussion organ, model', 1, chord([53, 58, 60, 65], .3, 112)]], { drive: 2.2, room: .25 }],
    ['CLAV', .62, [['patch:Clav, model', 1, [[0, 41, .1, 120], [.15, 53, .07, 104], [.3, 51, .06, 92], [.375, 53, .16, 118]]]], { drive: 2 }],
    ['STRINGS', .85, [['patch:Violin section, model', 1, chord([68, 72, 75, 80], .5, 120)], ['patch:Pizzicato strings, model', .8, chord([44, 56, 63], .4, 120)]], { drive: 1.6, room: .45 }],
    ['MUTE', .95, [['patch:Muted trumpet, model', 1, [[0, 72, .13, 108], [.17, 75, .5, 118]]]], { drive: 1.7, room: .35 }],
    ['TENOR', .8, [['patch:Growl tenor sax, model', 1, [[0, 53, .1, 112], [.11, 56, .5, 122]]]], { drive: 1.8, room: .3 }]],
  BASS: [
    ['KICK', .34, [[JAZZ, 1, hit(0, 104)]], { drive: 1.6, low: 5000, room: .15 }],
    ['BRUSH', .3, [[JAZZ, 1, hit(2, 112)], [JAZZ, .5, hit(1, 70, .006)]], { drive: 1.3, room: .25, fall: .4 }],
    ['TAP', .2, [['kit:Clap and tap kit, model', 1, hit(3, 116)]], { drive: 1.8, room: .25 }],
    ['HAT', .18, [[JAZZ, 1, hit(3, 92)], ['kit:Glass machine kit', .35, hit(3, 96)]], { drive: 1.3, fall: .4 }],
    ['OPEN', .5, [[JAZZ, 1, hit(7, 96)], ['kit:Glass machine kit', .5, hit(4, 92)]], { drive: 1.3, high: 1800, fall: .8 }],
    ['TOM', .46, [[JAZZ, 1, hit(5, 112)]], { drive: 1.6, room: .2 }],
    ['STICK', .16, [[JAZZ, 1, hit(6, 112)]], { drive: 1.5, room: .25 }],
    ['RIDE', .7, [[JAZZ, 1, hit(7, 116)]], { drive: 1.4 }],
    ['UPRIGHT', .95, [['patch:Upright bass, model', 1, [[0, 29, .85, 116]]]], { drive: 2, low: 4500 }],
    ['WALK', 1.6, [['patch:Upright bass, model', 1, [[0, 29, .38, 118], [.4, 32, .37, 104], [.8, 36, .24, 110], [1.07, 39, .1, 92], [1.2, 41, .36, 116]]]], { drive: 2, low: 4500, whole: 1 }],
    ['DOUBLE', .85, [['patch:Upright bass, model', 1, chord([41, 48], .8, 112, 0, .012)]], { drive: 2, low: 4500 }],
    ['FINGER', .85, [['patch:Finger bass, model', 1, [[0, 29, .8, 118]]]], { drive: 2, low: 5000 }],
    ['POP', .36, [['patch:Popped bass, model', 1, [[0, 41, .24, 122]]]], { drive: 2.2 }],
    ['FRETLESS', .95, [['patch:Fretless bass, model', 1, [[0, 41, .9, 108]]]], { drive: 1.6, low: 5000 }],
    ['SUB', .75, [['patch:Boom sub bass', 1, [[0, 29, .7, 116]]], [JAZZ, .4, hit(0, 110)]], { drive: 3.4, low: 2600, fall: 1.4 }],
    ['LICK', .8, [['patch:Finger bass, model', 1, [[0, 29, .1, 120], [.15, 41, .06, 104], [.3, 39, .1, 110], [.45, 36, .28, 118]]]], { drive: 2, low: 5500 }]],
  LOFT: [
    ['STOMP', .4, [['patch:Taiko, model', 1, [[0, 38, .4, 104]]], ['kit:Hand drum kit, model', .8, hit(0, 116)]], { drive: 2, low: 4000, room: .3 }],
    ['CLAPS', .36, [['kit:Clap and tap kit, model', 1, hit(0, 120)], ['kit:Clap and tap kit, model', .8, hit(0, 96, .013)], ['kit:Clap and tap kit, model', .7, hit(1, 110, .021)]], { drive: 1.8, room: .6 }],
    ['SNAP', .2, [['kit:Clap and tap kit, model', 1, hit(2, 116)]], { drive: 1.6, room: .45 }],
    ['JINGLE', .14, [['kit:Hand drum kit, model', 1, hit(4, 88)]], { drive: 1.3 }],
    ['TAMB', .4, [['kit:Hand drum kit, model', 1, hit(4, 120)]], { drive: 1.4, room: .2 }],
    ['FRAME', .46, [['kit:World kit, model', 1, hit(0, 116)]], { drive: 1.6, room: .3 }],
    ['KNOCK', .15, [['kit:World kit, model', 1, hit(2, 110)]], { drive: 1.5, room: .3 }],
    ['TRIANGLE', .55, [['kit:World kit, model', 1, hit(4, 104)]], { drive: 1.1 }],
    ['AAH', 1.3, [['patch:Choir aahs, model', 1, chord([53, 60, 63, 68, 72], 1.1, 112)]], { drive: 1.6, room: .5, attack: .09 }],
    ['OOH', 1.1, [['patch:Choir oohs, model', 1, [...chord([56, 60, 65, 68], .13, 116), ...chord([56, 60, 65, 68], .13, 108, .24), ...chord([53, 61, 65, 70], .5, 122, .44)]], ['patch:Percussion organ, model', .25, chord([41, 53], .9, 104)]], { drive: 2, room: .45, attack: .03, whole: 1 }],
    ['AH', .5, [['patch:Choir aahs, model', 1, chord([53, 60, 65, 68], .24, 124)], ['patch:Aah ensemble, synth', .5, chord([65, 72], .22, 118)]], { drive: 1.5, room: .6, attack: .05 }],
    ['MARCH', .96, [['patch:Taiko, model', 1, [[0, 38, .3, 112], [.36, 38, .2, 96]]], ['kit:Clap and tap kit, model', 1, [...hit(0, 120, .24), ...hit(1, 108, .252), ...hit(0, 124, .72), ...hit(1, 112, .733)]], ['kit:Hand drum kit, model', .5, [...hit(4, 84), ...hit(4, 72, .12), ...hit(4, 100, .24), ...hit(4, 76, .36), ...hit(4, 88, .48), ...hit(4, 72, .6), ...hit(4, 104, .72), ...hit(4, 76, .84)]]], { drive: 2, room: .4, whole: 1 }],
    ['GOSPEL', 1, [['patch:Percussion organ, model', 1, [...chord([41, 53, 57, 60, 65], .2, 118), ...chord([46, 53, 58, 62, 65], .55, 124, .36)]], ['patch:Choir aahs, model', .8, [...chord([57, 60, 65], .2, 118), ...chord([58, 62, 65, 70], .55, 124, .36)]], ['kit:Clap and tap kit, model', .6, [...hit(0, 118, .36), ...hit(1, 104, .372)]]], { drive: 2.2, room: .35, whole: 1 }],
    ['BUZZ', .6, [['patch:Buzzing vowel, synth', 1, [[0, 53, .5, 112]]]], { drive: 1.8, room: .25 }],
    ['TALK', .7, [['patch:Vowel sweep', 1, [[0, 41, .6, 112]]]], { drive: 1.8 }],
    ['SQUEEZE', .8, [['patch:Accordion, model', 1, [...chord([53, 60, 65, 68], .15, 104), ...chord([56, 60, 65, 72], .34, 120, .24)]]], { drive: 1.4, room: .4, low: 6000 }]],
  YARD: [
    ['BARREL', .5, [['patch:Taiko, model', 1, [[0, 33, .5, 120]]], ['patch:Steel disc, model', .25, [[0, 41, .3, 110]]]], { drive: 2.4, low: 5000 }],
    ['BIN LID', .4, [['patch:Steel disc, model', 1, [[0, 58, .3, 122]]], [ROOM, .6, hit(1, 110)]], { drive: 2.8, room: .3 }],
    ['GATE', .45, [['patch:Bell plate, model', 1, [[0, 53, .4, 122]]], ['kit:Washboard kit, model', .7, hit(0, 116)]], { drive: 2.6, room: .35 }],
    ['TIN', .24, [['kit:Washboard kit, model', 1, hit(3, 118)], ['patch:Steel disc, model', .5, [[0, 82, .2, 116]]]], { drive: 2.2, room: .2, fall: .45 }],
    ['SCRAPE', .4, [['kit:Washboard kit, model', 1, [...hit(1, 120), ...hit(1, 104, .16)]], ['kit:Hand drum kit, model', .4, hit(4, 104, .16)]], { drive: 2.2, room: .15, whole: 1 }],
    ['TANK', .75, [['patch:Steel disc, model', 1, [[0, 36, .7, 116]]]], { drive: 2, room: .35 }],
    ['TWIG', .12, [['patch:Woodblock, model', 1, [[0, 79, .1, 118]]]], { drive: 1.6, room: .25 }],
    ['BICYCLE', .5, [['patch:Crotales, model', 1, [[0, 84, .2, 110], [.07, 84, .4, 100]]]], { drive: 1.4 }],
    ['ANVIL', .7, [['rack:orrery-anvil', 1, [[0, 60, .4, 116]]]], { drive: 1.6, room: .3 }],
    ['BOTTLE', .72, [['patch:Blown bottle, model', 1, [[0, 60, .08, 120], [.16, 60, .07, 104], [.24, 63, .07, 112], [.4, 60, .24, 122]]], ['patch:Woodblock, model', .25, [[0, 72, .1, 104], [.4, 67, .1, 110]]]], { drive: 2, room: .25, whole: 1 }],
    ['JUG', .7, [['patch:Blown bottle, model', 1, [[0, 41, .14, 124], [.24, 41, .07, 108], [.32, 48, .3, 122]]], ['patch:Taiko, model', .3, [[0, 41, .2, 112]]]], { drive: 2.8, room: .2, low: 3500, whole: 1 }],
    ['TRAIN', 1.5, [['patch:Harmonica, model', 1, [...chord([60, 64, 67, 69], .34, 116), ...chord([60, 64, 67, 69], .9, 120, .42)]]], { drive: 2, room: .5, low: 5500 }],
    ['LOG', .4, [['patch:Gyil, model', 1, [[0, 41, .35, 118]]]], { drive: 1.8, room: .25 }],
    ['PANE', .8, [['patch:Crotales, model', .6, [[0, 91, .6, 104]]], ['patch:Bell plate, model', .6, [[.02, 79, .6, 112]]]], { drive: 1.6, room: .3 }],
    ['FIDDLE', .75, [['patch:Fiddle, model', 1, chord([55, 62, 67], .5, 120)]], { drive: 2.2, room: .25 }],
    ['FLOOR', .6, [['kit:Dhol kit, model', 1, hit(0, 120)], [ROOM, .6, hit(6, 118)]], { drive: 2.4, room: .3 }]],
};
// STREET, the record shop's own section: a studio kit, a bass with a thumb, a chank, tines, stabs. SUNDAY, the quiet side: brushes, an
// upright, piano, vibes and three horns. TWICE, each pad two or three things laid over each other, and the whole of it sampled again at
// 45 and let down. BENT, what the instruments do not do: backwards, in pieces, far too low
const KIT = 'gmkit:0', POWER = 'gmkit:16', SWING = 'gmkit:32', BRUSH = 'gmkit:40', E808 = 'gmkit:25', drum = (key, v = 116, at = 0) => [[at, key, .5, v]];
const BANKED = {
  STREET: [
    ['KICK', .32, [[POWER, 1, drum(36, 122)], [KIT, .5, drum(35, 110)]], { drive: 2, low: 6500 }],
    ['SNARE', .32, [[KIT, 1, drum(38, 122)], [POWER, .5, drum(40, 116)]], { drive: 2.2, room: .2 }],
    ['CLAP', .3, [[KIT, 1, drum(39, 120)]], { drive: 2, room: .25 }],
    ['HAT', .16, [[KIT, 1, drum(42, 112)], [KIT, .3, drum(44, 104)]], { drive: 1.6 }],
    ['OPEN', .42, [[KIT, 1, drum(46, 112)]], { drive: 1.5, fall: 1.2 }],
    ['TOM', .45, [[POWER, 1, drum(45, 120)]], { drive: 1.8 }],
    ['RIM', .14, [[KIT, 1, drum(37, 116)]], { drive: 1.6, room: .2 }],
    ['BELL', .3, [[KIT, 1, drum(56, 112)]], { drive: 1.5 }],
    ['FINGER', 1.1, [['gm:33', 1, run(.15, .13, [29, null, 29, 32, null, 34, 36], 116)]], { drive: 2, low: 5000 }],
    ['THUMB', .62, [['gm:36', 1, [[0, 29, .12, 120], [.15, 41, .07, 112], [.3, 39, .2, 122]]]], { drive: 2 }],
    ['CHANK', .45, [['gm:27', 1, [...chord([60, 63, 67, 70], .05, 112, 0, .006), ...chord([60, 63, 67, 70], .05, 96, .15, .006), ...chord([62, 65, 69, 72], .11, 120, .225, .006)]]], { drive: 1.9, high: 250 }],
    ['TINES', 1.1, [['gm:4', 1, chord([41, 56, 60, 63, 67], .95, 96, 0, .008)]], { drive: 1.8, low: 6500, room: .15 }],
    ['ORGAN', .5, [['gm:17', 1, chord([53, 58, 60, 65], .3, 116)]], { drive: 2.4, room: .2 }],
    ['HORNS', .6, [['gm:61', 1, chord([53, 60, 63, 67, 70], .3, 124)], ['gm:56', .5, chord([75, 79], .26, 120)]], { drive: 1.9, room: .3 }],
    ['HIT', .7, [['gm:55', 1, chord([48, 60], .5, 124)], ['gm:47', .5, [[0, 41, .5, 120]]]], { drive: 2, room: .3 }],
    ['STRINGS', .8, [['gm:48', 1, chord([56, 63, 68, 72, 75], .45, 120)], ['gm:45', .7, chord([56, 68, 75], .3, 122)]], { drive: 1.6, room: .35, attack: .02 }]],
  SUNDAY: [
    ['KICK', .34, [[SWING, 1, drum(36, 116)]], { drive: 1.6, low: 5000 }],
    ['BRUSH', .28, [[BRUSH, 1, drum(38, 118)]], { drive: 1.5, room: .15 }],
    ['SWISH', .4, [[BRUSH, 1, drum(39, 110)], [BRUSH, .5, drum(40, 90, .05)]], { drive: 1.4, fall: .7 }],
    ['HAT', .15, [[SWING, 1, drum(42, 104)], [SWING, .4, drum(44, 92, .004)]], { drive: 1.4 }],
    ['OPEN', .4, [[SWING, 1, drum(46, 92)]], { drive: 1.3, fall: 1 }],
    ['TOM', .5, [[SWING, 1, drum(45, 108)]], { drive: 1.5 }],
    ['STICK', .14, [[SWING, 1, drum(37, 110)]], { drive: 1.4, room: .25 }],
    ['RIDE', .7, [[SWING, 1, drum(51, 108)]], { drive: 1.3, fall: 1.6 }],
    ['WALK', 1.5, [['gm:32', 1, [[0, 29, .34, 118], [.375, 32, .33, 106], [.75, 36, .22, 112], [1, 39, .1, 92], [1.125, 41, .33, 118]]]], { drive: 1.9, low: 4500, whole: 1 }],
    ['PIANO', 1, [['gm:0', 1, chord([44, 55, 60, 63, 67], .85, 100, 0, .01)]], { drive: 1.7, low: 6000, room: .15 }],
    ['TURN', .85, [['gm:0', 1, [[0, 75, .1, 100], [.1, 77, .08, 92], [.19, 75, .1, 96], [.3, 72, .12, 104], [.44, 70, .35, 112]]]], { drive: 1.7, low: 7000, room: .2 }],
    ['VIBES', .95, [['gm:11', 1, chord([60, 67, 70, 74], .8, 108, 0, .014)]], { drive: 1.4, room: .2 }],
    ['OCTAVES', .6, [['gm:26', 1, [...[60, 72].map(k => [0, k, .1, 112]), ...[63, 75].map(k => [.14, k, .1, 104]), ...[65, 77].map(k => [.28, k, .28, 118])]]], { drive: 1.9, low: 6000, room: .15 }],
    ['REEDS', .7, [['gm:65', 1, chord([63, 68], .4, 116)], ['gm:66', 1, chord([56, 60], .42, 116)], ['gm:57', .6, [[0, 49, .42, 116]]]], { drive: 1.8, room: .35 }],
    ['TENOR', .75, [['gm:66', 1, [[0, 60, .09, 112], [.1, 63, .09, 108], [.2, 65, .42, 122]]]], { drive: 1.8, room: .3 }],
    ['NYLON', .75, [['gm:24', 1, chord([44, 55, 60, 63], .6, 108, 0, .02)]], { drive: 1.6, room: .15 }]],
  TWICE: [
    ['KICK', .44, [[E808, 1, drum(36, 120)], [KIT, .7, drum(36, 120)], ['gm:47', .35, [[0, 33, .3, 110]]]], { drive: 2.6, low: 5000, twice: 7 }],
    ['SNARE', .4, [[KIT, 1, drum(38, 124)], [E808, .6, drum(38, 116)], [KIT, .5, drum(39, 110, .012)]], { drive: 2.8, room: .2, twice: 7 }],
    ['CLAP', .32, [[E808, 1, drum(39, 120)], [KIT, .6, drum(54, 104)]], { drive: 2.2, twice: 5 }],
    ['HAT', .18, [[KIT, 1, drum(42, 116)], [KIT, .5, drum(54, 96)], [E808, .4, drum(42, 110)]], { drive: 2, twice: 5 }],
    ['OPEN', .42, [[KIT, 1, drum(46, 112)], [E808, .6, drum(46, 108)]], { drive: 1.7, fall: 1, twice: 7 }],
    ['TOM', .6, [[E808, 1, drum(45, 120)], [POWER, .6, drum(43, 116)]], { drive: 2.2, twice: 7 }],
    ['CLICK', .14, [[KIT, 1, drum(37, 118)], ['gm:115', .7, [[0, 76, .1, 112]]]], { drive: 2, twice: 5 }],
    ['CHAIN', .36, [[KIT, 1, drum(69, 112)], [KIT, .6, drum(54, 104, .03)]], { drive: 1.8, twice: 5, fall: .9 }],
    ['CHORD', 1.1, [['gm:0', 1, chord([41, 56, 60, 63, 68], .9, 110)], ['gm:48', .5, chord([68, 72, 75], .9, 100)], ['gm:11', .4, chord([75, 80], .8, 96)]], { drive: 2.2, low: 7000, twice: 7, room: .2 }],
    ['STAB', .45, [['gm:61', 1, chord([53, 56, 60, 65], .2, 122)], ['gm:17', .6, chord([53, 60, 65], .2, 116)], ['gm:55', .5, [[0, 53, .3, 116]]]], { drive: 2.6, twice: 7, room: .2 }],
    ['BASS', .8, [['gm:32', 1, [[0, 29, .7, 118]]], ['gm:38', .5, [[0, 29, .6, 112]]]], { drive: 2.4, low: 3500, twice: 7 }],
    ['PLUCK', .55, [['gm:45', 1, chord([53, 60, 68], .3, 122)], ['gm:46', .7, chord([65, 72], .4, 112, .01)]], { drive: 1.9, twice: 7, room: .25 }],
    ['VOICES', .9, [['gm:52', 1, chord([53, 60, 65, 68], .7, 112)], ['gm:53', .5, chord([72], .7, 106)]], { drive: 1.9, twice: 7, room: .35, attack: .05 }],
    ['BELLS', .8, [['gm:14', 1, [[0, 60, .7, 112]]], ['gm:10', .5, [[0, 84, .5, 106]]]], { drive: 1.8, twice: 7 }],
    ['WHISTLE', .6, [['gm:73', 1, [[0, 77, .12, 110], [.13, 75, .35, 116]]], ['gm:78', .4, [[.13, 87, .3, 100]]]], { drive: 1.8, twice: 7, room: .3 }],
    ['CHUG', .6, [['gm:28', 1, run(.1, .06, [41, 41, 44, 41, 46], 118)], ['gm:33', .8, run(.1, .08, [29, 29, 32, 29, 34], 116)]], { drive: 2.6, twice: 5 }]],
  BENT: [
    ['THUD', .5, [['gm:0', 1, chord([21, 28], .5, 124)], [E808, .8, drum(36, 116)]], { drive: 2.8, low: 3000, fall: .9 }],
    ['CRUNCH', .36, [[POWER, 1, drum(38, 124)], [KIT, .7, drum(49, 112)]], { drive: 4, fall: .6, room: .2 }],
    ['SLAM', .4, [['gm:55', 1, [[0, 36, .3, 124]]], [KIT, .7, drum(39, 120)]], { drive: 2.8, fall: .7 }],
    ['GRIT', .16, [[KIT, 1, drum(73, 118)], [KIT, .7, drum(42, 108)], [KIT, .5, drum(69, 104)]], { drive: 2.4, twice: 7 }],
    ['INHALE', .5, [[KIT, 1, drum(57, 116)]], { drive: 1.6, rev: 1, fall: 1.1 }],
    ['DROP', .6, [['gm:47', 1, [[0, 45, .5, 122], [.05, 40, .5, 110], [.1, 35, .5, 104]]]], { drive: 2.4 }],
    ['KNUCKLE', .18, [[KIT, 1, drum(37, 120)], [KIT, .8, drum(61, 118)], ['gm:115', .6, [[0, 52, .1, 118]]]], { drive: 2.6, twice: 7 }],
    ['PLATE', .5, [['gm:14', 1, [[0, 53, .4, 118]]], [KIT, .6, drum(53, 110)], ['gm:114', .5, [[0, 60, .3, 110]]]], { drive: 2.2, twice: 12, fall: .9 }],
    ['ONAIP', .95, [['gm:0', 1, chord([53, 60, 63, 68, 72], 1, 108)]], { drive: 1.9, rev: 1, low: 7000, room: .2 }],
    ['CHOIR', 1, [['gm:52', 1, chord([41, 53, 60, 65, 68], 1, 116)]], { drive: 2, gate: [.085, .065], attack: .12 }],
    ['LOW HORN', .9, [['gm:60', 1, chord([53, 60], .5, 120)]], { drive: 2.4, twice: 12, room: .3 }],
    ['STRUM', .7, [['gm:104', 1, chord([41, 48, 53, 56, 60], .3, 116, 0, .035)], ['gm:107', .6, chord([65, 72], .3, 110, .18, .03)]], { drive: 2, room: .2 }],
    ['SNORE', .6, [['gm:68', 1, chord([41, 47], .5, 118)], ['gm:110', .6, [[0, 41, .5, 116]]]], { drive: 2.6, low: 3000, twice: 5 }],
    ['SKIP', .9, [['gm:4', 1, chord([56, 60, 63, 67], .9, 112)], ['gm:33', .8, [[0, 32, .9, 112]]]], { drive: 2, gate: [.1, .05], low: 7000 }],
    ['RETURN', .7, [['gm:61', 1, chord([56, 60, 63, 67], .5, 118)]], { drive: 2, rev: 1, room: .5 }],
    ['CLOCK', .8, [['gm:14', 1, [[0, 41, .7, 116]]], ['gm:12', .7, run(.1, .08, [77, 72, 77, 72, 77, 72], 100)]], { drive: 1.9 }]],
};
Object.assign(CRATES, BANKED);
const FLUID = process.env.FLUID || '', BANK_SHA = '74594e8f4250680adf590507a306655a299935343583256f3b722c48a1bc1cb0';
const ALL = Object.entries(CRATES).flatMap(([crate, list]) => list.map(x => crate + ' ' + x[0])), ONLY = process.argv[2] === 'hear' ? process.argv.slice(4) : [], NAMES = ALL.filter(n => (FLUID || !BANKED[n.split(' ')[0]]) && (!ONLY.length || ONLY.includes(n) || ONLY.includes(n.split(' ')[0])));

// ---- a worker: plays each, mixes it, and hands its recording back
if (process.send) {
  const { A, C, M, init, engine, Hosts, clone, mountRack } = await import('../tests/hosts-kit.mjs'); await window.S88RackPresets.ready(); const K = window.S88Crate;
  // (FluidSynth plays a MIDI file into a file: no speaker is ever opened. Its own reverb and chorus are off)
  const banked = (kind, program, notes, secs) => {
    const ch = kind === 'gmkit' ? 9 : 0, TICKS = 960, vlq = n => { const out = [n & 127]; while (n >>= 7) out.unshift(n & 127 | 128); return out; }, ev = [[0, 0, [0xC0 | ch, +program]]];
    for (const [at, key, long, v] of notes) ev.push([Math.round(at * TICKS * 2), 2, [0x90 | ch, key, Math.min(127, v)]], [Math.round((at + long) * TICKS * 2), 1, [0x80 | ch, key, 64]]);
    ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]); let t = 0; const body = []; for (const [at, , bytes] of [...ev, [Math.round(secs * TICKS * 2), 3, [0xFF, 0x2F, 0]]]) { body.push(...vlq(at - t), ...bytes); t = at; }
    const num = (n, size) => Array.from({ length: size }, (_, i) => n >> 8 * (size - 1 - i) & 255), dir = mkdtempSync(join(tmpdir(), 's88crate-')), mid = join(dir, 'a.mid'), raw = join(dir, 'a.raw');
    try {
      writeFileSync(mid, Buffer.from([...Buffer.from('MThd'), ...num(6, 4), ...num(0, 2), ...num(1, 2), ...num(TICKS, 2), ...Buffer.from('MTrk'), ...num(body.length, 4), ...body]));
      execFileSync('fluidsynth', ['-ni', '-q', '-R', '0', '-C', '0', '-g', '0.5', '-r', String(RATE), '-T', 'raw', '-O', 's16', '-E', 'little', '-F', raw, FLUID, mid], { stdio: 'ignore' }); const b = readFileSync(raw), out = new Float32Array(Math.ceil(secs * RATE));
      for (let i = 0; i < out.length && i * 4 + 3 < b.length; ++i) out[i] = (b.readInt16LE(i * 4) + b.readInt16LE(i * 4 + 2)) / 65536; return out;
    } finally { rmSync(dir, { recursive: true, force: true }); }
  };
  const play = async ([sound, , notes], secs) => {
    const gm = /^(gm|gmkit):(\d+)$/.exec(sound); if (gm) return banked(gm[1], gm[2], notes, secs);
    await init(2); const [, kind, name] = /^(\w+):(.*)$/.exec(sound), T = kind === 'kit' ? 0 : 1; // (an empty song has its drums first, and then a synth)
   
    if (kind === 'rack') await mountRack(name, T); else if (await C.exec('preset.load', { for: kind, name, t: T }) === false) throw new Error('no ' + sound);
    const song = clone(Hosts.expand(M.song)); if ((song.tracks[T].mode === 3) !== (kind === 'kit')) throw new Error(sound + ' is on the wrong kind of track'); song.tracks.forEach(t => t.patterns.forEach(p => { p.notes = []; })); const e = await engine(song), out = new Float32Array(Math.ceil(secs * RATE / BLOCK) * BLOCK);
    const todo = notes.flatMap(([at, key, long, v]) => [[at, 'noteOn', key, v], [at + long, 'noteOff', key, 64]]).sort((a, b) => a[0] - b[0]);
    for (let b = 0; b * BLOCK < out.length; ++b) { while (todo.length && todo[0][0] <= b * BLOCK / RATE) { const [, what, key, v] = todo.shift(); e.call(what, T, key, v); } const { l, r } = e.stereo(BLOCK / RATE); for (let i = 0; i < BLOCK; ++i) out[b * BLOCK + i] = (l[i] + r[i]) / 2; }
    return out;
  };
  const top = x => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  process.on('message', async name => {
    if (!name) process.exit(0);
    const crate = name.split(' ')[0], [, secs, parts, how = {}] = CRATES[crate].find(x => crate + ' ' + x[0] === name); let sum = null;
    for (const p of parts) { const x = await play(p, secs * 1.3 + .7), m = top(x); if (!(m > 1e-4)) throw new Error(name + ': ' + p[0] + ' made no sound'); sum ||= new Float32Array(x.length); x.forEach((v, i) => { sum[i] += v / m * p[1]; }); }
    const m = top(sum); let x = sum.map(v => v / m);
    if (how.room) { // a small hard room: six combs of unlike lengths and two all-passes, kept under the sound
      const wet = new Float32Array(x.length); for (const d of [1187, 1361, 1553, 1747, 1931, 2203]) { const line = new Float32Array(d); let at = 0, lp = 0; for (let i = 0; i < x.length; ++i) { const y = line[at]; lp += (y - lp) * .42; line[at] = x[i] + lp * .74; at = (at + 1) % d; wet[i] += y / 6; } }
      for (const d of [331, 113]) { const line = new Float32Array(d); let at = 0; for (let i = 0; i < x.length; ++i) { const y = line[at], v = wet[i] + y * .6; line[at] = v; wet[i] = y - v * .6; at = (at + 1) % d; } } x = x.map((v, i) => v + wet[i] * how.room);
    }
    const pole = (f, high) => { const a = 1 - Math.exp(-2 * Math.PI * f / RATE); let y = 0; x = x.map(v => { y += (v - y) * a; return high ? v - y : y; }); };
    if (how.high) { pole(how.high, true); const q = top(x); x = x.map(v => v / q); }
    const g = how.drive || 1; x = x.map(v => Math.tanh(v * g * .9 + .08) - Math.tanh(.08)); // (the tape, a little to one side)
    if (how.low) { pole(how.low); pole(how.low); }
    { const a = Math.exp(-2 * Math.PI * 32 / RATE); let y = 0, was = 0; x = x.map(v => { y = a * (y + v - was); was = v; return y; }); }
    const quiet = top(x) * .012, from = Math.max(0, x.findIndex(v => Math.abs(v) > quiet) - 24 + Math.round((how.attack || 0) * RATE)), len = Math.round(secs * RATE); let cut = x.slice(from);
    if (how.fall) cut = cut.map((v, i) => v * 10 ** (-3 * i / RATE / how.fall));
    if (how.gate) { const [on, off] = how.gate.map(v => Math.round(v * RATE)), edge = 96; cut = cut.map((v, i) => { const q = i % (on + off); return q >= on ? 0 : v * Math.min(1, q / edge, (on - q) / edge); }); }
    if (how.rev) { const end = cut.slice(0, len); end.forEach((v, i) => { const left = end.length - i; if (left < 2400) end[i] = v * left / 2400; }); cut = end.reverse(); }
    // (sampled first as a record played fast: fewer steps for the same sound, and each of them longer when it is let down)
    if (how.twice) { const clock = K.CLOCK / 2 ** (how.twice / 12), once = K.convert(cut, RATE * 2 ** (how.twice / 12), { secs: 9, whole: true }); cut = Float32Array.from({ length: Math.floor(once.length * RATE / clock) }, (_, i) => once[Math.floor(i * clock / RATE)] / 32768); }
    const pcm = K.convert(cut, RATE * 2 ** (-(how.up || 0) / 12), { secs, whole: !!how.whole }); process.send({ name, pcm: Buffer.from(pcm.buffer, pcm.byteOffset, pcm.byteLength).toString('base64') });
  });
  process.on('unhandledRejection', e => { console.error(String(e?.message || e)); process.exit(1); });
  process.send({ ready: true }); await new Promise(() => {});
}

// ---- what they make is put together, in the order above
if (FLUID && createHash('sha256').update(readFileSync(FLUID)).digest('hex') !== BANK_SHA) { console.error('That is not the FluidR3_GM.sf2 that tools/sources/sources.json records'); process.exit(1); }
const got = new Map(), todo = [...NAMES]; await Promise.all(Array.from({ length: WORKERS }, () => new Promise((done, no) => {
  const w = fork(ME); w.on('message', q => { if (q.name) got.set(q.name, Buffer.from(q.pcm, 'base64')); w.send(todo.shift() ?? 0); }); w.on('exit', code => { if (code) { console.error('a worker stopped'); process.exit(1); } done(); }); process.on('exit', () => w.kill());
})));
const CLOCK = 26040, secs = b => b.length / 2 / CLOCK, head = (bytes, rate) => { const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + bytes, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(bytes, 40); return h; };
for (const c of new Set(NAMES.map(n => n.split(' ')[0]))) { const all = NAMES.filter(n => n.startsWith(c + ' ')).reduce((s, n) => s + secs(got.get(n)), 0); console.log(c.padEnd(6), all.toFixed(2) + ' s'); if (all > 10) { console.error(c + ' is over ten seconds'); process.exit(1); } }
if (process.argv[2] === 'hear') { const dir = process.argv[3]; mkdirSync(dir, { recursive: true }); for (const n of NAMES) writeFileSync(dir + '/' + n.replace(/ /g, '-').toLowerCase() + '.wav', Buffer.concat([head(got.get(n).length, CLOCK), got.get(n)])); process.exit(0); }
const json = new URL('ui/samples.json', ROOT), wavAt = new URL('ui/samples.wav', ROOT), text = readFileSync(json, 'utf8'), old = JSON.parse(text).filter(s => s.cat !== 'CRATE'), wav = readFileSync(wavAt), end = Math.max(...old.map(s => s.offset + s.len));
const was = new Map(JSON.parse(text).filter(s => s.cat === 'CRATE').map(s => [s.name, s])); for (const n of ALL) if (!got.has(n)) { const s = was.get(n); if (!s) { console.error(n + ' needs FLUID'); process.exit(1); } got.set(n, wav.subarray(44 + s.offset * 2, 44 + (s.offset + s.len) * 2)); }
let at = end; const mine = ALL.map(name => { const len = got.get(name).length / 2, s = { name, group: name, cat: 'CRATE', vel: 1, rr: 1, rate: CLOCK, root: 60, loop: null, offset: at, len, lo: 0, hi: 127 }; at += len; return s; });
const data = Buffer.concat([wav.subarray(44, 44 + end * 2), ...ALL.map(n => got.get(n))]); writeFileSync(wavAt, Buffer.concat([head(data.length, 44100), data]));
writeFileSync(json, '[\n' + [...old, ...mine].map(s => JSON.stringify(s)).join(',\n') + '\n]\n'); console.log(mine.length + ' recordings, ' + (data.length / 2 - end) * 2 / 1e6 + ' MB');
