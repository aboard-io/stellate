import test from 'node:test';
import assert from 'node:assert/strict';
import { engine } from './table/harness.mjs';

const e = await engine();
const lab = { type:'FUZZLAB', p:[50] };
const bad = { ...lab, p:[-50] };
const row = { inserts:[lab, {type:'OFF', p:[-50]}] };
const song = { v:5, tracks:[row], buses:[row], loss:[row], mix:row };
for (const path of [['tracks',0], ['mix'], ['buses',0], ['loss',0]]) {
  const at = [...path,'inserts'];
  for (const method of ['setValues','editSong']) {
    for (const [kind, edits] of Object.entries({
      knob: [[[...at,0,'p',0],-50]],
      type: [[[...at,1,'type'],lab.type]],
      batch: [[[...at,1,'type'],lab.type],[[...at,1,'p',0],101]],
      ...(method==='editSong' ? { whole: [[path,{inserts:[bad]}]] } : {})
    })) test(method+' refuses invalid Lab '+path[0]+' '+kind+' atomically', () => {
      assert.equal(e.call('setSong',song),true);
      const before = e.call('getSong');
      const accepted = e.call(method,edits);
      const after = e.call('getSong');
      assert.deepEqual({accepted, reload:e.call('setSong',after)}, {accepted:false,reload:true});
      assert.equal(after,before);
    });
    test(method+' admits a corrected Lab batch on '+path[0], () => {
      assert.equal(e.call('setSong',song),true);
      assert.equal(e.call(method,[[[...at,1,'type'],lab.type],[[...at,1,'p',0],100]]),true);
      assert.equal(e.call('setSong',e.call('getSong')),true);
    });
  }
}

test('a track replacement and later parameter changes share one admission decision', () => {
  const track = ['tracks',0];
  const knob = [...track,'inserts',0,'p',0];
  assert.equal(e.call('setSong',song),true);
  const before = e.call('getSong');
  assert.equal(e.call('editSong',[[track,row],[knob,-1]]),false);
  assert.equal(e.call('getSong'),before);
  assert.equal(e.call('editSong',[[track,{inserts:[bad]}],[knob,0]]),true);
  assert.equal(e.call('setSong',e.call('getSong')),true);
});
