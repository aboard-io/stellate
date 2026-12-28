// STELLATE 88 core: THE VISUAL LAB's commands. The lab is in the song as song.labs.visualLab: a picture and its steps (what can be
// done to it is ui/os/core/lab-visuals.js). Here is also its way into the song's video and back out of it. A film of its own gets a
// new scene; one that follows the music has its scenes already, so the picture is put in one of those. No drawing.
(function () {
'use strict';
const W = /** @type {any} */ (window), M = window.S88, O = window.S88Ops, A = /** @type {any} */ (window.S88App), Store = W.S88LabStore, X = W.S88VisualLab, F = A.labFilm; if (!X || !F) return;
/** @typedef {() => number} Rnd */
const ID = 'visualLab', st = () => Store.state(ID), song = () => /** @type {any} */ (M.song), copy = Store.clone, n = (/** @type {Rnd} */ r, /** @type {number} */ k) => Math.floor(r() * k);
const thingAt = (/** @type {number} */ i, /** @type {any} */ id) => { const l = (i >= 0 && i < F.count() && F.shot(i)?.objects) || []; return typeof id === 'number' ? l[id] : l.find((/** @type {any} */ o) => o.id === id); };
/** which scene that is: its own name in a film alone. A film that follows the music names its scenes by their places, so there it is the place and the music up to it */
const sceneAt = (/** @type {number} */ i) => String(F.shot(i)?.id) + (A.film.linked(song()) ? '/' + song().sections.slice(0, i + 1).map((/** @type {any} */ x) => x.scene).join() : '');
/** what a picture of the video is, as a sum: all of it but its place, its time and its name */
const sum = (/** @type {any} */ o) => {
  const flat = (/** @type {any} */ v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v), { name, ...t } = o; for (const k of X.PLACE) delete t[k];
  let a = 5381, b = 52711; for (const c of JSON.stringify(t, (_, v) => flat(v))) { const n = c.charCodeAt(0); a = (a * 33 ^ n) >>> 0; b = (b * 31 + n) >>> 0; } return a.toString(36) + '-' + b.toString(36);
};
/** where the lab's picture stands in the video now, or null. Things of different scenes have the same ids (film-make.js), so it is only there when its
 * scene, its id and the picture are what they were when it was opened or put there: one that is gone, or was changed in the video since, is not written over */
const home = (s = st()) => {
  const h = s.home; if (!h) return null; const l = Array.from({ length: F.count() }, (_, i) => i).filter(i => sceneAt(i) === h.sc); if (l.length !== 1) return null;
  const all = F.shot(l[0]).objects.filter((/** @type {any} */ o) => o.id === h.id); return all.length === 1 && sum(all[0]) === h.was ? { i: l[0], id: h.id } : null;
};
const fills = (/** @type {any} */ o) => X.KINDS.includes(o.kind) && (o.layer ?? 3) === 3 && !(o.len > 0), WHOLE = { x: 50, y: 50, w: 100, h: 100, scale: 100, rot: 0, rx: 0, ry: 0, opacity: 100 };
/** the picture as a thing of the video. was: the one it takes the place of, whose place and time it has */
const made = (/** @type {any} */ s, /** @type {any} */ was, /** @type {string} */ id) => {
  if (was) {
    const before = X.whole(was);
    if (Store.same(before, s.thing)) return copy(was);
    // Editing the steps must not write defaults into a sparse picture.
    if (Store.same({ ...before, fx: s.thing.fx }, s.thing))
      return { ...copy(was), fx: copy(s.thing.fx) };
  }
  const where = was ? Object.fromEntries([...X.PLACE, 'color'].filter(k => was[k] !== undefined).map(k => [k, copy(was[k])])) : { layer: 3, visible: true, blend: 'NORMAL', react: 'OFF', start: WHOLE, end: WHOLE };
  return { ...where, ...copy(s.thing), id };
};
const fresh = () => { const used = new Set(Array.from({ length: F.count() }, (_, i) => [F.shot(i)?.id, ...(F.shot(i)?.objects || []).map((/** @type {any} */ o) => o.id)]).flat()); let k = 1; while (used.has('look' + k)) ++k; return 'look' + k; };
/** its home from now on. o: the thing as it is there; sc: its scene's name, where that is not made yet */
const kept = (/** @type {any} */ s, /** @type {any} */ h, /** @type {any} */ o = null, sc = '') => Store.opsTo(ID, { ...s, home: h && { i: h.i, id: h.id, sc: sc || sceneAt(h.i), was: sum(o) } });
/** the picture into scene i, in the place of what fills it. What stands in front of that stays */
const into = (/** @type {number} */ i, /** @type {any} */ s) => { const id = fresh(), o = made(s, null, id); return F.edit(i, (/** @type {any} */ sc) => { sc.objects = [o, ...sc.objects.filter((/** @type {any} */ o) => !fills(o))]; }).concat(kept(s, { i, id }, o)); };
/** a scene of its own after the last, in a film that does not follow the music */
const scene = (/** @type {any} */ s) => {
  const id = fresh(), o = made(s, null, id), all = A.film.shots(song(), {}).map(copy), empty = all.length === 1 && !(all[0].objects || []).length, ids = new Set(all.map((/** @type {any} */ x) => x.id)); let k = 1; while (ids.has('s' + k)) ++k;
  const one = { id: 's' + k, name: s.thing.name, bars: 4, bg: '#000000', trans: { mode: 'CUT', beats: 1 }, objects: [o] };
  return [O.set(['film'], { ...copy(song().film || {}), linked: false, scenes: empty ? [one] : [...all, one] }), ...kept(s, { i: empty ? 0 : all.length, id }, o, one.id)];
};
const to = (/** @type {any} */ a) => a.to ?? st().to, own = () => !A.film.linked(song()), full = () => own() && F.count() >= 256;
/** it was in the video, and is not to be found there for certain */
const lost = () => !!st().home && !home(), GONE = 'The picture is gone from the video, or was changed there: open it again from there, or say which scene it goes to (0: a new one)';
const puts = () => (home() ? {} : { to: own() ? 0 : 1 });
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
  { id: ID + '.keep', args: { to: 'int?' }, label: 'PUT IN THE VIDEO', icon: 'pVid', tip: 'The picture and its steps as a scene of the song\'s video. One that is there already is made as it is here. to: a scene, from 1, whose picture it becomes; 0 for a new one', writes: ['labs', ...F.writes], gen: puts,
    when: (/** @type {any} */ _c, /** @type {any} */ a) => { const i = to(a); return a.to == null && st().home ? !!home() : i > 0 ? i <= F.count() : own() && !full(); },
    whyNot: (/** @type {any} */ _c, /** @type {any} */ a) => (a.to == null && lost() ? GONE : to(a) > F.count() ? F.SCENE : full() ? 'The video is full' : 'The video follows the music, which has its scenes: say which, from 1'),
    run: (/** @type {any} */ _c, /** @type {any} */ a) => {
      const s = st(), h = a.to == null && home(), i = to(a); if (!h) return i > 0 ? into(i - 1, s) : scene(s);
      const o = made(s, thingAt(h.i, h.id), h.id); return F.edit(h.i, (/** @type {any} */ sc) => { sc.objects = sc.objects.map((/** @type {any} */ x) => (x.id === h.id ? o : x)); }).concat(kept(s, h, o));
    } },
  { id: ID + '.open', args: { i: 'int', id: 'any' }, label: 'OPEN IN THE VISUAL LAB', icon: 'vidWaves', tip: 'Take a picture of the video into the lab, its steps with it. Put in the video again, it goes back where it was', writes: ['labs'],
    when: (/** @type {any} */ _c, /** @type {any} */ a) => X.KINDS.includes(thingAt(a.i, a.id)?.kind), whyNot: (/** @type {any} */ _c, /** @type {any} */ a) => (thingAt(a.i, a.id) ? 'The lab is for a picture: ' + X.KINDS.join(', ') : 'There is no such thing in that scene'),
    needs: () => [ID + '.keep', puts()], gen: () => home(), run: (/** @type {any} */ _c, /** @type {any} */ a) => { const o = thingAt(a.i, a.id); return Store.opsTo(ID, Store.get(ID).read({ ...st(), thing: o, home: { i: a.i, id: o.id, sc: sceneAt(a.i), was: sum(o) } })); } },
  { id: ID + '.new', args: {}, label: 'A NEW ONE', icon: 'plus', tip: 'The next one put in the video is another scene: this one stays there as it is', writes: ['labs'], when: () => !!st().home, whyNot: 'It is a new one', needs: () => [ID + '.keep', puts()], gen: () => ({}), run: () => kept(st(), null) },
]);
})();
