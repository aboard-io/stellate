import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { T, start, table, db, rms, peak, same, SR } from './harness.mjs';

const state = e => e.status().tabletop;
const pair = (at, wear = 20) => table([
  ['piano', 0, 0, { LID: 100, WEAR: wear }], ['piano', 400, 0, { LID: 0, WEAR: 100 }]
], [], { chosen: 0, bars: 8, flings: [[at, 101, 0, 0, 305, 0, 0, -600]] });

test('the footprint plays several keys even with the frame pickup off', async () => {
  const s = table([['piano', 0, 0, { LID: 100, WEAR: 0 }], ['cello', 250]],
    [], { knocks: 0, flings: [[0, 101, -130, 0, 122]] });
  const e = await start(s);
  let chord = 0;
  for (let i = 0; i < 24; i++) {
    e.render(.025);
    chord = Math.max(chord, T.more(state(e), 0).slice(0, 88).filter(v => v & 64).length);
  }
  assert(chord >= 4 && chord < 44, String(chord));
});

test('a restored grand sustains the opening C3 again after the loop', async () => {
  const e = await start({ ...pair(24), bars: 8, knocks: 0 }, { bars: 16, notes: [[0, 48, 16], [128, 48, 16]] });
  const listen = () => db(rms(e.render(1.5), SR / 2));
  const first = listen();
  e.render(14.5);
  const next = listen();
  assert.equal(state(e).damage[0][0], 0);
  assert(first > -55 && Math.abs(first - next) < 2, [first, next].join(' '));
});

test('a distant coin in flight leaves the mechanical pickup unchanged', async () => {
  const robot = JSON.parse(readFileSync(new URL('../../ui/table/things/robot/start-bricks.json', import.meta.url)));
  const play = async flings => (await start(T.state({ ...robot, flings }),
    { bpm: 108, bars: 10, notes: [[0, 48, 1, 80], [4, 60, 2, 120]] })).render(.85);
  const plain = await play([]);
  assert(rms(plain, SR / 4) > 0);
  same(plain, await play([[1, 2, 260, 240, 200, 0, 0, 120]]));
});

test('a thrown brick at half gain matches the original pickup sample for sample', async () => {
  const e = await start(table([['piano',300]], [], { knocks: 50, flings: [[1,0,0,0,180,0,0,-10]] }));
  const { L,R } = e.render(1.25);
  assert.equal(createHash('sha256').update(L).update(R).digest('hex'),
    '2cc8c861a9e03896dedd9e0cf52fa0df7260b7b263be83c77e776eb66f1053ed');
});

test('a saved crushed pile without motion cannot break another support', async () => {
  const s = pair(2), e = await start(s);
  e.render(.85);
  const legs = state(e).things[0][5];
  assert.equal(state(e).damage[0][0], 4);
  assert(legs < 7);
  let saved = T.state({ ...s, flings: [] });
  for (const slot of [0,1]) {
    const raw = e.call('tabletopWorn', 0, 0, slot), list = [];
    for (let i = 0; i < raw.length; i += 3) list.push([T.WORN[raw[i]], raw[i+1], raw[i+2]]);
    saved = T.acts.scars(saved, { slot, list, broken: T.shards(e.call('tabletopBroken', 0, 0, slot)) });
  }
  const again = await start(T.state(JSON.parse(JSON.stringify(saved))));
  const audio = again.render(10);
  assert.equal(state(again).things[0][5], legs);
  assert.equal(peak(audio), 0);
});

test('releasing a steel stand cannot add kinetic energy to the frame', async () => {
  const e = await start(table([['cello'], ['guitar', 330, 0, { WEAR: 100 }]], [],
    { flings: [[1, 101, 0, 158, 56, 0, -900, 80]] }));
  e.render(.28);
  const energy = () => state(e).bodies.find(b => b[2] === -2)[14];
  const before = energy();
  e.render(.04);
  assert(energy() < before + .1, before + ' -> ' + energy());
});

for (const WEAR of [0,100]) test('unloaded legs survive a crushing tumble at WEAR ' + WEAR, async () => {
  const e = await start(table([['piano', 0, 0, { LID: 0, WEAR }]], [],
    { flings: [[0, 100, 0, 0, 305, 0, 0, -600, 0, 5, 0]] }));
  e.render(10);
  assert.equal(state(e).damage[0][0], 4);
  assert.equal(state(e).things[0][5], 0);
});

test('floor impacts grow louder with mass and fall height', async () => {
  const floor = async (kind, h) => {
    // Listen to the floor alone. The grand's exposed strings ring even after the case breaks
    // (falls.test.mjs). A silent cord takes the instrument itself out of the microphones.
    const drop = { flings: [[0, 100, 0, 0, h]] };
    const e = await start(kind === 'piano'
      ? table([[kind, 300], ['out', -300]], [[0, 0, 1, 0, 0]], drop)
      : table([[kind, 300]], [], drop));
    const a = e.render(Math.sqrt(2 * h / 981) + .3);
    return db(rms(a, a.L.length - .3 * SR));
  };
  const kinds = ['wood-hoop-snare', 'guitar', 'steel-guitar', 'cello', 'snare', 'saxophone', 'kick', 'marimba', 'piano'];
  const increasing = (what, row) => assert(row.every((x,i) => !i || x > row[i-1]), what + ' ' + row.join(' '));
  const heights = [20, 50, 150, 300, 600], levels = heights.map(() => []);
  for (const k of kinds) {
    const drops = [];
    for (const [i,h] of heights.entries()) {
      if (k === 'piano' && h === 600)
        for (const extra of [400, 450, 500, 550]) drops.push(await floor(k, extra));
      const level = await floor(k, h);
      levels[i].push(level);
      drops.push(level);
    }
    increasing(k, drops);
  }
  for (const [i,row] of levels.entries()) increasing('mass at ' + heights[i], row);
});

test('the first impact hears the microphones before any sound block', async () => {
  const hit = async step => {
    const e = await start(table([['guitar', 300, 0, { LOUD: 0 }]], [], {
      mics: [[300,-300,50], [300,-300,50]], flings: [[step,100,0,0,0,0,0,-500]] }), { bpm: 125 });
    return db(rms(e.render(.3 + step * .12), step * .12 * SR));
  };
  const delta = await hit(0) - await hit(1);
  assert(Math.abs(delta) < .1, String(delta));
});

test('A thrown guitar lands on every lap',async () => {
  const e = await start(table([['guitar']],[],{
    bars:1, flings:[[1,100,0,0,10,0,0,-600]]
  }));
  const levels = Array.from({length:3},()=>db(rms(e.render(2),SR/8,SR/2)));
  assert(levels.every(v=>Math.abs(v-levels[0])<2),levels.join(' '));
});

for (const kind of ['trumpet','horn','tuba']) test(kind+' starts at its reset pitch',async () => {
  const e = await start(table([[kind]],[],{flings:[[1,100,0,0,10,0,0,-500]]}));
  // Compare from the throw. The transport fades the old output on stop.
  const hit = () => { e.render(.125); return e.render(.475); };
  const first = hit();
  e.call('stop');
  e.call('locate',{bar:0});
  e.call('play');
  same(first,hit());
});

for (const kind of ['guitar','banjo','cello']) test(kind+' floor decay ignores host slices',async () => {
  const s = table([[kind,0,0,{RING:0}]],[],{flings:[[1,100,0,0,10,0,0,-600]]});
  const play = async block => (await start(s,{block})).render(kind==='banjo'?8:3);
  same(await play(128),await play(1));
});

test('A floor scar retains peak and ground work through the song',async () => {
  const s = table([['kick']],[],{flings:[[1,100,0,0,10,0,0,-600]]});
  const e = await start(s);
  e.render(2);
  const frame = e => T.shards(e.call('tabletopBroken',0,0,0)).find(q=>q[0]===-1);
  const q = frame(e);
  assert.equal(q.length,14);
  assert(q[12]>0 && q[13]>0);
  const saved = T.acts.scars({...s,flings:[]},{slot:0,list:[],broken:[q]});
  const again = await start(T.state(JSON.parse(JSON.stringify(saved))));
  again.render(.1);
  assert.deepEqual(frame(again).slice(-2),q.slice(-2));
});
