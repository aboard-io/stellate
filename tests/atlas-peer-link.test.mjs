// What a page does with one who means it harm on a direct line, and that nothing written is lost without a
// word (ui/lib/atlas/peer-link.js over the real peers.js). Keys and signatures are real; the server is a
// script, and the RTCPeerConnection one that says what the test says, so that the other side can send what no
// browser would.
// Run: node tests/atlas-peer-link.test.mjs [part of a name]
// MIT
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

/** @typedef {import('../ui/lib/atlas/peers.js').PeerOp} PeerOp @typedef {import('../ui/lib/atlas/peers.js').Raw<PeerOp>} RawOp */
/** @typedef {import('../ui/lib/atlas/peer-link.js').LinkOpts} LinkOpts @typedef {import('../ui/lib/atlas/peer-link.js').LinkWord} LinkWord */
/** @typedef {import('../ui/lib/atlas/peer-link.js').Kept} Kept @typedef {import('../ui/lib/atlas/peer-link.js').Told} Told */
/** @template {LinkWord['type']} T @typedef {LinkWord & { type: T }} Word */
/** a channel, and what the page said on it. The page puts `onopen` and `onmessage` there
 * @typedef {{ readyState: string, bufferedAmount: number, got: unknown[], send(d: string): void, onopen(): void,
 *   onmessage(e: { data: unknown }): void }} Channel */
/** @typedef {Awaited<ReturnType<typeof someone>>} Someone */

const need = createRequire(import.meta.url);
/** @type {typeof import('../ui/lib/atlas/peers.js')} */ const P = need('../ui/lib/atlas/peers.js');
/** @type {typeof import('../ui/lib/atlas/peer-link.js')} */ const L = need('../ui/lib/atlas/peer-link.js');
const only = process.argv[2] || '';
const { subtle } = globalThis.crypto;
const utf8 = new TextEncoder();
const text64 = (/** @type {ArrayBuffer} */ buf) => Buffer.from(buf).toString('base64url');
const wait = (/** @type {number} */ ms) => new Promise(ok => setTimeout(ok, ms));
/** What stands in for a thing of a browser, or for a whole map: the same object, and it must have what is asked for by name.
 * @template T @param {unknown} v @param {(keyof T)[]} uses @returns {v is T} */
const has = (v, uses) => (typeof v === 'object' || typeof v === 'function') && v !== null && uses.every(k => k in v);
/** @template T @param {unknown} part @param {(keyof T)[]} uses what the code under test asks of it @returns {T} */
const standIn = (part, ...uses) => { assert(has(part, uses)); return part; };

/**
 * @template T
 * @param {string} what
 * @param {() => T | false | 0 | '' | null | undefined} fn
 * @returns {Promise<T>}
 */
async function until(what, fn, ms = 4000) {
  const end = Date.now() + ms;
  for (;;) {
    const v = fn();
    if (v) {
      return v;
    }
    assert.ok(Date.now() < end, 'never came: ' + what);
    await wait(5);
  }
}

/** Someone with a key of their own, who can sign what they like. @param {string} who @param {Kept | null} [had] */
async function someone(who, had = null) {
  const keys = had ? had.keys : await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true,
    ['sign', 'verify']);
  const key = had ? had.key : text64(await subtle.exportKey('raw', keys.publicKey));
  const id = had ? had.me : await L.peerName(who, key);
  const sign = async (/** @type {RawOp} */ op) => {
    const body = utf8.encode('atlas-op\nall\n' + P.canonicalOpBody(op));
    const sig = await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, keys.privateKey, body);
    return { ...op, sig: text64(sig) };
  };
  const op = (/** @type {number} */ seq, /** @type {RawOp} */ more = {}) => sign({
    id: `${id}:${seq}`,
    author: id,
    seq,
    hlc: { ts: Date.now(), c: 0 },
    deps: [],
    kind: 'create',
    target: `${id}:${seq}`,
    room: 'all',
    place: 'f:a.js',
    text: 'x',
    ...more,
  });
  return { id, key, who, sign, op, told: { peer: id, who, role: 'editor', key } };
}

/** A page: `sent` to the server, `lines` it made, `refused`, `missed` and `states` as it was told. @param {Partial<LinkOpts>} opts */
function page(opts = {}) {
  /** @type {LinkWord[]} */ const sent = [];
  /** @type {Rtc[]} */ const lines = [];
  /** @type {Parameters<NonNullable<LinkOpts['refused']>>[0][]} */ const refused = [];
  /** @type {Parameters<NonNullable<LinkOpts['missed']>>[0][]} */ const missed = [];
  /** @type {string[]} */ const states = [];
  /** @type {Map<string, Kept>} */ const records = new Map();
  class Rtc {
    connectionState = 'new';
    remote = false;
    closed = false;
    /** @type {{ direction: string, receiver: { track: { kind: string } } }[]} */ places = [];
    /** @type {Channel | undefined} */ ops;
    /** @type {Channel | undefined} */ here;
    /** @type {Channel | undefined} */ media;
    /** @type {unknown} */ localDescription;

    constructor() {
      p.lines.push(this);
    }

    createDataChannel(/** @type {'ops' | 'here' | 'media'} */ name) {
      /** @type {unknown[]} */ const got = [];
      /** @type {Channel} */ const ch = { readyState: 'connecting', bufferedAmount: 0, got, send: d => { got.push(JSON.parse(d)); }, onopen() {}, onmessage() {} };
      this[name] = ch;
      return ch;
    }

    addTransceiver(/** @type {string} */ kind, /** @type {{ direction: string }} */ o) {
      const t = { ...o, receiver: { track: { kind } } };
      this.places.push(t);
      return t;
    }

    async createOffer() { return { type: 'offer', sdp: 'o' }; }

    async createAnswer() { return { type: 'answer', sdp: 'a' }; }

    async setLocalDescription(/** @type {unknown} */ d) { this.localDescription = d; }

    async setRemoteDescription() { this.remote = true; }

    async addIceCandidate() {}

    close() { this.closed = true; }
  }
  const link = L.create({
    peers: P,
    RTCPeerConnection: standIn(Rtc, 'prototype'),
    send: m => { p.sent.push(JSON.parse(JSON.stringify(m))); },
    refused: r => p.refused.push(r),
    missed: m => p.missed.push(m),
    state: s => p.states.push(s.what),
    store: {
      load: async () => [...p.records.values()],
      save: async (_, r) => {
        if (p.noStore) {
          throw new Error('full');
        }
        // (as the real one does with one that is gone)
        if (r.gone) {
          p.records.delete(r.me);
        } else {
          p.records.set(r.me, structuredClone(r));
        }
      },
    },
    ...opts,
  });
  const hear = (/** @type {unknown} */ m) => p.link.hear(m);
  /** @template {LinkWord['type']} T @param {T} type */
  const of = type => p.sent.filter(/** @returns {m is Word<T>} */ m => m.type === type);
  const texts = () => p.link.items().filter(i => !i.deleted).map(i => i.text).sort();
  /** Let it in, with these others in the room; and those whose keys only the server remembers.
   * @param {Someone[]} others @param {Someone[]} gone */
  const enter = async (others = [], gone = []) => {
    const n = p.of('rtc.join').length;
    p.hear({ type: 'hello', who: 'ann', role: 'editor', people: others.map(o => ({ id: o.who })) });
    const j = await until('its join', () => p.of('rtc.join')[n]);
    p.me = { peer: j.peer, who: 'ann', role: 'editor', key: j.key };
    const all = [p.me, ...others.map(o => o.told)];
    const keys = Object.fromEntries([...all, ...gone.map(o => o.told)].map(o => [o.peer, o]));
    p.hear({ type: 'rtc.peers', room_id: 'all', peers: all, keys });
  };
  /** A line to one of them, open: `say` anything on it, `got` what the page said. @param {Someone} who */
  const line = async who => {
    const o = await until('a call', () => p.of('rtc.offer').filter(m => m.to === who.id).at(-1));
    const pc = p.lines.at(-1);
    assert(pc);
    const { ops, here } = pc;
    p.hear({ type: 'rtc.answer', from: who.id, epoch: o.epoch, boot: 1, sdp: 'a' });
    await until('the answer taken', () => pc.remote);
    assert(ops && here);
    ops.readyState = 'open';
    here.readyState = 'open';
    ops.onopen();
    const raw = (/** @type {unknown} */ d) => (pc.closed ? null : ops.onmessage({ data: d }));
    const say = (/** @type {unknown} */ m) => raw(JSON.stringify(m));
    return { pc, got: ops.got, raw, say, op: (/** @type {unknown} */ op) => say({ kind: 'op', op }) };
  };
  /** @type {Told} */ const me = { peer: '', who: '', role: '', key: '' };
  const p = { sent, lines, refused, missed, states, records, noStore: false, link, hear, of, texts, enter, line, me };
  return p;
}

const tests = {
  async 'what is forged is not shown, not kept and not passed on; what is good still is'() {
    const [mal, bob, eve] = [await someone('mal'), await someone('bob'), await someone('eve')];
    const p = page();
    await p.enter([mal], [bob]);
    const l = await p.line(mal);
    const mine = p.link.write({ kind: 'create', place: 'f:a.js', text: 'ann wrote this' });
    const good = await mal.op(1, { text: 'good' });
    const bad = {
      'by bob, signed by mal': { ...await mal.sign({ ...await bob.op(1, { text: 'bad' }) }) },
      'signed, and then changed': { ...await mal.op(2), text: 'bad' },
      'not signed': { ...await mal.op(2, { text: 'bad' }), sig: '' },
      'by one nobody knows': await eve.op(1, { text: 'bad' }),
      'in the place of a note of ann\'s': await mal.op(2, { target: mine, text: 'bad' }),
      'a change to a note of ann\'s': await mal.op(2, { kind: 'edit', target: mine, text: 'bad' }),
      'the end of a note of ann\'s': await mal.op(2, { kind: 'delete', target: mine, text: undefined }),
      'of a year to come': await mal.op(2, { text: 'bad', hlc: { ts: 32503680000000, c: 0 } }),
      'counted past what a number holds': await mal.op(2, { text: 'bad', hlc: { ts: 1, c: 2 ** 53 } }),
      'of another room': await mal.op(2, { text: 'bad', room: 'other' }),
      'with an object for its text': await mal.op(2, { text: { bad: 1 } }),
      'too long': await mal.op(2, { text: 'bad'.repeat(12000) }),
      'numbered with a half': await mal.op(2.5, { text: 'bad' }),
      'with a name that is a list': { ...await mal.op(2, { text: 'bad' }), id: [mal.id + ':2'] },
      'with a thousand reasons': await mal.op(2, { text: 'bad', deps: Array(1000).fill(mine) }),
      'of a kind there is not': await mal.op(2, { text: 'bad', kind: 'grant' }),
    };
    for (const op of Object.values(bad)) {
      l.op(op);
    }
    l.op({ ...good, html: '<script>', junk: 'j'.repeat(1000) });
    await until('the good one', () => p.texts().includes('good'));
    assert.deepEqual(p.texts(), ['ann wrote this', 'good']);
    assert.ok(!p.link.items().some(i => i.deleted));
    await until('it is written down', () => p.link.status().saved);
    const kept = JSON.stringify([...p.records.values()].map(r => r.snapshot));
    assert.ok(!/bad|junk|script/.test(kept), kept.slice(0, 500));
    assert.ok(!/bad|junk|script/.test(JSON.stringify(l.got)));
    assert.ok(!l.pc.closed, 'one bad change ends the line');
    // (of those that may be someone's own words the page is told, so that it asks the server)
    const why = await until('what is not here', () => p.missed.length && p.missed.flatMap(m => m.reasons));
    assert.ok(why.includes('unvouched') && why.includes('clock-skew'), why.join());
    // (and what ann writes next is not of the year 3000)
    const [record] = p.records.values();
    assert.ok(record?.snapshot && record.snapshot.hlc.ts < Date.now() + 300000);
  },

  async 'nonsense on a line is nothing'() {
    const mal = await someone('mal');
    const p = page();
    await p.enter([mal]);
    const l = await p.line(mal);
    const deep = '['.repeat(20000) + ']'.repeat(20000);
    for (const d of ['', 'x', 'null', '7', '"op"', '[]', '{}', '{"kind":"op"}', '{"kind":"op","op":7}', deep,
      '{"kind":"op","op":{"hlc":null}}', '{"kind":"op","op":{"id":{},"hlc":{}}}', '{"kind":{}}',
      '{"kind":"sync.vc"}', '{"kind":"sync.vc","vc":7,"have":7}',
      '{"kind":"sync.vc","vc":null,"have":[{},null]}',
      '{"kind":"sync.vc","vc":{"__proto__":{"x":1},"constructor":9}}', '{"kind":"sync.more","x":1}',
      '{"kind":"presence"}', '{"kind":"presence","data":null}', '{"kind":"presence","data":{"who":{}}}',
      '{"kind":"server.ack","id":"x"}', '{"kind":"room.join","members":["x"]}']) {
      l.raw(d);
    }
    l.op(await mal.op(1, { text: 'after all that' }));
    await until('the next one', () => p.texts().includes('after all that'));
    assert.deepEqual(p.link.status().members.sort(), [p.me.peer, mal.id].sort());
    // (what is not text at all, or longer than anything is, ends it)
    l.raw(new ArrayBuffer(8));
    assert.ok(l.pc.closed);
  },

  async 'nobody says where someone else is, nor more than fits'() {
    const [mal, bob] = [await someone('mal'), await someone('bob')];
    const p = page();
    await p.enter([mal], [bob]);
    const l = await p.line(mal);
    const here = (/** @type {string} */ who, more = {}) => l.say({
      kind: 'presence',
      data: { who, clock: { ts: Date.now(), c: 0 }, point: { id: 'a', x: 0, y: 0 }, ...more },
    });
    here(bob.id);
    here(p.me.peer);
    here(mal.id, { view: 'v'.repeat(3000) });
    here(mal.id, { clock: { ts: Date.now() + 1e9, c: 0 } });
    assert.deepEqual(p.link.others(), []);
    here(mal.id);
    assert.deepEqual(p.link.others().map(o => o.who), ['mal']);
  },

  async 'a flood ends the line, and the next is not made at once'() {
    const mal = await someone('mal');
    const p = page();
    await p.enter([mal]);
    const l = await p.line(mal);
    for (let i = 0; i < 4000; ++i) {
      l.say({ kind: 'sync.more' });
    }
    assert.ok(l.pc.closed);
    assert.ok(l.got.length < 100, `${l.got.length} answers wait for one who reads none`);
    const n = p.lines.length;
    await wait(1200);
    assert.equal(p.lines.length, n, 'called again at once');
  },

  async 'calls from those who are not in the room are not answered'() {
    const p = page();
    await p.enter([]);
    for (let i = 0; i < 200; ++i) {
      p.hear({ type: 'rtc.offer', from: 'x~' + i, epoch: 10001, boot: 1, sdp: 'o' });
      p.hear({ type: 'rtc.ice', from: 'x~' + i, epoch: 10001, offerer: true, candidate: {} });
    }
    await wait(20);
    assert.equal(p.lines.length, 0);
    assert.equal(p.of('rtc.answer').length, 0);
    assert.equal(p.link.status().members.length, 1);
  },

  async 'two changes of one name: one is shown, and whoever wrote the other is told'() {
    const mal = await someone('mal');
    const p = page();
    await p.enter([mal]);
    const l = await p.line(mal);
    /** @type {[RawOp, RawOp]} */ const ops = [await mal.op(1, { text: 'to ann' }), await mal.op(1, { text: 'to the others' })];
    ops.forEach(l.op);
    await until('that it is seen', () => p.states.includes('conflict'));
    const win = P.hashOp(ops[0]) > P.hashOp(ops[1]) ? 'to ann' : 'to the others';
    assert.deepEqual(p.texts(), [win]);
    assert.equal(p.refused.length, 0, 'ann is told of a fault of someone else\'s');

    // (the same of ann's own: her browser was put back to an earlier day, and began to count again)
    p.link.write({ kind: 'create', place: 'f:a.js', text: 'today' });
    await until('written down', () => p.link.status().saved);
    const twin = await someone('ann', p.records.get(p.me.peer));
    l.op(await twin.op(1, { text: 'that day' }));
    const { reason, text } = await until('that one is lost', () => p.refused[0]);
    assert.equal(reason, 'conflict');
    const shown = p.texts().find(t => t !== win);
    assert.deepEqual([shown, text].sort(), ['that day', 'today']);
  },

  async 'one\'s own from before the record went back is counted, and given to the server'() {
    const mal = await someone('mal');
    const p = page();
    await p.enter([mal]);
    const l = await p.line(mal);
    await until('written down', () => p.records.size);
    const twin = await someone('ann', p.records.get(p.me.peer));
    l.op(await twin.op(1, { text: 'that day' }));
    await until('it is here', () => p.texts().includes('that day'));
    const id = p.link.write({ kind: 'create', place: 'f:a.js', text: 'today' });
    assert.equal(id, p.me.peer + ':2');
    const first = await until('it is given', () => p.of('op.push')[0]);
    assert.equal(first.op.text, 'that day');
  },

  async 'more than fits here is said, now and when there is a server to ask'() {
    const mal = await someone('mal');
    const p = page({ limits: { maxOps: 5 } });
    await p.enter([mal]);
    const l = await p.line(mal);
    p.hear({ type: 'state', state: 'down' });
    for (let i = 1; i <= 9; ++i) {
      l.op(await mal.op(i, { text: 'n' + i }));
    }
    const m = await until('that some is not here', () => p.missed[0]);
    assert.deepEqual(m, { reasons: ['full'], server: false });
    await p.enter([mal]);
    await until('it again', () => p.missed.some(x => x.server && x.reasons.includes('full')));
  },

  async 'what the server will not have comes back with its words; what it cannot take now is given again'() {
    const p = page();
    await p.enter([]);
    const id = p.link.write({ kind: 'create', place: 'f:nowhere.js', text: 'my words' });
    await until('it is given', () => p.of('op.push').length === 1);
    p.hear({ type: 'error', about: 'op.push', status: 429, error: 'Rate limit exceeded' });
    await until('it is given again', () => p.of('op.push').length === 2);
    p.hear({ type: 'op.nack', id, reason: 'Unknown target id', retryable: false });
    assert.deepEqual(p.refused.map(r => [r.id, r.reason, r.text]), [[id, 'Unknown target id', 'my words']]);
    const [item] = p.link.items();
    assert(item);
    assert.deepEqual([item.kept, item.refused], [false, true]);
    p.link.write({ kind: 'edit', target: p.me.peer + ':99', text: 'other words' });
    p.link.write({ kind: 'create', text: 'w'.repeat(40000) });
    assert.deepEqual(p.refused.slice(1).map(r => r.reason), ['nothing-there', 'text-too-large']);
    assert.equal(p.refused[1]?.text, 'other words');
    p.link.close();
    p.link.write({ kind: 'create', text: 'too late' });
    assert.equal(p.refused.at(-1)?.text, 'too late');
  },

  async 'a browser that keeps nothing says so, and says when it does again'() {
    const p = page();
    p.noStore = true;
    const warn = console.warn;
    console.warn = () => {};
    try {
      await p.enter([]);
      p.link.write({ kind: 'create', text: 'only here' });
      await until('it says so', () => p.states.includes('unsaved'));
      assert.equal(p.link.status().saved, false);
      p.noStore = false;
      p.link.write({ kind: 'create', text: 'and this' });
      await until('it is kept', () => p.link.status().saved);
      assert.ok(p.states.includes('saved'));
      assert.equal([...p.records.values()][0]?.snapshot?.ops.length, 2);
    } finally {
      console.warn = warn;
    }
  },

  async 'voice and screens: what is said of them is a few words, and too much ends the line'() {
    const mal = await someone('mal');
    /** @type {unknown[]} */ const told = [];
    /** @type {Parameters<NonNullable<LinkOpts['media']>['open']>[1][]} */ const opened = [];
    const p = page({ most: 6, media: {
      open: (peer, l) => { opened.push(l); told.push('open ' + peer); },
      heard: (_, msg) => { told.push(msg); },
      gone: peer => { told.push('gone ' + peer); },
    } });
    await p.enter([mal]);
    assert.equal(p.of('rtc.join')[0]?.most, 6);
    const { pc } = await p.line(mal), { media } = pc;
    assert(media);
    // (heard before its channel is open, it is nothing)
    media.onmessage({ data: '{"mic":"on"}' });
    media.readyState = 'open';
    media.onopen();
    const line = opened.at(-1);
    assert(line);
    assert.deepEqual(pc.places.map(t => [t.receiver.track.kind, t.direction]),
      [['audio', 'sendrecv'], ['video', 'sendrecv']]);
    assert.ok(line.audio === pc.places[0] && line.video === pc.places[1]);
    for (const d of ['', 'x', 'null', '7', JSON.stringify({ mic: 'on', junk: 'j'.repeat(300) })]) {
      media.onmessage({ data: d });
    }
    media.onmessage({ data: '{"mic":"on"}' });
    assert.deepEqual(told, ['open ' + mal.id, { mic: 'on' }]);
    line.say({ mic: 'muted', screen: false, hear: true });
    assert.deepEqual(media.got, [{ mic: 'muted', screen: false, hear: true }]);
    media.onmessage({ data: new ArrayBuffer(8) });
    assert.ok(pc.closed);
    assert.equal(told.at(-1), 'gone ' + mal.id);
    p.link.close();
  },

  async 'a room that is full, and hundreds of changes whose fate is not known, asked of a few at a time'() {
    const p = page();
    await p.enter([]);
    for (let i = 0; i < 450; ++i) {
      p.link.write({ kind: 'create', text: 'n' + i });
    }
    p.hear({ type: 'state', state: 'down' });
    const sent = p.of('op.sync').length;
    const pushes = p.of('op.push').length;
    await p.enter([]);
    /** @type {string[][]} */ const ask = [];
    const asked = () => p.of('op.sync').slice(sent).filter(x => x.req_id === 'mine');
    for (let turn = 0; turn < 3; ++turn) {
      const m = await until('a question', () => asked()[turn]);
      ask.push(m.ids);
      assert.equal(p.of('op.push').length, pushes, 'one is given before it is known');
      if (turn === 1) {
        // (asked too often: nothing is lost, it asks again)
        p.hear({ type: 'error', about: 'op.sync', req_id: 'mine', status: 429 });
        const n = await until('it again', () => asked()[2]);
        assert.deepEqual(n.ids, m.ids);
        p.sent.splice(p.sent.lastIndexOf(n), 1);
      }
      p.hear({ type: 'op.have', req_id: 'mine', ids: m.ids.slice(0, 199) });
    }
    assert.deepEqual(ask.map(a => a.length), [200, 200, 50]);
    // (it had all but one of the first two hundreds)
    assert.equal(p.link.status().owed, 2);
    await until('the first of those', () => p.of('op.push').length === pushes + 1);

    const q = page();
    q.hear({ type: 'hello', who: 'ann', role: 'editor', people: [] });
    await until('its join', () => q.of('rtc.join').length);
    q.hear({ type: 'error', about: 'rtc.join', status: 503, error: 'The room is full' });
    assert.equal(q.states.at(-1), 'full');
    q.link.write({ kind: 'create', text: 'outside' });
    assert.equal(q.link.status().owed, 1);
    q.link.close();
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
    await fn();
    console.log('ok   ' + name);
  } catch (e) {
    ++bad;
    console.log(`FAIL ${name}: ${String(e instanceof Error ? e.stack : e).split('\n').slice(0, 12).join('\n     ')}`);
  }
}
console.log(`atlas peer link: ${n - bad} of ${n} passed`);
process.exit(bad ? 1 : 0);
