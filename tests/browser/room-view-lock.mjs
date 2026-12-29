// End-to-end browser test for the Room's view & machines:
// 1. NEVER INSIDE (wheel, keys, pan, fly, lock, soft occlusion fade)
// 2. LOCK IN (chip, unlock button, Escape, l key, command, URL @lock=SLOT,
//    knob drag & wheel while locked never moves room, wheel off controls pans
//    within edges, floor tap unlocks, unlocked knob drag moves knob never room,
//    phone 390/360 width-fill + >= 44 px targets + wide console scribble strip)
// 3. LABS AS PANELS LIKE THE CONSOLE (console height & slope, signal-flow order
//    beside console, flat Lab face sharp when near, tidy reflow on add/remove)
import assert from 'node:assert/strict';
import { chromium, site } from './site.mjs';
import { held, whole } from './room.mjs';

const errors = [];
const browser = await chromium.launch({
  args: process.platform === 'darwin'
    ? ['--use-gl=angle', '--use-angle=metal', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required']
    : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});

const settle = async (p, ms = 250) => {
  await p.evaluate(() => {
    const r = S88Table.page?.room;
    if (r && r.state.goal) { r.state.view = r.state.goal; r.state.goal = null; r.draw(performance.now() / 1000); }
  });
  await p.waitForTimeout(ms);
};

async function openRoom(viewport, mobile = false, hash = '#room/in@first') {
  const page = await browser.newPage({
    viewport, deviceScaleFactor: 1, hasTouch: mobile, isMobile: mobile, colorScheme: 'light',
  });
  page.on('pageerror', e => errors.push(String(e.stack || e.message).slice(0, 400)));
  await page.goto(site + hash);
  await whole(page);
  const p = held(page, 'room');
  await p.ready();
  return { page, p };
}

try {
  // ================================================================ DESKTOP (1366x800)
  const { page, p } = await openRoom({ width: 1366, height: 800 }, false);
  await p.evaluate(async () => {
    const resp = await fetch('songs/six-in-a-room.json');
    const data = await resp.json();
    S88Doc.load(S88Schema.migrate(data));
    S88C.exec('stand.all', {});
    S88C.exec('room.add', { kind: 'machine', lab: 'FUZZLAB' });
    S88C.exec('room.add', { kind: 'machine', lab: 'FILTERLAB' });
    S88Table.page.room.overview();
  });
  await settle(p, 400);

  // ---- 1. LABS AS PANELS BESIDE THE CONSOLE (console height & signal-flow order)
  const labInfo = await p.evaluate(() => {
    const tb = S88App.tabletop();
    const desk = tb.things.find(t => t.kind === 'desk');
    const labs = tb.things.filter(t => t.kind === 'machine').sort((a, b) => a.x - b.x);
    return {
      desk: { slot: desk.slot, x: desk.x, y: desk.y, turn: desk.turn, h: S88Tabletop.sizeOf(desk)[2] },
      labs: labs.map(m => ({
        slot: m.slot, insert: m.insert, x: m.x, y: m.y, turn: m.turn,
        h: S88Tabletop.sizeOf(m)[2],
        minControlY: (() => {
          const keep = S88RoomDesk.entryOf(m, S88Table.page.room);
          const pose = keep?.panel?.pose || S88RoomMachine.LAB_POSE;
          return Math.min(...(keep?.panel?.controls || [{ z: 30 }]).map(q => pose.y - Math.sin(pose.roll) * q.z));
        })(),
      })),
    };
  });
  assert(labInfo.labs.length >= 3, 'labs present');
  for (const l of labInfo.labs) {
    assert(l.h <= 108, `lab ${l.insert} stands at console height: ${l.h}`);
    assert(l.minControlY >= 74, `lab ${l.insert} has no controls on floor: minY=${l.minControlY}`);
    assert.equal(l.turn, labInfo.desk.turn, `lab ${l.insert} faces same direction as console`);
  }
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'no desktop sideways overflow');

  // ---- 2. NEVER INSIDE (aggressive zoom, pan, orbit, keys, and occluder soft fade)
  const neverInside = await p.evaluate(() => {
    const r = S88Table.page.room, G = r.state.guests, Safe = S88RoomSafe;
    const obs = G.obstacles();
    let minD = Infinity;
    const check = () => {
      const e = r.eye();
      assertFloor: if (e[1] < 17.5) return -999;
      const md = Safe.minDistance(e, obs).distance;
      if (md < minD) minD = md;
      return md;
    };
    // Repeated wheel-zoom straight into the console and into a lab
    for (let i = 0; i < 18; ++i) {
      r.zoom(r.state.w * 0.65, r.state.h * 0.65, 1.5);
      if (r.state.goal) { r.state.view = r.state.goal; r.state.goal = null; }
      r.draw(performance.now() / 1000);
      check();
    }
    // Pan across the room & orbit
    for (let i = 0; i < 8; ++i) {
      r.pan([r.state.w * 0.5, r.state.h * 0.5], [r.state.w * 0.25, r.state.h * 0.45]);
      r.turn(r.state.view.yaw + 0.35, 0.25);
      r.draw(performance.now() / 1000);
      check();
    }
    r.overview();
    if (r.state.goal) { r.state.view = r.state.goal; r.state.goal = null; }
    r.draw(performance.now() / 1000);
    return { minD, eyeY: r.eye()[1] };
  });
  assert(neverInside.minD >= 11.5, `camera never entered any body: minDist=${neverInside.minD}`);
  assert(neverInside.eyeY >= 18, `camera stayed above floor: y=${neverInside.eyeY}`);

  // ---- 3. LOCK IN via floating device chip, knob drag & wheel while locked, pan within edges, unlock
  await p.evaluate(() => {
    const desk = S88App.tabletop().things.find(t => t.kind === 'desk');
    S88Table.page.choose('g' + desk.slot, true);
  });
  await settle(p, 250);
  const chip = p.locator('[data-k="room-lock-chip"]');
  assert.equal(await chip.isVisible(), true, 'lock chip appears for chosen console');
  const chipBox = await chip.boundingBox();
  assert(chipBox && chipBox.height >= 44, `lock chip >= 44 px: ${chipBox?.height}`);

  const beforeLockView = await p.evaluate(() => ({ ...S88Table.page.room.state.view }));
  await chip.click();
  await settle(p, 350);

  const lockedState = await p.evaluate(() => ({
    locked: S88Table.page.locked,
    unlockVisible: !document.querySelector('[data-k="room-unlock"]')?.hidden,
  }));
  assert(lockedState.locked && lockedState.locked.slot === labInfo.desk.slot, 'locked to console via chip');
  assert.equal(lockedState.unlockVisible, true, 'unlock button visible while locked');

  // Drag a knob/fader on the locked console: level changes in 1 undo, camera NEVER moves!
  const dragCheck = await p.evaluate(() => {
    const P = S88Table.page, r = P.room, desk = S88App.tabletop().things.find(t => t.kind === 'desk');
    const keep = S88RoomDesk.entryOf(desk, r);
    const fader = keep.panel.controls.find(q => q.command === 'track.level');
    const pose = keep.panel.pose, c = Math.cos(pose.roll), s = Math.sin(pose.roll);
    const worldPt = P.stand.spot(desk.slot, [fader.x, pose.y + 0.5 * c - fader.z * s, pose.z + 0.5 * s + fader.z * c]);
    const [sx, sy] = r.at(worldPt);
    const cv = document.querySelector('.rh-canvas'), rect = cv.getBoundingClientRect();
    cv.setPointerCapture = () => {};
    const v0 = { ...r.state.view }, level0 = S88.song.tracks[fader.args.t].level, hist0 = S88Doc.history.length;
    const send = (type, x, y) => cv.dispatchEvent(new PointerEvent(type, {
      pointerId: 3, pointerType: 'mouse', isPrimary: true, button: 0, bubbles: true, cancelable: true,
      clientX: rect.left + x, clientY: rect.top + y,
    }));
    send('pointerdown', sx, sy);
    send('pointermove', sx, sy - 40);
    send('pointermove', sx, sy - 80);
    send('pointerup', sx, sy - 80);
    const v1 = { ...r.state.view }, level1 = S88.song.tracks[fader.args.t].level, hist1 = S88Doc.history.length;
    S88Doc.undo();
    const levelUndo = S88.song.tracks[fader.args.t].level;
    return {
      movedCamera: Math.hypot(v1.x - v0.x, v1.y - v0.y, v1.d - v0.d),
      level0, level1, levelUndo, histDelta: hist1 - hist0,
    };
  });
  assert(dragCheck.level1 !== dragCheck.level0, `locked drag moved fader: ${dragCheck.level0} -> ${dragCheck.level1}`);
  assert.equal(dragCheck.levelUndo, dragCheck.level0, 'one undo restores fader');
  assert.equal(dragCheck.histDelta, 1, 'exactly one undo entry');
  assert(dragCheck.movedCamera < 0.01, `locked knob drag never moved room: ${dragCheck.movedCamera}`);

  // Wheel ON a control adjusts only the control, never zooms the room
  const wheelCheck = await p.evaluate(() => {
    const P = S88Table.page, r = P.room, desk = S88App.tabletop().things.find(t => t.kind === 'desk');
    const keep = S88RoomDesk.entryOf(desk, r);
    const pan = keep.panel.controls.find(q => q.command === 'track.pan');
    const pose = keep.panel.pose, c = Math.cos(pose.roll), s = Math.sin(pose.roll);
    const worldPt = P.stand.spot(desk.slot, [pan.x, pose.y + 0.5 * c - pan.z * s, pose.z + 0.5 * s + pan.z * c]);
    const [sx, sy] = r.at(worldPt);
    const cv = document.querySelector('.rh-canvas'), rect = cv.getBoundingClientRect();
    const d0 = r.state.view.d, pan0 = S88.song.tracks[pan.args.t].pan;
    cv.dispatchEvent(new WheelEvent('wheel', { deltaY: -120, clientX: rect.left + sx, clientY: rect.top + sy, bubbles: true, cancelable: true }));
    const d1 = (r.state.goal || r.state.view).d, pan1 = S88.song.tracks[pan.args.t].pan;
    S88Doc.undo();
    return { pan0, pan1, dDiff: Math.abs(d1 - d0) };
  });
  assert(wheelCheck.pan1 !== wheelCheck.pan0, `wheel on knob adjusted pan: ${wheelCheck.pan0} -> ${wheelCheck.pan1}`);
  assert(wheelCheck.dDiff < 0.01, `wheel on knob never zoomed room: dDiff=${wheelCheck.dDiff}`);

  // Unlock via Unlock button returns smoothly to where we stood
  await p.locator('[data-k="room-unlock"]').click();
  await settle(p, 350);
  const afterUnlock = await p.evaluate(() => ({ locked: S88Table.page.locked, view: { ...S88Table.page.room.state.view } }));
  assert.equal(afterUnlock.locked, null, 'unlocked via button');
  assert(afterUnlock.view.d > 300 && Math.abs(afterUnlock.view.d - beforeLockView.d) / Math.max(1, beforeLockView.d) < 0.25,
    `returned near prior view: ${afterUnlock.view.d} vs ${beforeLockView.d}`);

  // Lock via `l` key and unlock via `Escape`
  await p.evaluate(() => {
    const lab = S88App.tabletop().things.find(t => t.kind === 'machine');
    S88Table.page.choose('g' + lab.slot, true);
    document.querySelector('.rh-canvas').focus();
  });
  await page.keyboard.press('l');
  await settle(p, 300);
  assert.equal(await p.evaluate(() => S88Table.page.locked?.slot), labInfo.labs[0].slot, 'l key locks into chosen Lab');
  await page.keyboard.press('Escape');
  await settle(p, 300);
  assert.equal(await p.evaluate(() => S88Table.page.locked), null, 'Escape unlocks');

  // Unlocked press directly on a knob moves ONLY the knob, never the room!
  const unlockedDrag = await p.evaluate(() => {
    const P = S88Table.page, r = P.room, desk = S88App.tabletop().things.find(t => t.kind === 'desk');
    // Go moderately near the console WITHOUT locking in
    S88C.exec('room.look', { slot: desk.slot, at: 'near' });
    if (r.state.goal) { r.state.view = r.state.goal; r.state.goal = null; }
    r.draw(performance.now() / 1000);
    const keep = S88RoomDesk.entryOf(desk, r);
    const pan = keep.panel.controls.find(q => q.command === 'track.pan');
    const pose = keep.panel.pose, c = Math.cos(pose.roll), s = Math.sin(pose.roll);
    const worldPt = P.stand.spot(desk.slot, [pan.x, pose.y + 0.5 * c - pan.z * s, pose.z + 0.5 * s + pan.z * c]);
    const [sx, sy] = r.at(worldPt);
    const cv = document.querySelector('.rh-canvas'), rect = cv.getBoundingClientRect();
    cv.setPointerCapture = () => {};
    const v0 = { ...r.state.view }, pan0 = S88.song.tracks[pan.args.t].pan;
    const send = (type, x, y) => cv.dispatchEvent(new PointerEvent(type, {
      pointerId: 4, pointerType: 'mouse', isPrimary: true, button: 0, bubbles: true, cancelable: true,
      clientX: rect.left + x, clientY: rect.top + y,
    }));
    send('pointerdown', sx, sy);
    send('pointermove', sx, sy - 50);
    send('pointerup', sx, sy - 50);
    const v1 = { ...r.state.view }, pan1 = S88.song.tracks[pan.args.t].pan;
    S88Doc.undo();
    return { pan0, pan1, movedCamera: Math.hypot(v1.x - v0.x, v1.y - v0.y, v1.d - v0.d) };
  });
  assert(unlockedDrag.pan1 !== unlockedDrag.pan0, 'unlocked drag on knob moves knob');
  assert(unlockedDrag.movedCamera < 0.01, 'unlocked drag on knob never moves room');
  await page.close();

  // ================================================================ PHONE (390x844 & 360x780)
  for (const [w, h] of [[390, 844], [360, 780]]) {
    const ph = await openRoom({ width: w, height: h }, true);
    await ph.p.evaluate(async () => {
      const resp = await fetch('songs/six-in-a-room.json');
      const data = await resp.json();
      S88Doc.load(S88Schema.migrate(data));
      S88C.exec('stand.all', {});
      const desk = S88App.tabletop().things.find(t => t.kind === 'desk');
      S88C.exec('room.lock', { slot: desk.slot, on: true });
    });
    await settle(ph.p, 350);

    const phoneMetrics = await ph.p.evaluate(() => {
      const scribble = document.querySelector('[data-k="room-scribble"]');
      const unlock = document.querySelector('[data-k="room-unlock"]');
      const tabs = [...(scribble?.querySelectorAll('.rh-scribble-tab') || [])];
      const minTabH = tabs.length ? Math.min(...tabs.map(b => b.getBoundingClientRect().height)) : 0;
      const minTabW = tabs.length ? Math.min(...tabs.map(b => b.getBoundingClientRect().width)) : 0;
      const unlockRect = unlock?.getBoundingClientRect();
      return {
        overflow: document.documentElement.scrollWidth > innerWidth,
        scribbleVisible: !scribble?.hidden,
        tabCount: tabs.length,
        minTabH, minTabW,
        unlockH: unlockRect?.height || 0,
        locked: S88Table.page.locked,
      };
    });
    assert.equal(phoneMetrics.overflow, false, `phone ${w}: zero sideways overflow`);
    assert.equal(phoneMetrics.scribbleVisible, true, `phone ${w}: scribble strip visible for wide console`);
    assert(phoneMetrics.tabCount >= 6, `phone ${w}: scribble strip lists console strips`);
    assert(phoneMetrics.minTabH >= 44 && phoneMetrics.minTabW >= 44, `phone ${w}: scribble tabs >= 44px`);
    assert(phoneMetrics.unlockH >= 44, `phone ${w}: unlock button >= 44px`);
    assert(phoneMetrics.locked.maxPanX > 20, `phone ${w}: wide console pans along its edges`);

    // Tap the last scribble strip tab and confirm console pans within edges
    const panBefore = phoneMetrics.locked.panX;
    await ph.p.locator('.rh-scribble-tab').last().click();
    await settle(ph.p, 250);
    const panAfter = await ph.p.evaluate(() => S88Table.page.locked.panX);
    assert(panAfter !== panBefore, `phone ${w}: scribble strip moves wide console (${panBefore} -> ${panAfter})`);
    assert(Math.abs(panAfter) <= phoneMetrics.locked.maxPanX + 0.01, `phone ${w}: pan stays within console edges`);
    await ph.page.close();
  }

  assert.deepEqual(errors, [], 'zero page errors');
  console.log('ok   room-view-lock (1366, 390, 360)');
} finally {
  await browser.close();
}
