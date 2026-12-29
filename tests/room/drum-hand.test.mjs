// No browser. Use the actual cutting list, vector lettering, panel and rays.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import '../synth-look-data.mjs';
import { M, C, Doc, A, init } from '../hosts-kit.mjs';
const need = createRequire(import.meta.url);
for (const id of ['synth-panel', 'synth', 'synth-hand']) need('../../ui/room/'+id+'.js');
const { S88ClassicDrums: D, S88RoomSynth: Y, S88RoomHand: Hand, S88Tabletop: T } = window;
const noop = () => {};
await init(1);
await C.exec('room.use', { preset: 'first' });

async function add(face) {
  const track = M.song.tracks.length, before = Doc.history.length;
  await C.exec('room.add', { kind: 'synth', face, x: 120, y: 30 });
  assert.equal(Doc.history.length, before+1);
  const tr = M.song.tracks[track], machine = S88DrumMachines.of(tr);
  assert.equal(machine.id, face);
  const spec = S88Classics.defs[face], slot = tr.stands;
  const o = { ...spec.drums, machine, track, unit: face };
  const p = S88SynthPanel.panel(face, { graph: S88RackTracks.bare(face), track: tr });
  const look = S88SynthLook.make(face, p);
  const box = T.stands.caseOf(M.song, track);
  assert.deepEqual(look.size.map(n => Math.round(n*10)/10), box);
  Y.laid.set(slot, { kind: 'synth', look, fit: 1, up: T.lift(box),
    map: { x: [1,0], y: [1,0] } });
  return { slot, tr, o, p, look, box };
}

test('a blank song starts with a single bar on the drum track', () => {
  need('../../ui/daw-blank.js');
  const song = S88DawBlank();
  assert.deepEqual(song.tracks.map(t => t.patterns[0].len), [16, 32, 32, 32]);
});

for (const id of Object.keys(S88DrumMachines.defs)) {
  test(id + ' has live rows, named targets, room for a finger and eight different bars', async () => {
    const { slot, tr, o, p, look, box } = await add(id);
    assert.equal(tr.patterns.length, 8);
    assert.equal(new Set(tr.patterns.map(q => JSON.stringify(q.notes))).size, 8);
    assert(tr.patterns.every(q => q.len === 16 && q.notes.length > 4));
    const html = D.lane(o);
    assert.equal(html.match(/data-cl-pattern=/g).length, 16);
    for (const status of ['full', 'empty', 'current']) assert(html.includes('data-status="' + status + '"'));
    const screen = [], hits = [];
    const g = { setTransform: noop, fillText: t => screen.push(t), fillRect(x, y) {
      if (['#ffad55','#7affd4'].includes(this.fillStyle)) hits.push([x,y]);
    } };
    D.drawMap({ getContext: () => g, dataset: {} }, o, 0);
    assert.equal(hits.length, tr.patterns[0].notes.length);
    assert.equal(screen[0], o.machine.voices[0][0]);
    assert.deepEqual(screen.slice(5), p.rows);
    assert.equal(p.rows.length, o.machine.voices.length);
    const view = Y.view({ slot, box });
    assert(Math.abs(view.lean + look.lies.roll - Math.PI/2) < .00001);
    // Camera fits the working plane normal to the eye, below the toolbar.
    const px = Math.min((1440-32)/view.wide, (900-60-56-16)/view.high)*look.lies.scale;
    const caps = p.controls.filter(q => q.pad);
    assert.equal(caps.filter(q => q.param.startsWith('voice.')).length, p.rows.length+1);
    for (const q of p.controls) {
      assert(q.text && q.tip, q.param);
      if (q.pad) assert(q.text.split(' ').length <= 2, q.text);
    }
    const ink = [], print = S88SynthParts.print;
    S88SynthParts.print = () => {
      const a = print(), draw = a.word;
      a.word = (...args) => { ink.push(args); draw(...args); };
      return a;
    };
    try {
      for (const k of Object.keys(look.parts)) if (k.includes('type')) assert(look.parts[k]);
    } finally { S88SynthParts.print = print; }
    for (const q of p.controls) {
      const x = (q.x-p.w/2)*look.lies.scale;
      const z = (q.y-p.h)*look.lies.scale-look.lies.margin;
      for (const word of q.pad ? q.text.split(' ') : [q.text]) {
        const mark = ink.find(([t,a,b]) => t===word && Math.abs(x-a)<.01 &&
          Math.abs(b-z) < (q.pad ? 18 : 45)*look.lies.scale);
        assert(mark, q.param + ' ' + word);
        assert(mark[3]*px/look.lies.scale >= 11, q.param);
      }
    }
    for (const a of caps) {
      assert(a.tip && 2*a.r*px >= 40 && a.height*px >= 40, a.param);
      for (const b of caps) if (a !== b) {
        const dx = Math.max(0, Math.abs(a.x-b.x)-a.r-b.r);
        const dy = Math.max(0, Math.abs(a.y-b.y)-(a.height+b.height)/2);
        assert(Math.hypot(dx,dy) >= 23, a.param+' and '+b.param);
      }
    }
    if (id === 'club') for (const t of ['BASS DRUM','SNARE DRUM','START','STOP'])
      assert(ink.some(([text]) => text === t), t);
    Doc.undo();
  });
}

test('a first press and a near miss play the control, only bare case gets the ring', async () => {
  const { slot, look } = await add('club');
  const l = look.lies, c = Math.cos(l.roll), s = Math.sin(l.roll);
  const ray = (k, x, z) => k !== slot ? null : {
    from: [x, Y.laid.get(slot).up+l.y+100.5*c-z*s, l.z+100.5*s+z*c], dir: [0,-c,-s] };
  const rings = [], zoom = [], presses = [];
  window.S88Plain ||= {};
  window.S88RoomLive = { on: { slot }, press(k, x, y) {
    if (y < 0) return null;
    presses.push([x,y]);
    return { end: noop, move: noop, name: 'key' };
  } };
  const room = { pick: () => ({ id: 'g'+slot }), held: noop, state: { unit: 1800 } };
  let selected = false;
  const hand = Hand.make({ table: () => A.tabletop(), room, stand: { line: ray },
    mine: () => selected, choose: () => { selected = true; },
    chosen: k => rings.push(k), approach: k => zoom.push(k),
    paint: noop, linger: noop, says: noop, run: noop });
  const tap = (xy, pointerType = 'mouse') => {
    const e = { pointerId: 1, pointerType, type: 'pointerup', preventDefault: noop };
    if (hand.begin(e, xy, false)) hand.end(e);
    else hand.tap(xy, pointerType === 'touch', slot);
  };
  for (const q of l.controls.filter(q => q.drum)) {
    tap([q.x, q.z]);
    tap([q.x, q.z], 'touch');
    assert.equal(rings.length, 0, q.param);
  }
  const step = l.controls.find(q => q.param === 'step.3');
  tap([step.x + 1.45*step.r, step.z]);
  assert(Math.abs(presses.at(-1)[0] - (124+3*69)) < 23);
  tap([l.screens[0].x,l.screens[0].z]);
  assert.equal(rings.length, 0);
  // Bare vent rail, outside the working face.
  tap([0,-l.length+1]);
  assert.deepEqual(rings, [slot]);
  window.S88RoomLive.on = null;
  tap([step.x, step.z]);
  assert.equal(zoom.pop(), slot);
  window.S88RoomLive.on = { slot };
  room.state.unit = 425;
  tap([step.x, step.z]);
  tap([0,-l.length+1], 'touch');
  assert.deepEqual(zoom, [slot,slot]);
  assert.equal(rings.length, 1);
  Doc.undo();
});

test('an existing second page survives placement and a copy, and a new key always starts at 16', async () => {
  const { o } = await add('club'), t = o.track;
  const original = M.song.tracks[t];
  const pat = { ...original.patterns[0], len: 32, notes: [M.note({ n: 1, s: 30, v: 98 })] };
  C.exec('stand.leave', { t });
  Doc.dispatch([S88Ops.set(['tracks', t, 'patterns'], [pat])]);
  C.exec('stand.put', { t, kind: 'synth', x: 120, y: 30 });
  const tr = () => M.song.tracks[t];
  assert.deepEqual(tr().patterns[0], pat);
  D.lane(o);
  const state = D.stateOf(o);
  D.turnTo(state, 30);
  assert.match(D.lane(o), /data-cl-step="30"/);
  const before = Doc.history.length;
  D.run(o, 'pattern.key', { i: 63 });
  assert.equal(tr().cur, 63);
  assert.equal(tr().patterns.length, 64);
  assert.equal(tr().patterns[63].len, 16);
  assert.equal(tr().patterns[63].notes.length, 0);
  assert.equal(Doc.history.length, before+1);
  Doc.undo();
  assert.equal(tr().cur, 0);
  assert(tr().patterns.length < 64);
  // Exercise the buttons, replacing only the browser's DOM swap.
  let html = D.lane(o);
  const eventsByType = {}, at = S88Type.at;
  const box = { querySelector: () => null,
    addEventListener: (type, f) => { eventsByType[type] = f; } };
  const press = dataset => eventsByType.click({ target: { closest: () => ({ dataset }) } });
  try {
    S88Type.at = () => { html = D.lane(o); };
    D.bind({ querySelector: () => box }, o);
    for (let i = 0; i < 3; i++) press({ clDo: 'bank' });
    assert.match(html, /data-cl-pattern="63"/);
    press({ clDo: 'copy' });
    assert.equal(state.copy, 0);
    press({ clPattern: '63' });
    assert.equal(state.copy, null);
  } finally { S88Type.at = at; }
  assert.equal(tr().cur, 63);
  assert.deepEqual(tr().patterns[63].notes, pat.notes);
  assert.equal(tr().patterns[63].len, 32);
  assert.equal(Doc.history.length, before+1);
  assert(!C.can('pattern.key', { i: 64 }, { at: { track: t } }));
  Doc.undo();
  assert.deepEqual(tr().patterns[0], pat);
  const call = M.call, transport = M.transport, events = [];
  try {
    M.transport = { ...transport, playing: true };
    M.call = (...args) => events.push(args);
    D.run(o, 'pattern.key', { i: 25 });
    assert.equal(tr().cur, 0);
    assert.equal(tr().patterns[25].len, 16);
    assert.deepEqual(events.at(-1), ['queuePattern', t, 25]);
  } finally { M.call = call; M.transport = transport; A.followEngine(); }
});

// Exercise the live page with a changing panel and a recording texture store.
function livePage(buttons = []) {
  let now = 100, notify, parts = [];
  const box = { getBoundingClientRect: () => ({ left: 0, top: 0 }),
    querySelectorAll: selector => selector === 'canvas' ?
      parts.filter(e => e.is === 'glass').map(e => e.el) :
      buttons.filter(b => !b.disabled || !selector.includes('button:not(:disabled)')) };
  const stage = { style: {}, setAttribute: noop, querySelector: () => box, remove: noop };
  const root = {
    document: { createElement: () => stage, body: { append: noop } },
    performance: { now: () => now }, setInterval: noop, clearInterval: noop,
    MutationObserver: class { constructor(cb) { notify = cb; } observe() {} disconnect() {} },
    S88RoomHand: Hand, S88RoomPanel: { things: () => parts },
    S88Tabletop: { stands: { rackAt: () => ({}) } },
    S88RackStudio: { state: {}, still: () => ({ rack: {} }) },
    S88RackLamps: { list: () => [], watch: noop, stop: noop },
    S88: M, S88True: { sounds: () => false }
  };
  const file = new URL('../../ui/room/synth-live.js', import.meta.url);
  runInNewContext(readFileSync(file, 'utf8'), { window: root });
  const live = root.S88RoomLive, dropped = [];
  const room = { picture: from => ({ tex: from, again(next) { this.tex = next; },
    drop() { dropped.push(this.tex); } }) };
  const tend = () => live.tend(1, {}, 0, {}, room, noop);
  return { live, room, dropped, show(next) {
    parts = next;
    if (live.on) notify([{ type: 'childList' }]);
    now += 100;
    return tend();
  }, frame: target => notify([{ attributeName: 'data-dp-frames', target }]) };
}

test('changing voice knob counts preserves the animated glass across lane redraws', () => {
  const page = livePage();
  const canvas = (dataset = {}) => ({ is: 'glass', window: true,
    el: { isConnected: true, width: 20, height: 10, dataset } });
  const light = canvas({ dpFrames: '1', dpKind: 'light' }), puck = canvas();
  let map;
  for (const count of [4, 5, 3, 1, 4]) {
    const first = !map;
    if (map) map.el.isConnected = false;
    map = canvas();
    const knobs = Array.from({ length: count }, () => ({ is: 'knob', el: { isConnected: true } }));
    const q = page.show([...knobs, light, puck, map]);
    if (first) page.frame(light.el);
    for (const e of q.glasses) assert.equal(page.live.glass(1, e.i, page.room), e.el);
  }
  page.live.forget(1);
  assert.equal(page.dropped.length, 3);
});

test('disabled page and step caps absorb mouse and touch presses in live neighbors’ gutters', () => {
  const key = (top, disabled) => ({ disabled, closest: () => null,
    matches: s => s === ':disabled' && disabled,
    getBoundingClientRect: () => ({ left: 0, top, width: 66, height: 46 }),
    dispatchEvent: () => assert.fail('press escaped to another key') });
  const page = livePage([key(0,false), key(70,true), key(140,false)]);
  page.show([]);
  for (const touch of [false,true]) for (const y of [71,115])
    assert.equal(page.live.press(1, 33, y, touch, .5), null);
});
