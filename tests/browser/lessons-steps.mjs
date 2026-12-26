// The studios that teach, every step of each: "Show me" is watched, what it did is kept as if the learner had done it,
// and the step has to pass. So the example a lesson gives is an answer to what it asks, from the first step to the last.
// (lessons.mjs opens each studio and does its first step by hand.)
//   node tests/browser/lessons-steps.mjs [name ...]     SHOTS=folder a picture of every step   PHONE=1 on a phone   NOTES=1 what was written
import { chromium, devices } from './site.mjs';
import { room as opened } from './room.mjs';
const ALL = ['mix', 'acid-line', 'breaks-resample', 'build-instrument', 'cabinet', 'east-coast', 'horns', 'piano-pedals', 'sing-a-line', 'west-200', 'west-coast', 'dj', 'tape', 'drum-and-bass', 'genre-ears', 'melody', 'genres', 'cubes'];
const names = process.argv.slice(2).length ? process.argv.slice(2) : ALL, { SHOTS, PHONE, NOTES } = process.env;
// (a few steps count what a hand did, and a showing is no hand: these are done by the commands the hand runs)
const HANDS = { 'drum-and-bass 2': [['dnb.slice', { k: 0 }], ['dnb.slice', { k: 2 }], ['dnb.slice', { k: 4 }], ['dnb.slice', { k: 6 }]], 'tape 9': [['tape.gap', { value: 0.5 }], ['tape.feedback', { value: 0.9 }]], 'genre-ears 7': [['room.another', {}]], 'cubes 7': Array(5).fill(['rhythm.density', { d: -1 }]) };
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const context = await browser.newContext(PHONE ? devices['iPhone 13'] : { viewport: { width: 1280, height: 860 } });
let bad = 0;
const walk = async name => {
  const thrown = [], page = await opened(context, 'studio:' + name, { errors: thrown }), look = (f, a) => page.evaluate(f, a);
  await page.waitForFunction(n => window.S88LessonRoom.open === n && document.querySelector('.lr-body') && window.S88LessonRoom.kernel.S88.libraryLoaded, name, { timeout: 60000 });
  if (name === 'dj') await page.waitForFunction(() => window.S88LessonRoom.kernel.S88App.dj.ready(), null, { timeout: 90000 });
  // (what is shown stays: nothing is given back when the showing ends)
  await look(() => { const w = window.S88LessonRoom.kernel, keep = w.S88Doc.checkpoint; window.STAY = false;
    w.S88Doc.checkpoint = (...a) => { const back = keep(...a); return () => { if (!window.STAY) back(); }; };
    for (const k of Object.values(w.S88App.roomKinds)) if (k.keep) { const own = k.keep.bind(k); k.keep = () => { const back = own(); return () => { if (!window.STAY) back(); }; }; } });
  const steps = await look(() => window.S88LessonRoom.kernel.S88App.room().lesson.length), state = () => look(() => { const w = window.S88LessonRoom.kernel, R = w.S88State.U.room, q = w.S88App.roomScore(); return { k: R.step, ok: w.S88App.roomMet(), text: q ? q.text : '', phase: R.phase, busy: R.busy, won: R.won, fin: R.finished, goal: w.S88App.roomStep()?.goal, show: (w.S88App.roomStep()?.show || []).length, heard: w.S88App.roomStep()?.check?.listened != null }; });
  for (let i = 0; i < steps; ++i) {
    const s = await state(), said = name + ' ' + (i + 1) + ' ' + s.goal; let seen = false, now = s;
    if (s.k !== i) { console.log('FAIL ' + said + ': it is at step ' + (s.k + 1)); bad++; break; }
    if (SHOTS) await page.page.screenshot({ path: `${SHOTS}/${name}-${String(i + 1).padStart(2, '0')}.png` });
    if (s.show) {
      await look(() => { window.STAY = true; const w = window.S88LessonRoom.kernel; w.S88C.exec('room.show'); });
      for (const t = Date.now(); Date.now() - t < 45000;) { await page.waitForTimeout(150); now = await state(); if (now.k !== i || (now.phase !== 'show' && !now.busy)) break; if (now.ok && !seen) { seen = true; if (SHOTS) await page.page.screenshot({ path: `${SHOTS}/${name}-${String(i + 1).padStart(2, '0')}-shown.png` }); } }
    }
    if (now.k === i) for (const [id, a] of HANDS[name + ' ' + (i + 1)] || []) { await look(([c, q]) => { window.S88LessonRoom.kernel.S88C.exec(c, q); }, [id, a]); await page.waitForTimeout(400); }
    await look(() => { window.STAY = false; window.S88LessonRoom.kernel.S88State.U.room.touches ||= 1; });
    if (!s.show && !s.heard) { console.log('FAIL ' + said + ': it has no example'); bad++; await look(() => window.S88LessonRoom.kernel.S88C.exec('room.next')); await page.waitForTimeout(250); continue; }
    const passed = () => page.waitForFunction(k => { const R = window.S88LessonRoom.kernel.S88State.U.room; return R.step > k || R.won || R.finished; }, i, { timeout: 26000 }).then(() => true, () => false);
    const ok = now.k > i || await passed(); if (!ok) { bad++; now = await state(); }
    if (NOTES) console.log(await look(() => { const N = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], w = window.S88LessonRoom.kernel; return w.S88.song.tracks.map((t, k) => { const p = t.patterns[w.S88App.patternIndex(k)]; return p && p.notes.length ? '     ' + t.name + ': ' + p.notes.slice(0, 48).map(q => (q.s + 1) + ' ' + (t.mode === 3 ? (t.kit?.[q.n]?.name || q.n) : N[q.n % 12] + (Math.floor(q.n / 12) - 1)) + (q.l > 1 ? '/' + q.l : '')).join(', ') : ''; }).filter(Boolean).join('\n'); }));
    console.log((ok ? 'ok   ' : 'FAIL ') + said + (s.ok ? ' (done before you begin)' : '') + (ok ? '' : ': ' + now.text));
    if (await look(k => window.S88LessonRoom.kernel.S88State.U.room.step === k && !window.S88LessonRoom.kernel.S88State.U.room.finished, i).catch(() => true) && (await state()).k === i) await look(() => window.S88LessonRoom.kernel.S88C.exec('room.next'));
    await page.waitForTimeout(250);
  }
  if (thrown.length) { bad++; console.log('FAIL ' + name + ' errors: ' + thrown[0]); }
  await page.page.close();
};
try { for (const name of names) await walk(name).catch(e => { bad++; console.log('FAIL ' + name + ': ' + String(e.message || e).split('\n')[0]); }); } finally { await browser.close(); }
process.exit(bad ? 1 : 0);
