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
  p.on('console', m => /^atlas(?!.*took \d+ ms)/.test(m.text()) && errors.push(m.text()));
  await p.goto(home() + '#map');
  await until(p, () => window.S88Surface?.whole && /map/.test(window.S88Surface.app.shell.effective));
  await p.evaluate(() => { window.plane = () => [...S88Surface.app.stage.frames.values()].find(f => f.view === 'map').body.map; });
  await until(p, () => plane().scene?.of('t1.strip') && plane().scene.of('rooms'));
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
  for (const id of ['chords', 'trans', 'feel', 'tempo', 'video']) { near(at[id].x, at.song.x, id + ' is on the ruler'); near(at[id].w, at.song.w, id); }
  under(at, 'whole', 'rooms');
}
/** these bands are one under the other */
const under = (at, ...l) => l.reduce((a, c) => { assert(at[a].y + at[a].h <= at[c].y + 1.5, a + ' over ' + c); return c; });
try {
  const p = await map(1440, 900), tracks = await p.evaluate(() => S88.song.tracks.length), first = await places(p);
  inOrder(first, tracks);
  under(first, 'rooms', 'library', 'manual');
  assert.equal(await p.evaluate(() => location.hash), '#map', 'the address says that one is on the map');

  // ---- a track gains an effect, and a studio is another size: nothing moves
  assert.notEqual(await p.evaluate(() => S88C.exec('insert.add', { t: 3, type: S88D.INSERTS.find(type => S88C.when('insert.add', { t: 3, type })) })), false);
  await p.waitForTimeout(400);
  const then = await places(p);
  assert.deepEqual(Object.keys(then), Object.keys(first));
  for (const id of Object.keys(first)) for (const k of 'xywh') near(then[id][k], first[id][k], id + ' stays where it was');

  // ---- a reader hears it in the order that the eye has
  const order = Object.keys(first), after = (...l) => l.reduce((a, c) => { assert(order.indexOf(a) < order.indexOf(c), a + ' before ' + c); return c; });
  after('song', 'chords', 'trans', 'feel', 'tempo', 'video', 't0.notes', 't0.lines', 't0.sound', 't0.effects', 't0.strip', 't1.notes', 'bus0', 'master', 'rooms', 'library', 'manual');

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
  await until(p, () => S88Surface.app.state.open.some(q => q.id === 't4.sound'));
  await p.evaluate(() => { S88C.exec('go.shell', { name: 'map' }); });
  await until(p, () => /map/.test(S88Surface.app.shell.effective) && S88Surface.app.state.chosen === 't4.sound');
  await p.evaluate(() => { S88C.exec('go.shell', { name: 'classic' }); });
  await until(p, () => S88Surface.page.g.U.tab === 'sound' && S88Surface.page.g.U.t === 4 && S88Surface.app.state.open.some(q => q.id === 't4.sound'));

  // ---- an empty song is short, says what to do first, and a genre is chosen in its place on the map
  await p.evaluate(() => { const { g } = S88Surface.page; g.openSong(g.blankSong()); S88C.exec('go.shell', { name: 'map' }); });
  await until(p, () => plane().scene.of('first2'));
  await p.waitForTimeout(400);
  const empty = await places(p);
  assert(empty.rooms.y < first.rooms.y, 'the studios come up');
  await p.mouse.click(empty.first1.x + 20, empty.first1.y + empty.first1.h / 2 + 60);
  await until(p, () => S88Surface.app.state.chosen === 'world.genres' && S88Surface.finder.shut && !S88Surface.app.state.front);
  await p.close();

  // ---- the wheel over what lies between two things: the nearest thing comes to the hand, and no gap fills the window
  const w = await map(1440, 900), whole = await w.evaluate(() => plane().view.z);
  const wheel = async (x, y, n, by) => {
    await w.mouse.move(x, y);
    for (let i = 0; i < n; ++i) { await w.mouse.wheel(0, by); await w.waitForTimeout(20); }
    await w.waitForTimeout(400);
  };
  const seam = await places(w), between = seam['t1.sound'].x - (seam['t1.notes'].x + seam['t1.notes'].w);
  assert(between < 6, 'the clips reach to Sound: ' + between);
  const at = [seam['t1.sound'].x - between / 2, seam['t2.notes'].y + 60 - 1];
  await wheel(...at, 4, -120);
  const nearer = await places(w);
  // (what a picture is cut at is its own edge: the last bars were lost once, and left a wide gap)
  const cut = await w.evaluate(() => {
    const m = plane(), d = m.drawn.find(o => o.id === 't1.notes drawing'), q = m.scene.of('t1.notes');
    return [d.w * d.unit, q.w];
  });
  near(cut[0], cut[1], 'the clips are drawn to their end');
  const covers = q => Math.max(0, Math.min(1440, q.x + q.w) - Math.max(0, q.x)) * Math.max(0, Math.min(840, q.y + q.h) - Math.max(0, q.y));
  const things = l => Object.entries(l).filter(([id]) => /^(t\d+\.|bus|group|master|chords|song)/.test(id)).reduce((n, [, q]) => n + covers(q), 0) / 1440 / 840;
  assert(things(nearer) > .4, 'things fill the window: ' + things(nearer));

  // ---- every sound's name at one place in its card, whole, over its picture
  const names = await w.evaluate(() => plane().drawn.filter(o => o.op === 'drawing' && /\.sound drawing$/.test(o.id)).map(o => {
    const text = o.marks.find(q => q.op === 'text'), pic = o.marks.find(q => q.op === 'image');
    return { x: text.x, y: text.y, whole: !/…|\.\.\.$/.test(text.text), under: pic.y >= text.y && pic.y + pic.h <= o.h + .5 };
  }));
  assert(names.length > 2 && names.every(q => q.x === names[0].x && q.y === names[0].y && q.whole && q.under), JSON.stringify(names));

  // ---- the address of a place on the map comes back to that place, and opens nothing
  await until(w, () => /@/.test(location.hash));
  await w.waitForTimeout(400);
  const eye = await w.evaluate(() => plane().view), again = await b.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await again.goto(w.url());
  await until(again, () => window.S88Surface?.whole && /map/.test(window.S88Surface.app.shell.effective));
  await again.evaluate(() => { window.plane = () => [...S88Surface.app.stage.frames.values()].find(f => f.view === 'map').body.map; });
  await until(again, z => Math.abs(plane().view.z / z - 1) < .01, eye.z);
  await again.waitForTimeout(500);
  const came = await again.evaluate(() => ({ ...plane().view, front: S88Surface.app.state.front }));
  assert.equal(came.front, null);
  for (const k of 'xy') assert(Math.abs(came[k] - eye[k]) * eye.z < 8, 'the same place: ' + k);
  await again.close();

  // ---- out as far as it goes is all of it, as it was on opening
  await wheel(300, 300, 16, 120);
  near(await w.evaluate(() => plane().view.z), whole, 'no farther off than all of it');
  near((await places(w)).whole.x, seam.whole.x, 'and in its place');
  near((await places(w)).whole.y, seam.whole.y, 'and in its place');
  await w.close();

  // ---- a phone: the same order, every name whole. All of it is higher than the window: one goes down it
  const q = await map(390, 844, { hasTouch: true, isMobile: true });
  inOrder(await places(q), tracks);
  const said = await q.evaluate(() => plane().drawn.filter(o => o.op === 'text' && o.role === 'heading').map(o => o.text));
  for (const name of ['Clips', 'Sound', 'Effects', 'Mix', 'Buses', 'Master', 'Studios']) assert(said.includes(name), name + ' is whole: ' + said);
  const signs = await q.evaluate(() => plane().drawn.filter(o => o.op === 'drawing' && /\.sound drawing$/.test(o.id)).map(o => o.marks.find(m => m.op === 'image')).map(m => [m.w, m.h]));
  assert(signs.length === tracks && signs.every(([w, h]) => w === h && Math.abs(w - signs[0][0]) < .5), 'the signs of the sounds are of one size: ' + signs);
  const sizes = await q.evaluate(() => {
    const names = new Set(S88.song.tracks.map(t => S88Surface.page.g.nice(t.name)));
    return plane().drawn.filter(o => o.op === 'text' && o.role === 'heading' && names.has(o.text)).map(o => o.size);
  });
  assert(sizes.length > 4 && sizes.every(z => z === sizes[0]), 'the names of the tracks are of one size: ' + sizes);
  const { rooms: home0 } = await places(q);
  await q.evaluate(() => S88Surface.app.go('library', { now: true }));
  await q.waitForTimeout(500);
  const below = await places(q);
  under(below, 'rooms', 'library', 'manual');
  near(below.rooms.w, home0.w, 'as wide as before');
  // (a shelf is as large as a thumb, with its picture)
  assert(below['world.genres'].w > 70 && below['world.genres'].h > 60, JSON.stringify(below['world.genres']));
  await q.close();

  // ---- the bars along the top, the loop, and what is chosen, as in the Song view
  const m = await map(1440, 900);
  await m.evaluate(() => {
    S88Surface.page.g.TR.chooseCell(3, 2);
    S88C.exec('transport.loopBars', { from: 8, to: 16 });
  });
  for (const [factor, least] of [[1, 3], [3, 5]]) {
    await m.evaluate(f => { plane().run('eye.home'); plane().run('eye.zoom', { factor: f, x: 250, y: 200 }); }, factor);
    await m.waitForTimeout(700);
    const got = await m.evaluate(() => {
      const all = plane().drawn, ruler = all.find(o => /ruler$/.test(o.id || '')), g = S88Surface.page.g;
      return { numbers: ruler.marks.filter(q => q.op === 'text').map(q => Number(q.text)), last: all.at(-1) === ruler,
        on: all.filter(q => /head left .* on$/.test(q.id || '')).length, chosen: !!g.TR.hand.chosen(),
        line: all.find(o => /live$/.test(o.id || '')).marks.filter(q => q.line === 2).length };
    });
    assert(got.numbers.length >= least, factor + ': numbers of bars: ' + got.numbers);
    const steps = new Set(got.numbers.slice(1).map((n, i) => n - got.numbers[i]));
    assert(steps.size === 1 && got.numbers.every(n => (n - 1) % [...steps][0] === 0), 'one step: ' + got.numbers);
    if (factor === 1) assert([...steps][0] >= 8, 'from far off every 8 or more');
    assert(got.last, 'the bars are over the held names');
    assert.equal(got.on, 1, 'one track has its name on a tint');
    assert(got.chosen && got.line === 1, 'and one clip a line around it');
  }

  // ---- the parts all have their names or none has, as the Song view writes them. A clip has its own as soon as it goes in, whole,
  // and until then its notes: a clip is never a block of colour with nothing on it
  const n = await map(1440, 900);
  let before = 0;
  for (const factor of [1, 1.3, 1.6, 2, 2.6]) {
    await n.evaluate(f => { plane().run('eye.home'); plane().run('eye.zoom', { factor: f, x: 250, y: 200 }); }, factor);
    await n.waitForTimeout(700);
    const got = await n.evaluate(() => {
      const marks = id => plane().drawn.find(o => o.op === 'drawing' && o.id === id + ' drawing')?.marks || [], words = l => l.filter(m => m.op === 'text' && !/^\d+$/.test(m.text)).map(m => m.text);
      const { sections, tracks } = S88.song, { g } = S88Surface.page;
      const names = tracks.map(tr => new Set((tr.patterns || []).flatMap(q => g.nice(q.name).split(/(?<=[\s-])/).map(w => w.trim()))));
      const clips = tracks.map((tr, t) => ({ t, of: tr.mode !== 4 && sections.some((q, k) => g.patAt(k, t) >= 0), l: marks(`t${t}.notes`) })).filter(q => q.of && q.l.length);
      return { parts: [words(marks('song')).length, sections.filter((q, k) => !k || g.secName(k) !== g.secName(k - 1)).length],
        cut: clips.flatMap(({ t, l }) => words(l).filter(w => !w.split(/(?<=[\s-])/).every(q => names[t].has(q.trim())))),
        named: clips.reduce((sum, { l }) => sum + words(l).length, 0), blank: clips.filter(({ l }) => l.filter(m => m.op === 'rect').length < 12).map(q => q.t) };
    });
    assert([0, got.parts[1]].includes(got.parts[0]), factor + ': every part has its name or none has: ' + got.parts);
    assert.deepEqual(got.cut, [], factor + ': a name of a clip is not whole');
    assert.deepEqual(got.blank, [], factor + ': tracks whose clips show nothing');
    assert(got.named >= before, factor + ': nearer, there are no fewer names');
    before = got.named;
  }
  assert(before > 60, 'near by, the clips have their names: ' + before);
  await n.close();
  assert.deepEqual(errors, []);
  console.log('ok   map-plan');
} finally { await b.close(); }
process.exit();
