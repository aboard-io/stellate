// STELLATE 88 core: THE VIDEOTAPE LAB's commands. The lab is in the song as song.labs.videotape; its settings are
// ui/os/core/lab-videotape.js; the tape is the Tape Table's, and its commands are tapeTable.*. Also here: how a lab puts what it has
// printed into the film (A.labFilm), for the film and glitch labs too. No drawing: the pictures are made by ui/videotape.js.
(function () {
'use strict';
const W = /** @type {any} */ (window), M = window.S88, O = window.S88Ops, A = /** @type {any} */ (window.S88App), Store = W.S88LabStore, copy = Store.clone;
// ---------------------------------------------------------------- the film, for the labs that print
/** the film as it is shown, where the song has none yet: what the screen made for it, or one plain scene */
const film = () => { const s = /** @type {any} */ (M.song); if (s.film && !s.film.linked && s.film.scenes) return s.film; const draw = Store.screen('film'), p = draw && draw(); return p || { scenes: [{ id: 's1', name: 'SCENE 1', bars: 4, bg: '#050914', trans: { mode: 'CUT', beats: 1 }, objects: [] }] }; };
const linked = () => { const s = /** @type {any} */ (M.song); return !!(s.film && s.film.linked) && s.sections.length > 0; };
const count = () => (linked() ? M.song.sections.length : film().scenes.length);
const place = (/** @type {number} */ i) => { const s = /** @type {any} */ (M.song), sec = s.sections[i]; return sec.picture ? ['sections', i, 'picture'] : ['scenes', s.scenes.findIndex((/** @type {any} */ x) => x.id === sec.scene), 'picture']; };
const shot = (/** @type {number} */ i) => (linked() ? O.get(M.song, place(i)) || film().scenes[i] : film().scenes[i]);
/** scene i of the film made another by fn, as ops: where the song keeps it, whether the film stands alone or follows the music */
const edit = (/** @type {number} */ i, /** @type {(scene: any) => void} */ fn) => { const n = copy(shot(i)); if (!n) return []; if (!n.objects) n.objects = []; fn(n); if (linked()) return [O.set(place(i), n)]; const f = copy(film()); f.scenes[i] = n; f.linked = false; return [O.set(['film'], f)]; };
/** a thing put into scene i, with a name nothing else there has */
const add = (/** @type {number} */ i, /** @type {any} */ thing) => edit(i, n => { const taken = new Set(n.objects.map((/** @type {any} */ o) => o.id)); let id = thing.id, k = 1; while (!id || taken.has(id)) id = 'o' + k++; n.objects.push({ ...copy(thing), id }); });
/** the change scene i comes in with, some of it set */
const change = (/** @type {number} */ i, /** @type {any} */ set) => (linked() ? [O.set(['sections', i, 'entrance'], { .../** @type {any} */ (M.song).sections[i].entrance, ...set })] : edit(i, n => { n.trans = { ...n.trans, ...set }; }));
A.labFilm = { count, shot, edit, add, change, writes: ['film', 'scenes.*.picture', 'sections.*.picture'], SCENE: 'The film has no such scene', SCREEN: 'The pictures are made on a screen: open STELLATE 88 in a browser' };
// ----------------------------------------------------------------
const st = () => Store.state('videotape'), tape = () => { const t = /** @type {any} */ (M).tapeTable; return !!/** @type {any} */ (M.song).tapeTable && !!t && t.state === 'PLAY'; };
A.labCommands('videotape', { what: 'the Videotape Lab' }, [
  { id: 'videotape.keep', args: { to: 'int?' }, label: 'KEEP CLIP', icon: 'save', tip: 'Print one lap of the tape, 64 frames, as a clip in the scene it was read from, or in the scene asked for (1 is the first)', writes: A.labFilm.writes, gen: () => ({}),
    when: (/** @type {any} */ _c, /** @type {any} */ a) => !!Store.screen('videotape') && tape() && st().scene <= count() && (a.to == null || (a.to >= 1 && a.to <= count())), whyNot: () => (!Store.screen('videotape') ? A.labFilm.SCREEN : !tape() ? 'Record a loop on the Tape Table and let it play first' : A.labFilm.SCENE),
    run: async (/** @type {any} */ _c, /** @type {any} */ a) => add((a.to || st().scene) - 1, await Store.screen('videotape')(st())) },
]);
})();
