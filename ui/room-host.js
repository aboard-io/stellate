// WHAT A ROOM MAY ASK OF THE PAGE IT IS IN (ui/room.html): a studio, a lab or a rack is mounted with this as its host. The song, its
// commands and the engine are the page's own (UP), so a room's notes and changes are the song's. Defines S88RoomHost:
//   await open(id, el, up)     the room ID (studio:acid, lab:drone, rack:acid-box, track:2 the studio on that track) in EL
//   leave()                    it is about to be closed: once, while it can still act
(function (root) {
'use strict';
const msg = window.S88L10n.t;
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v)), clone = (/** @type {unknown} */ v) => JSON.parse(JSON.stringify(v));
/** a turn of a knob is ended, and what plays stops */
let leaving = () => {};
/** @param {string} id @param {HTMLElement} el */
async function open(id, el, up) {
  const M = up.S88, O = up.S88Ops, page = up.S88Surface.page, g = page.g, song = () => M.song, now = () => clamp(g.U.t || 0, 0, song().tracks.length - 1);
  /** a change to the song, through its commands */
  const write = (ops, { label, merge } = {}) => up.S88C.exec('song.edit', up.structuredClone({ ops, label }), merge ? { merge } : {});
  /** the track open, or the first after it, that plays notes (3 is drums, 4 a recording) */
  const melodic = (n = 0) => { const l = song().tracks.map((/** @type {Track} */ t, /** @type {number} */ i) => (t.mode !== 3 && t.mode !== 4 ? i : -1)).filter((/** @type {number} */ i) => i >= 0); return l.length ? l[(Math.max(0, l.indexOf(now())) + n) % l.length] : now(); }, drums = () => Math.max(0, song().tracks.findIndex((/** @type {Track} */ t) => t.mode === 3));
  const note = (/** @type {number} */ t, /** @type {number} */ n, ms = 360, v = 100) => up.S88C.exec('keys.hear', { t, notes: [n], ms, vel: clamp(Math.round(v), 16, 127) });
  const patch = (/** @type {number} */ t, /** @type {string} */ k, /** @type {unknown} */ v, /** @type {string} */ label) => write([O.set(['tracks', t, 'patch', k], v)], { label, merge: label + t });
  /** written notes, each list a new pattern of its track, played by the part that is open */
  const commit = (lists, label) => { const s = song(), scenes = clone(s.scenes), at = Math.max(0, s.scenes.findIndex(x => x.id === (s.sections[g.U.k] || s.sections[0]).scene)), ops = []; let n = 0; for (const q of lists) { const t = q.track ?? (q.isDrum ? drums() : melodic(n++)), pats = s.tracks[t].patterns.concat([{ name: String(q.name || label).slice(0, 12), len: Math.max(16, Math.ceil((q.len || 64) / 16) * 16), notes: clone(q.notes), ...(q.subs ? { subs: clone(q.subs) } : {}) }]); ops.push(O.set(['tracks', t, 'patterns'], pats)); scenes[at].pats[t] = pats.length - 1; } ops.push(O.set(['scenes'], scenes)); write(ops, { label }); g.say(msg('host-in-your-song-undo-takes-it')); };
  const [kind, name] = id === 'room' ? ['lab', 'table'] : [id.split(':')[0], id.slice(id.indexOf(':') + 1)], e = g.browse.get(id), B = g.browse;
  if (id === 'room' || id === 'lab:handwriting') document.body.classList.add('room-inside');
  const host = {
    openArrange: () => page.goView('classic'),
    get rackSource() { return root.S88RackStudio; },
    roomStarts: () => B.shelves.find(s => s.id === 'room').families.flatMap(f => f.items).filter(e => e.table),
    leave: () => id === 'room' ? page.outOfRoom() : page.leave(),
    barred: id === 'room', // (the page's bar is over it, with Play, the time, Undo and the way out)
    /** the first picture of the 3D Room is on the screen, or there will be none */
    drawn: (/** @type {boolean} */ ok) => { const f = root.frameElement; f?.dispatchEvent(new up.CustomEvent(ok ? 'room-drawn' : 'room-failed')); },
    play: () => g.play(),
    playing: () => g.playing(),
    undo: () => { up.S88C.exec('edit.undo'); g.paint(); },
    canUndo: () => up.S88C.when('edit.undo'),
    bar: () => {
      const pos = M.status?.pos ?? 0;
      const bar = Math.floor(pos / 16) + 1;
      const beat = Math.floor((pos % 16) / 4) + 1;
      return bar + '.' + beat;
    },
    viewBar: () => g.U.from || 0,
    setViewBar: b => { g.U.from = Math.max(0, b); },
    openCard(t,card,at,k) {
      page.leave();
      if (at != null) g.U.from = Math.floor(at / 16);
      if (k != null) g.U.k = k;
      g.U.seek = card === 'words' ? '' : card;
      g.TR.openAt(card.startsWith('fx') ? 'effects' : 'sound', t);
      if (card === 'words') {
        const p = up.S88Edits.sceneOf(song(),k)?.pats[t];
        if (p >= 0 && p !== song().tracks[t].cur)
          up.S88App.editBy([O.set(['tracks',t,'cur'],p)],'',null,{history:false});
        up.S88C.exec('words.open',{});
      }
    },
    openPattern: (k, t) => { page.leave(); up.S88C.exec('cell.editNotes', { k, t }); g.paint(); },
    selectedTrack: now, toast: g.say, ready: async () => {}, getSong: song, melodicTrack: melodic, playNote: note, playDrum: (pad, v) => note(drums(), pad, 180, v), changed: t => { if (t >= 0) g.U.t = t; g.paint(); }, setApp: a => (a === 'gallery' ? page.leave() : page.enter('lab:' + a)), openRoom: (r, path) => page.enter((/racks\//.test(path || '') ? 'rack:' : 'studio:') + r), openFux: () => page.enter('course:counterpoint'), enter: id => page.enter(id),
    // (the library's playable sounds, by family, and a song of one track with one of them)
    sounds: () => B.shelves.flatMap(s => s.families).map(f => ({ name: f.name, items: f.items.filter(x => x.item?.kind === 'patches') })).filter(f => f.items.length), sampleOf: x => B.sample(x),
    commitNotes: (n, notes, len = 64, more) => commit([{ name: n, notes, len, ...more }], 'STUDIO ' + n), loadPatternToTimeline: (l, label) => commit(l, label || 'LESSON'),
    setTrackFilter: (cut, res, rev, label) => { const t = now(); write([O.set(['tracks', t, 'patch', 'cut'], cut), O.set(['tracks', t, 'patch', 'res'], res)], { label: 'RACK ' + label }); }, setTrackParam: (t, k, v) => { t = clamp(+t || 0, 0, song().tracks.length - 1); v = clamp(+v || 0, 0, 1); const to = { cutoff: ['cut', 127], res: ['res', 127], drive: ['drive', 100] }[k]; if (to) patch(t, to[0], Math.round(v * to[1]), 'STUDIO ' + k.toUpperCase()); else if (k === 'level') write([O.set(['tracks', t, 'level'], Math.round(v * 100))], { label: 'STUDIO LEVEL', merge: 'lv' + t }); else if (k === 'pan') write([O.set(['tracks', t, 'pan'], Math.round(v * 200 - 100))], { label: 'STUDIO PAN', merge: 'pn' + t }); else if (k === 'send') write([O.set(['tracks', t, 'sends', 2], Math.round(v * 100))], { label: 'STUDIO SPACE', merge: 'sd' + t }); },
    stopPlayback: () => { if (g.playing()) g.play(); }, keepSong: (s, n, stay) => { if (!g.openSong(clone(s), n)) return false; g.say(msg('host-is-your-song-now-undo-brings', { value: n })); if (!stay) page.leave(); return true; }, addRhythm: async w => { await up.S88C.exec('theory.use', up.structuredClone({ ...w, tempo: true })); g.say(msg('host-in-your-song-undo-takes-it')); g.paint(); }, enter: q => page.enter(q),
    /** the subject of the theory map this lesson is of: what comes after it, and the way back to the map */
    lessonOrder: () => (up.S88Shelf && up.S88Shelf.LEARN_ORDER) || null,
    lessonMap: async q => {
      const S = up.S88Shelf;
      const items = S && S.items ? S.items().filter(x => x.top === 'learn' && x.at && x.kind !== 'sound_page' && S.part(x.at.node)) : [];
      const cur = items.findIndex(x => x.uid === 'studio:' + q);
      if (cur >= 0) {
        const me = items[cur], next = items[cur + 1] && S.part(items[cur + 1].at.node) === S.part(me.at.node) ? items[cur + 1] : null;
        return {
          next: next ? { id: next.uid, title: next.label } : null,
          open: () => { up.S88Rooms.theoryAt = 'map'; page.enter('room:theory'); }
        };
      }
      const list = await up.S88L.fetchJSON('spl/theory/lessons.json');
      const subject = list?.find(x => x.lessons.some(y => y.id === 'studio:' + q));
      if (!subject) return null;
      const i = subject.lessons.findIndex(y => y.id === 'studio:' + q);
      const next = subject.lessons[i + 1];
      return {
        next: next ? up.S88World.lessonWords(next.id, next, up.S88L10n.fromSource) : null,
        open: () => { up.S88Rooms.theoryAt = 'map'; page.enter('room:theory'); }
      };
    },
    composeGenre: (n, seed) => up.S88App.bandMake(typeof n === 'string' ? n : n.name, seed || 1), openComposed: (s, n, hear) => { if (!g.openSong(clone(s), n)) return; if (hear) g.play(); else page.leave(); },
    getStudios: () => B.shelves.filter(s => s.id === 'studios' || s.id === 'learn').flatMap(s => s.families).flatMap(f => f.items).filter(x => x.src?.kind === 'studio').map(x => x.src), getPictures: () => B.shelves.find(s => s.id === 'pictures').families.flatMap(f => f.items).map(x => x.src), getActiveRoom: () => ({ id: name, path: e?.src?.path || '', title: e ? e.name : name }), openInIde: path => { const x = B.shelves.flatMap(s => s.families).flatMap(f => f.items).find(x => x.id.startsWith('spl:') && x.src && x.src.path === path); if (x) page.enter(x.id); else g.say(msg('host-its-script-is-ui', { path })); },
    applyLossPreset: w => B.use(B.get('wear:' + w), now()), addPictureScene: w => { const x = B.get('pic:' + w); if (x && up.S88DawVideo) up.S88DawVideo.loop(g, x); else g.say(msg('host-the-video-did-not-load')); },
    sendImageToVideo: (url, n, dve) => (up.S88DawVideo && up.S88DawVideo.photo ? up.S88DawVideo.photo(g, url, n, (dve && dve.rz) || 0) : g.say(msg('host-the-video-has-no-place-for'))),
    /** an effect's script, built and put on the chosen sound */
    installScript: async (src, n, play, settings) => { const r = await root.S88Songs.run(src), m = r.ok && (r.song.micro || []).filter(Boolean).pop(); if (!m) return { ok: false, error: r.ok ? msg('host-this-script-makes-no-effect') : r.line ? msg('host-error-at-line', { line: r.line, error: r.error }) : r.error }; try { write(B.circuitOps(m, now(), settings)(song()), { label: 'INSERT ' + m.name }); } catch (e) { return { ok: false, error: e.message }; } g.say(msg('host-is-on', { name: m.name, track: g.nice(song().tracks[now()].name) })); if (play && !g.playing()) g.play(); g.paint(); return { ok: true }; } };
  // (the page's own files watch for a press that is held, so that all it changes is one step of undo: ui/os/core/lab-store.js)
  for (const n of ['pointerdown', 'pointerup', 'pointercancel']) root.addEventListener(n, () => up.dispatchEvent(new up.Event(n)), true);
  // (a studio sends you to another place by the old page's address, #/open/lab/drone: it is the page that goes there)
  root.addEventListener('hashchange', () => {
    const [, a, b = '', c = ''] = decodeURIComponent(root.location.hash).split('/'); if (!root.location.hash.startsWith('#/')) return;
    const to = a === 'open' && ({ lab: 'lab:' + c, genre: 'room:compose?genre=' + c, course: 'course:' + c, tutorial: 'tutorial:' + c }[b] || ['studio:', 'rack:', 'sys:', 'lab:'].map(k => k + c).find(k => B.get(k)));
    if (to) return page.enter(to); if (a === 'open') return g.say(msg('host-there-is-no-here', { value: c }));
    if (a === 'video') { if (b) up.S88Video.act({ do: 'video_pick', scene: Math.max(0, b - 1) }); g.U.tab = 'video'; g.U.shut = false; }
    page.leave(); g.paint();
  });
  // Back can arrive while icons, a rack or a lesson are still opening.
  let gone = false;
  leaving = () => {
    if (gone) return;
    gone = true;
    for (const q of [root.S88StudioLabs, root.S88RackStudio]) {
      try { q?.stopAll(); } catch (e) { root.S88Faults.error('', e); }
    }
  };
  root.addEventListener('pagehide', leaving, true);
  if (root.S88Icons.ready) await root.S88Icons.ready();
  if (root.S88RackStudio && root.S88RackStudio.ready) await root.S88RackStudio.ready();
  if (gone) return;
  el.replaceChildren();
  // A track iframe in Face already has its name in the parent's bar.
  if (kind === 'studio' || kind === 'track' && !root.frameElement?.classList.contains('fc-studio') ||
      kind === 'lab' && ['drone', 'machine-builder', 'stellate-85'].includes(name)) {
    const t = kind === 'track' ? Number(name) : now();
    const track = song().tracks[t];
    const button = track && up.S88InstrumentName?.button(t, track.host?.name || track.patch?.name || track.name);
    if (button) {
      const bar = document.createElement('div');
      bar.className = 'pl studio-instrument';
      bar.append(button);
      el.before(bar);
    }
  }
  // (sys:eurorack is the rack page itself: every cabinet, and a case to fill)
  if (kind === 'track') await root.S88TrackStudio.mount(el, +name); else if (kind === 'lab') root.S88StudioLabs.mountStudioStage(el, name, host); else if (kind === 'sys') root.S88RackStudio.mount(el, host); else await root.S88StudioRunner.mountRoom(el, host.getActiveRoom(), host);
  if (gone) return;
  // (the keys are the room's from the start, not after the first click in it, unless something is being typed on the page)
  if (!document.hasFocus() && !up.document.activeElement?.matches('input, textarea, select, [contenteditable]')) root.focus();
  // (a key pressed in here is not heard by the page: undo, Space and Escape are handed on when nothing in the room has used them)
  // (the library lies over the Room and Canvas: Escape puts it away before it is anything else's)
  const under = id === 'room' || id === 'lab:handwriting';
  root.addEventListener('keydown', e => {
    if (!under || e.key !== 'Escape' || !up.document.body.classList.contains('library-over')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    up.S88C?.exec('go.side', { on: false });
  }, true);
  let over = false; root.addEventListener('keydown', () => { over = !!document.querySelector('dialog[open], .pl-pop, .raw-modal, .raw-deep-menu, .popover-backdrop'); }, true);
  root.addEventListener('keydown', e => {
    const on = e.target.closest ? e.target : document.body; if (e.defaultPrevented || on.closest('textarea, select, [contenteditable], input:not([type=range]):not([type=checkbox]):not([type=radio])')) return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
      // A lesson has its own history, even for a keyboard shortcut.
      e.preventDefault();
      // So has a lab that edits something other than the song. With nothing left to undo there, the song stays as it is.
      const own = kind === 'lab' ? root.S88StudioLabs.history?.() : null;
      if (!own) root.S88C?.exec(e.shiftKey ? 'edit.redo' : 'edit.undo');
      else if (e.shiftKey ? own.canRedo : own.canUndo) void (e.shiftKey ? own.redo() : own.undo());
      g.paint();
    }
    const kmAct = up.S88Keymaps?.match(e);
    if (under && kmAct === 'view.toggleMap' && page.canCycleView?.(e, document)) { e.preventDefault(); page.cycleView?.(); }
    else if (under && /^view\.(arrange|notation|room|canvas|map)$/.test(kmAct || '')) {
      e.preventDefault();
      page.goView?.({ arrange: 'classic', notation: 'notation', room: 'room', canvas: 'canvas', map: 'map' }[kmAct.slice(5)]);
    }
    else if (under && kmAct === 'view.browser') { e.preventDefault(); up.S88C?.exec('go.side'); }
    else if (e.key === 'Escape' && !over && id !== 'room') { e.preventDefault(); page.leave(); }
    else if (e.key === ' ' && !e.metaKey && !e.ctrlKey && !e.altKey && !on.matches('button, input, a, summary, [role]')) {
      e.preventDefault();
      if (root.S88LessonRoom?.kernel) root.S88C.exec('studio.play');
      else g.play();
    }
  });
}
root.S88RoomHost = { open, leave: () => leaving() };
})(window);
