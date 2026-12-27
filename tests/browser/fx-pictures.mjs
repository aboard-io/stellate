// The picture on every effect (ui/kit/fx-pictures.js): wherever an effect is used it is drawn beside its knobs, inside its
// box. Its handle turns two knobs and they turn it. One drag is one step of undo, with a mouse and with a finger.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
const b = await chromium.launch(), errors = [];
/** an open page: ev(f, a), and look at a tab of a track */
const open = async (width, height, more = {}) => {
  const p = await b.newPage({ viewport: { width, height }, ...more }); p.on('pageerror', e => errors.push(String(e.stack).slice(0, 300)));
  await p.goto(home('')); await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  const ev = (f, a) => p.evaluate(f, a), settle = () => p.waitForTimeout(250);
  return { p, ev, settle, run: (id, a) => ev(([id, a]) => window.S88C.exec(id, a), [id, a]), tab: async (tab, t, more = {}) => { await ev(([tab, t, more]) => { const g = window.S88Surface.page.g; Object.assign(g.U, { t, tab, shut: false }, more); g.paint(); }, [tab, t, more]); await settle(); },
    /** drawn, and nothing of it, its handle or its words outside its box */
    drawn: async (id, why) => { const u = p.locator(`[data-k="pic.${id}"]`).first(); await u.waitFor({ state: 'attached', timeout: 10000 }); await u.scrollIntoViewIfNeeded(); await p.waitForFunction(id => { const e = document.querySelector(`[data-k="pic.${id}"]`)?.closest('.fxp'); return e && !e.hasAttribute('data-wait') && !e.hasAttribute('data-old'); }, id, { timeout: 30000 });
      const r = await u.evaluate(u => { const e = u.closest('.fxp'), B = e.getBoundingClientRect(), z = B.width / e.offsetWidth, d = u.getBoundingClientRect(), cx = d.x + d.width / 2, cy = d.y + d.height / 2, dot = 11 * z, out = [];
        if (cx - dot < B.x - 1 || cx + dot > B.right + 1 || cy - dot < B.y - 1 || cy + dot > B.bottom + 1) out.push('handle');
        for (const q of e.querySelectorAll('.fx-art path, text')) { const r = q.getBoundingClientRect(); if (r.x < B.x - 1 || r.right > B.right + 1 || r.y < B.y - 1 || r.bottom > B.bottom + 1) out.push(q.textContent || q.getAttribute('class')); }
        for (let c = e.parentElement; c && !c.matches('.card, .in'); c = c.parentElement) { const C = c.getBoundingClientRect(); if (B.right > C.right + 1 || B.bottom > C.bottom + 1) out.push('past ' + c.className); }
        return { out, paths: e.querySelectorAll('.fx-art path').length, bad: /NaN|undefined/.test(e.innerHTML), w: B.width, h: B.height }; });
      assert.deepEqual(r.out, [], why + ': inside its box'); assert(r.paths > 1 && !r.bad && r.w > 60 && r.h > 40, why + ': ' + JSON.stringify(r)); return u; } };
};
const middle = async u => { await u.scrollIntoViewIfNeeded(); const r = await u.boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
try {
  const { p, ev, settle, run, tab, drawn } = await open(1440, 900);
  const keys = await ev(() => window.S88.song.tracks.findIndex(t => t.mode === 0)), drums = await ev(() => window.S88.song.tracks.findIndex(t => t.mode === 3));
  const strip = t => ev(t => { while ((window.S88.song.tracks[t].inserts || []).some(x => x && x.type !== 'OFF')) { const i = window.S88.song.tracks[t].inserts.findIndex(x => x && x.type !== 'OFF'); if (window.S88C.exec('insert.remove', { t, slot: i }) === false) break; } }, t);
  const state = path => ev(path => JSON.stringify(path.split('.').reduce((o, k) => o?.[k], window.S88.song)), path);
  /** drag the handle: two settings at most change, their knobs say so before the hand lets go, and one undo puts it back */
  const dragged = async (id, u, why) => {
    const was = await state(id), [x, y] = await middle(u), box = await u.evaluate(u => { const r = u.closest('.fxp').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }), dx = x < box[0] ? 40 : -40, dy = y < box[1] ? 30 : -30;
    await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx / 2, y + dy / 2, { steps: 3 }); await p.mouse.move(x + dx, y + dy, { steps: 4 }); await settle();
    const now = await state(id); assert.notEqual(now, was, why + ': the song follows the handle');
    const off = await ev(id => { const x = id.split('.').reduce((o, k) => o?.[k], window.S88.song); return (x.p || []).flatMap((v, k) => [...document.querySelectorAll(`[data-k="${CSS.escape(id + '.p.' + k)}"][role=slider]`)].filter(e => Math.abs(+e.getAttribute('aria-valuenow') - v) > 0.5).map(e => k + ' says ' + e.getAttribute('aria-valuenow') + ', not ' + v)); }, id); assert.deepEqual(off, [], why + ': its knobs turn with it');
    await p.mouse.up(); await settle(); assert.equal(await state(id), now); await run('edit.undo', {}); await settle(); assert.equal(await state(id), was, why + ': one step of undo'); };
  await strip(keys); await run('insert.add', { t: keys, type: 'FILTER' }); await tab('effects', keys);
  const F = `tracks.${keys}.inserts.0`; await dragged(F, await drawn(F, 'a track\'s'), 'a track\'s');
  { // the other way: a knob turned (it lies along its row, and goes across) moves the handle while it is held
    const u = await drawn(F), across = () => u.evaluate(e => { const r = e.getBoundingClientRect(); return r.x + r.width / 2 - e.closest('.fxp').getBoundingClientRect().x; }), x0 = await across(), k = p.locator(`[data-k="${F}.p.0"]`).first(), [x, y] = await middle(k); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 40, y, { steps: 5 }); await p.waitForTimeout(200); const x1 = await across(); await p.mouse.up(); await settle(); assert(x1 > x0 + 4, 'the handle goes where the knob takes it: ' + [x0, x1]); await run('edit.undo', {}); await settle(); }
  { // by keys: along by a twentieth, and Home puts both back
    const u = await drawn(F), was = await state(F); await u.focus(); await p.keyboard.press('ArrowLeft'); await settle(); assert.notEqual(await state(F), was); await p.locator(`[data-k="pic.${F}"]`).first().focus(); await p.keyboard.press('Home'); await settle(); assert.equal(await state(F), was, 'Home'); }
  // every effect there is, measured by the page's own engine
  // (one with a face of its own is in tests/browser/fx-face.mjs)
  for (const type of await ev(() => window.S88.INSERT_TYPES.map(x => x.name).filter(n => n !== 'OFF' && n !== 'USER' && !window.S88D.effectSheet({ type: n }, window.S88.song)?.family))) { await strip(keys); await run('insert.add', { t: keys, type }); await settle(); if (await ev(([t, n]) => window.S88.song.tracks[t].inserts?.[0]?.type === n, [keys, type])) await drawn(F, type); else assert.fail(type + ' is not put on'); }
  // one written in SPL: its own picture and its own two handles
  await strip(keys); await ev(() => window.S88C.exec('design.new', { factory: 0 })); await settle(); await run('insert.program', { t: keys, prog: 0 }); await tab('effects', keys); assert.equal(await ev(t => window.S88.song.tracks[t].inserts[0].type, keys), 'USER'); await drawn(F, 'a written one');
  // on one drum, on a group, on a channel, and shared
  await run('insert.add', { t: drums, pad: 0, type: 'TREMOLO' }); await tab('sound', drums, { pad: 0 }); const P = `tracks.${drums}.kit.0.strip.inserts.0`; await dragged(P, await drawn(P, 'a drum\'s'), 'a drum\'s');
  await run('group.add', {}); await run('insert.add', { g: 0, type: 'TREMOLO' }); await ev(() => { window.S88Surface.visit('group0'); }); await settle(); await dragged('groups.0.inserts.0', await drawn('groups.0.inserts.0', 'a group\'s'), 'a group\'s');
  for (let i = 0; i < 3; ++i) if (await ev(i => window.S88.song.fx[i].type !== 'OFF', i)) { await ev(i => { window.S88Surface.visit('bus' + i); }, i); await settle(); await dragged('fx.' + i, await drawn('fx.' + i, 'a shared one'), 'a shared one, ' + i); }
  await run('fx.type', { k: 0, value: await ev(() => window.S88.FX_TYPES.indexOf('ECHO')) }); await run('fx.div', { k: 0, value: 3 }); await ev(() => { window.S88Surface.visit('bus0'); }); await settle(); await dragged('fx.0', await drawn('fx.0', 'an echo in time'), 'an echo in time');
  // on the map, its card from close to, drawn larger than it is
  await ev(t => { const S = window.S88Surface; S.page.g.U.shut = true; S.page.g.paint(); S.visit('t' + t + '.fx0', 0); }, keys); await p.waitForTimeout(1200); await strip(keys); await run('insert.add', { t: keys, type: 'TREMOLO' }); await ev(t => window.S88Surface.visit('t' + t + '.fx0', 0), keys); await p.waitForTimeout(1200); await dragged(F, await drawn(F, 'on the map'), 'on the map');
  await ev(t => window.S88Surface.visit('t' + t + '.pad0', 0), drums); await p.waitForTimeout(1200); assert.equal(await p.locator('[data-k$="strip.insert.steps"]').count(), 0, 'its settings are there once'); await drawn(P, 'a drum\'s, on the map');
  // in the Library: the effect is tried on a song of its own, and yours is as it was
  const yours = await state('tracks');
  await run('go.shell', { name: 'map' }); await settle();
  const { items } = await ev(() => window.S88C.exec('go.places', { text: 'tremolo' })), found = items.find(x => x.id.startsWith('lib/effects/inserts:'));
  assert(found, 'the Library has a tremolo'); await ev(address => window.S88C.exec('go.to', { address }), found.address.replace('/at/', '/in/'));
  await p.waitForFunction(id => window.S88Surface.app.state.front === id, found.id, { timeout: 30000 });
  const lib = p.locator('.za-f [data-k^="pic.preview."]').first(); await lib.waitFor({ timeout: 20000 });
  const at = () => lib.getAttribute('aria-valuetext'), a0 = await at(), [lx, ly] = await middle(lib);
  await p.mouse.move(lx, ly); await p.mouse.down(); await p.mouse.move(lx - 30, ly + 20, { steps: 5 }); await p.mouse.move(lx + 30, ly - 20, { steps: 5 }); await settle(); await p.mouse.up(); await settle(); assert.notEqual(await at(), a0, 'in the Library'); assert.equal(await state('tracks'), yours); await p.close();

  // a phone: with a finger, one step of undo, and the page does not scroll away under it
  { const { p, ev, settle, run, tab, drawn } = await open(390, 844, { hasTouch: true, isMobile: true }); await ev(t => { while (window.S88.song.tracks[t].inserts?.length && window.S88C.exec('insert.remove', { t, slot: 0 }) !== false); window.S88C.exec('insert.add', { t, type: 'FILTER' }); }, keys); await tab('effects', keys);
    const u = await drawn(F, 'on a phone'), song = () => ev(t => JSON.stringify(window.S88.song.tracks[t].inserts), keys), was = await song(), [x, y] = await middle(u), c = await p.context().newCDPSession(p), touch = (type, x, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    await touch('touchStart', x, y); for (let i = 1; i <= 6; ++i) await touch('touchMove', x - i * 8, y - i * 6); await settle(); const [x1, y1] = await middle(u); await touch('touchEnd'); await settle(); assert.notEqual(await song(), was, 'a finger turns it'); assert(Math.abs(x1 - (x - 48)) < 6 && Math.abs(y1 - (y - 36)) < 6, 'and it stays under the finger: ' + [x, y, x1, y1]);
    assert.equal(await ev(() => document.documentElement.scrollWidth), 390); await run('edit.undo', {}); await settle(); assert.equal(await song(), was, 'one step of undo'); await p.close(); }
  assert.deepEqual(errors, []); console.log('fx-pictures: ok');
} finally { await b.close(); }
