// Two fingers never change the music (ui/kit/hold.js). In every view that is zoomed by hand, a second finger takes back what the
// first began: the song, undo and redo are as before, the page is not left waiting, and the next single finger edits again.
// And what is under the hand stays there (ui/kit/pinch.js): with larger type, over new lines of a score, in one move, and drawn
// once a picture however often the hand is heard. ONLY=word runs the parts whose names have it.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
const browser = await chromium.launch(), errors = [];
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const near = (a, b, by, why) => assert.ok(Math.abs(a - b) <= by, `${why}: ${a}, not ${b}`);
const open = async (hash, how = PHONE, before, arg) => {
  const context = await browser.newContext(how), p = await context.newPage();
  p.on('pageerror', e => errors.push(String(e.stack).slice(0, 400)));
  if (before) await p.addInitScript(before, arg);
  await p.goto(home(hash));
  await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  await p.waitForTimeout(900);
  return p;
};
/** fingers by number: { 1: [x, y], 2: [x, y] } are those that are down now */
const fingers = async p => {
  const cdp = await p.context().newCDPSession(p);
  let now = {};
  return async (next, wait = 30) => {
    const points = Object.entries(next).map(([id, [x, y]]) => ({ id: Number(id), x, y }));
    const more = Object.keys(next).some(id => !now[id]);
    now = next;
    await cdp.send('Input.dispatchTouchEvent', { type: !points.length ? 'touchEnd' : more ? 'touchStart' : 'touchMove', touchPoints: points });
    await p.waitForTimeout(wait);
  };
};
/** a song that has an undone step, so that a gesture that spoils redo is found out */
const withRedo = async p => {
  const can = await p.evaluate(() => {
    const { S88C: C, S88: M, S88Doc: Doc, S88Ops: O } = window;
    window.S88Surface.page.g.edit([O.set(['bpm'], M.song.bpm + 7)], 'FASTER');
    C.exec('edit.undo');
    return Doc.canRedo();
  });
  // (the page is drawn again after it)
  await p.waitForTimeout(300);
  return can;
};
const state = p => p.evaluate(() => {
  const { S88Doc: Doc, S88: M, S88Plain: P } = window;
  const ids = window.seen ||= new Map(), id = e => ids.get(e) || (ids.set(e, ids.size + 1), ids.size);
  return { song: JSON.stringify(M.song), undo: Doc.history.map(id).join(), redo: Doc.future.map(id).join(), waits: !!P.dragging };
});
const same = async (p, was, why) => {
  const now = await state(p);
  assert.equal(now.waits, false, why + ': the page does not wait for a finger that is gone');
  assert.ok(now.song === was.song, why + ': the song is as it was');
  assert.equal(now.undo, was.undo, why + ': undo is as it was');
  assert.equal(now.redo, was.redo, why + ': redo is as it was');
};
const PARTS = [];
const part = (name, f) => PARTS.push([name, f]);

part('point', async () => {
  const p = await open('#t1.lines', PHONE);
  await p.evaluate(() => {
    const { S88C: C, S88: M } = window;
    C.exec('auto.add', { track: 1, param: 'cutoff', points: [{ bar: 0, val: 0.3 }, { bar: 6, val: 0.7 }, { bar: 30, val: 0.4 }] });
    return M.song.lanes?.length;
  });
  await p.waitForSelector('.mv .dotp');
  assert.ok(await withRedo(p));
  const was = await state(p), hand = await fingers(p);
  const dot = async () => {
    const all = await p.locator('.mv .dotp').all();
    for (const e of all) {
      const b = await e.boundingBox();
      if (b && b.x > 140 && b.x < 350) return [b.x + b.width / 2, b.y + b.height / 2];
    }
    assert.fail('a point is in view');
  };
  const [x, y] = await dot(), zoom = () => p.evaluate(() => window.S88Surface.page.g.U.zoom), z = await zoom();
  await hand({ 1: [x, y] });
  await hand({ 1: [x + 10, y - 25] });
  assert.notEqual((await state(p)).song, was.song, 'one finger moves the point');
  await hand({ 1: [x + 10, y - 25], 2: [x - 90, y - 25] });
  for (let i = 1; i < 6; ++i) await hand({ 1: [x + 10 + i * 8, y - 25 - i * 4], 2: [x - 90 - i * 6, y - 25] });
  await hand({ 2: [x - 120, y - 25] });
  await hand({ 2: [x - 100, y] });
  await hand({}, 300);
  await same(p, was, 'a pinch that began on a point');
  assert.ok(await zoom() > z * 1.2, 'and it is a pinch');
  await p.evaluate(() => window.S88C.exec('song.zoom', { by: 1 / 1.3 }));
  await p.waitForTimeout(200);
  const [x2, y2] = await dot();
  await hand({ 1: [x2, y2] });
  await hand({ 1: [x2, y2 - 20] });
  await hand({}, 200);
  assert.notEqual((await state(p)).song, was.song, 'one finger moves a point again');
  await p.context().close();
});

part('section', async () => {
  const p = await open('#song');
  await withRedo(p);
  const was = await state(p), hand = await fingers(p);
  const b = await p.locator('.surface .grip').first().boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
  await hand({ 1: [x, y] });
  await hand({ 1: [x + 60, y] });
  await hand({ 1: [x + 60, y], 2: [x + 120, y + 60] });
  await hand({ 1: [x + 50, y], 2: [x + 140, y + 60] });
  await hand({}, 300);
  await same(p, was, 'a part that was being made longer');
  await p.context().close();
});

const notesAt = async (p, tool) => {
  await p.waitForSelector('.roll.ne');
  await p.evaluate(tool => {
    window.S88App.U.roll.tool = tool;
    window.S88Surface.page.g.paint();
  }, tool);
  await p.waitForTimeout(200);
  /** a long note in view, and an empty place */
  return p.evaluate(() => {
    const g = window.S88Surface.page.g, r = document.querySelector('.roll.ne'), q = r.querySelector('[data-k=roll]');
    const pat = window.S88.song.tracks[g.U.t].patterns[g.patAt(g.U.k, g.U.t)], names = [...r.querySelectorAll('.neh > *')];
    const R = r.getBoundingClientRect(), Q = q.getBoundingClientRect(), len = Math.max(pat.len, ...(pat.lens || [])), row = Q.height / names.length;
    const at = (s, j) => [Q.left + s * Q.width / len, Q.top + (j + 0.5) * row];
    const inside = ([x, y]) => x > R.left + 130 && x < R.right - 30 && y > R.top + 40 && y < R.bottom - 100;
    const rows = names.map(e => e.getAttribute('aria-label')), out = { note: null, empty: null };
    for (const n of [...pat.notes].sort((a, b) => b.l - a.l)) {
      const spot = at(n.s + n.l / 2, rows.indexOf(window.S88.noteName(n.n)));
      if (n.l > 1 && inside(spot) && !out.note) out.note = spot;
    }
    for (let j = 0; j < rows.length; ++j) for (let i = 1; i < len; ++i) {
      const spot = at(i + 0.5, j);
      if (!out.empty && inside(spot) && !pat.notes.some(z => window.S88.noteName(z.n) === rows[j] && i >= z.s - 1 && i < z.s + z.l + 1)) out.empty = spot;
    }
    return out;
  });
};
part('notes', async () => {
  for (const [tool, name, on] of [[5, 'Scissors', 'note'], [6, 'Glue', 'note'], [3, 'the Brush', 'empty'], [0, 'the Pencil', 'empty'], [4, 'the Eraser', 'note'], [1, 'the Pointer', 'note']]) {
    const p = await open('#t1.notes@9-12');
    const spots = await notesAt(p, tool), at = spots[on];
    assert.ok(at, name + ': there is somewhere to press');
    await withRedo(p);
    const was = await state(p), hand = await fingers(p), [x, y] = at;
    await hand({ 1: [x, y] }, 330);
    if (tool !== 5 && tool !== 6) await hand({ 1: [x + 14, y] });
    const side = x > 240 ? -90 : 90;
    if (tool === 5) assert.notEqual((await state(p)).song, was.song, 'the cut is under the finger');
    await hand({ 1: [x, y], 2: [x + side, y + 30] });
    for (let i = 1; i < 5; ++i) await hand({ 1: [x - Math.sign(side) * i * 3, y + i], 2: [x + side + Math.sign(side) * i * 6, y + 30] });
    await hand({ 1: [x, y] });
    await hand({ 1: [x + 10, y + 20] });
    await hand({}, 300);
    await same(p, was, name);
    // (and it still does its work with one)
    if (tool === 5 || tool === 3) {
      const next = (await notesAt(p, tool))[on];
      await hand({ 1: next }, tool === 5 ? 330 : 60);
      await hand({}, 300);
      const now = await state(p);
      assert.notEqual(now.song, was.song, name + ' with one finger');
      assert.equal(now.undo.split(',').length, was.undo.split(',').filter(Boolean).length + 1, name + ': one step');
    }
    await p.context().close();
  }
});

const TONE = { rate: 8000, seconds: 4 };
const wave = () => {
  const n = TONE.rate * TONE.seconds, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(TONE.rate, 24); b.writeUInt32LE(TONE.rate * 2, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; ++i) b.writeInt16LE(Math.round(Math.sin(i / 8) * 9000), 44 + i * 2);
  return b;
};
part('recording', async () => {
  const p = await open('#room:recording/in');
  await p.evaluate(() => window.S88C.exec('track.remove', { t: 8 }));
  await p.locator('[data-k="rec.new"]').click();
  await p.locator('.r-recording input[type=file]').setInputFiles({ name: 'Tone.wav', mimeType: 'audio/wav', buffer: wave() });
  await p.waitForFunction(() => window.S88.song.tracks.at(-1).clips?.length === 1);
  await p.waitForTimeout(500);
  await withRedo(p);
  const cv = p.locator('.rec-view canvas');
  await cv.scrollIntoViewIfNeeded();
  const b = await cv.boundingBox(), y = b.y + 70, hand = await fingers(p);
  // near enough that the clip fills the view
  await p.evaluate(() => { const e = document.querySelector('.rec-view canvas'); e.focus(); });
  for (let i = 0; i < 5; ++i) await p.keyboard.press('+');
  await p.waitForTimeout(200);
  const was = await state(p), picture = () => cv.evaluate(e => e.toDataURL()), before = await picture();
  await hand({ 1: [b.x + 100, y] });
  await hand({ 1: [b.x + 130, y] });
  await hand({ 1: [b.x + 130, y], 2: [b.x + 230, y] });
  await hand({ 1: [b.x + 120, y], 2: [b.x + 250, y] }, 200);
  assert.notEqual(await picture(), before, 'two fingers bring it nearer');
  await hand({ 1: [b.x + 120, y], 2: [b.x + 250, y], 3: [b.x + 180, y] });
  for (let i = 1; i < 5; ++i) await hand({ 1: [b.x + 120 + i * 9, y], 2: [b.x + 250, y], 3: [b.x + 180, y] });
  await hand({ 3: [b.x + 180, y] });
  await hand({ 3: [b.x + 230, y] });
  await hand({}, 300);
  await same(p, was, 'three fingers on a recording');
  await hand({ 1: [b.x + 100, y] });
  await hand({ 1: [b.x + 330, y] });
  await hand({}, 300);
  assert.notEqual((await state(p)).song, was.song, 'one finger moves it again');

  // the wheel is the room's where there is nothing more to move
  const took = d => cv.evaluate((e, d) => !e.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, ...d })), d);
  await cv.focus();
  await p.keyboard.press('Home');
  assert.equal(await took({ deltaY: -100 }), false, 'at its beginning the wheel goes on to the room');
  assert.equal(await took({ deltaY: 100 }), true, 'and moves it where it can');
  await p.context().close();
});

part('video', async () => {
  const p = await open('#room:video/in');
  await p.waitForSelector('.v-clip');
  await withRedo(p);
  const hand = await fingers(p), clip = p.locator('.v-clip').first();
  await clip.scrollIntoViewIfNeeded();
  const b = await clip.boundingBox(), y = b.y + b.height / 2, x = Math.min(b.x + b.width / 2, 200);
  const look = () => clip.evaluate(e => [e.style.left, e.style.width, e.style.transform, e.className].join(' '));
  const was = await state(p), drawn = await look();
  await hand({ 1: [x, y] }, 400);
  await hand({ 1: [x + 60, y] });
  assert.notEqual(await look(), drawn, 'the clip goes with the finger');
  await hand({ 1: [x + 60, y], 2: [x + 130, y] });
  assert.equal((await look()).replace(' held', ''), drawn, 'a second finger puts it back at once');
  await hand({ 1: [x + 60, y], 2: [x + 133, y] });
  await hand({ 2: [x + 133, y] });
  await hand({}, 300);
  await same(p, was, 'a clip');
  assert.equal(await look(), drawn, 'the clip is drawn where it is');
  await p.context().close();
});

part('between', async () => {
  const p = await open('#t2.p3', { ...PHONE, viewport: { width: 1000, height: 1100 } });
  const { note } = await notesAt(p, 1), hand = await fingers(p);
  assert.ok(note, 'there is a note');
  await withRedo(p);
  const was = await state(p), s = await p.locator('.surface').boundingBox(), from = [s.x + 600, s.y + 120];
  const zoom = () => p.evaluate(() => window.S88Surface.page.g.U.zoom), z = await zoom();
  const size = () => p.evaluate(() => document.querySelector('.roll.ne [data-k=roll]').offsetWidth), w = await size();
  for (const [a, b] of [[note, from], [from, note]]) {
    await hand({ 1: a }, 330);
    await hand({ 1: a, 2: b });
    for (let i = 1; i < 6; ++i) await hand({ 1: [a[0] - i * 20, a[1]], 2: [b[0] + i * 20, b[1]] });
    await hand({}, 300);
    await same(p, was, 'a finger in each of two editors');
    assert.equal(await zoom(), z, 'the song is not zoomed');
    assert.equal(await size(), w, 'nor are the notes');
  }
  await p.context().close();
});

part('gone', async () => {
  const p = await open('#song');
  const hand = await fingers(p), s = await p.locator('.surface').boundingBox(), y = s.y + 300;
  await hand({ 1: [220, y], 2: [280, y] });
  for (let i = 1; i < 6; ++i) await hand({ 1: [220 - i * 8, y], 2: [280 + i * 8, y] });
  assert.ok(await p.evaluate(() => window.S88Surface.page.g.U.zoom) > 1.3);
  await hand({}, 300);
  assert.equal(await p.evaluate(() => window.S88Surface.page.touching), false, 'no finger is thought to be down');
  await p.context().close();
});

const sheet = async (p, sounds) => {
  await p.waitForSelector('.r-score');
  await p.evaluate(n => {
    const g = window.S88Surface.page.g, s = window.S88.song;
    g.U.t = 1;
    g.U.k = s.sections.findIndex((_, k) => g.patAt(k, 1) >= 0 && (n < 2 || g.patAt(k, 2) >= 0));
    g.paint();
  }, sounds);
  await p.waitForSelector('.r-score .score-note');
  if (sounds > 1) {
    const other = p.locator('.r-score .who .pl-b[aria-pressed=false]').first();
    await other.click();
  }
  await p.waitForTimeout(300);
};
part('score', async () => {
  const p = await open('#room:score/in', { ...PHONE, viewport: { width: 700, height: 844 } });
  await sheet(p, 2);
  assert.equal(await p.locator('.r-score .paper').evaluate(e => getComputedStyle(e).touchAction), 'pan-x pan-y', 'the browser zooms no paper');
  // the first small move of two fingers is not left to the browser
  const claimed = await p.evaluate(() => {
    const e = document.querySelector('.score-note'), at = (id, x, y) => new Touch({ identifier: id, target: e, clientX: x, clientY: y });
    const send = (type, l) => { const v = new TouchEvent(type, { bubbles: true, cancelable: true, touches: l, changedTouches: l }); e.dispatchEvent(v); return v.defaultPrevented; };
    send('touchstart', [at(1, 100, 400), at(2, 200, 400)]);
    const got = send('touchmove', [at(1, 100, 403), at(2, 202, 403)]);
    e.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [], changedTouches: [at(1, 100, 403), at(2, 202, 403)] }));
    return got;
  });
  assert.equal(claimed, true, 'two fingers are the paper\'s from their first move');

  // (small enough for more than one bar to a line)
  const room = p.locator('.r-score');
  await p.locator('.r-score .paper').focus();
  for (let i = 0; i < 6; ++i) await p.keyboard.press('-');
  await p.waitForTimeout(200);
  await room.evaluate(e => { e.scrollTop = 260; });
  await p.waitForTimeout(100);
  /** the notes, by the line's sound (its colour) and their time */
  const notes = () => p.evaluate(() => [...document.querySelectorAll('.r-score .staff')].flatMap(l => [...l.querySelectorAll('.score-note')].map(e => {
    const r = e.getBoundingClientRect();
    return { id: l.style.getPropertyValue('--c') + e.dataset.s0, x: r.x + r.width / 2, y: r.y + r.height / 2 };
  })));
  const lines = () => p.locator('.r-score .sys').count(), n0 = await lines();
  const one = (await notes()).filter(n => n.y > 300 && n.y < 600 && n.x > 150 && n.x < 600).at(-1);
  assert.ok(one, 'a note is in view');
  const top = await room.evaluate(e => e.scrollTop), hand = await fingers(p);
  await hand({ 1: [one.x - 40, one.y], 2: [one.x + 40, one.y] });
  for (let i = 1; i < 8; ++i) await hand({ 1: [one.x - 40 - i * 4, one.y], 2: [one.x + 40 + i * 4, one.y] });
  await hand({}, 300);
  assert.ok(await lines() > n0, 'fewer bars to a line');
  const now = (await notes()).find(n => n.id === one.id);
  near(now.y, one.y, 14, 'the same note is under the hand');
  assert.notEqual(await room.evaluate(e => e.scrollTop), top, 'the room went with it');
  await p.context().close();
});

part('short', async () => {
  const p = await open('#song'), hand = await fingers(p), s = await p.locator('.surface').boundingBox(), y = s.y + 300;
  const zoom = () => p.evaluate(() => window.S88Surface.page.g.U.zoom), z = await zoom();
  await hand({ 1: [200, y], 2: [300, y] });
  await hand({ 1: [190, y], 2: [310, y] });
  await hand({}, 200);
  near(await zoom() / z, 1.2, 0.02, 'one move apart by a fifth');
  await p.context().close();
});

part('type', async () => {
  const p = await open('#song', { viewport: { width: 1280, height: 900 } });
  await p.evaluate(() => { document.documentElement.style.fontSize = '28px'; dispatchEvent(new Event('resize')); });
  await p.waitForTimeout(1200);
  const seen = x => p.evaluate(x => {
    const lane = document.querySelector('.arr .lane'), r = lane.getBoundingClientRect(), g = window.S88Surface.page.g;
    return { bar: (x - r.left) / (r.width / lane.offsetWidth) / g.barWide(lane.closest('.pane')), larger: r.width / lane.offsetWidth };
  }, x);
  const was = await seen(1000);
  assert.ok(was.larger > 1.4, 'the song is drawn larger whole');
  await p.mouse.move(1000, 500);
  await p.keyboard.down('Control');
  for (let i = 0; i < 4; ++i) { await p.mouse.wheel(0, -30); await p.waitForTimeout(40); }
  await p.keyboard.up('Control');
  await p.waitForTimeout(200);
  near((await seen(1000)).bar, was.bar, 0.15, 'the bar under the pointer');
  await p.context().close();
});

part('whole', async () => {
  const p = await open('#song');
  await p.evaluate(() => window.S88C.exec('song.zoom', { by: 3 }));
  await p.evaluate(() => window.S88C.exec('song.zoom', { by: 0 }));
  await p.waitForTimeout(200);
  const r = await p.evaluate(() => {
    const v = document.querySelector('.surface'), g = window.S88Surface.page.g;
    return { left: v.scrollLeft, end: g.headWide(v.closest('.pane')) + g.bars() * g.barWide(v.closest('.pane')), room: v.clientWidth };
  });
  assert.equal(r.left, 0);
  assert.ok(r.end <= r.room + 1, `all of the song is seen: ${r.end} of ${r.room} px`);
  assert.equal(await p.locator('[data-k=narrow]').isDisabled(), true, 'and there is no further out to go');
  await p.context().close();
});

part('once', async () => {
  const p = await open('#t1.lines', { viewport: { width: 1280, height: 900 } });
  const n = await p.evaluate(async () => {
    const v = document.querySelector('.surface'), r = v.getBoundingClientRect(), mv = document.querySelector('.mv');
    const next = () => new Promise(f => requestAnimationFrame(() => setTimeout(f, 0)));
    let drawn = 0;
    const watch = new MutationObserver(l => { if (l.some(m => m.addedNodes.length)) ++drawn; });
    watch.observe(v.closest('.pane'), { childList: true });
    for (let i = 0; i < 12; ++i) {
      v.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, ctrlKey: true, deltaY: -5, clientX: r.left + 500, clientY: r.top + 100 }));
      await null;
    }
    await next();
    await next();
    watch.disconnect();
    const zoom = window.S88Surface.page.g.U.zoom, kept = [...mv.querySelectorAll('.mvbody *')], from = window.S88Surface.page.g.U.from;
    mv.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaX: 60 }));
    await next();
    await next();
    return { drawn, zoom, went: window.S88Surface.page.g.U.from - from, of: kept.length, kept: kept.filter(e => e.isConnected).length };
  });
  near(n.zoom, Math.exp(0.6), 0.02, 'all that the wheel turned');
  assert.equal(n.drawn, 1, 'twelve turns between two pictures are drawn once');
  assert.ok(n.went > 0, 'Movement goes along the song');
  assert.ok(n.of && n.kept === n.of, `Movement is not made again: ${n.kept} of ${n.of} kept`);

  // while the hand turns on, Movement is stretched and not made again; at rest it is made for the new width
  const at = await p.evaluate(async () => {
    window.S88C.exec('auto.add', { track: 1, param: 'cutoff', points: [{ bar: 2, val: 0.3 }, { bar: 12, val: 0.7 }] });
    await new Promise(f => setTimeout(f, 400));
    const v = document.querySelector('.surface'), r = v.getBoundingClientRect(), dot = document.querySelectorAll('.mv .dotp')[1], wide = () => dot.getBoundingClientRect().width;
    const w0 = wide(), out = { kept: 0, thin: [] };
    for (let i = 0; i < 6; ++i) {
      document.querySelector('.surface').dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, ctrlKey: true, deltaY: -5, clientX: r.left + 300, clientY: r.top + 100 }));
      await new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f)));
      out.kept += dot.isConnected;
      out.thin.push(Math.abs(wide() - w0));
    }
    const x = dot.getBoundingClientRect().x;
    await new Promise(f => setTimeout(f, 500));
    const now = document.querySelectorAll('.mv .dotp')[1];
    return { ...out, again: now !== dot, moved: now.getBoundingClientRect().x - x, scale: document.querySelector('.mvslide').style.transform };
  });
  assert.equal(at.kept, 6, 'Movement is not made again under a hand that zooms');
  assert.ok(Math.max(...at.thin) < 0.5, 'its points are not stretched: ' + at.thin);
  assert.ok(at.again && at.scale.endsWith('scaleX(1)'), 'at rest it is made for its width: ' + at.scale);
  near(at.moved, 0, 1, 'and stays where it was');
  const took = d => p.locator('.mv').evaluate((e, d) => !e.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, ...d })), d);
  await p.evaluate(() => window.S88C.exec('song.zoom', { by: 0 }));
  await p.waitForTimeout(200);
  assert.equal(await took({ deltaX: -80 }), false, 'at the first bar the wheel is not Movement\'s');
  await p.context().close();
});

const only = process.env.ONLY;
let bad = 0;
try {
  for (const [name, f] of PARTS) {
    if (only && !name.includes(only)) continue;
    try { await f(); console.log('ok   ' + name); }
    catch (e) { ++bad; console.log('no   ' + name + ': ' + String(e.message).slice(0, 700) + ' ' + String(e.stack).match(/hand-hold\.mjs:\d+/g)?.join(' ')); }
  }
  assert.deepEqual(errors, []);
  assert.equal(bad, 0);
  console.log('hand-hold: ok');
} finally { await browser.close(); }
