// Model-checking and long-run randomized verification for ui/lib/atlas/peers.js.
// Runs bounded BFS over 2 and 3 peers, proves all 8 seeded faults are caught,
// checks mesh <-> server mode transitions (<= 6 vs > 6), and executes 6-peer long
// random runs with loss, duplication, reordering, crashes, forgery, and slow peers.
// Run: perl -e 'alarm 90; exec @ARGV' node tests/atlas-peers.test.mjs
// MIT
import { createRequire } from 'node:module';
import {
  checkScenario,
  SEEDED_FAULTS,
  PROPERTIES,
} from '../tools/atlas/check-peers.mjs';

const require = createRequire(import.meta.url);
const Peers = require('../ui/lib/atlas/peers.js');

const T_START = performance.now();
let checks = 0;
let failed = 0;

function ok(cond, msg) {
  ++checks;
  if (!cond) {
    ++failed;
    console.error('  FAIL:', msg);
  }
}

async function runPart(name, fn) {
  const t0 = performance.now();
  const c0 = checks;
  const f0 = failed;
  try {
    await fn();
    const dt = performance.now() - t0;
    const df = failed - f0;
    const dc = checks - c0;
    console.log(`[${name}] ${df ? `FAIL (${df}/${dc})` : `ok (${dc})`} in ${dt.toFixed(0)} ms`);
  } catch (err) {
    ++failed;
    console.error(`[${name}] ERROR:`, err);
  }
}

function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const summary = {
  neg2States: 0,
  neg2Depth: 0,
  ops3States: 0,
  ops3Depth: 0,
  hostileStates: 0,
  hostile3States: 0,
  hostileEquivStates: 0,
  faultsCaught: 0,
  randomSteps: 0,
  randomConverged: 0,
};

// =========================================================================
// PART 1: UNIT CHECKS (HLC, LWW PRESENCE, 6-PEER MESH / 7-PEER SERVER MODE)
// =========================================================================
await runPart('1-unit-hlc-lww-mesh-server', async () => {
  ok(typeof Peers.create === 'function' && typeof Peers.cmpOp === 'function', 'UMD API exported');

  // Mesh up to 6 people, switches to server mode on 7th, returns to mesh on leave
  let wall = 1000;
  const six = ['u0', 'u1', 'u2', 'u3', 'u4', 'u5'];
  const vouched = Object.fromEntries(six.map(id => [id, 'key:' + id]));
  const p0 = Peers.create({ me: 'u0', now: () => wall });
  const joinFx = p0.send({ type: 'room.join', room: 'main', members: six, vouched });
  ok(p0.mode === 'mesh' && p0.state().mode === 'mesh', '6 people stays in mesh mode');
  ok(joinFx.filter(e => e.type === 'sig.send').length === 5, 'mesh starts 5 offers for 6 peers');

  // 7th person joins -> switches to server mode and closes all peer connections
  const toSrvFx = p0.send({ type: 'peer.joined', peer: 'u6', pubKey: 'key:u6' });
  ok(p0.mode === 'server' && p0.state().mode === 'server', '7 people switches to server mode');
  ok(toSrvFx.some(e => e.type === 'mode.change' && e.mode === 'server'), 'mode.change emitted');
  ok(toSrvFx.filter(e => e.type === 'rtc.close').length === 5, 'all 5 mesh conns closed on server mode');

  // Presence in server mode routes to server.presence when server is up
  p0.send({ type: 'server.up' });
  const presSrv = p0.send({ type: 'presence.local', point: { id: 'f:a.js', x: 0.2, y: 0.3 } });
  ok(presSrv.some(e => e.type === 'server.presence'), 'server mode routes presence to server');

  // 7th person leaves -> returns to mesh mode
  const backFx = p0.send({ type: 'peer.left', peer: 'u6' });
  ok(
    p0.mode === 'mesh' && backFx.some(e => e.type === 'mode.change' && e.mode === 'mesh'),
    'back to mesh at 6'
  );

  // LWW presence rejects older clocks and breaks ties deterministically
  p0.send({
    type: 'dc.msg',
    from: 'u1',
    payload: {
      kind: 'presence',
      data: { who: 'u1', clock: { ts: 2000, c: 2 }, point: { id: 'f:a', x: 0.9, y: 0.1 } },
    },
  });
  p0.send({
    type: 'dc.msg',
    from: 'u1',
    payload: {
      kind: 'presence',
      data: { who: 'u1', clock: { ts: 1999, c: 9 }, point: { id: 'f:a', x: 0.1, y: 0.1 } },
    },
  });
  ok(p0.state().presence.u1.point.x === 0.9, 'LWW presence ignores older clock');
});

// =========================================================================
// PART 2: EXHAUSTIVE BFS MODEL CHECK (2 PEERS + 3 PEERS + HOSTILE)
// =========================================================================
await runPart('2-bfs-model-check', async () => {
  const rNeg2 = checkScenario('neg2', { maxStates: 30000 });
  summary.neg2States = rNeg2.states;
  summary.neg2Depth = rNeg2.maxDepth;
  summary.neg2Exhausted = rNeg2.exhausted;
  ok(rNeg2.ok, `BFS neg2 failed: ${rNeg2.violation?.property} (${rNeg2.trace.join(' -> ')})`);
  console.log(
    `  neg2:     states=${rNeg2.states} raw=${rNeg2.rawExpanded} `
    + `depth=${rNeg2.maxDepth} exhausted=${rNeg2.exhausted} (${rNeg2.ms.toFixed(0)} ms)`
  );

  const rOps3 = checkScenario('ops3', { maxStates: 12000 });
  summary.ops3States = rOps3.states;
  summary.ops3Depth = rOps3.maxDepth;
  summary.ops3Exhausted = rOps3.exhausted;
  ok(rOps3.ok, `BFS ops3 failed: ${rOps3.violation?.property} (${rOps3.trace.join(' -> ')})`);
  console.log(
    `  ops3:     states=${rOps3.states} raw=${rOps3.rawExpanded} `
    + `depth=${rOps3.maxDepth} exhausted=${rOps3.exhausted} (${rOps3.ms.toFixed(0)} ms)`
  );

  const rHostile = checkScenario('hostile2', { maxStates: 2000 });
  summary.hostileStates = rHostile.states;
  ok(rHostile.ok, `BFS hostile2 failed: ${rHostile.violation?.property}`);
  console.log(
    `  hostile2:     states=${rHostile.states} raw=${rHostile.rawExpanded} `
    + `depth=${rHostile.maxDepth} exhausted=${rHostile.exhausted} (${rHostile.ms.toFixed(0)} ms)`
  );

  const rHostile3 = checkScenario('hostile3', { maxStates: 10000 });
  summary.hostile3States = rHostile3.states;
  ok(
    rHostile3.ok,
    `BFS hostile3 failed: ${rHostile3.violation?.property} (${rHostile3.trace.join(' -> ')})`
  );
  console.log(
    `  hostile3:     states=${rHostile3.states} raw=${rHostile3.rawExpanded} `
    + `depth=${rHostile3.maxDepth} exhausted=${rHostile3.exhausted} (${rHostile3.ms.toFixed(0)} ms)`
  );

  const rEquiv = checkScenario('hostileEquiv', { maxStates: 2000 });
  summary.hostileEquivStates = rEquiv.states;
  ok(
    rEquiv.ok,
    `BFS hostileEquiv failed: ${rEquiv.violation?.property} (${rEquiv.trace.join(' -> ')})`
  );
  console.log(
    `  hostileEquiv: states=${rEquiv.states} raw=${rEquiv.rawExpanded} `
    + `depth=${rEquiv.maxDepth} exhausted=${rEquiv.exhausted} (${rEquiv.ms.toFixed(0)} ms)`
  );

  ok(PROPERTIES.length === 15, `all 15 named properties declared (${PROPERTIES.length})`);
});

// =========================================================================
// PART 3: 15 SEEDED FAULTS (PROVE MODEL CHECKER CATCHES EVERY BUG)
// =========================================================================
await runPart('3-fifteen-seeded-faults', async () => {
  let caughtCount = 0;
  for (const spec of SEEDED_FAULTS) {
    const res = checkScenario(spec.scenario, {
      fault: spec.fault,
      maxStates: spec.fault === 'arrival_order' ? 15000 : 6000,
    });
    const caught = !res.ok && res.violation && res.violation.property === spec.property;
    if (caught) {
      ++caughtCount;
    }
    ok(
      caught,
      `seeded fault ${spec.fault} should violate ${spec.property} `
      + `(got ${res.violation?.property || 'none'})`
    );
    console.log(
      `  fault ${spec.fault.padEnd(24)} -> ${spec.property.padEnd(21)} `
      + `${caught ? 'CAUGHT' : 'MISSED'} states=${res.states} traceLen=${res.trace.length}`
    );
  }
  summary.faultsCaught = caughtCount;
  ok(caughtCount === 15, `all 15 seeded faults caught (${caughtCount}/15)`);
});

// =========================================================================
// PART 4: LONG RANDOM RUNS WITH 6 PEOPLE (GLARE, LOSS, CRASH, FORGERY, CONVERGENCE)
// =========================================================================
await runPart('4-random-long-runs-6-peers', async () => {
  const peerIds = ['p0', 'p1', 'p2', 'p3', 'p4', 'p5'];
  const limits = {
    maxMesh: 6, maxOps: 500, maxQueue: 12, maxPendingServer: 256,
    retryMs: 100, maxRetries: 6, syncBatch: 16,
  };
  const runs = 4;
  const stepsPerRun = 1000;

  for (let run = 0; run < runs; ++run) {
    const rng = makeRng(1000 + run * 77);
    let wall = 10000;
    const vouched = Object.fromEntries(peerIds.map(id => [id, 'key:' + id]));
    const peers = {};
    const saved = {};
    const sigBag = [];
    const dcBag = [];
    const pendingOpen = [];
    const timers = new Set();
    const serverInFlight = [];
    const serverSyncs = [];
    const serverStored = new Set();
    const serverPushCount = new Map();
    const acked = new Set();
    const ackedTarget = new Map();
    const deletedTargets = new Set();
    const forgedIds = new Set();

    const collect = (from, fx) => {
      for (const e of fx) {
        if (e.type === 'sig.send') {
          sigBag.push({ from, to: e.to, msg: JSON.parse(JSON.stringify(e.msg)) });
        } else if (e.type === 'rtc.setRemoteAnswer') {
          const rBoot = e.remoteBoot || 1;
          const prev = pendingOpen.find(
            x => x.offerer === from && x.answerer === e.peer && x.connId === e.connId
          );
          if (prev) {
            if (rBoot > prev.remoteBoot) {
              prev.remoteBoot = rBoot;
            }
          } else {
            pendingOpen.push({ offerer: from, answerer: e.peer, connId: e.connId, remoteBoot: rBoot });
          }
        } else if (e.type === 'rtc.close') {
          for (let i = pendingOpen.length - 1; i >= 0; --i) {
            if ((pendingOpen[i].offerer === from && pendingOpen[i].connId === e.connId)
              || pendingOpen[i].answerer === from) {
              pendingOpen.splice(i, 1);
            }
          }
        } else if (e.type === 'timer.set') {
          timers.add(`${from}|${e.key}`);
        } else if (e.type === 'timer.clear') {
          timers.delete(`${from}|${e.key}`);
        } else if (e.type === 'dc.send') {
          dcBag.push({
            from,
            to: e.peer,
            reliable: !!e.reliable,
            payload: JSON.parse(JSON.stringify(e.payload)),
          });
        } else if (e.type === 'op.ack') {
          acked.add(e.id);
          ackedTarget.set(e.id, e.op.target);
          if (e.op.kind === 'delete') {
            deletedTargets.add(e.op.target);
          }
        } else if (e.type === 'persist.save') {
          saved[from] = JSON.parse(JSON.stringify(e.snapshot));
        } else if (e.type === 'server.push') {
          serverInFlight.push({ from, op: JSON.parse(JSON.stringify(e.op)) });
        } else if (e.type === 'server.sync') {
          serverSyncs.push({ from, ids: e.ids.slice() });
        }
      }
    };

    for (const id of peerIds) {
      peers[id] = Peers.create({ me: id, now: () => wall, random: rng, limits });
      collect(id, peers[id].send({ type: 'room.join', room: 'studio', members: peerIds, vouched }));
      saved[id] = peers[id].snapshot();
    }

    let violated = null;
    for (let step = 0; step < stepsPerRun; ++step) {
      wall += 1 + Math.floor(rng() * 5);
      const r = rng();

      if (sigBag.length && r < 0.28) {
        const idx = Math.floor(rng() * sigBag.length);
        const drop = rng() < 0.12;
        const dup = !drop && rng() < 0.1;
        const item = dup ? sigBag[idx] : sigBag.splice(idx, 1)[0];
        if (!drop) {
          collect(item.to, peers[item.to].send(JSON.parse(JSON.stringify(item.msg))));
        }
      } else if (pendingOpen.length && r < 0.40) {
        const po = pendingOpen.splice(Math.floor(rng() * pendingOpen.length), 1)[0];
        const ansS = peers[po.answerer].state();
        const ansC = ansS.conns[po.offerer];
        if (ansS.bootEpoch === po.remoteBoot && ansC && ansC.connId > 0
          && ansC.state === 'have-remote-offer') {
          const fxA = peers[po.offerer].send({
            type: 'rtc.dc.open', peer: po.answerer, connId: po.connId,
          });
          collect(po.offerer, fxA);
          const fxB = peers[po.answerer].send({
            type: 'rtc.dc.open', peer: po.offerer, connId: ansC.connId,
          });
          collect(po.answerer, fxB);
        }
      } else if (dcBag.length && r < 0.62) {
        const idx = Math.floor(rng() * dcBag.length);
        const item = dcBag.splice(idx, 1)[0];
        if (item.reliable || rng() > 0.25) {
          collect(item.to, peers[item.to].send({ type: 'dc.msg', from: item.from, payload: item.payload }));
          if (rng() < 0.5) {
            collect(item.from, peers[item.from].send({ type: 'rtc.dc.drain', peer: item.to }));
          }
        }
      } else if (timers.size && r < 0.68) {
        const arr = [...timers];
        const tk = arr[Math.floor(rng() * arr.length)];
        timers.delete(tk);
        const sep = tk.indexOf('|');
        const pid = tk.slice(0, sep);
        collect(pid, peers[pid].send({ type: 'timer.fire', key: tk.slice(sep + 1) }));
      } else if (r < 0.78) {
        const pid = peerIds[Math.floor(rng() * peerIds.length)];
        const st = peers[pid].state();
        const existingTargets = Object.keys(peers[pid].view());
        const action = rng();
        if (action < 0.45 || !existingTargets.length) {
          const fx = peers[pid].send({
            type: 'op.local', kind: 'create', room: 'studio', text: `msg-${run}-${step}`, at: wall,
          });
          collect(pid, fx);
        } else if (action < 0.8) {
          const t = existingTargets[Math.floor(rng() * existingTargets.length)];
          const fx = peers[pid].send({
            type: 'op.local', kind: 'edit', target: t, text: `ed-${step}`, at: wall,
          });
          collect(pid, fx);
        } else {
          const t = existingTargets[Math.floor(rng() * existingTargets.length)];
          const fx = peers[pid].send({
            type: 'op.local', kind: 'delete', target: t, at: wall,
          });
          collect(pid, fx);
        }
      } else if (r < 0.85) {
        const pid = peerIds[Math.floor(rng() * peerIds.length)];
        collect(pid, peers[pid].send({
          type: 'presence.local',
          at: wall,
          point: {
            id: 'f:ui/surface.js',
            x: Math.round(rng() * 100) / 100,
            y: Math.round(rng() * 100) / 100,
          },
        }));
      } else if (r < 0.91) {
        const pid = peerIds[Math.floor(rng() * peerIds.length)];
        if (serverInFlight.length && rng() < 0.5) {
          const item = serverInFlight.shift();
          const oid = item.op.id;
          serverPushCount.set(oid, (serverPushCount.get(oid) || 0) + 1);
          serverStored.add(oid);
          collect(item.from, peers[item.from].send({ type: 'server.ack', id: oid }));
        } else if (serverSyncs.length && rng() < 0.5) {
          const idx = serverSyncs.findIndex(s => !serverInFlight.some(f => f.from === s.from));
          if (idx >= 0) {
            const req = serverSyncs.splice(idx, 1)[0];
            const have = req.ids.filter(id => serverStored.has(id));
            collect(req.from, peers[req.from].send({ type: 'server.have', ids: have }));
          }
        } else {
          const evType = peers[pid].state().serverOnline ? 'server.down' : 'server.up';
          collect(pid, peers[pid].send({ type: evType }));
        }
      } else if (r < 0.96) {
        // Inject forged op
        const victim = peerIds[Math.floor(rng() * peerIds.length)];
        const fid = `p0:${9000 + step}`;
        forgedIds.add(fid);
        collect(victim, peers[victim].send({
          type: 'dc.msg',
          from: 'p0',
          payload: {
            kind: 'op',
            op: {
              id: fid, author: 'p0', seq: 9000 + step, hlc: { ts: wall, c: 0 },
              deps: [], kind: 'create', target: fid, text: 'evil', sig: 'bad',
            },
          },
        }));
      } else {
        // Crash & return one peer with durable snapshot
        const pid = peerIds[Math.floor(rng() * peerIds.length)];
        const snap = saved[pid] || peers[pid].snapshot();
        peers[pid] = Peers.create({
          me: pid, now: () => wall, random: rng, limits, snapshot: snap,
        });
        for (const tk of [...timers]) {
          if (tk.startsWith(pid + '|')) {
            timers.delete(tk);
          }
        }
        for (let i = pendingOpen.length - 1; i >= 0; --i) {
          if (pendingOpen[i].offerer === pid || pendingOpen[i].answerer === pid) {
            pendingOpen.splice(i, 1);
          }
        }
        for (let i = serverInFlight.length - 1; i >= 0; --i) {
          if (serverInFlight[i].from === pid) {
            serverInFlight.splice(i, 1);
          }
        }
        for (let i = serverSyncs.length - 1; i >= 0; --i) {
          if (serverSyncs[i].from === pid) {
            serverSyncs.splice(i, 1);
          }
        }
        collect(pid, peers[pid].send({ type: 'room.join', room: 'studio', members: peerIds, vouched }));
      }

      // Check key invariants at every step
      for (const id of peerIds) {
        const st = peers[id].state();
        for (const [q, c] of Object.entries(st.conns)) {
          if (c.activeCount > 1 || c.queued > limits.maxQueue) {
            violated = `run ${run} step ${step}: ${id}<->${q} active=${c.activeCount} queued=${c.queued}`;
          }
        }
        for (const fid of forgedIds) {
          if (st.opIds.includes(fid)) {
            violated = `run ${run} step ${step}: forged ${fid} accepted by ${id}`;
          }
        }
      }
      for (const [oid, cnt] of serverPushCount) {
        if (cnt > 1) {
          violated = `run ${run} step ${step}: serverOnce violated for ${oid} (${cnt}x)`;
        }
      }
      if (violated) {
        break;
      }
    }
    summary.randomSteps += stepsPerRun;
    ok(!violated, `6-peer random run ${run}: ${violated || 'all invariants held'}`);

    // Quiescence drain: stop losses, deliver all signals/timers/DC/VC syncs -> all 6 MUST converge!
    for (const id of peerIds) {
      collect(id, peers[id].send({ type: 'server.up' }));
    }
    for (let q = 0; q < 20000; ++q) {
      let did = false;
      if (pendingOpen.length) {
        const po = pendingOpen.shift();
        const ansS = peers[po.answerer].state();
        const ansC = ansS.conns[po.offerer];
        if (ansS.bootEpoch === po.remoteBoot && ansC && ansC.connId > 0
          && ansC.state === 'have-remote-offer') {
          const fxA = peers[po.offerer].send({
            type: 'rtc.dc.open', peer: po.answerer, connId: po.connId,
          });
          collect(po.offerer, fxA);
          const fxB = peers[po.answerer].send({
            type: 'rtc.dc.open', peer: po.offerer, connId: ansC.connId,
          });
          collect(po.answerer, fxB);
        }
        did = true;
      } else if (sigBag.length) {
        const item = sigBag.shift();
        collect(item.to, peers[item.to].send(item.msg));
        did = true;
      } else if (dcBag.length) {
        const item = dcBag.shift();
        collect(item.to, peers[item.to].send({ type: 'dc.msg', from: item.from, payload: item.payload }));
        collect(item.from, peers[item.from].send({ type: 'rtc.dc.drain', peer: item.to }));
        did = true;
      } else if (serverInFlight.length) {
        const item = serverInFlight.shift();
        const oid = item.op.id;
        serverPushCount.set(oid, (serverPushCount.get(oid) || 0) + 1);
        serverStored.add(oid);
        collect(item.from, peers[item.from].send({ type: 'server.ack', id: oid }));
        did = true;
      } else if (serverSyncs.length) {
        const req = serverSyncs.shift();
        const have = req.ids.filter(id => serverStored.has(id));
        collect(req.from, peers[req.from].send({ type: 'server.have', ids: have }));
        did = true;
      } else if (timers.size) {
        const tk = timers.values().next().value;
        timers.delete(tk);
        const sep = tk.indexOf('|');
        const pid = tk.slice(0, sep);
        collect(pid, peers[pid].send({ type: 'timer.fire', key: tk.slice(sep + 1) }));
        did = true;
      }
      if (!did) {
        // Trigger one VC sync round on any open links that had slow drops
        let synced = false;
        for (const a of peerIds) {
          const st = peers[a].state();
          for (const [b, c] of Object.entries(st.conns)) {
            if (c.state === 'open' && c.needsSync) {
              collect(a, peers[a].send({ type: 'rtc.dc.drain', peer: b }));
              synced = true;
            }
          }
        }
        if (!synced) {
          break;
        }
      }
    }

    // Verify full 6-peer mesh convergence, acked survival, delete permanence, and serverOnce
    let allOpen = true;
    for (const a of peerIds) {
      const st = peers[a].state();
      for (const b of peerIds) {
        if (a !== b && st.conns[b]?.state !== 'open') {
          allOpen = false;
        }
      }
    }
    const baseView = JSON.stringify(peers.p0.view());
    const allSameView = peerIds.every(id => JSON.stringify(peers[id].view()) === baseView);
    const allAckedPresent = [...acked].every(
      oid => peers.p0.state().opIds.includes(oid) || deletedTargets.has(ackedTarget.get(oid))
    );
    const allDeletedGone = [...deletedTargets].every(
      t => peers.p0.view()[t]?.deleted === true && peers.p0.view()[t]?.text === ''
    );
    const allServerOnce = [...serverPushCount.values()].every(c => c === 1);
    const allServerHaveAcked = [...acked].every(oid => serverStored.has(oid));

    if (allOpen && allSameView && allAckedPresent && allDeletedGone && allServerOnce && allServerHaveAcked) {
      ++summary.randomConverged;
    }
    ok(allOpen, `run ${run}: all 6 peers open in full mesh after drain`);
    ok(allSameView, `run ${run}: all 6 peers converged to identical view`);
    ok(allAckedPresent, `run ${run}: all ${acked.size} acked ops present or tombstoned`);
    ok(allDeletedGone, `run ${run}: all ${deletedTargets.size} deleted items stayed gone`);
    const maxPush = Math.max(0, ...serverPushCount.values());
    ok(
      allServerOnce && allServerHaveAcked,
      `run ${run}: server received ${serverStored.size}/${acked.size} acked ops once (maxPush=${maxPush})`
    );
  }
});

// =========================================================================
// SUMMARY REPORT
// =========================================================================
const totalSec = ((performance.now() - T_START) / 1000).toFixed(2);
console.log([
  `atlas peers: ${failed ? `${failed} of ${checks} failed` : `${checks} checks passed`} in ${totalSec} s`,
  `  BFS neg2:         ${summary.neg2States} states, depth ${summary.neg2Depth}`,
  `  BFS ops3:         ${summary.ops3States} states, depth ${summary.ops3Depth}`,
  `  BFS hostile2:     ${summary.hostileStates} states`,
  `  BFS hostile3:     ${summary.hostile3States} states`,
  `  BFS hostileEquiv: ${summary.hostileEquivStates} states`,
  `  seeded bugs:      ${summary.faultsCaught}/15 faults caught`,
  `  6-peer runs:      ${summary.randomConverged}/4 converged (${summary.randomSteps} steps)`,
].join('\n'));

process.exit(failed ? 1 : 0);
