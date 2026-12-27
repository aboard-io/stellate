// One hand carries a chip or reorders effects. The chip is offered both a real destination and a control with no route.
// The grip crosses its neighbour and comes back. In a scrolling strip a touch first has to win the control.
import assert from 'node:assert/strict';
import { pairs } from '../../ui/lib/command-graph/index.js';
import { begin } from '../../tools/compose/session.cjs';
import { glass, history, walk } from './glass.mjs';

const { M, C } = await begin(), D = window.S88Doc, t = 2;
await C.run('song.init');
for (const type of ['DRIVE', 'FILTER']) C.exec('insert.add', { t, type });
const song = JSON.stringify(M.song);
const rows = pairs({ kind: ['chip', 'device'], by: ['mouse', 'pen', 'touch'], scroll: [false, true], reverse: [false, true] });
const waits = c => c.by === 'touch' && c.scroll;
function machine(c) {
  const touch = c.by === 'touch', lifts = touch && c.kind === 'chip', stop = { up: 'rest', cancel: 'rest', escape: 'lost', blur: 'lost', ...touch && { second: 'lost' } };
  return { start: 'rest', states: {
    rest: { down: waits(c) ? 'waiting' : 'pressed' },
    ...waits(c) && { waiting: { sideways: 'lost', across: 'pressed', settle: 'pressed', ...stop } },
    pressed: { shake: 'pressed', long: lifts ? 'lifted' : 'pressed', drag: 'away', ...stop },
    ...lifts && { lifted: { offer: 'over', miss: 'away', ...stop } },
    away: { offer: 'over', miss: 'away', ...stop },
    over: { miss: 'away', offer: 'over', ...stop },
    lost: { stray: 'lost', up: 'rest' },
  } };
}
const effects = () => M.song.tracks[t].inserts.map(q => q.type);
function start(c) {
  D.load(JSON.parse(song));
  const past = history(M, D, () => C.exec('insert.add', { t, type: 'PHASER' }));
  const calls = [], act = (id, ...a) => { calls.push(id); return C.exec(id, ...a); };
  const g = glass(['ui/kit/plain.js', 'ui/kit/hold.js', 'ui/kit/lfo-shape.js', 'ui/mod-table.js', 'ui/mod-drag.js', 'ui/daw-devices.js'], {
    S88: M, S88App: window.S88App, S88D: window.S88D, S88Units: { number: String }, S88Doc: D, S88L10n: window.S88L10n, S88C: { exec: act },
    innerWidth: 800, innerHeight: 600, MutationObserver: class { observe() {} disconnect() {} },
    S88DawRecord: { cards: () => [] }, S88DawTracks: { toUp: x => x }, S88SynthIcons: { of: () => ({}) }, S88DawMixing: () => ({ goesTo() {}, sentTo: () => [], buses: () => [] }), S88DawRacks: () => ({ card: () => null }),
  });
  const { win, root, doc } = g, { h } = win.S88Plain;
  const r = { c, g, past, calls, taps: 0, says: [], hand: g.hand(c.by), second: g.hand('touch'), x: c.reverse ? 350 : 150, sign: c.reverse ? -1 : 1 };
  let repaint = () => {};
  const helpers = { U: { t }, act, nice: s => s, color: () => 'red', paint: () => repaint(), playing: () => true, say(s) { r.says.push(s); } };
  const box = x => ({ top: 80, left: x - 30, width: 60, height: 40 });
  if (c.kind === 'chip') {
    const control = k => h('div', { role: 'slider', 'data-k': k, 'aria-label': k });
    r.yes = control('tracks.2.patch.cut'); r.no = control('master');
    r.grip = h('button'); r.src = c.reverse ? 3 : 2;
    root.append(r.grip, r.yes, r.no);
    r.yes.box = box(r.x + 200 * r.sign); r.no.box = box(r.x + 80 * r.sign);
    doc.elementsFromPoint = (x, y) => [r.yes, r.no].filter(e => Math.abs(x - e.box.left - 30) < 30 && Math.abs(y - 100) < 20);
    doc.elementFromPoint = (...p) => doc.elementsFromPoint(...p)[0];
    win.S88ModDrag(helpers).grab(r.grip, r.src, () => ++r.taps);
  } else {
    // Lay out just the two headers, leaving the production card-to-slot mapping intact.
    const dev = win.S88DawDevices({ ...helpers, TR: { midiInto: () => -1 }, Z: { instrument: () => [], eq() {} },
      K() {}, tint() {}, soundCards: () => [], fxCard: () => ({}),
      D: { lay(body, list) { for (const q of list.filter(Boolean)) body.append(h('div', {}, q.moves && h('header'))); } },
    });
    dev.draw(root);
    const slots = root.querySelectorAll('[data-slot]');
    slots.forEach((e, i) => { e.box = box(150 + 200 * i); e.offsetWidth = 60; });
    [r.card, r.next] = c.reverse ? slots.reverse() : slots;
    r.grip = r.card.querySelector('header');
    repaint = () => dev.draw(root);
  }
  if (c.scroll) Object.assign(r.grip.parentElement, { scrollWidth: 900, clientWidth: 500, scrolls: { overflowX: 'auto' } });
  return r;
}
const move = (r, by) => r.hand.move(r.x + by * r.sign, 100);
const does = {
  down: r => r.hand.down(r.grip, r.x, 100), shake: r => move(r, 2), settle: r => r.g.wait(236), long: r => r.g.wait(260),
  sideways: r => move(r, 30), across: r => r.hand.move(r.x, 105, {}, 1), drag: r => move(r, 80), offer: r => move(r, 210), miss: r => move(r, 80),
  escape: r => r.g.key('Escape'), blur: r => r.g.win.hear(new r.g.win.Event('blur')), cancel: r => r.hand.cancel(),
  second: r => r.second.down(r.g.root, 20, 20), stray(r) { r.g.wait(600); move(r, 210); },
  up(r) { r.second.up(); r.hand.up(); },
};
function look(r, { from, by, to }) {
  const { win, root, wait } = r.g, chip = r.c.kind === 'chip', carried = ['lifted', 'over', 'away'].includes(to);
  if (by === 'escape' || by === 'blur' || to === 'rest') wait(600);
  assert.equal(win.S88Hold.held, carried || to === 'pressed', 'wrong hold');
  if (chip) {
    assert.equal(!!root.querySelector('.mvtag'), carried, 'floating tag');
    assert.equal(r.grip.classList.contains('carried'), carried);
    assert.equal(r.yes.dataset.mv, carried ? 'yes' : undefined);
    assert.equal(r.no.dataset.mv, carried ? 'no' : undefined);
    assert.equal(r.yes.classList.contains('mvover'), to === 'over');
    assert.equal(r.no.classList.contains('mvover'), to === 'away');
  } else if (carried) {
    assert.ok(r.card.classList.contains('up'));
    assert.equal(r.next.classList.contains('gives'), to === 'over');
    assert.equal(r.card.style.transform, 'translateX(' + (r.hand.x - r.x) + 'px)');
  }
  if (!chip && to === 'lost') assert.ok(!root.querySelector('.up') && !root.querySelector('.gives'));
  const drop = by === 'up' && from === 'over';
  assert.equal(r.taps, Number(chip && by === 'up' && ['waiting', 'pressed'].includes(from)), 'press count');
  assert.deepEqual(r.calls, drop ? [chip ? 'mod.wire' : 'insert.move'] : []);
  if (to !== 'rest') return r.past.unchanged();
  assert.ok(!win.S88Plain.dragging && !win.S88Hold.several);
  if (chip) {
    if (drop) {
      const route = win.S88Movers.route({ t, pad: -1, id: 'CUTOFF' }, r.src);
      assert.equal(route?.r.amt, 25);
      assert.ok(root.querySelector('.mvbubble'), 'no amount offered');
    } else if (by === 'up' && from === 'away') assert.equal(r.says.length, 1);
  } else assert.deepEqual(effects(), drop ? ['FILTER', 'DRIVE'] : ['DRIVE', 'FILTER']);
  r.past.finish(drop);
}
await walk('carrying chips and devices', rows, machine, start, does, look);
