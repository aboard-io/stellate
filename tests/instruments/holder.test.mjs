import test from 'node:test';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { assembleRoom, assemble, readParts, parseParts } from '../../tools/instrument.mjs';
import { load } from '../../tools/table-things.mjs';
import { drawn, T, Throw } from '../table/drawn.mjs';
import { start, table } from '../table/harness.mjs';

test('Room chooses by construction and permits an inherited fit to opt out or change posture', () => {
  for (const name of ['marimba','celesta','open-piano','jazz-kick','room-kick'])
    assert.equal(assembleRoom(readParts(name)).stand,undefined,name);
  for (const id of ['cello','guitar','clarinet','saxophone','trombone'])
    assert.equal(load(id).instrument,undefined,id);
  assert.equal(assembleRoom(readParts('clarinet')).stand.type,'reed');
  const build = choice => assembleRoom(parseParts('use violin\nholder '+choice));
  assert.equal(build('none').stand,undefined);
  assert.equal(build('lap').stand.pose.roll,Math.PI/2);
  assert.throws(() => build('unknown'));
  const p = readParts('flute'), before = assembleRoom(p);
  p.bore.length += .1;
  const after = assembleRoom(p);
  assert(after.stand.span[0] > before.stand.span[0]+9);
  assert(after.grams > before.grams);
});

test('mounted members balance over a grounded foot and keep every voice and moving part', () => {
  for (const k of T.THINGS.filter(k => k.holder)) {
    const { instrument:s } = load(k.id), raw = assemble(readParts(k.id));
    assert.deepEqual(s.voices,raw.voices,k.id);
    assert.deepEqual(s.tables,raw.tables,k.id);
    assert.deepEqual(s.ratios,raw.ratios,k.id);
    assert.equal(Math.round(s.masses.reduce((a,b) => a+b)),k.grams,k.id);
    const points = drawn(k.id).flatMap(q => q.points);
    assert(Math.abs(Math.min(...points.map(p => p[1]))) < .001,k.id);
    const feet = k.bodies.at(-1).slice(1).filter(q => q[3] === 0);
    const [x,z] = [1,2].map(i => k.solids.reduce((a,q,j) => a+q[i]*s.masses[j],0)/s.grams);
    const [,u,v,,r] = feet[0];
    if (k.holder.type === 'legs') {
      assert.equal(feet.length,3);
      assert(Math.hypot(x-u,z-v) > 0);
      for (const [i,a] of feet.entries()) {
        const b = feet[(i+1)%3];
        assert((b[1]-a[1])*(z-a[2]) > (b[2]-a[2])*(x-a[1]),k.id);
      }
    } else assert(Math.hypot(x-u,z-v) < r,k.id);
    const free = drawn(k.id,{ detached:i => i===1 });
    assert.equal(free.filter(p => /^near/.test(p.name)).length,s.draw.filter(q => !q.holder).length,k.id);
    assert(free.every(p => p.points.every(v => v[1]>0)),k.id);
  }
});

test('play leaves the mount upright, a brick frees it and a hard landing breaks the instrument', async () => {
  for (const { id } of T.THINGS.filter(k => k.holder)) {
    const s = table([[id]]), e = await start(s,{ note:64 });
    e.render(.3);
    assert.equal(e.status().tabletop.damage[0][0],0,id);
    const { from,way } = Throw.aim(T,s,{ slot:0,what:'brick' });
    e.call('tabletopThrow',0,0,0,from,way,[-way[1]/120,0,0],[0,0,0,1],-1);
    e.render(2.5);
    const now = e.status().tabletop, rows = now.bodies.filter(b => b[1]===0);
    const parent = rows.find(b => b[2]<0), holder = rows.find(b => b[2]===1);
    assert(parent && holder,id);
    assert(Math.hypot(...parent.slice(3,6).map((v,i) => v-holder[3+i]))>1,id);
    assert(Math.hypot(holder[6],holder[7])>.5,id+' tips');
    if (id === 'melodic-tom') {
      assert(now.damage[0][0]>=3);
      assert(rows.some(b => b[2]===0 && b[14]>0));
    }
  }
});

// Stereo samples from the engine before adding holders. A cable to out
// bypasses the Room path whose length changes with the player's height.
const dry = {
  'bagpipe-trumpet': '4fc653cf828d8b2172f16972a06a493f8d2aeba5dc66567e0f97b2d3d97f8a12',
  'bassoon': '9304b9a403f97a035eaebcb6ce07d0d1ed73edd67150321ec6feca64c9d3a315',
  'celesta': '20191c8fb187fa7a17ea5caa7dfa800af4207d1d6b856342a5d20abef4c00b2b',
  'closed-hat': '6124bd88ea0534fd2122557beefce8d243a40d4f781a8920263540fa05a49832',
  'cornett': '9ff2b1150a369077f44fe69a0697246a8d0f6e7baed65c203df098c3b655d6b3',
  'crash': '13eb279435fcf7f95c48b61dc87760327451ac247eef93295bac9d50ce305728',
  'floor-tom': '0519925e0f0ef0f52eab32756d58c52ca65cf68000a992e2a348c3511b1748ee',
  'flugelhorn': '44865601777fbd2f5bc5c96dc234e3aee2efcb9a63c1dfa0d3e528b4543c7903',
  'flute': '332c57a4fd071401aa647bb3067652773d301f57b1b146fc2b8f83df111eeb04',
  'horn': 'f45070c7ae1834f852c45c697a2a681d7ed767e09035a13f4303501145b942be',
  'jazz-kick': '1291d9b287c6471ca32fb9b2d79a9b79f4628cf4d1d9fc77e6907bbb4ef1cff0',
  'jazz-ride': 'e044411d47f99993c3adf291cd30427836671d6c904c9fad079c5dcb9c447fae',
  'jazz-snare': 'f8ab23b14ba18181c1457850ab46972cc54e54c2c50de6c92ee6c13ff6c31717',
  'melodic-tom': 'ad4f9badcf12a5a5bef066d7c9a72a2c67818db4ccc37954cdad4a9e4b5c8ef8',
  'oboe': '845aaa98e8920600b9ab8c76f228b43eda7c1ff20aa3760ea05fef8a8987844f',
  'open-hat': '6c8bb6b2d5947b8d464d4e2fca0f22aa5a981effcd9bf5b649b915834109f1c8',
  'open-piano': '972d79ace9cb82de39020ee324cb33512e90c8591a29bd3af7542b86ebc994a3',
  'overdriven-guitar': '2997cedbfb8f912722f33f16ba157c898707d683953152be81752e553d54ff61',
  'paired-disc': '00705aa4d9eaec170ef2407ec2b20f8edd15620f91bf31b4ad6a2c36c7fffcfa',
  'plucked-cello': 'd4675a2672b359d16c78c79b346890c4e3eebeb99301de39294b6179c8d854c2',
  'room-kick': '7b4558519156486dcb7ca5087ec8f450c9efc1eb6a4afb4bf3972fe740d15de4',
  'room-snare': 'b2bda4123c607d44c2a8d970973fe5f3627587d8cff939b06345581c602a8382',
  'steel-guitar': 'ba3d5ddaf641f4553bd14c60dc0a2bdc6fc9c566a874fb34c346e53cb26f168e',
  'steel-marimba': 'ab161a447b5659e55004d2095f911c9bc37d56303e80d8397db892ef483ddc92',
  'trumpet': 'b736112b819910f02b4b5dc80dcb6e67ab937ac33edda00c73f57fa51f7577fc',
  'tuba': '8688a69325a9b2fa09f1b4b48d7fb05a907a09fa024f62153ccb3ef007609dba',
  'violin': '8c84c78463756b88c9377bbca3cef2186f10e2cccf428bfa7bf472c64ee34ae2',
  'wood-hoop-snare': 'f079d06c8d5a13aea0c99c298f027a244d95fa6dd6e23d6dacdf274e8fd37247',
};

test('the original 28 Room voices are sample-identical at the output jack', async () => {
  for (const [id,hash] of Object.entries(dry)) {
    const s = table([[id],['out',200,0]],[[0,0,1,0,100,0]]);
    const e = await start(s,{ notes:[[0,60,1,85],[2,64,1,97]] });
    const { L,R } = e.render(.48);
    assert.equal(createHash('sha256').update(L).update(R).digest('hex'),hash,id);
  }
});
