// STELLATE 88 core: A SONG FROM A FILE OR AN ADDRESS, and one that could not be read given back as it came. Each kind of song file is
// read here into a song: a disk picture (os/core/png.js), a song file, a song in SPL, a .dawproject. The command that takes the file is
// song.import (note-files.js), which reads notes itself. No drawing.
(function () {
'use strict';
const M = window.S88, A = window.S88App, C = window.S88C, L = window.S88L, O = window.S88Ops, Doc = window.S88Doc, Host = window.S88Host, P = window.S88PNG, { t } = window.S88L10n;
const W = /** @type {any} */ (window);
/** @typedef {{ song: any, media?: any[], parts?: number, notes?: number, left?: string[] }} SongRead a song read, the recordings still to go in with it, and what was left out */

/** a part of the program that waits till it is wanted, by its name in the window: null where there is none @param {string} name @param {...string} files @returns {Promise<any>} */
A.part = async (name, ...files) => {
  if (W[name] && !files.some(f => W.S88Later?.waits(f))) return W[name];
  if (W.S88Rooms) await W.S88Rooms.need(...files); else for (const f of files) await Host.script(f);
  return W[name] || null;
};

/** a script run by itself, from an empty song: beside this page where there is one, or else here, with the song that is open kept aside
 * @param {string} src @returns {Promise<SongRead>} */
async function scripted(src) {
  const S = await A.part('S88Songs', 'kernel.js', 'song-runner.js');
  if (S && (W.S88Kernel || W.S88SongSpl.alone(src))) {
    const r = await S.run(src); if (!r.ok) throw new Error(r.error);
    return { song: r.song, media: r.media };
  }
  const back = Doc.checkpoint();
  try {
    C.exec('song.init', {}, { confirmed: true });
    const r = await W.S88Spl.run(src, A.splHost); if (!r.ok) throw new Error(r.error);
    return { song: O.clone(M.song) };
  } finally { back(); }
}
/** a song file's text, its recordings put in @param {string} text @returns {Promise<SongRead>} */
async function written(text) {
  const song = /** @type {any} */ (window.S88Schema.readSong(text)), T = await A.part('S88Takes', 'takes.js').catch(() => null);
  if (T) return { song: await T.open(song) || song };
  const { media, ...rest } = song;
  return { song: rest, media };
}
/** a .dawproject, its sound files as recordings on the rows they are on @param {Uint8Array} bytes @returns {Promise<SongRead>} */
async function project(bytes) {
  const Z = await A.part('S88DawProject', 'os/doc/zip.js', 'os/export/parts.js', 'os/export/plugins.js', 'os/export/dawproject.js');
  const r = Z && await Z.importProject(bytes); if (!r?.song) throw new Error(t('files-that-dawproject-could-not-be-read'));
  const T = r.audioFiles.length ? await A.part('S88Takes', 'takes.js') : null, own = new Set(), left = [];
  for (const f of r.audioFiles) {
    const tr = r.song.tracks[f.track]; if (!tr || tr.mode !== 4) continue;
    if (!T) { left.push(f.name); continue; }
    if (!own.has(tr)) {
      if (tr.clips?.length && tr.clips.every((/** @type {any} */ c) => T.info(c.media))) continue;
      tr.clips = []; own.add(tr);
    }
    const media = await T.fromFile(new File([f.bytes], f.name, { type: 'audio/wav' }));
    (tr.clips ||= []).push({ media, at: f.time * 4, lock: 0, bpm: r.song.bpm, name: f.name });
  }
  return { song: r.song, parts: r.report.parts.length, notes: r.report.notes, ...(left.length ? { left } : {}) };
}
/** @type {[RegExp, (b: Uint8Array) => Promise<SongRead>][]} */
const KINDS = [
  [/\.png$/i, async b => {
    const s = /** @type {any} */ (await L.songFromPNG(b)); if (!s) throw new Error(t('files-that-picture-has-no-song-in'));
    return { song: typeof s === 'string' ? JSON.parse(s) : s };
  }],
  [/\.(json|s88)$/i, b => written(new TextDecoder().decode(b))],
  [/\.(spl|txt)$/i, b => scripted(new TextDecoder().decode(b))],
  [/\.dawproject$/i, project],
];
/** the endings of the files that are a song, for a picker */
const ENDS = ['png', 'json', 's88', 'spl', 'txt', 'dawproject'];
A.songFiles = {
  ends: ENDS, is: name => KINDS.some(([re]) => re.test(name)),
  /** the song in the place of the one that is open: what came in, or null when it was refused, which has been said. It throws what is wrong with the file */
  open: async (bytes, name) => {
    const kind = KINDS.find(([re]) => re.test(name)); if (!kind) throw new Error(t('files-stellate-can-t-open', { name }));
    const { song, media, ...more } = await kind[1](bytes);
    const put = (/** @type {any} */ s) => C.exec('song.load', { song: s }) !== false;
    if (!(media?.length ? await A.openRecorded({ song, media }, () => true, put) : put(song))) return null;
    return { name: M.song.name, ...more };
  },
};

const ADDRESS = /^[^#]*#?([sp])=/, EARLY = (/** @type {unknown} */ e) => e instanceof Error && e.message === M.earlySong;
/** the track a sound from elsewhere goes on: the one in front, or the first that plays a sound @param {CommandCtx} c */
const forSound = c => Math.max(0, c.tr?.mode < 3 ? c.t : c.s.tracks.findIndex(x => x.mode < 3));
C.defs('files', [
  { id: 'song.recorded', outside: 'its recordings are kept on this computer', args: { song: 'obj', media: 'list?', name: 'str?', entry: 'str?', still: 'fn?' }, writes: ['tracks', 'scenes', 'sections'], label: 'OPEN A SONG AND ITS RECORDINGS', noIcon: 'a song',
    tip: 'Put a whole song in the place of this one, with the recordings that came with it. Undo brings back what was there. still: asked again when the recordings are in, so a page that was closed meanwhile does not change the song',
    when: (c, a) => Array.isArray(a.song?.tracks) && a.song.tracks.length > 0, whyNot: 'That is not a song', gen: () => null, walk: 'a song with its recordings in hand',
    run: (c, a) => A.openRecorded({ song: a.song, media: a.media }, () => !a.still || !!a.still(), (/** @type {any} */ s) => C.exec('song.load', { song: s, name: a.name, entry: a.entry }) !== false) },
  { id: 'song.openLink', outside: 'it waits for a song to be read', args: { url: 'str' }, writes: ['tracks', 'scenes', 'sections'], words: ['address', 'url', 'shared', 'paste'], label: 'OPEN A LINK', icon: 'link',
    tip: 'Open the address of a song, as song.link makes it, or of a sound, which goes on the track in front. Undo brings back what was there', examples: [{ say: 'open this link', args: { url: '#s=…' } }],
    when: (c, a) => ADDRESS.test(a.url || ''), whyNot: 'Give it the address of a song or a sound made here', gen: () => null, walk: 'an address that song.link made',
    run: async (c, a) => {
      const N = await A.part('S88SongPack', 'song-pack.js'), hash = '#' + a.url.slice(a.url.indexOf('#') + 1), no = t('files-that-link-has-no-song-in');
      if (!N) throw new Error('Nothing here can read a song from an address');
      if (hash.startsWith('#p=')) {
        const p = N.decodePresetHash(hash); if (!p?.patch) throw new Error(no);
        const at = forSound(c); if (C.exec('sound.put', { sound: { patch: p.patch } }, { at: { track: at }, label: 'OPEN A SOUND' }) === false) return false;
        Host.say(t('files-is-on', { name: p.name, track: M.song.tracks[at]?.name || '' })); return { sound: p.name, track: at };
      }
      let song; try { song = await N.decodeSongHash(hash); if (!Array.isArray(song?.tracks)) throw new Error(no); song = await L.songFromLink(song); } catch (e) { throw EARLY(e) ? e : new Error(no); }
      if (C.exec('song.load', { song }) === false) return false;
      Host.say(t('files-is-open-undo-brings-the-last', { name: M.song.name })); return { name: M.song.name };
    } },
  { id: 'song.original', outside: 'it hands over a file', args: { index: 'int?' }, writes: [], words: ['refused', 'rescue', 'unread', 'broken'], label: t('files-save-original'), icon: 'down',
    tip: 'A song that could not be read, as a file, just as it came: the one that is open, or one of those that were kept aside (index, from 0)', examples: [{ say: 'save the song that would not open', args: {} }], gen: () => null, walk: 'a song that could not be read',
    run: async (c, a) => {
      const cap = L.downloadsCapability(), /** @type {string[]} */ kept = M.refusedSong !== undefined ? [M.refusedSong] : await W.S88KeptSong?.getOriginals() || [];
      if (kept.length > 1 && a.index == null) throw new Error('There are ' + kept.length + ': say which, index=0 to ' + (kept.length - 1));
      const text = kept[a.index ?? 0]; if (text == null) throw new Error(kept.length ? 'There is no such song kept: index=0 to ' + (kept.length - 1) : 'Every song here could be read');
      const r = await L.exportFile(t('files-original-name'), new TextEncoder().encode(text), 'application/json', cap); if (!r.ok) throw new Error(t('files-original-failed'));
      Host.say(t('files-original-saved')); return { name: r.where || t('files-original-name') };
    } },
]);
})();
