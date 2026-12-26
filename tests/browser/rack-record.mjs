// A rack while something is recorded into it, and a rack sent to another track:
//   a knob turned while notes come in takes back only its own tries; the notes, and what else was changed meanwhile, stay
//   the keys drawn under the rack are written while recording, each let go the way it was pressed
//   the rack chosen for another track, or a new one, is on that track alone
//   node tests/browser/run.mjs rack-record
import assert from 'node:assert/strict';
import { chromium } from './site.mjs';
import { room } from './room.mjs';
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), bad = [], errors = [];
const check = async (what, work) => { try { await work(); console.log('ok   ' + what); } catch (e) { bad.push(what); console.log('FAIL ' + what + ': ' + String(e.message).split('\n').slice(0, 12).join(' ')); } };
const mid = async (p, sel) => { await p.locator(sel).first().scrollIntoViewIfNeeded(); const b = await p.locator(sel).first().boundingBox(); assert(b, sel + ' is on the page'); return [b.x + b.width / 2, b.y + b.height / 2]; };
const at = p => p.evaluate(() => { const s = window.S88.song, t = window.S88RackStudio.state.track, tr = s.tracks[t]; return { t, notes: (tr?.patterns[tr.cur || 0]?.notes || []).map(n => n.n + '@' + n.s), level: s.tracks[0].level, bpm: s.bpm, tracks: s.tracks.length, steps: window.S88Doc.history.map(e => e.label), racks: s.tracks.flatMap((_, i) => (window.S88Racks.rackAt(s, i) ? [i] : [])) }; });
/** the song with nothing in it but two tracks, neither with a rack */
const plain = p => p.evaluate(() => { const M = window.S88, s = JSON.parse(JSON.stringify(M.song)); s.tracks = [M.newTrack(0, { name: 'ONE', mode: 0 }), M.newTrack(1, { name: 'TWO', mode: 0 })]; for (const t of s.tracks) t.patterns[0].notes = [M.note({ s: 0, n: 50, l: 1, v: 90 })]; s.scenes = s.scenes.slice(0, 1).map(x => ({ ...x, pats: [0, 0] })); delete s.sections; s.micro = []; s.tables = []; window.S88Doc.load(s); });
const value = p => p.evaluate(() => { const s = window.S88.song, r = window.S88Racks.rackAt(s, window.S88RackStudio.state.track); return JSON.stringify(s.micro[r.design].graph); });
try {
  const p = await room(browser, 'room:script', { errors, viewport: { width: 1440, height: 900 } }); await plain(p); await p.enter('rack:quintet'); await p.waitForSelector('.cl-face');

  // ---- a knob turned while notes come in
  await check('the notes recorded while it turns stay, and so does what else was changed', async () => {
    await p.evaluate(() => { const RS = window.S88RackStudio; window.S88App.U.track = RS.state.track; return window.S88C.exec('rack.module', { def: RS.state.data.modules.find(d => d.title === 'CABINET 901 LFO') }); }); await p.waitForSelector('.rk-mod [data-rk-node]');
    const was = await at(p), g0 = await value(p), sel = '.rk-mod [data-rk-node] .pt-hit', [x, y] = await mid(p, sel);
    await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y - 20, { steps: 4 }); await p.waitForTimeout(120);
    await p.evaluate(() => { const M = window.S88, s = JSON.parse(JSON.stringify(M.song)), tr = s.tracks[window.S88RackStudio.state.track]; tr.patterns[tr.cur || 0].notes.push(M.note({ s: 5, n: 64, l: 2, v: 90 })); window.S88Doc.engineSong(s, 'RECORDED'); window.S88Doc.dispatch([window.S88Ops.set(['tracks', 0, 'level'], 33), window.S88Ops.set(['bpm'], 97)], { label: 'ELSEWHERE', source: 'remote', history: false }); });
    await p.mouse.move(x, y - 45, { steps: 4 }); await p.waitForTimeout(120); await p.mouse.up(); await p.waitForTimeout(700); const now = await at(p);
    assert.deepEqual(now.notes, was.notes.concat('64@5')); assert.equal(now.level, 33); assert.equal(now.bpm, 97); assert.notEqual(await value(p), g0, 'and the knob is where it was let go'); assert.equal(now.steps.length, was.steps.length + 2, 'two steps: ' + was.steps + ' | ' + now.steps);
    await p.evaluate(() => window.S88Doc.undo()); assert.equal(await value(p), g0, 'one Undo has the knob back'); const left = await at(p); assert.deepEqual(left.notes, was.notes.concat('64@5'), 'and leaves the notes'); assert.equal(left.level, 33);
  });

  // ---- a tempo on a drawn face is taken back where it stood, with notes recorded meanwhile
  await check('a drawn face that turns the tempo: its tries are one step, and the notes stay', async () => {
    await p.enter('room:script'); await plain(p); await p.enter('rack:sb-sampler'); await p.waitForSelector('.wh-sheet'); await p.waitForTimeout(300); const was = await at(p), [x, y] = await mid(p, '[data-sb-knob="tempo"]');
    await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y - 25, { steps: 4 }); await p.waitForTimeout(150); assert.notEqual((await at(p)).bpm, was.bpm, 'heard as it turns');
    await p.evaluate(() => { const M = window.S88, s = JSON.parse(JSON.stringify(M.song)), tr = s.tracks[window.S88RackStudio.state.track]; tr.patterns[tr.cur || 0].notes.push(M.note({ s: 5, n: 64, l: 2, v: 90 })); window.S88Doc.engineSong(s, 'RECORDED'); });
    await p.mouse.move(x, y - 50, { steps: 4 }); await p.waitForTimeout(150); await p.mouse.up(); await p.waitForTimeout(700); const now = await at(p); assert.notEqual(now.bpm, was.bpm); assert(now.notes.includes('64@5'), 'the note is there: ' + now.notes);
    await p.evaluate(() => window.S88Doc.undo()); const back = await at(p); assert.equal(back.bpm, was.bpm); assert(back.notes.includes('64@5'), 'after Undo too');
  });

  // ---- the keys drawn under the rack
  await check('a key of the rack played while recording is written, and one held from before is let go', async () => {
    await p.enter('room:script'); await plain(p); await p.enter('rack:quintet'); await p.waitForSelector('.cl-keys [data-rk-key="60"]'); const was = await at(p);
    await p.evaluate(() => { const M = window.S88; window.said = []; for (const k of ['noteOn', 'noteOff', 'liveNoteOn', 'liveNoteOff']) { const f = M[k]; M[k] = (...a) => { window.said.push(k + ' ' + a[1]); return f(...a); }; } });
    const low = async k => { const b = await p.locator(`.cl-keys [data-rk-key="${k}"]`).boundingBox(); return [b.x + b.width / 2, b.y + b.height * .9]; }, c = await low(60), e = await low(64);
    await p.mouse.move(c[0], c[1]); await p.mouse.down(); await p.waitForTimeout(100); await p.evaluate(() => { window.S88C.exec('transport.rec'); if (!window.S88.status.transport.playing) window.S88.play(); }); await p.waitForFunction(() => window.S88.transport.rec && window.S88.status.transport.playing); await p.mouse.up();
    await p.waitForTimeout(300); await p.mouse.move(e[0], e[1]); await p.mouse.down(); await p.waitForTimeout(250); await p.mouse.up(); await p.waitForTimeout(500); await p.evaluate(() => { window.S88C.exec('transport.rec'); window.S88.stop(); }); await p.waitForTimeout(700);
    assert.deepEqual(await p.evaluate(() => window.said), ['noteOn 60', 'noteOff 60', 'liveNoteOn 64', 'liveNoteOff 64']); const now = await at(p); assert(now.notes.some(n => n.startsWith('64@')), 'written: ' + now.notes); assert.equal(now.notes.filter(n => n.startsWith('60@')).length, was.notes.filter(n => n.startsWith('60@')).length, 'the key from before is not');
    await p.enter('room:script'); await p.waitForTimeout(300); assert.equal(await p.evaluate(() => window.S88.song.tracks.length), was.tracks, 'and the rack stays with what was played on it');
  });

  // ---- a track chosen for it
  for (const [to, want, n] of [['1', [1], 2], ['new', [2], 3]]) await check(`the rack looked at, then put on ${to === 'new' ? 'a new track' : 'track 2'}, is there alone`, async () => {
    await p.enter('room:script'); await plain(p); await p.enter('rack:west-208'); await p.waitForSelector('select[data-rk-sel=track]'); await p.waitForTimeout(300); const was = await at(p); assert.deepEqual(was.racks, [2], 'it is looked at on a track of its own');
    const list = await p.locator('select[data-rk-sel=track]').evaluate(s => [...s.options].map(o => o.value)); await p.locator('select[data-rk-sel=track]').selectOption(to === 'new' ? list.at(-1) : to); await p.waitForFunction(() => !window.S88RackStudio.state.busy); await p.waitForTimeout(500);
    const now = await at(p); assert.deepEqual(now.racks, want); assert.equal(now.tracks, n); assert.equal(now.t, want[0]); await p.enter('room:script'); await p.waitForTimeout(300); assert.deepEqual(await p.evaluate(() => { const s = window.S88.song; return [s.tracks.length, s.micro.filter(Boolean).length]; }), [n, 1], 'closed, that is what the song has');
    await p.evaluate(() => window.S88Doc.undo()); assert.equal(await p.evaluate(() => window.S88.song.tracks.length), 2, 'and one Undo takes it away');
  });
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
if (bad.length) { console.error(bad.length + ' failed'); process.exit(1); }
console.log('a rack recorded into, and sent to a track: OK');
