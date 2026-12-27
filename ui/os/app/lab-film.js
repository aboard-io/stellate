// STELLATE 88 core: how what is printed on a screen is put into the film (A.labFilm): the Visual Lab's pictures, and a lap of the tape as
// a television of the room reads it (tabletop.clip). No drawing: the pictures are made by ui/visual-lab.js and ui/videotape.js.
(function () {
'use strict';
const M = window.S88, O = window.S88Ops, A = /** @type {any} */ (window.S88App), copy = /** @type {any} */ (window).S88LabStore.clone;
const F = A.film, song = () => /** @type {any} */ (M.song);
const count = () => F.shots(song(), {}).length;
const shot = (/** @type {number} */ i) => F.shotAt(song(), i);
/** scene i of the film made another by fn, as ops: where the song keeps it */
const edit = (/** @type {number} */ i, /** @type {(scene: any) => void} */ fn) => { const n = copy(shot(i)); if (!n) return []; if (!n.objects) n.objects = []; fn(n); return F.put(song(), i, n); };
/** a thing put into scene i, with a name nothing else there has */
const add = (/** @type {number} */ i, /** @type {any} */ thing) => edit(i, n => { const taken = new Set(n.objects.map((/** @type {any} */ o) => o.id)); let id = thing.id, k = 1; while (!id || taken.has(id)) id = 'o' + k++; n.objects.push({ ...copy(thing), id }); });
/** the change scene i comes in with, some of it set */
const change = (/** @type {number} */ i, /** @type {any} */ set) => (F.linked(song()) ? [...(song().film ? [] : [O.set(['film'], { linked: true })]), O.set(['sections', i, 'entrance'], { ...shot(i).trans, ...set })] : edit(i, n => { n.trans = { ...n.trans, ...set }; }));
A.labFilm = { count, shot, edit, add, change, writes: ['film', 'sections.*.picture', 'sections.*.entrance'], SCENE: 'The film has no such scene', SCREEN: 'The pictures are made on a screen: open STELLATE 88 in a browser' };
})();
