// STELLATE 88 core: THE VISUAL LAB's commands. The lab is in the song as song.labs.visualLab: a picture and its steps (what can be
// done to it is ui/os/core/lab-visuals.js). Here is also its way into the song's video and back out of it. A film of its own gets a
// new scene; one that follows the music has its scenes already, so the picture is put in one of those. No drawing.
(function () {
'use strict';
const W = /** @type {any} */ (window), M = window.S88, O = window.S88Ops, A = /** @type {any} */ (window.S88App), Store = W.S88LabStore, X = W.S88VisualLab, F = A.labFilm; if (!X || !F) return;
/** @typedef {() => number} Rnd */
const ID = 'visualLab', st = () => Store.state(ID), song = () => /** @type {any} */ (M.song), copy = Store.clone, n = (/** @type {Rnd} */ r, /** @type {number} */ k) => Math.floor(r() * k);
const thingAt = (/** @type {number} */ i, /** @type {any} */ id) => { const l = (i >= 0 && i < F.count() && F.shot(i)?.objects) || []; return typeof id === 'number' ? l[id] : l.find((/** @type {any} */ o) => o.id === id); };
/** where the lab's picture stands in the video now, or null: it can have been taken out, and its scene moved */
const home = (s = st()) => { const h = s.home; if (!h) return null; if (thingAt(h.i, h.id)) return h; for (let i = 0; i < F.count(); i++) if (thingAt(i, h.id)) return { i, id: h.id }; return null; };
const fills = (/** @type {any} */ o) => X.KINDS.includes(o.kind) && (o.layer ?? 3) === 3 && !(o.len > 0), WHOLE = { x: 50, y: 50, w: 100, h: 100, scale: 100, rot: 0, rx: 0, ry: 0, opacity: 100 };
/** the picture as a thing of the video. was: the one it takes the place of, whose place and time it has */
const made = (/** @type {any} */ s, /** @type {any} */ was, /** @type {string} */ id) => {
  const where = Object.fromEntries(['layer', 'visible', 'blend', 'color', 'react', 'fadeIn', 'fadeOut', 'wipeIn', 'ease', 'at', 'len', 'keys', 'start', 'end', 'patch'].filter(k => was?.[k] !== undefined).map(k => [k, copy(was[k])]));
  return { layer: 3, visible: true, blend: 'NORMAL', react: 'OFF', start: WHOLE, end: WHOLE, ...where, ...copy(s.thing), id };
};
const fresh = () => { const used = new Set(Array.from({ length: F.count() }, (_, i) => [F.shot(i)?.id, ...(F.shot(i)?.objects || []).map((/** @type {any} */ o) => o.id)]).flat()); let k = 1; while (used.has('look' + k)) ++k; return 'look' + k; };
const kept = (/** @type {any} */ s, /** @type {any} */ h) => Store.opsTo(ID, { ...s, home: h });
/** the picture into scene i, in the place of what fills it. What stands in front of that stays */
const into = (/** @type {number} */ i, /** @type {any} */ s) => { const id = fresh(); return F.edit(i, (/** @type {any} */ sc) => { sc.objects = [made(s, null, id), ...sc.objects.filter((/** @type {any} */ o) => !fills(o))]; }).concat(kept(s, { i, id })); };
/** a scene of its own after the last, in a film that does not follow the music */
const scene = (/** @type {any} */ s) => {
  const id = fresh(), all = A.film.shots(song(), {}).map(copy), empty = all.length === 1 && !(all[0].objects || []).length, ids = new Set(all.map((/** @type {any} */ x) => x.id)); let k = 1; while (ids.has('s' + k)) ++k;
  const one = { id: 's' + k, name: s.thing.name, bars: 4, bg: '#000000', trans: { mode: 'CUT', beats: 1 }, objects: [made(s, null, id)] };
  return [O.set(['film'], { ...copy(song().film || {}), linked: false, scenes: empty ? [one] : [...all, one] }), ...kept(s, { i: empty ? 0 : all.length, id })];
};
const to = (/** @type {any} */ a) => a.to ?? st().to, own = () => !A.film.linked(song()), full = () => own() && F.count() >= 256;
A.visualLab = { home, linked: () => !own() };
const first = () => (st().thing.fx.length ? { step: 1 } : null), bend = () => [ID + '.add', { type: 'BEND' }], TYPES = () => A.film.FX.map((/** @type {any} */ q) => q.id);
const drawnOn = () => { const i = st().thing.fx.findIndex((/** @type {any} */ f) => f.type === 'SCRATCH'); return i < 0 ? null : i + 1; };
A.labCommands(ID, { what: 'the Visual Lab' }, [
  { id: ID + '.source', act: 'source', args: { kind: 'str?', of: 'str?', thing: 'obj?' }, label: 'PICTURE', noIcon: 'its picture', tip: 'What the steps are done to: a moving picture (kind MOVING, of plasma), a clip (CLIP, cat), a photo (PHOTO, the-moon.png), a pattern (VSE, TUNNEL) or a scene of the video (SCENE, its id). thing: a whole one, as the video has it', gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ kind: 'MOVING', of: W.S88MovingPictures.PICTURES[n(r, 10)].id }) },
  { id: ID + '.add', act: 'add', args: { type: 'str', at: 'int?' }, label: 'ADD A STEP', icon: 'plus', tip: 'Something more done to the picture, after the last step or in a place of its own (at, from 1): ' + TYPES().join(', '), gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ type: TYPES()[n(r, 8)] }) },
  { id: ID + '.remove', act: 'remove', args: { step: 'int' }, label: 'TAKE A STEP OUT', icon: 'del', tip: 'Take a step out, counted from 1', needs: bend, gen: first },
  { id: ID + '.shift', act: 'shift', args: { step: 'int', to: 'int' }, label: 'MOVE A STEP', icon: 'hand', tip: 'Put a step in another place: they are done one after the other', needs: () => [ID + '.look', { value: 'newsreel' }], gen: () => (st().thing.fx.length > 1 ? { step: 1, to: 2 } : null) },
  { id: ID + '.on', act: 'on', args: { step: 'int', on: 'bool?' }, label: 'STEP ON OR OFF', noIcon: 'a switch', on: (/** @type {any} */ _c, /** @type {any} */ a) => { const f = st().thing.fx[a.step - 1]; return !!f && !f.off; }, tip: 'Do a step or leave it out, as it stands', needs: bend, gen: first },
  { id: ID + '.moves', act: 'moves', args: { control: 'str', by: 'str?', deep: 'num?', track: 'int?', pad: 'int?', lane: 'any?', lfo: 'int?' }, label: 'MOVES WITH', noIcon: 'a list', tip: 'What moves a setting: LEVEL, the sound; BEAT or BAR; TRACK, the notes of a track (and of a pad of it); LFO, one of a track\'s four, from 0; LINE, a line of automation (lane, its id). deep: how far, -100 to 100. With no by, nothing', needs: bend, gen: () => (st().thing.fx.length ? { control: '1.amount', by: 'BEAT', deep: 40 } : null) },
  { id: ID + '.strip', act: 'strip', args: { step: 'int', kind: 'str?', of: 'str?', thing: 'obj?' }, label: 'THE SECOND STRIP', noIcon: 'its picture', tip: 'What is on the second strip of Two strips, said as the picture is. With nothing said, the first strip again', needs: () => [ID + '.add', { type: 'STRIPS', at: 1 }], gen: () => (st().thing.fx[0]?.type === 'STRIPS' ? { step: 1, kind: 'CLIP', of: 'cat' } : null) },
  { id: ID + '.mark', act: 'mark', args: { step: 'int', x: 'list', y: 'list', tool: 'str?', wide: 'num?', at: 'num?' }, label: 'DRAW ON THE FILM', icon: 'pencil', tip: 'A scratch, ink, carmine or a punched hole, through places across (x) and down (y), 0 to 100. at: where in the loop of the film it is, 0 to 1', needs: () => [ID + '.add', { type: 'SCRATCH', at: 1 }], gen: () => (drawnOn() ? { step: drawnOn(), x: [20, 60], y: [30, 40] } : null) },
  { id: ID + '.unmark', act: 'unmark', args: { step: 'int' }, label: 'TAKE A MARK OFF', icon: 'undo', tip: 'Take the last mark off', needs: () => [[ID + '.add', { type: 'SCRATCH', at: 1 }], [ID + '.mark', { step: 1, x: [20, 60], y: [30, 40] }]], gen: () => { const k = drawnOn(); return k && st().thing.fx[k - 1].marks ? { step: k } : null; } },
  { id: ID + '.look', act: 'look', args: { value: 'str?' }, label: 'LOOK', noIcon: 'its picture', tip: 'Steps that stand ready, in the place of those there are', choices: () => X.PRESETS.map((/** @type {any} */ p) => ({ label: p.name, value: p.id })), gen: (/** @type {any} */ _c, /** @type {Rnd} */ r) => ({ value: X.PRESETS[n(r, X.PRESETS.length)].id }) },
  { id: ID + '.keep', args: { to: 'int?' }, label: 'PUT IN THE VIDEO', icon: 'pVid', tip: 'The picture and its steps as a scene of the song\'s video. One that is there already is made as it is here. to: a scene, from 1, whose picture it becomes; 0 for a new one', writes: ['labs', ...F.writes], gen: () => ({}),
    when: (/** @type {any} */ _c, /** @type {any} */ a) => { const i = to(a); return (a.to == null && !!home()) || (i > 0 ? i <= F.count() : own() ? !full() : a.to == null && F.count() > 0); },
    whyNot: (/** @type {any} */ _c, /** @type {any} */ a) => (to(a) > F.count() ? F.SCENE : full() ? 'The video is full' : 'The video follows the music, which has its scenes: say which, from 1'),
    run: (/** @type {any} */ _c, /** @type {any} */ a) => {
      const s = st(), h = a.to == null && home(); if (h) return F.edit(h.i, (/** @type {any} */ sc) => { const k = sc.objects.findIndex((/** @type {any} */ o) => o.id === h.id); sc.objects[k] = made(s, sc.objects[k], h.id); }).concat(Store.same(s.home, h) ? [] : kept(s, h));
      const i = to(a); return i > 0 ? into(i - 1, s) : own() ? scene(s) : into(0, s);
    } },
  { id: ID + '.open', args: { i: 'int', id: 'any' }, label: 'OPEN IN THE VISUAL LAB', icon: 'vidWaves', tip: 'Take a picture of the video into the lab, its steps with it. Put in the video again, it goes back where it was', writes: ['labs'],
    when: (/** @type {any} */ _c, /** @type {any} */ a) => X.KINDS.includes(thingAt(a.i, a.id)?.kind), whyNot: (/** @type {any} */ _c, /** @type {any} */ a) => (thingAt(a.i, a.id) ? 'The lab is for a picture: ' + X.KINDS.join(', ') : 'There is no such thing in that scene'),
    needs: () => [ID + '.keep', {}], gen: () => { const h = home(); return h && { ...h }; }, run: (/** @type {any} */ _c, /** @type {any} */ a) => { const o = thingAt(a.i, a.id); return Store.opsTo(ID, Store.get(ID).read({ ...st(), thing: o, home: { i: a.i, id: o.id } })); } },
  { id: ID + '.new', args: {}, label: 'A NEW ONE', icon: 'plus', tip: 'The next one put in the video is another scene: this one stays there as it is', writes: ['labs'], when: () => !!st().home, whyNot: 'It is a new one', needs: () => [ID + '.keep', {}], gen: () => ({}), run: () => kept(st(), null) },
]);
})();
