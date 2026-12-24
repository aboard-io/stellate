// WHAT A ROOM MAY ASK OF THE PAGE IT IS IN (ui/room.html): a studio, a lab or a rack is mounted with this as its host. The song, its
// commands and the engine are the page's own (UP), so a room's notes and changes are the song's. Defines S88RoomHost:
//   await open(id, el, up)     the room ID (studio:acid, lab:drone, rack:acid-box) in EL
(function (root) {
'use strict';
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), clone = v => JSON.parse(JSON.stringify(v));
async function open(id, el, up) {
  const M = up.S88, Doc = up.S88Doc, O = up.S88Ops, page = up.S88Surface.page, g = page.g, song = () => M.song, now = () => clamp(g.U.t || 0, 0, song().tracks.length - 1);
  const melodic = (n = 0) => { const l = song().tracks.map((t, i) => (t.mode !== 3 ? i : -1)).filter(i => i >= 0); return l.length ? l[(Math.max(0, l.indexOf(now())) + n) % l.length] : now(); }, drums = () => Math.max(0, song().tracks.findIndex(t => t.mode === 3));
  const note = (t, n, ms = 360, v = 100) => { M.start(); M.noteOn(t, n, clamp(Math.round(v), 16, 127)); setTimeout(() => M.noteOff(t, n), ms); };
  const patch = (t, k, v, label) => Doc.dispatch([O.set(['tracks', t, 'patch', k], v)], { label, merge: label + t });
  /** written notes, each list a new pattern of its track, played by the part that is open */
  const commit = (lists, label) => { const s = song(), scenes = clone(s.scenes), at = Math.max(0, s.scenes.findIndex(x => x.id === (s.sections[g.U.k] || s.sections[0]).scene)), ops = []; let n = 0; for (const q of lists) { const t = q.track ?? (q.isDrum ? drums() : melodic(n++)), pats = s.tracks[t].patterns.concat([{ name: String(q.name || label).slice(0, 12), len: Math.max(16, Math.ceil((q.len || 64) / 16) * 16), notes: clone(q.notes), ...(q.subs ? { subs: clone(q.subs) } : {}) }]); ops.push(O.set(['tracks', t, 'patterns'], pats)); scenes[at].pats[t] = pats.length - 1; } ops.push(O.set(['scenes'], scenes)); Doc.dispatch(ops, { label }); g.say('In your song. Undo takes it out'); };
  const [kind, name] = [id.split(':')[0], id.slice(id.indexOf(':') + 1)], e = g.browse.get(id), B = g.browse;
  const host = { toast: g.say, ready: async () => {}, getSong: song, melodicTrack: melodic, playNote: note, playDrum: (pad, v) => note(drums(), pad, 180, v), changed: t => { if (t >= 0) g.U.t = t; g.paint(); }, setApp: a => (a === 'gallery' ? page.leave() : page.enter('lab:' + a)), openRoom: (r, path) => page.enter((/racks\//.test(path || '') ? 'rack:' : 'studio:') + r), openFux: () => page.enter('course:counterpoint'),
    commitNotes: (n, notes, len = 64, more) => commit([{ name: n, notes, len, ...more }], 'STUDIO ' + n), loadPatternToTimeline: (l, label) => commit(l, label || 'LESSON'), setTrackMix: (t, pan, level) => Doc.dispatch([O.set(['tracks', t, 'pan'], clamp(pan, -100, 100)), O.set(['tracks', t, 'level'], clamp(level, 0, 100))], { label: 'MIX', merge: 'stage' + t }),
    setTrackFilter: (cut, res, rev, label) => { const t = now(); Doc.dispatch([O.set(['tracks', t, 'patch', 'cut'], cut), O.set(['tracks', t, 'patch', 'res'], res)], { label: 'RACK ' + label }); }, setTrackParam: (t, k, v) => { t = clamp(+t || 0, 0, song().tracks.length - 1); v = clamp(+v || 0, 0, 1); const to = { cutoff: ['cut', 127], res: ['res', 127], drive: ['drive', 100] }[k]; if (to) patch(t, to[0], Math.round(v * to[1]), 'STUDIO ' + k.toUpperCase()); else if (k === 'level') Doc.dispatch([O.set(['tracks', t, 'level'], Math.round(v * 100))], { label: 'STUDIO LEVEL', merge: 'lv' + t }); else if (k === 'pan') Doc.dispatch([O.set(['tracks', t, 'pan'], Math.round(v * 200 - 100))], { label: 'STUDIO PAN', merge: 'pn' + t }); else if (k === 'send') Doc.dispatch([O.set(['tracks', t, 'sends', 2], Math.round(v * 100))], { label: 'STUDIO SPACE', merge: 'sd' + t }); },
    stopPlayback: () => { if (g.playing()) g.play(); }, keepSong: (s, n) => { g.openSong(clone(s), n); g.say(n + ' is your song now. Undo brings the last one back'); page.leave(); }, composeGenre: (n, seed) => up.S88App.bandMake(typeof n === 'string' ? n : n.name, seed || 1), openComposed: (s, n, hear) => { g.openSong(clone(s), n); if (hear) g.play(); else page.leave(); },
    getStudios: () => B.shelves.find(s => s.id === 'studios').families.flatMap(f => f.items).filter(x => x.src.kind === 'studio').map(x => x.src), getPictures: () => B.shelves.find(s => s.id === 'pictures').families.flatMap(f => f.items).map(x => x.src), getActiveRoom: () => ({ id: name, path: (e && e.src.path) || '', title: e ? e.name : name }), openInIde: path => g.say('Its script is ui/' + path) };
  if (root.S88Icons.ready) await root.S88Icons.ready();
  if (root.S88RackStudio && root.S88RackStudio.ready) await root.S88RackStudio.ready();
  el.replaceChildren();
  if (kind === 'lab') root.S88StudioLabs.mountStudioStage(el, name, host); else await root.S88StudioRunner.mountRoom(el, host.getActiveRoom(), host);
}
root.S88RoomHost = { open };
})(window);
