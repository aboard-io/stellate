// STELLATE 88 core: THE NOTES OF OTHER PROGRAMS, a MIDI or MusicXML file as a song or as more parts of the one that is open, and
// the song's own notes written as those files where no page can render (a script, a test). The reading and the writing are the
// document package's (os/doc/midi-file.js, musicxml.js, note-score.js); this is their commands. No drawing.
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C, L = window.S88L, Host = window.S88Host, S = window.S88Score, MF = window.S88MidiFile, MX = window.S88MusicXml;
const NAMES = /\.(mid|midi|kar|rmi|musicxml|mxl|xml)$/i;
const bytesOf = (/** @type {any} */ a) => a.data ? Uint8Array.from(atob(a.data), c => c.charCodeAt(0)) : new TextEncoder().encode(a.text || '');
/** a file as a score @param {Uint8Array} b @param {string} [name] @returns {Promise<any>} */
const read = async (b, name = '') => { if (MF.is(b)) return MF.read(b, name); if (MX.is(b)) return MX.open(b, name); throw new Error(S88L10n.t('ui-note-files-value-has-no-notes-that-can-error', { value: String((name || S88L10n.t('ui-note-files-that-file-notice'))) })); };
const library = async () => { await Promise.all(['patches', 'kits'].map(k => L.presetsReady(k))); const patches = L.loadPresets('patches') || [], kits = L.loadPresets('kits') || []; if (!patches.length || !kits.length) throw new Error(S88L10n.t('ui-note-files-the-library-s-sounds-are-not-error')); return { patches, kits }; };
const plain = (/** @type {any} */ a) => (a.midi || a.musicxml) && !a.mix && !a.stems && a.midi !== 'played' && a.musicxml !== 'played' && a.range !== 'loop';
A.noteFile = {
  names: NAMES, read,
  can: (/** @type {any} */ a) => !!plain(a),
  /** the notes as written, handed over @param {any} a */
  save: a => {
    const sc = S.fromSong(window.S88Doc.own(), a.range === 'bars' && a.from && a.to ? { from: (a.from - 1) * 16, to: a.to * 16 } : {}), name = String(sc.name).replace(/[^\p{L}\p{N} _.-]+/gu, ' ').trim() || 'Untitled', out = /** @type {string[]} */ ([]), put = (/** @type {string} */ n, /** @type {Uint8Array} */ b, /** @type {string} */ mime) => { Host.download(n, b, mime); out.push(n); };
    if (a.midi) { put(name + '.mid', MF.write(sc), 'audio/midi'); if (a.split) for (const f of MF.split(sc)) put(name + ' ' + f.name.replace(/[\\/:*?"<>|]+/g, ' ') + '.mid', f.bytes, 'audio/midi'); }
    if (a.musicxml) put(name + '.musicxml', new TextEncoder().encode(MX.write(sc).text), 'application/vnd.recordare.musicxml+xml'); return { files: out };
  },
};
C.defs('files', [
  { id: 'song.import', args: { data: 'str?', text: 'str?', name: 'str?', add: 'bool?' }, copyKeys: 'lst', icon: 'open',
    when: (c, a) => !!(a.data || a.text) && !(a.add && c.s.tracks.length >= 16), whyNot: (c, a) => a.data || a.text ? S88L10n.t('command-song-import-why-1') : S88L10n.t('command-song-import-why-2'),
    gen: () => ({ name: 'Scale.mid', data: 'TVRoZAAAAAYAAAABAGBNVHJrAAAAFACQPGRggDwAAJBAZGCAQAAA/y8A' }),
    run: async (c, a) => { const was = JSON.stringify(M.song.id || ''), sc = await read(bytesOf(a), a.name || ''), { song, report } = S.toSong(sc, { ...await library(), ...(a.add ? { into: M.song } : {}) }); if (a.add && JSON.stringify(M.song.id || '') !== was) throw new Error(S88L10n.t('ui-note-files-another-song-was-opened-meanwhile-error')); if (!A.setSong(song, null, { label: a.add ? S88L10n.t('ui-note-files-add-parts-label') : S88L10n.t('ui-note-files-import-label'), quiet: true })) throw new Error(A.songNo); return report; } },
]);
})();
