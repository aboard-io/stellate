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
const M = window.S88, L = window.S88L, O = window.S88Ops;
const KM = () => window.S88Keymaps;

const need = (...f) => window.S88Rooms.need(...f);
/** another song, which is then seen: a room that was open over the last one is closed */
const opened = (g, ...song) => {
  if (!g.openSong(...song)) return false;
  g.leave?.();
  return true;
};
const put = (g, song, name) => {
  if (!opened(g, song, name)) return false;
  g.say(msg('files-is-open-undo-brings-the-last', { name: g.nice(M.song.name) }));
  return true;
};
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
    if (/\.dawproject$/i.test(file.name)) {
      await need('os/doc/zip.js','os/export/parts.js','os/export/plugins.js','os/export/dawproject.js');
      const r=await Reflect.get(window,'S88DawProject').importProject(new Uint8Array(await file.arrayBuffer()));
      if (!r?.song) throw new Error(msg('files-that-dawproject-could-not-be-read'));
      if (r.audioFiles.length) {
        await need('takes.js');
        const takes=Reflect.get(window,'S88Takes'), attached=new Set();
        for (const ref of r.audioFiles) {
          /** @type {Track} */
          const tr=r.song.tracks[ref.track];
          if (!tr || tr.mode!==4) continue;
          if (!attached.has(tr)) {
            if (tr.clips?.length && tr.clips.every(c=>takes.info(c.media))) continue;
            tr.clips=[];
            attached.add(tr);
          }
          const media=await takes.fromFile(new File([ref.bytes],ref.name,{type:'audio/wav'}));
          (tr.clips ||= []).push({media,at:ref.time*4,lock:0,bpm:r.song.bpm,name:ref.name});
        }
      }
      if (!opened(g,r.song,r.song.name)) return false;
      g.say(msg('files-opened-tracks-notes-undo-brings-the',{name:g.nice(M.song.name),count:r.report.parts.length,count2:r.report.notes}));
      return;
    }
    await need('note-files.js').catch(() => {}); const NF = window.S88NoteFiles; if (NF && NF.is(file)) return await NF.open(g, file); // (MIDI and MusicXML)
    if (/\.(scl|kbm)$/i.test(file.name)) { g.scala = { name: file.name, text: await file.text() }; return g.enter('room:tuning'); }
    if (/^image\/png$/.test(file.type) || /\.png$/i.test(file.name)) { const s = await L.songFromPNG(new Uint8Array(await file.arrayBuffer())); if (!s) throw new Error(msg('files-that-picture-has-no-song-in')); return put(g, typeof s === 'string' ? JSON.parse(s) : s); }
    if (/\.(json|s88)$/i.test(file.name)) {
      const song = window.S88Schema.readSong(await file.text());
      await need('takes.js').catch(() => {});
      return put(g, await window.S88Takes?.open(song) || song);
    }
    if (/\.(spl|txt)$/i.test(file.name)) {
      await need('kernel.js', 'song-runner.js');
      const r = await window.S88Songs.run(await file.text());
      if (!r.ok) throw new Error(r.error);
      if (!r.media?.length) return put(g, r.song);
      return await window.S88App.openRecorded(r, () => true, s => put(g, s));
    }
    throw new Error(msg('files-stellate-can-t-open', { name: file.name }));
  } catch (e) { g.say(String(e.message || e)); }
}
/** files handed over, by a drop or the picker: the sounds among them where they were let go, or else the first as the song
 * @param {object} g @param {ArrayLike<File>} files @param {unknown} at */
const take = async (g, files, at) => {
  const l = Array.from(files), s = l.filter(isSound), films = l.filter(isFilm);
  let bank=l.some(f=>/\.(sfz|sf2)$/i.test(f.name));
  const firstFile = l[0];
  if (!bank && l.length===1 && firstFile && /\.zip$/i.test(firstFile.name)) {
    try {
      await need('os/doc/zip.js','os/core/sfz.js');
      const entries=await window.S88SFZ.files(l,true);
      bank=entries.some(e=>/\.(sfz|sf2)$/i.test(e.name));
      if (bank) { Reflect.set(g,'samplerFiles',entries); const enter = Reflect.get(g,'enter'); if (typeof enter === 'function') enter.call(g,'room:sampler'); return false; }
    } catch(e) { const say = Reflect.get(g,'say'); if (typeof say === 'function') say.call(g,e instanceof Error ? e.message : String(e)); return false; }
  }
  if (bank) { Reflect.set(g,'samplerFiles',l); const enter = Reflect.get(g,'enter'); if (typeof enter === 'function') enter.call(g,'room:sampler'); return false; } return films.length ? toFilm(g, films) : s.length ? land(g, s, at) : firstFile ? open(g, firstFile) : false; };
const choose = g => { const i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.accept = '.sfz,.sf2,.zip,.inc,.png,.json,.s88,.spl,.txt,.scl,.kbm,.dawproject,.mid,.midi,.musicxml,.mxl,.xml,.wav,.aif,.aiff,.flac,.mp3,.m4a,.ogg,.webm,image/png,application/json,audio/*,video/*'; i.onchange = async () => { if (i.files && await take(g, i.files, null) === true) g.enter('room:recording'); }; i.click(); }; // (a sound picked from the menu is shown in the recording room)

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
  const plain = f => String(f.name || msg('clips-recording')).replace(/\.[^.]*$/, '').slice(0, 40) || msg('clips-recording'), card = at.kind !== 'row';
  // (all of it read first, so that what follows is one step)
  for (const f of at.kind === 'sound' ? files.slice(0, 1) : files) try {
    if (!card) got.push([f, await TK.fromFile(f)]);
    else { const i = await M.importSample(await f.arrayBuffer(), plain(f).slice(0, 24)); if (!(i >= 0) || !M.samples[i]) throw new Error(); got.push([f, M.samples[i].name]); }
  } catch (e) { bad.push(f.name); }
  const no = bad.length ? msg('files-cannot-read', { files: list(bad) }) : ''; if (!got.length) { g.say(no); return false; } if (S().id !== song) return false;
  const from = Doc.history.length; let done = 0, t = at.t, said = ''; Doc.seal(); Doc.begin();
  try {
    if (card) got.forEach(([, group], i) => {
      const pads = (S().tracks[t].kit || []).length, pad = at.pad + i, base = ['tracks', t].concat(at.kind === 'pad' ? ['kit', pad] : 'patch', 'ops'), ops = () => O.get(S(), base), k = at.op >= 0 ? at.op : 0; if (at.kind === 'pad' && pad >= pads) return;
      if (C.exec('sample.use', { group, t, ...(at.op >= 0 ? { op: k } : {}), ...(at.kind === 'pad' ? { pad } : {}) }) === false) return; done++;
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
  g.paint();
  // Leave a command's refusal on the display if nothing landed.
  if (said || no) g.say(said && no ? msg('app-two-sentences', { first: said, second: no }) : said || no);
  if (done && card) g.hearSoon(t, at.kind === 'pad' ? at.pad : undefined);
  return !!done && !card;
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
/** @param {{say:(words:string)=>void}} g */
const original = async (g, text = M.refusedSong) => {
  const result = await L.exportFile(msg('files-original-name'), new TextEncoder().encode(text), 'application/json', L.downloadsCapability());
  g.say(result.ok ? msg('files-original-saved') : msg('files-original-failed'));
};
const save = async g => { if (M.refusedSong !== undefined) return original(g); const cap = L.downloadsCapability(); try { g.say(msg('files-making-the-disk')); const name = (M.song.name || 'SONG').replace(/[^\w -]/g, '').trim() + '.png', r = await L.exportFile(name, await L.songPNG(), 'image/png', cap); g.say(r.ok ? msg('files-saved-the-picture-has-the-song', { name: (r.where || name) }) : r.cancelled ? msg('files-not-saved') : msg('files-save-error', { error: (r.error || '') })); } catch (e) { g.say(msg('files-it-couldn-t-be-saved', { error: e.message })); } };
/** saved under Songs, Yours, in the song's own entry, or with as in a new one */
const keepIt = async (g, as = false) => {
  if (M.refusedSong !== undefined) return original(g);
  try { g.say(msg('files-is-saved-under-songs-yours', { name: g.nice(await L.saveSong({ as })) })); }
  catch (e) { g.say(msg('files-it-couldn-t-be-saved', { error: e.message })); }
};
/** saved under another name, which is the open song's from then on. What was saved before stays as it was */
const saveAs = (g, el) => M.refusedSong !== undefined ? original(g) : g.ask(el, msg('files-song-name'), g.nice(M.song.name), v => {
  if (v !== g.nice(M.song.name)) g.edit([O.set(['name'], v)], 'RENAME SONG');
  return keepIt(g, true);
}, 20);
const copyText = async s => { try { await navigator.clipboard.writeText(s); return true; } catch (e) { const t = document.createElement('textarea'); t.value = s; document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok; } };
const share = async g => { await need('n9-pack.js'); try { const r = await window.S88N9Pack.encodeSongUrl(L.linkSong(window.S88Doc.own())); if (r.url.length > 60000) return g.say(L.hasMappedSamples(M.song)?msg('files-link-no-sampler'):msg('files-this-song-is-too-long-for')); g.say(await copyText(r.url) ? msg('files-link-copied', { audio: M.song.tracks.some(t => t.mode === 4 && t.clips?.length) ? 'yes' : 'no' }) : msg('files-the-link-could-not-be-copied')); } catch (e) { g.say(msg('files-this-song-won-t-go-in', { error: e.message })); } };
async function link(g, hash) {
  if (!/^#[sp]=/.test(hash || '')) return false; await need('n9-pack.js'); const N = window.S88N9Pack;
  try {
    if (hash.startsWith('#s=')) { const s = await N.decodeSongHash(hash); if (!s || !Array.isArray(s.tracks)) throw new Error(); put(g, await L.songFromLink(s)); return true; }
    const p = N.decodePresetHash(hash); if (!p || !p.patch) throw new Error(); const t = Math.max(0, M.song.tracks[g.U.t].mode < 3 ? g.U.t : M.song.tracks.findIndex(x => x.mode < 3));
    const tr = M.song.tracks[t], ops = [O.replaceSound(['tracks', t, 'patch'], p.patch), ...(tr?.host ? [O.set(['tracks', t, 'host'], null)] : []), O.set(['tracks', t, 'vecOn'], p.vecOn ? 1 : 0), ...['vecX', 'vecY', 'vecOrbit'].map(k => O.set(['tracks', t, k], p[k]))];
    if (g.edit(ops, 'OPEN A SOUND')) g.say(msg('files-is-on', { name: g.nice(p.name), track: g.nice(tr?.name || '') })); return true;
  } catch (e) { g.say(e instanceof Error && e.message === M.earlySong ? M.earlySong : msg('files-that-link-has-no-song-in')); return true; }
}
const items = (g, el) => {
  const labels = musicLabels, km = KM(), P = window.S88Plain;
  const langMenu = () => P.menu(el, [{ head: msg('song-menu-language-title') }, ...Object.keys(language.languages).map(code => ({
    label: language.languages[code].name,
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
  const C = window.S88C, A = window.S88App, bar = el?.closest('header.bar'), small = (bar?.clientWidth || innerWidth) < 821, metro = !!M.transport?.metro, keys = id => km?.keysOf(id);
  // (what the bar of a phone has no room for)
  const its = g.inHand?.();
  // Use the bar itself so a narrower pane and a resized window agree.
  const absent = (key, width) => bar ? !bar.querySelector('[data-k=' + key + ']') : innerWidth <= width;
  const playing = its ? (small ? [
    { label: msg('app-undo'), off: !its.canUndo(), go: () => g.undo() },
    '-'] : []) : [
    small && { label: msg('app-undo'), off: !window.S88Doc.canUndo(), go: () => C.exec('edit.undo') },
    small && { label: msg('app-redo'), off: !window.S88Doc.canRedo(), go: () => C.exec('edit.redo') },
    absent('start', 960) && { label: msg('app-back-to-start'), go: () => g.goBar(0) },
    absent('metro', 960) && { label: msg('bar-metronome'), check: true, on: metro, go: () => C.exec('transport.metro') },
    absent('capture', 1560) && A.capture.fresh() && { label: msg('keep-playing') + '…', go: () => window.S88Performance.keep(g, el) },
    small && '-',
    small && { label: msg('app-tempo') + '…', go: () => g.tempoMenu(el) },
    small && { label: msg('song-menu-metre') + '…', go: () => g.meterMenu(el) },
    absent('key-menu', 1090) && { label: msg('app-key-and-scale') + '…', go: () => g.keyMenu(el) },
  ].filter(Boolean);
  if (!its && playing.length) playing.push('-');
  const store = window.S88KeptSong;
  const originals = async () => {
    /** @type {string[]} */
    const texts = await store.getOriginals();
    if (!texts.length) return g.say(msg('files-original-failed'));
    if (texts.length === 1) return original(g, texts[0]);
    const label = msg('files-save-original');
    P.menu(el, texts.map((text, i) => ({
      label: label + ' ' + (i + 1), go: () => original(g, text)
    })), { label });
  };
  const versions = async () => {
    const l = await store.getSnapshots();
    if (!l.length) return g.say(msg('song-menu-earlier-none'));
    // (a version is known by its time. Those of another song are under its name)
    const names = [...new Set(l.map(x => g.nice(x.name)))];
    P.menu(el, names.flatMap(name => [{ head: name }, ...l.filter(x => g.nice(x.name) === name).map(x => ({
      label: language.date(x.ts, { weekday: 'short', hour: 'numeric', minute: '2-digit' }),
      go: () => opened(g, x.song, '', L.entryOf(x.song.id)?.name)
    }))]), { label: msg('song-menu-earlier') });
  };
  return [
    ...playing,
    { label: msg('song-menu-new-song'), go: () => { opened(g, g.blankSong()); g.U.tab = 'notes'; g.U.shut = !!g.onMap?.(); g.paint(); } },
    { label: msg('song-menu-new-piece'), go: () => window.S88DawNoteBase.begin(g, el) },
    { label: msg('song-menu-write-new-song'), go: () => g.enter('room:compose') },
    { label: msg('song-menu-open'), go: () => g.find('songs') },
    { label: msg('song-menu-open-file'), go: () => choose(g) },
    '-',
    ...(M.refusedSong !== undefined ? [{ label: msg('files-save-original'), go: () => original(g) }] : [
    { label: msg('song-menu-save'), keys: keys('song.keep'), go: () => keepIt(g) },
    { label: msg('song-menu-save-as'), keys: keys('song.saveAs'), go: () => saveAs(g, el) },
    { label: msg('song-menu-save-disk'), go: () => save(g) },
    ...(store?.hasOriginals ? [{ label: msg('files-save-original'), go: originals }] : [])]),
    { label: msg('song-menu-rename'), go: () => g.ask(el, msg('files-song-name'), g.nice(M.song.name), v => g.edit([O.set(['name'], v)], 'RENAME SONG'), 20) },
    { label: msg('song-menu-earlier'), go: versions },
    '-',
    { label: msg('bounce-song-run'), go: () => window.S88Performance.quick(g,g.U.t,'song') },
    { label: msg('bounce-options'), go: () => window.S88Performance.bounce(g,g.U.t,'song') },
    { label: msg('song-menu-export'), go: () => g.enter('room:export') },
    { label: msg('song-menu-copy-link'), go: () => share(g) },
    '-',
    ...[['chords', msg('tabs-chords')], ['video', msg('tabs-video')]].map(([tab, label]) => ({ label, go: () => A.nav.open(tab) })),
    '-',
    { label: msg('song-menu-learn-compose'), go: () => window.S88Start.show() },
    { label: msg('song-menu-open-source'), go: () => C.exec('help.credits') },
    { label: msg('song-menu-language'), go: langMenu },
    { label: msg('song-menu-note-naming'), go: noteMenu },
    { label: msg('song-menu-shortcuts'), go: keymapMenu },
    { label:msg('msetup-menu'), async go() {
      try {
        await need('midi-setup.css','midi-setup.js');
        window.S88MidiSetup.open(g,el);
      } catch (e) { g.say(e.message); }
    } },
  ];
};
const page = () => { const V = window.S88Surface; return V && V.ready ? V.page.g : null; };
addEventListener('dragover', e => { const d = e.dataTransfer, g = page(); if (e.defaultPrevented) return unmark(); if (!d || ![...d.types].includes('Files')) return; e.preventDefault(); if (!g || !soundHeld(d)) return unmark(); d.dropEffect = 'copy'; show(g, e); });
addEventListener('dragleave', e => { if (!e.relatedTarget) unmark(); });
addEventListener('drop', e => { const g = page(), d = e.dataTransfer, files = d ? [...d.files] : []; unmark(); if (!files.length || e.defaultPrevented || !g) return; e.preventDefault();
  const entries=[...(d?.items || [])].map(i=>i.webkitGetAsEntry?.()).filter(x=>x!=null);
  if (entries.some(x=>x.isDirectory)) { g.samplerFiles=entries; g.enter('room:sampler'); return; }
  take(g, files, files.some(isSound) ? placeAt(g, e.clientX, e.clientY) : null); });
window.S88DawFiles = { isSound, items, save, keepIt, saveAs, open, land, placeAt, link };
})();
