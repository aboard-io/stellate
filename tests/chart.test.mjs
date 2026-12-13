// Exercise the exact display list shared by preview, playback and export.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const MO = require('../ui/os/app/motion-core.js'), SO = require('../ui/os/app/solid-core.js');
const chip = await require('../ui/vse88.js')({wasmBinary:readFileSync(new URL('../ui/vse88.wasm',import.meta.url))});
chip._vse_init(30);
chip._vse_clip_alloc(0,1);
function load(words) {
  const p=chip._vse_scene_buf(words.length);
  chip.HEAP32.set(words,p>>2);
  return chip._vse_scene(0,words.length);
}
for (const chart of SO.CHARTS) {
  const sc=MO.defScene(); sc.slot=0;
  const shape=MO.defShape('CHART',{chart,data:'NORTH 24, SOUTH 12, EAST 8, WEST 2'});
  sc.shapes.push(shape);
  const words=MO.encode(sc), list=MO.decode(words);
  assert.equal(load(words),1);
  const js=MO.drawList(list,0), cost=chip._vse_scene_draw(0,0);
  const p=chip._vse_scene_px(0);
  assert.equal(cost,js.cost);
  assert.equal(chip._vse_scene_stat(0),js.pixels);
  assert.deepEqual(chip.HEAPU8.slice(p,p+64000),js.px);
  assert.deepEqual(js.px.slice(-list.legend.length),list.legend);
  shape.data=shape.data.replace('NORTH','SOUTH');
  assert.notDeepEqual(MO.chartKey(sc),list.legend);
  assert.equal(load(words.slice(0,-1)),0);
  assert.equal(MO.decode(words.slice(0,-1)),null);
  console.log('ok  '+chart+' labels and chip match, '+cost+' cycles');
}
