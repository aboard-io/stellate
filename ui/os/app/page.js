// STELLATE 88 core: WHAT ONLY A PAGE CAN DO, as commands: a file chosen on this machine, a window opened, a song kept under a name that is
// typed. So that every row of a menu is a command (ui/os/app/menus.js), and a script or a key does what the menu does. The page gives
// what does each in A.opens, by the command's name (ui/menu-rows.js). With no page they are listed and say what they need.
(function () {
'use strict';
const C = window.S88C, A = window.S88App, M = window.S88;
/** @param {string} id @param {string} label @param {string} icon @param {string} tip @param {Partial<CommandSpec>} [more] @returns {CommandSpec} */
const on = (id, label, icon, tip, more = {}) => ({ id, args: {}, label, icon, tip, screen: 'It opens something on the page', writes: [], gen: () => null,
  when: () => !!A.opens?.[id], whyNot: 'This needs the page', run: (_c, a) => { const does = A.opens?.[id]; return does ? Promise.resolve(does(a || {})) : false; }, ...more });
const kept = { when: () => !!A.opens && M.refusedSong === undefined, whyNot: () => A.opens ? 'This song could not be read. Choose Save original' : 'This needs the page' };
C.defs('ui', [
  on('page.blank', 'NEW SONG', 'newdoc', 'An empty song, in place of the one that is open. Undo brings that one back'),
  on('page.piece', 'NEW PIANO PIECE', 'newdoc', 'A song for two hands, with its pages of notation'),
  on('page.start', 'START PAGE', 'star', 'The page with the songs to begin from'),
  on('page.songs', 'SONGS', 'open', 'The list of songs: yours, and those that come with the program'),
  on('page.file', 'OPEN A FILE', 'open', 'Choose a song, a recording or a MIDI file on this machine'),
  on('page.original', 'SAVE ORIGINAL', 'save', 'A song that could not be read, saved as it came'),
  on('song.keep', 'SAVE', 'save', 'Keep the song with your songs, in its own entry', kept),
  on('song.saveAs', 'SAVE AS', 'save', 'Keep the song under another name, and go on with that one', kept),
  on('page.disk', 'SAVE AS DISK', 'save', 'The song in a picture of a disk, which opens as the song', kept),
  on('page.bounce', 'BOUNCE OPTIONS', 'save', 'Choose what of the song becomes audio, and how: with t, that track', { args: { t: 'int?' } }),
  on('page.midi', 'MIDI SETTINGS', 'piano', 'The keyboards and controllers that are plugged in, and what each is for'),
  on('page.keys', 'SHORTCUTS', 'piano', 'The set of keyboard shortcuts: stellate, classic or pencil. With no name, the ones you changed go back', { args: { name: 'str?' } }),
  on('page.pad', 'TAP PAD', 'metro', 'The next pad that is struck sets the tempo from then on, or stops doing so'),
  on('page.keep', 'KEEP LAST TAKE', 'save', 'Keep what was just played, though nothing was recording'),
  on('page.theory', 'WORLD MUSIC', 'open', 'The shelf of scales, rhythms and tunings', { args: { kind: 'str?' } }),
  on('page.sounds', 'REPLACE INSTRUMENT', 'open', 'The sounds there are for a track, to choose another from', { args: { t: 'int' } }),
  on('page.lanes', 'ADD AUTOMATION', 'plus', 'What of a track can change over the song, to choose from', { args: { t: 'int' } }),
  on('page.row', 'SHOW A ROW', 'pSong', 'A row over the tracks, shown or put away: chords, trans, feel, tempo or video', { args: { id: 'str' } }),
  on('page.snap', 'SNAP', 'metro', 'What clips and their ends keep to as they are dragged, in bars', { args: { value: 'num|str' } }),
  on('page.learn', 'FOLLOW A CONTROLLER', 'piano', 'The next knob that is turned on a controller moves this control from then on', { args: { at: 'str' } }),
]);
})();
