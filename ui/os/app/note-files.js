// STELLATE 88 core: OPENING A FILE (one that is a whole song is read by song-files.js), THE NOTES OF OTHER PROGRAMS, a MIDI or MusicXML file as a song or as more parts of the one that is open, and
// the song's own notes written as those files where no page can render (a script, a test). The reading and the writing are the
// document package's (os/doc/midi-file.js, musicxml.js, note-score.js); this is their commands. No drawing.
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C, L = window.S88L, Host = window.S88Host, S = window.S88Score, MF = window.S88MidiFile, MX = window.S88MusicXml, { t } = window.S88L10n;
const NAMES = /\.(mid|midi|kar|rmi|musicxml|mxl|xml)$/i;
const bytesOf = (/** @type {any} */ a) => a.data ? Uint8Array.from(atob(a.data), c => c.charCodeAt(0)) : new TextEncoder().encode(a.text || '');
/** a file as a score @param {Uint8Array} b @param {string} [name] @returns {Promise<any>} */
const read = async (b, name = '') => { if (MF.is(b)) return MF.read(b, name); if (MX.is(b)) return MX.open(b, name); throw new Error(name && !NAMES.test(name) ? t('files-stellate-can-t-open', { name }) : (name || 'That file') + ' has no notes that can be read: it is not MIDI or MusicXML'); };
const library = async () => { await Promise.all(['patches', 'kits'].map(k => L.presetsReady(k))); const patches = L.loadPresets('patches') || [], kits = L.loadPresets('kits') || []; if (!patches.length || !kits.length) throw new Error('The library’s sounds are not here yet'); return { patches, kits }; };
const plain = (/** @type {any} */ a) => (a.midi || a.musicxml || a.mxl) && !a.mix && !a.stems && a.midi !== 'played' && a.musicxml !== 'played' && a.range !== 'loop' && !a.als && !a.abl && !a.dawproject && !a.disk && !a.project && !a.score;
A.noteFile = {
  names: NAMES, read,
  can: (/** @type {any} */ a) => !!plain(a),
  /** the notes as written, handed over @param {any} a */
  save: a => {
    const yard = /** @type {any} */ (A).yardStand, wait = yard?.sure(); if (wait) return wait.then(() => A.noteFile.save(a)); // (the yard where it stands on a track: ui/os/app/yard-stand.js)
    const own = /** @type {any} */ (A).audition?.exportSong() ?? window.S88Doc.own();
    const src = yard?.out(own) ?? own, range = a.range === 'bars' && a.from && a.to ? { from: (a.from - 1) * 16, to: a.to * 16 } : {};
    const preserveRepeats = a.musicxml === 'written' || a.musicxml === 'mxl' || !!a.mxl;
    const sc = S.fromSong(src, { ...range, preserveRepeats }), scMidi = preserveRepeats && a.midi ? S.fromSong(src, range) : sc;
    const name = String(sc.name).replace(/[^\p{L}\p{N} _.-]+/gu, ' ').trim() || 'Untitled', out = /** @type {string[]} */ ([]), put = (/** @type {string} */ n, /** @type {Uint8Array} */ b, /** @type {string} */ mime) => { Host.download(n, b, mime); out.push(n); };
    if (a.midi) { put(name + '.mid', MF.write(scMidi), 'audio/midi'); if (a.split) for (const f of MF.split(scMidi)) put(name + ' ' + f.name.replace(/[\\/:*?"<>|]+/g, ' ') + '.mid', f.bytes, 'audio/midi'); }
    if (a.musicxml === 'mxl' || a.mxl) put(name + '.mxl', MX.writeMxlSync(sc), 'application/vnd.recordare.musicxml');
    if (a.musicxml && a.musicxml !== 'mxl') put(name + '.musicxml', new TextEncoder().encode(MX.write(sc).text), 'application/vnd.recordare.musicxml+xml');
    return { files: out };
  },
};
C.defs('files', [
  { id: 'song.import', outside: 'it reads a file', args: { data: 'str?', text: 'str?', name: 'str?', add: 'bool?' }, words: ['open', 'file', 'midi', 'musicxml', 'disk', 'dawproject'], label: 'OPEN A FILE', short: 'IMPORT', icon: 'open', tip: 'A file as a new song: a disk picture, a song file, a song in SPL, a .dawproject, MIDI or MusicXML. With add, the parts of a MIDI or MusicXML file go in this one. With no file given it asks for one',
    examples: [{ say: 'open a file', args: {} }], when: (c, a) => !(a.add && (c.s.tracks.length >= 16 || A.songFiles.is(a.name || ''))), whyNot: (c, a) => c.s.tracks.length >= 16 ? 'This song has 16 sounds already, the most there can be' : 'That file is a song of its own: only the parts of MIDI or MusicXML can be added',
    gen: () => ({ name: 'Scale.mid', data: 'TVRoZAAAAAYAAAABAGBNVHJrAAAAFACQPGRggDwAAJBAZGCAQAAA/y8A' }),
    run: async (c, a) => {
      const f = a.data || a.text ? { name: a.name || '', bytes: bytesOf(a) } : await Host.pickFile([...a.add ? [] : A.songFiles.ends, 'mid', 'midi', 'musicxml', 'mxl', 'xml']);
      if (!f) return false;
      if (!a.add && A.songFiles.is(f.name)) {
        const r = await A.songFiles.open(f.bytes, f.name); if (!r) return false;
        Host.say(r.parts === undefined ? t('files-is-open-undo-brings-the-last', { name: r.name }) : t('files-opened-tracks-notes-undo-brings-the', { name: r.name, count: r.parts, count2: r.notes })); return r;
      }
      const was = JSON.stringify(M.song.id || ''), sc = await read(f.bytes, f.name), { song, report } = S.toSong(sc, { ...await library(), ...(a.add ? { into: M.song } : {}) });
      if (a.add && JSON.stringify(M.song.id || '') !== was) throw new Error('Another song was opened meanwhile');
      if (!A.setSong(song, null, { opening: !a.add, label: a.add ? 'ADD PARTS' : 'IMPORT', quiet: true })) throw new Error(A.songNo); return report;
    } },
]);
})();
