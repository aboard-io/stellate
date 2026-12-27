// A SONG ON ITS WAY TO ANOTHER GENRE WITH NO PAGE: the genre slider's own card (ui/room-compose.js) on the paper of paper.cjs, on a
// song that the band wrote. What is heard on the way is not played here: only what is written is looked at.
//   const d = await remixDesk(); await d.fresh('FOLK'); await d.toward('HOUSE'); await d.p.drag('sl-pos', 100)
'use strict';
const { begin } = require('./session.cjs'), { paper } = require('./paper.cjs');
async function remixDesk() {
  const b = await begin(), { H, C, M } = b, A = window.S88App, E = window.S88Edits, O = window.S88Ops, S = () => M.song, GS = window.S88GenreSlider;
  const U = { k: 0, t: 0 }, el = {}; let room = null, view = 'slider';
  const p = paper(b, () => draw());
  window.S88Daw ||= { plug() {} };
  for (const f of ['sound-kinds.js', 'music-labels.js', 'kit/plain.js', 'kit/hold.js', 'kit/icons.js', 'kit/controls.js', 'library-families.js', 'rooms.js']) try { require('../../ui/' + f); } catch (e) { H.errors.push(f + ' ' + e.stack.split('\n').slice(0, 2)); }
  const { h } = window.S88Plain, nice = t => { const l = String(t).toLowerCase(); return l.charAt(0).toUpperCase() + l.slice(1); };
  window.S88Rooms.need = async () => {}; window.S88Audition ||= { page: { end() {}, stop() {}, play: async () => false } };
  await M.band.ready;
  const kinds = M.band.genres().filter(x => !A.band.isStudy(x.name));
  const g = { U, said: [], nice, say: t => { if (t) g.said.push(String(t)); }, paint: () => { room?.paint(); p.paint(); }, playing: () => false, play() {}, secName: k => nice(E.sceneOf(S(), k)?.name || ''),
    browse: { ready: async () => {}, stop() {}, shelves: [{ id: 'genres', families: [{ name: 'All', items: kinds.map(x => ({ src: { raw: x } })) }] }] } };
  require('../../ui/room-compose.js');
  const tabs = () => h('div', {}, [['slider', 'Genre slider'], ['notes', 'Notes']].map(([v, w]) => h('button', { 'data-k': 'tab.' + v, onclick: () => { view = v; p.paint(); } }, w)));
  const draw = () => [tabs(), view === 'slider' && el.room];
  const run = (id, a) => { A.U.track = U.t; const r = C.exec(id, a || {}, { confirmed: true }); if (r === false) g.said.push(C.whyNot(id, a || {}) || id); return r; };
  const d = {
    ...b, g, U, p, S, hand: C.hand, run,
    /** a song of a genre, as the band writes it (the same each time) */
    async fresh(genre = 'FOLK', seed = 7) {
      const song = O.clone(await A.bandMake(genre, seed)); room?.close?.(); view = 'slider'; U.k = U.t = 0;
      window.S88Doc.load(song); window.S88Doc.history.length = 0; window.S88Plain.typing = null; document.activeElement = document.body;
      el.room = h('div', {}); p.paint(); document.body.children[0].append(el.room);
      const made = window.S88Rooms.made.compose(el.room, g, 'compose?slider=1'); await H.tick(4); room = await made; room.paint();
      d.was = O.clone(S()); d.tune = GS.extractTune(d.was, M.band); await p.settle(); g.said.length = 0; C.hand.clear(); C.help.clear(); g.paint();
    },
    /** the genre at the other end: found by its name, and taken */
    async toward(name, which = 'genre') { await p.press('sl-' + which); await p.type('find', name.toLowerCase()); await p.press('g' + name); },
    /** a note of the open song is moved, in the note editor */
    async edit(t, pi, i, dn) { await p.press('tab.notes'); U.t = t; const n = S().tracks[t].patterns[pi].notes[i]; C.hand.saw({ hand: 'drag', on: 'notes', at: { s: n.s, n: n.n }, to: { s: n.s, n: n.n + dn }, travel: 120 }, () => { A.U.page = 'notes'; A.U.track = t; A.U.roll.editCell = { k: 0, t, p: pi, existing: true }; return run('note.edit', { i, n: n.n + dn }); }); await p.settle(); await p.press('tab.slider'); room.paint(); p.paint(); },
    at: () => A.slider.state(), row: id => A.slider.state().account.find(x => x.id === id),
    /** the tune of a song, as it is played: every note's place in the song and its pitch */
    line(s, t = d.tune.leadTrack) { let at = 0; const out = []; for (const x of s.sections) { const pat = s.tracks[t]?.patterns[s.scenes.find(q => q.id === x.scene)?.pats[t] ?? -1], long = x.bars * 16; if (pat) for (let o = 0; o < long; o += pat.len) for (const n of pat.notes) if (o + n.s < long) out.push(at + o + n.s + ':' + n.n); at += long; } return out.sort(); },
    /** how much of a track is as it was */
    same: (id, t) => O.equal(d.was.tracks[t].patterns, S().tracks[t].patterns),
  };
  return d;
}
module.exports = { remixDesk };
