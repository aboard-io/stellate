// SONGS IN AND OUT, for the plane's song menu (ui/daw.js songMenu): new, open, keep, and give away. A song goes as a picture of a
// floppy disk, which has the whole song in it with its recordings (ui/os/core/png.js), or as a link, which has the song in its
// address (ui/n9-pack.js). A file dropped on the page opens too. A sound file goes where it is dropped: a recording on the bar
// under the pointer, a pad's sample, a sound's own; while it is held over the page a mark says which. Defines window.S88DawFiles:
//   items(g, el)       the menu's rows
//   open(g, file)      a file as the song: a disk picture, a song file or a song in SPL. A sound file is a recording at the start
//   land(g, files, at) sound files put at a place of the page (placeAt), as one step of undo
//   link(g, hash)      an address with a song (#s=) or a sound (#p=) in it. True when it was one
(function () {
'use strict';
const msg = window.S88L10n.t;
const musicLabels = window.S88MusicLabels;
const keymaps = {
  stellate: () => msg('song-menu-keymap-stellate'),
  pencil: () => msg('song-menu-keymap-pencil'),
  classic: () => msg('song-menu-keymap-classic'),
};
const language = window.S88L10n;
const M = window.S88, L = window.S88L, O = window.S88Ops, A = window.S88App, C = window.S88C;
const KM = () => window.S88Keymaps;

const need = (...f) => window.S88Rooms.need(...f);
const put = (g, song, name) => { if (g.openSong(song, name)) g.say(msg('files-is-open-undo-brings-the-last', { name: g.nice(M.song.name) })); };
/** a film. (A .webm is as often a recording of sound: it is a film only when it is dropped on the video editor) */
const isFilm = f => /\.(mp4|m4v|mov)$/i.test(f.name || '') || /^video\/(?!webm)/.test(f.type || '');
const isSound = f => !isFilm(f) && (/\.(wav|wave|aiff?|aifc|flac|mp3|m4a|aac|ogg|oga|opus|webm|caf)$/i.test(f.name || '') || /^audio\/(?!.*midi?$)/.test(f.type || ''));
/** films go to the video editor (ui/room-video.js), which reads them and puts the first in */
const toFilm = (g, films) => {
  g.films = films;
  g.enter('room:video');
};
async function open(g, file) {
  try {
    if (isFilm(file)) return toFilm(g, [file]);
    if (isSound(file)) return await land(g, [file], null);
    if (/\.dawproject$/i.test(file.name)) { await need('os/export/zip.js', 'os/export/dawproject.js'); const r = await window.S88DawProject.importProject(new Uint8Array(await file.arrayBuffer())); if (!r || !r.song) throw new Error(msg('files-that-dawproject-could-not-be-read')); put(g, window.S88Schema.migrate(r.song)); g.say(msg('files-opened-tracks-notes-undo-brings-the', { name: g.nice(M.song.name), count: r.report.parts.length, count2: r.report.notes })); return; }
    await need('note-files.js').catch(() => {}); const NF = window.S88NoteFiles; if (NF && NF.is(file)) return await NF.open(g, file); // (MIDI and MusicXML)
    if (/\.(scl|kbm)$/i.test(file.name)) { g.scala = { name: file.name, text: await file.text() }; return g.enter('room:tuning'); }
    if (/^image\/png$/.test(file.type) || /\.png$/i.test(file.name)) { const s = await L.songFromPNG(new Uint8Array(await file.arrayBuffer())); if (!s) throw new Error(msg('files-that-picture-has-no-song-in')); return put(g, typeof s === 'string' ? JSON.parse(s) : s); }
    if (/\.(json|s88)$/i.test(file.name)) { await need('takes.js').catch(() => {}); let s = JSON.parse(await file.text()); if (window.S88Takes) s = await window.S88Takes.open(s) || s; if (!s || !Array.isArray(s.tracks) || !s.tracks.length) throw new Error(msg('files-that-file-has-no-song-in')); if (s.pluginStates) await window.S88PluginStates.outOf(s); return put(g, window.S88Schema.migrate(s)); }
    if (/\.(spl|txt)$/i.test(file.name)) { await need('kernel.js', 'song-runner.js'); const r = await window.S88Songs.run(await file.text()); if (!r.ok) throw new Error(r.error); return put(g, r.song); }
    throw new Error(msg('files-stellate-can-t-open', { name: file.name }));
  } catch (e) { g.say(String(e.message || e)); }
}
/** files handed over, by a drop or the picker: the sounds among them where they were let go, or else the first as the song */
const take = (g, files, at) => { const l = [...files], s = l.filter(isSound), films = l.filter(isFilm); return films.length ? toFilm(g, films) : s.length ? land(g, s, at) : l[0] ? open(g, l[0]) : false; };
const choose = g => { const i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.accept = '.png,.json,.s88,.spl,.txt,.scl,.kbm,.dawproject,.mid,.midi,.musicxml,.mxl,.xml,.wav,.aif,.aiff,.flac,.mp3,.m4a,.ogg,.webm,image/png,application/json,audio/*,video/*'; i.onchange = async () => { if (await take(g, i.files, null) === true) g.enter('room:recording'); }; i.click(); }; // (a sound picked from the menu is shown in the recording room)

// ======================================================================= a sound file, and where it goes
const S = () => M.song, isRow = t => !!S().tracks[t] && S().tracks[t].mode === 4;
/** the place on the page under a point: { kind: 'row', t, bar } (t -1: a new row), { kind: 'pad', t, pad } or { kind: 'sound', t, op }, and box, the part of the page it is */
function placeAt(g, px, py) {
  const { t, bar, box, el } = window.S88Surface.spot(px, py), start = { kind: 'row', t: -1, bar: 0, box: null };
  const up = q => el && el.closest(q);
  // the sound that is open: its pads, and its waves
  if (up('.draw')) {
    const tr = S().tracks[t], pad = up('.padb'), card = up('[data-card]'), sound = g.U.tab === 'sound';
    if (sound && tr.mode === 3 && (pad || card)) {
      return { kind: 'pad', t, pad: pad ? Number(pad.dataset.k.slice(3)) : g.U.pad, box: (pad || card).getBoundingClientRect() };
    }
    if (sound && tr.mode < 3 && card) {
      const m = /^model\d+\.(\d+)$/.exec(card.dataset.card);
      return { kind: 'sound', t, op: m ? Number(m[1]) : -1, box: card.getBoundingClientRect() };
    }
    return isRow(t) ? { ...start, t } : start;
  }
  if (t < 0) return start;
  return { kind: 'row', t: isRow(t) ? t : -1, bar, box };
}
const cardName = (g, at) => at.kind === 'pad' ? g.padsOf(S().tracks[at.t])[at.pad] : g.nice(S().tracks[at.t].name);
const says = (g, at) => at.kind === 'pad' ? msg('files-drop-on-pad', { name: cardName(g, at) }) : at.kind === 'sound' ? msg('files-drop-on-sound', { name: cardName(g, at) })
  : at.t >= 0 ? msg('files-drop-in-row', { bar: at.bar + 1, name: g.nice(S().tracks[at.t].name) }) : msg('files-drop-new-row', { bar: at.bar + 1 });
const list = language.list;
/** SOUNDS put at a place, and what was done said. True when one went on a row */
async function land(g, files, at) {
  at = at || { kind: 'row', t: -1, bar: 0 }; const TK = window.S88Takes, C = window.S88C, Doc = window.S88Doc, bad = [], got = [], song = S().id; g.say(msg('files-reading', { name: list(files.map(f => f.name)) }));
  const plain = f => String(f.name || 'Recording').replace(/\.[^.]*$/, '').slice(0, 40) || 'Recording', card = at.kind !== 'row';
  // (all of it read first, so that what follows is one step)
  for (const f of at.kind === 'sound' ? files.slice(0, 1) : files) try {
    if (!card) got.push([f, await TK.fromFile(f)]);
    else { const i = await M.importSample(await f.arrayBuffer(), plain(f).slice(0, 24)); if (!(i >= 0) || !M.samples[i]) throw new Error(); got.push([f, M.samples[i].name]); }
  } catch (e) { bad.push(f.name); }
  const no = bad.length ? msg('files-cannot-read', { files: list(bad) }) : ''; if (!got.length) { g.say(no); return false; } if (S().id !== song) return false;
  const from = Doc.history.length; let done = 0, t = at.t, said = ''; Doc.seal(); Doc.begin();
  try {
    if (card) got.forEach(([, group], i) => {
      const pads = (S().tracks[t].kit || []).length, pad = at.pad + i, base = ['tracks', t].concat(at.kind === 'pad' ? ['kit', pad] : 'patch', 'ops'), ops = () => O.get(S(), base), k = at.op >= 0 ? at.op : Math.max(0, at.kind === 'pad' ? 0 : (ops() || []).findIndex(o => o.type !== 'OFF')); if (at.kind === 'pad' && pad >= pads) return;
      if (C.exec('sample.use', { group, t, op: k, ...(at.kind === 'pad' ? { pad } : {}) }) === false) return; done++;
      if (!(at.op >= 0)) g.edit(ops().map((o, j) => j !== k && o.type !== 'OFF' ? O.set(base.concat(j, 'type'), 'OFF') : null).filter(Boolean), 'USE SAMPLE'); // (it is the whole of the sound, not one more layer of it)
    });
    else {
      if (t < 0) { const n = S().tracks.length; if (C.exec('track.add', { mode: 4 }) === false || S().tracks.length === n) { g.say(msg('files-the-song-has-all-the-rows')); return false; } t = n; C.exec('track.rename', { t, value: plain(got[0][0]).slice(0, 24) }); }
      let s = at.bar * 16; const K = window.S88Clips, T = { rate: id => (TK.info(id) || {}).rate || 48000, len: id => (TK.info(id) || {}).frames || 0 };
      for (const [f, id] of got) { const clip = { media: id, at: s, lock: 0, bpm: S().bpm, name: plain(f) }; if (C.exec('clip.add', { clip }, { at: { track: t } }) === false) break; done++; s = Math.ceil(K.geo(clip, T, K.clock(S(), M.tempoMap(S()))).end / 16 - 1e-6) * 16; } // (several follow one another, each from a bar)
      g.U.t = t;
    }
  } finally { Doc.end(); Doc.collapse(from, card ? 'USE SAMPLE' : 'ADD AUDIO'); }
  const names = list(got.slice(0, done).map(([f]) => plain(f))); if (done) said = at.kind === 'row' ? msg('files-dropped-in-row', { files: names, count: done, bar: at.bar + 1 })
    : at.kind === 'pad' ? msg('files-dropped-on-pads', { files: names, count: done, pads: list(got.slice(0, done).map((_, i) => g.padsOf(S().tracks[t])[at.pad + i])) })
      : msg('files-dropped-on-sound', { files: names, name: cardName(g, at) });
  g.paint(); g.say(said && no ? msg('app-two-sentences', { first: said, second: no }) : said || no); if (done && card) g.hearSoon(t, at.kind === 'pad' ? at.pad : undefined); return !!done && !card;
}
// ---- the mark, while a file is held over the page
let mark = null;
const unmark = () => { if (mark) mark.remove(); mark = null; };
function show(g, e) {
  const at = placeAt(g, e.clientX, e.clientY), h = window.S88Plain.h; if (!mark) document.body.append(mark = h('div', { class: 'dropmark', role: 'status' }, h('i'), h('b')));
  const [box, words] = mark.children, r = at.box, text = says(g, at); box.hidden = !r; if (r) Object.assign(box.style, { left: r.left + 'px', top: r.top + 'px', width: Math.max(4, r.width) + 'px', height: r.height + 'px' });
  if (words.textContent !== text) words.textContent = text; words.style.left = Math.max(12, Math.min(innerWidth - words.offsetWidth - 12, e.clientX + 16)) + 'px'; words.style.top = Math.max(12, Math.min(innerHeight - words.offsetHeight - 12, e.clientY + 20)) + 'px';
}
/** whether what is held is a sound: a page is told a file's kind before it is let go, but not its name */
const soundHeld = d => [...d.items || []].some(i => i.kind === 'file' && /^(audio\/(?!.*midi?$)|video\/webm$|application\/ogg$)/.test(i.type));
/** what could not go into the file is told, and nothing was written; whoever wants it without says so */
const lacking = (el, e, again) => { if (e.name !== 'IncompleteSong' || !el?.isConnected) return false; window.S88Plain.menu(el, [{ head: e.message }, { label: msg('files-save-as-it-is'), go: again }], { label: msg('song-menu-save-disk') }); return true; };
const save = async (g, el, how) => { const cap = L.downloadsCapability(); try { g.say(msg('files-making-the-disk')); const name = (M.song.name || 'SONG').replace(/[^\w -]/g, '').trim() + '.png', r = await L.exportFile(name, await L.songPNG(undefined, how), 'image/png', cap); g.say(r.ok ? msg('files-saved-the-picture-has-the-song', { name: (r.where || name) }) : r.cancelled ? msg('files-not-saved') : msg('files-save-error', { error: (r.error || '') })); } catch (e) { g.say(msg('files-it-couldn-t-be-saved', { error: e.message })); lacking(el, e, () => save(g, el, { incomplete: true })); } };
/** A disk goes to other machines, and most have not got the song's plug-ins: a frozen track sounds the same on all of them */
const saveOrAsk = (g, el) => {
  const list = A.unfrozen ? A.unfrozen(S()) : [];
  if (!list.length) return save(g, el);
  const freezeAll = async () => {
    for (const t of list) {
      g.say(msg('files-freezing', { name: g.nice(S().tracks[t].name) }));
      if (await C.exec('track.freeze', { t }) === false) return g.say(A.printWhy(t) || msg('print-failed'));
    }
    g.paint();
    await save(g, el);
  };
  window.S88Plain.menu(el, [{ head: msg('files-freeze-first', { tracks: window.S88L10n.list(list.map(t => g.nice(S().tracks[t].name))) }) },
    { label: msg('files-freeze-and-save'), go: freezeAll }, { label: msg('files-save-as-it-is'), go: () => save(g, el) }], { label: msg('song-menu-save-disk') });
};
const keepIt = async (g, el, how) => { try { const n = await L.saveSongCopy(how); g.say(msg('files-is-kept-under-songs-yours', { name: g.nice(n) })); } catch (e) { g.say(msg('files-it-couldn-t-be-kept', { error: e.message })); lacking(el, e, () => keepIt(g, el, { incomplete: true })); } };
const copyText = async s => { try { await navigator.clipboard.writeText(s); return true; } catch (e) { const t = document.createElement('textarea'); t.value = s; document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok; } };
const share = async g => { await need('n9-pack.js'); try { const r = await window.S88N9Pack.encodeSongUrl(M.song); if (r.url.length > 60000) return g.say(msg('files-this-song-is-too-long-for')); g.say(await copyText(r.url) ? msg('files-link-copied', { audio: M.song.tracks.some(t => t.mode === 4 && t.clips?.length) ? 'yes' : 'no' }) : msg('files-the-link-could-not-be-copied')); } catch (e) { g.say(msg('files-this-song-won-t-go-in', { error: e.message })); } };
async function link(g, hash) {
  if (!/^#[sp]=/.test(hash || '')) return false; await need('n9-pack.js'); const N = window.S88N9Pack;
  try {
    if (hash.startsWith('#s=')) { const s = await N.decodeSongHash(hash); if (!s || !Array.isArray(s.tracks)) throw new Error(); put(g, window.S88Schema.migrate(s)); return true; }
    const p = N.decodePresetHash(hash); if (!p || !p.patch) throw new Error(); const t = Math.max(0, M.song.tracks[g.U.t].mode < 3 ? g.U.t : M.song.tracks.findIndex(x => x.mode < 3));
    g.edit([O.set(['tracks', t, 'patch'], p.patch), O.set(['tracks', t, 'vecOn'], p.vecOn ? 1 : 0), ...['vecX', 'vecY', 'vecOrbit'].map(k => O.set(['tracks', t, k], p[k]))], 'OPEN A SOUND'); g.say(msg('files-is-on', { name: g.nice(p.name), track: g.nice(M.song.tracks[t].name) })); return true;
  } catch (e) { g.say(msg('files-that-link-has-no-song-in')); return true; }
}
const items = (g, el) => {
  const labels = musicLabels, km = KM(), P = window.S88Plain;
  const langMenu = () => P.menu(el, [{ head: msg('song-menu-language-title') }, ...Object.keys(language.languages).map(code => ({
    label: language.languages[code].name,
    note: code.toUpperCase(),
    on: language.lang() === code,
    go: () => language.setLang(code),
  }))], { label: msg('song-menu-language-title') });
  const noteMenu = () => P.menu(el, [{ head: msg('song-menu-note-naming-title') }, ...(labels ? labels.NOTE_SYSTEMS : ['cde']).map(sys => ({
    label: labels ? labels.NOTE_SYSTEM_LABELS[sys] : sys,
    on: !!labels && labels.noteSystem() === sys,
    go: () => { if (labels) { labels.setNoteSystem(sys); if (g.paint) g.paint(); } },
  }))], { label: msg('song-menu-note-naming-title') });
  const keymapMenu = () => P.menu(el, [{ head: msg('song-menu-shortcuts-title') }, ...(km ? km.PRESET_NAMES : ['stellate']).map(name => ({
    label: keymaps[name](),
    on: !!km && km.preset() === name,
    go: () => { if (km) { km.setPreset(name); if (g.say) g.say(keymaps[name]()); } },
  })), ...(km && Object.keys(km.overrides()).length ? ['-', { label: msg('song-menu-reset-shortcuts'), go: () => km.clearOverrides() }] : [])], { label: msg('song-menu-shortcuts-title') });
  const C = window.S88C, A = window.S88App, small = innerWidth < 821, metro = !!M.transport?.metro;
  const settings = () => P.menu(el, [
    { label: msg('song-menu-language'), note: language.languages[language.lang()]?.name || language.lang(), go: langMenu },
    { label: msg('song-menu-note-naming'), note: labels ? labels.NOTE_SYSTEM_LABELS[labels.noteSystem()] : msg('song-menu-note-system-cde'), go: noteMenu },
    { label: msg('song-menu-shortcuts'), note: km ? keymaps[km.preset()]() : keymaps.stellate(), go: keymapMenu },
  ], { label: msg('song-menu-settings') });
  // (what the bar of a phone has no room for)
  const playing = small ? [
    ...A.capture.fresh() ? [{ label: msg('keep-playing') + '…', go: () => window.S88Performance.keep(g, el) }] : [],
    { label: msg('app-tempo') + '…', note: msg('app-bpm', { n: Math.round(M.song.bpm) }), go: () => g.tempoMenu(el) },
    { label: msg('meter-title') + '…', note: (M.song.meter?.num || 4) + '/' + (M.song.meter?.den || 4), go: () => g.meterMenu(el) },
    { label: msg('app-key-and-scale') + '…', go: () => g.keyMenu(el) },
    { label: msg('bar-metronome'), on: metro, go: () => C.exec('transport.metro') },
    { label: msg('app-back-to-start'), go: () => g.goBar(0) },
    { label: msg('app-undo'), off: !window.S88Doc.canUndo(), go: () => C.exec('edit.undo') },
    { label: msg('app-redo'), off: !window.S88Doc.canRedo(), go: () => C.exec('edit.redo') },
    '-'] : [];
  return [
    ...playing,
    { label: msg('song-menu-learn-compose'), go: () => window.S88Start.show() },
    { label: msg('song-menu-new-song'), go: () => { g.openSong(g.blankSong()); g.U.tab = 'notes'; g.U.shut = !!g.onMap?.(); g.paint(); } },
    { omitOnMap: true, label: msg('song-menu-write-new-song'), note: msg('song-menu-write-new-song-note'), go: () => g.enter('room:compose') },
    { label: msg('song-menu-open'), note: msg('song-menu-open-note'), go: () => g.find('songs') },
    { label: msg('song-menu-open-file'), go: () => choose(g) },
    '-',
    { label: msg('song-menu-keep-copy'), note: msg('song-menu-keep-copy-note'), go: () => keepIt(g, el) },
    { label: msg('song-menu-earlier'), note: msg('song-menu-earlier-note'), go: async () => { const l = await window.S88KeptSong.getSnapshots(); if (!l.length) return g.say(msg('song-menu-earlier-none')); P.menu(el, [{ head: msg('song-menu-earlier') }, ...l.map(x => ({ label: g.nice(x.name), note: language.date(x.ts, { weekday: 'short', hour: 'numeric', minute: '2-digit' }), go: () => g.openSong(x.song) }))]); } },
    { omitOnMap: true, label: msg('song-menu-rename'), go: () => g.ask(el, msg('files-song-name'), g.nice(M.song.name), v => g.edit([O.set(['name'], v)], 'RENAME SONG')) },
    { omitOnMap: true, label: msg('song-menu-export'), note: msg('song-menu-export-note'), go: () => g.enter('room:export') },
    { label: msg('song-menu-save-disk'), note: msg('song-menu-save-disk-note'), go: () => saveOrAsk(g, el) },
    { label: msg('song-menu-copy-link'), note: msg('song-menu-copy-link-note'), go: () => share(g) },
    '-',
    ...[['chords', msg('tabs-chords')], ['moves', msg('tabs-perform')], ['video', msg('tabs-video')]].map(([tab, label]) => ({ omitOnMap: true, label, go: () => { A.nav.open('song'); A.nav.open(tab); } })),
    '-',
    { label: msg('song-menu-settings'), go: settings },
  ];
};
const page = () => { const V = window.S88Surface; return V && V.ready ? V.page.g : null; };
addEventListener('dragover', e => { const d = e.dataTransfer, g = page(); if (e.defaultPrevented) return unmark(); if (!d || ![...d.types].includes('Files')) return; e.preventDefault(); if (!g || !soundHeld(d)) return unmark(); d.dropEffect = 'copy'; show(g, e); });
addEventListener('dragleave', e => { if (!e.relatedTarget) unmark(); });
addEventListener('drop', e => { const g = page(), d = e.dataTransfer, files = d ? [...d.files] : []; unmark(); if (!files.length || e.defaultPrevented || !g) return; e.preventDefault(); take(g, files, files.some(isSound) ? placeAt(g, e.clientX, e.clientY) : null); });
window.S88DawFiles = { isSound, items, save, open, land, placeAt, link };
})();
