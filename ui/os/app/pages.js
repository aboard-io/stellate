// The places a script can name (go.notes, go.vid): each a command that asks the host to show it (S88Host.go). With no
// one showing pages, it only sets which one is meant. Adds to S88App.pages. The page itself says where each is: ui/home.js.
(function () {
'use strict';
const A = window.S88App, Host = window.S88Host, U = window.S88State.U;
/** @type {[string, string, string, string][]} */ const PAGES = [
  ['chords', 'CHORDS', 'chord', 'Edit the song\'s chord sequences'],
  ['arrange', 'ARRANGE', 'pSong', 'Arrange the song as a chain of scenes, or perform it live'],
  ['vid', 'VID', 'pVid', 'Make a picture, layer it over the music and time the transitions'],
  ['table', 'Wave cube', 'pTable', 'Build wave cubes, see them every way at once and draw paths through them'],
  ['studios', 'STUDIOS', 'studioEast', 'Small rooms with chosen instruments, a surface to play them and a lesson'],
  ['mix', 'MIX', 'pMix', 'Levels, sends, inserts, effects and the master'],
  ['design', 'DESIGN', 'pencil', 'Effects, mangles, voices, scripts'],
  ['files', 'FILES', 'pFiles', 'Songs, presets and init'],
  ['mod', 'MOD', 'pMod', 'LFOs, mod envelope and mod matrix'],
  ['sound', 'SOUND', 'pSound', 'The track\'s sound: algorithm, operators, filter'],
  ['notes', 'NOTES', 'pPattern', 'Write a pattern: piano roll, drum grid or steps'],
];
for (const [key, name, icon, tip] of PAGES) if (!A.page(key)) A.add({ key, name, icon, tip });
Host.use({ go: (/** @type {string} */ key) => { U.page = A.ALIAS[key] || key; } });
A.pageCmds();
})();
