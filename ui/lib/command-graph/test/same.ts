// index.d.ts says what index.js gives, and here tsc holds the one against the other: each thing there as it is written, given out as it is
// declared. Nobody runs it. MIT
import * as compiler from '../compiler.js';
import * as declared from '../index.js';
import * as checked from '../checkup.js';
import * as clusters from '../clusters.js';
import * as cpm from '../cpm.js';
import * as engine from '../engine.js';
import * as faults from '../faults.js';
import * as graph from '../graph.js';
import * as hand from '../hand.js';
import * as help from '../help.js';
import * as insight from '../insight.js';
import * as invariants from '../invariants.js';
import * as keys from '../keys.js';
import * as live from '../live.js';
import * as map from '../map.js';
import * as measured from '../measure.js';
import * as paths from '../paths.js';
import * as registry from '../registry.js';
import * as rehearsal from '../rehearse.js';
import * as ruled from '../rules.js';
import * as swept from '../sweep.js';
import * as testing from '../testing.js';
import * as tours from '../tour.js';
import * as walk from '../walk.js';

export const same = {
  compileMap: compiler.compileMap, createPreview: compiler.createPreview,
  FaultError: faults.FaultError, asItems: graph.asItems, explore: graph.explore, fuzz: graph.fuzz,
  auditTrace: invariants.auditTrace, checkTrace: invariants.checkTrace,
  clusterMap: clusters.clusterMap, connectedComponents: clusters.connectedComponents,
  schedule: cpm.schedule, checkup: checked.checkup,
  coupling: insight.coupling, detour: insight.detour, drift: insight.drift, habits: insight.habits, outline: insight.outline, regroup: insight.regroup, structure: insight.structure, traps: insight.traps,
  components: measured.components, measure: measured.measure,
  findPaths: paths.findPaths, goalPaths: paths.goalPaths, matchGoals: paths.matchGoals,
  sweep: swept.sweep,
  createCommandMap: map.createCommandMap, roleAllowed: map.roleAllowed, selectCommands: map.selectCommands,
  createHand: hand.createHand, createHelp: help.createHelp, vouch: help.vouch,
  createLive: live.createLive, store: live.store, idle: ruled.idle, judge: ruled.judge, manners: ruled.manners, stepOf: ruled.stepOf, undoing: ruled.undoing,
  clashes: keys.clashes, keyName: keys.keyName, keyOf: keys.keyOf,
  part: registry.part, compare: rehearsal.compare, rehearse: rehearsal.rehearse, sheet: rehearsal.sheet,
  agree: testing.agree, mentions: testing.mentions, planted: testing.planted, ratchet: testing.ratchet, residue: testing.residue, smells: testing.smells, verdict: testing.verdict,
  follow: tours.follow, pairs: tours.pairs, tour: tours.tour, acts: walk.acts, stroll: walk.stroll,
} satisfies Omit<typeof declared, 'createEngine' | 'foretell' | 'replay'>;
// (what an engine is given and gives is the same for any parts. That each part's state has its own type in `slices` is said in index.d.ts alone)
export const engines = { createEngine: engine.createEngine, foretell: engine.foretell, replay: engine.replay } satisfies {
  createEngine: typeof declared.createEngine<readonly declared.Part[]>,
  foretell: typeof declared.foretell<readonly declared.Part[]>,
  replay: typeof declared.replay<readonly declared.Part[]>,
};
