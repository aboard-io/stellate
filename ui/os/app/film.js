// STELLATE 88 core: the film of the song: its scenes, how each comes in, and the things in them, each edit a command, no drawing.
// A film alone keeps its own strip of scenes (song.film.scenes). A film that follows the music (song.film.linked) has one scene for
// each section: its picture is the musical scene's (scenes.*.picture), or this section's own (sections.*.picture), the change it comes
// in with is the section's (sections.*.entrance), and its order and lengths are the arrangement's (section.*).
// i is the scene, from 0; id is a thing in it, or its place from the back. from: the film to begin with, when the song has none yet
// (what a page was showing). What draws it, and makes scenes and things to add, is ui/video-engine.js, which is not in the core.
(function () {
'use strict';
const Host = window.S88Host, C = window.S88C, O = window.S88Ops, E = window.S88Edits, A = window.S88App, clamp = Host.clamp, copy = O.clone;
const MOST = 512, THINGS = 256, BARS = 32, LAYERS = 4;
/** @typedef {any} Film a film: {master, scenes: [{id, name, bars, bg, trans, layers, objects}]} */
const linked = (/** @type {Song} */ s) => !!(s.film && s.film.linked) && s.sections.length > 0;
/** a plain scene, when nobody gives one @param {number} i @returns {any} */
const plain = i => ({ name: 'SCENE ' + (i + 1), bars: 4, bg: '#050914', trans: { mode: i ? 'CROSSFADE' : 'CUT', beats: i ? 2 : 1 }, objects: [] });
/** @param {Song} s @param {CommandArgs} a @returns {Film} */
const filmOf = (s, a) => (s.film && !s.film.linked && s.film.scenes ? s.film : a.from && a.from.scenes && a.from.scenes.length ? a.from : { scenes: [plain(0)] });
const count = (/** @type {Song} */ s, /** @type {CommandArgs} */ a) => (linked(s) ? s.sections.length : filmOf(s, a).scenes.length);
/** the scene at i, as the song has it @param {Song} s @param {CommandArgs} a @param {number} [i] @returns {any} */
const shotAt = (s, a, i = a.i) => {
  if (!linked(s)) return filmOf(s, a).scenes[i];
  const sec = s.sections[i]; if (!sec) return undefined;
  return sec.picture || (E.sceneOf(s, i) || {}).picture || (a.from && a.from.scenes && a.from.scenes[i]) || plain(i);
};
const things = (/** @type {any} */ shot) => (shot && shot.objects) || [];
/** where a thing is in its scene, or -1 @param {any} shot @param {any} id */
const placeOf = (shot, id) => (typeof id === 'number' ? (things(shot)[id] ? id : -1) : things(shot).findIndex((/** @type {any} */ o) => o.id === id));
/** a name nothing in these scenes has @param {any[]} shots @param {string} letter */
const fresh = (shots, letter) => { const used = new Set(shots.filter(Boolean).flatMap(x => [x.id, ...things(x).map((/** @type {any} */ o) => o.id)])); let n = 1; return () => { while (used.has(letter + n)) ++n; used.add(letter + n); return letter + n; }; };
const shots = (/** @type {Song} */ s, /** @type {CommandArgs} */ a) => (linked(s) ? s.sections.map((_, i) => shotAt(s, a, i)) : filmOf(s, a).scenes);
/** the scenes of a film given, each scene and thing with a name @param {any[]} list */
const named = list => { const sc = fresh(list, 's'), ob = fresh(list, 'o'); return list.map(x => ({ ...copy(x), id: x.id || sc(), objects: things(x).map((/** @type {any} */ o) => ({ ...copy(o), id: o.id || ob() })) })); };
/** the strip of a film alone made another @param {CommandCtx} c @param {CommandArgs} a @param {any[]} list */
const strip = (c, a, list) => [O.set(['film'], { ...copy(filmOf(c.s, a)), linked: false, scenes: list })];
/** a scene made another, where the song keeps it @param {CommandCtx} c @param {CommandArgs} a @param {any} n @returns {Op[]} */
const put = (c, a, n) => {
  if (O.equal(shotAt(c.s, a), n) && c.s.film) return [];
  if (!linked(c.s)) return strip(c, a, copy(filmOf(c.s, a).scenes).map((/** @type {any} */ x, /** @type {number} */ i) => (i === a.i ? n : x)));
  return [O.set(c.s.sections[a.i].picture ? ['sections', a.i, 'picture'] : ['scenes', E.sceneIndex(c.s, c.s.sections[a.i].scene), 'picture'], n)];
};
/** what is in a scene made another list @param {CommandCtx} c @param {CommandArgs} a @param {(list: any[], at: number) => any} fn */
const inScene = (c, a, fn) => { const n = copy(shotAt(c.s, a)), l = n.objects || (n.objects = []); fn(l, placeOf(n, a.id)); return put(c, a, n); };
/** one place further forward (dir 1) or back (-1); past the last of its layer, on to the next layer @param {any} shot @param {any} id @param {number} dir */
const order = (shot, id, dir) => {
  const l = things(shot), at = placeOf(shot, id), o = l[at]; if (!o) return false;
  let to = at + dir; while (l[to] && l[to].layer !== o.layer) to += dir;
  if (l[to]) { l[at] = l[to]; l[to] = o; return true; }
  const layer = (o.layer || 0) - dir; if (layer < 0 || layer >= LAYERS) return false;
  l.splice(at, 1); o.layer = layer; if (dir > 0) l.unshift(o); else l.push(o);
  return true;
};
const merged = (/** @type {any} */ o, /** @type {any} */ set) => { const n = { ...o }; for (const k of Object.keys(set)) n[k] = (k === 'start' || k === 'end') && o[k] && set[k] ? { ...o[k], ...set[k] } : copy(set[k]); return n; };
/** another thing in the place of one: where it stands, its colour and how it comes and goes stay @param {any} o @param {any} thing */
const swapped = (o, thing) => {
  const n = copy(thing), fills = (/** @type {string} */ k) => k === 'VSE' || k === 'CLIP' || k === 'PHOTO', keep = ['id', 'visible', 'color', 'react', 'fadeIn', 'fadeOut', 'wipeIn', 'ease', 'layer', 'at', 'len', 'keys', 'fx', 'grade'];
  if (n.kind === o.kind || fills(n.kind) === fills(o.kind)) keep.push('start', 'end', 'blend');
  if (n.kind === o.kind) keep.push('speed', 'spin', 'style', 'text', 'font', 'clipLook', 'rate', 'rev', 'loop', 'fit');
  for (const k of keep) if (o[k] !== undefined) n[k] = copy(o[k]);
  n.patch = copy(o.patch || []); return n;
};
/** @type {(c: CommandCtx, a: CommandArgs) => boolean} */ const has = (c, a) => a.i >= 0 && a.i < count(c.s, a);
/** @type {(c: CommandCtx, a: CommandArgs) => boolean} */ const hasThing = (c, a) => has(c, a) && placeOf(shotAt(c.s, a), a.id) >= 0;
const WHY = 'The film has no such scene', MUSIC = 'This film follows the music: change the section instead';
/** @type {(c: CommandCtx, a: CommandArgs) => string} */ const alone = (c, a) => (linked(c.s) ? MUSIC : WHY);
const base = { args: { i: 'int', from: 'obj?' }, writes: ['film', 'scenes.*.picture', 'sections.*.picture'], when: has, whyNot: WHY, gen: () => ({ i: 0 }) };
const thing = { ...base, args: { i: 'int', id: 'any', from: 'obj?' }, when: hasThing, whyNot: (/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a) => (has(c, a) ? 'Choose a thing in the scene first' : WHY), needs: () => /** @type {[string, CommandArgs]} */ (['film.put', { i: 0, thing: { kind: 'TEXT', name: 'Words', text: 'HELLO', layer: 0 } }]),
  gen: (/** @type {CommandCtx} */ c) => (things(shotAt(c.s, {}, 0)).length ? { i: 0, id: 0 } : null) };
const CHANGE = ['mode', 'beats', 'soft', 'border', 'bcol', 'angle', 'rev', 'amount', 'seed', 'set'], SCENE = ['name', 'bg', 'color', 'bars'];
const only = (/** @type {any} */ set, /** @type {string[]} */ list) => !!set && Object.keys(set).length > 0 && Object.keys(set).every(k => list.includes(k));

/** A glitch wipe's own settings, by name. The library of wipes is not in the core, so what each can be is not known here:
 * only that a song can keep it, a number or a word @param {any} set */
const wipeSet = set => set === undefined || (!!set && typeof set === 'object' && !Array.isArray(set) &&
  Object.values(set).every(v => (typeof v === 'number' ? Number.isFinite(v) : typeof v === 'string' && v.length <= 32)));
/** the change a scene comes in with, and what is set over it @param {any} was @param {any} set */
const changed = (was, set) => {
  const n = { ...copy(was), ...copy(set) };
  // Another wipe has other settings: those of the last one do not go on to it.
  const own = { ...(n.mode === was.mode ? was.set : null), ...set.set };
  if (Object.keys(own).length) n.set = own; else delete n.set;
  return n;
};
/** how many beats a scene has @param {Song} s @param {CommandArgs} a */
const beatsOf = (s, a) => {
  const sec = linked(s) && s.sections[a.i];
  return Math.max(1, sec ? sec.bars * (sec.repeat || 1) : (shotAt(s, a) || {}).bars || 4) * 4;
};
A.film = { linked, order, shotAt: (s, i) => (typeof i === 'number' ? shotAt(s, {}, i) : shotAt(s, i)), placeOf, inScene, hasThing, beatsOf, fresh, shots, thing };

C.defs('vid', [
  // the film whole
  { id: 'film.load', args: { film: 'obj' }, writes: ['film'], label: 'PUT A FILM IN', short: 'FILM', icon: 'pVid', when: (c, a) => !!a.film && Array.isArray(a.film.scenes) && a.film.scenes.length > 0, whyNot: 'A film has a scene at least', tip: 'Put a whole film in the place of this one, with its own strip of scenes', gen: () => ({ film: { scenes: [plain(0), plain(1)] } }),
    run: (c, a) => [O.set(['film'], { ...copy(a.film), linked: false, scenes: named(a.film.scenes) })] },
  { id: 'film.link', args: { film: 'obj?' }, writes: ['film', 'scenes', 'sections'], label: 'FOLLOW THE PARTS', short: 'FOLLOW', icon: 'link', when: (c, a) => c.s.sections.length > 0 && (!linked(c.s) || !!a.film) && (!a.film || (a.film.scenes || []).length > 0), whyNot: c => c.s.sections.length ? 'The film follows the music already' : 'The song has no sections yet. Add a scene to it first', tip: 'Fit the film to the music: a scene of it for each section. Repeated sections share a picture',
    gen: c => linked(c.s) ? null : {}, run: (c, a) => {
      const s = c.s, film = a.film || filmOf(s, a), list = named(film.scenes), seen = new Set(), ops = [O.set(['film'], { linked: true, master: copy(film.master || {}) })];
      s.sections.forEach((sec, i) => {
        const k = E.sceneIndex(s, sec.scene), shot = list[i % list.length]; if (k < 0) return;
        if (!seen.has(k)) ops.push(O.set(['scenes', k, 'picture'], copy(shot)));
        seen.add(k); ops.push(O.set(['sections', i, 'entrance'], copy(shot.trans || plain(i).trans)));
        if (sec.picture) ops.push(O.set(['sections', i, 'picture'], null));
      });
      return ops;
    } },
  // its scenes
  { ...base, id: 'film.add', args: { ...base.args, scene: 'obj?' }, writes: ['film', 'scenes', 'sections'], label: 'ADD SCENE', icon: 'plus', when: (c, a) => has(c, a) && (linked(c.s) ? E.sceneRoom(c.s) && c.s.sections.length < 512 : count(c.s, a) < MOST), whyNot: (c, a) => !has(c, a) ? WHY : linked(c.s) && !E.sceneRoom(c.s) ? E.SCENES_FULL : 'The film has ' + MOST + ' scenes at most', tip: 'A new scene after this one. A film that follows the music gets a section with it',
    run: (c, a) => {
      const all = shots(c.s, a), n = named([...all, a.scene ? { ...a.scene, id: '', objects: things(a.scene).map((/** @type {any} */ o) => ({ ...o, id: '' })) } : plain(all.length)]).pop();
      if (!linked(c.s)) { const l = copy(all); l.splice(a.i + 1, 0, n); return strip(c, a, l); }
      const ops = E.copySection(c.s, a.i); return ops.length ? ops.concat(O.set(['scenes', c.s.scenes.length, 'picture'], n), O.set(['sections', a.i + 1, 'picture'], null)) : [];
    } },
  { ...base, id: 'film.duplicate', writes: ['film'], label: 'COPY SCENE', icon: 'dup', when: (c, a) => !linked(c.s) && has(c, a) && count(c.s, a) < MOST, whyNot: alone, tip: 'The same scene again, after this one',
    run: (c, a) => { const l = copy(filmOf(c.s, a).scenes), x = l[a.i], n = named([...l, { ...copy(x), id: '', name: window.S88Names.copyName({ scenes: l }, x.name), objects: things(x).map((/** @type {any} */ o) => ({ ...o, id: '' })) }]).pop(); l.splice(a.i + 1, 0, n); return strip(c, a, l); } },
  { ...base, id: 'film.remove', writes: ['film'], label: 'REMOVE SCENE', icon: 'trash', when: (c, a) => !linked(c.s) && has(c, a) && count(c.s, a) > 1, whyNot: (c, a) => !linked(c.s) && has(c, a) ? 'A film keeps one scene at least' : alone(c, a), needs: () => ['film.add', { i: 0 }], tip: 'Take a scene out of the film',
    run: (c, a) => strip(c, a, copy(filmOf(c.s, a).scenes).filter((/** @type {any} */ _, /** @type {number} */ i) => i !== a.i)) },
  { ...base, id: 'film.move', args: { ...base.args, to: 'int' }, writes: ['film'], label: 'MOVE SCENE', icon: 'hand', when: (c, a) => !linked(c.s) && has(c, a) && a.to >= 0 && a.to < count(c.s, a) && a.to !== a.i, whyNot: alone, needs: () => ['film.add', { i: 0 }], tip: 'Move a scene along the film', gen: () => ({ i: 0, to: 1 }),
    run: (c, a) => { const l = copy(filmOf(c.s, a).scenes), [x] = l.splice(a.i, 1); l.splice(a.to, 0, x); return strip(c, a, l); } },
  { ...base, id: 'film.set', args: { ...base.args, set: 'obj' }, writes: ['film', 'scenes', 'sections.*.picture'], label: 'EDIT SCENE', icon: 'pencil', when: (c, a) => has(c, a) && only(a.set, SCENE) && !(linked(c.s) && 'bars' in a.set), whyNot: (c, a) => !has(c, a) ? WHY : linked(c.s) && a.set && 'bars' in a.set ? MUSIC : 'A scene has ' + SCENE.join(', '), tip: 'A scene\'s name, its background (bg), its colour and how many bars it lasts', gen: (c, r) => linked(c.s) ? { i: 0, set: { bg: '#141006' } } : { i: 0, set: { bars: 1 + Math.floor(r() * 8) } },
    run: (c, a) => {
      const { name, ...set } = a.set, n = { ...copy(shotAt(c.s, a)), ...set }, link = linked(c.s);
      if ('bars' in set) {
        n.bars = clamp(Math.round(Number(set.bars) || 1), 1, BARS);
        // Keep every clip and its keys inside the scene when its length shrinks.
        const all = n.bars * 4, least = A.film.LEAST || 1 / 16;
        n.objects = things(n).filter((/** @type {any} */ o) => (Number(o.at) || 0) < all - least + 1e-6).map((/** @type {any} */ o) => {
          const at = Math.max(0, Number(o.at) || 0);
          const len = o.len > 0 ? Math.min(o.len, all - at) : all - at;
          if (o.len > 0 && at + o.len > all) o.len = Math.round(len * 1e4) / 1e4;
          if (o.keys && o.keys.length && A.film.clipKeys) o.keys = A.film.clipKeys(o, o.keys, len);
          return o;
        });
      }
      if (name != null && !link) n.name = String(name).slice(0, 28);
      const ops = Object.keys(set).length || !link ? put(c, a, n) : [];
      return name != null && link ? ops.concat(O.set(['scenes', E.sceneIndex(c.s, c.s.sections[a.i].scene), 'name'], String(name).slice(0, 24))) : ops;
    } },
  { ...base, id: 'film.change', args: { ...base.args, set: 'obj' }, writes: ['film', 'sections.*.entrance'], label: 'HOW IT COMES IN', short: 'CHANGE', noIcon: 'its picture', when: (c, a) => has(c, a) && only(a.set, CHANGE) && wipeSet(a.set.set), whyNot: (c, a) => !has(c, a) ? WHY : only(a.set, CHANGE) ? 'A wipe\'s own settings (set) are numbers and words, by name' : 'A change has ' + CHANGE.join(', '), tip: 'The change a scene comes in with: its kind (mode), the beats it takes, its soft edge, its line (border, bcol), its angle, whether it goes backward (rev), and a glitch wipe\'s own settings (set)', gen: (c, r) => ({ i: 0, set: { mode: r() < 0.5 ? 'CROSSFADE' : 'CUT', beats: 1 + Math.floor(r() * 4) } }),
    run: (c, a) => { const x = shotAt(c.s, a), sec = linked(c.s) && c.s.sections[a.i], n = changed((sec && sec.entrance) || x.trans || plain(a.i).trans, a.set); return sec ? [O.set(['sections', a.i, 'entrance'], n)] : put(c, a, { ...copy(x), trans: n }); } },
  { ...base, id: 'film.own', args: { ...base.args, on: 'bool?' }, writes: ['sections.*.picture'], label: 'THIS TIME ONLY', short: 'ONCE', icon: 'scoreUnlink', when: (c, a) => linked(c.s) && has(c, a), whyNot: c => linked(c.s) ? WHY : 'This is for a film that follows the music', needs: c => c.s.sections.length ? ['film.link', {}] : null, on: (c, a) => linked(c.s) && !!(c.s.sections[a.i] || {}).picture, tip: 'A picture for this section alone, begun from the one its scene has. Again: the scene\'s picture', gen: c => linked(c.s) ? { i: 0 } : null,
    run: (c, a) => { const was = !!c.s.sections[a.i].picture, on = a.on == null ? !was : a.on; return on === was ? [] : [O.set(['sections', a.i, 'picture'], on ? copy(shotAt(c.s, a)) : null)]; } },
  { ...base, id: 'film.layer', args: { ...base.args, layer: 'int', on: 'bool?' }, label: 'SHOW A LAYER', short: 'LAYER', icon: 'layers', when: (c, a) => has(c, a) && a.layer >= 0 && a.layer < LAYERS, whyNot: (c, a) => has(c, a) ? 'A scene has four layers, 0 at the front' : WHY, on: (c, a) => !((((shotAt(c.s, a) || {}).layers || [])[a.layer] || {}).mute), tip: 'Show or hide everything on one of a scene\'s four layers', gen: (c, r) => ({ i: 0, layer: Math.floor(r() * LAYERS) }),
    run: (c, a) => { const n = copy(shotAt(c.s, a)); if (!n.layers || n.layers.length !== LAYERS) n.layers = [0, 1, 2, 3].map(() => ({})); const l = n.layers[a.layer]; l.mute = a.on == null ? !l.mute : !a.on; return put(c, a, n); } },
  // the things in a scene
  { ...base, id: 'film.put', args: { ...base.args, thing: 'obj' }, label: 'ADD TO THE SCENE', short: 'ADD', icon: 'plus', when: (c, a) => has(c, a) && !!a.thing && !!a.thing.kind && things(shotAt(c.s, a)).length < THINGS, whyNot: (c, a) => !has(c, a) ? WHY : a.thing && a.thing.kind ? 'A scene holds ' + THINGS + ' things at most' : 'Say what kind of thing it is', tip: 'Put a thing in a scene, over the others of its layer: words, a photo, a clip, a pattern or a solid (kind), and its settings', gen: () => ({ i: 0, thing: { kind: 'TEXT', name: 'Words', text: 'HELLO', layer: 0 } }),
    run: (c, a) => inScene(c, a, l => {
      const taken = !a.thing.id || shots(c.s, a).some(x => placeOf(x, String(a.thing.id)) >= 0);
      const item = { layer: 0, visible: true, ...copy(a.thing), id: taken ? fresh(shots(c.s, a), 'o')() : a.thing.id };
      const all = beatsOf(c.s, a), least = A.film.LEAST || 1 / 16;
      item.layer = clamp(Math.round(Number(item.layer) || 0), 0, LAYERS - 1);
      if (item.at != null) item.at = Math.round(clamp(Number(item.at) || 0, 0, Math.max(0, all - least)) * 1e4) / 1e4;
      const at = item.at || 0;
      if (item.len != null && item.len > 0) item.len = Math.round(clamp(Number(item.len), least, all - at) * 1e4) / 1e4;
      if (item.keys && item.keys.length && A.film.clipKeys) item.keys = A.film.clipKeys(item, item.keys, item.len > 0 ? item.len : all - at);
      l.push(item);
    }) },
  { ...thing, id: 'film.thingDuplicate', label: 'COPY THING', icon: 'dup', tip: 'Another like it, a little to one side',
    run: (c, a) => inScene(c, a, (l, at) => { const n = copy(l[at]); n.id = fresh(shots(c.s, a), 'o')(); n.name = String(n.name || 'Thing').slice(0, 23) + ' Copy'; for (const q of [n.start, n.end]) if (q && q.w < 90) { q.x = clamp(q.x + 6, 0, 100); q.y = clamp(q.y + 6, 0, 100); } l.splice(at + 1, 0, n); }) },
  { ...thing, id: 'film.thingRemove', label: 'REMOVE THING', icon: 'trash', tip: 'Take a thing out of the scene', run: (c, a) => inScene(c, a, (l, at) => { l.splice(at, 1); }) },
  { ...thing, id: 'film.thingOrder', args: { ...thing.args, dir: 'int' }, label: (c, a) => (a.dir < 0 ? 'BACK' : 'FORWARD'), icon: (c, a) => (a.dir < 0 ? 'down' : 'up'), tip: 'Bring a thing over the others (1), or put it behind them (-1). Past the last of its layer it goes on to the next', gen: (c, r) => { const g = thing.gen(c); return g && { ...g, dir: r() < 0.5 ? 1 : -1 }; },
    run: (c, a) => { const n = copy(shotAt(c.s, a)); return order(n, a.id, a.dir < 0 ? -1 : 1) ? put(c, a, n) : []; } },
  { ...thing, id: 'film.thingShow', args: { ...thing.args, on: 'bool?' }, label: 'SHOW OR HIDE', noIcon: 'an eye', on: (c, a) => { const x = shotAt(c.s, a), o = things(x)[placeOf(x, a.id)]; return !!o && o.visible !== false; }, tip: 'Show a thing, or hide it', run: (c, a) => inScene(c, a, (l, at) => { l[at].visible = a.on == null ? l[at].visible === false : a.on; }) },
  { ...thing, id: 'film.thingSet', args: { ...thing.args, set: 'obj' }, label: 'EDIT THING', noIcon: 'settings', when: (c, a) => hasThing(c, a) && !!a.set && Object.keys(a.set).length > 0 && !('id' in a.set), tip: 'Settings of a thing: where it is at the start and at the end (start, end: x, y, scale, rot, opacity), its color, blend, react, text, speed, fadeIn, fadeOut and the rest of its kind\'s', gen: (c, r) => { const g = thing.gen(c); return g && { ...g, set: { fadeIn: Math.floor(r() * 4) } }; },
    run: (c, a) => inScene(c, a, (l, at) => { l[at] = merged(l[at], a.set); }) },
  { ...thing, id: 'film.thingSwap', args: { ...thing.args, thing: 'obj' }, label: 'CHANGE THING', icon: 'link', when: (c, a) => hasThing(c, a) && !!a.thing && !!a.thing.kind, tip: 'Put another thing in the place of one. Where it stands, its colour and how it comes and goes stay', gen: c => { const g = thing.gen(c); return g && { ...g, thing: { kind: 'RING', name: 'Ring' } }; },
    run: (c, a) => inScene(c, a, (l, at) => { l[at] = swapped(l[at], a.thing); }) },
]);
})();
