// The one graph of what STELLATE can do (docs/GRAPH.md): no page writes the song round the commands, but the few in
// tools/graph_exceptions.json, each with its reason; the graph can be read whole with no screen; it is written out as it is
// now; and the Studio loads every package that holds a part of it.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { writes } from '../tools/graph_check.mjs';
const at = f => new URL('../' + f, import.meta.url), json = f => JSON.parse(readFileSync(at(f), 'utf8'));
const H = createRequire(import.meta.url)('./headless.js').boot(); await H.ready;
const { S88C: C, S88Doc: Doc, S88: M } = globalThis.window;
const ok = s => console.log('ok   ' + s);

{ // every write, against the exceptions: how many each file may have, and why
  const allowed = json('tools/graph_exceptions.json'), found = {}; for (const w of writes()) (found[w.file] ??= []).push(w);
  const over = Object.entries(found).filter(([f, l]) => l.length > (allowed[f]?.writes || 0)).map(([f, l]) => f + ' (' + (allowed[f]?.writes || 0) + ' allowed): ' + l.map(w => 'line ' + w.line).join(', '));
  assert.deepEqual(over, [], 'the song written without a command: give the act a command in ui/os/app, or send the ops with A.editBy');
  const old = Object.entries(allowed).filter(([f, x]) => (found[f] || []).length < x.writes).map(([f, x]) => f + ': ' + (found[f] || []).length + ' now, ' + x.writes + ' allowed');
  assert.deepEqual(old, [], 'tools/graph_exceptions.json allows more than there is: lower it');
  for (const [f, x] of Object.entries(allowed)) assert.ok(x.why && x.why.length > 20, f + ' says why');
  ok('no page writes the song without a command, but ' + Object.values(allowed).reduce((n, x) => n + x.writes, 0) + ' places in ' + Object.keys(allowed).length + ' files that say why');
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
  const html = readFileSync(at('ui/index.html'), 'utf8'), p = json('ui/os/packages.json').packages, list = [...html.matchAll(/^\s*'os\/([\w-]+)\/([\w-]+\.js)(?:\?v=\d+)?'/gm)].map(m => m[1] + '/' + m[2]);
  for (const k of p.filter(k => list.some(f => f.startsWith(k.dir + '/')))) assert.deepEqual(list.filter(f => f.startsWith(k.dir + '/')), k.files.map(f => k.dir + '/' + f), 'ui/index.html loads the ' + k.name + ' package as ui/os/packages.json lists it');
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
  await repl.run('song.bpm value=97', push); assert.equal(M.song.bpm, 97); await repl.run('track.select t=1', push); assert.equal(track, 1, 'the REPL follows the track in front');
  assert.ok(repl.suggest('track.lev').items.some(i => i.label === 'track.level')); assert.ok(repl.suggest('song.scale value=dor').items.some(i => /DORIAN/i.test(i.label))); assert.ok(repl.suggest('track.level ').items.some(i => i.label === 'value='));
  out.length = 0; await repl.run('help track.level', push); assert.ok(out.some(([, s]) => /value: 0 to 100/.test(s)), JSON.stringify(out));
  ok('the REPL runs, completes and explains the graph\'s commands');
}
console.log('graph: all passed'); process.exit(0);
