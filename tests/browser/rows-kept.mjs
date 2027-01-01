// The song's rows and the mixer's strips are kept from one edit to the next, and only those that an edit changed are made again
// (ui/daw-tracks.js, ui/daw-mixer.js). After
// each of many edits, by hand and by command, what is on the page is held against the same made from nothing: every word, every
// place and every picture.
import assert from 'node:assert/strict';
import { chromium, home, readableArrange } from './site.mjs';
import { silent } from './silent.mjs';

const browser = await chromium.launch(), errors = [];
const KEPT = () => {
  const two = () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  /** all of the song's view that is seen, but for the meters, the play line and what is held by the keyboard */
  const look = () => {
    const arr = document.querySelector(window.LOOKED), copy = arr.cloneNode(true);
    for (const e of copy.querySelectorAll('.lvl')) e.replaceChildren();
    for (const e of copy.querySelectorAll('.lvl, .head2')) e.removeAttribute('style');
    for (const e of copy.querySelectorAll('[hidden]')) e.remove(); // (not seen)
    return { words: copy.outerHTML.replace(/></g, '>\n<').split('\n'), pictures: [...arr.querySelectorAll('canvas')].map(c => c.width && c.height ? c.toDataURL() : 'none') };
  };
  window.kept = async act => {
    await act();
    await two(); await new Promise(done => setTimeout(done, 60)); while (document.querySelector('.zooming')) await two(); await two(); // (a zoom is drawn whole once it rests)
    const was = look(), rows = [...document.querySelectorAll(window.LOOKED + ' [data-t], ' + window.LOOKED + ' [data-strip]')], { g } = S88Surface.page;
    g.TR.afresh(); g.paint(); await two();
    const now = look(), i = was.words.findIndex((w, i) => w !== now.words[i]);
    if (i >= 0 || was.words.length !== now.words.length) return `was ${was.words[i]} and is ${now.words[i]}`;
    const k = was.pictures.findIndex((x, n) => x !== now.pictures[n]);
    return k >= 0 ? 'another picture: ' + k : rows.length ? '' : 'no rows';
  };
};
for (const [shape, viewport] of [['desk', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
  const page = await (await browser.newContext({ viewport, reducedMotion: 'reduce' })).newPage();
  page.on('pageerror', e => errors.push(shape + ': ' + e.message));
  await silent(page);
  await page.addInitScript(readableArrange);
  await page.goto(home('#song'));
  await page.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 25000 });
  await page.evaluate(KEPT);
  const cmd = (id, args) => [id, `S88C.exec(${JSON.stringify(id)}, ${JSON.stringify(args || {})})`];
  const EDITS = [
    ['open', ''], cmd('track.mute', { t: 1 }), cmd('track.solo', { t: 2 }), cmd('edit.undo'), cmd('edit.undo'), cmd('edit.redo'),
    ['choose a track', 'S88Surface.page.g.TR.choose(3)'], ['choose a clip', 'S88Surface.page.g.TR.chooseCell(1, 2)'], ['another clip', 'S88Surface.page.g.TR.chooseCell(2, 4)'],
    ['all clips', "document.querySelector('.surface [data-main]')?.focus(); S88Surface.page.g.TR.hand.all?.()"],
    ['a level', "S88Doc.dispatch([S88Ops.set(['tracks', 2, 'level'], 31)], { label: 'LEVEL' })"], ['a name', "S88Doc.dispatch([S88Ops.set(['tracks', 2, 'name'], 'SOMETHING ELSE')], { label: 'NAME' })"],
    ['a note', "{ const tr = S88.song.tracks[1], p = tr.patterns.findIndex(p => p.notes.length); S88Doc.dispatch([S88Ops.remove(['tracks', 1, 'patterns', p, 'notes'], 0, 3)], { label: 'NOTES' }); }"],
    ['a clip taken away', "S88Doc.dispatch([S88Ops.set(['scenes', 1, 'pats', 2], -1)], { label: 'CLIP' })"], ['another pattern there', "S88Doc.dispatch([S88Ops.set(['scenes', 1, 'pats', 2], 0)], { label: 'CLIP' })"],
    ['a part by another name', "S88Doc.dispatch([S88Ops.set(['scenes', 1, 'name'], 'NAMED')], { label: 'PART' })"],
    cmd('transport.loopBars', { from: 1, to: 3 }), cmd('transport.loopOff'), ['another part', "S88Surface.page.g.U.k = 2; S88Surface.page.g.paint()"], ['another bar', 'S88Surface.page.g.goBar(5); S88Surface.page.g.paint()'],
    ['a mark', "S88Doc.dispatch([S88Ops.set(['markers'], [{ at: 4, timeBase: 'SECONDS', name: 'HERE' }])], { label: 'MARK' })"], ['the name of the song', "S88Doc.dispatch([S88Ops.set(['name'], 'ANOTHER NAME')], { label: 'NAME' })"], ['a longer part', "S88C.exec('section.bars', { k: 0, bars: S88.song.sections[0].bars + 4 })"],
    ['a hand on the ruler that lets go', "{ const e = document.querySelector('.loops'), q = e.getBoundingClientRect(), at = (type, x) => e.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, buttons: 1, pointerId: 1, isPrimary: true, clientX: q.x + x, clientY: q.y + 5 })); at('pointerdown', 40); at('pointermove', 220); at('pointercancel', 220); }"],
    cmd('song.zoom', { by: 1.6 }), cmd('song.zoom', { by: 1.6 }), ['along', "document.querySelector('.surface').scrollLeft = 2400"], ['a mute there', "S88C.exec('track.mute', { t: 0 })"], cmd('song.zoom', { by: 0 }),
    cmd('auto.show'), cmd('auto.show'), cmd('track.drums', { t: 0 }), cmd('track.drums', { t: 0 }), ['a group chosen', "S88Surface.page.g.U.bus = 'master'; S88Surface.page.g.paint()"],
    ['the parts in another order', "S88Doc.dispatch([S88Ops.move(['sections'], 0, 1, 2)], { label: 'ORDER' })"], ['the tracks in another order', "S88Doc.dispatch([S88Ops.move(['tracks'], 0, 1, 2)], { label: 'ORDER' })"], cmd('edit.undo'), cmd('edit.undo'),
    ['a song with fewer tracks', "{ const s = structuredClone(S88.song); s.tracks.length = 4; s.scenes.forEach(q => { q.pats.length = 4; }); s.automation = []; s.routes = []; S88Surface.page.g.openSong(s, 'FEWER'); }"],
  ];
  await page.evaluate(() => { window.LOOKED = '.surface .arr'; });
  for (const [what, act] of EDITS) {
    const wrong = await page.evaluate(`kept(async () => { ${act} })`);
    assert.equal(wrong, '', `${shape}, ${what}: ${wrong}`);
  }
  // (and they are kept: a Mute makes one head again, and no other track's row or picture)
  const made = await page.evaluate(async () => {
    const all = s => [...document.querySelectorAll('.surface ' + s)], was = [all('.head[data-t]'), all('.track'), all('.lane > .song-picture canvas')];
    S88C.exec('track.mute', { t: 1 });
    await new Promise(done => setTimeout(done, 200));
    return [all('.head[data-t]'), all('.track'), all('.lane > .song-picture canvas')].map((l, i) => l.filter(e => !was[i].includes(e)).length);
  });
  assert.deepEqual(made, [1, 0, 0], shape + ': made again by a Mute: ' + made);
  // (the pages of the dock are not the song's: going round them leaves its rows, its heads and its ruler alone)
  const round = await page.evaluate(async () => {
    const { g } = S88Surface.page, go = async t => { g.U.shut = false; g.U.tab = t; g.paint(); await new Promise(done => setTimeout(done, 90)); };
    const tabs = ['notes', 'sound', 'mix'], names = [];
    for (const t of tabs) await go(t);
    const w = new MutationObserver(l => { for (const m of l) for (const e of m.addedNodes) if (e.nodeType === 1 && (e.matches('.surface, .track, .head, .ruler, .rowtop') || e.querySelector('.surface'))) names.push(e.className); });
    w.observe(document.body, { childList: true, subtree: true });
    for (let i = 0; i < 4; ++i) for (const t of tabs) await go(t);
    w.disconnect();
    return names;
  });
  assert.deepEqual(round, [], shape + ': made again by the dock: ' + round);
  // ---- the mixer
  await page.goto('about:blank');
  await page.goto(home('#song'));
  await page.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 25000 });
  await page.evaluate(KEPT);
  await page.evaluate(() => { window.LOOKED = '.mxwrap'; S88Surface.visit('mix'); });
  await page.waitForSelector('.mxwrap');
  const MIXES = [
    ['open', ''], cmd('track.mute', { t: 1 }), cmd('track.solo', { t: 2 }), cmd('edit.undo'), ['choose a track', 'S88Surface.page.g.TR.choose(3)'],
    ['a level', "S88Doc.dispatch([S88Ops.set(['tracks', 2, 'level'], 31)], { label: 'LEVEL' })"], cmd('bus.add'), ['a send', "S88Doc.dispatch([S88Ops.set(['tracks', 2, 'sends'], [44])], { label: 'SEND' })"],
    ['the name of a bus', "S88Doc.dispatch([S88Ops.set(['buses', 0, 'name'], 'OTHER BUS')], { label: 'NAME' })"], ['into a bus', "S88Doc.dispatch([S88Ops.set(['tracks', 3, 'out'], 1)], { label: 'OUT' })"], ['the master', "S88Doc.dispatch([S88Ops.set(['master'], 40)], { label: 'MASTER' })"],
    ['an effect more', "S88Doc.dispatch([S88Ops.set(['tracks', 1, 'inserts'], [S88.insert({ type: 'COMPRESSOR' }), S88.insert({ type: 'CHORUS' })])], { label: 'EFFECT' })"], cmd('edit.undo'),
    cmd('bus.add'), ['a bus chosen', "S88Surface.page.g.U.bus = 'bus1'; S88Surface.page.g.paint()"], cmd('bus.mute', { g: 1 }), cmd('bus.remove', { g: 0 }), cmd('edit.undo'), cmd('edit.undo'), cmd('track.drums', { t: 0 }),
    ['a drum chosen', 'S88Surface.page.g.TR.chooseDrum(0, 1)'], cmd('track.drums', { t: 0 }), cmd('track.playsInto', { t: 2, value: 2 }), ['the name of the track it plays', "S88Doc.dispatch([S88Ops.set(['tracks', 1, 'name'], 'OTHER')], { label: 'NAME' })"],
    ['on its own again', "S88C.exec('track.playsInto', { t: 2, value: 0 })"], ['another language', "S88L10n.choose('de'); await S88L10n.ready()"],
  ];
  for (const [what, act] of MIXES) {
    const wrong = await page.evaluate(`kept(async () => { ${act} })`);
    assert.equal(wrong, '', `${shape}, the mixer, ${what}: ${wrong}`);
  }
  const strips = await page.evaluate(async () => {
    const all = () => [...document.querySelectorAll('.mxwrap [data-strip]')], was = all();
    S88C.exec('track.mute', { t: 4 });
    await new Promise(done => setTimeout(done, 200));
    return all().filter(e => !was.includes(e)).length;
  });
  assert.equal(strips, 1, shape + ': strips made again by a Mute');
  await page.context().close();
  console.log('ok   ' + shape);
}
assert.deepEqual(errors, []);
await browser.close();
