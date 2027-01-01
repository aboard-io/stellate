// The bar and its menu with the real commands, document and transport behind the glass.
import assert from 'node:assert/strict';
import { begin } from '../../tools/compose/session.cjs';
import { glass, history } from './glass.mjs';

const { H, M, C } = await begin(), { S88App: A, S88Doc: D } = window;
const noop = () => {}, stub = () => ({ tick: noop, frame: noop, rest: noop, run: noop, plain: noop });
const g = glass(['ui/kit/hold.js', 'ui/kit/typed.js', 'ui/kit/plain.js', 'ui/right-click.js', 'ui/kit/frames.js', 'ui/daw-live.js', 'ui/daw.js'], {
  S88State: window.S88State, S88: M, S88App: A, S88Doc: D, S88C: C, S88Edits: window.S88Edits, S88Ops: window.S88Ops,
  S88L10n: { t: k => k, table: f => f }, S88Units: { bpm: v => v + ' BPM', percent: String },
  S88Settings: {}, S88Controls: {}, S88Performance: { tempoItems: () => [] }, S88FxFace: { follow: noop },
  S88DawTracks: stub, S88DawParts: stub, S88DawRows: stub, S88DawNotes: stub, S88DawSettings: stub,
  S88DawGrid: stub, S88DawMixer: stub, S88DawDevices: stub, S88Faults: { run: (f, ...a) => f?.(...a) }, S88ModLive: { renewed: noop },
  S88EnvelopeBox: { lend: noop }, S88FilterBox: { lend: noop }, S88KeptSong: { soon: noop, flush: noop },
  S88ModelPictures: {}, __S88_APP__: true, innerWidth: 1200, innerHeight: 900
});
const song = (bpm, tempo) => {
  const s = A.INIT.song();
  s.sections[0].bars = 16;
  D.load({ ...s, bpm, tempo });
};
const ramp = () => song(120, [{ bar: 0, bpm: 100, to: 'LINE' }, { bar: 8, bpm: 200, to: 'HOLD' }]);
ramp();
const daw = await g.win.S88Daw.lend(noop), P = g.win.S88Plain;
const speed = P.h('b', null, daw.tempoText()), button = daw.tempoNumber(speed);
g.root.append(button);
const find = g.doc.querySelector;
const slider = () => { daw.tempoMenu(button); const e = find('[data-k=bpm]'); e.box = { left: 0, top: 0, width: 200, height: 32 }; e.focus(); return e; };
const transport = (posSteps, mode = 'SONG', playing = true) => {
  H.statusPatch = { transport: { playing, posSteps, mode, bpm: 120 } };
  H.frames(); g.wait(20);
};
const here = () => M.song.tempo.map(p => p.bpm);
const test = (name, check) => {
  try { check(); console.log('ok  ', name); }
  catch (e) { console.log('FAIL', name, e); process.exitCode = 1; }
  finally { g.win.S88Hold.cancel(); P.closeMenu(); transport(0, 'SONG', false); daw.goBar(0); }
};
test('tempo keys use the current point and keep intervening edits', () => {
  ramp(); slider(); g.key('ArrowUp'); P.closeMenu();
  C.exec('tempo.point', { bar: 12, bpm: 404 });
  daw.goBar(8); slider(); g.key('ArrowUp');
  assert.deepEqual(here(), [101.5, 203, 406]);
});
test('a late first point scales the lead-in too', () => {
  song(120.5, [{ bar: 4, bpm: 80, to: 'HOLD' }]);
  C.exec('tempo.here', { bar: 4, value: 100 });
  assert.equal(M.song.bpm, 150.625);
  assert.equal(daw.tempoText(), '150.63');
});
test('Escape and a second finger restore the exact lane and Redo', () => {
  for (const touch of [false, true]) {
    ramp();
    const before = history(M, D, () => C.exec('song.bpm', { value: 130 }));
    const hand = g.hand(touch ? 'touch' : 'mouse').down(slider(), 10, 10).move(30, 10);
    assert.equal(here()[0], 120);
    if (touch) g.hand('touch').down(g.root, 10, 100).up(); else g.key('Escape');
    hand.move(40, 10).up(); g.wait(20); before.finish(false);
  }
});
test('open tempo follows playback and holds the place first touched', () => {
  ramp(); const line = slider();
  transport(96);
  assert.equal(line.stands(), 175);
  assert.match(button.getAttribute('aria-label'), /175 BPM/);
  const hand = g.hand().down(line, 10, 10);
  transport(128); hand.move(11, 10).up();
  assert.ok(Math.abs(M.tempoAt(M.song, 96) - 176) < .001);
  assert.equal(line.stands(), daw.tempoNow());
});
test('the lane limits the whole factor and the menu shows what was reached', () => {
  song(120, [{ bar: 0, bpm: 100, to: 'LINE' }, { bar: 8, bpm: 600 }]);
  daw.goBar(4); const line = slider(); g.key('End');
  assert.deepEqual(here(), [166.667, 1000]);
  assert.equal(line.stands(), daw.tempoNow());
  assert.ok(find('[data-k=tempo2]').disabled);
  g.key('Home'); assert.deepEqual(here(), [1, 6]);
  assert.ok(find('[data-k="tempo0.5"]').disabled);
});
test('stopped tempo and taps use the ruler', () => {
  ramp(); daw.goBar(8); C.exec('tempo.here', { value: 160 });
  assert.deepEqual(here(), [80, 160]);
  C.exec('song.tapTempo'); H.wait(500); C.exec('song.tapTempo');
  assert.deepEqual(here(), [60, 120]);
});
test('a run of taps measures one place, even on a ramp', () => {
  ramp();
  const start = H.K.now() + 100;
  for (let i = 0; i < 6; ++i) {
    transport(i * 8); H.wait(start + i * 500 - H.K.now()); C.exec('song.tapTempo');
  }
  assert.deepEqual(here(), [120, 240]);
  assert.equal(D.history.length, 1);
});
test('a looping pattern uses the base tempo and stops within its section', () => {
  ramp(); daw.U.loop = true; daw.U.k = 0;
  transport(33 * 16, 'PATTERN');
  assert.equal(daw.tempoNow(), 120);
  C.exec('tempo.here', { value: 150 });
  assert.equal(M.song.bpm, 150);
  transport(0, 'SONG', false);
  assert.equal(daw.where(), 1); daw.U.loop = false;
});
test('tempo points use engine cells and repeat at song length', () => {
  song(120, [{ bar: 4.01, bpm: 80 }]);
  assert.equal(M.tempoAt(M.song, 64), 80);
  assert.equal(M.tempoAt(M.song, window.S88Edits.songBars(M.song) * 16), 120);
});
test('Shift changes the next delta only and a drag cannot outlive Undo or a load', () => {
  ramp();
  const hand = g.hand().down(button, 0, 20).move(100, 20).move(102, 20, { shiftKey: true });
  assert.equal(here()[0], 150.1);
  D.undo(); hand.move(110, 20).up();
  assert.deepEqual(here(), [100, 200]);
  hand.down(button, 0, 20).move(20, 20); song(121, []); hand.move(30, 20).up();
  assert.equal(M.song.bpm, 121); assert.deepEqual(here(), []);
});

test('a small touch drag survives long press and a keyboard click still opens', () => {
  song(120, []);
  const hand = g.hand('touch').down(button, 10, 20).move(10, 14);
  g.wait(550); assert.equal(M.song.bpm, 123);
  hand.move(460, 20).up(); assert.equal(M.song.bpm, 1000);
  button.dispatchEvent(new g.win.Event('click', { detail: 0 }));
  assert.ok(find('[data-k=bpm]'));
});
test('the stopped clock reuses the displayed tempo', () => {
  ramp(); g.wait(32);
  const read = M.tempoAt; let calls = 0;
  M.tempoAt = (...args) => { calls++; return read(...args); };
  try { g.wait(100); assert.equal(calls, 0); daw.goBar(4); g.wait(32); assert.equal(speed.textContent, '150'); }
  finally { M.tempoAt = read; }
});
test('closing the menu cancels its drag before the pointer can edit invisibly', () => {
  ramp();
  const hand = g.hand().down(slider(), 10, 10).move(30, 10);
  P.closeMenu(); hand.move(40, 10).up();
  assert.deepEqual(here(), [100, 200]);
  assert.equal(D.history.length, 0);
});
