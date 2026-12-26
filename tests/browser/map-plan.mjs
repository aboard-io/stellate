// The Map is placed by the flow of sound, never by size (docs/SHELLS.md, "The plan"): each stage right of what feeds it, each track one
// straight row, all clips on one ruler, the studios under the song, then the library and the manual. Nothing moves when a track gains
// an effect. The names of rows and columns stay at the edges, and a press on one goes there and back.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
const b = await chromium.launch(), errors = [];
const until = (p, f, a) => p.waitForFunction(f, a, { timeout: 8000 });
const map = async (width, height, more = {}) => {
  const p = await b.newPage({ viewport: { width, height }, reducedMotion: 'reduce', ...more });
  p.on('pageerror', e => errors.push(String(e.stack).slice(0, 400)));
  p.on('console', m => /^atlas/.test(m.text()) && errors.push(m.text()));
  await p.goto(home() + '#map');
  await until(p, () => window.S88Surface?.whole && /map/.test(window.S88Surface.app.shell.effective));
  await p.evaluate(() => { window.plane = () => [...S88Surface.app.stage.frames.values()].find(f => f.view === 'map').body.map; });
  await until(p, () => plane().scene?.of('t1.strip') && plane().scene.of('library'));
  await p.waitForTimeout(500);
  return p;
};
/** where everything that is seen is, by its id */
const places = p => p.evaluate(() => Object.fromEntries(plane().scene.shown.map(s => [s.id, { x: s.x, y: s.y, w: s.w, h: s.h }])));
const heads = p => p.evaluate(() => {
  const top = document.querySelector('.za-map').getBoundingClientRect().top;
  return plane().scene.bars.filter(q => q.column || q.opens).map(q => ({ id: q.id, x: q.x, y: q.y + top, w: q.w, h: q.h, fills: !!q.column }));
});
const near = (a, c, why) => assert(Math.abs(a - c) < 1.5, `${why}: ${a} and ${c}`);
function inOrder(at, tracks) {
  const end = q => q.x + q.w, foot = q => q.y + q.h;
  for (let t = 0; t < tracks; ++t) {
    const [notes, lines, sound, effects, strip] = ['notes', 'lines', 'sound', 'effects', 'strip'].map(n => at[`t${t}.${n}`]);
    for (const [a, c] of [[notes, sound], [sound, effects], [effects, strip], [strip, at.bus0], [at.bus0, at.master]])
      assert(end(a) <= c.x + 1.5, 'each stage is right of what feeds it, track ' + t);
    for (const q of [sound, effects, strip]) near(q.y, notes.y, 'one straight row');
    assert(foot(notes) <= lines.y + 1.5 && foot(lines) <= foot(sound) + 1.5, 'what moves a track is under its notes');
    for (const q of [notes, lines]) { near(q.x, at.song.x, 'one ruler'); near(q.w, at.song.w, 'one ruler'); }
    if (t) assert(notes.y >= foot(at[`t${t - 1}.lines`]) - 1.5, 'the tracks are in their order');
  }
  for (const id of ['chords', 'moves', 'video']) { near(at[id].x, at.song.x, id + ' is on the ruler'); near(at[id].w, at.song.w, id); }
  for (const [a, c] of [['whole', 'rooms'], ['rooms', 'library'], ['library', 'manual']]) assert(foot(at[a]) <= at[c].y + 1.5, a + ' over ' + c);
}
try {
  const p = await map(1440, 900), tracks = await p.evaluate(() => S88.song.tracks.length), first = await places(p);
  inOrder(first, tracks);
  assert.equal(await p.evaluate(() => location.hash), '#map', 'the address says that one is on the map');

  // ---- a track gains an effect, and a studio is another size: nothing moves
  assert.notEqual(await p.evaluate(() => S88C.exec('insert.add', { t: 3, type: 'DRIVE' })), false);
  await p.waitForTimeout(400);
  const then = await places(p);
  assert.deepEqual(Object.keys(then), Object.keys(first));
  for (const id of Object.keys(first)) for (const k of 'xywh') near(then[id][k], first[id][k], id + ' stays where it was');

  // ---- a reader hears it in the order that the eye has
  const order = Object.keys(first), after = (...l) => l.reduce((a, c) => { assert(order.indexOf(a) < order.indexOf(c), a + ' before ' + c); return c; });
  after('song', 'chords', 'moves', 'video', 't0.notes', 't0.lines', 't0.sound', 't0.effects', 't0.strip', 't1.notes', 'bus0', 'master', 'rooms', 'library', 'manual');

  // ---- the name of a column makes it fill the window, and again shows all. That of the mixer opens it
  const press = async (q, tap) => tap ? p.touchscreen.tap(q.x + q.w / 2, q.y + q.h / 2) : p.mouse.click(q.x + Math.min(20, q.w / 2), q.y + q.h / 2);
  const [clips] = await heads(p);
  await press(clips);
  await p.waitForTimeout(500);
  const wide = await places(p);
  assert(wide.song.w > 1200 && wide.song.x > 100, 'the clips have the window beside the names');
  assert.match(await p.evaluate(() => location.hash), /@/);
  await press((await heads(p))[0]);
  await p.waitForTimeout(500);
  near((await places(p)).song.w, first.song.w, 'and back');
  await press((await heads(p)).find(q => q.id === 'mix'));
  await until(p, () => S88Surface.app.state.front === 'mix');
  await p.keyboard.press('Escape');
  await until(p, () => !S88Surface.app.state.front);
  await p.waitForTimeout(600);

  // ---- the names of the rows are held at the edge, wherever one is in the song
  await p.evaluate(() => S88Surface.app.go('t2.effects', { now: true }));
  await p.waitForTimeout(500);
  const held = await p.evaluate(() => plane().scene.bars.find(q => q.id === 't2'));
  assert.equal(held.x, 0);
  assert((await places(p))['t2.effects'].x >= held.w - 1, 'what one goes to is beside the names');

  // ---- from a thing in Song to that thing on the Map
  await p.evaluate(() => { S88C.exec('go.shell', { name: 'classic' }); S88C.exec('go.place', { id: 't4.sound' }); });
  await until(p, () => S88Surface.app.state.front === 't4.sound');
  await p.evaluate(() => { S88C.exec('go.shell', { name: 'map' }); });
  await until(p, () => /map/.test(S88Surface.app.shell.effective) && S88Surface.app.state.chosen === 't4.sound');
  await p.evaluate(() => { S88C.exec('go.shell', { name: 'classic' }); });
  await until(p, () => S88Surface.page.g.U.tab === 'sound' && S88Surface.page.g.U.t === 4 && S88Surface.app.state.front === 't4.sound');

  // ---- an empty song is short, says what to do first, and that is done in the library
  await p.evaluate(() => { const { g } = S88Surface.page; g.openSong(g.blankSong()); S88C.exec('go.shell', { name: 'map' }); });
  await until(p, () => plane().scene.of('first2'));
  await p.waitForTimeout(400);
  const empty = await places(p);
  assert(empty.rooms.y < first.rooms.y, 'the studios come up');
  await p.mouse.click(empty.first1.x + 20, empty.first1.y + empty.first1.h / 2 + 60);
  await p.waitForTimeout(300);
  await p.evaluate(() => { if (S88Surface.finder.shut) S88Surface.app.run('place.open', { id: 'first1' }); });
  await until(p, () => !S88Surface.finder.shut && /^lib\/genres/.test(S88Surface.finder.node));
  await p.close();

  // ---- a phone: the same order, every name whole
  const q = await map(390, 844, { hasTouch: true, isMobile: true });
  inOrder(await places(q), tracks);
  const said = await q.evaluate(() => plane().drawn.filter(o => o.op === 'text' && o.role === 'heading').map(o => o.text));
  for (const name of ['Clips', 'Sound', 'Effects', 'Mix', 'Shared', 'Master', 'Studios', 'Library']) assert(said.includes(name), name + ' is whole: ' + said);
  await q.close();
  assert.deepEqual(errors, []);
  console.log('ok   map-plan');
} finally { await b.close(); }
process.exit();
