import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { T, start, rms, peak, table, standard } from './harness.mjs';

standard('kaleidoscope', { silent: {} });

const window = {};
vm.runInNewContext(readFileSync(new URL('../../ui/room/optics.js', import.meta.url), 'utf8'), { window });
const optics = window.S88RoomOptics;
const preset = id => T.START.find(p => p.id === id);

test('the tube takes five modulation destinations in the order marked on it', async () => {
  const s = JSON.parse(T.spec(T.state(preset('six-mirrors'))));
  assert.deepEqual(s.hands.slice(0,5), ['TURN','MIRRORS','SLIP','BITS','LENGTH'].map((name,i) => [i,0,name]));
  assert.equal(s.hands.length, 8);
  const e = await start(table([['kaleidoscope']]));
  e.render(.1);
  for (const [value,expected] of [[100,[360,4,100,16,30]],[0,[0,2,0,0,17]]]) {
    const moves = expected.map((_,i) => [['tracks',0,'inserts',0,'p',i],value]);
    assert(e.call('setValues', moves));
    e.render(.5);
    assert.deepEqual(e.status().tabletop.things[0].slice(6,11),expected);
  }
});

test('belt and gear return to the same position after a jump, including the loose glass', async () => {
  for (const id of ['six-mirrors','glass-hammers']) {
    const s = T.state(preset(id)), train = T.trains(s)[0];
    assert.equal(!!train.belt, id === 'six-mirrors');
    assert.equal(train.sign, train.belt ? 1 : -1);
    const at = async (from, secs, blocks) => {
      const e = await start(s, { from });
      e.render(secs, blocks);
      return e.status().tabletop.things[0].slice(3,11);
    };
    const a = await at(0,2.625,[128]), b = await at(1,.625,[64,256]);
    assert(a[0] > 0 && a[1] > 0);
    assert.deepEqual(b,a);
    if (train.belt) {
      const bits = q => optics.pieces(q[0]*Math.PI/72 + q[3]*Math.PI/180, q[5]/100, q[6]);
      assert.deepEqual(bits(b),bits(a));
      assert.notDeepEqual(bits(a),bits(await at(1,.7,[128])));
    }
  }
});

test('every glass rings when struck and a hard blow is louder', async () => {
  for (const id of ['kaleidoscope','glasswheel','pane','prism','lens','mirror']) {
    const hit = async how => {
      const e = await start(table([[id]]));
      assert.equal(peak(e.render(.1)),0);
      assert.equal(e.call('tabletopHand',0,0,0,'HIT',0,.4,how),true);
      return e.render(.45);
    };
    const soft = await hit(.3), hard = await hit(1);
    assert(rms(soft)>1e-5 && rms(hard)>2*rms(soft), id+' '+rms(soft)+' '+rms(hard));
    assert(rms(hard,4800)>1e-5, id+' still rings');
  }
});

test('the six arrangements play', async () => {
  for (const id of ['six-mirrors','glass-hammers','overlap','split-time','other-side','pin-light']) {
    const p = preset(id), e = await start(T.state(p), { notes:p.riff?.notes });
    const sound = e.render(2.5);
    assert(rms(sound)>.001 && peak(sound)<3.9,id);
  }
});

test('an oblique mirror clips at the silver and maps its corners to the four picture corners', () => {
  const model = [1,0,0,0, 0,1,0,0, 0,0,1,0, 4,7,8,1];
  const {eye,lens:{vp}} = optics.view({kind:'mirror',model,depth:2,w:5,h:6},[27,11,29]);
  assert.deepEqual([...eye],[27,11,-11]);
  for (const x of [-1,1]) for (const y of [-1,1]) {
    const q = i => vp[i]*(4+x*5)+vp[i+4]*(7+y*6)+vp[i+8]*9+vp[i+12];
    for (const [i,n] of [x,y,-1].entries()) assert(Math.abs(q(i)/q(3)-n)<1e-6);
  }
});

test('triangular fragments tile the struck pane about the blow', () => {
  const pieces = optics.shards({kind:'pane',w:22,h:18},[11,-12]);
  let area = 0;
  for (const [p,a,b] of pieces) {
    const d = (a[0]-p[0])*(b[1]-p[1])-(a[1]-p[1])*(b[0]-p[0]);
    assert(d>0); area += d/2;
  }
  assert(Math.abs(area-44*36)<1e-6);
});
