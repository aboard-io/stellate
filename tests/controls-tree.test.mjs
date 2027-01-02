// One tree for every instrument and every surface (docs/CONTROLS.md, section 6): each kind of track, each model and each rack,
// kit and studio a track can hold. Every knob has a short name of its own, a short value, a reach and one step of undo, and
// an instrument's own knobs come first. Every name a surface can show has its words in the catalog.
//   node tests/controls-tree.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { clone, C, Doc, Hosts, M, init, mountRack, root } from './hosts-kit.mjs';
import { source } from '../tools/tree_words.mjs';

const { S88Menu: Menu, S88ControlSurface: S, S88L10n: L, S88State: { U }, S88Schema: Schema } = window;
const catalog = JSON.parse(readFileSync(new URL('plugins/catalog.json', root), 'utf8')).plugins;
const presets = name => JSON.parse(readFileSync(new URL('ui/presets/' + name + '.json', root), 'utf8'));
const patches = new Map(presets('patches').map(x => [x.name, x.patch])), kits = new Map(presets('kits').map(x => [x.name, x]));

/** an empty song with the track in front changed by FN */
async function song(fn, t = 1) {
  await init(3); const s = clone(M.song); fn?.(s.tracks[t], s); Doc.load(s);
  assert.deepEqual([...Schema.validate(M.song)], []);
  C.exec('controls.use', S.LAYOUTS.move); C.exec('controls.track', { t }); C.exec('controls.open', { path: S.HOME });
}
/** every page of a place, for a surface of N knobs */
function pages(path, knobs, pads = 0) {
  const first = Menu.controls(path, { knobs, pads }), out = [first];
  for (let page = 1; page < first.pages; ++page) out.push(Menu.controls(path, { knobs, pads, page }));
  return out;
}
/** what holds of anything on a surface */
function fits(path, knobs, pads = 0) {
  for (const p of pages(path, knobs, pads)) {
    const had = new Set();
    for (const c of [...p.knobs, ...p.pads]) {
      const at = path + ' page ' + p.page + ', ' + c.path;
      assert.ok(c.short && c.short.length <= 8 && !had.has(c.short.toLowerCase()), at + ': short name ' + c.short); had.add(c.short.toLowerCase());
      assert.ok(c.label && typeof c.text === 'string' && c.text.length <= 10, at + ': text ' + c.text);
      if (c.control === 'turned') { assert.ok((c.min < c.max || !c.enabled) && c.step > 0, at + ': ' + [c.min, c.max, c.step]); }
      if (c.control === 'chosen') assert.ok(c.choices.length > 1, at);
      if (!c.enabled) assert.ok(c.why, at + ' does not say why');
      // (its path is its own: asked for by it, the same thing comes back)
      const same = Menu.at(c.path, p.at); assert.deepEqual([same?.command, same?.args, same?.song], [c.command, c.args, c.song], at);
      const place = p.knobs.includes(c) ? S.placeOf(c) : 0; assert.ok(place >= 0 && place <= 1, at + ': place ' + place);
    }
    for (const c of p.pads) assert.ok(!c.wants || c.control !== 'pressed', path + ': a pad that must be told more, ' + c.path);
  }
}
/** every knob at Track > Sound turned and undone: one step back, and the song is as it was */
function undone(what, most = 99) {
  const was = JSON.stringify(M.song), n = Math.min(most, S.view().pages); let count = 0;
  C.exec('controls.open', { path: S.HOME });
  for (let page = 0; page < n; ++page) {
    for (const k of S.view().knobs) {
      if (!k || !k.enabled) continue;
      const by = k.at > 0.5 ? -5 : 5, at = what + ': ' + k.path;
      C.exec('controls.touch', { k: k.k, on: true }); C.exec('controls.turn', { k: k.k, by }); C.exec('controls.turn', { k: k.k, by }); C.exec('controls.touch', { k: k.k, on: false });
      assert.equal(Doc.errors.length, 0, at + ': ' + Doc.errors.join());
      if (/> (Travel to|Store as)$/.test(k.path) && JSON.stringify(M.song) === was) continue; // (the drone keeps no state to go to yet)
      assert.notEqual(JSON.stringify(M.song), was, at + ' does not turn');
      C.exec('edit.undo'); assert.equal(JSON.stringify(M.song), was, at + ': one undo does not bring it back'); ++count;
    }
    C.exec('controls.page', { by: 1 });
  }
  assert.ok(count > 4, what + ': ' + count + ' knobs');
}
/** an instrument's knobs are the first of the page */
function first(t, what) {
  const own = Hosts.params(M.song, t); assert.ok(own.length, what + ' has knobs');
  const face = Hosts.main(M.song, t), live = own.filter(p => p.slot >= 0), shown = pages(S.HOME, 8).slice(0, 2).flatMap(p => p.knobs);
  assert.equal(shown[0].command, 'track.knob', what);
  // (a face's knob stands for what it moves, so the one behind it is not shown again)
  const keys = new Set(shown.map(k => k.args?.key)), slots = new Set(own.filter(p => keys.has(p.key)).map(p => p.slot));
  assert.deepEqual(live.filter(p => !slots.has(p.slot)).map(p => p.name).slice(0, Math.max(0, 16 - live.length)), [], what + ': on the first two pages');
  assert.deepEqual(shown.slice(0, face.length).map(k => k.name), face.map(p => p.name), what);
}

test('every kind of track: every place it has, at each layout', async () => {
  for (const mode of [0, 1, 3, 4]) { // (2 is an old song's 1)
    await song((tr, s) => { if (mode === 3) { const d = s.tracks.find(q => q.mode === 3) || M.newTrack(3); Object.assign(tr, clone(d)); } else tr.mode = mode; });
    assert.equal(M.song.tracks[1].mode, mode);
    for (const p of Menu.whole().places) for (const [knobs, pads] of [[8, 32], [4, 0], [1, 0]]) if (knobs > 1 || p.path.startsWith('Track')) fits(p.path, knobs, pads);
    if (mode !== 4) undone('mode ' + mode, 3);
  }
});

test('every model: its own knobs first, and each comes back', async () => {
  for (const [type, kind] of Object.entries(M.KINDS)) for (const wave of kind.models.keys()) {
    await song(tr => { tr.mode = 0; tr.patch = M.patch({ ...tr.patch }); Object.assign(tr.patch.ops[0], { type, wave }); delete tr.patch.rack; });
    fits(S.HOME, 8); fits(S.HOME, 4);
    const fields = M.kindFields(M.song.tracks[1].patch.ops[0]).map(f => window.S88Settings.nice(f[1])), own = Menu.controls(S.HOME, { knobs: 8 }).knobs.map(k => k.name);
    const turned = fields.filter(f => own.includes(f)); assert.ok(turned.length || !fields.some((_, i) => i > 1), type + ' ' + wave + ': ' + own);
    if (turned.length) assert.ok(turned.includes(own[0]), type + ' ' + wave + ' starts with ' + own[0] + ', not ' + fields);
    if (wave === 0) undone(type, 1);
  }
});

test('every rack, kit, model and studio of the plug-ins', async () => {
  for (const e of catalog) {
    if (e.kind === 'rack') for (const id of e.racks) { await song(); await mountRack(id, 1); fits(S.HOME, 8); fits(S.HOME, 4); first(1, id); undone(id, 3); }
    else if (e.kind === 'drums') { await song((tr, s) => Object.assign(tr, clone(s.tracks.find(q => q.mode === 3) || tr), { mode: 3, kit: clone(kits.get(e.kits[0][1]).kit) })); assert.ok(Hosts.at(M.song, 1), e.id); fits(S.HOME, 8); undone(e.id, 3); }
    else if (e.kind === 'model') for (const q of e.presets) { await song(tr => { tr.patch = clone(patches.get(q.from)); }); fits(S.HOME, 8); }
    else if (e.kind === 'effect') {
      // The grid holds every Lab, so each of them has its pages here.
      for (const type of e.insert === 'GRID' ? Object.keys(M.LABS) : [e.insert]) {
        assert.ok(M.INS_COST[type], e.id + ' ' + type);
        await song(tr => { tr.inserts = [M.insert({ type })]; });
        fits('Track > Effect 1', 8);
      }
    }
  }
  for (const d of Hosts.defs().filter(q => q.params)) { await song(); assert.ok(Doc.dispatch(Hosts.mountOps(M.song, 1, d.id), { label: 'STUDIO' }), d.id); fits(S.HOME, 8); if (Hosts.params(M.song, 1).length) { first(1, d.id); undone(d.id, 2); } }
});

test('Silverfish: the knobs played most are the first page, and read as what they do', async () => {
  await song(); await mountRack('silverfish', 1);
  const v = S.view(); assert.deepEqual(v.knobs.map(k => k.name), ['Cutoff', 'Reso', 'Env', 'Decay', 'Accent', 'Tune', 'Wave', 'Drive']);
  assert.match(v.knobs[0].text, /Hz$/); assert.match(v.knobs[3].text, / m?s$/); assert.match(v.knobs[5].text, / st$/);
  S.send({ type: 'nav', to: 'next' }); assert.deepEqual(S.view().knobs.slice(0, 3).map(k => k.name), ['Wild', 'Sweep', 'Volume']);
  // four knobs are the same order, cut in two
  C.exec('controls.use', S.LAYOUTS.four); assert.deepEqual(S.view().knobs.map(k => k.name), ['Cutoff', 'Reso', 'Env', 'Decay']);
  C.exec('controls.use', S.LAYOUTS.one); assert.deepEqual(S.view().knobs.map(k => k.name), ['Cutoff']);
});

test('every name has its words, and the words are the tree as it is now', async () => {
  await song();
  const text = readFileSync(new URL('ui/locales/en/tree.ftl', root), 'utf8');
  assert.ok(text === source(window), 'ui/locales/en/tree.ftl is old: node tools/tree_words.mjs, then node tools/l10n-build.mjs');
  assert.ok(Menu.whole().places.every(p => !p.name || L.has(Menu.slug(p.name))));
  // in another language the words and list choices change, while addresses and values do not
  const was = S.view(), filterEn = Menu.at('Track > Sound > Filter > Filter');
  L.setLang('en-XA', false);
  try {
    const now = S.view(), filterXa = Menu.at('Track > Sound > Filter > Filter');
    assert.equal(now.path, was.path); assert.deepEqual(now.knobs.map(k => k.path), was.knobs.map(k => k.path));
    assert.notEqual(now.title, was.title); assert.ok(now.knobs.every(k => k.short.length <= 8));
    assert.notEqual(filterXa.choices[0], filterEn.choices[0]);
    assert.notEqual(filterXa.text, filterEn.text);
  } finally { L.setLang('en', false); }
  assert.deepEqual([...L.missing], []);
});

test('action pads are safe, runnable, and plain phrases; Type/Kind knobs stay put', async () => {
  await song();
  const trackPads = Menu.controls('Track', { knobs: 8, pads: 32, press: true }).pads;
  assert.deepEqual(trackPads.map(p => p.name), ['Add free track', 'Keep what I just played', 'Freeze track',
    'Unfreeze track', 'Bounce in place', 'Hand', 'Add track', 'Duplicate track', 'Lock', 'Round the head', 'Keep it still']);
  for (const p of Menu.whole().places) {
    const c = Menu.controls(p.path, { knobs: 8, pads: 64, press: true });
    for (const pad of c.pads) {
      const spec = C.get(pad.command);
      assert.ok(!pad.wants?.length, p.path + ': missing args on pad ' + pad.command);
      assert.ok(!spec.confirm && !spec.prompt && !spec.screen, p.path + ': non-pad action ' + pad.command);
    }
  }
  // changing Layer Kind or Effect Type does not move the selector knob under the hand
  const kindIdx = type => {
    const s = clone(M.song); s.tracks[1].patch.ops[0].type = type; Doc.load(s);
    return Menu.controls('Track > Sound > Layer', { knobs: 8, at: { track: 1, op: 0 } }).knobs.findIndex(k => k.name === 'Kind');
  };
  assert.equal(kindIdx('FM'), kindIdx('VOICE')); assert.equal(kindIdx('FM'), kindIdx('PIANO'));
  const fxIdx = type => {
    const s = clone(M.song); s.tracks[1].inserts = [M.insert({ type })]; Doc.load(s);
    return Menu.controls('Track > Effect 1', { knobs: 8, at: { track: 1 } }).knobs.findIndex(k => k.name === 'Type');
  };
  assert.equal(fxIdx('OFF'), fxIdx('FILTER')); assert.equal(fxIdx('OFF'), fxIdx('COMPRESSOR'));
});
