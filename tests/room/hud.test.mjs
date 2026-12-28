// Node tests for the 3D Room HUD kit (ui/room/hud/*) without a browser:
// - Plate layout for all 66 things (all controls present, no overlap, >= 44 px, phone <= 50% height)
// - Hit testing for slide, switch, choice, panel, ring, tray
// - Focus order & Escape step-back stack (never leaves room)
// - Springs convergence & reduced-motion snap
// - Menu & action ring verified against the live S88C command graph
// - Frame-time micro-benchmark for layout + springs + 3D emit
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { room } from './machine.mjs';

const HUD_FILES = [
  'ui/room/hud/springs.js',
  'ui/room/hud/label.js',
  'ui/room/hud/slide.js',
  'ui/room/hud/switch.js',
  'ui/room/hud/choice.js',
  'ui/room/hud/panel.js',
  'ui/room/hud/ring.js',
  'ui/room/hud/tray.js',
  'ui/room/hud/focus.js',
];

function rectsOverlap(a, b) {
  return a.x < b.x + b.w - 0.5 && a.x + a.w > b.x + 0.5
    && a.y < b.y + b.h - 0.5 && a.y + a.h > b.y + 0.5;
}

function assertNoOverlap(rects, label) {
  for (let i = 0; i < rects.length; ++i) {
    for (let j = i + 1; j < rects.length; ++j) {
      assert(
        !rectsOverlap(rects[i], rects[j]),
        `${label}: overlap between ${rects[i].tag} (${JSON.stringify(rects[i])}) and ${rects[j].tag} (${JSON.stringify(rects[j])})`,
      );
    }
  }
}

const r = await room();
const { w, C, A, T, did } = r;

for (const file of HUD_FILES) {
  vm.runInThisContext(readFileSync(file, 'utf8'), { filename: file });
}

const Springs = w.S88HudSprings;
const Slide = w.S88HudSlide;
const Switch = w.S88HudSwitch;
const Choice = w.S88HudChoice;
const Panel = w.S88HudPanel;
const Ring = w.S88HudRing;
const Tray = w.S88HudTray;
const Focus = w.S88HudFocus;

// -----------------------------------------------------------------------------
// 1. Plate layout for EVERY thing we have (desk + phone upright & landscape)
// -----------------------------------------------------------------------------
const VIEWPORTS = [
  { name: 'desk', w: 1440, h: 900 },
  { name: 'phone-portrait', w: 390, h: 844 },
  { name: 'phone-landscape', w: 844, h: 390 },
  { name: 'phone-small', w: 360, h: 640 },
];

assert(T.THINGS.length >= 60, `expected all things, got ${T.THINGS.length}`);
let totalPlatesChecked = 0;
let totalControlsChecked = 0;

for (const k of T.THINGS) {
  const thing = { slot: 0, kind: k.id, x: 0, y: 0, turn: 0, set: {} };
  const spec = Panel.specFor(k, thing, T);
  assert.equal(spec.totalControls, k.dials.length, `${k.id}: spec dropped dials`);

  for (const vp of VIEWPORTS) {
    const first = Panel.layout(spec, vp, 0);
    totalPlatesChecked++;
    assert(first.w <= vp.w - 16, `${k.id} @ ${vp.name}: plate wider than viewport (${first.w} > ${vp.w - 16})`);
    if (first.phone) {
      assert(first.h <= Math.floor(vp.h * 0.50), `${k.id} @ ${vp.name}: phone plate ${first.h}px exceeds 50% of ${vp.h}px`);
    }

    const seenIds = new Set();
    for (let p = 0; p < first.pageCount; ++p) {
      const lay = Panel.layout(spec, vp, p);
      const boxes = [];

      // Header drag handle and header buttons
      assert(lay.dragRect.w >= 44 && lay.dragRect.h >= 44, `${k.id} @ ${vp.name}: dragRect < 44px`);
      boxes.push({ ...lay.dragRect, tag: 'drag' });
      for (const b of lay.headButtons) {
        assert(b.w >= 44 && b.h >= 44, `${k.id} @ ${vp.name}: head button ${b.id} < 44px (${b.w}x${b.h})`);
        boxes.push({ ...b, tag: 'head:' + b.id });
      }
      for (const tab of lay.tabs) {
        assert(tab.w >= 44 && tab.h >= 44, `${k.id} @ ${vp.name}: tab ${tab.index} < 44px (${tab.w}x${tab.h})`);
        assert(tab.x >= 0 && tab.x + tab.w <= lay.w + 0.5, `${k.id} @ ${vp.name}: tab ${tab.index} overflows plate width`);
        boxes.push({ ...tab, tag: 'tab:' + tab.index + ':' + tab.label });
      }
      for (const hd of lay.headings) {
        boxes.push({ ...hd, tag: 'head:' + hd.title });
      }
      for (const it of lay.items) {
        seenIds.add(it.id);
        totalControlsChecked++;
        assert(it.w >= 44 && it.h >= 44, `${k.id}.${it.id} @ ${vp.name}: target < 44px (${it.w}x${it.h})`);
        assert(it.x >= 0 && it.x + it.w <= lay.w + 0.5, `${k.id}.${it.id} @ ${vp.name}: out of horizontal bounds`);
        assert(it.y >= 0 && it.y + it.h <= lay.h + 0.5, `${k.id}.${it.id} @ ${vp.name}: out of vertical bounds (${it.y + it.h} > ${lay.h})`);
        boxes.push({ ...it, tag: 'item:' + it.id });

        if (it.type === 'choice') {
          const keys = Choice.keyRects(it, it.marks);
          assert.equal(keys.length, it.marks.length, `${k.id}.${it.id}: missing choice keys`);
          for (const key of keys) {
            assert(key.w >= 44 && key.h >= 44, `${k.id}.${it.id} choice ${key.label} @ ${vp.name}: key < 44px (${key.w}x${key.h})`);
            assert(key.x >= it.x - 0.5 && key.x + key.w <= it.x + it.w + 0.5, `${k.id}.${it.id}: choice key overflows width`);
            assert(key.y >= it.y - 0.5 && key.y + key.h <= it.y + it.h + 0.5, `${k.id}.${it.id}: choice key overflows height`);
          }
          assertNoOverlap(keys.map(q => ({ ...q, tag: 'key:' + q.index })), `${k.id}.${it.id} choices @ ${vp.name}`);
        }
      }
      assertNoOverlap(boxes, `${k.id} page ${p} @ ${vp.name}`);
    }

    assert.equal(seenIds.size, k.dials.length, `${k.id} @ ${vp.name}: missing dials across pages (${seenIds.size}/${k.dials.length})`);
  }
}

// -----------------------------------------------------------------------------
// 2. Hit testing: slide, switch, choice, panel, ring, tray
// -----------------------------------------------------------------------------
{
  const sRect = { x: 10, y: 50, w: 200, h: 48 };
  assert.equal(Slide.hit(sRect, 100, 70), true);
  assert.equal(Slide.hit(sRect, 5, 70), false);
  assert.equal(Slide.valueFrom(sRect, 18), 0);
  assert.equal(Slide.valueFrom(sRect, 202), 100);
  const mid = Slide.valueFrom(sRect, 110);
  assert(mid >= 49 && mid <= 51, `expected ~50 at slide centre, got ${mid}`);

  const swRect = { x: 10, y: 110, w: 200, h: 46 };
  assert.equal(Switch.hit(swRect, 120, 130), true);
  assert.equal(Switch.hit(swRect, 120, 100), false);

  const marks = [[0, 'Wood'], [33, 'Plaster'], [67, 'Stone'], [100, 'Felt']];
  const chH = Choice.heightFor(marks.length, 220);
  const chRect = { x: 10, y: 170, w: 220, h: chH };
  const keys = Choice.keyRects(chRect, marks);
  for (const key of keys) {
    assert.equal(Choice.hit(chRect, marks, key.x + key.w * 0.5, key.y + key.h * 0.5), key.index);
    const v = Choice.valueFor(marks, key.index);
    assert.equal(Choice.activeIndex(marks, v), key.index);
  }

  // Panel hit test on piano (has wears, presets, switches, choices, slides)
  const pianoKind = T.kind('piano');
  const pianoSpec = Panel.specFor(pianoKind, { slot: 2, kind: 'piano', set: {} }, T);
  const pianoLay = Panel.layout(pianoSpec, { w: 1440, h: 900 }, 0);
  assert.equal(Panel.hit(pianoLay, -5, 10), null);
  const closeBtn = pianoLay.headButtons.find(b => b.id === 'close');
  assert.equal(Panel.hit(pianoLay, closeBtn.x + 10, closeBtn.y + 10).id, 'close');
  assert.equal(Panel.hit(pianoLay, pianoLay.dragRect.x + 10, pianoLay.dragRect.y + 10).kind, 'drag');
  const firstItem = pianoLay.items[0];
  const itemHit = Panel.hit(pianoLay, firstItem.x + 10, firstItem.y + 10);
  assert.equal(itemHit.kind, 'control');
  assert.equal(itemHit.item.id, firstItem.id);

  // Ring layout & hit test (no overlaps on desk and phone)
  const sampleActions = [
    { id: 'adjust', label: 'Adjust', command: 'room.adjust', args: {} },
    { id: 'play', label: 'Play', command: 'room.look', args: {} },
    { id: 'turn', label: 'Turn', command: 'room.turn', args: {} },
    { id: 'solo', label: 'Hear alone', command: 'room.choose', args: {} },
    { id: 'mend', label: 'Mend', command: 'room.mend', args: {} },
    { id: 'take', label: 'Take away', command: 'room.take', args: {} },
  ];
  for (const vp of VIEWPORTS) {
    const tokens = Ring.layout(sampleActions, vp.w * 0.5, vp.h * 0.5, vp, 1);
    assert.equal(tokens.length, 6);
    for (const tok of tokens) {
      assert(tok.w >= 44 && tok.h >= 44, `ring token ${tok.id} < 44px @ ${vp.name}`);
      assert.equal(Ring.hit(tokens, tok.cx, tok.cy).id, tok.id);
    }
    assertNoOverlap(tokens.map(t => ({ ...t, tag: 'ring:' + t.id })), `ring @ ${vp.name}`);
  }

  // Flight-case tray layout & hit test across lid, add (all 9 shelves), and rooms
  for (const vp of VIEWPORTS) {
    for (const st of [
      { section: '', shelf: 'pianos', page: 0 },
      ...Tray.SHELVES.map(s => ({ section: 'add', shelf: s.id, page: 0 })),
      { section: 'rooms', shelf: 'pianos', page: 0 },
    ]) {
      const lay = Tray.layout(st, vp, T, C);
      const boxes = [{ ...lay.closeBtn, tag: 'close' }];
      if (lay.backBtn) boxes.push({ ...lay.backBtn, tag: 'back' });
      for (const tab of lay.tabs) boxes.push({ ...tab, tag: 'tab:' + tab.id });
      for (const c of lay.cells) boxes.push({ ...c, tag: 'cell:' + c.id });
      if (lay.pager) {
        boxes.push({ ...lay.pager.prev, tag: 'prev' }, { ...lay.pager.next, tag: 'next' });
      }
      for (const b of boxes) {
        assert(b.w >= 44 && b.h >= 44, `tray ${st.section}/${st.shelf} ${b.tag} < 44px @ ${vp.name}`);
      }
      assertNoOverlap(boxes, `tray ${st.section}/${st.shelf} @ ${vp.name}`);
      assert.equal(Tray.hit(lay, lay.closeBtn.x + 10, lay.closeBtn.y + 10).kind, 'close');
      if (lay.cells.length) {
        const c = lay.cells[0];
        assert.equal(Tray.hit(lay, c.x + 10, c.y + 10).cell.id, c.id);
      }
    }
  }
}

// -----------------------------------------------------------------------------
// 3. Focus order & Escape step-back stack
// -----------------------------------------------------------------------------
{
  const pianoSpec = Panel.specFor(T.kind('piano'), { slot: 0, kind: 'piano', set: {} }, T);
  const pianoLay = Panel.layout(pianoSpec, { w: 1440, h: 900 }, 0);
  const trayLay = Tray.layout({ section: 'add', shelf: 'pianos', page: 0 }, { w: 1440, h: 900 }, T, C);
  const ringToks = Ring.layout([
    { id: 'adjust', label: 'Adjust' },
    { id: 'play', label: 'Play' },
    { id: 'turn', label: 'Turn' },
  ], 720, 450, { w: 1440, h: 900 }, 1);

  const ord = Focus.order({
    playing: false, canUndo: true,
    tray: trayLay,
    plates: [{ slot: 0, spec: pianoSpec, layout: pianoLay, frame: { x: 400, y: 200 } }],
    ring: ringToks,
  });
  assert(ord.slice(0, 4).map(x => x.id).join(',') === 'hud:menu,hud:play,hud:undo,hud:out');
  assert(ord.some(x => x.id === 'tray:close'));
  assert(ord.some(x => x.id.startsWith('plate:0:ctrl:')));
  assert(ord.some(x => x.id === 'ring:adjust'));
  for (const item of ord) {
    if (item.rect) assert(item.rect.w >= 44 && item.rect.h >= 44, `focus rect < 44px for ${item.id}`);
  }

  // Escape always steps back one level and never leaves the room.
  const steps = [
    [{ placing: true, trayOpen: true, traySection: 'add', platesCount: 1, ringOpen: true, nearOpen: true, selected: true }, 'cancel-place'],
    [{ placing: false, trayOpen: true, traySection: 'add', platesCount: 1, ringOpen: true, nearOpen: true, selected: true }, 'tray-back'],
    [{ placing: false, trayOpen: true, traySection: '', platesCount: 1, ringOpen: true, nearOpen: true, selected: true }, 'tray-close'],
    [{ placing: false, trayOpen: false, traySection: '', platesCount: 1, ringOpen: true, nearOpen: true, selected: true }, 'plate-close'],
    [{ placing: false, trayOpen: false, traySection: '', platesCount: 0, ringOpen: true, nearOpen: true, selected: true }, 'ring-close'],
    [{ placing: false, trayOpen: false, traySection: '', platesCount: 0, ringOpen: false, nearOpen: true, selected: true }, 'look-back'],
    [{ placing: false, trayOpen: false, traySection: '', platesCount: 0, ringOpen: false, nearOpen: false, selected: true }, 'deselect'],
    [{ placing: false, trayOpen: false, traySection: '', platesCount: 0, ringOpen: false, nearOpen: false, selected: false }, 'none'],
  ];
  for (const [st, want] of steps) {
    const got = Focus.escapeStep(st);
    assert.equal(got, want);
    assert.notEqual(got, 'leave');
    assert.notEqual(got, 'out');
  }
}

// -----------------------------------------------------------------------------
// 4. Springs come to rest (all presets) & reduced motion snaps immediately
// -----------------------------------------------------------------------------
{
  for (const [name, preset] of Object.entries(Springs.PRESETS)) {
    const s = Springs.make(0, preset);
    Springs.aim(s, 1);
    let maxVal = 0;
    let frames = 0;
    while (!Springs.settled(s) && frames < 120) {
      Springs.step(s, 1 / 60, false);
      maxVal = Math.max(maxVal, s.x);
      frames++;
    }
    assert(Springs.settled(s), `spring preset '${name}' did not settle within 2s (x=${s.x}, v=${s.v})`);
    assert.equal(s.x, 1);
    assert(maxVal < 1.08, `spring preset '${name}' overshot excessively (${maxVal})`);

    // Reduced motion snaps in 1 frame with zero velocity
    const rSpring = Springs.make(0, preset);
    Springs.aim(rSpring, 1);
    Springs.step(rSpring, 1 / 60, true);
    assert.equal(rSpring.x, 1);
    assert.equal(rSpring.v, 0);
    assert.equal(Springs.settled(rSpring), true);
  }
}

// -----------------------------------------------------------------------------
// 5. Menu & Action Ring against the live S88C command graph
// -----------------------------------------------------------------------------
{
  r.fresh();
  const useRes = await did('room.use', { preset: 'first' });
  assert(useRes.ok, `room.use failed: ${useRes.why}`);

  // All 66 things appear in Add shelves with zero duplicates and valid commands
  const shelves = Tray.addShelves(T, C);
  assert.equal(shelves.length, 9);
  const allAdd = shelves.flatMap(s => s.items);
  assert.equal(allAdd.length, T.THINGS.length, `Add shelves have ${allAdd.length} items, expected ${T.THINGS.length}`);
  assert.equal(new Set(allAdd.map(x => x.id)).size, T.THINGS.length, 'duplicate thing in Add shelves');
  for (const it of allAdd) {
    assert(C.get(it.command), `Add item ${it.id} command ${it.command} not in S88C`);
  }

  // All top-level flight-case sections map to real S88C commands
  for (const sec of Tray.SECTIONS) {
    assert(C.get(sec.command), `Section ${sec.id} command ${sec.command} not in S88C`);
  }

  // All Rooms boxes map to real S88C commands
  const boxes = Tray.roomBoxes(T);
  assert(boxes.length >= 1, 'expected ready rooms');
  for (const b of boxes) {
    assert(C.get(b.command), `Room ${b.id} command ${b.command} not in S88C`);
  }

  // Ring actions for every thing currently in the room map to real commands
  const s = r.table();
  assert(s && s.things.length > 0);
  for (const t of s.things) {
    const actions = Ring.actionsFor(t, T, C, A);
    assert(actions.length >= 3 && actions.length <= 6, `thing ${t.kind} ring has ${actions.length} actions (expected 3..6)`);
    for (const a of actions) {
      assert(C.get(a.command), `Ring action ${a.id} command ${a.command} not in S88C`);
    }
  }

  // Exercise the three new commands (room.menu, room.adjust, room.look) with zero undo steps
  const m1 = await did('room.menu', { open: true, section: 'add', shelf: 'pianos' });
  assert(m1.ok && m1.steps === 0, `room.menu failed: ${JSON.stringify(m1)}`);
  assert.equal(A.roomUi.menu.open, true);
  assert.equal(A.roomUi.menu.section, 'add');

  const slot0 = s.things[0].slot;
  const a1 = await did('room.adjust', { slot: slot0, open: true });
  assert(a1.ok && a1.steps === 0, `room.adjust failed: ${JSON.stringify(a1)}`);
  assert(A.roomUi.plates.includes(slot0));

  const l1 = await did('room.look', { slot: slot0, at: 'keys' });
  assert(l1.ok && l1.steps === 0, `room.look failed: ${JSON.stringify(l1)}`);
  assert.equal(A.roomUi.look.at, 'keys');

  await did('room.adjust', { slot: slot0, open: false });
  await did('room.menu', { open: false });
}

// -----------------------------------------------------------------------------
// 6. CPU frame-budget micro-benchmark (layout + springs + 3D emit)
// -----------------------------------------------------------------------------
{
  const harpSpec = Panel.specFor(T.kind('harp'), { slot: 0, kind: 'harp', set: {} }, T);
  const harpLay = Panel.layout(harpSpec, { w: 1440, h: 900 }, 0);
  const trayLay = Tray.layout({ section: 'add', shelf: 'pianos', page: 0 }, { w: 1440, h: 900 }, T, C);
  const bank = Springs.bank();
  let emitted = 0;
  const dummyEmit = () => { emitted++; };

  const N = 1000;
  const t0 = performance.now();
  for (let i = 0; i < N; ++i) {
    bank.aim('plate', (i & 1) ? 1 : 0.99, Springs.PRESETS.plate);
    bank.step(1 / 60, false);
    Panel.emit3d(dummyEmit, harpLay, 0.05, null, {});
    Tray.emit3d(dummyEmit, trayLay, 0.05, 1, 1, i * 0.01, null, null, {});
  }
  const ms = (performance.now() - t0) / N;
  console.log(
    `hud.test.mjs: OK (${T.THINGS.length} things, ${totalPlatesChecked} plate layouts, `
    + `${totalControlsChecked} controls checked, CPU emit+springs ${ms.toFixed(3)} ms/frame, ${Math.round(emitted / N)} parts/frame)`,
  );
  assert(ms < 2.0, `HUD CPU frame cost ${ms.toFixed(3)} ms exceeded 2 ms budget`);
}
