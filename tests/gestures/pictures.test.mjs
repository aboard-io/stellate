// The hands of a picture that is a control (ui/kit/scene.js and classic-hands.js, held by ui/kit/hold.js), on a page of glass:
// a tap on a panel that scrolls presses; a quick hand ends where it was let go; a hand on the keys takes nothing back; what is
// taken back is as it was, in the picture too; two handles that part are each at their own place; and where a finger finds one.
import assert from 'node:assert/strict';
import { glass } from './glass.mjs';

const UNIT = { in: [{ name: 'low', lo: 0, hi: 1 }, { name: 'high', lo: 0, hi: 1 }, { name: 'mode', lo: 0, hi: 2 }] };
function page(scrolls = false) {
  const rack = v => ({ v: { low: 0.4, high: 0.45, mode: 0, ...v } }), M = { song: { micro: { a: rack() }, tracks: [{ patch: { rack: 'a' } }] } }, writes = [];
  let marked = null;
  const Doc = { mark: () => 0, gather() {}, provisional: () => { marked = M.song; return { keep() {}, cancel() { M.song = marked; } }; } };
  const g = glass(['ui/kit/plain.js', 'ui/kit/hold.js', 'ui/kit/reach.js', 'ui/kit/scene.js', 'ui/kit/classic-hands.js'], {
    S88: M, S88Doc: Doc, S88RackNet: { unitOf: () => UNIT }, S88RackStudio: { state: {} }, S88Classics: { kit: { word: () => '' } },
    S88Hosts: { at: () => ({ design: 'a' }), params: s => Object.entries(s.micro.a.v).map(([k, value]) => ({ key: 'n.i_' + k + '.v', node: 'n.i_' + k, value, min: 0, max: k === 'mode' ? 2 : 1, scale: 1 })) },
    S88C: { exec(_id, { set }) { writes.push(set); const v = { ...M.song.micro.a.v }; for (const [k, x] of Object.entries(set)) v[k.slice(4, -2)] = x; M.song = { ...M.song, micro: { a: { v } } }; } },
  });
  const { win, root } = g, box = g.el('section'), knobs = Object.keys(M.song.micro.a.v).map(k => ({ node: 'n.i_' + k, param: 'v', value: -1 }));
  root.append(box); Object.assign(box, { box: { left: 0, top: 0, width: 200, height: 100 }, offsetWidth: 200 });
  if (scrolls) Object.assign(box, { scrollHeight: 900, clientHeight: 100, scrolls: { overflowY: 'auto' } });
  return { ...g, box, win, writes, face: { name: 'X', node: 'n', module: { knobs } }, now: () => M.song.micro.a.v, finger: () => g.hand('touch') };
}
/** a scene with two handles that may meet and a button. Its parts are made by hand: this page reads no markup */
function scene(p) {
  const { win, box, el } = p, S = win.S88Scene, svg = el('svg'), part = (cls, more = {}) => { const e = el('g'); e.setAttribute('class', cls); for (const k in more) e.setAttribute(k, more[k]); return e; };
  svg.setAttribute('class', 'sc-scene'); box.append(svg); svg.append(part('sc-art'), part('sc-over'), part('sc-live'));
  const slide = (id, say) => ({ id, say, x: id, hit: 22, at: V => [200 * V(id), 40], art: () => '', to: px => ({ [id]: px / 200 }) }), presses = { id: 'mode', say: 'Mode', y: 'mode', hit: 22, at: () => [100, 80], art: () => '', press: V => ({ mode: ((Math.round(V.raw('mode')) + 1) % 3) / 2 }) };
  const made = S.make({ box: [0, 0, 200, 100], least: 22, art: () => '', grips: [slide('low', 'Low'), slide('high', 'High'), presses], apart: { of: ['low', 'high'], by: 46 } }), els = {};
  for (const id of ['low', 'high', 'mode']) { const e = els[id] = part('sc-grip', { 'data-sc': id }); e.append(part('sc-look')); svg.append(e); }
  svg.box = { left: 0, top: 0, width: 200, height: 100 }; els.mode.box = { left: 78, top: 58, width: 44, height: 44 };
  const see = made.tick(box, 0, p.face, null); see(); const at = id => +/translate\(([-\d.]+)/.exec(els[id].getAttribute('transform') || 'translate(NaN')[1];
  return { els, see, at };
}
const near = (a, b, why, by = 0.02) => assert.ok(Math.abs(a - b) <= by, `${why}: ${a}, not ${b}`);

{ const p = page(true), { els } = scene(p); p.finger().down(els.mode, 100, 80).up(); assert.equal(p.now().mode, 1, 'a quick tap on a panel that scrolls presses the button');
  p.finger().down(els.low, 80, 40).up(); assert.equal(p.writes.length, 1, 'and a handle that is only tapped stays'); }
{ const p = page(), { els } = scene(p), m = p.hand(); m.down(els.mode, 100, 80).move(104, 82).up(); assert.equal(p.now().mode, 1, 'a button is pressed though the hand rolled a little'); m.down(els.mode, 100, 80).move(180, 20).up(); assert.equal(p.now().mode, 1, 'and is not when it is let go beside it'); }
{ const p = page(), { els } = scene(p), m = p.hand(); m.down(els.low, 80, 40).move(100, 40).up({ clientX: 120 }); near(p.now().low, 0.6, 'a quick pull ends where it was let go'); }
{ const p = page(), { els, see, at } = scene(p); p.hand().down(els.low, 80, 40).move(20, 40); see(); near(p.now().low, 0.1, 'pulled'); p.key('Escape'); near(p.now().low, 0.4, 'Escape'); see(); const low = at('low');
  p.hand().down(els.low, 80, 40).move(90, 40).up(); near(p.now().low, 0.45, 'the next pull begins from what the song has'); near(low, 80, 'and the picture went back', 0.6); }
{ // a second finger takes a pull back; one on the keys does not, and a pull may begin while a key is down
  const p = page(), { els } = scene(p), key = p.el('button'); key.setAttribute('data-rk-key', '60'); p.root.append(key); const a = p.finger(), k = p.finger(), b = p.finger();
  k.down(key, 10, 90); a.down(els.low, 80, 40).move(120, 40); near(p.now().low, 0.6, 'with a key down a handle is pulled'); k.up(); a.move(130, 40); near(p.now().low, 0.65, 'and goes on when the key goes up'); k.down(key, 10, 90); a.move(140, 40).up(); near(p.now().low, 0.7, 'and when another goes down');
  k.up(); a.down(els.low, 140, 40).move(100, 40); b.down(p.box, 5, 5); near(p.now().low, 0.7, 'a second finger anywhere else takes it back'); a.up(); b.up(); p.wait(10); }
{ // two that meet: the second stood aside, and once it is pulled it is at its own place and the first steps aside
  const p = page(), { els, at } = scene(p); near(at('high') - at('low'), 46, 'they are apart', 0.2); const h = at('high'), m = p.hand(); m.down(els.high, h, 40).move(h + 8, 40); near(p.now().high, 0.49, 'its value goes as far as the hand'); m.move(h + 50, 40); near(at('high'), 200 * p.now().high, 'it is where it is', 0.6); m.move(h - 200, 40); near(p.now().high, 0, 'to its end'); assert.ok(at('high') >= 22 && at('low') <= 178, 'in the picture'); m.up(); }
{ // the hands of a drawn panel: two moves before the page has looked again
  const p = page(), { win, box, el } = p, H = win.S88ClassicHands.of(box, 0, p.face), e = el('g'), bead = el('circle'); bead.setAttribute('class', 'ch-bead'); e.append(bead); box.append(e); H.grip(e, { x: { k: 'low', per: 0.01, step: 0.01, key: -0.05 }, name: 'Low', says: () => '' });
  const m = p.hand(); m.down(e, 50, 50).move(90, 50, {}, 1).move(50, 50, {}, 1); near(p.now().low, 0.4, 'there and back in one frame'); m.up(); m.down(e, 50, 50).move(90, 50); near(H.val.low, 0.8, 'known at once'); p.key('Escape'); H.look(); near(H.val.low, 0.4, 'and taken back'); m.up();
  e.focus(); p.key('ArrowRight'); near(p.now().low, 0.35, 'a key may go the way the picture does'); }
{ // a finger that went up where nobody was told of it does not begin a pull
  const p = page(true), { els } = scene(p), f = p.finger(); f.down(els.low, 80, 40); p.win.hear(new p.win.Event('pointerup', { pointerId: 11, pointerType: 'touch', clientX: 80, clientY: 40 })); p.wait(400); assert.equal(p.win.S88Hold.held, false, 'nobody has hold of it'); }
{ const R = page().win.S88Reach, o = { w: 200, h: 100, touch: true }, q = (name, x, y) => ({ name, x, y });
  assert.equal(R.faults([q('a', 30, 30), q('b', 80, 30)], o).length, 0); assert.match(R.faults([q('a', 10, 30)], o)[0], /not all on the glass/); assert.match(R.faults([q('a', 30, 30), q('b', 60, 30)], o)[0], /30.0 px/); assert.equal(R.near([q('a', 30, 30), q('b', 60, 30)], 50, 30).name, 'b'); assert.equal(R.near([q('a', 30, 30)], 60, 30), null); }
console.log('ok   the hands of a picture: taps, quick pulls, keys held, what is taken back, and two that meet');
