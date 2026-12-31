// Shared command-graph /rehearsal harness over Stellate 88's real headless kernel (tests/headless.js + S88C).
// Runs real creative tasks through S88C.run, S88C.help, and S88C.hand with zero browser and zero page copy.
import fs from 'node:fs';
import path from 'node:path';
import { rehearse, sheet } from '../../ui/lib/command-graph/index.js';
import headless from '../../tests/headless.js';

/** @typedef {import('../../ui/lib/command-graph/index.js').Json} Json */
/** @typedef {import('../../ui/lib/command-graph/index.js').JsonObject} JsonObject */
/** @typedef {import('../../ui/lib/command-graph/index.js').Schema} Schema */
/** @typedef {import('../../ui/lib/command-graph/index.js').Hint} Hint */
/** @typedef {import('../../ui/lib/command-graph/index.js').HandSurface} HandSurface */
/** @typedef {import('../../ui/lib/command-graph/index.js').Hand} Hand */
/** @typedef {import('../../ui/lib/command-graph/index.js').Help} Help */
/** @typedef {import('../../ui/lib/command-graph/index.js').CommandList} CommandList */
/** @typedef {import('../../ui/lib/command-graph/index.js').HelpSource} HelpSource */
/** @typedef {import('../../ui/lib/command-graph/index.js').Take} Take */
/** @typedef {import('../../ui/lib/command-graph/index.js').Rehearsal} Rehearsal */

/**
 * @typedef {object} S88RunResult
 * @property {boolean} ok
 * @property {boolean} [changed]
 * @property {string} [why]
 * @property {string} [said]
 * @property {Json} [gave]
 */

/**
 * @typedef {object} S88CmdSpec
 * @property {string} id
 * @property {string} scope
 */

/**
 * @typedef {object} S88ArgMeta
 * @property {string} name
 * @property {string} type
 * @property {boolean} [optional]
 * @property {string} [tip]
 * @property {number} [min]
 * @property {number} [max]
 */

/**
 * @typedef {object} S88CApiLive
 * @property {() => S88CmdSpec[]} all
 * @property {(id: string) => S88CmdSpec | undefined} get
 * @property {(id: string, args?: JsonObject, o?: { now?: boolean }) => S88ArgMeta[]} argsOf
 * @property {(id: string, args?: JsonObject, o?: { confirmed?: boolean, answer?: boolean }) => Json} exec
 * @property {(id: string, args?: JsonObject) => Promise<S88RunResult>} run
 * @property {(f: (q: { command: string, args?: Json, ok: boolean, why?: string, said?: string, changed: boolean, back?: boolean }) => void) => () => void} heard
 * @property {Help} help
 * @property {Hand} hand
 */

/**
 * @typedef {object} StageStateU
 * @property {number} track
 * @property {string} page
 * @property {number} pad
 * @property {number} op
 * @property {{ at: number }} [arrange]
 */

/**
 * @typedef {{ title: string, text: string, ok: string }} Question
 * @typedef {{ confirm?: (question: Question, yes: () => void) => void }} ConfirmHost
 * @typedef {object} StageWin
 * @property {{ use(overrides: ConfirmHost): ConfirmHost }} S88Host
 * @property {S88CApiLive} S88C
 * @property {{ song: HeadlessComposeSong, presetsReady?: (k: string) => Promise<void>, scaleSteps?: (s: string) => number[] }} S88
 * @property {{ ready?: Promise<void>, tabletop?: () => { things: { slot: number, kind: string, x: number, y: number, pins?: Json }[], strings: Json[], room?: { walls?: string, mix?: number } }, oneLine?: { SOUNDS: JsonObject, read: (text: string) => { ok: boolean, error?: string, bars?: number, sections?: Json[], tracks?: Json[] } }, sdkBuilder?: { state: { active: boolean, title: string, mode: string, tree: JsonObject, codeSrc: string }, flattenLeaves: () => { panelPath: string, kind: string }[] }, fuxGrid?: (which: string) => { lt: number, slots: number[], cols: { n: number }[] } | null, courseGuide?: () => { ok: boolean, marks?: Json[] } | null }} S88App
 * @property {{ U: StageStateU }} S88State
 * @property {HeadlessComposeWin['S88Edits']} S88Edits
 * @property {HeadlessComposeWin['S88Schema']} S88Schema
 * @property {{ set: (path: (string | number)[], val: Json) => object, clone: <T>(x: T) => T }} S88Ops
 * @property {{ history: { label?: string }[], canUndo: () => boolean, undo: () => void }} S88Doc
 * @property {{ check: (q: { cf: { s: number, n: number, l: number }[], cp: { s: number, n: number, l: number }[], species: number | string, key?: number, scale?: string }) => { ok: boolean, marks: Json[] } }} [S88Counterpoint]
 */

/**
 * @typedef {object} AppStageWorld
 * @property {HeadlessComposeSong} song
 * @property {StageStateU} U
 * @property {StageWin['S88App']} A
 * @property {StageWin['S88']} M
 * @property {S88CApiLive} C
 * @property {HeadlessComposeWin['S88Edits']} E
 * @property {HeadlessOps} O
 * @property {StageWin['S88Doc']} Doc
 * @property {StageWin} win
 */

/**
 * @typedef {object} HeadlessOps
 * @property {(path: (string | number)[], val: Json) => object} set
 * @property {<T>(x: T) => T} clone
 */

/** @typedef {HelpSource['registry'] extends ReadonlyMap<string, infer _> ? never : HelpSource['registry'] extends { readonly commands: ReadonlyMap<string, infer V> } ? V : never} RegEntry */

/**
 * @typedef {object} AppStage
 * @property {{ registry: { commands: Map<string, RegEntry> }, heard: S88CApiLive['heard'] }} graph
 * @property {Hand} hand
 * @property {Help} help
 * @property {() => AppStageWorld} world
 * @property {() => Promise<void>} close
 * @property {(id: string, args?: JsonObject) => Promise<S88RunResult>} run
 * @property {(name: string, spec: HandSurface) => () => void} mount
 */

/** @typedef {(stage: AppStage) => Promise<void> | void} StageSetup */
/** @typedef {{ name: string, ask: string, held?: boolean, done: (world: AppStageWorld) => true | string }} CreativeTask */
/** @typedef {{ name: string, play: (task: { name: string, ask: string }, stage: AppStage) => Promise<void> }} CreativePlayer */

/** @returns {StageWin} */
function getWin() {
  return Reflect.get(Object(globalThis), 'window');
}

/** @returns {HeadlessHarness} */
function bootHeadless() {
  return headless.boot();
}

/** @type {Promise<{ H: HeadlessHarness, win: StageWin }> | null} */
let booted = null;

/** Boot tests/headless.js once per process. */
export async function bootKernel() {
  if (!booted) {
    booted = (async () => {
      const H = bootHeadless();
      await H.ready;
      const win = getWin();
      if (win.S88App?.ready) await win.S88App.ready;
      return { H, win };
    })();
  }
  return booted;
}

/**
 * Build a command-graph registry adapter from live S88C commands filtered optionally by regex.
 * @param {S88CApiLive} C
 * @param {RegExp} [filter]
 * @returns {Map<string, RegEntry>}
 */
export function buildRegistryMap(C, filter) {
  /** @type {Map<string, RegEntry>} */
  const map = new Map();
  for (const spec of C.all()) {
    if (filter && !filter.test(spec.id)) continue;
    const about = C.help.about(spec.id);
    /** @type {Record<string, Schema>} */
    const props = {};
    /** @type {string[]} */
    const req = [];
    for (const arg of C.argsOf(spec.id, {}, { now: false })) {
      const typ = arg.type.split('|')[0];
      /** @type {Schema['type']} */
      const mapped = typ === 'int' ? 'integer' : typ === 'num' ? 'number' : typ === 'bool' ? 'boolean' : typ === 'list' ? 'array' : typ === 'obj' ? 'object' : 'string';
      props[arg.name] = {
        type: mapped,
        ...(arg.tip ? { description: arg.tip } : {}),
        ...(typeof arg.min === 'number' ? { minimum: arg.min } : {}),
        ...(typeof arg.max === 'number' ? { maximum: arg.max } : {}),
      };
      if (!arg.optional) req.push(arg.name);
    }
    const parts = spec.id.split('.');
    /** @type {RegEntry} */
    const entry = {
      id: spec.id,
      owner: parts[0] || 'global',
      name: parts.slice(1).join('.') || spec.id,
      command: {
        doc: about?.doc || spec.id,
        ...(spec.scope === 'ui' ? { touch: 'inner' } : {}),
        ...(Object.keys(props).length ? { input: { type: 'object', properties: props, ...(req.length ? { required: req } : {}) } } : {}),
        ...(about?.examples?.length ? { examples: about.examples } : {}),
        does: () => ({}),
      },
    };
    map.set(spec.id, entry);
  }
  return map;
}

/**
 * Create a fresh command-graph rehearsal stage over the live S88C kernel.
 * @param {object} [opts]
 * @param {RegExp | undefined} [opts.sheetFilter]
 * @param {StageSetup | undefined} [opts.setup]
 * @returns {() => Promise<AppStage>}
 */
export function makeStageFactory(opts = {}) {
  return async () => {
    const { H, win } = await bootKernel();
    const C = win.S88C;
    const M = win.S88;
    const A = win.S88App;
    const U = win.S88State.U;
    const E = win.S88Edits;
    const O = win.S88Ops;
    const Doc = win.S88Doc;

    // Reset to a clean empty song and clear help/hand logs before each take.
    H.errors.length = 0;
    C.hand.clear();
    C.help.clear();
    await C.run('song.init');
    U.track = 0;
    U.page = 'notes';
    U.pad = 0;
    U.op = 0;
    if (U.arrange) U.arrange.at = 0;
    C.help.clear();
    C.hand.clear();

    const commands = buildRegistryMap(C, opts.sheetFilter);
    /** @type {Array<() => void>} */
    const unmounts = [];

    /** @type {AppStage} */
    const stage = {
      graph: { registry: { commands }, heard: C.heard },
      hand: C.hand,
      help: C.help,
      world: () => ({ song: M.song, U, A, M, C, E, O, Doc, win }),
      run: (id, args = {}) => C.run(id, args),
      mount(name, spec) {
        const off = C.hand.put(name, spec);
        unmounts.push(off);
        return off;
      },
      async close() {
        for (const off of unmounts.splice(0)) off();
        C.hand.clear();
        C.help.clear();
      },
    };

    if (opts.setup) await opts.setup(stage);
    // Clear setup-only history from help/hand so takes measure only player work.
    C.help.clear();
    C.hand.clear();
    return stage;
  };
}

/**
 * Helper to create a synchronous button surface for C.hand that invokes an S88C command.
 * @param {AppStage} stage
 * @param {string} name
 * @param {{ x: number, y: number, w?: number, h?: number }} rect
 * @param {() => [string, JsonObject?]} cmdFn
 * @param {(question: Question) => boolean} [confirm]
 */
export function mountButton(stage, name, rect, cmdFn, confirm = () => false) {
  const { C, win: { S88Host } } = stage.world();
  return stage.mount(name, {
    box: () => ({ x: rect.x, y: rect.y, w: rect.w ?? 84, h: rect.h ?? 36 }),
    down: () => {
      const [id, args] = cmdFn();
      // Answer after the first command returns so listeners hear the accepted action once.
      /** @type {{ accept?: () => void }} */
      const reply = {};
      const previous = S88Host.use({ confirm(question, yes) { if (confirm(question)) reply.accept = yes; } });
      try { C.exec(id, args ?? {}); }
      finally { S88Host.use(previous); }
      reply.accept?.();
    },
  });
}

/**
 * Run a creative task rehearsal script cleanly, supporting `--sheet`, `--no-held`, and `REHEARSE_JSON`.
 * @param {object} cfg
 * @param {string} cfg.id
 * @param {string} cfg.title
 * @param {RegExp} [cfg.sheetFilter]
 * @param {StageSetup} [cfg.setup]
 * @param {readonly CreativeTask[]} cfg.tasks
 * @param {readonly CreativePlayer[]} cfg.players
 */
export async function runCreativeRehearsal(cfg) {
  const argv = new Set(process.argv.slice(2));
  const stageFactory = makeStageFactory({ sheetFilter: cfg.sheetFilter, setup: cfg.setup });

  if (argv.has('--sheet')) {
    const s = await stageFactory();
    process.stdout.write(sheet(s.graph) + '\n');
    await s.close();
    process.exit(0);
  }

  const runTasks = argv.has('--no-held') ? cfg.tasks.filter(t => !t.held) : cfg.tasks;
  const result = await rehearse({
    stage: stageFactory,
    tasks: runTasks,
    players: cfg.players,
  });

  const outLines = [];
  outLines.push(`=== ${cfg.title} (${cfg.id}) ===`);
  for (const row of result.table) {
    const take = result.takes.find(t => t.task === row.task && t.player === row.player);
    const status = row.done ? 'done' : `NOT DONE: ${take?.missing || take?.error || 'unknown'}`;
    const parts = [
      `steps=${row.steps}`,
      `refused=${row.refused}`,
      row.silent != null ? `silent=${row.silent}` : '',
      row.unsaid != null ? `unsaid=${row.unsaid}` : '',
      row.motions != null ? `motions=${row.motions}` : '',
      row.travel != null ? `travel=${row.travel}` : '',
      row.scrolls != null ? `scrolls=${row.scrolls}` : '',
      row.between != null ? `between=${row.between}` : '',
      row.about != null ? `about=${row.about}` : '',
    ].filter(Boolean).join(', ');
    outLines.push(`  [${row.held ? 'HELD' : 'MAIN'}] ${row.task} / ${row.player}: ${status} (${parts})`);
  }
  process.stdout.write(outLines.join('\n') + '\n');

  const jsonPath = process.env.REHEARSE_JSON;
  if (jsonPath) {
    fs.mkdirSync(path.dirname(jsonPath), { recursive: true });
    fs.writeFileSync(jsonPath, JSON.stringify({ id: cfg.id, title: cfg.title, table: result.table, takes: result.takes }, null, 2));
  }

  const failed = result.takes.filter(t => !t.done);
  if (failed.length) {
    process.exitCode = 1;
  }
  process.exit(Number(process.exitCode || 0));
}
