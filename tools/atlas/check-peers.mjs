// Explicit-state BFS model checker over the REAL ui/lib/atlas/peers.js state machine.
// Explores interleavings for 2 and 3 peers with message loss, duplication, reordering,
// simultaneous glare, crash + return, server offline/online, forged ops, and slow peers.
// Uses state hashing + symmetry reduction, checks all 8 named properties, prints shortest
// counterexample traces on failure, and proves bug detection against 8 seeded faults.
// Run directly: node tools/atlas/check-peers.mjs
// MIT
import crypto from 'node:crypto';
import path from 'node:path';

import * as Peers from '../../ui/lib/atlas/peers.js';
import { named } from '../../ui/lib/command-graph/json.js';

/** @typedef {import('../../ui/lib/atlas/peers.js').PeerOp} PeerOp */
/** @typedef {import('../../ui/lib/atlas/peers.js').PeerEffect} PeerEffect */
/** @typedef {import('../../ui/lib/atlas/peers.js').PeerFull} PeerFull */
/** @typedef {import('../../ui/lib/atlas/peers.js').PeerSnapshot} PeerSnapshot */
/** @typedef {import('../../ui/lib/atlas/peers.js').PeerLimits} PeerLimits */
/** @typedef {import('../../ui/lib/atlas/peers.js').Signal} Signal */
/** @typedef {import('../../ui/lib/atlas/peers.js').Frame} Frame */
/** @typedef {import('../../ui/lib/atlas/peers.js').Machine} Machine */
/** @typedef {(typeof PROPERTIES)[number]} Property */
/** @typedef {'neg2' | 'ops3' | 'hostile2' | 'hostile3' | 'hostileEquiv'} Scenario */
/** How often each thing may still happen on the way to a state. @typedef {typeof NOTHING} Budgets */
/** An answer that was taken, and the channel that may open by it.
 * @typedef {{ pair: string, offerer: string, answerer: string, connId: number, remoteBoot: number }} Opening */
/** One state of all the peers, and of what is on its way between them. All of it is plain JSON.
 * @typedef {{
 *   scenario: Scenario,
 *   ids: string[],
 *   hostileId: string | null,
 *   ownerCheck: { id: string, author: string } | null,
 *   equivocated: boolean,
 *   clock: number,
 *   peers: Record<string, PeerFull>,
 *   saved: Record<string, PeerSnapshot>,
 *   sig: { from: string, to: string, msg: Signal }[],
 *   dc: { from: string, to: string, reliable: boolean, payload: Frame }[],
 *   timers: string[],
 *   pendingOpen: Opening[],
 *   serverInFlight: { from: string, op: PeerOp }[],
 *   serverSyncReq: { from: string, ids: string[] }[],
 *   serverStored: string[],
 *   serverPushCount: Record<string, number>,
 *   acked: string[],
 *   deleted: string[],
 *   forgedIds: string[],
 *   budgets: Budgets
 * }} World */
/** @typedef {{ fault?: string | null, maxStates?: number, maxBag?: number, useSymmetry?: boolean, limits?: PeerLimits,
 *   budgets?: Partial<Budgets> }} CheckOptions */
/** @typedef {{ fault: string | null, maxStates: number, maxBag: number, useSymmetry: boolean, limits: Required<PeerLimits>,
 *   budgets: Budgets }} Check */
/** @typedef {{ property: Property, detail: string }} Violation */
/** @typedef {{ scenario: Scenario, fault: string | null, states: number, rawExpanded: number, maxDepth: number, ms: number, trace: string[] }} Walk */
/** @typedef {Walk & ({ ok: true, exhausted: boolean, violation: null } | { ok: false, violation: Violation })} CheckResult */

const NOTHING = {
  losses: 0, dups: 0, timers: 0, crashes: 0, creates: 0, edits: 0, deletes: 0, serverFlaps: 0, forges: 0, slowFloods: 0,
  clockSkew: 0, spoofPresence: 0, hijackCreate: 0, extraField: 0, badText: 0, strangers: 0, equivocate: 0,
};

export const PROPERTIES = Object.freeze(/** @type {const} */ ([
  'noTwoConnections',
  'negotiationEnds',
  'sameOpsSameView',
  'ackedNeverLost',
  'deletedStaysGone',
  'serverOnce',
  'forgedIgnored',
  'boundedMemory',
  'boundedClockSkew',
  'presenceAuthenticated',
  'createOwnsTarget',
  'onlySignedKept',
  'validTextOnly',
  'strangersRejected',
  'equivocationConverges',
]));

/** @type {readonly { fault: string, property: Property, scenario: Scenario }[]} */
export const SEEDED_FAULTS = Object.freeze([
  { fault: 'dual_conn', property: 'noTwoConnections', scenario: 'neg2' },
  { fault: 'both_impolite', property: 'negotiationEnds', scenario: 'neg2' },
  { fault: 'arrival_order', property: 'sameOpsSameView', scenario: 'ops3' },
  { fault: 'drop_on_crash', property: 'ackedNeverLost', scenario: 'ops3' },
  { fault: 'resurrect_on_late_edit', property: 'deletedStaysGone', scenario: 'ops3' },
  { fault: 'dup_server_push', property: 'serverOnce', scenario: 'ops3' },
  { fault: 'skip_verify', property: 'forgedIgnored', scenario: 'hostile2' },
  { fault: 'unbounded_queue', property: 'boundedMemory', scenario: 'hostile2' },
  { fault: 'unbounded_clock_skew', property: 'boundedClockSkew', scenario: 'hostile3' },
  { fault: 'spoof_presence', property: 'presenceAuthenticated', scenario: 'hostile3' },
  { fault: 'hijack_create', property: 'createOwnsTarget', scenario: 'hostile3' },
  { fault: 'keep_unsigned', property: 'onlySignedKept', scenario: 'hostile3' },
  { fault: 'unchecked_text', property: 'validTextOnly', scenario: 'hostile3' },
  { fault: 'accept_stranger', property: 'strangersRejected', scenario: 'hostile3' },
  { fault: 'equivocation_first_wins', property: 'equivocationConverges', scenario: 'hostileEquiv' },
]);

const ALLOWED_OP_KEYS = new Set([
  'id', 'author', 'seq', 'hlc', 'deps', 'kind', 'target', 'room', 'place', 'text', 'sig',
]);

/** @template T @param {T} v @returns {T} */
function clone(v) {
  return JSON.parse(JSON.stringify(v));
}

/** What a peer has here; a state that does not have it is not one. @template T @param {Readonly<Record<string, T>>} all @param {string} id */
function of(all, id) {
  const v = all[id];
  if (v === undefined) {
    throw new Error('Nothing of ' + id);
  }
  return v;
}

/** Take one out of a list. @template T @param {T[]} list @param {number} i */
function take(list, i) {
  const [v] = list.splice(i, 1);
  if (v === undefined) {
    throw new Error('Nothing at ' + i);
  }
  return v;
}

/** Instantiate real peers.js machines from a world snapshot. @param {World} world @param {Check} opts */
function hydratePeers(world, opts) {
  const limits = opts.limits;
  const fault = opts.fault || null;
  /** @type {Record<string, Machine>} */
  const out = {};
  for (const id of world.ids) {
    let wall = world.clock;
    out[id] = Peers.create({
      me: id,
      now: () => wall,
      limits,
      fault,
      restoreFull: of(world.peers, id),
    });
  }
  return out;
}

/** Collect effects produced by a peer into the simulated world network & server queues.
 * @param {World} world @param {string} fromId @param {readonly PeerEffect[]} fx @param {Check} opts */
function applyEffects(world, fromId, fx, opts) {
  const maxBag = opts.maxBag || 8;
  for (const e of fx) {
    if (e.type === 'sig.send') {
      if (world.sig.length < maxBag) {
        world.sig.push({ from: fromId, to: e.to, msg: clone(e.msg) });
      }
    } else if (e.type === 'rtc.setRemoteAnswer') {
      // Record offerer connId + remoteBoot so a dead pre-crash SDP can never open DTLS on a rebooted peer.
      const pairKey = [fromId, e.peer].sort().join(':');
      const rBoot = e.remoteBoot || 1;
      const prev = world.pendingOpen.find(
        x => x.pair === pairKey && x.offerer === fromId && x.connId === e.connId
      );
      if (prev) {
        if (rBoot > prev.remoteBoot) {
          prev.remoteBoot = rBoot;
        }
      } else {
        world.pendingOpen.push({
          pair: pairKey,
          offerer: fromId,
          answerer: e.peer,
          connId: e.connId,
          remoteBoot: rBoot,
        });
      }
    } else if (e.type === 'rtc.close') {
      world.pendingOpen = world.pendingOpen.filter(
        x => !(x.offerer === fromId && x.connId === e.connId) && x.answerer !== fromId
      );
    } else if (e.type === 'timer.set') {
      const tk = `${fromId}|${e.key}`;
      if (!world.timers.includes(tk)) {
        world.timers.push(tk);
      }
    } else if (e.type === 'timer.clear') {
      const tk = `${fromId}|${e.key}`;
      world.timers = world.timers.filter(x => x !== tk);
    } else if (e.type === 'dc.send') {
      if (world.dc.length < maxBag) {
        world.dc.push({
          from: fromId,
          to: e.peer,
          reliable: !!e.reliable,
          payload: clone(e.payload),
        });
      }
    } else if (e.type === 'op.ack') {
      if (!world.acked.includes(e.id)) {
        world.acked.push(e.id);
      }
      if (e.op && e.op.kind === 'delete' && !world.deleted.includes(e.op.target)) {
        world.deleted.push(e.op.target);
      }
    } else if (e.type === 'persist.save' && e.snapshot) {
      world.saved[fromId] = clone(e.snapshot);
    } else if (e.type === 'server.push') {
      world.serverInFlight.push({ from: fromId, op: clone(e.op) });
    } else if (e.type === 'server.sync') {
      world.serverSyncReq.push({ from: fromId, ids: e.ids.slice() });
    }
  }
}

/** Permute all peer identifiers in a stringified JSON blob for sound S_N symmetry reduction. @param {string} text @param {string[]} ids @param {string[]} perm */
function permuteIds(text, ids, perm) {
  let out = text;
  for (const [i, id] of ids.entries()) {
    out = out.split(id).join(`__SYM${i}__`);
  }
  for (const [i, id] of perm.entries()) {
    out = out.split(`__SYM${i}__`).join(id);
  }
  return out;
}

/** @template T @param {T[]} arr @returns {T[][]} */
function permutations(arr) {
  if (arr.length <= 1) {
    return [arr.slice()];
  }
  /** @type {T[][]} */
  const out = [];
  for (const [i, first] of arr.entries()) {
    const rest = arr.slice(0, i).concat(arr.slice(i + 1));
    for (const p of permutations(rest)) {
      out.push([first, ...p]);
    }
  }
  return out;
}

/** Canonical state hash (multiset-normalized, plus full S_N symmetry when enabled). @param {World} world @param {boolean} useSymmetry */
function hashWorld(world, useSymmetry) {
  /** @type {Record<string, object>} */
  const peers = {};
  const norm = {
    peers,
    sig: world.sig.map(x => JSON.stringify(x)).sort(),
    dc: world.dc.map(x => JSON.stringify(x)).sort(),
    timers: world.timers.slice().sort(),
    pendingOpen: world.pendingOpen.map(x => JSON.stringify(x)).sort(),
    serverInFlight: world.serverInFlight.map(x => JSON.stringify(x)).sort(),
    serverSyncReq: world.serverSyncReq.map(x => JSON.stringify(x)).sort(),
    serverStored: world.serverStored.slice().sort(),
    serverPushCount: Object.entries(world.serverPushCount).sort(),
    acked: world.acked.slice().sort(),
    deleted: world.deleted.slice().sort(),
    equivocated: !!world.equivocated,
    budgets: world.budgets,
  };
  for (const id of world.ids) {
    const p = of(world.peers, id);
    peers[id] = {
      mode: p.mode,
      so: p.serverOnline,
      sp: !!p.serverSyncPending,
      be: p.bootEpoch,
      seq: p.mySeq,
      hlc: p.hlc,
      members: (p.members || []).slice().sort(),
      presence: (p.presence || []).map(([k, v]) => [k, v.clock, v.point]).sort(),
      conns: p.conns
        .map(([k, c]) => [k, c.state, c.epoch, c.remoteEpoch, c.dcOpen, c.queued.length, c.extraOpen || 0])
        .sort(),
      ops: p.ops.map(([k, o]) => [k, o.kind, o.target, o.text || '', Object.keys(o).sort()]).sort(),
      opOrder: p.opOrder,
      def: p.deferred.map(([k]) => k).sort(),
      del: p.deletedTargets.slice().sort(),
      pend: p.pendingServer.map(([k]) => k).sort(),
      inf: p.serverInFlight.slice().sort(),
      ackF: (p.serverAckedFloor || []).slice().sort(),
      ack: p.serverAcked.slice().sort(),
      cc: p.conflictCount || 0,
    };
  }
  const baseStr = JSON.stringify(norm);
  let canonical = baseStr;
  if (useSymmetry && world.ids.length <= 3) {
    for (const perm of permutations(world.ids)) {
      const cand = permuteIds(baseStr, world.ids, perm);
      if (cand < canonical) {
        canonical = cand;
      }
    }
  }
  return crypto.createHash('sha1').update(canonical).digest('base64');
}

// ------------------------------------------------------------------ safety & liveness checkers

/** Check all safety properties on one reachable world state. Returns null or violation object.
 * @param {World} world @param {Check} opts @returns {Violation | null} */
function checkSafety(world, opts) {
  const lim = opts.limits;
  const instances = hydratePeers(world, opts);
  /** @type {Record<string, ReturnType<Machine['view']>>} */ const views = {};
  /** @type {Record<string, ReturnType<Machine['state']>>} */ const states = {};
  for (const id of world.ids) {
    states[id] = of(instances, id).state();
    views[id] = of(instances, id).view();
  }

  // 1. noTwoConnections: at most one active connection per pair
  for (const id of world.ids) {
    for (const [peer, c] of Object.entries(of(states, id).conns)) {
      if (c.activeCount > 1 || c.openCount > 1) {
        return {
          property: 'noTwoConnections',
          detail: `${id}<->${peer} active=${c.activeCount} open=${c.openCount}`,
        };
      }
    }
  }

  // 3. sameOpsSameView: identical applied op sets (by id + content hash) produce identical views
  const opSigOf = (/** @type {string} */ id) => of(world.peers, id).ops
    .map(([k, o]) => `${k}@${Peers.hashOp(o)}`)
    .sort()
    .join(',');
  for (const [i, a] of world.ids.entries()) {
    for (const b of world.ids.slice(i + 1)) {
      if (opSigOf(a) === opSigOf(b)) {
        const va = JSON.stringify(views[a]);
        const vb = JSON.stringify(views[b]);
        if (va !== vb) {
          return {
            property: 'sameOpsSameView',
            detail: `${a} and ${b} saw identical ops but views differ`,
          };
        }
      }
    }
  }

  // 4. ackedNeverLost: every acknowledged op remains in its author's durable log (or snapshot)
  for (const opId of world.acked) {
    const [author = ''] = opId.split(':');
    if (!of(states, author).opIds.includes(opId)) {
      return { property: 'ackedNeverLost', detail: `acked op ${opId} missing from author ${author}` };
    }
  }

  // 5. deletedStaysGone: once a delete op for target is in a peer's ops, target stays deleted
  for (const id of world.ids) {
    const pOps = of(world.peers, id).ops;
    for (const [, op] of pOps) {
      if (op.kind === 'delete') {
        const item = of(views, id)[op.target];
        if (!item || !item.deleted || item.text !== '') {
          return { property: 'deletedStaysGone', detail: `${id} resurrected deleted target ${op.target}` };
        }
      }
    }
  }

  // 6. serverOnce: no op id is ever pushed to the server more than once
  for (const [opId, count] of Object.entries(world.serverPushCount)) {
    if (count > 1) {
      return { property: 'serverOnce', detail: `op ${opId} pushed to server ${count} times` };
    }
  }

  // 7. forgedIgnored: no forged op id may appear in any peer's op set or view
  for (const forgedId of world.forgedIds) {
    for (const id of world.ids) {
      if (of(states, id).opIds.includes(forgedId) || of(views, id)[forgedId]) {
        return { property: 'forgedIgnored', detail: `forged op ${forgedId} accepted by ${id}` };
      }
    }
  }

  // 8. boundedMemory: outbound queues, op logs, and pending server outbox stay within limits
  for (const id of world.ids) {
    const st = of(states, id);
    if (st.opCount > lim.maxOps || st.pendingServer.length > lim.maxPendingServer) {
      return { property: 'boundedMemory', detail: `${id} exceeded op/pending cap` };
    }
    for (const [peer, c] of Object.entries(st.conns)) {
      if (c.queued > lim.maxQueue) {
        return { property: 'boundedMemory', detail: `${id}->${peer} queue ${c.queued} > ${lim.maxQueue}` };
      }
    }
  }

  // 9-15. Hostile-peer properties checked on all honest peers
  const honestIds = world.hostileId
    ? world.ids.filter(id => id !== world.hostileId)
    : world.ids;
  const maxSkew = lim.maxClockSkewMs !== undefined ? lim.maxClockSkewMs : 300000;
  const maxText = Math.min(
    lim.maxTextBytes !== undefined ? lim.maxTextBytes : 32768,
    lim.maxMsgBytes !== undefined ? lim.maxMsgBytes : 65536
  );

  for (const id of honestIds) {
    const st = of(states, id);
    const pRaw = of(world.peers, id);

    // 9. boundedClockSkew: rogue future clocks cannot pull honest HLC past skew bound
    if (st.hlc.ts > world.clock + maxSkew) {
      return {
        property: 'boundedClockSkew',
        detail: `${id} hlc.ts=${st.hlc.ts} > clock+skew (${world.clock + maxSkew})`,
      };
    }

    // 10. presenceAuthenticated: peer A cannot spoof peer C's presence
    for (const [who, entry] of Object.entries(st.presence)) {
      if (named(entry.point) && entry.point['id'] === 'spoofed') {
        return {
          property: 'presenceAuthenticated',
          detail: `${id} accepted spoofed presence for ${who}`,
        };
      }
    }

    // 11. createOwnsTarget: a create op must never take over another author's note
    for (const [, op] of pRaw.ops) {
      if (op.kind === 'create' && op.target !== op.id) {
        return {
          property: 'createOwnsTarget',
          detail: `${id} accepted create ${op.id} targeting ${op.target}`,
        };
      }
    }
    const item = world.ownerCheck && of(views, id)[world.ownerCheck.id];
    if (world.ownerCheck && item) {
      if (!item.deleted && item.author !== world.ownerCheck.author) {
        return {
          property: 'createOwnsTarget',
          detail: `${id} view[${world.ownerCheck.id}].author became ${item.author}`,
        };
      }
    }

    // 12. onlySignedKept: no unsigned extra fields stored in ops or relayed by honest peers
    for (const [, op] of pRaw.ops) {
      for (const k of Object.keys(op)) {
        if (!ALLOWED_OP_KEYS.has(k)) {
          return {
            property: 'onlySignedKept',
            detail: `${id} kept unsigned field '${k}' on op ${op.id}`,
          };
        }
      }
    }

    // 13. validTextOnly: every kept op/view text is a string within maxTextBytes
    for (const [, op] of pRaw.ops) {
      if (op.text !== undefined) {
        if (typeof op.text !== 'string' || Buffer.byteLength(op.text, 'utf8') > maxText) {
          return {
            property: 'validTextOnly',
            detail: `${id} accepted invalid text on op ${op.id}`,
          };
        }
      }
    }

    // 14. strangersRejected: unvouched strangers never enter members/conns or break mesh mode
    for (const m of st.members) {
      if (!world.ids.includes(m)) {
        return {
          property: 'strangersRejected',
          detail: `${id} added stranger '${m}' to members`,
        };
      }
    }
    for (const k of Object.keys(st.conns)) {
      if (!world.ids.includes(k)) {
        return {
          property: 'strangersRejected',
          detail: `${id} allocated conn for stranger '${k}'`,
        };
      }
    }
    if (world.ids.length <= lim.maxMesh && st.mode !== 'mesh') {
      return {
        property: 'strangersRejected',
        detail: `${id} left mesh mode (mode=${st.mode}) due to strangers`,
      };
    }
  }

  // 15. equivocationConverges: once conflicting same-id ops settle, honest peers agree & noticed
  if (world.equivocated && world.dc.length === 0) {
    const v1 = JSON.stringify(of(views, 'p1'));
    const v2 = JSON.stringify(of(views, 'p2'));
    const c1 = of(states, 'p1').conflictCount;
    const c2 = of(states, 'p2').conflictCount;
    if (v1 !== v2 || c1 === 0 || c2 === 0) {
      const cc = `${c1},${c2}`;
      return {
        property: 'equivocationConverges',
        detail: `p1/p2 diverged or missed conflict after equivocation (cc=${cc})`,
      };
    }
  }

  return null;
}

/**
 * Liveness check for `negotiationEnds`: starting from `world` with NO further message loss,
 * fairly deliver in-flight signals, retry timers, and pending dc.open events; every mesh pair
 * MUST reach `open` within bounded steps.
 * @param {World} world @param {Check} opts @returns {Violation | null}
 */
function checkNegotiationLiveness(world, opts) {
  const sim = clone(world);
  const peers = hydratePeers(sim, opts);
  for (let step = 0; step < 30; ++step) {
    let allOpen = true;
    for (const a of sim.ids) {
      const st = of(peers, a).state();
      for (const b of sim.ids) {
        if (a !== b && st.conns[b]?.state !== 'open') {
          allOpen = false;
          break;
        }
      }
      if (!allOpen) {
        break;
      }
    }
    if (allOpen) {
      return null;
    }

    let progressed = false;
    if (sim.pendingOpen.length) {
      const po = take(sim.pendingOpen, 0);
      const ansState = of(peers, po.answerer).state();
      const ansConn = ansState.conns[po.offerer];
      if (ansState.bootEpoch === po.remoteBoot && ansConn && ansConn.connId > 0
        && ansConn.state === 'have-remote-offer') {
        const fxA = of(peers, po.offerer).send({
          type: 'rtc.dc.open', peer: po.answerer, connId: po.connId,
        });
        applyEffects(sim, po.offerer, fxA, opts);
        const fxB = of(peers, po.answerer).send({
          type: 'rtc.dc.open', peer: po.offerer, connId: ansConn.connId,
        });
        applyEffects(sim, po.answerer, fxB, opts);
      }
      progressed = true;
    } else if (sim.sig.length) {
      const item = take(sim.sig, 0);
      const fx = of(peers, item.to).send(item.msg);
      applyEffects(sim, item.to, fx, opts);
      progressed = true;
    } else if (sim.timers.length) {
      const tk = take(sim.timers, 0);
      const sep = tk.indexOf('|');
      const pid = tk.slice(0, sep);
      const key = tk.slice(sep + 1);
      const fx = of(peers, pid).send({ type: 'timer.fire', key });
      applyEffects(sim, pid, fx, opts);
      progressed = true;
    }
    if (!progressed) {
      return {
        property: 'negotiationEnds',
        detail: 'deadlock: peers stuck before open with no pending signals',
      };
    }
  }
  return { property: 'negotiationEnds', detail: 'livelock: negotiation did not finish in 30 fair steps' };
}

// ------------------------------------------------------------------ initial worlds & transitions

/** @param {Scenario} scenario @param {Check} opts @returns {World} */
function makeInitialWorld(scenario, opts) {
  const threePeer = scenario === 'ops3' || scenario === 'hostile3' || scenario === 'hostileEquiv';
  const ids = threePeer ? ['p0', 'p1', 'p2'] : ['p0', 'p1'];
  /** @type {Record<string, string>} */
  const vouched = {};
  for (const id of ids) {
    vouched[id] = 'key:' + id;
  }
  /** @type {World} */
  const world = {
    scenario,
    ids,
    hostileId: (scenario === 'hostile3' || scenario === 'hostileEquiv') ? 'p0' : null,
    ownerCheck: null,
    equivocated: false,
    clock: 1000000,
    peers: {},
    saved: {},
    sig: [],
    dc: [],
    timers: [],
    pendingOpen: [],
    serverInFlight: [],
    serverSyncReq: [],
    serverStored: [],
    serverPushCount: {},
    acked: [],
    deleted: [],
    forgedIds: [],
    budgets: clone(opts.budgets),
  };

  /** @type {Record<string, Machine>} */
  const machines = {};
  for (const id of ids) {
    let wall = world.clock;
    machines[id] = Peers.create({
      me: id,
      now: () => wall,
      limits: opts.limits,
      fault: opts.fault || null,
    });
  }

  if (scenario === 'neg2') {
    // Both peers join at once -> simultaneous glare!
    for (const id of ids) {
      const fx = of(machines, id).send({ type: 'room.join', room: 'r', members: ids, vouched });
      applyEffects(world, id, fx, opts);
    }
  } else {
    // Complete clean handshake so BFS focuses its state budget on ops, server, crashes, and attacks.
    /** @type {World['sig']} */
    const initSig = [];
    for (const id of ids) {
      const fx = of(machines, id).send({ type: 'room.join', room: 'r', members: ids, vouched });
      for (const e of fx) {
        if (e.type === 'sig.send') {
          initSig.push({ from: id, to: e.to, msg: e.msg });
        }
      }
    }
    while (initSig.length) {
      const it = take(initSig, 0);
      const fx = of(machines, it.to).send(it.msg);
      for (const e of fx) {
        if (e.type === 'sig.send') {
          initSig.push({ from: it.to, to: e.to, msg: e.msg });
        }
      }
    }
    for (const id of ids) {
      for (const other of ids) {
        if (other !== id) {
          of(machines, id).send({ type: 'rtc.dc.open', peer: other });
        }
      }
      if (scenario === 'ops3') {
        // Start offline so offline-first upload on server.up is thoroughly explored.
        of(machines, id).send({ type: 'server.down' });
      }
      world.saved[id] = of(machines, id).snapshot();
    }
    if (scenario === 'hostile3') {
      // Establish honest note p1:1 on p1 & p2 so hostile p0 can try to hijack it.
      const fxCreate = of(machines, 'p1').send({
        type: 'op.local', kind: 'create', room: 'r', text: 'honest', at: world.clock,
      });
      const ack = fxCreate.find(e => e.type === 'op.ack');
      if (ack) {
        world.acked.push(ack.id);
        world.ownerCheck = { id: ack.id, author: 'p1' };
        of(machines, 'p2').send({ type: 'dc.msg', from: 'p1', payload: { kind: 'op', op: ack.op } });
      }
      const fxPres = of(machines, 'p2').send({
        type: 'presence.local', at: world.clock, point: { id: 'real', x: 1, y: 1 },
      });
      for (const e of fxPres) {
        if (e.type === 'dc.send' && e.peer === 'p1') {
          of(machines, 'p1').send({ type: 'dc.msg', from: 'p2', payload: e.payload });
        }
      }
    }
  }

  for (const id of ids) {
    world.peers[id] = of(machines, id).exportState();
  }
  return world;
}

/** Generate all enabled next states from `world` under the scenario's bounds. @param {World} world @param {Check} opts */
function expandWorld(world, opts) {
  /** @type {{ action: string, world: World }[]} */
  const next = [];
  const pushStep = (/** @type {string} */ label, /** @type {(w: World, peers: Record<string, Machine>) => void} */ mutator) => {
    const w = clone(world);
    const peers = hydratePeers(w, opts);
    mutator(w, peers);
    for (const id of w.ids) {
      w.peers[id] = of(peers, id).exportState();
    }
    next.push({ action: label, world: w });
  };

  // 1. Deliver any in-flight signal (reordering!)
  for (const [i, s] of world.sig.entries()) {
    pushStep(`deliverSig(${s.from}->${s.to}:${s.msg.type}#${s.msg.epoch})`, (w, peers) => {
      const item = take(w.sig, i);
      const fx = of(peers, item.to).send(item.msg);
      applyEffects(w, item.to, fx, opts);
    });
    // Loss of signal
    if (world.budgets.losses > 0) {
      pushStep(`loseSig(${s.from}->${s.to}:${s.msg.type})`, w => {
        w.sig.splice(i, 1);
        w.budgets.losses -= 1;
      });
    }
    // Duplicate signal delivery (without removing from bag)
    if (world.budgets.dups > 0) {
      pushStep(`dupSig(${s.from}->${s.to}:${s.msg.type})`, (w, peers) => {
        w.budgets.dups -= 1;
        const fx = of(peers, s.to).send(clone(s.msg));
        applyEffects(w, s.to, fx, opts);
      });
    }
  }

  // 2. Open ready data channels (only if answerer is still on matching bootEpoch & have-remote-offer)
  for (const [i, po] of world.pendingOpen.entries()) {
    pushStep(`dcOpen(${po.pair}#${po.connId})`, (w, peers) => {
      const item = take(w.pendingOpen, i);
      const ansState = of(peers, item.answerer).state();
      const ansConn = ansState.conns[item.offerer];
      if (ansState.bootEpoch === item.remoteBoot && ansConn && ansConn.connId > 0
        && ansConn.state === 'have-remote-offer') {
        const fxA = of(peers, item.offerer).send({
          type: 'rtc.dc.open', peer: item.answerer, connId: item.connId,
        });
        applyEffects(w, item.offerer, fxA, opts);
        const fxB = of(peers, item.answerer).send({
          type: 'rtc.dc.open', peer: item.offerer, connId: ansConn.connId,
        });
        applyEffects(w, item.answerer, fxB, opts);
      }
    });
  }

  // 3. Fire retry timer
  if (world.budgets.timers > 0) {
    for (const [i, tk] of world.timers.entries()) {
      pushStep(`timer(${tk})`, (w, peers) => {
        w.budgets.timers -= 1;
        const item = take(w.timers, i);
        const sep = item.indexOf('|');
        const pid = item.slice(0, sep);
        const key = item.slice(sep + 1);
        applyEffects(w, pid, of(peers, pid).send({ type: 'timer.fire', key }), opts);
      });
    }
  }

  // 4. Deliver any in-flight DC message (reordering!)
  for (const [i, d] of world.dc.entries()) {
    pushStep(`deliverDc(${d.from}->${d.to}:${d.payload.kind})`, (w, peers) => {
      const item = take(w.dc, i);
      const fx = of(peers, item.to).send({ type: 'dc.msg', from: item.from, payload: item.payload });
      applyEffects(w, item.to, fx, opts);
    });
    if (!d.reliable && world.budgets.losses > 0) {
      pushStep(`loseUnrel(${d.from}->${d.to})`, w => {
        w.dc.splice(i, 1);
        w.budgets.losses -= 1;
      });
    }
  }

  // 5. Crash and return with saved snapshot (tests both negotiation reboot and ackedNeverLost)
  if (world.budgets.crashes > 0) {
    for (const id of world.ids) {
      const shouldCrash = world.scenario === 'neg2'
        ? (of(world.peers, id).conns.some(([, c]) => c.state === 'open') || world.sig.length > 0)
        : (world.acked.some(oid => oid.startsWith(id + ':')));
      if (!shouldCrash) {
        continue;
      }
      pushStep(`crashReturn(${id})`, (w, peers) => {
        w.budgets.crashes -= 1;
        const snap = w.saved[id] || of(peers, id).snapshot();
        const rebuilt = Peers.create({
          me: id,
          now: () => w.clock,
          limits: opts.limits,
          fault: opts.fault || null,
          snapshot: snap,
        });
        /** @type {Record<string, string>} */
        const vouched = {};
        for (const pid of w.ids) {
          vouched[pid] = 'key:' + pid;
        }
        const fx = rebuilt.send({ type: 'room.join', room: 'r', members: w.ids, vouched });
        peers[id] = rebuilt;
        w.timers = w.timers.filter(tk => !tk.startsWith(id + '|'));
        w.pendingOpen = w.pendingOpen.filter(po => po.offerer !== id && po.answerer !== id);
        // Crash closes the dead peer's TCP connection to the server, dropping any undelivered push.
        w.serverInFlight = w.serverInFlight.filter(x => x.from !== id);
        w.serverSyncReq = w.serverSyncReq.filter(x => x.from !== id);
        applyEffects(w, id, fx, opts);
      });
    }
  }

  // 6. Scenario-specific op / server / hostile actions
  if (world.scenario === 'ops3') {
    const rootTarget = 'p0:1';
    // Create initial root item on p0
    if (world.budgets.creates > 0 && !world.acked.includes(rootTarget)) {
      pushStep('create(p0)', (w, peers) => {
        w.budgets.creates -= 1;
        w.clock += 1;
        const fx = of(peers, 'p0').send({ type: 'op.local', kind: 'create', room: 'r', text: 'v0', at: w.clock });
        applyEffects(w, 'p0', fx, opts);
      });
    }
    // Concurrent edits by p1 and p2 once they know p0:1
    if (world.budgets.edits > 0) {
      for (const id of ['p1', 'p2']) {
        const hasRoot = of(world.peers, id).ops.some(([k]) => k === rootTarget);
        const alreadyEdited = of(world.peers, id).ops.some(([, o]) => o.author === id && o.kind === 'edit');
        if (hasRoot && !alreadyEdited) {
          pushStep(`edit(${id})`, (w, peers) => {
            w.budgets.edits -= 1;
            w.clock += 1;
            const fx = of(peers, id).send({
              type: 'op.local',
              kind: 'edit',
              target: rootTarget,
              text: `edit-by-${id}`,
              at: w.clock,
            });
            applyEffects(w, id, fx, opts);
          });
        }
      }
    }
    // Delete by p0 once root exists
    if (world.budgets.deletes > 0 && world.acked.includes(rootTarget)
      && !world.deleted.includes(rootTarget)) {
      pushStep('delete(p0)', (w, peers) => {
        w.budgets.deletes -= 1;
        w.clock += 1;
        const fx = of(peers, 'p0').send({ type: 'op.local', kind: 'delete', target: rootTarget, at: w.clock });
        applyEffects(w, 'p0', fx, opts);
      });
    }
    // Server comes up / processes uploads / flaps
    if (world.budgets.serverFlaps > 0 && world.acked.length > 0) {
      for (const id of ['p0']) {
        if (!of(world.peers, id).serverOnline) {
          pushStep(`serverUp(${id})`, (w, peers) => {
            w.budgets.serverFlaps -= 1;
            applyEffects(w, id, of(peers, id).send({ type: 'server.up' }), opts);
          });
        } else {
          pushStep(`serverDown(${id})`, (w, peers) => {
            w.budgets.serverFlaps -= 1;
            applyEffects(w, id, of(peers, id).send({ type: 'server.down' }), opts);
          });
        }
      }
    }
    for (const [i, it] of world.serverInFlight.entries()) {
      pushStep(`serverDeliver(${it.from}:${it.op.id})`, (w, peers) => {
        const item = take(w.serverInFlight, i);
        const oid = item.op.id;
        w.serverPushCount[oid] = (w.serverPushCount[oid] || 0) + 1;
        if (!w.serverStored.includes(oid)) {
          w.serverStored.push(oid);
        }
        applyEffects(w, item.from, of(peers, item.from).send({ type: 'server.ack', id: oid }), opts);
      });
    }
    // Server processes sync only after any earlier in-flight pushes from the same peer.
    for (const [i, req] of world.serverSyncReq.entries()) {
      if (world.serverInFlight.some(x => x.from === req.from)) {
        continue;
      }
      pushStep(`serverHave(${req.from})`, (w, peers) => {
        const item = take(w.serverSyncReq, i);
        const have = item.ids.filter(id => w.serverStored.includes(id));
        applyEffects(w, item.from, of(peers, item.from).send({ type: 'server.have', ids: have }), opts);
      });
    }
  }

  if (world.scenario === 'hostile2') {
    // Inject forged op (bad signature) into p1
    if (world.budgets.forges > 0) {
      pushStep('injectForged(p0->p1)', (w, peers) => {
        w.budgets.forges -= 1;
        /** @type {PeerOp} */
        const badOp = {
          id: 'p0:99',
          author: 'p0',
          seq: 99,
          hlc: { ts: 999, c: 0 },
          deps: [],
          kind: 'create',
          target: 'p0:99',
          room: 'r',
          text: 'forged payload',
          sig: 'sig:FORGED_INVALID',
        };
        w.forgedIds.push(badOp.id);
        const fx = of(peers, 'p1').send({ type: 'dc.msg', from: 'p0', payload: { kind: 'op', op: badOp } });
        applyEffects(w, 'p1', fx, opts);
      });
    }
    // Flood slow peer p1 (without calling rtc.dc.drain) past maxQueue
    if (world.budgets.slowFloods > 0) {
      pushStep('slowFlood(p0->p1)', (w, peers) => {
        w.budgets.slowFloods -= 1;
        w.clock += 1;
        const fx = of(peers, 'p0').send({
          type: 'op.local',
          kind: 'create',
          room: 'r',
          text: 'flood',
          at: w.clock,
        });
        // Drop outbound delivery to simulate paused/slow p1 (no drain!)
        for (const e of fx) {
          if (e.type === 'op.ack' && !w.acked.includes(e.id)) {
            w.acked.push(e.id);
          }
        }
      });
    }
  }

  if (world.scenario === 'hostile3') {
    // (what it gives need not be what an op may have: that is the attack)
    const signHostile = (/** @type {number} */ seq, /** @type {Partial<Record<keyof PeerOp, unknown>>} */ more) => {
      /** @type {PeerOp} */
      const op = JSON.parse(JSON.stringify({
        id: `p0:${seq}`,
        author: 'p0',
        seq,
        hlc: { ts: world.clock + 1, c: 0 },
        deps: [],
        kind: 'create',
        target: `p0:${seq}`,
        room: 'r',
        text: 'ok',
        ...more,
      }));
      return { ...op, sig: Peers.defaultSign(op, 'p0') };
    };
    // Attack 3: future clock years ahead
    if (world.budgets.clockSkew > 0) {
      pushStep('hostileClockSkew(p0->p1)', (w, peers) => {
        w.budgets.clockSkew -= 1;
        const op = signHostile(1, { hlc: { ts: w.clock + 365 * 86400000 * 10, c: 0 } });
        const fx = of(peers, 'p1').send({ type: 'dc.msg', from: 'p0', payload: { kind: 'op', op } });
        applyEffects(w, 'p1', fx, opts);
      });
    }
    // Attack 4: spoof another peer's presence
    if (world.budgets.spoofPresence > 0) {
      pushStep('hostileSpoofPresence(p0->p1:as-p2)', (w, peers) => {
        w.budgets.spoofPresence -= 1;
        const data = {
          who: 'p2',
          clock: { ts: w.clock + 10, c: 0 },
          point: { id: 'spoofed', x: 9, y: 9 },
        };
        const fx = of(peers, 'p1').send({ type: 'dc.msg', from: 'p0', payload: { kind: 'presence', data } });
        applyEffects(w, 'p1', fx, opts);
      });
    }
    // Attack 5: create op targeting honest peer p1's note
    if (world.budgets.hijackCreate > 0) {
      pushStep('hostileHijackCreate(p0->p1:p1:1)', (w, peers) => {
        w.budgets.hijackCreate -= 1;
        const op = signHostile(2, { target: 'p1:1', text: 'hijacked', hlc: { ts: w.clock + 5, c: 0 } });
        const fx = of(peers, 'p1').send({ type: 'dc.msg', from: 'p0', payload: { kind: 'op', op } });
        applyEffects(w, 'p1', fx, opts);
      });
    }
    // Attack 6: unsigned extra field attached to signed op
    if (world.budgets.extraField > 0) {
      pushStep('hostileExtraField(p0->p1)', (w, peers) => {
        w.budgets.extraField -= 1;
        const op = { ...signHostile(3, { text: 'clean' }), junk: 'UNSIGNED_EXTRA' };
        const fx = of(peers, 'p1').send({ type: 'dc.msg', from: 'p0', payload: { kind: 'op', op } });
        applyEffects(w, 'p1', fx, opts);
      });
    }
    // Attack 7: non-string object text and oversized text
    if (world.budgets.badText > 0) {
      pushStep('hostileBadText(p0->p1)', (w, peers) => {
        w.budgets.badText -= 1;
        const objOp = signHostile(4, { text: { evil: 1 } });
        const bigOp = signHostile(5, { text: 'x'.repeat(opts.limits.maxTextBytes + 64) });
        const fx1 = of(peers, 'p1').send({
          type: 'dc.msg', from: 'p0', payload: { kind: 'op', op: objOp },
        });
        applyEffects(w, 'p1', fx1, opts);
        const fx2 = of(peers, 'p1').send({
          type: 'dc.msg', from: 'p0', payload: { kind: 'op', op: bigOp },
        });
        applyEffects(w, 'p1', fx2, opts);
      });
    }
    // Attack 8: offers from unvouched strangers (enough to exceed maxMesh if accepted)
    if (world.budgets.strangers > 0) {
      pushStep('hostileStrangers(x0..x7->p1)', (w, peers) => {
        w.budgets.strangers -= 1;
        for (let i = 0; i < 8; ++i) {
          const offer = {
            type: /** @type {const} */ ('sig.offer'), from: 'stranger' + i, bootEpoch: 1, epoch: 10001, connId: 1, sdp: '',
          };
          const fx = of(peers, 'p1').send(offer);
          applyEffects(w, 'p1', fx, opts);
        }
      });
    }
  }

  if (world.scenario === 'hostileEquiv') {
    // Attack 11: equivocation — hostile p0 signs two different ops with the same id p0:1
    if (world.budgets.equivocate > 0) {
      pushStep('hostileEquivocate(p0->p1:one,p0->p2:two)', (w, peers) => {
        w.budgets.equivocate -= 1;
        w.equivocated = true;
        const mk = (/** @type {string} */ text) => {
          /** @type {PeerOp} */
          const op = {
            id: 'p0:1',
            author: 'p0',
            seq: 1,
            hlc: { ts: w.clock + 1, c: 0 },
            deps: [],
            kind: 'create',
            target: 'p0:1',
            room: 'r',
            text,
            sig: '',
          };
          return { ...op, sig: Peers.defaultSign(op, 'p0') };
        };
        const one = mk('one');
        const two = mk('two');
        const fx1 = of(peers, 'p1').send({
          type: 'dc.msg', from: 'p0', payload: { kind: 'op', op: one },
        });
        applyEffects(w, 'p1', fx1, opts);
        const fx2 = of(peers, 'p2').send({
          type: 'dc.msg', from: 'p0', payload: { kind: 'op', op: two },
        });
        applyEffects(w, 'p2', fx2, opts);
      });
    }
  }

  return next;
}

/**
 * Run bounded breadth-first search over `scenario` (`'neg2' | 'ops3' | 'hostile2'`).
 * Returns `{ ok, scenario, fault, states, rawExpanded, maxDepth, ms, violation, trace }`.
 * @param {Scenario} scenario @param {CheckOptions} [userOpts] @returns {CheckResult}
 */
export function checkScenario(scenario, userOpts = {}) {
  const t0 = performance.now();
  /** @type {Record<Scenario, Partial<Budgets>>} */
  const defaultBudgets = {
    neg2: { losses: 1, dups: 1, timers: 1, crashes: 1 },
    ops3: {
      losses: 0, dups: 0, timers: 0, crashes: 1,
      creates: 1, edits: 2, deletes: 1, serverFlaps: 3,
    },
    hostile2: { losses: 0, dups: 0, timers: 0, crashes: 0, forges: 1, slowFloods: 6 },
    hostile3: {
      losses: 0, dups: 0, timers: 0, crashes: 0,
      clockSkew: 1, spoofPresence: 1, hijackCreate: 1,
      extraField: 1, badText: 1, strangers: 1,
    },
    hostileEquiv: { losses: 0, dups: 0, timers: 0, crashes: 0, equivocate: 1 },
  };
  /** @type {Check} */
  const opts = {
    fault: userOpts.fault || null,
    maxStates: userOpts.maxStates || (scenario === 'neg2' ? 30000 : 15000),
    maxBag: userOpts.maxBag || 8,
    useSymmetry: userOpts.useSymmetry !== undefined ? userOpts.useSymmetry : scenario === 'ops3',
    limits: Object.assign(
      {
        maxMesh: 6, maxOps: 64, maxQueue: 3, maxPendingServer: 32,
        maxPresence: 16, maxTextBytes: 512, maxMsgBytes: 2048,
        maxClockSkewMs: 300000, retryMs: 100, maxRetries: 3, syncBatch: 8,
      },
      userOpts.limits || {}
    ),
    budgets: Object.assign({}, NOTHING, defaultBudgets[scenario], userOpts.budgets || {}),
  };

  const root = makeInitialWorld(scenario, opts);
  const visited = new Set([hashWorld(root, opts.useSymmetry)]);
  /** @type {{ world: World, depth: number, parent: number, action: string }[]} */
  const queue = [{ world: root, depth: 0, parent: -1, action: 'init' }];
  let head = 0;
  let maxDepth = 0;
  let rawExpanded = 0;

  const traceOf = (/** @type {number} */ idx) => {
    /** @type {string[]} */
    const out = [];
    for (let at = queue[idx]; at; at = queue[at.parent]) {
      out.push(at.action);
    }
    return out.reverse();
  };

  while (head < queue.length && visited.size <= opts.maxStates) {
    const curIdx = head++;
    const node = queue[curIdx];
    if (!node) {
      break;
    }
    if (node.depth > maxDepth) {
      maxDepth = node.depth;
    }

    const safetyFail = checkSafety(node.world, opts);
    if (safetyFail) {
      return {
        ok: false,
        scenario,
        fault: opts.fault,
        states: visited.size,
        rawExpanded,
        maxDepth,
        ms: performance.now() - t0,
        violation: safetyFail,
        trace: traceOf(curIdx),
      };
    }

    if (scenario === 'neg2') {
      const liveFail = checkNegotiationLiveness(node.world, opts);
      if (liveFail) {
        return {
          ok: false,
          scenario,
          fault: opts.fault,
          states: visited.size,
          rawExpanded,
          maxDepth,
          ms: performance.now() - t0,
          violation: liveFail,
          trace: traceOf(curIdx),
        };
      }
    }

    const children = expandWorld(node.world, opts);
    rawExpanded += children.length;
    for (const ch of children) {
      const h = hashWorld(ch.world, opts.useSymmetry);
      if (!visited.has(h)) {
        visited.add(h);
        queue.push({ world: ch.world, depth: node.depth + 1, parent: curIdx, action: ch.action });
      }
    }
  }

  return {
    ok: true,
    scenario,
    fault: opts.fault,
    states: visited.size,
    rawExpanded,
    maxDepth,
    exhausted: head >= queue.length,
    ms: performance.now() - t0,
    violation: null,
    trace: [],
  };
}

/** Run all clean scenarios plus all 15 seeded fault checks. @param {Partial<Record<Scenario, CheckOptions>>} [userOpts] */
export function runAllChecks(userOpts = {}) {
  /** @type {Scenario[]} */
  const scenarios = ['neg2', 'ops3', 'hostile2', 'hostile3', 'hostileEquiv'];
  const clean = scenarios
    .map(sc => checkScenario(sc, userOpts[sc] || {}));
  const faults = SEEDED_FAULTS.map(spec => {
    const res = checkScenario(spec.scenario, {
      ...(userOpts[spec.scenario] || {}),
      fault: spec.fault,
    });
    const caught = !res.ok && res.violation && res.violation.property === spec.property;
    return { ...spec, caught, res };
  });
  return { clean, faults };
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const out = runAllChecks();
  let bad = 0;
  for (const r of out.clean) {
    console.log(
      `[check ${r.scenario}] ${r.ok ? 'PASS' : 'FAIL'} states=${r.states} `
      + `raw=${r.rawExpanded} depth=${r.maxDepth} (${r.ms.toFixed(0)} ms)`
    );
    if (!r.ok) {
      ++bad;
      console.log(`  violation=${r.violation.property}: ${r.violation.detail}`);
      console.log(`  shortest trace (${r.trace.length}): ${r.trace.join(' -> ')}`);
    }
  }
  for (const f of out.faults) {
    const tLen = f.res.trace.length;
    console.log(
      `[fault ${f.fault} -> ${f.property}] ${f.caught ? 'CAUGHT' : 'MISSED'} `
      + `states=${f.res.states} traceLen=${tLen} (${f.res.ms.toFixed(0)} ms)`
    );
    if (!f.caught) {
      ++bad;
    }
  }
  process.exit(bad ? 1 : 0);
}
