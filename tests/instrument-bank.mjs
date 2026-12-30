// Full bank regression. Run separately with the private engine.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { M, Doc, init, clone, engine, Hosts } from './hosts-kit.mjs';
import { instrumentId, instrumentRegistry, projectNativeSound } from '../kits/instrument-kit/index.mjs';

/** @param {number[]} keys */
async function render(keys) {
  const e = await engine(Hosts.expand(M.song));
  const channels = [];
  for (const key of keys) {
    e.call('noteOn',0,key,100);
    const held = e.stereo(keys.length === 1 ? .5 : .1);
    e.call('noteOff',0,key,64);
    channels.push(held.l,held.r);
  }
  const release = e.stereo(.2);
  channels.push(release.l,release.r);
  assert.ok(channels.every(c=>c.every(Number.isFinite)));
  return Buffer.concat(channels.map(c=>Buffer.from(new Uint8Array(c.buffer,c.byteOffset,c.byteLength))));
}

await init(1);
const start = clone(M.song);
for (const bank of ['patches','kits']) {
  const list = JSON.parse(readFileSync(new URL('../ui/presets/'+bank+'.json',import.meta.url),'utf8'));
  assert.equal(list.length,bank === 'kits' ? 107 : 544);
  let panels = 0, silent = 0;
  for (const item of list) {
    const input = clone(start), drums = bank === 'kits';
    Object.assign(input.tracks[0],{mode:drums?3:0,patch:item.patch ?? null,kit:item.kit ?? null});
    assert.ok(Doc.load(input),item.name);
    const original = JSON.stringify(M.song);
    const next = clone(M.song), tr = next.tracks[0];
    const sound = drums ? {kit:tr.kit} : tr.patch;
    const id = instrumentId(sound);
    if (id) panels++;
    const keys = drums ? Array.from({length:tr.kit.length},(_,i)=>i) : [id && instrumentRegistry[id]?.preview || 60];
    const audio = await render(keys);
    if (!audio.some(Boolean)) silent++;
    const projected = projectNativeSound(sound);
    if (drums) tr.kit = projected.kit;
    else tr.patch = projected;
    const saved = JSON.stringify(next);
    assert.equal(saved,original,item.name+' projection');
    assert.ok(Doc.load(JSON.parse(saved)),item.name+' open');
    assert.equal(JSON.stringify(M.song),original,item.name+' bytes');
    assert.ok(audio.equals(await render(keys)),item.name+' stereo');
  }
  console.log(bank,list.length,'identical bytes and stereo,',panels,'panels,',list.length-panels,'read-only,',silent,'silent previews');
}
