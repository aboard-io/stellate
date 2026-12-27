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
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = join(import.meta.dirname, '..');
const UI = join(ROOT, 'ui');
let _boot = null;
async function getBoot() { if (!_boot) { _boot = require('./headless.js').boot(); await _boot.ready; } return _boot; }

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
    if (/Arturia|Modartt/i.test(src)) errors.push(`${id}: forbidden vendor name`);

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
      await C.exec('room.open', id === 'genres' || id === 'genre-ears' ? { name: id, genre: 'HOUSE' } : { name: id });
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
        if (C.when('room.step', { k: last })) {
          await C.exec('room.step', { k: last });
          await H.tick(2);
          if (U.room.step !== last) errors.push(`${id}: room.step(${last}) ended at ${U.room.step}`);
          stepped++;
        }
        if (C.when('room.back')) {
          await C.exec('room.back');
          await H.tick(2);
        }
      }
      if (C.when('room.leave')) {
        await C.exec('room.leave');
        await H.tick(2);
      }
    } catch (e) {
      errors.push(`${id}: threw ${e && e.message || e}`);
      try { if (C.when('room.leave')) await C.exec('room.leave'); } catch {}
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
  assert.ok(perf.indexOf('learn:ear') < perf.indexOf('learn:sight') && perf.indexOf('learn:sight') < perf.indexOf('studio:piano-pedals') && perf.indexOf('studio:piano-pedals') < perf.indexOf('studio:dj'), 'performance progression');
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
    await C.exec('room.open', { name: tc.id });
    await H.tick(3);
    if (C.when('room.reset')) { await C.exec('room.reset'); await H.tick(2); }
    assert.equal(U.room.id, tc.id);
    assert.equal(globalThis.window.S88.song.tracks[0].mode, 0, `${tc.id} plays its instrument, not a drum kit`);
    const before = A.roomScore();
    assert.equal(before.ok, false, `${tc.id} should not start completed`);
    if (tc.cmd === 'acoustics.model') {
      for (const m of A.acousticsRoom.modelsOf()) await C.exec('acoustics.model', { name: m });
    } else {
      await C.exec(tc.cmd, tc.args);
    }
    const after = A.roomScore();
    assert.equal(after && after.ok, true, `${tc.id} step 0 should pass after ${tc.cmd} (got ${JSON.stringify(after)}, vals=${JSON.stringify(tc.id.startsWith('acoustics-') ? A.acousticsRoom.now().vals : A.productionRoom.now())})`);
    await C.exec('room.leave');
  }

  // Test keep() restores state cleanly after room.show on acoustics-strings
  await C.exec('room.open', { name: 'acoustics-strings' });
  await H.tick(3);
  if (C.when('room.reset')) { await C.exec('room.reset'); await H.tick(2); }
  const startPos = A.acousticsRoom.now().vals.posY;
  const backAc = A.roomKinds.acoustics.keep();
  await C.exec('acoustics.set', { k: 'posY', value: 10 });
  assert.equal(A.acousticsRoom.now().vals.posY, 10);
  backAc();
  assert.equal(A.acousticsRoom.now().vals.posY, startPos, 'acoustics keep() must restore it');
  await C.exec('room.leave');

  // Test all 5 Production lessons step 0 completion + keep() restoring state
  const prodCases = [
    { id: 'prod-gain', cmd: 'prod.set', args: { track: 0, k: 'level', value: 76 } },
    { id: 'prod-eq', cmd: 'prod.set', args: { track: 2, k: 'eqLow', value: 34 } },
    { id: 'prod-dynamics', cmd: 'prod.set', args: { track: 0, k: 'compThresh', value: 45 } },
    { id: 'prod-space', cmd: 'prod.set', args: { track: 2, k: 'pan', value: -52 } },
    { id: 'prod-master', cmd: 'prod.set', args: { track: 0, k: 'drive', value: 22 } },
  ];
  for (const tc of prodCases) {
    await C.exec('room.open', { name: tc.id });
    await H.tick(3);
    if (C.when('room.reset')) { await C.exec('room.reset'); await H.tick(2); }
    assert.equal(U.room.id, tc.id);
    const before = A.roomScore();
    assert.equal(before.ok, false, `${tc.id} should not start completed`);
    await C.exec(tc.cmd, tc.args);
    const after = A.roomScore();
    assert.equal(after.ok, true, `${tc.id} step 0 should pass after ${tc.cmd}`);
    await C.exec('room.leave');
  }

  // Verify A/B bypass, solo, and mono checks on real steps
  await C.exec('room.open', { name: 'prod-eq' });
  await H.tick(3);
  await C.exec('room.step', { k: 5 });
  assert.equal(A.roomScore().ok, false);
  const backPr = A.roomKinds.production.keep();
  await C.exec('prod.bypass');
  await C.exec('prod.bypass');
  assert.equal(A.roomScore().ok, true, 'prod-eq A/B step passes after 2 bypass toggles');
  backPr();
  assert.equal(A.productionRoom.now().abCount, 0, 'production keep() must restore abCount');
  await C.exec('room.leave');

  await C.exec('room.open', { name: 'prod-space' });
  await H.tick(3);
  await C.exec('room.step', { k: 5 });
  assert.equal(A.roomScore().ok, false);
  await C.exec('prod.mono');
  assert.equal(A.roomScore().ok, true, 'prod-space mono check passes');
  await C.exec('room.step', { k: 6 });
  assert.equal(globalThis.window.S88.song.mix.width > 0, true, 'the mono check does not go on into the mix that is kept');
  await C.exec('room.leave');

  await C.exec('room.open', { name: 'prod-gain' });
  await H.tick(3);
  await C.exec('room.step', { k: 4 });
  assert.equal(A.roomScore().ok, false);
  await C.exec('prod.solo', { t: 1 });
  assert.equal(A.roomScore().ok, true, 'prod-gain solo check passes');
  await C.exec('room.leave');
});

test('every step of the Acoustics and Production lessons is about a control its instrument has, starts undone, and Show me does it', async () => {
  const H = await getBoot(), C = globalThis.window.S88C, A = globalThis.window.S88App, M = globalThis.window.S88, wrong = [];
  for (const id of ['strings', 'bowed', 'winds', 'struck', 'formants'].map(x => 'acoustics-' + x).concat(['gain', 'eq', 'dynamics', 'space', 'master'].map(x => 'prod-' + x))) {
    await C.exec('room.open', { name: id }); await H.tick(3);
    const steps = A.room().lesson;
    for (let k = 0; k < steps.length; k++) {
      await C.exec('room.step', { k }); await H.tick(2);
      const s = steps[k], own = id.startsWith('acoustics') ? M.kindFields(M.song.tracks[0].patch.ops[0]).map(f => f[0]) : null;
      if (own) for (const key of s.move || []) if (!own.includes(key)) wrong.push(`${id} ${k + 1}: ${s.model} has no ${key}`);
      if (!s.to) continue;
      const score = A.roomScore();
      if (!score || score.ok) wrong.push(`${id} ${k + 1}: done before it is begun`);
      await C.exec(own ? 'acoustics.set' : 'prod.set', own ? { k: s.to.k, value: s.to.v } : { track: s.to.track, k: s.to.k, value: s.to.v });
      if (!A.roomScore()?.ok) wrong.push(`${id} ${k + 1}: what Show me sets does not pass`);
    }
    await C.exec('room.leave');
  }
  assert.deepEqual(wrong, []);
});
