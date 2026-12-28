// The recordings the program comes with: sound files in ui/recordings, each with an id of its own that never changes. A
// song's clips name one by that id, or by its name in a song's text (song-spl.js), and it is read in when the song is
// opened (ui/takes.js), so a song that plays one need not carry it. Defines S88Recordings.
//   list         { id, name, title, file, rate, says, by, source, licence }. Their ids are 900001 up: below the ones a
//                visit gives its own takes, above any an engine counts to. rate: what a file is decoded at, for a clip's
//                frames are counted at it
//   of(id)       one by its id           named(name)   one by its name
(function (root) {
'use strict';
const list = [
  { id: 900001, name: 'to-the-river', title: S88L10n.t('ui-recordings-to-the-river-title'), file: 'recordings/to-the-river.mp3', rate: 44100, says: S88L10n.t('ui-recordings-the-first-four-lines-of-to-says'),
    by: 'Newgatenovelist, for LibriVox (2019)', source: 'https://archive.org/details/to_the_river_1901.poem_librivox', licence: S88L10n.t('ui-recordings-public-domain-notice') },
];
root.S88Recordings = { list, of: (/** @type {number} */ id) => list.find(r => r.id === id) || null, named: (/** @type {string} */ name) => list.find(r => r.name === String(name).toLowerCase()) || null };
})(/** @type {any} */ (window));
