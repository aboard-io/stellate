// SONGS IN AND OUT, for the plane's song menu (ui/daw.js songMenu): new, open, keep, and give away. A song goes as a picture of a
// floppy disk, which has the whole song in it with its recordings (ui/os/core/png.js), or as a link, which has the song in its
// address (ui/n9-pack.js). A file dropped on the page opens too. Defines window.S88DawFiles:
//   items(g, el)       the menu's rows
//   open(g, file)      a file as the song: a disk picture, a song file or a song in SPL
//   link(g, hash)      an address with a song (#s=) or a sound (#p=) in it. True when it was one
(function () {
'use strict';
const M = window.S88, L = window.S88L, O = window.S88Ops;
const need = (...f) => window.S88Rooms.need(...f);
const put = (g, song, name) => { g.openSong(song, name); g.say(g.nice(M.song.name) + ' is open. Undo brings the last one back'); };
async function open(g, file) {
  try {
    if (/\.(scl|kbm)$/i.test(file.name)) { g.scala = { name: file.name, text: await file.text() }; return g.enter('room:tuning'); }
    if (/^image\/png$/.test(file.type) || /\.png$/i.test(file.name)) { const s = await L.songFromPNG(new Uint8Array(await file.arrayBuffer())); if (!s) throw new Error('That picture has no song in it'); return put(g, typeof s === 'string' ? JSON.parse(s) : s); }
    if (/\.(json|s88)$/i.test(file.name)) { await need('takes.js').catch(() => {}); let s = JSON.parse(await file.text()); if (window.S88Takes) s = await window.S88Takes.open(s) || s; if (!s || !Array.isArray(s.tracks) || !s.tracks.length) throw new Error('That file has no song in it'); return put(g, window.S88Schema.migrate(s)); }
    if (/\.(spl|txt)$/i.test(file.name)) { await need('kernel.js', 'song-runner.js'); const r = await window.S88Songs.run(await file.text()); if (!r.ok) throw new Error(r.error); return put(g, r.song); }
    if (/^audio\//.test(file.type)) return g.enter('room:recording');
    throw new Error('Stellate can\u2019t open ' + file.name);
  } catch (e) { g.say(String(e.message || e)); }
}
const choose = g => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.png,.json,.s88,.spl,image/png,application/json'; i.onchange = () => i.files[0] && open(g, i.files[0]); i.click(); };
const save = async g => { const cap = L.downloadsCapability(); try { g.say('Making the disk\u2026'); const name = (M.song.name || 'SONG').replace(/[^\w -]/g, '').trim() + '.png', r = await L.exportFile(name, await L.songPNG(), 'image/png', cap); g.say(r.ok ? 'Saved ' + (r.where || name) + '. The picture has the song in it' : r.cancelled ? 'Not saved' : 'It couldn\u2019t be saved: ' + (r.error || '')); } catch (e) { g.say('It couldn\u2019t be saved: ' + e.message); } };
const keepIt = async g => { try { const n = await L.saveSongCopy(); g.say(g.nice(n) + ' is kept, under Songs, Yours'); } catch (e) { g.say('It couldn\u2019t be kept: ' + e.message); } };
const copyText = async s => { try { await navigator.clipboard.writeText(s); return true; } catch (e) { const t = document.createElement('textarea'); t.value = s; document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok; } };
const share = async g => { await need('n9-pack.js'); try { const r = await window.S88N9Pack.encodeSongUrl(M.song); if (r.url.length > 60000) return g.say('This song is too long for a link. Save it as a disk'); g.say(await copyText(r.url) ? 'The link is copied. It has the whole song in it' + ((M.song.tracks || []).some(t => t.mode === 4 && (t.clips || []).length) ? ', but not its recordings' : '') : 'The link could not be copied'); } catch (e) { g.say('This song won\u2019t go in a link: ' + e.message); } };
async function link(g, hash) {
  if (!/^#[sp]=/.test(hash || '')) return false; await need('n9-pack.js'); const N = window.S88N9Pack;
  try {
    if (hash.startsWith('#s=')) { const s = await N.decodeSongHash(hash); if (!s || !Array.isArray(s.tracks)) throw new Error(); put(g, window.S88Schema.migrate(s)); return true; }
    const p = N.decodePresetHash(hash); if (!p || !p.patch) throw new Error(); const t = Math.max(0, M.song.tracks[g.U.t].mode < 3 ? g.U.t : M.song.tracks.findIndex(x => x.mode < 3));
    g.edit([O.set(['tracks', t, 'patch'], p.patch), O.set(['tracks', t, 'vecOn'], p.vecOn ? 1 : 0), ...['vecX', 'vecY', 'vecOrbit'].map(k => O.set(['tracks', t, k], p[k]))], 'OPEN A SOUND'); g.say(g.nice(p.name) + ' is on ' + g.nice(M.song.tracks[t].name)); return true;
  } catch (e) { g.say('That link has no song in it'); return true; }
}
const items = (g, el) => [
  { label: 'New song', go: () => { g.openSong(g.blankSong()); g.U.tab = 'notes'; g.U.shut = false; g.paint(); } }, { label: 'Write a new song\u2026', note: 'a genre, or your idea', go: () => g.enter('room:compose') }, { label: 'Open\u2026', note: 'yours, and others', go: () => g.find('songs') }, { label: 'Open a file\u2026', go: () => choose(g) }, '-',
  { label: 'Keep a copy', note: 'in this browser', go: () => keepIt(g) }, { label: 'Rename\u2026', go: () => g.ask(el, 'Song name', g.nice(M.song.name), v => g.edit([O.set(['name'], v)], 'RENAME SONG')) }, '-',
  { label: 'Export\u2026', note: 'sound, notes, video', go: () => g.enter('room:export') }, { label: 'Save as a disk', note: 'a picture with the song in it', go: () => save(g) }, { label: 'Copy a link', note: 'the song is in it', go: () => share(g) }];
addEventListener('dragover', e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files') && !e.defaultPrevented) e.preventDefault(); });
addEventListener('drop', e => { const f = e.dataTransfer && e.dataTransfer.files[0], S = window.S88Surface; if (!f || e.defaultPrevented || !S || !S.ready) return; e.preventDefault(); open(S.page.g, f); });
window.S88DawFiles = { items, open, link };
})();
