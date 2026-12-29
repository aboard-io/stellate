// Property test for NEVER INSIDE (ui/room/camera-safe.js):
// Tests EVERY kind of thing in S88Tabletop.THINGS (people, consoles, labs,
// synths, instruments, tiny & huge bodies) across random paths, zoom rays,
// sliding around obstacles, room walls/floor/ceiling, moving/thrown bodies
// flying straight at the camera, and soft occluder detection.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import '../hosts-kit.mjs';

const need = createRequire(import.meta.url);
need('../../ui/room/camera-safe.js');

const { S88Tabletop: T, S88TableSolid: Solid, S88RoomSafe: Safe } = window;

// Deterministic PRNG for reproducible property tests
function prng(seed = 88088) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return (s >>> 8) / (1 << 24);
  };
}

function obstacleForThing(t, who = t.slot) {
  const solids = T.solidsOf(t);
  const size = T.sizeOf(t);
  const flats = Solid.flats({ id: 'g' + t.slot, x: t.x, y: t.y, turn: t.turn || 0, solids });
  return {
    id: 'g' + t.slot, who, kind: t.kind, x: t.x, y: t.y,
    size, span: Math.max(size[0], size[1], size[2]), flats, dynamic: false,
  };
}

const BOUNDS = { minX: -360, maxX: 360, minZ: -260, maxZ: 260, floorY: 18, maxY: 220 };

test('Property test: camera NEVER enters or passes through ANY kind in S88Tabletop.THINGS on random paths', () => {
  const rand = prng(20261229);
  const allKinds = T.THINGS;
  assert(allKinds.length > 50, 'expected full catalog of Room things, got ' + allKinds.length);

  let checkedKinds = 0;
  let checkedSteps = 0;
  for (const k of allKinds) {
    const t = {
      slot: 1, kind: k.id, x: 0, y: 0, turn: Math.floor(rand() * 360), set: {},
      ...(k.id === 'synth' ? { box: [66, 44, 18], horn: [54, -8, 0] } : {}),
    };
    const obs = obstacleForThing(t, 1);
    if (!obs.flats.length) continue;
    checkedKinds++;

    // Ensure the room bounds easily hold even huge things (giant, piano, etc.)
    const span = Math.max(obs.span, 100);
    const bounds = {
      minX: -Math.max(360, span * 2), maxX: Math.max(360, span * 2),
      minZ: -Math.max(260, span * 2), maxZ: Math.max(260, span * 2),
      floorY: 18, maxY: Math.max(220, obs.size[2] + 90),
    };

    // 1. Zoom straight into the center of the thing from 4 random directions:
    //    must stop outside at understanding distance, never inside.
    for (let dir = 0; dir < 4; ++dir) {
      const a = rand() * Math.PI * 2;
      const start = [Math.cos(a) * (span + 160), 25 + rand() * Math.min(140, obs.size[2] + 40), Math.sin(a) * (span + 160)];
      const center = [0, Math.max(20, Math.min(bounds.maxY - 10, obs.size[2] * 0.5)), 0];
      const res = Safe.resolveEye(start, center, [obs], bounds, { motion: 'zoom' });
      const md = Safe.minDistance(res.eye, [obs]);
      assert(md.distance >= Safe.PHYSICAL_MIN - 0.25,
        `${k.id} zoom entered body: dist=${md.distance.toFixed(2)}`);
      assert(res.eye[1] >= bounds.floorY - 1e-4 && res.eye[1] <= bounds.maxY + 1e-4, `${k.id} floor/ceil`);
      assert(res.eye[0] >= bounds.minX - 1e-4 && res.eye[0] <= bounds.maxX + 1e-4, `${k.id} wallX`);
      assert(res.eye[2] >= bounds.minZ - 1e-4 && res.eye[2] <= bounds.maxZ + 1e-4, `${k.id} wallZ`);
      checkedSteps++;
    }

    // 2. Random swept walk (pan/orbit/fly/keys/pinch) trying to cut right through the thing and walls.
    let cur = [span + 120, 90, span + 120];
    for (let step = 0; step < 8; ++step) {
      const target = [
        (rand() * 2 - 1) * (bounds.maxX + 120),
        (rand() * 2 - 0.3) * (bounds.maxY + 60),
        (rand() * 2 - 1) * (bounds.maxZ + 120),
      ];
      const res = Safe.resolveEye(cur, target, [obs], bounds, { motion: step % 2 ? 'pan' : null });
      const md = Safe.minDistance(res.eye, [obs]);
      assert(md.distance >= Safe.PHYSICAL_MIN - 0.25,
        `${k.id} step ${step} entered body: dist=${md.distance.toFixed(2)}`);
      assert(res.eye[0] >= bounds.minX - 1e-4 && res.eye[0] <= bounds.maxX + 1e-4, `${k.id} wallX`);
      assert(res.eye[2] >= bounds.minZ - 1e-4 && res.eye[2] <= bounds.maxZ + 1e-4, `${k.id} wallZ`);
      assert(res.eye[1] >= bounds.floorY - 1e-4 && res.eye[1] <= bounds.maxY + 1e-4, `${k.id} floor/ceil`);
      cur = res.eye;
      checkedSteps++;
    }
  }
  assert(checkedKinds >= 50, 'tested all Room kinds: ' + checkedKinds);
  console.log(`camera-safe property test: ${checkedKinds} kinds, ${checkedSteps} paths verified`);
});

test('Camera stops at understanding distance scaled by size and slides around on grazing paths', () => {
  const small = obstacleForThing({ slot: 1, kind: 'fan', x: 0, y: 0, turn: 0, set: {} }, 1);
  const big = obstacleForThing({ slot: 2, kind: 'piano', x: 0, y: 0, turn: 0, set: {} }, 2);
  assert(Safe.clearance(big) > Safe.clearance(small), 'larger thing keeps larger understanding distance');

  // Grazing path moving horizontally at chest/head height across a singer slides around instead of freezing or entering.
  const person = obstacleForThing({ slot: 3, kind: 'singer', x: 0, y: 0, turn: 0, set: {} }, 3);
  const start = [-90, 65, 10];
  const goal = [90, 65, 10];
  const res = Safe.resolveEye(start, goal, [person], BOUNDS);
  assert(res.collided && res.slid, 'grazing path collides and slides around');
  assert(Safe.minDistance(res.eye, [person]).distance >= Safe.PHYSICAL_MIN - 0.25);
});

test('Dynamic / moved / thrown object flying straight at the camera never enters the eye', () => {
  const eye0 = [0, 110, 160];
  let eye = eye0.slice();
  // Simulate a thrown ball flying directly from (0, 110, 0) through the eye at (0, 110, 160).
  for (let z = 0; z <= 220; z += 10) {
    const ball = {
      id: 'thrown:0', who: -1, kind: 'thrown', x: 0, y: z,
      size: [20, 20, 20], span: 20, dynamic: true,
      flats: [{ p: [[0, z]], r: 10, lo: 100, hi: 120, x: 0, y: z, far: 10 }],
    };
    const res = Safe.resolveEye(eye, eye, [ball], BOUNDS);
    eye = res.eye;
    const md = Safe.minDistance(eye, [ball]);
    assert(md.distance >= Safe.PHYSICAL_MIN - 0.25, `thrown ball at z=${z} penetrated eye: dist=${md.distance}`);
  }
  assert(Math.hypot(eye[0] - eye0[0], eye[1] - eye0[1], eye[2] - eye0[2]) > 8, 'camera dodged thrown body');
});

test('Soft occluder detection finds bodies standing between the eye and the chosen thing', () => {
  const target = obstacleForThing({ slot: 1, kind: 'desk', x: 0, y: -120, turn: 0, set: {} }, 1);
  const blocker = obstacleForThing({ slot: 2, kind: 'singer', x: 0, y: 0, turn: 0, set: {} }, 2);
  const aside = obstacleForThing({ slot: 3, kind: 'guitar', x: 180, y: 0, turn: 0, set: {} }, 3);
  const eye = [0, 70, 140];
  const targetPts = [[0, 70, -120], [-20, 72, -120], [20, 72, -120], [0, 82, -120]];
  const occ = Safe.occludersBetween(eye, targetPts, 'g1', [target, blocker, aside]);
  assert.deepEqual(occ.map(o => o.id), ['g2'], 'only the singer between camera and desk fades out');
  assert(occ[0].fraction > 0);
});
