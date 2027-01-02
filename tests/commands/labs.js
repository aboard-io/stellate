// The labs' commands (ui/os/app/labs.js, lab-*.js) over the labs' store (ui/os/core/lab-store.js): each lab set up, patched and put
// back with no page; every setting by its name; and whatever a hand does to a lab found again as the commands that make it.
'use strict';
module.exports = (H, assert) => {
  const { M } = H, W = /** @type {any} */ (window), Doc = W.S88Doc, C = W.S88C, S = W.S88LabStore, O = W.S88Ops, T = {};
  const run = async (id, args) => { const r = await C.exec(id, args || {}); await H.tick(2); return r; }, clone = x => JSON.parse(JSON.stringify(x));
  // These two live in MODEL nodes. The rack owns their commands and state.
  const racks = { sextant: 'sextant-harbour-bell', s85: 'stellate-85' };
  const command = (id, act) => racks[id]
    ? W.S88RackLabs[id].known(act) && C.get('rack.inside')
    : C.get(id + '.' + act);
  let seed = 11; const R = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648, pick = l => l[Math.floor(R() * l.length)];
  T['labs: every setting of every lab has a command, a name, a range and a readout, and takes what it says'] = async () => {
    for (const id of S.all()) {
      const lab = S.get(id), s = S.state(id); let n = 0;
      for (const k of lab.keys(s)) {
        const x = lab.setting(s, k);
        if (!x) continue;
        ++n;
        const act = x.names ? 'choose' : 'set', say = id + ' ' + k;
        assert(command(id, act), say);
        const v = S.at(s, x.path);
        assert(x.name && v !== undefined, say);
        const d = racks[id] ? null : C.describe(id + '.' + act, { control: k });
        if (!racks[id]) assert.strictEqual(d.label, x.name);
        if (x.names) {
          assert.strictEqual(new Set(x.names).size, x.names.length, say);
          assert(x.names.length > 1 && x.names.includes(S.nameOf(x, v)), say);
          if (d) assert(d.kind === 'choice' && d.opts.length > 1, say);
          if (d) assert.strictEqual(d.enabled, C.when(id + '.' + act, { control: k, value: S.nameOf(x, v) }), say);
        } else {
          assert(x.lo < x.hi && x.def >= x.lo && x.def <= x.hi, say);
          if (d) assert(d.kind === 'number' && d.min < d.max && typeof d.text === 'string', say);
          else assert.strictEqual(typeof x.show(v), 'string', say);
          assert.strictEqual(S.kept(x, 1e9), x.hi);
          assert.strictEqual(S.kept(x, -1e9), x.lo);
        }
      }
      console.log('     ' + id + ': ' + n + ' settings');
    }
  };
  T['labs: what a hand does to a lab is found again as commands, and they make the same state'] = async () => {
    for (const id of S.all()) {
      const lab = S.get(id); let cur = S.clone(S.state(id)), whole = 0, changed = 0;
      for (let i = 0; i < 60; ++i) {
        let is = S.clone(cur);
        for (let j = 1 + Math.floor(R() * 4); j; --j) {
          const k = pick(lab.keys(is)), x = k && lab.setting(is, k);
          if (!x) continue;
          const value = x.names ? pick(x.names) : x.lo + R() * (x.hi - x.lo);
          // The hand respects the lab's constraints. Shortening a turn removes pins.
          is = S.change(id, is, x.names ? 'choose' : 'set', { control: k, value }).state;
        }
        if (!S.same(cur, is)) ++changed;
        const list = S.acts(id, cur, is);
        let got = cur;
        for (const [act, args] of list) {
          assert(command(id, act), 'no command ' + id + '.' + act);
          if (act === 'put') ++whole;
          const r = S.change(id, got, act, args);
          assert(!r.no, id + '.' + act + ' ' + r.no);
          got = r.state;
        }
        assert(S.same(got, is), id + ' ' + JSON.stringify(list).slice(0, 300)); cur = is;
      }
      assert(changed > 0, id + ' took no hand edits');
      assert(whole < 6, id + ': ' + whole + ' of 60 changes had no command of their own');
    }
  };
  T['labs: a setting goes into the song by its command, in its range, by number or by what it reads, and undo takes it out'] = async () => {
    const st = () => M.song.labs.drone; assert(!M.song.labs); await run('drone.set', { control: 'v1.x', value: 80 }); assert.strictEqual(st().voices[0].x, 80); assert.strictEqual(C.getValue('drone.set', { control: 'v1.x' }), 80);
    H.undo(); assert(!M.song.labs, 'one step'); await run('drone.set', { control: 'space', value: 400 }); assert.strictEqual(st().space, 100);
    await run('drone.choose', { control: 'delay.div', value: '1/4' }); assert.strictEqual(st().delay.div, 9); await run('drone.set', { control: 'delay.time', value: '3 s' }); assert.strictEqual(C.describe('drone.set', { control: 'delay.time' }).text, '3.0 s'); assert.strictEqual(st().delay.div, 0, 'a time by hand is not the song\'s');
    assert.strictEqual(C.exec('drone.set', { control: 'v9.x', value: 1 }), false); assert(/no control/.test(C.whyNot('drone.set', { control: 'v9.x' }))); assert(/choice/.test(C.whyNot('drone.set', { control: 'v1.cube' })));
    assert(!JSON.parse(M.songForEngine()).labs, 'the engine is not sent it'); assert(W.S88SongSpl.build, 'songs are scripts'); const back = W.S88Schema.readSong(clone(M.song)); assert(S.same(back.labs, M.song.labs)); assert(W.S88SongSpl.write(M.song).includes('labs'));
    await run('drone.clear'); assert(!M.song.labs.drone); H.undo(); assert(st());
  };
  T['labs: the drone is played by commands alone: a program, a tuning, lines, effects, LFOs and a move to a stored sound'] = async () => {
    const st = () => S.state('drone'), D = W.S88DroneVoices;
    for (const p of D.PRESETS.slice(0, 6)) { await run('drone.use', { value: p.id }); assert.strictEqual(st().preset, p.id); }
    await run('drone.tuning', { value: 'et12' }); assert.strictEqual(st().tuning, 'et12'); await run('drone.example', { value: 1 }); await run('drone.tie', { from: 'v1', to: 'f3', amt: 40 }); assert.strictEqual(C.getValue('drone.set', { control: 'v1>f3' }), 40);
    await run('drone.connect', { lfo: 2, to: 'v1>f3', amt: -30 }); assert(D.route(st(), 2, 'v1>f3')); await run('drone.untie', { from: 'v1', to: 'f3' }); assert(!D.route(st(), 2, 'v1>f3'), 'its LFO goes with it');
    const n = st().inserts.length; await run('drone.insert', { type: 'MODLAB', v: 2 }); assert.strictEqual(st().inserts.length, n + 1); const x = st().inserts.find(q => q.type === 'MODLAB' && q.gear === 2); await run('drone.set', { control: 'i' + x.id + '.mix', value: 33 }); await run('drone.carry', { k: x.id, v: 3 }); assert(st().inserts.some(q => q.type === 'MODLAB' && q.gear === 3 && q.mix === 33)); H.undo(); await run('drone.remove', { k: x.id }); assert.strictEqual(st().inserts.length, n);
    await run('drone.store', { value: 'A' }); await run('drone.use', { value: D.PRESETS[1].id }); assert(st().stops.A); await run('drone.set', { control: 'travel.time', value: '20 s' }); await run('drone.go', { value: 'A' }); assert.strictEqual(st().travel.to, 'A'); assert.strictEqual(st().travel.secs, 20); await run('drone.hold'); assert(st().travel.hold); await run('drone.stay'); assert(!st().travel);
    assert(!C.can('drone.go', { value: 'C' }) && /Nothing is stored/.test(C.whyNot('drone.go', { value: 'C' }))); assert(!C.can('drone.play') && /browser/.test(C.whyNot('drone.play')));
    await run('drone.peg', { v: 1, hole: 1 }); assert.strictEqual(st().voices[0].shut, 100);
    const t = M.song.tracks.length; if (C.can('drone.keep')) { await run('drone.keep'); assert.strictEqual(M.song.tracks[t].host.id, 'drone'); await run('drone.set', { control: 'drive', value: 61, t }); assert.strictEqual(M.song.tracks[t].host.state.drive, 61); assert.notStrictEqual(st().drive, 61); await run('drone.connect', { lfo: 1, to: 'drive', t }); assert(M.song.tracks[t].host.state.routes.some(r => r.to === 'drive')); }
    assert(!C.can('drone.set', { control: 'drive', value: 1, t: 0 })); assert.deepStrictEqual(W.S88Schema.validate(M.song), []);
  };
  T['labs: the West Distributor is patched by commands, and its rack on a track turns with its knobs, one step of undo for both'] = async () => {
    const st = () => S.state('west'), L = W.S88WestLab, param = (id, name) => { const at = W.S88Racks.rackAt(M.song, L.track()); const g = M.song.micro[at.design].graph; return W.S88Wholes.nodeOf(g, W.S88Wholes.find(g, id)).p[name]; };
    for (const p of Object.keys(W.S88WestDistributorDsp.PRESETS)) { await run('west.use', { value: p }); assert.strictEqual(st().preset, p); }
    await run('west.lead', { from: '2c', to: 'mix4.1' }); assert.strictEqual(L.toName(st().leads.find(l => L.fromName(l) === '2c')), 'mix4.1'); assert.strictEqual(C.exec('west.lead', { from: '5a', to: '1a' }), false); await run('west.resetLeads'); assert(st().leads.every(l => L.toName(l) === L.fromName(l)));
    await run('west.pin', { to: '1b' }); assert.strictEqual(C.getValue('west.set', { control: 'pin1.b' }), st().matrixBias[0][1]); assert(!('power' in st()));
    assert.strictEqual(L.track(), -1); await run('west.set', { control: 'level1', value: '25%' }); await run('west.keep', { t: 2 }); assert.strictEqual(L.track(), 2); assert.strictEqual(param('distributor.level1', 'amt'), 0.25, 'set as the lab is');
    await run('west.set', { control: 'level1', value: 0.6 }); assert.strictEqual(param('distributor.level1', 'amt'), 0.6); H.undo(); assert.strictEqual(param('distributor.level1', 'amt'), 0.25); assert.strictEqual(st().distLevel[0], 0.25);
    await run('west.use', { value: 'tides' }); assert.strictEqual(param('distributor.master', 'v'), 0.68); assert(!C.can('west.stop')); await run('west.play'); assert(W.S88RackPlayer.of('west').on); await run('west.note', { value: 52 }); assert.strictEqual(W.S88RackPlayer.of('west').held.n, 52); await run('west.strike'); await run('west.stop'); assert(!W.S88RackPlayer.of('west').on && !W.S88RackPlayer.of('west').held);
  };
  T['labs: a print is put in the film where the song keeps it: alone, following the music, and a section of its own'] = async () => {
    const F = W.S88App.labFilm, D = W.S88Doc, valid = () => assert.deepStrictEqual(W.S88Schema.validate(M.song), []), ops = o => { D.dispatch(o, { label: 'x' }); valid(); };
    ops([O.set(['film'], { scenes: [{ id: 's1', name: 'ONE', bars: 4, objects: [] }] })]); const l = i => F.shot(i).objects.map(o => o.id);
    ops(F.add(0, { kind: 'CLIP', id: 'a' })); ops(F.add(0, { kind: 'CLIP', id: 'a' })); assert.strictEqual(l(0).length, 2); assert.notStrictEqual(l(0)[1], 'a', 'a name of its own'); assert.strictEqual(F.count(), 1);
    ops([O.set(['film'], null)]); assert.strictEqual(F.count(), M.song.sections.length); ops(F.add(0, { kind: 'CLIP', id: 'b' })); assert.deepStrictEqual(M.song.sections[0].picture.mine.more.map(o => o.id), ['b']); assert(l(0).includes('b'));
    ops([O.set(['sections', 0, 'picture'], { id: 'q', objects: [] })]); ops(F.add(0, { kind: 'CLIP', id: 'c' })); assert.deepStrictEqual(l(0), ['c']); ops(F.change(0, { mode: 'ZOOM' })); assert.strictEqual(M.song.sections[0].entrance.mode, 'ZOOM');
  };
  T['labs: the Visual Lab: a picture, steps put in, moved about, switched off and taken out, what moves them, a scene of the video and back again'] = async () => {
    const st = () => S.state('visualLab'), F = W.S88App.labFilm, types = () => st().thing.fx.map(f => f.type), valid = () => assert.deepStrictEqual(W.S88Schema.validate(M.song), []);
    for (const type of ['SCRATCH', 'TEAR', 'STRIPS']) await run('visualLab.add', { type }); await run('visualLab.add', { type: 'GATE', at: 1 }); assert.deepStrictEqual(types(), ['GATE', 'SCRATCH', 'TEAR', 'STRIPS']);
    await run('visualLab.moves', { control: '3.amount', by: 'track', track: 1, deep: 40 }); await run('visualLab.shift', { step: 3, to: 1 }); assert.deepStrictEqual(types(), ['TEAR', 'GATE', 'SCRATCH', 'STRIPS']); assert.deepStrictEqual(st().thing.fx[0].moves, { amount: { by: 'TRACK', deep: 40, track: 1 } }, 'what moves a step goes with it');
    await run('visualLab.on', { step: 2 }); assert(st().thing.fx[1].off); await run('visualLab.remove', { step: 2 }); assert.deepStrictEqual(types(), ['TEAR', 'SCRATCH', 'STRIPS']); H.undo(); assert.strictEqual(types().length, 4, 'one step of undo');
    await run('visualLab.mark', { step: 3, x: [10, 200], y: [20, 30], tool: 'ink' }); assert.deepStrictEqual(st().thing.fx[2].marks[0].x, [10, 100]); await run('visualLab.strip', { step: 4, kind: 'CLIP', of: 'cat' }); assert.strictEqual(st().thing.fx[3].with.clip, 'cat');
    for (const [id, args] of [['add', { type: 'SMELL' }], ['source', { kind: 'CLIP', of: 'nothing' }], ['mark', { step: 1, x: [1], y: [1] }], ['moves', { control: '1.how', by: 'BEAT' }], ['moves', { control: '1.amount', by: 'MOON' }], ['shift', { step: 1, to: 9 }]]) assert.strictEqual(C.exec('visualLab.' + id, args), false, id);
    // a film of its own gets a new scene; it is made again in its place, and opened from there
    ops0([O.set(['film'], { scenes: [{ id: 's1', name: 'ONE', bars: 4, objects: [{ id: 'o1', kind: 'TEXT', name: 'Words', text: 'HI', layer: 0 }] }] })]);
    await run('visualLab.keep'); valid(); assert.strictEqual(F.count(), 2); const { i, id } = st().home, h = { i, id }; assert.strictEqual(i, 1); assert.deepStrictEqual(F.shot(1).objects[0].fx.map(f => f.type), types());
    await run('visualLab.set', { control: '1.amount', value: 77 }); await run('visualLab.keep'); assert.strictEqual(F.count(), 2); assert.strictEqual(F.shot(1).objects[0].fx[0].amount, 77);
    await run('visualLab.look', { value: 'lamp' }); assert.strictEqual(st().thing.pic, 'lava'); await run('visualLab.open', h); assert.strictEqual(st().thing.fx[0].amount, 77); assert(!C.can('visualLab.open', { i: 0, id: 'o1' }));
    await run('film.fxMove', { i: 1, id: h.id, slot: 0, to: 3 }); assert.strictEqual(F.shot(1).objects[0].fx[3].type, 'TEAR');
    // one that follows the music has its scenes: the picture is put in one, and the words in it stay
    ops0([O.set(['film'], null)]); await run('visualLab.new'); await run('visualLab.keep', { to: 1 }); valid(); assert.strictEqual(F.count(), M.song.sections.length); assert(F.shot(0).objects.some(o => o.id === st().home.id)); H.undo(); assert(!F.shot(0).objects.some(o => /^look/.test(o.id)));
    for (const p of W.S88VisualLab.PRESETS) { await run('visualLab.look', { value: p.id }); assert.strictEqual(types().length, p.steps.length, p.id); assert(p.name && !/^visual-/.test(p.name), p.id); }
    function ops0(o) { Doc.dispatch(o, { label: 'x' }); valid(); }
  };
  // a film alone, of these scenes; or one that follows the music (null)
  const strip = scenes => Doc.dispatch([O.set(['film'], scenes && { linked: false, scenes: scenes.map((objects, i) => ({ id: 's' + (i + 1), name: 'S' + i, bars: 4, bg: '#000000', trans: { mode: 'CUT', beats: 1 }, objects })) })], { label: 'x' });
  T['labs: the Visual Lab writes only over the picture it opened: never over one with the same id in another scene, nor one changed there since'] = async () => {
    const F = W.S88App.labFilm, can = (a = {}) => C.when('visualLab.keep', a), shot1 = more => ({ id: 'shot1', kind: 'CLIP', name: 'Cat', clip: 'cat', layer: 3, ...more }), film = i => S.clone(F.shot(i).objects);
    strip([[shot1()], [shot1({ clip: 'dog' })], [shot1()]]); await run('visualLab.open', { i: 0, id: 'shot1' }); assert(can()); await run('visualLab.add', { type: 'TEAR' });
    // its scene goes to another place, and it is found there; then the picture is taken out
    await run('film.move', { i: 0, to: 2 }); assert.strictEqual(W.S88App.visualLab.home().i, 2); await run('film.thingRemove', { i: 2, id: 'shot1' }); const was = [film(0), film(1), film(2)];
    assert(!can()); assert(/gone from the video/.test(C.whyNot('visualLab.keep'))); assert.strictEqual(C.exec('visualLab.keep'), false); assert.deepStrictEqual([film(0), film(1), film(2)], was, 'nothing else is written over');
    await run('visualLab.keep', { to: 0 }); assert.strictEqual(F.count(), 4); await run('visualLab.keep'); assert.strictEqual(F.count(), 4, 'and that one is its own from now on');
    // changed in the video since: the lab has an older one
    strip([[shot1()]]); await run('visualLab.open', { i: 0, id: 'shot1' }); await run('film.thingSet', { i: 0, id: 'shot1', set: { rate: 2 } }); assert(!can());
    // following the music, every scene has a shot1, and is called by its place
    strip(null); const i = [...Array(F.count()).keys()].find(k => F.shot(k).objects.some(o => o.id === 'shot1' && ['CLIP', 'PHOTO', 'PATTERN'].includes(o.kind))); assert(i != null);
    await run('visualLab.open', { i, id: 'shot1' }); await run('visualLab.add', { type: 'TEAR' }); const all = () => [...Array(F.count()).keys()].map(film), before = all(); await run('visualLab.keep'); const after = all();
    after.forEach((l, k) => l.forEach((o, n) => { if (k !== i || o.id !== 'shot1') assert.deepStrictEqual(o, before[k][n]); else assert.strictEqual(o.fx.at(-1).type, 'TEAR'); })); assert(can(), 'found again');
    await run('film.thingRemove', { i, id: 'shot1' }); assert(!can()); await run('visualLab.new'); assert(!can(), 'which scene has to be said'); assert(can({ to: 1 }));
  };
  T['labs: the Visual Lab gives a picture back as it got it, of every kind, with all that the video reads in it; and one with a step more differs in that step alone'] = async () => {
    const F = W.S88App.labFilm, look = { clipLook: 'DUOTONE', fold: true, color: '#ff8800', grade: { light: 20, hue: -30 } }, place = { layer: 2, visible: true, blend: 'SCREEN', react: 'SCALE', fadeIn: 1, fadeOut: 2, wipeIn: 'LEFT', ease: 'EASE IN', at: 1, len: 3, keys: [{ at: 1, scale: 120 }], start: { x: 40, w: 60 }, end: { x: 60, rot: 9 }, patch: [{ track: 0, signal: 'FALL', port: 'SCALE', amount: 20 }] };
    const kinds = [{ kind: 'CLIP', clip: 'cat', ...look, from: .2, to: 1.5, rate: 2, rev: true, loop: 'PING', fit: 8, skip: .3, skipB: 4 }, { kind: 'CLIP', clip: 'cat', tapePrint: 'data:image/jpeg;base64,AAAA', loopBars: 2, ...look }, { kind: 'CLIP', clip: 'cat', clipFps: 24, clipRev: true, clipPing: true, clipBeat: true }, { kind: 'PHOTO', photo: 'the-moon.png', ...look },
      { kind: 'PATTERN', gen: 'PLASMA', speed: 90, color: '#22ff88', grade: { warm: 40 }, seed: 7, note: 60, k: [1, 2, 3], pixGen: 'x', style: 'WIRE' }, { kind: 'MOVING', pic: 'lava', palette: 'VAPOR', speed: 10, slant: 20, bend: 30, along: 40, px: 50, py: 60, moves: { slant: { by: 'BEAT', deep: 30 } }, grade: { fade: 9 } }, { kind: 'SCENE', scene: 's1', grade: { fade: 9 } }];
    // (steps that do not say everything: what is left out is what the video takes, not what a new step has)
    const fx = [{ type: 'TEAR' }, { type: 'CHROMA', amount: 30 }, { type: 'MIRROR', amount: 20, drive: 'RISE', off: true }, { type: 'STRIPS', amount: 40, with: { kind: 'PHOTO', photo: 'the-moon.png', ...look } }];
    for (const t of kinds) for (const o of [{ id: 'a', name: 'A', ...place, ...t, fx }, { id: 'a', name: 'A', ...t }]) {
      const say = o.kind + (o.tapePrint ? ' printed' : '') + (o.keys ? '' : ' bare'); strip([[], [o]]); const was = S.clone(F.shot(1).objects[0]);
      await run('visualLab.open', { i: 1, id: 'a' }); await run('visualLab.keep'); assert.deepStrictEqual(F.shot(1).objects[0], was, say);
      await run('visualLab.add', { type: 'GATE' }); await run('visualLab.keep'); const is = F.shot(1).objects[0]; assert.strictEqual(is.fx.length, (was.fx || []).length + 1);
      for (const k of Object.keys(was)) if (k !== 'fx') assert.deepStrictEqual(is[k], was[k], say + ': ' + k);
      for (const k of Object.keys(is)) if (!(k in was) && k !== 'fx') assert(k === 'rate' && [1, 2].includes(is[k]), say + ': ' + k + ' came');
      (was.fx || []).forEach((f, n) => { const g = is.fx[n], d = { amount: 50, a: 50, b: 50, seed: 1, drive: 'HELD' }; for (const k of new Set([...Object.keys(f), ...Object.keys(g)])) if (k !== 'set' && !(k === 'with' && f.with)) assert.deepStrictEqual(g[k], f[k] ?? d[k], say + ', ' + f.type + ': ' + k); if (f.with) for (const k of Object.keys(f.with)) assert.deepStrictEqual(g.with[k], f.with[k], k); });
    }
  };
  T['labs: the Visual Lab opens with marks from a file that are not whole: places stay in pairs, 0 to 100, and what is no place is left out'] = async () => {
    const read = marks => S.get('visualLab').read({ thing: { kind: 'CLIP', clip: 'cat', fx: [{ type: 'SCRATCH', marks }] } }).thing.fx[0].marks, m = (x, y) => ({ tool: 'INK', wide: 2, at: 0, x, y });
    assert.deepStrictEqual(read([m([10, null, 30, 400], [1, 2, '3', -4]), m('abc', [1]), m({ a: 1 }, 5), null, m([1], []), m([NaN, 7], [1, 8])]).map(q => [q.x, q.y]), [[[10, 100], [1, 0]], [[7], [8]]]); assert.strictEqual(read('abc'), undefined);
  };
  T['labs: New School is patched by commands: six cables at most, each with a track, a signal and a socket that are there'] = async () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '../../ui/spl/examples/new-school.spl'), 'utf8'), r = await W.S88Spl.run(src, W.S88App.splHost); assert(r.ok, r.error); await H.tick(2);
    const patch = () => M.song.film.scenes[0].objects[0].patch, plug = a => C.exec('newSchool.plug', { i: 0, id: 'ring', track: 0, signal: 'gate', port: 'scan', ...a }); assert.deepStrictEqual(patch().map(c => [c.track, c.signal, c.port, c.amount]), [[1, 'PITCH', 'SCALE', 80], [0, 'FALL', 'GLOW', 65], [1, 'LFO', 'TURN', -25]]);
    for (const bad of [{ track: 99 }, { signal: 'SMELL' }, { port: 'RATE' }, { id: 'none' }, { i: 7 }]) assert.strictEqual(plug(bad), false, JSON.stringify(bad)); for (let k = 0; k < 3; ++k) plug({ id: 0 }); assert.strictEqual(patch().length, 6); assert.strictEqual(plug({}), false); assert.deepStrictEqual(W.S88Schema.validate(M.song), []);
    await run('newSchool.unplug', { i: 0, id: 'ring', k: 0 }); assert.strictEqual(patch()[0].signal, 'FALL'); await run('newSchool.unplug', { i: 0, id: 'ring' }); assert.strictEqual(patch().length, 0); H.undo(); assert.strictEqual(patch().length, 5);
  };
  T['labs: the Synthbook: every page opens, its rack goes on a track with its tune, and it goes round its riff while it is on'] = async () => {
    const st = () => S.state('synthbook'), B = W.S88SynthbookLab, P = W.S88RackPlayer.of('synthbook'), pat = () => { const t = M.song.tracks[B.track()]; return t.patterns[t.cur]; };
    for (const p of B.PAGES) { await run('synthbook.open', { value: p.title }); assert.strictEqual(st().page, p.id); Doc.undo(); await run('synthbook.open', { value: p.num }); await run('synthbook.keep', { t: 1 }); assert.strictEqual(B.track(), 1, p.id + ' is on its track'); }
    assert.deepStrictEqual(W.S88Schema.validate(M.song), []); await run('synthbook.open', { value: 'boom' }); await run('synthbook.set', { control: 'bd.2', value: 1 }); await run('synthbook.keep', { riff: true }); assert(pat().notes.some(n => n.s === 1)); assert.strictEqual(pat().len, 16);
    await run('synthbook.reset'); assert.strictEqual(C.getValue('synthbook.set', { control: 'bd.2' }), 0); await run('synthbook.open', { value: 'ensemble' }); assert.strictEqual(C.exec('synthbook.set', { control: 'bd.2', value: 1 }), false, 'a control of another page');
    await run('synthbook.play'); assert(P.on && P.step === 0 && P.held); await run('synthbook.note', { value: 40 }); assert.strictEqual(P.held.n, 40); await run('synthbook.stop'); assert(!P.on && !P.held);
  };
  T['labs: the two benches: decks mixed to a take that the film can have, and strings plucked, with their notes on a track'] = async () => {
    const B = W.S88LabBenches, Takes = W.S88LabTakes, peak = d => d.reduce((m, v) => Math.max(m, Math.abs(v)), 0), st = id => S.state(id), pat = t => { const q = M.song.tracks[t]; return q.patterns[q.cur]; }, n0 = Takes.list.length;
    const all = B.mix(st('radiophonic')); assert.strictEqual(all.no, ''); assert(peak(all.data) > 0.2 && peak(all.data) <= 1); assert(!C.can('radiophonic.play') && /browser/.test(C.whyNot('radiophonic.play')));
    await run('radiophonic.set', { control: '1.speed', value: 2 }); await run('radiophonic.set', { control: '1.copies', value: 3 }); assert.strictEqual(B.mix(st('radiophonic'), 0).data.length, 48000 * 3); await run('radiophonic.set', { control: '1.in', value: 60 }); await run('radiophonic.set', { control: '1.out', value: 40 }); assert(!C.can('radiophonic.keep')); await run('radiophonic.set', { control: '1.out', value: '100%' });
    await run('radiophonic.keep', { name: 'Lift' }); const take = Takes.list[n0]; assert(/Lift/.test(take.name)); await run('radiophonic.choose', { control: '3.source', value: take.name }); assert.strictEqual(B.sound(st('radiophonic').decks[2].source).data, take.data); Takes.list.length = n0; assert.strictEqual(B.mix(st('radiophonic'), 2).no, '', 'a take that is gone');
    await run('chordHarp.choose', { control: 'chord', value: 'g7' }); await run('chordHarp.sweep', { from: 5, to: 1 }); await run('chordHarp.pluck', { value: 16 }); assert.deepStrictEqual(st('chordHarp').take, [67, 65, 62, 59, 55, 101]); assert.strictEqual(C.exec('chordHarp.pluck', { value: 17 }), false);
    await run('chordHarp.keep', { t: 1 }); assert.deepStrictEqual(pat(1).notes.map(n => [n.s, n.n]), [67, 65, 62, 59, 55, 101].map((k, i) => [i, k])); for (let i = 0; i < 5; ++i) await run('chordHarp.sweep', { from: 1, to: 16 }); assert.strictEqual(st('chordHarp').take.length, 64); await run('chordHarp.choose', { control: 'grid', value: 'EIGHTHS' }); assert.strictEqual(st('chordHarp').take.length, 32); await run('chordHarp.erase'); assert(!C.can('chordHarp.keep'));
    assert.deepStrictEqual(W.S88Schema.validate(M.song), []);
  };
  T['labs: Life Lab: a rule, a first picture, its cells and the next pictures are commands, and what is kept plays the same in a pattern'] = async () => {
    const P = W.S88LifePlay, st = () => S.state('life'), pat = t => { const q = M.song.tracks[t]; return q.patterns[q.cur]; }, sounds = l => l.map(n => [n.s, n.n, n.l]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    await run('life.rule', { value: 'highlife' }); assert.strictEqual(st().life.rule, 'B36/S23'); assert.strictEqual(C.exec('life.rule', { value: 'NOT A RULE' }), false); await run('life.rule', { value: 'B3/S23' }); await run('life.shape', { value: 'EMPTY' }); assert.strictEqual(P.notes(st(), 0).length, 0);
    for (const [step, row] of [[3, 2], [4, 2], [5, 2]]) await run('life.cell', { step, row }); assert.deepStrictEqual(st().life.cells, [258, 259, 260]); assert.deepStrictEqual(sounds(P.notes(st(), 0)).map(n => [n[0], n[2]]), [[2, 3]], 'three side by side are one note'); assert.strictEqual(C.exec('life.cell', { step: 17, row: 1 }), false);
    await run('life.grow'); assert.strictEqual(st().gen, 1); assert.strictEqual(P.notes(st(), 1).length, 3, 'a blinker stands up'); await run('life.keep', { t: 1, as: 'NOTES' }); assert.deepStrictEqual(sounds(pat(1).notes), sounds(P.notes(st(), 1)));
    await run('life.keep', { t: 1 }); const u = pat(1).subs[0]; assert.strictEqual(u.type, 'LIFE'); assert.deepStrictEqual(sounds(W.S88SubLife.notesOf(M.song, false, u, 1)), sounds(P.notes(st(), 1)), 'the SUB is what was heard'); H.undo(); assert.strictEqual((pat(1).subs || []).length, 0);
    await run('life.play', { t: 1 }); assert(P.on); await run('life.grow'); assert.strictEqual(P.gen(), 2, 'it goes on from there'); await run('life.stop'); assert(!P.on); assert(!C.can('life.stop')); await run('life.set', { control: 'seed', value: 9 }); assert.strictEqual(st().life.cells, null); assert.strictEqual(st().gen, 0); assert.deepStrictEqual(W.S88Schema.validate(M.song), []);
  };
  T['labs: each lab\'s SPL example runs, leaves a song that holds together, and changes the lab it is about'] = async () => {
    const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '../../ui/spl');
    const songs = { frogs: 'low-water', tide: 'low-water', proof: 'to-be-shown', purl: 'to-be-shown' };
    const files = new Map();
    for (const id of S.all()) {
      const slug = id === 'builder' ? 'machine-builder' :
        id === 'drone' ? 'drone-lab' : id.replace(/[A-Z]/g, q => '-' + q.toLowerCase());
      const file = racks[id] ? 'racks/' + racks[id] : songs[id] ? 'songs/' + songs[id] : 'examples/' + slug;
      if (!files.has(file)) files.set(file, []);
      files.get(file).push(id);
    }
    for (const [file, ids] of files) {
      await C.exec('song.init', {}, { confirmed: true });
      const src = fs.readFileSync(path.join(dir, file + '.spl'), 'utf8');
      const r = await W.S88Spl.run(src, W.S88App.splHost);
      assert(r.ok, file + ' ' + r.line + ': ' + r.error);
      assert.deepStrictEqual(W.S88Schema.validate(M.song), [], file);
      for (const id of ids) {
        let state = S.state(id);
        if (racks[id]) {
          const unit = id === 's85' ? 'eightyfive' : id;
          const node = M.song.micro.flatMap(m => m.graph.nodes).find(n => n.unit === unit);
          assert(node, file);
          state = W.S88RackLabs[id].state({ node });
        }
        assert(!S.same(S.get(id).fresh(), state), id + ' is as it was');
      }
    }
  };
  T['labs: the STELLATE 85\'s page puts its whole piece in the song, and its four tracks'] = async () => {
    const D = W.S88S85, was = clone(M.song), n = was.tracks.length;
    assert(!C.can('s85.put', {}) && /holds no piece/.test(C.whyNot('s85.put', {})));
    const p = D.blank(); p.name = 'ONE KICK'; p.bpm = 99; p.pats[0].notes[3] = [{ s: 0, n: 0, l: 1 }];
    await run('s85.put', { piece: p }); assert.deepStrictEqual(M.song.s85, D.clean(p)); assert.strictEqual(await run('s85.put', { piece: p }), true, 'the same piece is no edit');
    const turn = bpm => C.exec('s85.put', { piece: { ...clone(p), bpm } }, { merge: 'S85 tempo' }); turn(100); turn(110); assert.strictEqual(M.song.s85.bpm, 110);
    H.undo(); assert.strictEqual(M.song.s85.bpm, 99, 'one drag is one step'); H.undo(); assert.deepStrictEqual(clone(M.song), was);
    await run('s85.put', { piece: p }); assert(/1 patterns/.test(C.whyNot('s85.put', { tracks: true, pattern: 4 }))); assert(/list of patterns/.test(C.whyNot('s85.put', { piece: {} })));
    const k = M.song.tracks.length;
    await run('s85.put', { tracks: true }); assert.strictEqual(M.song.tracks.length, k + 4); assert.strictEqual(M.song.tracks[k + 3].patterns[0].notes.length, 1); assert.deepStrictEqual(W.S88Schema.validate(M.song), []); H.undo(); assert.strictEqual(M.song.tracks.length, k);
    for (let i = k; i < M.MAX_TRACKS; ++i) C.exec('track.add', {}); assert(/four free tracks/.test(C.whyNot('s85.put', { tracks: true }))); assert(n > 0);
  };
  return T;
};
