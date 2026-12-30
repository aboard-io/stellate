// Exhaustive headless audit of EVERY lesson in Stellate 88:
//   - all `use "room"` studios (ui/spl/studios/**/*.spl)
//   - all courses (ui/spl/courses/*.spl)
//   - all tutorials (ui/tutorials/*.spl)
//   - all console lessons (ui/spl/lessons/*.spl)
// Text and assertions only: no browser, no screenshots.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const UI = join(ROOT, 'ui');
import * as kit from './hosts-kit.mjs';
import { hearAll } from './lessons-heard.mjs';
async function getBoot() { return kit.H; }

function walkSpl(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = join(dir, e.name);
    return e.isDirectory() ? walkSpl(p) : e.name.endsWith('.spl') ? [p] : [];
  }).sort();
}

const roomFiles = walkSpl(join(UI, 'spl/studios'))
  .filter(p => /use\s+"room"/.test(readFileSync(p, 'utf8')));

test('all use-"room" lessons parse, declare required metadata, and have valid steps', async () => {
  const H = await getBoot();
  const A = globalThis.window.S88App;
  const errors = [];
  const summary = { total: roomFiles.length, steps: 0, bySurface: {} };

  for (const file of roomFiles) {
    const rel = relative(join(UI, 'spl/studios'), file).replace(/\.spl$/, '');
    const id = rel.split('/').pop();
    const src = readFileSync(file, 'utf8');
    const title = /^# @title (.+)$/m.exec(src)?.[1]?.trim();
    const icon = /^# @icon (.+)$/m.exec(src)?.[1]?.trim();
    const about = /^# @about (.+)$/m.exec(src)?.[1]?.trim();
    if (!title) errors.push(`${id}: missing @title`);
    if (!icon) errors.push(`${id}: missing @icon`);
    if (!about) errors.push(`${id}: missing @about`);
    const forbiddenRe = new RegExp(
      String.fromCharCode(65, 114, 116, 117, 114, 105, 97) + '|' +
      String.fromCharCode(77, 111, 100, 97, 114, 116, 116),
      'i'
    );
    if (forbiddenRe.test(src)) errors.push(`${id}: forbidden vendor name`);

    let spec;
    try {
      spec = await A.readRoom(src, id === 'genres' || id === 'genre-ears' ? 'HOUSE' : undefined);
    } catch (e) {
      errors.push(`${id}: readRoom failed: ${e.message}`);
      continue;
    }
    if (!spec || !spec.surface) {
      errors.push(`${id}: readRoom returned no surface`);
      continue;
    }
    summary.bySurface[spec.surface] = (summary.bySurface[spec.surface] || 0) + 1;
    const lesson = Array.isArray(spec.lesson) ? spec.lesson : [];
    if (!lesson.length) {
      errors.push(`${id}: lesson has 0 steps`);
      continue;
    }
    summary.steps += lesson.length;
    lesson.forEach((step, idx) => {
      if (!step.goal || !String(step.goal).trim()) errors.push(`${id} step ${idx + 1}: empty goal`);
      if (step.ask == null || !String(step.ask).trim()) errors.push(`${id} step ${idx + 1}: empty ask`);
      if (step.recap == null || !String(step.recap).trim()) errors.push(`${id} step ${idx + 1}: empty recap`);
    });
  }

  console.log(`lessons-all (room specs): ${summary.total} lessons, ${summary.steps} steps`, summary.bySurface);
  assert.deepEqual(errors, [], `Room lesson spec errors:\n${errors.join('\n')}`);
});

test('all use-"room" lessons open via room.open, step forward/back, and leave cleanly', async () => {
  const H = await getBoot();
  const C = globalThis.window.S88C;
  const U = globalThis.window.S88State.U;
  const A = globalThis.window.S88App;
  const errors = [];
  let opened = 0, stepped = 0;

  for (const file of roomFiles) {
    const id = file.split('/').pop().replace(/\.spl$/, '');
    const before = H.errors.length;
    try {
      await C.exec('studio.open', id === 'genres' || id === 'genre-ears' ? { name: id, genre: 'HOUSE' } : { name: id });
      await H.tick(4);
      if (U.room.id !== id) {
        errors.push(`${id}: room.open did not set U.room.id (got "${U.room.id}")`);
        continue;
      }
      opened++;
      const spec = A.room();
      const n = spec?.lesson?.length || 0;
      if (n > 0) {
        try { A.roomScore && A.roomScore(); } catch (e) { errors.push(`${id} step 0 roomScore: ${e.message}`); }
      }
      if (n > 1) {
        const last = n - 1;
        if (C.when('lesson.step', { k: last })) {
          await C.exec('lesson.step', { k: last });
          await H.tick(2);
          if (U.room.step !== last) errors.push(`${id}: room.step(${last}) ended at ${U.room.step}`);
          stepped++;
        }
        if (C.when('lesson.back')) {
          await C.exec('lesson.back');
          await H.tick(2);
        }
      }
      if (C.when('studio.leave')) {
        await C.exec('studio.leave');
        await H.tick(2);
      }
    } catch (e) {
      errors.push(`${id}: threw ${e && e.message || e}`);
      try { if (C.when('studio.leave')) await C.exec('studio.leave'); } catch {}
    }
    if (H.errors.length > before) {
      errors.push(`${id}: runtime errors: ${H.errors.slice(before).join(' | ')}`);
    }
  }

  console.log(`lessons-all (room runtime): ${opened}/${roomFiles.length} opened, ${stepped} jumped to last step`);
  assert.deepEqual(errors, [], `Room runtime errors:\n${errors.join('\n')}`);
});

test('all courses, tutorials, and console lessons parse cleanly', async () => {
  const H = await getBoot();
  const A = globalThis.window.S88App;
  const P = globalThis.window.S88Spl;
  const errors = [];

  const courses = readdirSync(join(UI, 'spl/courses')).filter(f => f.endsWith('.spl')).sort();
  for (const f of courses) {
    const src = readFileSync(join(UI, 'spl/courses', f), 'utf8');
    const parsed = P.parse(src);
    if (!parsed.ok) errors.push(`course ${f}: parse failed: ${parsed.error} (line ${parsed.line})`);
  }

  const tuts = readdirSync(join(UI, 'tutorials')).filter(f => f.endsWith('.spl')).sort();
  for (const f of tuts) {
    const src = readFileSync(join(UI, 'tutorials', f), 'utf8');
    const parsed = P.parse(src);
    if (!parsed.ok) errors.push(`tutorial ${f}: parse failed: ${parsed.error} (line ${parsed.line})`);
  }

  const lessons = readdirSync(join(UI, 'spl/lessons')).filter(f => f.endsWith('.spl')).sort();
  for (const f of lessons) {
    const src = readFileSync(join(UI, 'spl/lessons', f), 'utf8');
    const parsed = P.parse(src);
    if (!parsed.ok) errors.push(`console lesson ${f}: parse failed: ${parsed.error} (line ${parsed.line})`);
  }

  console.log(`lessons-all (other): ${courses.length} courses, ${tuts.length} tutorials, ${lessons.length} console lessons`);
  assert.deepEqual(errors, [], errors.join('\n'));
});

test('S88Shelf organizes lessons into Composition, Acoustics, Production, Performance in order', async () => {
  const vm = await import('node:vm');
  const S88L10n = (await import('../ui/lib/l10n/index.js')).default;
  const read = f => readFileSync(join(UI, f), 'utf8');
  const json = f => JSON.parse(read(f));
  const ctx = vm.createContext({ console, setTimeout, S88L10n });
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.runInContext('document = undefined; S88StudioLabs = undefined;', ctx);
  for (const f of ['kit/icons.js', 'kit/genre-picks.js', 'kit/shelf.js', 'sys-previews.js', 'sys-modules.js']) {
    vm.runInContext(read(f), ctx, { filename: f });
  }
  const { S88Shelf: S, S88SysModules: M } = ctx;
  const lib = json('library-index.json'), scripts = json('spl/scripts.json');
  lib.repertoire = json('spl/scores/index.json').map(x => ({ name: x.title, path: 'spl/scores/' + x.id + '.spl', ...x }));
  for (const k of ['studios', 'racks', 'pictures']) lib[k] = lib[k].map(x => ({ ...x, ...scripts[k].find(y => y.id === x.id) }));
  for (const x of lib.micro) { const e = scripts.effects.find(y => y.id === x.id); if (e) Object.assign(x, { path: e.path, icon: e.icon, folder: e.folder, about: e.about }); }
  const page = vm.createContext({ console, S88L10n }); page.window = page;
  vm.runInContext(read('studio-labs.js'), page);
  const labs = page.S88StudioLabs.APPS.map(a => ({ id: a.id, title: a.title, about: '' }));
  const catalog = M.buildCatalog({ libIndex: lib, labApps: labs, courses: scripts.courses.map(c => ({ id: c.id, title: c.name })), tutorials: lib.tutorials, docs: json('docs/index.json'), genresCatalog: json('genres.json').genres, customGenres: [{ name: 'MINE', bpm: 90 }], localSampleCds: [{ name: 'CD' }] });
  S.take(catalog);
  const learn = S.TREE.find(t => t.id === 'learn');
  const parts = [...new Set(Array.from(learn.kids, k => k.within).filter(Boolean))];
  assert.deepEqual(parts, ['Composition', 'Acoustics', 'Production', 'Performance']);
  assert.equal(learn.kids.at(-1).id, 'learn.docs');
  const byPart = name => { const at = new Set(Array.from(learn.kids).filter(k => k.within === name).map(k => k.id)); return S.items().filter(x => at.has(x.at.node) && x.kind !== 'sound_page').map(x => x.uid); };
  const comp = byPart('Composition'), acou = byPart('Acoustics'), prod = byPart('Production'), perf = byPart('Performance');
  assert.ok(comp.indexOf('learn:first') < comp.indexOf('course:drums') && comp.indexOf('course:drums') < comp.indexOf('course:harmony') && comp.indexOf('course:harmony') < comp.indexOf('course:counterpoint'), 'composition progression');
  assert.ok(acou.indexOf('studio:sound-partials') < acou.indexOf('studio:acoustics-strings') && acou.indexOf('studio:acoustics-strings') < acou.indexOf('studio:colour-voice') && acou.indexOf('studio:colour-voice') < acou.indexOf('studio:pitch-string'), 'acoustics progression');
  assert.ok(prod.indexOf('studio:mix') < prod.indexOf('studio:prod-gain') && prod.indexOf('studio:prod-gain') < prod.indexOf('studio:prod-eq') && prod.indexOf('studio:prod-eq') < prod.indexOf('studio:prod-dynamics') && prod.indexOf('studio:prod-dynamics') < prod.indexOf('studio:prod-space') && prod.indexOf('studio:prod-space') < prod.indexOf('studio:prod-master'), 'production progression');
  assert.ok(perf.indexOf('learn:ear') >= 0 && perf.indexOf('learn:ear') < perf.indexOf('learn:hanon') && perf.indexOf('learn:hanon') < perf.indexOf('learn:sight') && perf.indexOf('learn:sight') < perf.indexOf('studio:dj'), 'performance progression');
  // (what the list says of itself: every lesson once, building a sound with acoustics, the two halves of the drop together, words after what they name)
  const all = Object.values(S.LEARN_ORDER).flatMap(l => [...l]), before = (l, ...ids) => ids.every((id, i) => l.indexOf(id) >= 0 && (!i || l.indexOf(ids[i - 1]) < l.indexOf(id)));
  assert.equal(new Set(all).size, all.length, 'a lesson stands in one place');
  assert.ok(['studio:sing-a-line', 'studio:horns', 'studio:piano-pedals'].every(x => acou.includes(x)), 'building a sound is acoustics');
  assert.equal(prod.indexOf('tut:bigger'), prod.indexOf('tut:drop') + 1, 'the drop, then the drop made bigger');
  assert.ok(prod.includes('tut:mirror') && !comp.includes('tut:mirror'), 'the video tutorial is not composition');
  assert.ok(before(comp, 'studio:rhythm-pulse', 'course:drums') && before(comp, 'studio:chords-home', 'studio:chords-minor', 'learn:theory', 'learn:cof') && before(comp, 'studio:voices-round', 'course:counterpoint'), 'the ground before the course');
  assert.equal(S.TREE.find(t => t.id === 'studios').kids.some(k => k.id === 'studios.theory'), false, 'studios.theory removed');
  console.log(`lessons-all (4 categories): Composition=${comp.length}, Acoustics=${acou.length}, Production=${prod.length}, Performance=${perf.length}`);
});

test('new Acoustics and Production lessons pass real checks and room.show restores state', async () => {
  const H = await getBoot();
  const C = globalThis.window.S88C;
  const A = globalThis.window.S88App;
  const U = globalThis.window.S88State.U;

  // Test all 5 Acoustics lessons step 0 completion + keep() restoring state
  const acousticsCases = [
    { id: 'acoustics-strings', cmd: 'acoustics.set', args: { k: 'posY', value: 12 } },
    { id: 'acoustics-bowed', cmd: 'acoustics.set', args: { k: 'posY', value: 10 } },
    { id: 'acoustics-winds', cmd: 'acoustics.model', args: null },
    { id: 'acoustics-struck', cmd: 'acoustics.set', args: { k: 'pos', value: 118 } },
    { id: 'acoustics-formants', cmd: 'acoustics.set', args: { k: 'pos', value: 124 } },
  ];
  for (const tc of acousticsCases) {
    await C.exec('studio.open', { name: tc.id });
    await H.tick(3);
    if (C.when('lesson.reset')) { await C.exec('lesson.reset'); await H.tick(2); }
    assert.equal(U.room.id, tc.id);
    assert.equal(globalThis.window.S88.song.tracks[0].mode, 0, `${tc.id} plays its instrument, not a drum kit`);
    const before = A.roomScore();
    assert.equal(before.ok, false, `${tc.id} should not start completed`);
    if (tc.cmd === 'acoustics.model') {
      for (const m of A.acousticsRoom.modelsOf()) await C.exec('acoustics.model', { name: m });
    } else {
      await C.exec(tc.cmd, tc.args);
      if (tc.id === 'acoustics-strings') {
        const patch = kit.M.song.tracks[0].patch;
        assert.equal(patch.instrument.controls.pluck, 12);
        assert.equal(patch.ops, undefined);
      }
    }
    const after = A.roomScore();
    assert.equal(after && after.ok, true, `${tc.id} step 0 should pass after ${tc.cmd} (got ${JSON.stringify(after)}, vals=${JSON.stringify(tc.id.startsWith('acoustics-') ? A.acousticsRoom.now().vals : A.productionRoom.now())})`);
    await C.exec('studio.leave');
  }

  // Test keep() restores state cleanly after room.show on acoustics-strings
  await C.exec('studio.open', { name: 'acoustics-strings' });
  await H.tick(3);
  if (C.when('lesson.reset')) { await C.exec('lesson.reset'); await H.tick(2); }
  const startPos = A.acousticsRoom.now().vals.posY;
  const backAc = A.roomKinds.acoustics.keep();
  await C.exec('acoustics.set', { k: 'posY', value: 10 });
  assert.equal(A.acousticsRoom.now().vals.posY, 10);
  backAc();
  assert.equal(A.acousticsRoom.now().vals.posY, startPos, 'acoustics keep() must restore it');
  await C.exec('studio.leave');

  // Test all 5 Production lessons step 0 completion + keep() restoring state
  const prodCases = [
    { id: 'prod-gain', cmd: 'prod.set', args: { track: 0, k: 'level', value: 76 } },
    { id: 'prod-eq', cmd: 'prod.set', args: { track: 2, k: 'eqLow', value: 34 } },
    { id: 'prod-dynamics', cmd: 'prod.set', args: { track: 0, k: 'compThresh', value: 45 } },
    { id: 'prod-space', cmd: 'prod.set', args: { track: 2, k: 'pan', value: -52 } },
    { id: 'prod-master', cmd: 'prod.set', args: { track: 0, k: 'drive', value: 22 } },
  ];
  for (const tc of prodCases) {
    await C.exec('studio.open', { name: tc.id });
    await H.tick(3);
    if (C.when('lesson.reset')) { await C.exec('lesson.reset'); await H.tick(2); }
    assert.equal(U.room.id, tc.id);
    const before = A.roomScore();
    assert.equal(before.ok, false, `${tc.id} should not start completed`);
    await C.exec(tc.cmd, tc.args);
    const after = A.roomScore();
    assert.equal(after.ok, true, `${tc.id} step 0 should pass after ${tc.cmd}`);
    await C.exec('studio.leave');
  }

  // Verify A/B bypass, solo, and mono checks on real steps
  await C.exec('studio.open', { name: 'prod-eq' });
  await H.tick(3);
  await C.exec('lesson.step', { k: 5 });
  assert.equal(A.roomScore().ok, false);
  const backPr = A.roomKinds.production.keep();
  await C.exec('prod.bypass');
  await C.exec('prod.bypass');
  assert.equal(A.roomScore().ok, true, 'prod-eq A/B step passes after 2 bypass toggles');
  backPr();
  assert.equal(A.productionRoom.now().abCount, 0, 'production keep() must restore abCount');
  await C.exec('studio.leave');

  await C.exec('studio.open', { name: 'prod-space' });
  await H.tick(3);
  await C.exec('lesson.step', { k: 5 });
  assert.equal(A.roomScore().ok, false);
  await C.exec('prod.mono');
  assert.equal(A.roomScore().ok, false, 'one speaker alone is half of it');
  await C.exec('prod.mono');
  assert.equal(A.roomScore().ok, true, 'prod-space mono check passes');
  await C.exec('lesson.step', { k: 6 });
  assert.equal(globalThis.window.S88.song.mix.width > 0, true, 'the mono check does not go on into the mix that is kept');
  await C.exec('studio.leave');

  await C.exec('studio.open', { name: 'prod-gain' });
  await H.tick(3);
  await C.exec('lesson.step', { k: 4 });
  assert.equal(A.roomScore().ok, false);
  await C.exec('prod.solo', { t: 1 });
  assert.equal(A.roomScore().ok, false, 'the bass alone, and not yet the band');
  await C.exec('prod.solo', { t: 1 });
  assert.equal(A.roomScore().ok, true, 'prod-gain solo check passes');
  await C.exec('studio.leave');
});

test('every step of the Acoustics and Production lessons is about a control its instrument has, starts undone, and Show me does it', async () => {
  const H = await getBoot(), C = globalThis.window.S88C, A = globalThis.window.S88App, M = globalThis.window.S88, wrong = [];
  for (const id of ['strings', 'bowed', 'winds', 'struck', 'formants'].map(x => 'acoustics-' + x).concat(['gain', 'eq', 'dynamics', 'space', 'master'].map(x => 'prod-' + x))) {
    await C.exec('studio.open', { name: id }); await H.tick(3);
    const steps = A.room().lesson;
    for (let k = 0; k < steps.length; k++) {
      await C.exec('lesson.step', { k }); await H.tick(2);
      const patch = M.song.tracks[0].patch;
      const s = steps[k], own = id.startsWith('acoustics') ? M.kindFields(M.layers(patch)[0]).map((/** @type {[string, ...unknown[]]} */ f) => f[0]) : null;
      if (own) for (const key of s.move || []) if (!own.includes(key)) wrong.push(`${id} ${k + 1}: ${s.model} has no ${key}`);
      if (!s.to) continue;
      const score = A.roomScore();
      if (!score || score.ok) wrong.push(`${id} ${k + 1}: done before it is begun`);
      await C.exec(own ? 'acoustics.set' : 'prod.set', own ? { k: s.to.k, value: s.to.v } : { track: s.to.track, k: s.to.k, value: s.to.v });
      if (!A.roomScore()?.ok) wrong.push(`${id} ${k + 1}: what Show me sets does not pass`);
    }
    await C.exec('studio.leave');
  }
  assert.deepEqual(wrong, []);
});

test('the lesson before and after, and the lesson from its top', async () => {
  const H = await getBoot(), C = globalThis.window.S88C, A = globalThis.window.S88App, U = globalThis.window.S88State.U, Host = globalThis.window.S88Host, was = Host.lessonOrder, went = [];
  Host.lessonOrder = () => ({ 'learn.acoustics': ['studio:acoustics-strings', 'studio:acoustics-bowed', 'lab:synthbook'] });
  try {
    await C.exec('studio.open', { name: 'acoustics-strings' }); await H.tick(3); await C.exec('lesson.reset'); await H.tick(3);
    assert.equal(C.when('lesson.prevLesson'), false); await C.exec('lesson.nextLesson'); await H.tick(3); assert.equal(U.room.id, 'acoustics-bowed');
    assert.equal(C.when('lesson.nextLesson'), false, 'only a studio opens here'); Host.enterLesson = id => went.push(id);
    await C.exec('lesson.nextLesson'); await C.exec('lesson.prevLesson'); assert.deepEqual(went, ['lab:synthbook', 'studio:acoustics-strings'], 'the page goes to any lesson');
    await C.exec('lesson.step', { k: 6 }); await C.exec('acoustics.set', { k: 'pos', value: 33 }); await C.exec('lesson.reset'); await H.tick(3);
    assert.equal(U.room.step, 0); assert.deepEqual([A.acousticsRoom.now().vals.posY, A.roomScore().ok], [100, false], 'as it began');
    assert.notEqual(A.acousticsRoom.now().vals.pos, 33);
  } finally { if (was) Host.lessonOrder = was; else delete Host.lessonOrder; delete Host.enterLesson; await C.exec('studio.leave'); }
});

test('every word the views of the ten lessons ask for is in the English file', () => {
  const en = readFileSync(join(UI, 'locales/en/spl.ftl'), 'utf8'), has = new Set([...en.matchAll(/^([\w-]+) =/gm)].map(m => m[1])), missing = [];
  for (const [f, stem] of [['lesson-views-acoustics.js', 'lesson-acoustics-'], ['lesson-views-production.js', 'lesson-production-']]) {
    const src = readFileSync(join(UI, f), 'utf8');
    for (const m of src.matchAll(/\bsay\('([\w-]+)'/g)) if (!/-$/.test(m[1]) && !has.has(stem + m[1])) missing.push(stem + m[1]);
    for (const m of src.matchAll(/(?:aria-label|title)['"]?: '([^']+)'/g)) missing.push(f + ' says ' + m[1]);
  }
  assert.deepEqual(missing, []);
});

test('Show me changes the song itself, so that it is heard, and gives the song back', async () => {
  const H = await getBoot(), { C, A, M } = kit, wrong = [], song = () => JSON.stringify(M.song.tracks.map(({ patterns, ...t }) => t)) + JSON.stringify(M.song.mix);
  for (const id of ['strings', 'bowed', 'winds', 'struck', 'formants'].map(x => 'acoustics-' + x).concat(['gain', 'eq', 'dynamics', 'space', 'master'].map(x => 'prod-' + x))) {
    await C.exec('studio.open', { name: id }); await H.tick(3); await C.exec('lesson.reset'); await H.tick(3);
    for (const [k, s] of A.room().lesson.entries()) {
      if (!s.show?.length) continue;
      await C.exec('lesson.step', { k }); await H.tick(2); const was = song(), seen = new Set(); let ok = false, over = false;
      const showing = C.exec('lesson.show'); Promise.resolve(showing).then(() => { over = true; });
      for (let i = 0; i < 400 && !over; i++) { await H.wait(50); await H.tick(1); seen.add(song()); ok ||= !!A.roomScore()?.ok; }
      if (seen.size < 2) wrong.push(`${id} ${k + 1}: nothing is heard to change`); if (s.to && !ok) wrong.push(`${id} ${k + 1}: it does not show the answer`); if (song() !== was) wrong.push(`${id} ${k + 1}: the song is not given back`);
    }
  }
  await C.exec('studio.leave'); assert.deepEqual(wrong, []);
});

// ---- what a step says of the sound, in the sound: the song before and after its control is set, from the real engine
/** [lesson, step, the part alone or the whole mix, what its words promise of A (before) and B (after)] */
const PROMISES = [
  ['acoustics-strings', 1, 0, 'thinner and brighter', (a, b) => b.bright > a.bright * 1.05],
  ['acoustics-strings', 2, 0, 'rounder', (a, b) => b.bright < a.bright * 0.95],
  ['acoustics-strings', 3, 0, 'dies almost at once', (a, b) => b.body < a.body - 20],
  ['acoustics-strings', 4, 0, 'the notes run into each other', (a, b) => b.body > a.body + 10],
  ['acoustics-bowed', 1, 0, 'much louder', (a, b) => b.level > a.level + 6],
  ['acoustics-bowed', 2, 0, 'much quieter', (a, b) => b.level < a.level - 6],
  ['acoustics-bowed', 3, 0, 'firmer and louder', (a, b) => b.level > a.level + 3],
  ['acoustics-bowed', 4, 0, 'louder', (a, b) => b.level > a.level + 3],
  ['acoustics-bowed', 5, 0, 'the gaps ring', (a, b) => b.tail > a.tail + 20],
  ['acoustics-winds', 2, 0, 'louder and brighter', (a, b) => b.level > a.level + 6 && b.bright > a.bright * 1.2],
  ['acoustics-winds', 3, 0, 'chokes', (a, b) => b.level < a.level - 20],
  ['acoustics-winds', 4, 0, 'quiet and thin', (a, b) => b.level < a.level - 6 && b.bright > a.bright * 1.1],
  ['acoustics-winds', 5, 0, 'small', (a, b) => b.level < a.level - 6],
  ['acoustics-struck', 1, 0, 'brighter', (a, b) => b.bright > a.bright * 1.1],
  ['acoustics-struck', 2, 0, 'darker', (a, b) => b.bright < a.bright * 0.95],
  ['acoustics-struck', 3, 0, 'the chord builds up', (a, b) => b.body > a.body + 10],
  ['acoustics-struck', 4, 0, 'much louder', (a, b) => b.level > a.level + 6],
  ['acoustics-formants', 1, 0, 'both formants go down', (a, b) => b.bright < a.bright * 0.7],
  ['acoustics-formants', 2, 0, 'smaller singers', (a, b) => b.bright > a.bright * 1.15],
  ['prod-gain', 1, 'solo', 'quieter', (a, b) => b.level < a.level - 1.5],
  ['prod-gain', 2, 'solo', 'quieter', (a, b) => b.level < a.level - 1.5],
  ['prod-gain', 3, 'solo', 'quieter', (a, b) => b.level < a.level - 1.5],
  ['prod-gain', 4, 'solo', 'quieter', (a, b) => b.level < a.level - 1],
  ['prod-eq', 1, 'solo', 'less low end', (a, b) => b.low < a.low - 5],
  ['prod-eq', 2, 'solo', 'keeps its depth, gives up the middle', (a, b) => b.bright < a.bright && b.low > a.low - 4],
  ['prod-eq', 3, 'solo', 'the lift is heard to move up', (a, b) => b.bright > a.bright * 1.2],
  ['prod-eq', 4, 'solo', 'less of the lift', (a, b) => b.bright < a.bright],
  ['prod-eq', 5, 'solo', 'the hi-hat comes out', (a, b) => b.top > a.top + 1.5],
  ['prod-dynamics', 1, 'solo', 'the hits are held', (a, b) => b.spread < a.spread - 3],
  ['prod-dynamics', 2, 'solo', 'some loud and some soft', (a, b) => b.spread > a.spread + 0.5],
  ['prod-dynamics', 3, 'solo', 'the snap gets past', (a, b) => b.peak > a.peak + 2],
  ['prod-dynamics', 4, 'solo', 'loud and soft notes come together', (a, b) => b.spread < a.spread - 1],
  ['prod-space', 1, 'solo', 'to the left', (a, b) => Math.abs(a.side) < 1.5 && b.side > a.side + 3],
  ['prod-space', 2, 'solo', 'the same in both speakers', (a, b) => a.side < -3 && Math.abs(b.side) < 0.5],
  ['prod-space', 3, 'solo', 'further into the room', (a, b) => b.side < a.side - 2.5 && b.tail > a.tail + 1],
  ['prod-space', 4, 'solo', 'less of the hall', (a, b) => b.tail < a.tail - 2],
  ['prod-space', 5, 0, 'less is lost on one speaker', (a, b) => b.lost < a.lost - 0.3],
  ['prod-master', 1, 'solo', 'thicker, not louder', (a, b) => b.body > a.body + 1 && Math.abs(b.level - a.level) < 1],
  ['prod-master', 2, 0, 'the loud moments dip', (a, b) => b.loud < a.loud - 0.2],
  ['prod-master', 3, 0, 'the peaks stop a decibel lower', (a, b) => a.peak > -0.6 && b.peak < -0.8 && b.peak > -1.6],
];
test('what a step promises is heard in the engine', async () => {
  const H = await getBoot(), { C, A, M, clone } = kit, wrong = [], of = (t, how) => { const s = clone(M.song); if (how) s.tracks.forEach((x, i) => { x.solo = i === t ? 1 : 0; }); return s; };
  let open = ''; const songs = [];
  for (const [id, k, how, says, holds] of PROMISES) {
    if (open !== id) { await C.exec('studio.open', { name: id }); await H.tick(3); await C.exec('lesson.reset'); await H.tick(3); open = id; }
    await C.exec('lesson.step', { k: k - 1 }); await H.tick(2); const { to } = A.room().lesson[k - 1], a = of(to.track, how);
    await C.exec(id.startsWith('ac') ? 'acoustics.set' : 'prod.set', { ...(to.track == null ? {} : { track: to.track }), k: to.k, value: to.v }); songs.push(a, of(to.track, how));
  }
  const at = await hearAll(songs);
  PROMISES.forEach(([id, k, , says, holds], i) => { const [a, b] = at.slice(i * 2, i * 2 + 2); if (!holds(a, b)) wrong.push(`${id} ${k}: not "${says}" ` + JSON.stringify([a, b], (_, v) => typeof v === 'number' ? +v.toFixed(1) : v)); });
  await C.exec('studio.leave'); assert.deepEqual(wrong, []);
});

test('what is compared is as loud: instruments with each other, a mix with and without its EQ, compression and finish', async () => {
  const H = await getBoot(), { C, A, M, clone } = kit, wrong = [], songs = [], sets = [];
  for (const id of ['strings', 'bowed', 'winds', 'struck', 'formants']) {
    await C.exec('studio.open', { name: 'acoustics-' + id }); await H.tick(3); const k = A.room().lesson.findIndex(s => s.models); await C.exec('lesson.step', { k }); await H.tick(2); sets.push([id, songs.length, A.room().lesson[k].models.length]);
    for (const name of A.room().lesson[k].models) { await C.exec('acoustics.model', { name }); songs.push(clone(M.song)); }
  }
  for (const id of ['eq', 'dynamics', 'master']) {
    await C.exec('studio.open', { name: 'prod-' + id }); await H.tick(3); await C.exec('lesson.step', { k: A.room().lesson.findIndex(s => s.check.pr_ab) }); await H.tick(2); sets.push([id, songs.length, 2, 0.7]); songs.push(clone(M.song));
    await C.exec('prod.bypass'); songs.push(clone(M.song)); if (id === 'master' && M.song.mix.glue) wrong.push('the glue stays on in the bypass'); await C.exec('prod.bypass');
  }
  await C.exec('studio.leave'); const at = await hearAll(songs);
  for (const [id, i, n, most = 3] of sets) { const l = at.slice(i, i + n).map(x => x.level); if (Math.max(...l) - Math.min(...l) > most) wrong.push(id + ' ' + l.map(v => v.toFixed(1))); }
  assert.deepEqual(wrong, []);
});
