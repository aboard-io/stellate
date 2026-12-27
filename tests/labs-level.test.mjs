import assert from 'node:assert/strict';
import {source,preset} from '../tools/labs-audio.mjs';
for(const [index,label] of ['drums','bass','chord'].entries()) {
  const level=await source(index);
  for(const [type,name] of [['FUZZLAB','Warm the take'],['FILTERLAB','Open sweep']]) {
    const v=level(preset(type,name));
    console.log(label,type,v.toFixed(3),'LUFS');
    assert.ok(Math.abs(v+20)<1);
  }
}
