import assert from 'node:assert/strict';
import test from 'node:test';
import '../ui/sight-timing.js';
const {clock,windows,exercise}=globalThis.S88SightTiming;
test('one bpm, tempo changes, paused and delayed events',()=>{
 const c=clock();c.start(500,1,3);
 assert.equal(c.at(4500).beat,0);
 assert.equal(c.at(64500).beat,1);
 c.change(64500,120);c.change(65000,0);c.change(80000,60);
 assert.equal(c.at(64750).beat,1.5);
 assert.equal(c.at(75000).bpm,0);
 assert.equal(c.at(81000).beat,3);
});
test('asymmetric boundaries, duplicate taps, unisons and rolled chord',()=>{
 const x=exercise([{s:0,n:60},{s:0,n:60},{s:0,n:64},{s:1,n:60}],'wide');
 assert.equal(x.press(60,-.29,60).reason,'Too early');
 assert.ok(x.press(60,-.288,60).target);
 assert.equal(x.press(60,.12,60).reason,'Already played');
 assert.ok(x.press(60,.14,60).target);
 assert.equal(x.press(64,.385,60).reason,'Too late');
 assert.ok(x.press(64,.384,60).target);
 assert.equal(x.press(61,0,60).reason,'Different key');
 assert.deepEqual(x.result(),{hits:3,total:3,extra:4,median:x.targets[2].delta});
});
test('slow practice still has a finite tolerance',()=>{
 assert.deepEqual(windows(1,'normal'),{early:1250,late:1750});
 assert.ok(windows(100,'wide').late>windows(100,'close').late);
});
test('timing error spans speed edits and excludes paused time',()=>{
 const c=clock();c.start(0,60,1);
 c.change(1050,0);c.change(9050,120);
 const event=c.at(9100);
 assert.ok(Math.abs(event.beat-.15)<1e-9);
 assert.ok(Math.abs(c.distance(0,event.beat)-100)<1e-6);
 const x=exercise([{s:0,n:70}],'normal');
 assert.ok(Math.abs(x.press(70,event.beat,event.bpm,'normal',c.distance).delta-100)<1e-6);
});
