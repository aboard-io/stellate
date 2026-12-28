// Stop at fixed sample numbers, so a slow renderer sees the same blow as a fast one.
import assert from 'node:assert/strict';
import { start, table } from './harness.mjs';
import { display } from './drawn.mjs';

export async function scenes(kind) {
  const piano = kind === 'piano', cello = kind === 'cello';
  const state = table([[kind, 0, 0, piano ? { LID: 0, WEAR: 100 } : {}], ['out', 200, 0]]);
  const e = await start(state, { playing: false }), draw = display(), frames = [];
  e.render(0.1);
  const strikes = piano ? [[-35,52,1800],[60,-20,1800]] : cello ?
    [[10,30,1200],[-12,42,1500],[8,73,1800],[-14,20,1800]] : [[9,39,2000]];
  const scene = (name, view) => {
    const now = e.status().tabletop, picture = { ...state, things: state.things.slice(0, 1), mics: [] };
    const list = draw(picture, now), count = list.length;
    // One owner object per rigid body, the standing instrument first.
    const owners = new Map();
    for (const [mesh,,,,,,owner] of list) if (owner?.kind === kind)
      owners.set(owner,(owners.get(owner) || 0) + mesh.i.length / 3);
    const groups = [...owners.values()].slice(1);
    assert(groups.length, 'No pieces, use an engine with board masks');
    assert.equal(groups.length, now.bodies.filter(b => b[1] === 0 && b[14] > 0).length);
    for (const n of groups) assert(n > 0 && n <= 3000, name + ' has ' + n + ' triangles on a piece');
    frames.push({ name, state: picture, now, view, count });
  };
  for (const [x,z,v] of strikes) {
    e.call('tabletopThrow', 0, 0, 0, piano ? [x,z,165] : [x,60,z], piano ? [0,0,-v] : [0,-v,20], [10,0,0], [0,0,0,1], -1);
    e.render(0.145);
    if (cello && x === 10) {
      e.render(0.15);
      scene('cello-once', [0, 55, 0, 228, 226, -0.48, 0.25]);
      e.render(0.40);
    }
    if (cello && x === -14) {
      scene('cello-pieces', [0, 44, 0, 245, 288, 0.6, 0.55]);
      scene('cello-close', [-30, 34, 26, 98, 104, 0.04, 0.24]);
    }
    if (piano && x === 60) e.render(0.72);
    if (piano && x === 60) scene('piano', [0, 52, -30, 472, 660, -1.16, 0.82]);
    if (!cello && !piano) e.render(0.46);
    if (!cello && !piano) scene('guitar', [7, 44, 0, 201, 188, 0.65, 0.25]);
    e.render(0.25);
  }
  return frames;
}
