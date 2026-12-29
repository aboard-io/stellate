import test from 'node:test';
import assert from 'node:assert/strict';
import { assembleRoom, readParts } from '../../tools/instrument.mjs';
import { start, table, change, peak } from '../table/harness.mjs';
import { drawn, Stand } from '../table/drawn.mjs';

const room = id => assembleRoom(readParts(id));
test('contacts place new wind, string, keyboard and percussion mechanisms', () => {
  const groups = {
    strap:['soprano-sax','alto-sax','tenor-sax'],
    peg:['baritone-sax','contrabassoon','bass-clarinet'],
    shoulder:['viola','fiddle'], knee:['erhu','sarangi'], knees:['bass-viol'],
    cradle:['accordion','pan-pipes'], brass:['tenor-trombone'],
    stand:['harmonium','pipe-organ','glockenspiel','kalimba','music-box','woodblock','agogo']
  };
  for (const [type,ids] of Object.entries(groups)) for (const id of ids)
    assert.equal(room(id).stand.type,type,id);
  for (const id of ['concert-vibraphone','xylophone','steel-pan','crotales','pedal-harp',
    'upright-bass','double-bass','bowed-cello','clav','tine-piano','reed-piano','harpsichord'])
    assert.equal(room(id).stand,undefined,id);
  assert.equal(room('piccolo').stand.pose.tip,0);
  for (const id of ['recorder','shakuhachi']) {
    const s = room(id);
    assert(s.stand.pose.tip > 0 && s.outlets[0][1] < 135);
  }
  const trombone = room('tenor-trombone');
  assert.equal(trombone.stand.pose.y+readParts('tenor-trombone').rack.lift*100,146);
  assert.equal(room('bass-viol').stand.pose.tip,-Math.PI/2);
  for (const id of ['double-bass','upright-bass']) assert(room(id).outlets[0][1] > 60);
});

test('the tilted note fields detach with the pan and face the player', () => {
  const s = room('steel-pan');
  const panels = s.draw.filter(q => q.curvature);
  assert.equal(panels.length,48);
  assert(panels.every(q => q.piece === s.draw.find(p => p.rings).piece));
  assert(s.outlets[0][1] < s.outlets[6][1]-10);
});

test('a steady motor carries the fan discs independently of key travel', () => {
  const id = 'concert-vibraphone', s = room(id);
  const motor = Stand.LOOKS[id].moving;
  assert(motor({ told:[] }));
  assert(!motor({ told:[65,0,3] }));
  assert(!motor({ told:[], still:true }));
  const index = s.draw.findIndex(q => q.rings && q.motion?.rpm);
  const fan = (secs,force) => drawn(id,{ secs,told:[65,force,0] }).find(p => p.name === 'near'+index).points;
  assert.deepEqual(fan(.1,0),fan(.1,1));
  assert.notDeepEqual(fan(.1,0),fan(.2,0));
  for (const name of [id,'xylophone']) {
    const spec = room(name);
    assert.equal(spec.draw.filter(q => q.undercut).length,spec.voices.length);
  }
});

test('the chime hammer swings about its wrist and reaches the selected crown', () => {
  const s = room('tubular-bells'), head = s.draw.at(-1);
  assert(head.motion.pivot && head.motion.roll);
  const struck = drawn('tubular-bells',{told:[60,1,0]}).at(-1).points;
  const extent = i => struck.map(p => p[i]);
  const [x,y,z] = s.outlets[0];
  assert(Math.abs(Math.min(...extent(2))-z-2)<.01);
  assert(Math.min(...extent(1))<y && Math.max(...extent(1))>y);
  assert(Math.abs((Math.min(...extent(0))+Math.max(...extent(0)))/2-x)<.01);
});

test('a static support waits for a throw to bring in dynamics and a slot reuses its player', async () => {
  const song = id => table([[id]]);
  const output = await start(song('out'));
  output.render(.1);
  const e = await start(song('alto-sax'),{ note:64 });
  assert(peak(e.render(.1)) > 0);
  assert(e.heap()[0] - output.heap()[0] < 256*1024);
  const play = id => {
    assert(change(e,song(id)));
    e.render(.1);
    return e.heap()[0];
  };
  const warm = play('double-bass');
  for (let i=0;i<4;i++) {
    play('alto-sax');
    assert(Math.abs(play('double-bass')-warm) < 4096);
  }
});
