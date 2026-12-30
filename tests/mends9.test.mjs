import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { M, A, Doc, C, H, init } from './hosts-kit.mjs';
import bank from '../ui/presets/patches.json' with { type: 'json' };
const read = file => readFileSync(new URL('../ui/' + file, import.meta.url), 'utf8');
const models = bank.map(x => x.patch).filter(p => p.instrument);
await init();
function use(patch) {
  assert.ok(Doc.dispatch([window.S88Ops.set(['tracks', 0, 'mode'], 0),
    window.S88Ops.replaceSound(['tracks', 0, 'patch'], M.patch(patch))], { label: 'TEST' }));
  return M.song.tracks[0];
}
test('Mods and Map can ask for the envelope of each fitted sound', () => {
  for (const model of models) {
    use(model);
    const shape = A.layersShape(0, 'r');
    assert.equal(shape.own(), false);
    assert.deepEqual(shape.heard, []);
  }
});
test('beat envelopes preserve the graph-free patch', () => {
  const patch = M.patch(models[0]);
  patch.menv.beats = 1;
  assert.equal(M.envPlayed({ tracks: [{ patch }] }).tracks[0].patch.ops, undefined);
});
test('older controls load in range and missing ones use the instrument defaults', () => {
  for (const p of models) {
    const { id, controls } = p.instrument;
    const [x,y,z] = Object.keys(controls);
    const limits = M.INSTRUMENTS[id].limits;
    const old = { ...p.instrument, controls: { [x]: -900, [y]: 999, [z]: NaN, old: 3 } };
    assert.deepEqual(M.patch({ instrument: old }).instrument.controls,
      { ...controls, [x]: limits[x][0], [y]: limits[y][1] }, id);
    old.controls[x] = limits[x][0] + .7;
    assert.equal(M.patch({ instrument: old }).instrument.controls[x], limits[x][0] + 1);
  }
});
test('a learned knob uses the fitted range', () => {
  const tr = use(models.find(p => p.instrument.id === 'electric-grand'));
  const knob = A.knobAt('tracks.0.patch.instrument.controls.level');
  assert.equal(knob.ops(0)[0]?.value ?? tr.patch.instrument.controls.level, 45);
  assert.equal(knob.ops(1)[0]?.value ?? tr.patch.instrument.controls.level, 110);
});
test('a video lane never turns a fader', () => {
  const before = M.song.tracks[0].level;
  A.sdk.paramApply({ track: 0, param: 'vid.glitch.bend' }, .13);
  assert.equal(M.song.tracks[0].level, before);
});
test('unknown Room look explains why', () => {
  C.exec("room.use", { t: 0, preset: "afterimage" });
  assert.equal(C.whyNot('room.style', { value: 'OIL' }), 'There is no such look');
});
test('Acoustics writes a public guitar control', async () => {
  await C.exec('studio.open', { name: 'acoustics-strings' });
  await H.tick(3);
  await C.exec('acoustics.set', { k: 'posY', value: 12 });
  const patch = M.song.tracks[0].patch;
  assert.equal(patch.instrument.controls.pluck, 12);
  assert.equal(patch.ops, undefined);
});
test('open refuses malformed controls until the patch is normalized',()=>{
  const s = structuredClone(M.song);
  s.tracks[0].patch = M.patch(models[0]);
  const q = s.tracks[0].patch.instrument, controls = q.controls;
  q.controls = { ...controls, retired: -10 };
  const before = M.song, steps = Doc.history.length;
  assert.equal(Doc.load(s,{undoable:true}), false);
  assert.match(Doc.errors.at(-1) ?? '', /Unknown control retired/);
  q.controls = { ...controls, hardness: 302.5 };
  assert.equal(Doc.load(s,{undoable:true}), false);
  assert.match(Doc.errors.at(-1) ?? '', /hardness/);
  assert.equal(M.song, before);
  assert.equal(Doc.history.length, steps);
  q.controls = { hardness: 302.5, retired: -10 };
  s.tracks[0].patch = M.patch(s.tracks[0].patch);
  assert.ok(Doc.load(s,{undoable:true}));
  assert.equal(M.song.tracks[0].patch.instrument.controls.hardness,127);
  assert.deepEqual(window.S88Schema.validate(M.song),[]);
});
test('a drag takes a playing lane until stop and leaves the saved song intact',async()=>{
  await init(1);
  const p=use(models[0]).patch;
  const key=Object.keys(p.instrument.controls)[0];
  const path=['tracks',0,'patch','instrument','controls',key];
  await C.exec('auto.add',{track:0,param:'model:'+key,
    points:[{bar:0,val:.2},{bar:1,val:.8}]});
  M.flush();
  const {engine}=await import('./hosts-kit.mjs');
  const e=await engine(JSON.parse(M.songForEngine()));
  e.call('transport',{mode:'SONG'});
  await M.play();H.frames(2);
  e.call('play');e.play(.07);
  assert.equal(e.status().transport.autos.length,1);
  let start=H.calls.length;
  const replay=()=>{
    M.flush();
    for(const [cmd,...args] of H.calls.slice(start))
      if(['setSong','setValues','editSong','stop'].includes(cmd)) e.call(cmd,...args);
    start=H.calls.length;
    e.play(.07);
  };
  Doc.dispatch([window.S88Ops.set(path,73)],{label:'Hand'});
  replay();
  assert.equal(e.status().transport.autos.length,0);
  assert.equal(JSON.parse(M.songForEngine()).autos.length,1);
  await M.stop();H.frames(3);replay();
  e.call('play');e.play(.07);
  assert.equal(e.status().transport.autos.length,1);
});
test('the sketch and the main layer see a fitted sound',()=>{
  Function('window',read('kit/sketch-scene.js'))(window);
  Function('window',read('sound-kinds.js'))(window);
  for(const p of models){
    assert.equal(window.S88SoundKinds.mainOp(p),0);
    assert.ok(window.S88SketchScene.chain(p).some(([what])=>!['filter','curve'].includes(what)));
  }
});
test('route describes the fitted model without a private envelope',()=>{
  use(models[0]);
  const out=[];
  const K={WORDS:{},COMPLETE:{},trackHere:()=>0,out:s=>out.push(s),err:assert.fail};
  const w={...window,S88App:{consoleParts:K}};
  Function('window',read('os/app/console-inspect.js'))(w);
  K.WORDS.route(['A']);
  assert.ok(out.some(line=>line.includes(M.layers(models[0])[0].type)));
});
test('sound thumbnails use the model wave',()=>{
  const draw=window.S88D.soundArt;
  for(const p of models){
    const fitted=draw(p),layer=draw({ops:M.layers(p)});
    for(const phase of [.12,.33,.81]) assert.equal(fitted(phase),layer(phase),p.instrument.id);
  }
});
