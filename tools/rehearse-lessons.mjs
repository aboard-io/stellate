// Headless Musicologist Rehearsal for Stellate 88 Lessons
// Uses the command-graph package beside this folder, or the one COMMAND_GRAPH names (createEngine, createHelp, createHand, rehearse, compare, sheet)
// over Stellate's REAL headless kernel (tests/headless.js). Zero browser, zero screenshots.
//
//   node tools/rehearse-lessons.mjs               run Round 0 vs Round 1
//   node tools/rehearse-lessons.mjs --held        include the held-back cross-discipline job
//   node tools/rehearse-lessons.mjs --sheet       print the command sheet derived from the graph
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const { createEngine, createHand, createHelp, rehearse, compare, sheet } = await import(new URL(process.env.COMMAND_GRAPH || '../../command-graph/index.js', import.meta.url).href);
import S88L10n from '../ui/lib/l10n/index.js';

const require = createRequire(import.meta.url);
const ROOT = join(import.meta.dirname, '..');
const UI = join(ROOT, 'ui');

const H = require('../tests/headless.js').boot();
await H.ready;
const W = globalThis.window;
const SC = W.S88C;
const SA = W.S88App;
const SU = W.S88State.U;

function loadRealShelf() {
  const read = f => readFileSync(join(UI, f), 'utf8');
  const json = f => JSON.parse(read(f));
  const ctx = vm.createContext({ console, setTimeout, S88L10n });
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.runInContext('document = undefined; S88StudioLabs = undefined;', ctx);
  for (const f of ['kit/icons.js', 'kit/genre-picks.js', 'kit/shelf.js', 'sys-previews.js', 'sys-modules.js']) {
    vm.runInContext(read(f), ctx, { filename: f });
  }
  const lib = json('library-index.json'), scripts = json('spl/scripts.json');
  lib.repertoire = json('spl/scores/index.json').map(x => ({ name: x.title, path: 'spl/scores/' + x.id + '.spl', ...x }));
  for (const k of ['studios', 'racks', 'pictures']) lib[k] = lib[k].map(x => ({ ...x, ...scripts[k].find(y => y.id === x.id) }));
  for (const x of lib.micro) { const e = scripts.effects.find(y => y.id === x.id); if (e) Object.assign(x, { path: e.path, icon: e.icon, folder: e.folder, about: e.about }); }
  const page = vm.createContext({ console, S88L10n }); page.window = page;
  vm.runInContext(read('studio-labs.js'), page);
  const labs = page.S88StudioLabs.APPS.map(a => ({ id: a.id, title: a.title, about: '' }));
  const catalog = ctx.S88SysModules.buildCatalog({ libIndex: lib, labApps: labs, courses: scripts.courses.map(c => ({ id: c.id, title: c.name })), tutorials: lib.tutorials, docs: json('docs/index.json'), genresCatalog: json('genres.json').genres, customGenres: [], localSampleCds: [] });
  ctx.S88Shelf.take(catalog);
  return ctx.S88Shelf;
}
const Shelf = loadRealShelf();
SA.lessonOrder = Shelf.LEARN_ORDER;

const CATS = ['learn.composition', 'learn.acoustics', 'learn.production', 'learn.performance'];
const curriculumOf = node => Shelf.items().filter(x => Shelf.part(x.at.node) === node && x.kind !== 'sound_page').map(x => ({ uid: x.uid, id: x.id, label: x.label, node, hay: x.hay }));
const ALL_LEARN = CATS.flatMap(curriculumOf);
const stepCountOf = id => {
  if (id === 'fux') return 9;
  if (id === 'ear' || id === 'piano-pedals') return 6;
  return 7;
};

/** Build a headless rehearsal stage. round=0 simulates pre-improvement graph (no room.nextLesson, no contextual hints). */
function makeStage(round = 1) {
  const withNext = round >= 1 && !!SC.get('lesson.nextLesson');
  const withHints = round >= 1;
  const init = {
    category: '', query: '', found: [], lessonId: '', step: 0, steps: 0,
    scoreOk: false, model: '', acPos: 64, prodTrack: 0, prodBypass: false,
    prodMono: false, prodSoloed: false, prodAb: 0, visited: [], changedMind: 0, kept: false,
  };
  const pending = [];
  const lessonsPart = {
    name: 'lessons',
    state: init,
    hints: c => {
      if (!withHints) return [];
      const s = c.state, out = [];
      if (!s.lessonId) out.push({ command: 'browse', args: { category: s.category || 'learn.composition' }, why: 'Choose a curriculum category' });
      if (s.lessonId && s.scoreOk && s.step < s.steps - 1) out.push({ command: 'stepNext', args: {}, why: 'Step passes — move to the next step' });
      if (s.lessonId && !s.scoreOk && s.step < s.steps - 1) out.push({ command: 'stepNext', args: {}, why: 'Continue or skip ahead in this lesson' });
      if (s.lessonId && s.step >= s.steps - 1 && withNext) out.push({ command: 'nextLesson', args: {}, why: 'Open the next lesson in this category' });
      if (s.lessonId && !out.length) out.push({ command: 'leave', args: {}, why: 'Leave this lesson' });
      return out;
    },
    commands: {
      browse: {
        doc: 'Browse one of the four Learn categories (Composition, Acoustics, Production, Performance)',
        words: ['category', 'learn', 'shelf'],
        input: { type: 'object', properties: { category: { type: 'string', enum: CATS } }, required: ['category'] },
        can: (_c, a) => CATS.includes(a.category) || `Unknown category: ${a.category}`,
        does: (c, a) => ({ set: { category: a.category, found: curriculumOf(a.category).map(x => x.uid) }, back: [['browse', { category: c.state.category || 'learn.composition' }]] }),
      },
      find: {
        doc: 'Search all Learn lessons by keyword',
        words: ['search', 'find'],
        input: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] },
        can: (_c, a) => (a.query && a.query.trim().length > 0) || 'Provide a search word',
        does: (_c, a) => {
          const q = a.query.toLowerCase().trim();
          const hits = ALL_LEARN.filter(x => x.hay.includes(q) || x.label.toLowerCase().includes(q) || x.id.toLowerCase().includes(q)).map(x => x.uid);
          return { set: { query: a.query, found: hits }, back: [] };
        },
      },
      open: {
        doc: 'Open a lesson room in Stellate',
        words: ['enter', 'start'],
        input: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] },
        can: (_c, a) => {
          const n = a.name.replace(/^(studio|course|learn):/, '');
          return !!ALL_LEARN.find(x => x.id === n || x.uid === a.name) || SA.roomTiles().some(t => t.id === n) || `No lesson called ${a.name}`;
        },
        does: (c, a) => {
          const id = a.name.replace(/^(studio|course|learn):/, '');
          const prev = c.state.lessonId;
          pending.push(async () => {
            if (SU.room.id) await SC.exec('studio.leave');
            await SC.exec('studio.open', { name: id });
            await H.tick(3);
            if (SC.when('lesson.reset')) { await SC.exec('lesson.reset'); await H.tick(2); }
          });
          return {
            set: { lessonId: id, step: 0, steps: stepCountOf(id), scoreOk: false, visited: [...c.state.visited, id], changedMind: prev && prev !== id ? c.state.changedMind + 1 : c.state.changedMind },
            back: prev ? [['open', { name: prev }]] : [['leave', {}]],
          };
        },
      },
      leave: {
        doc: 'Leave the open lesson room',
        words: ['exit', 'close'],
        can: c => !!c.state.lessonId || 'No lesson is open',
        needs: () => [['open', { name: 'acoustics-strings' }]],
        does: c => {
          const prev = c.state.lessonId;
          pending.push(async () => { if (SC.when('studio.leave')) await SC.exec('studio.leave'); await H.tick(2); });
          return { set: { lessonId: '', step: 0, steps: 0, scoreOk: false }, back: prev ? [['open', { name: prev }]] : [] };
        },
      },
      step: {
        doc: 'Jump to step k in the open lesson',
        words: ['jump', 'goto'],
        input: { type: 'object', properties: { k: { type: 'integer', minimum: 0 } }, required: ['k'] },
        can: (c, a) => !c.state.lessonId ? 'Open a lesson first' : (a.k >= 0 && a.k < c.state.steps ? true : `Step ${a.k} out of range`),
        does: (c, a) => {
          const prev = c.state.step;
          pending.push(async () => { if (SC.when('lesson.step', { k: a.k })) await SC.exec('lesson.step', { k: a.k }); await H.tick(2); });
          return { set: { step: a.k, changedMind: a.k < prev ? c.state.changedMind + 1 : c.state.changedMind }, back: [['step', { k: prev }]] };
        },
      },
      stepNext: {
        doc: 'Advance to the next step',
        words: ['next', 'skip'],
        can: c => !c.state.lessonId ? 'Open a lesson first' : (c.state.step < c.state.steps - 1 || 'Already on the last step'),
        needs: c => !c.state.lessonId ? [['open', { name: 'fux' }]] : [],
        does: c => {
          const prev = c.state.step;
          pending.push(async () => { if (SC.when('lesson.next')) await SC.exec('lesson.next'); await H.tick(2); });
          return { set: { step: prev + 1 }, back: [['step', { k: prev }]] };
        },
      },
      stepBack: {
        doc: 'Go back to the previous step',
        words: ['previous', 'back'],
        can: c => !c.state.lessonId ? 'Open a lesson first' : (c.state.step > 0 || 'Already on the first step'),
        does: c => {
          const prev = c.state.step;
          pending.push(async () => { if (SC.when('lesson.back')) await SC.exec('lesson.back'); await H.tick(2); });
          return { set: { step: prev - 1, changedMind: c.state.changedMind + 1 }, back: [['step', { k: prev }]] };
        },
      },
      nextLesson: {
        doc: 'Open the next lesson in the same curriculum category directly',
        words: ['next lesson', 'continue'],
        can: c => {
          if (!withNext) return 'No direct next-lesson command (leave and browse the shelf)';
          if (!c.state.lessonId) return 'Open a lesson first';
          return true;
        },
        does: c => {
          const cat = c.state.category || Shelf.part(Shelf.items().find(x => x.id === c.state.lessonId)?.at.node) || '';
          const list = curriculumOf(cat);
          const idx = list.findIndex(x => x.id === c.state.lessonId);
          const next = list[idx + 1] || list[0];
          const id = next ? next.id.replace(/^(studio|course|learn):/, '') : c.state.lessonId;
          pending.push(async () => {
            if (SC.when('lesson.nextLesson')) await SC.exec('lesson.nextLesson');
            else if (next) { await SC.exec('studio.leave'); await SC.exec('studio.open', { name: id }); }
            await H.tick(3);
          });
          return { set: { lessonId: id, step: 0, steps: stepCountOf(id), visited: [...c.state.visited, id], changedMind: c.state.changedMind + 1 }, back: [['open', { name: c.state.lessonId }]] };
        },
      },
      acousticSet: {
        doc: 'Set a physical parameter in an Acoustics lesson',
        words: ['pluck', 'damp', 'bow', 'hammer', 'formant'],
        input: { type: 'object', properties: { k: { type: 'string' }, value: { type: 'number' } }, required: ['k', 'value'] },
        can: c => /^acoustics-/.test(c.state.lessonId) || 'Open an acoustics lesson first',
        needs: () => [['open', { name: 'acoustics-strings' }]],
        does: (_c, a) => {
          pending.push(async () => { if (SC.when('acoustics.set', a)) await SC.exec('acoustics.set', a); });
          return { set: { acPos: a.k === 'pos' ? a.value : 64, scoreOk: true }, back: [] };
        },
      },
      acousticModel: {
        doc: 'Switch modeled instrument in Acoustics',
        words: ['model', 'compare'],
        input: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] },
        can: c => /^acoustics-/.test(c.state.lessonId) || 'Open an acoustics lesson first',
        does: (_c, a) => {
          pending.push(async () => { if (SC.when('acoustics.model', a)) await SC.exec('acoustics.model', a); });
          return { set: { model: a.name, scoreOk: true }, back: [] };
        },
      },
      acousticKeep: {
        doc: 'Keep the shaped instrument',
        words: ['save', 'keep'],
        can: c => /^acoustics-/.test(c.state.lessonId) || 'Open an acoustics lesson first',
        does: () => {
          pending.push(async () => { if (SC.when('acoustics.keep')) await SC.exec('acoustics.keep'); });
          return { set: { kept: true }, back: [] };
        },
      },
      prodSet: {
        doc: 'Set an EQ, compressor, fader, pan, send, drive, or bus control in Production',
        words: ['eq', 'compressor', 'fader', 'pan'],
        input: { type: 'object', properties: { track: { type: 'integer' }, k: { type: 'string' }, value: { type: 'number' } }, required: ['k', 'value'] },
        can: c => /^prod-/.test(c.state.lessonId) || 'Open a production lesson first',
        needs: () => [['open', { name: 'prod-eq' }]],
        does: (c, a) => {
          pending.push(async () => { if (SC.when('prod.set', a)) await SC.exec('prod.set', a); });
          return { set: { prodTrack: a.track ?? c.state.prodTrack, scoreOk: true }, back: [] };
        },
      },
      prodSolo: {
        doc: 'Solo or unsolo a track in Production',
        words: ['solo', 'isolate'],
        input: { type: 'object', properties: { t: { type: 'integer' } } },
        can: c => /^prod-/.test(c.state.lessonId) || 'Open a production lesson first',
        does: (_c, a) => {
          pending.push(async () => { if (SC.when('prod.solo', a || {})) await SC.exec('prod.solo', a || {}); });
          return { set: { prodSoloed: true }, back: [] };
        },
      },
      prodBypass: {
        doc: 'Toggle A/B bypass in Production',
        words: ['bypass', 'ab'],
        can: c => /^prod-/.test(c.state.lessonId) || 'Open a production lesson first',
        needs: () => [['open', { name: 'prod-eq' }]],
        does: c => {
          pending.push(async () => { if (SC.when('prod.bypass')) await SC.exec('prod.bypass'); });
          return { set: { prodBypass: !c.state.prodBypass, prodAb: c.state.prodAb + 1 }, back: [] };
        },
      },
      prodMono: {
        doc: 'Check mono compatibility in Production',
        words: ['mono', 'phase'],
        can: c => /^prod-/.test(c.state.lessonId) || 'Open a production lesson first',
        does: c => {
          pending.push(async () => { if (SC.when('prod.mono')) await SC.exec('prod.mono'); });
          return { set: { prodMono: !c.state.prodMono, scoreOk: true }, back: [] };
        },
      },
    },
  };

  const graph = createEngine({ parts: [lessonsPart] });
  const help = createHelp(graph);
  const hand = createHand(graph);
  const flush = async () => { while (pending.length) await pending.shift()(); };
  const run = async (cmd, args = {}) => {
    const res = graph.run('lessons:' + cmd, args);
    await flush();
    return res;
  };
  const close = async () => {
    await flush();
    if (SU.room.id && SC.when('studio.leave')) await SC.exec('studio.leave');
    await H.tick(2);
    hand.close();
  };
  return { graph, help, hand, run, close, world: () => graph.slices.lessons };
}

const TASKS = [
  {
    name: 'composition-counterpoint',
    ask: 'Browse Composition, study counterpoint (fux), step forward and back to change your mind, then advance to the next lesson.',
    done: w => (w.visited.includes('fux') && w.visited.length >= 2 && w.changedMind >= 1) ? true : `visited=${w.visited.join(',')}, changedMind=${w.changedMind}`,
  },
  {
    name: 'acoustics-string-timbre',
    ask: 'Browse Acoustics, open Plucked strings, pluck near bridge, change mind to midpoint, compare nylon vs steel, visit sound-partials, and keep.',
    done: w => (w.visited.includes('acoustics-strings') && w.visited.includes('sound-partials') && w.changedMind >= 1 && w.kept) ? true : `visited=${w.visited.join(',')}, kept=${w.kept}`,
  },
  {
    name: 'production-eq-dynamics',
    ask: 'Browse Production, open Equalization, solo bass, A/B bypass twice, fix mud with EQ cut, add presence, and move to Dynamics.',
    done: w => (w.visited.includes('prod-eq') && w.visited.includes('prod-dynamics') && w.prodSoloed && w.prodAb >= 2) ? true : `visited=${w.visited.join(',')}, solo=${w.prodSoloed}, ab=${w.prodAb}`,
  },
  {
    name: 'performance-ear-expression',
    ask: 'Browse Performance, open Ear Training, inspect steps, change mind and switch to Piano pedals, then leave cleanly.',
    done: w => (w.visited.includes('ear') && w.visited.includes('piano-pedals') && !w.lessonId && new Set(w.visited).size >= 2) ? true : `visited=${w.visited.join(',')}, open=${w.lessonId}`,
  },
  {
    name: 'cross-discipline-musicologist',
    held: true,
    ask: 'Search for "blend", open colour-blend, change mind to prod-space (check mono), then search "comma" and open pitch-comma.',
    done: w => (w.visited.includes('colour-blend') && w.visited.includes('prod-space') && w.visited.includes('pitch-comma') && w.prodMono) ? true : `visited=${w.visited.join(',')}, mono=${w.prodMono}`,
  },
];

const expert = {
  name: 'musicologist',
  async play(task, s) {
    if (task.name === 'composition-counterpoint') {
      await s.run('browse', { category: 'learn.composition' });
      await s.run('open', { name: 'fux' });
      await s.run('stepNext');
      await s.run('stepBack');
      const r = await s.run('nextLesson');
      if (!r.ok) { await s.run('leave'); await s.run('open', { name: 'voices-drone' }); }
    } else if (task.name === 'acoustics-string-timbre') {
      await s.run('browse', { category: 'learn.acoustics' });
      await s.run('open', { name: 'acoustics-strings' });
      await s.run('acousticSet', { k: 'pos', value: 18 });
      await s.run('stepNext');
      await s.run('acousticSet', { k: 'pos', value: 108 });
      await s.run('stepBack');
      await s.run('step', { k: 4 });
      await s.run('acousticModel', { name: 'Steel guitar, model' });
      await s.run('acousticKeep');
      await s.run('leave');
      await s.run('open', { name: 'sound-partials' });
    } else if (task.name === 'production-eq-dynamics') {
      await s.run('browse', { category: 'learn.production' });
      await s.run('open', { name: 'prod-eq' });
      await s.run('prodSolo', { t: 1 });
      await s.run('prodSet', { track: 2, k: 'eqLow', value: 34 });
      await s.run('step', { k: 3 });
      await s.run('prodSet', { track: 3, k: 'eqMid', value: 82 });
      await s.run('step', { k: 5 });
      await s.run('prodBypass');
      await s.run('prodBypass');
      const r = await s.run('nextLesson');
      if (!r.ok) { await s.run('leave'); await s.run('open', { name: 'prod-dynamics' }); }
    } else if (task.name === 'performance-ear-expression') {
      await s.run('browse', { category: 'learn.performance' });
      await s.run('open', { name: 'ear' });
      await s.run('stepNext');
      await s.run('leave');
      await s.run('open', { name: 'piano-pedals' });
      await s.run('leave');
    } else if (task.name === 'cross-discipline-musicologist') {
      await s.run('find', { query: 'blend' });
      await s.run('open', { name: 'colour-blend' });
      await s.run('open', { name: 'prod-space' });
      await s.run('step', { k: 5 });
      await s.run('prodMono');
      await s.run('find', { query: 'comma' });
      await s.run('open', { name: 'pitch-comma' });
    }
  },
};

const student = {
  name: 'student',
  async play(task, s) {
    if (task.name === 'composition-counterpoint') {
      await s.run('stepNext');
      await s.run('browse', { category: 'learn.composition' });
      await s.run('open', { name: 'fux' });
      await s.run('stepNext');
      await s.run('stepBack');
      const r = await s.run('nextLesson');
      if (!r.ok) { await s.run('leave'); await s.run('open', { name: 'voices-drone' }); }
    } else if (task.name === 'acoustics-string-timbre') {
      await s.run('acousticSet', { k: 'pos', value: 18 });
      await s.run('browse', { category: 'learn.acoustics' });
      await s.run('open', { name: 'acoustics-strings' });
      await s.run('acousticSet', { k: 'pos', value: 100 });
      await s.run('acousticSet', { k: 'pos', value: 18 });
      await s.run('stepNext');
      await s.run('acousticSet', { k: 'pos', value: 108 });
      await s.run('stepBack');
      await s.run('step', { k: 4 });
      await s.run('acousticModel', { name: 'Steel guitar, model' });
      await s.run('acousticKeep');
      await s.run('leave');
      await s.run('open', { name: 'sound-partials' });
    } else if (task.name === 'production-eq-dynamics') {
      await s.run('prodBypass');
      await s.run('browse', { category: 'learn.production' });
      await s.run('open', { name: 'prod-eq' });
      await s.run('prodSet', { track: 2, k: 'eqLow', value: 110 });
      await s.run('prodSolo', { t: 1 });
      await s.run('prodSet', { track: 2, k: 'eqLow', value: 34 });
      await s.run('step', { k: 5 });
      await s.run('prodBypass');
      await s.run('prodBypass');
      const r = await s.run('nextLesson');
      if (!r.ok) { await s.run('leave'); await s.run('open', { name: 'prod-dynamics' }); }
    } else if (task.name === 'performance-ear-expression') {
      await s.run('browse', { category: 'learn.performance' });
      await s.run('open', { name: 'ear' });
      await s.run('stepNext');
      await s.run('leave');
      await s.run('open', { name: 'piano-pedals' });
      await s.run('leave');
    } else if (task.name === 'cross-discipline-musicologist') {
      await s.run('find', { query: 'blend' });
      await s.run('open', { name: 'colour-blend' });
      await s.run('open', { name: 'prod-space' });
      await s.run('step', { k: 5 });
      await s.run('prodMono');
      await s.run('find', { query: 'comma' });
      await s.run('open', { name: 'pitch-comma' });
    }
  },
};

function printTable(label, res) {
  console.log('\n=== ' + label + ' ===');
  console.log('Task                              Player        Done   Steps  Refused  Silent');
  console.log('------------------------------------------------------------------------------');
  for (const r of res.table) {
    console.log(
      r.task.padEnd(34) + r.player.padEnd(14) + (r.done ? 'YES   ' : 'NO    ') +
      String(r.steps).padStart(5) + '  ' + String(r.refused).padStart(7) + '  ' + String(r.silent ?? 0).padStart(6)
    );
  }
}

const args = new Set(process.argv.slice(2));
if (args.has('--sheet')) { const s = makeStage(1); console.log(sheet(s.graph)); await s.close(); process.exit(0); }

const tasks = args.has('--held') ? TASKS : TASKS.filter(t => !t.held);
const before = await rehearse({ stage: async () => makeStage(0), tasks: tasks.filter(t => !t.held), players: [expert, student] });
const after = await rehearse({ stage: async () => makeStage(1), tasks, players: [expert, student] });

printTable('ROUND 0 (BASELINE: no room.nextLesson, no contextual hints)', before);
printTable('ROUND 1 (AFTER: room.nextLesson/prevLesson/reset + contextual hints)', after);

const diff = compare(before, after);
console.log('\n=== BEFORE vs AFTER (command-graph compare) ===');
console.log(`worse: ${diff.worse} | gained: ${diff.gained.length} | lost: ${diff.lost.length}`);
console.log(`shorter metrics: ${diff.shorter.length} | longer metrics: ${diff.longer.length}`);
for (const x of diff.shorter) console.log(`  - ${x.task}/${x.player} ${x.measure}: ${x.before} -> ${x.after}`);
for (const x of diff.longer) console.log(`  + ${x.task}/${x.player} ${x.measure}: ${x.before} -> ${x.after}`);

const failed = after.takes.filter(t => !t.done);
if (failed.length) {
  console.log('\nNOT DONE:', failed.map(t => `${t.task}/${t.player}: ${t.missing || t.error}`));
  process.exit(1);
}
if (diff.worse) process.exit(1);
process.exit(0);
