// The one graph of what STELLATE can do (docs/GRAPH.md): no page writes the song round the commands, but the few in
// tools/graph_exceptions.json, each with its reason; the graph can be read whole with no screen; it is written out as it is
// now; and the Studio loads every package that holds a part of it.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { loadList } from '../tools/os_files.mjs';
import { ACTS, writes } from '../tools/graph_check.mjs';
import { boot } from './headless.js';
const at = (/** @type {string} */ f) => new URL('../' + f, import.meta.url), json = (/** @type {string} */ f) => JSON.parse(readFileSync(at(f), 'utf8'));
const H = boot(); await H.ready;
const { S88C: C, S88Doc: Doc, S88: M } = globalThis.window;
const ok = (/** @type {string} */ s) => console.log('ok   ' + s);

{ // every write, against the exceptions: how many each file may have, and why
  const allowed = json('tools/graph_exceptions.json'), found = {}; for (const w of writes()) (found[w.file] ??= []).push(w);
  const over = Object.entries(found).filter(([f, l]) => l.length > (allowed[f]?.writes || 0)).map(([f, l]) => f + ' (' + (allowed[f]?.writes || 0) + ' allowed): ' + l.map(w => 'line ' + w.line).join(', '));
  assert.deepEqual(over, [], 'the song written without a command: give the act a command in ui/os/app, or send the ops with A.editBy');
  const old = Object.entries(allowed).filter(([f, x]) => (found[f] || []).length < x.writes).map(([f, x]) => f + ': ' + (found[f] || []).length + ' now, ' + x.writes + ' allowed');
  assert.deepEqual(old, [], 'tools/graph_exceptions.json allows more than there is: lower it');
  for (const [f, x] of Object.entries(allowed)) assert.ok(x.why && x.why.length > 20, f + ' says why');
  ok('no page writes the song without a command, but ' + Object.values(allowed).reduce((n, x) => n + x.writes, 0) + ' places in ' + Object.keys(allowed).length + ' files that say why');
}
{ // what the pages still do to the machine without a command: it may only get less
  /** @type {Record<string, number>} */ const allowed = json('tools/graph_acts.json');
  /** @type {Record<string, ReturnType<typeof writes>>} */ const found = {}; for (const w of writes(ACTS)) (found[w.file] ??= []).push(w);
  const over = Object.entries(found).filter(([f, l]) => l.length > (allowed[f] || 0)).map(([f, l]) => f + ' (' + (allowed[f] || 0) + ' allowed): ' + l.map(w => 'line ' + w.line + ' ' + w.kind).join(', '));
  assert.deepEqual(over, [], 'a page sounds, plays, saves or works out a change by itself: give it a command in ui/os/app');
  const less = Object.entries(allowed).filter(([f, n]) => (found[f] || []).length < n).map(([f]) => f);
  assert.deepEqual(less, [], 'there is less than tools/graph_acts.json allows: node tools/graph_check.mjs --acts --write');
  ok('the pages do ' + Object.values(found).flat().length + ' things to the machine without a command, in ' + Object.keys(found).length + ' files, and no more');
}
{ // read whole, with no screen
  const g = C.graph(), TYPES = /^(int|num|bool|str|fn|obj|list|null|any)(\|(int|num|bool|str|fn|obj|list|null|any))*$/, bad = [];
  assert.equal(g.length, C.all().length); JSON.stringify(g);
  for (const x of g) {
    if (!x.label && !x.tip) bad.push(x.id + ' has no words');
    if (x.enabled === false && !x.why && !x.example) bad.push(x.id + ' cannot run now and does not say why');
    if (x.screen !== undefined && !(x.screen.length > 10)) bad.push(x.id + ' needs a screen and does not say why');
    for (const a of x.args) { if (!TYPES.test(a.type)) bad.push(x.id + '.' + a.name + ': ' + a.type); if (a.min != null && a.max != null && a.min > a.max && a.of == null) bad.push(x.id + '.' + a.name + ': ' + a.min + ' to ' + a.max); }
  }
  assert.deepEqual(bad, []);
  const vol = C.info('track.level', { t: 0 }); assert.ok(vol.args.find(a => a.name === 'value').max === 100 && vol.writes[0].startsWith('tracks.'), 'a level tells its range and what it writes');
  assert.equal(C.graph({ family: 'clip' }).every(x => x.id.startsWith('clip.')), true); assert.ok(C.graph({ match: 'metronome' }).some(x => x.id === 'transport.metro'));
  ok('the graph read whole with no screen: ' + g.length + ' commands, ' + g.reduce((n, x) => n + x.args.length, 0) + ' arguments');
}
{ // written out
  const r = spawnSync(process.execPath, ['tools/spl_commands.mjs', '--check'], { cwd: at('.'), encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
  ok('ui/spl/commands.json is the graph as it is now');
}
{ // the Studio's list of files is the packages', in their order
  const man = json('ui/os/packages.json'), page = json('ui/page.json');
  assert.match(readFileSync(at('ui/index.html'), 'utf8'), /S88Later\.list\(man, page\.files\)/);
  const loader = (await import('../ui/later.js')).default;
  const list = loader.list(man, page.files);
  const scripts = list.filter(f => f.startsWith('os/'));
  assert.ok(scripts.length && scripts.includes('os/doc/store.js'));
  assert.deepEqual(list, loadList.concat(page.files));
  ok('the Studio loads the commands as packages.json lists them');
}
{ // the clips of an audio track, by command
  C.exec('track.add', { mode: 4 }); const t = M.song.tracks.length - 1, clips = () => M.song.tracks[t].clips; assert.equal(M.song.tracks[t].mode, 4);
  M.takes = [{ id: 9001, kind: 'AUDIO', rate: 48000, frames: 480000 }];
  C.exec('clip.add', { clip: { media: 9001, at: 0 } }); C.exec('clip.split', { at: 8 }); assert.equal(clips().length, 2);
  C.exec('clip.move', { k: 1, at: 32 }); assert.equal(clips()[1].at, 32); C.exec('clip.set', { k: 0, set: { gain: 99 } }); assert.equal(clips()[0].gain, 24, 'kept in its range');
  const was = clips()[0]; C.exec('clip.trim', { k: 0, end: 2, was }, { merge: 'd' }); C.exec('clip.trim', { k: 0, end: 6, was }, { merge: 'd' }); C.exec('edit.undo'); assert.deepEqual(clips()[0], was, 'a drag is one undo step');
  C.exec('clip.remove', { k: 1 }); assert.equal(clips().length, 1); assert.deepEqual(Doc.errors, []);
  assert.match(C.whyNot('clip.split', { k: 7, at: 1 }), /Select a clip/);
  ok('clips added, cut, moved, trimmed and set by command');
}
{ // the REPL reads the graph
  createRequire(import.meta.url)('../ui/repl-engine.js'); const S = globalThis.window.S88Repl; let track = 0; const out = [];
  const repl = S.create({ song: () => M.song, activeTrack: () => track, setActiveTrack: t => { track = t; }, selectedSec: () => 0, activePat: () => 0, setActivePat() {}, dispatch: (o, label) => Doc.dispatch(o, { label }), isPlaying: () => false, togglePlay() {} }), push = (k, s) => out.push([k, s]);
  await repl.run('song.bpm value=97', push); assert.equal(M.song.bpm, 97); await repl.run('track.select track=1', push); assert.equal(track, 1, 'the REPL follows the track in front');
  assert.ok(repl.suggest('track.lev').items.some(i => i.label === 'track.level')); assert.ok(repl.suggest('song.scale value=dor').items.some(i => /DORIAN/i.test(i.label))); assert.ok(repl.suggest('track.level ').items.some(i => i.label === 'value='));
  out.length = 0; await repl.run('help track.level', push); assert.ok(out.some(([, s]) => /value: 0 to 100/.test(s)), JSON.stringify(out));
  ok('the REPL runs, completes and explains the graph\'s commands');
}
{ // the menu tree: every command and every setting at one place, and what is on any number of knobs and pads (S88Menu)
  const N = globalThis.window.S88Menu, S = globalThis.window.S88Schema, w = N.whole(), paths = new Set(w.places.map(p => p.path)), at = new Map(), bad = [];
  for (const p of w.places) {
    const names = new Set(), shorts = new Set(p.kids.map(k => w.places.find(q => q.path === k).short.toLowerCase()));
    if (shorts.size !== p.kids.length) bad.push(p.path + ': two places with one short name');
    for (const l of p.leaves) {
      const k = l.song || l.id; if (at.has(k)) bad.push(k + ' is at ' + at.get(k) + ' and at ' + l.path); at.set(k, l.path);
      if (names.has(l.name.toLowerCase())) bad.push(l.path + ' twice'); names.add(l.name.toLowerCase());
      if (!l.short || l.short.length > 8) bad.push(l.path + ': short name ' + l.short);
      if (shorts.has(l.short.toLowerCase())) bad.push(l.path + ': its short name ' + l.short + ' is another\'s'); shorts.add(l.short.toLowerCase());
      if (!/^(turned|chosen|switched|typed|pressed|played|steps|pad|drawn)$/.test(l.control)) bad.push(l.path + ': ' + l.control);
    }
  }
  assert.deepEqual(bad.slice(0, 12), []);
  assert.deepEqual(C.all().filter(c => !N.of(c.id)).map(c => c.id), [], 'a family of commands with no home: give it one in HOMES (ui/os/core/menu.js), or with S88Menu.home');
  assert.deepEqual(C.all().filter(c => !paths.has(N.of(c.id)) && !N.find(N.of(c.id))).map(c => c.id), []);
  assert.deepEqual(w.left.filter(k => !w.reasons[k]), [], 'what is left out says why');
  const inner = s => s && s.t === 'or' ? s.alts.find(a => a.t === 'obj' || a.t === 'arr') || s.alts[0] : s, lost = []; let n = 0;
  const walk = (s, key) => { s = inner(s); if (!s || w.reasons[key] || key === 'tracks.#.kit') return; if (s.t === 'obj') return Object.keys(s.fields).forEach(k => walk(s.fields[k], key ? key + '.' + k : k)); const i = s.t === 'arr' && inner(s.item); if (i && i.t === 'obj') return walk(i, key + '.#'); ++n; if (!at.has(key) && !at.has(key + '.0')) lost.push(key); };
  walk(S.song, ''); assert.deepEqual(lost, [], 'a setting with no place');
  // any number of knobs: the same settings in the same order, more or fewer to a page
  const names = (path, knobs, page = 0) => N.controls(path, { knobs, page }).knobs.map(k => k.path), few = names('Track > Sound', 4), eight = names('Track > Sound', 8);
  assert.deepEqual(eight.slice(0, 4), few); assert.deepEqual(eight.slice(4), names('Track > Sound', 4, 1)); assert.equal(few[0], 'Track > Sound > Filter > Bright');
  const all = N.controls('Track > Sound', { knobs: 9 }); assert.deepEqual(Array.from({ length: all.pages }, (_, i) => names('Track > Sound', 9, i)).flat(), names('Track > Sound', 999)); assert.equal(names('Track > Sound', 9, 99).length > 0, true, 'past the last page is the last');
  for (const k of N.controls('Mix', { knobs: 99, pads: 99 }).knobs) { assert.ok(k.text.length <= 10 && k.short.length <= 8, k.path); if (k.control === 'turned') assert.ok(k.min < k.max && k.step > 0, k.path); if (k.control === 'chosen') assert.ok(k.choices.length > 1, k.path); }
  // one turned, chosen, switched and pressed, by the command that does it; a number says which of a list
  const before = C.ran.length, cut = N.at('Track 2 > Sound > Filter > Bright'); assert.deepEqual(cut.song.slice(0, 2), ['tracks', 1]); assert.equal(cut.command, 'patch.value');
  N.set(cut, 33); assert.equal(N.at('track 2/sound/filter/bright').value, 33); assert.ok(C.ran.length > before); C.exec('edit.undo');
  const mute = N.at('Track 1 > Level > Mute'), was = M.song.tracks[0].mute | 0; N.set(mute, was ? 0 : 1); assert.notEqual(M.song.tracks[0].mute | 0, was); C.exec('edit.undo');
  { const c = N.at('Track 2 > Tone > Low > Low'); assert.ok(c.enabled); N.set(c, 100); assert.equal(M.song.tracks[1].eq.low, 100, 'made by its command where the song has none yet'); C.exec('edit.undo'); }
  N.set(N.at('Song > Key > Scale') || N.at('Song > Scale'), 'DORIAN'); assert.equal(M.song.scale, 'DORIAN');
  assert.equal(N.of('track.level'), 'Track > Level > Level'); assert.equal(N.ofSetting(['tracks', 3, 'kit', 2, 'cut']), 'Track > Sound > Filter > Bright'); assert.equal(C.info('track.level').menu, 'Track > Level > Level');
  assert.equal(JSON.stringify(N.controls('Track > Effect', { knobs: 9, pads: 32 })), JSON.stringify(N.controls('Track > Effect', { knobs: 9, pads: 32 })), 'to look changes nothing');
  { // nine tops, and no place so full that it is a list to read through
    /** @type {Map<string, Set<string>>} */ const held = new Map();
    for (const { id } of C.all()) { const way = String(N.of(id) || '').split(' > ').filter(Boolean); way.forEach((name, i) => { const at = way.slice(0, i).join(' > '), kids = held.get(at) || new Set(); held.set(at, kids.add(name)); }); }
    assert.ok((held.get('')?.size || 99) <= 9, [...held.get('') || []].join(' '));
    assert.deepEqual([...held].filter(([, kids]) => kids.size > 24).map(([at, kids]) => at + ': ' + kids.size), [], 'too much in one place: split it by what it is for (SPLIT in ui/os/core/menu.js)');
    assert.deepEqual(N.lost, [], 'a command that SPLIT names is not there');
  }
  ok('the menu tree: ' + C.all().length + ' commands and ' + n + ' settings, each at one of ' + paths.size + ' places; knobs and pads by number');
}
{ // the REPL shows the same tree
  const S = globalThis.window.S88Repl, out = [], repl = S.create({ song: () => M.song, activeTrack: () => 0, setActiveTrack() {}, selectedSec: () => 0, activePat: () => 0, setActivePat() {}, dispatch: (o, label) => Doc.dispatch(o, { label }), isPlaying: () => false });
  const push = (k, s) => out.push(String(s)); await repl.run('help menu', push); assert.ok(out.some(l => /^MENU: Song · Arrange · Track · Mix/.test(l)), out.join('\n')); out.length = 0;
  await repl.run('help Track > Sound > Filter', push); assert.ok(out.some(l => /Bright · \d+ · patch\.value/.test(l)), out.join('\n')); assert.ok(repl.suggest('help Track > Sound > Fil').items.some(i => i.label === 'Filter'));
  ok('help Track > Sound > Filter');
}
console.log('graph: all passed'); process.exit(0);
