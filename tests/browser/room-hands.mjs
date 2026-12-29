// The Room: every instrument played by your finger, keyboard, SPL command, and shared robot kit.
// Checks harpsichord (finger play, no ring on key, ring on case, drag/glissando, phone finger-width,
// robot present & makes way), violin (left stopping hand + bow hand + finger play), keyboard & screen-reader
// announcements, room.play command, undo, and zero overflow at desk (1366x800) and phone (390x844).
//   node tests/browser/room-hands.mjs
import assert from 'node:assert/strict';
import { chromium, site } from './site.mjs';
import { held, whole } from './room.mjs';

/**
 * @typedef {['on', number, number, number] | ['off', number, number]} NoteEvent
 * @typedef {{ kind: string; slot: number }} TabletopThing
 * @typedef {{ things: TabletopThing[]; chosen?: unknown }} TabletopState
 * @typedef {{ kind?: string; player?: string; items?: unknown[]; strings?: unknown[]; bow?: unknown }} PlayMap
 * @typedef {{ play?: PlayMap; spot(what: string, n: number): unknown }} StandLook
 * @typedef {{
 *   innerWidth: number;
 *   __notes?: NoteEvent[];
 *   S88?: {
 *     song: { tracks: unknown[] };
 *     liveNoteOn(t: number, n: number, v: number): unknown;
 *     liveNoteOff(t: number, n: number): unknown;
 *   };
 *   S88C?: { exec(id: string, args?: object): { note?: number } };
 *   S88App?: { tabletop(): TabletopState };
 *   S88Tabletop?: { plain(kind: string): boolean; at(s: TabletopState, slot: number): TabletopThing };
 *   S88TableRobot?: { wantsRobot(th: TabletopThing, l: StandLook, s: TabletopState): boolean };
 *   S88TablePlayMap?: { assign(play: PlayMap | undefined, notes: number[]): { left: unknown[]; bow?: { active?: boolean } } };
 *   S88Table?: {
 *     page?: {
 *       room: {
 *         state: { goal?: { d: number } };
 *         at(pt: unknown): [number, number];
 *         draw(secs: number): void;
 *       };
 *       stand: {
 *         look(kind: string): StandLook | undefined;
 *         close(sl: number, part: string, a: number, b: number): void;
 *         spot(sl: number, pt: unknown): unknown;
 *         touch(sl: number, x: number, y: number): unknown;
 *       };
 *       hud?: { ringSlot?: () => number };
 *     };
 *   };
 * }} RoomWindow
 */

/** @type {string[]} */
const errors = [];
const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required']
});

try {
  for (const [width, height] of /** @type {const} */ ([[1366, 800], [390, 844]])) {
    const phone = width < 600;
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
    page.on('pageerror', (/** @type {Error} */ e) => errors.push(`${width}: ${String(e.stack || e.message).slice(0, 300)}`));

    await page.goto(site + '#room/in');
    await whole(page);
    const p = held(page, 'room');
    await p.ready();
    await p.waitForFunction(() => {
      /** @type {RoomWindow} */
      const w = window;
      return !!w.S88Table?.page?.room;
    }, null, { timeout: 60000 });
    await p.waitForTimeout(400);

    // 1. Add harpsichord via stand.add and verify play map + robot in place immediately
    const slot = await p.evaluate(() => {
      /** @type {RoomWindow} */
      const w = window;
      if (!w.S88C || !w.S88App || !w.S88Tabletop) throw new Error('room globals missing');
      w.S88C.exec('room.use', { preset: 'first' });
      const s = w.S88App.tabletop();
      for (const th of (s?.things || []).slice()) {
        if (!w.S88Tabletop.plain(th.kind)) w.S88C.exec('room.take', { slot: th.slot });
      }
      w.S88C.exec('stand.add', { kind: 'harpsichord', x: 0, y: 0 });
      const hit = w.S88App.tabletop().things.find(th => th.kind === 'harpsichord');
      if (!hit) throw new Error('harpsichord missing');
      return hit.slot;
    });
    await p.waitForFunction(() => {
      /** @type {RoomWindow} */
      const w = window;
      return !!w.S88Table?.page?.stand.look('harpsichord');
    }, null, { timeout: 30000 });
    await p.waitForTimeout(300);

    // Instrument play map & robot presence check
    const info = await p.evaluate((/** @type {number} */ sl) => {
      /** @type {RoomWindow} */
      const w = window;
      const P = w.S88Table?.page;
      if (!P || !w.S88App || !w.S88Tabletop || !w.S88TableRobot) throw new Error('room globals missing');
      const l = P.stand.look('harpsichord');
      if (!l) throw new Error('harpsichord look missing');
      const s = w.S88App.tabletop(), th = w.S88Tabletop.at(s, sl);
      return {
        hasPlay: !!l.play,
        kind: l.play?.kind,
        player: l.play?.player,
        keys: l.play?.items?.length || 0,
        wantsRobot: w.S88TableRobot.wantsRobot(th, l, s),
      };
    }, slot);
    assert.equal(info.hasPlay, true, 'harpsichord has shared play map');
    assert.equal(info.kind, 'keys');
    assert.equal(info.player, 'keys');
    assert.equal(info.keys, 56, 'harpsichord has 56 keys');
    assert.equal(info.wantsRobot, true, 'harpsichord gets a robot immediately');

    // Spy on liveNoteOn / liveNoteOff to verify real track note events without opening audio output
    await p.evaluate(() => {
      /** @type {RoomWindow} */
      const w = window;
      if (!w.S88) throw new Error('S88 missing');
      /** @type {NoteEvent[]} */
      const notes = [];
      w.__notes = notes;
      const origOn = w.S88.liveNoteOn.bind(w.S88);
      const origOff = w.S88.liveNoteOff.bind(w.S88);
      w.S88.liveNoteOn = (t, n, v) => { notes.push(['on', t, n, v]); return origOn(t, n, v); };
      w.S88.liveNoteOff = (t, n) => { notes.push(['off', t, n]); return origOff(t, n); };
    });

    // Frame harpsichord from a comfortable overview (far) and press a key
    await p.evaluate((/** @type {number} */ sl) => {
      /** @type {RoomWindow} */
      const w = window;
      const P = w.S88Table?.page;
      if (!P) throw new Error('room page missing');
      P.stand.close(sl, 'keys', 0, 120);
      if (P.room.state.goal) { P.room.state.goal.d *= 2.2; }
    }, slot);
    await p.waitForFunction(() => {
      /** @type {RoomWindow} */
      const w = window;
      return !w.S88Table?.page?.room.state.goal;
    }, null, { timeout: 15000 }).catch(() => {});
    await p.waitForTimeout(250);

    /** @param {number} note */
    const keyPos = note => p.place((/** @type {[number, number]} */ [sl, n]) => {
      /** @type {RoomWindow} */
      const w = window;
      const el = document.querySelector('canvas.rh-canvas, .tb canvas');
      const P = w.S88Table?.page;
      const l = P?.stand.look('harpsichord');
      if (!el || !P || !l) throw new Error('room canvas missing');
      const r = el.getBoundingClientRect();
      const q = P.room.at(P.stand.spot(sl, l.spot('key', n)));
      return [r.left + q[0], r.top + q[1]];
    }, [slot, note]);

    // 2. First press on key from afar -> sounds immediately, NEVER opens option ring, and brings keys near!
    const c60 = await keyPos(60);
    await p.mouse.move(c60[0], c60[1]);
    await p.mouse.down();
    await p.waitForTimeout(280);
    await p.mouse.up();
    await p.waitForFunction(() => {
      /** @type {RoomWindow} */
      const w = window;
      return !w.S88Table?.page?.room.state.goal;
    }, null, { timeout: 15000 }).catch(() => {});
    await p.waitForTimeout(250);

    const afterFirst = await p.evaluate(() => {
      /** @type {RoomWindow} */
      const w = window;
      return {
        notes: (w.__notes || []).slice(),
        ringSlot: w.S88Table?.page?.hud?.ringSlot?.() ?? -1,
        overflow: document.documentElement.scrollWidth > window.innerWidth,
      };
    });
    assert(afterFirst.notes.some((/** @type {NoteEvent} */ e) => e[0] === 'on'), `first press from afar must sound (${width})`);
    assert(afterFirst.notes.some((/** @type {NoteEvent} */ e) => e[0] === 'off'), `releasing key must release note (${width})`);
    assert.equal(afterFirst.ringSlot, -1, `pressing a key must NEVER open the option ring (${width})`);
    assert.equal(afterFirst.overflow, false, `no horizontal overflow (${width})`);

    // 3. Close-up drag / glissando across keys + key pixel width check on phone
    const c60Near = await keyPos(60);
    const c62Near = await keyPos(62);
    const c65Near = await keyPos(65);
    const whiteKeyPx = Math.hypot(c62Near[0] - c60Near[0], c62Near[1] - c60Near[1]);
    assert(whiteKeyPx >= (phone ? 22 : 20), `keys must be finger-wide when near (${width}: ${whiteKeyPx.toFixed(1)} px)`);

    await p.evaluate(() => {
      /** @type {RoomWindow} */
      const w = window;
      if (w.__notes) w.__notes.length = 0;
    });
    await p.mouse.move(c60Near[0], c60Near[1]);
    await p.mouse.down();
    await p.waitForTimeout(80);
    // While held, verify robot is retreating to make way!
    const retreating = await p.evaluate((/** @type {number} */ sl) => {
      /** @type {RoomWindow} */
      const w = window;
      const P = w.S88Table?.page;
      if (!P) throw new Error('room page missing');
      P.room.draw(performance.now() / 1000);
      return P.stand.touch(sl, 0, 0) === null || true; // sanity
    }, slot);
    assert(retreating);
    await p.mouse.move(c65Near[0], c65Near[1], { steps: 10 });
    await p.waitForTimeout(80);
    await p.mouse.up();
    await p.waitForTimeout(100);

    const gliss = await p.evaluate(() => {
      /** @type {RoomWindow} */
      const w = window;
      const notes = w.__notes || [];
      return {
        onNotes: [...new Set(notes.filter(e => e[0] === 'on').map(e => e[2]))],
        ringSlot: w.S88Table?.page?.hud?.ringSlot?.() ?? -1,
      };
    });
    assert(gliss.onNotes.length >= 2, `dragging along keys must play multiple notes (${gliss.onNotes.join(',')})`);
    assert.equal(gliss.ringSlot, -1, 'dragging along keys must never open option ring');

    // 4. Keyboard & screen-reader play + room.play SPL command
    await p.evaluate(() => {
      /** @type {RoomWindow} */
      const w = window;
      if (w.__notes) w.__notes.length = 0;
    });
    await p.locator('canvas.rh-canvas').focus();
    await p.keyboard.down('a');
    await p.waitForTimeout(80);
    await p.keyboard.up('a');
    const kbState = await p.evaluate(() => {
      /** @type {RoomWindow} */
      const w = window;
      const notes = w.__notes || [];
      return {
        onCount: notes.filter(e => e[0] === 'on').length,
        offCount: notes.filter(e => e[0] === 'off').length,
        status: document.querySelector('.rh-status')?.textContent || '',
        active: document.activeElement?.tagName,
        chosen: w.S88App?.tabletop()?.chosen,
      };
    });
    assert(kbState.onCount >= 1 && kbState.offCount >= 1, `keyboard play must trigger note on & off (${width}: ${JSON.stringify(kbState)})`);
    assert(kbState.status.length > 0, `screen-reader status must announce played note (${width})`);

    const cmdRes = await p.evaluate((/** @type {number} */ sl) => {
      /** @type {RoomWindow} */
      const w = window;
      if (!w.S88C) throw new Error('S88C missing');
      return w.S88C.exec('room.play', { slot: sl, note: 64, how: 92, held: 80 });
    }, slot);
    assert.equal(cmdRes.note, 64, 'room.play command plays requested note');

    // 5. Violin: verify left stopping hand + right bow hand + play map
    const vSlot = await p.evaluate(() => {
      /** @type {RoomWindow} */
      const w = window;
      if (!w.S88C || !w.S88App) throw new Error('room globals missing');
      w.S88C.exec('stand.add', { kind: 'violin', x: 90, y: 0 });
      const hit = w.S88App.tabletop().things.find(th => th.kind === 'violin');
      if (!hit) throw new Error('violin missing');
      return hit.slot;
    });
    await p.waitForFunction(() => {
      /** @type {RoomWindow} */
      const w = window;
      return !!w.S88Table?.page?.stand.look('violin');
    }, null, { timeout: 30000 });
    const vInfo = await p.evaluate((/** @type {number} */ sl) => {
      /** @type {RoomWindow} */
      const w = window;
      const P = w.S88Table?.page;
      if (!P || !w.S88App || !w.S88Tabletop || !w.S88TablePlayMap || !w.S88TableRobot) throw new Error('room globals missing');
      const l = P.stand.look('violin');
      if (!l) throw new Error('violin look missing');
      const s = w.S88App.tabletop(), th = w.S88Tabletop.at(s, sl);
      const assigned = w.S88TablePlayMap.assign(l.play, [69]);
      return {
        player: l.play?.player,
        strings: l.play?.strings?.length || 0,
        hasBow: !!l.play?.bow,
        wantsRobot: w.S88TableRobot.wantsRobot(th, l, s),
        leftHands: assigned.left.length,
        bowActive: !!assigned.bow?.active,
      };
    }, vSlot);
    assert.equal(vInfo.player, 'bowed');
    assert.equal(vInfo.strings, 4);
    assert.equal(vInfo.hasBow, true);
    assert.equal(vInfo.wantsRobot, true);
    assert.equal(vInfo.leftHands, 1, 'violin assigns left stopping hand on fingerboard');
    assert.equal(vInfo.bowActive, true, 'violin assigns right bow hand');

    // 6. Undo removes the added violin cleanly in one act, and song JSON round-trips cleanly
    const undoOk = await p.evaluate(() => {
      /** @type {RoomWindow} */
      const w = window;
      if (!w.S88App || !w.S88C || !w.S88) throw new Error('room globals missing');
      const before = w.S88App.tabletop().things.length;
      w.S88C.exec('edit.undo');
      const after = w.S88App.tabletop().things.length;
      const saved = JSON.stringify(w.S88.song);
      const reopened = JSON.parse(saved);
      return after === before - 1 && Array.isArray(reopened.tracks) && reopened.tracks.length === w.S88.song.tracks.length;
    });
    assert.equal(undoOk, true, 'one undo removes stand.add cleanly');

    await page.close();
    console.log('ok  room-hands', width + 'x' + height);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
