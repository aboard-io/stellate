// The places a script can name (go.notes, go.vid): each a command that asks the host to show it (S88Host.go). With no
// one showing pages, it only sets which one is meant. Adds to S88App.pages.
(function () {
'use strict';
const A = window.S88App, Host = window.S88Host, U = window.S88State.U;
/** @type {[string, string, string, string][]} */ const PAGES = [
  ['chords', 'CHORDS', 'chord', 'Edit the song\'s chord sequences'],
  ['chip', 'CHIP', 'driver', 'Chip voices and tracker macros, a tick at a time'],
  ['driver', 'DRIVER', 'driver', 'The music driver: arps, waves, pulse and filter, a tick at a time'],
  ['zones', 'MIDI', 'piano', 'Key zones, MIDI out and the clock'],
  ['arrange', 'ARRANGE', 'pSong', 'Arrange the song as a chain of scenes, or perform it live'],
  ['sample', 'SAMPLE', 'pSample', 'Browse, chop, import and record samples'],
  ['band', 'COMPOSE', 'pBand', 'Make a song from a genre, or mix a genre into this one'],
  ['vid', 'VID', 'pVid', 'Make a picture, layer it over the music and time the transitions'],
  ['audio', 'AUDIO', 'mAUDIO', 'Clips of recorded audio on the bars: record, import, edit'],
  ['table', 'CUBE', 'pTable', 'Build wave cubes, see them every way at once and draw paths through them'],
  ['studios', 'STUDIOS', 'studioEast', 'Small rooms with chosen instruments, a surface to play them and a lesson'],
  ['help', 'HELP', 'mHELP', 'The manual: every page, control and icon explained'],
  ['looper', 'LOOPER', 'loop', 'Four loops from the input, locked to the bars'],
  ['mix', 'MIX', 'pMix', 'Levels, sends, inserts, effects and the master'],
  ['design', 'DESIGN', 'pencil', 'Effects, mangles, voices, scripts'],
  ['dj', 'DJ', 'clipSpin', 'Two decks and a mixer: beatmatch, crossfade, swap the bass'],
  ['place', 'PLACE', 'bullseye', 'Where each track sits around you: ears or speakers'],
  ['files', 'FILES', 'pFiles', 'Songs, presets and init'],
  ['mod', 'MOD', 'pMod', 'LFOs, mod envelope and mod matrix'],
  ['sound', 'SOUND', 'pSound', 'The track\'s sound: algorithm, operators, filter'],
  ['memory', 'MEMORY', 'mMEMORY', 'The ROM, the RAM and the card\'s disk as they fill'],
  ['notes', 'NOTES', 'pPattern', 'Write a pattern: piano roll, drum grid or steps'],
];
for (const [key, name, icon, tip] of PAGES) if (!A.page(key)) A.add({ key, name, icon, tip, draw: () => {} });
Host.use({ go: (/** @type {string} */ key) => { U.page = A.ALIAS[key] || key; } });
A.pageCmds();
})();
