// A second reader's tries at breaking ui/lib/atlas/peers.js: what its checker does not model. Each is one
// thing that should hold and says what goes wrong when it does not. Not in the gate (no .test in its name)
// while any fails.
// Run: node tests/atlas-peers-review.mjs [part of a name]   (PEERS=path/to/peers.js to try another copy)
// MIT
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

/** @typedef {import('../ui/lib/atlas/peers.js').Machine} Machine @typedef {import('../ui/lib/atlas/peers.js').PeerOp} PeerOp */
/** @typedef {import('../ui/lib/atlas/peers.js').PeerEffect} PeerEffect @typedef {import('../ui/lib/atlas/peers.js').PeerEvent} PeerEvent */
/** @typedef {import('../ui/lib/atlas/peers.js').PeerOpts} PeerOpts */

const other = process.env['PEERS'];
/** @type {typeof import('../ui/lib/atlas/peers.js')} */
const P = await import(other ? pathToFileURL(path.resolve(other)).href : '../ui/lib/atlas/peers.js');
const only = process.argv[2] || '';
const NOW = 1_800_000_000_000;

/** Machines, and between them a network that does what a real one does when nothing is wrong.
 * @param {string[]} names @param {Pick<PeerOpts, 'limits' | 'can'>} opts */
function world(names, opts = {}) {
  /** @type {Record<string, Machine>} */ const m = {};
  /** @type {[string, PeerEffect][]} */ const log = [];
  /** @type {Map<string, number>} */ const timers = new Map();
  /** @type {{ from: string, op: PeerOp }[]} */ const pushes = [];
  /** @type {{ to: string, event: PeerEvent }[]} */ const air = [];
  /** @type {Set<string>} */ const deaf = new Set();
  const w = {
    now: NOW,
    m,
    log,
    timers,
    pushes,
    /** what is on its way */
    air,
    signals: true,
    /** which way signals are lost: `a>b` */
    deaf,
    drain: true,
  };
  const keys = Object.fromEntries(names.map(n => [n, 'key:' + n]));
  const one = (/** @type {string} */ n) => { const x = w.m[n]; if (!x) throw new Error('missing peer ' + n); return x; };
  /** @param {string} n @param {Partial<PeerOpts>} extra */
  const make = (n, extra = {}) => w.m[n] = P.create({ me: n, now: () => w.now, ...opts, ...extra });
  /** @param {string} n @param {PeerEffect[]} fx */
  const act = (n, fx) => {
    for (const f of fx) {
      w.log.push([n, f]);
      if (f.type === 'sig.send') {
        if (w.signals && !w.deaf.has(n + '>' + f.to)) {
          w.air.push({ to: f.to, event: { ...f.msg } });
        }
      } else if (f.type === 'rtc.setRemoteAnswer') {
        // the browser connects the two, and each hears that its channel is open
        w.air.push({ to: n, event: { type: 'rtc.dc.open', peer: f.peer, connId: f.connId } });
        const c = w.m[f.peer]?.state().conns[n];
        if (c) {
          w.air.push({ to: f.peer, event: { type: 'rtc.dc.open', peer: n, connId: c.connId } });
        }
      } else if (f.type === 'dc.send') {
        /** @type {unknown} */ const payload = JSON.parse(JSON.stringify(f.payload));
        w.air.push({ to: f.peer, event: { type: 'dc.msg', from: n, payload } });
      } else if (f.type === 'timer.set') {
        w.timers.set(n + '|' + f.key, w.now + f.ms);
      } else if (f.type === 'timer.clear') {
        w.timers.delete(n + '|' + f.key);
      } else if (f.type === 'server.push') {
        w.pushes.push({ from: n, op: f.op });
      }
    }
  };
  /** @param {string} n @param {PeerEvent} e */
  const send = (n, e) => {
    const fx = one(n).send(e);
    act(n, fx);
    return fx;
  };
  const settle = () => {
    for (let turn = 0; turn < 200; ++turn) {
      while (w.air.length) {
        const item = w.air.shift();
        if (!item) break;
        const { to, event } = item;
        if (w.m[to]) {
          send(to, event);
        }
      }
      if (w.drain) {
        for (const n of Object.keys(w.m)) {
          for (const p of Object.keys(one(n).state().conns)) {
            send(n, { type: 'rtc.dc.drain', peer: p });
          }
        }
      }
      if (!w.air.length) {
        return;
      }
    }
    throw new Error('it never settles');
  };
  /** Let time pass, with its timers. @param {number} ms */
  const pass = ms => {
    const end = w.now + ms;
    for (;;) {
      settle();
      const next = [...w.timers].filter(([, at]) => at <= end).sort((a, b) => a[1] - b[1])[0];
      if (!next) {
        break;
      }
      w.timers.delete(next[0]);
      w.now = Math.max(w.now, next[1]);
      const [n, key] = [next[0].slice(0, next[0].indexOf('|')), next[0].slice(next[0].indexOf('|') + 1)];
      send(n, { type: 'timer.fire', key });
    }
    w.now = end;
  };
  const join = (who = names) => {
    for (const n of who) {
      send(n, { type: 'room.join', room: 'r', members: who, vouched: keys });
    }
  };
  /** @param {string} n @param {string} text */
  const note = (n, text) => {
    w.now += 1;
    const ack = send(n, { type: 'op.local', kind: 'create', room: 'r', text, at: w.now })
      .find(f => f.type === 'op.ack');
    assert(ack);
    return ack.id;
  };
  const texts = (/** @type {string} */ n) => Object.values(one(n).view()).filter(i => !i.deleted).map(i => i.text).sort();
  /** @param {string} a @param {string} b */
  const open = (a, b) => one(a).state().conns[b]?.state === 'open' && one(b).state().conns[a]?.state === 'open';
  /** a signed change. What is in `more` may be wrong on purpose
   * @param {string} author @param {number} seq @param {import('../ui/lib/atlas/peers.js').Raw<PeerOp>} more */
  const op = (author, seq, more = {}) => {
    const op = {
      id: `${author}:${seq}`,
      author,
      seq,
      hlc: { ts: w.now, c: 0 },
      deps: [],
      kind: /** @type {const} */ ('create'),
      target: `${author}:${seq}`,
      room: 'r',
      text: 'x',
      ...more,
    };
    return { ...op, sig: P.defaultSign(op, author) };
  };
  names.forEach(n => make(n));
  return Object.assign(w, { one, make, act, send, settle, pass, join, note, texts, open, op });
}

const tests = {
  // ---------------------------------------------------------------- not everything arrives
  'forty notes written alone all reach someone met later'() {
    const w = world(['a', 'b']);
    w.send('a', { type: 'room.join', room: 'r', members: ['a'], vouched: { a: 'key:a', b: 'key:b' } });
    for (let i = 0; i < 40; ++i) {
      w.note('a', 'n' + i);
    }
    w.join();
    w.pass(60000);
    assert.ok(w.open('a', 'b'), 'they did not meet');
    assert.equal(w.texts('b').length, 40, `b has ${w.texts('b').length} of 40 after a quiet minute`);
  },

  'a burst longer than the queue arrives once there is room'() {
    const w = world(['a', 'b']);
    w.join();
    w.settle();
    for (let i = 0; i < 100; ++i) {
      w.note('a', 'n' + i);
    }
    w.pass(60000);
    assert.equal(w.texts('b').length, 100, `b has ${w.texts('b').length} of 100 after a quiet minute`);
  },

  'someone who comes after a note was deleted gets all that was written after it'() {
    const w = world(['a', 'b']);
    w.send('a', { type: 'room.join', room: 'r', members: ['a'], vouched: { a: 'key:a', b: 'key:b' } });
    const gone = w.note('a', 'deleted');
    w.send('a', { type: 'op.local', kind: 'delete', target: gone, at: ++w.now });
    for (let i = 0; i < 10; ++i) {
      w.note('a', 'n' + i);
    }
    w.join();
    w.pass(60000);
    const s = w.one('b').state();
    assert.equal(w.texts('b').length, 10);
    assert.equal(s.deferredCount, 0, 'the delete waits for good for a note that nobody will send');
    assert.equal(s.vc['a'], 12, `b says it has the first ${s.vc['a'] || 0} of 12, and is sent the rest for ever`);
  },

  'what was refused for want of room is said, not lost in silence'() {
    const w = world(['a', 'b'], { limits: { maxOps: 5 } });
    w.join();
    w.settle();
    for (let i = 0; i < 9; ++i) {
      w.note('a', 'n' + i);
    }
    w.log.length = 0;
    w.pass(5000);
    const said = w.log.some(([n, f]) => n === 'b' && /reject|full|drop|limit/.test(f.type));
    assert.ok(w.texts('b').length === 9 || said, `b has ${w.texts('b').length} of 9 and nothing says so`);
  },

  // ---------------------------------------------------------------- lines that never come back
  'two whose offers were lost for a while still meet afterwards'() {
    const w = world(['a', 'b']);
    w.signals = false;
    w.join();
    w.pass(30000);
    w.signals = true;
    w.pass(300000);
    assert.ok(w.open('a', 'b'), 'neither calls again: ' + JSON.stringify(w.one('a').state().conns));
  },

  'one side finds the line dead long before the other, and they still meet again'() {
    for (const [early, late] of /** @type {const} */ ([['a', 'b'], ['b', 'a']])) {
      const w = world(['a', 'b']);
      w.join();
      w.settle();
      assert.ok(w.open('a', 'b'));
      const line = w.one(early).state().conns[late];
      assert(line);
      w.send(early, { type: 'rtc.dc.close', peer: late, connId: line.connId });
      w.pass(30000);
      // (what a browser does: ICE gives up on this side half a minute later)
      const c = w.one(late).state().conns[early];
      if (!w.open('a', 'b') && c && c.state === 'open') {
        w.send(late, { type: 'rtc.dc.close', peer: early, connId: c.connId });
      }
      w.pass(300000);
      const [sa, sb] = [w.one('a').state().conns['b']?.state, w.one('b').state().conns['a']?.state];
      assert.ok(w.open('a', 'b'), `${early} first: a ${sa}, b ${sb}`);
    }
  },

  'a page that crashes twice before it saves again is still called back'() {
    const w = world(['a', 'b']);
    const snap = w.one('a').snapshot();
    const keys = { a: 'key:a', b: 'key:b' };
    w.make('a', { snapshot: snap });
    w.join();
    w.settle();
    assert.ok(w.open('a', 'b'));
    const saves = w.log.flatMap(([n, f]) => n === 'a' && f.type === 'persist.save' ? [f.snapshot] : []);
    // (nothing told the page to save, so the second time begins from the same record)
    w.make('a', { snapshot: saves.length ? saves.at(-1) : snap });
    w.air.length = 0;
    w.log.length = 0;
    w.send('a', { type: 'room.join', room: 'r', members: ['a', 'b'], vouched: keys });
    w.settle();
    const again = w.log.some(([n, f]) => n === 'b' && f.type === 'rtc.setRemoteOffer');
    assert.ok(again, 'b takes the new offer for one it answered already, and keeps a line to nobody');
  },

  // ---------------------------------------------------------------- the server
  'changes whose fate is not known are asked about before later ones are given'() {
    const w = world(['a']);
    w.send('a', { type: 'room.join', room: 'r', members: ['a'], vouched: { a: 'key:a' } });
    w.send('a', { type: 'server.up' });
    const id = w.note('a', 'first');
    w.send('a', { type: 'server.down' });
    w.send('a', { type: 'op.local', kind: 'edit', target: id, text: 'second', at: ++w.now });
    w.pushes.length = 0;
    const fx = w.send('a', { type: 'server.up' });
    assert.ok(fx.some(f => f.type === 'server.sync'));
    assert.equal(w.pushes.length, 0,
      'the edit is given while it is not known whether the server has the note: it is refused, and lost');
  },

  'a note that is said to be taken is given to the server in the end, however many wait'() {
    const w = world(['a'], { limits: { maxPendingServer: 10 } });
    w.send('a', { type: 'room.join', room: 'r', members: ['a'], vouched: { a: 'key:a' } });
    let taken = 0;
    for (let i = 0; i < 15; ++i) {
      taken += w.send('a', { type: 'op.local', kind: 'create', room: 'r', text: 'n' + i, at: ++w.now })
        .some(f => f.type === 'op.ack') ? 1 : 0;
    }
    /** @type {Set<string>} */ const given = new Set();
    w.send('a', { type: 'server.up' });
    for (let i = 0; i < 40 && w.pushes.length; ++i) {
      const pushed = w.pushes.shift();
      if (!pushed) break;
      const { op } = pushed;
      given.add(op.id);
      w.send('a', { type: 'server.ack', id: op.id });
    }
    assert.equal(given.size, taken, `${taken} were taken and ${given.size} given`);
  },

  // ---------------------------------------------------------------- clocks
  'one machine with its clock years ahead does not carry everyone\'s with it'() {
    const w = world(['a', 'b']);
    w.join();
    w.settle();
    const year3000 = 32503680000000;
    const op = w.op('a', 1, { hlc: { ts: year3000, c: 0 } });
    w.send('b', { type: 'dc.msg', from: 'a', payload: { kind: 'op', op } });
    w.note('b', 'mine');
    assert.ok(w.one('b').state().hlc.ts < NOW + 7 * 86400000,
      'b writes in the year ' + new Date(w.one('b').state().hlc.ts).getFullYear() + ', and so will all it meets');
  },

  'a clock that goes back does not put an answer before what it answers'() {
    const w = world(['a', 'b']);
    w.join();
    w.settle();
    const id = w.note('a', 'first');
    w.settle();
    w.now -= 3600000;
    w.send('b', { type: 'op.local', kind: 'edit', target: id, text: 'later', at: w.now });
    w.settle();
    assert.deepEqual(w.texts('a'), ['later']);
    assert.deepEqual(w.texts('b'), ['later']);
  },

  // ---------------------------------------------------------------- what others may say
  'nobody says where someone else is'() {
    const w = world(['a', 'b', 'c']);
    w.join();
    w.settle();
    const data = { who: 'c', clock: { ts: NOW * 2, c: 0 }, point: { id: 'here', x: 0, y: 0 } };
    w.send('b', { type: 'dc.msg', from: 'a', payload: { kind: 'presence', data } });
    w.send('c', { type: 'presence.local', at: w.now, point: { id: 'there', x: 1, y: 1 } });
    w.settle();
    const point = w.one('b').state().presence['c']?.point;
    assert.equal(point && typeof point === 'object' && 'id' in point ? point.id : undefined, 'there', 'a put c elsewhere, and c cannot say otherwise');
  },

  'a create makes its own thing and not another\'s'() {
    const w = world(['a', 'b', 'm']);
    w.join();
    w.settle();
    const id = w.note('a', 'what a wrote');
    w.settle();
    const op = w.op('m', 1, { target: id, text: 'what m wants', hlc: { ts: w.now + 5, c: 0 } });
    w.send('b', { type: 'dc.msg', from: 'm', payload: { kind: 'op', op } });
    const v = w.one('b').view()[id];
    assert(v);
    assert.deepEqual([v.author, v.text], ['a', 'what a wrote'], `it is now by ${v.author}: ${v.text}`);
  },

  'a change carries nothing that is not signed'() {
    const w = world(['a', 'b', 'c']);
    w.join();
    w.settle();
    w.log.length = 0;
    const op = { ...w.op('a', 1), junk: 'j'.repeat(100000), html: '<script>' };
    w.send('b', { type: 'dc.msg', from: 'a', payload: { kind: 'op', op } });
    const kept = JSON.stringify(w.one('b').snapshot()).length;
    assert.ok(kept < 50000, `${kept} B kept, and passed on to c, of which the signature says nothing`);
  },

  'the text of a change is text, and no longer than one may be'() {
    const w = world(['a', 'b']);
    w.join();
    w.settle();
    [{ toString: 1 }, 'x'.repeat(5e6)].forEach((text, i) => {
      w.send('b', { type: 'dc.msg', from: 'a', payload: { kind: 'op', op: w.op('a', i + 1, { text }) } });
    });
    for (const i of Object.values(w.one('b').view())) {
      assert.equal(typeof i.text, 'string', 'an object is given to the page as text');
      assert.ok(i.text.length <= 64 * 1024, `a text of ${i.text.length} is kept: maxMsgBytes is not read`);
    }
  },

  'two different changes of one name are noticed'() {
    // (two tabs with one name, or a page that lost its record: the same author, the same number, other
    // words)
    const w = world(['a', 'b', 'c']);
    w.join();
    w.settle();
    const [one, two] = ['one', 'two'].map(text => w.op('a', 1, { text }));
    const give = (/** @type {string} */ to, /** @type {string} */ from, /** @type {PeerOp | undefined} */ op) => w.send(to, { type: 'dc.msg', from, payload: { kind: 'op', op } });
    w.log.length = 0;
    give('b', 'a', one);
    give('c', 'a', two);
    w.settle();
    give('b', 'c', two);
    give('c', 'b', one);
    w.settle();
    const said = w.log.some(([, f]) => /forged|conflict|reject/.test(f.type));
    assert.ok(said || String(w.texts('b')) === String(w.texts('c')),
      `b has ${w.texts('b')}, c has ${w.texts('c')}, for good, and nobody is told`);
  },

  'offers from strangers do not fill the memory, nor end the mesh'() {
    const w = world(['a', 'b']);
    w.join();
    w.settle();
    for (let i = 0; i < 2000; ++i) {
      const offer = { type: /** @type {const} */ ('sig.offer'), from: 'x' + i, bootEpoch: 1, epoch: 10001, connId: 1, sdp: '' };
      w.one('a').send(offer);
    }
    const s = w.one('a').state();
    assert.ok(s.members.length <= 10 && Object.keys(s.conns).length <= 10,
      `${s.members.length} members and ${Object.keys(s.conns).length} lines nobody vouched for`);
    assert.equal(s.mode, 'mesh');
  },

  'what is remembered for good does not grow with every note ever deleted or given'() {
    const w = world(['a'], { limits: { maxOps: 50 } });
    w.send('a', { type: 'room.join', room: 'r', members: ['a'], vouched: { a: 'key:a' } });
    w.send('a', { type: 'server.up' });
    const size = () => JSON.stringify(w.one('a').snapshot()).length;
    const round = (/** @type {number} */ n) => {
      for (let i = 0; i < n; ++i) {
        const id = w.note('a', 'n');
        w.send('a', { type: 'op.local', kind: 'delete', target: id, at: ++w.now });
        while (w.pushes.length) {
          w.send('a', { type: 'server.ack', id: w.pushes.shift()?.op.id });
        }
      }
    };
    round(100);
    const first = size();
    round(400);
    assert.ok(size() < first * 2, `${first} B after 100 notes, ${size()} after 500, all written each time`);
  },

  // ---------------------------------------------------------------- the second reading
  'what one will not take does not go round for ever, nor keep the rest from them'() {
    // (b has much from someone who left, whose key the server has forgotten: c can take none of it)
    const w = world(['a', 'b', 'c']);
    const [now, b] = [w.now, w.one('b')];
    b.send({ type: 'server.vouch', peer: 'x', pubKey: 'key:x' });
    b.send({ type: 'room.join', room: 'r', members: ['b'], vouched: { b: 'key:b' } });
    for (let i = 1; i <= 40; ++i) {
      const op = w.op('x', i, { hlc: { ts: now - 1000 + i, c: 0 } });
      /** @type {PeerEvent} */ const ev = { type: 'server.msg', payload: { kind: 'op', op } };
      b.send(ev);
    }
    for (let i = 0; i < 40; ++i) {
      w.note('b', 'mine ' + i);
    }
    w.log.length = 0;
    w.join(['b', 'c']);
    w.pass(5000);
    const frames = w.log.filter(([, f]) => f.type === 'dc.send').length;
    assert.equal(w.texts('c').length, 40, `c has ${w.texts('c').length} of the 40 it could take`);
    assert.ok(frames < 300, `${frames} frames for 80 changes`);
  },

  'a clock is not carried off in many small steps either'() {
    const w = world(['a', 'b']);
    w.join();
    w.settle();
    for (let i = 1; i <= 500; ++i) {
      const ts = Math.max(w.one('b').state().hlc.ts, w.now) + 290000;
      const op = w.op('a', i, { hlc: { ts, c: 0 } });
      w.send('b', { type: 'dc.msg', from: 'a', payload: { kind: 'op', op } });
    }
    const ahead = (w.one('b').state().hlc.ts - w.now) / 60000;
    assert.ok(ahead <= 5, `b is ${ahead} minutes ahead after 500 changes`);
  },

  'after a change from a clock that is a little ahead, others still take what one writes'() {
    const w = world(['a', 'b']);
    w.join();
    w.settle();
    const op = w.op('a', 1, { hlc: { ts: w.now + 299999, c: Number.MAX_SAFE_INTEGER } });
    w.send('b', { type: 'dc.msg', from: 'a', payload: { kind: 'op', op } });
    const near = w.op('a', 1, { hlc: { ts: w.now + 299999, c: 5 } });
    w.send('b', { type: 'dc.msg', from: 'a', payload: { kind: 'op', op: near } });
    w.air.length = 0;
    const fx = w.send('b', { type: 'op.local', kind: 'create', room: 'r', text: 'mine', at: w.now });
    w.air.length = 0;
    // (a's own clock is ten seconds behind b's)
    w.now -= 10000;
    w.make('a');
    w.one('a').send({ type: 'room.join', room: 'r', members: ['a', 'b'], vouched: { a: 'key:a', b: 'key:b' } });
    const ack = fx.find(f => f.type === 'op.ack');
    assert(ack);
    const { op: mine } = ack;
    const got = w.one('a').send({ type: 'dc.msg', from: 'b', payload: { kind: 'op', op: mine } });
    assert.ok(!got.some(f => f.type === 'op.forged'), JSON.stringify(got.find(f => f.type === 'op.forged')));
  },

  'a page that comes back does not take a note deleted meanwhile for two notes of one name'() {
    const w = world(['a', 'b']);
    w.join();
    w.settle();
    const first = w.op('a', 1);
    const give = (/** @type {string} */ n, /** @type {PeerOp} */ op) => w.send(n, { type: 'dc.msg', from: 'a', payload: { kind: 'op', op } });
    give('b', first);
    give('b', w.op('a', 2, { kind: 'delete', target: 'a:1', text: undefined }));
    w.make('b', { snapshot: w.one('b').snapshot() });
    w.join();
    w.log.length = 0;
    give('b', first);
    assert.ok(!w.log.some(([, f]) => f.type === 'op.conflict'), 'it says that a wrote two different things');
  },

  'the longest name and the longest place that the server gives are taken'() {
    const who = 'n'.repeat(60) + '~' + 'k'.repeat(22);
    const w = world([who, 'b']);
    w.join();
    w.settle();
    const place = 'f:' + 'd/'.repeat(250) + 'a.js';
    const room = 'room:' + place;
    w.send(who, { type: 'op.local', kind: 'create', room, place, text: 'far down', at: w.now });
    w.settle();
    assert.deepEqual(w.texts('b'), ['far down']);
  },
};

let bad = 0;
let n = 0;
for (const [name, fn] of Object.entries(tests)) {
  if (!name.includes(only)) {
    continue;
  }
  ++n;
  try {
    fn();
    console.log('ok   ' + name);
  } catch (e) {
    ++bad;
    console.log(`FAIL ${name}: ${String(e instanceof Error ? e.message : e).split('\n')[0]}`);
  }
}
console.log(`peers, reviewed: ${n - bad} of ${n} hold`);
process.exit(bad ? 1 : 0);
