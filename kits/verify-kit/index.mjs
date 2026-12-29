// SPDX-License-Identifier: MIT
// Command proofs by ftrain/command-graph, theme checks by ftrain/zoom-atlas.
import { clashes, createEngine, explore, vouch } from '../command-kit/index.mjs';
import { check as checkTheme, tell as tellTheme } from '../atlas-kit/index.mjs';
import { analyzeBuffer, createAudioEngine } from '../audio-kit/index.mjs';
import { KitRangeError, KitTypeError } from '../shared/errors.mjs';
import { assertDenseArray, assertFiniteNumber, assertRecord } from '../shared/validate.mjs';

/**
 * @typedef {import('../audio-kit/index.js').AudioEngine} AudioEngine
 * @typedef {import('../audio-kit/index.js').AudioHost} AudioHost
 * @typedef {import('../audio-kit/index.js').AudioMetrics} AudioMetrics
 * @typedef {import('../command-kit/index.js').Entry} Entry
 * @typedef {import('../command-kit/index.js').Part} Part
 * @typedef {import('../command-kit/index.js').WalkOptions} WalkOptions
 * @typedef {import('./index.d.ts').VerifyParts} VerifyParts
 * @typedef {import('./index.d.ts').VerifyCommandOptions} VerifyCommandOptions
 * @typedef {import('./index.d.ts').CommandVerificationResult} CommandVerificationResult
 * @typedef {import('./index.d.ts').ThemeVerificationResult} ThemeVerificationResult
 * @typedef {import('./index.d.ts').AudioConfigure} AudioConfigure
 * @typedef {import('./index.d.ts').AudioVerifyOptions} AudioVerifyOptions
 * @typedef {import('./index.d.ts').AudioVerificationResult} AudioVerificationResult
 * @typedef {import('./index.d.ts').AppVerifyOptions} AppVerifyOptions
 * @typedef {import('./index.d.ts').AppVerificationResult} AppVerificationResult
 */

/**
 * @param {readonly Part[]} parts
 * @param {Parameters<typeof clashes<Entry>>[1]} [options]
 */
function checkKeys(parts, options) {
  const engine = createEngine({ parts: [...parts] });
  try {
    /** @type {Map<string, Entry>} */
    const commands = new Map();
    for (const entry of engine.registry.commands.values()) {
      if (entry.command.touch !== 'inner') commands.set(entry.id, entry);
    }
    return clashes([...commands.values()], options);
  } finally {
    engine.close();
  }
}

/**
 * @param {readonly Part[]} parts
 * @param {WalkOptions} [options]
 */
function checkHelp(parts, options) {
  try {
    const { wrong, whole } = vouch([...parts], options);
    return { ok: !wrong.length, whole, issues: [...wrong] };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return { ok: false, whole: false, issues: [msg] };
  }
}

/**
 * Look for broken transitions, shortcut conflicts and unreachable help steps.
 * A bounded walk can succeed with whole=false. Check both fields for a proof.
 * @param {VerifyParts} parts
 * @param {VerifyCommandOptions} [opts={}]
 * @returns {CommandVerificationResult}
 */
export function verifyCommandParts(parts, opts = {}) {
  const list = Array.isArray(parts)
    ? /** @type {Part[]} */ (/** @type {unknown} */ ([...assertDenseArray(parts, 'parts', 'Command parts')]))
    : [/** @type {Part} */ (/** @type {unknown} */ (assertRecord(parts, 'parts', 'Command part')))];
  const safeOpts = opts === undefined ? {} : assertRecord(opts, 'opts', 'Verify command options');
  const graph = explore(list, /** @type {WalkOptions} */ (safeOpts['explore'] ?? {}));
  const keyClashes = checkKeys(list, /** @type {Parameters<typeof clashes<Entry>>[1]} */ (safeOpts['clashes'] ?? safeOpts['keyReasons'] ?? {}));
  const help = safeOpts['skipVouch']
    ? { ok: true, whole: graph.whole, issues: /** @type {string[]} */ ([]) }
    : checkHelp(list, /** @type {WalkOptions} */ (safeOpts['vouch'] ?? safeOpts['explore'] ?? {}));
  return {
    ok: !graph.broken && !keyClashes.twice.length && help.ok,
    states: graph.states.length,
    whole: graph.whole,
    broken: graph.broken ?? null,
    clashes: keyClashes,
    vouch: help,
  };
}

/**
 * Check an Atlas theme and include readable advice with the structured report.
 * @param {Parameters<typeof checkTheme>[0]} theme
 * @returns {Promise<ThemeVerificationResult>}
 */
export async function verifyTheme(theme) {
  const report = await checkTheme(theme);
  return { ok: report.ok, report, text: tellTheme(report) };
}

/**
 * @param {{ readonly left: Float32Array; readonly right: Float32Array }} rendered
 * @param {string[]} issues
 * @param {string} [prefix='']
 * @returns {AudioMetrics}
 */
function inspect({ left, right }, issues, prefix = '') {
  const metrics = analyzeBuffer(left, right);
  if (!metrics.frames) issues.push(prefix + 'Rendered buffer is empty');
  if (left.length !== right.length) issues.push(prefix + 'Channel lengths differ');
  if (metrics.hasNaN) issues.push(prefix + 'Rendered buffer contains NaN or Infinity');
  if (metrics.clipped) issues.push(prefix + `Rendered buffer clipped (peak ${metrics.peak.toFixed(4)})`);
  return metrics;
}

/**
 * @param {{ readonly left: Float32Array; readonly right: Float32Array }} a
 * @param {{ readonly left: Float32Array; readonly right: Float32Array }} b
 * @returns {number}
 */
function stereoDifference(a, b) {
  let sum = 0;
  for (let i = 0; i < a.left.length; i++) {
    const dl = (b.left[i] ?? 0) - (a.left[i] ?? 0);
    const dr = (b.right[i] ?? 0) - (a.right[i] ?? 0);
    sum += dl * dl + dr * dr;
  }
  return Math.sqrt(sum / (2 * a.left.length));
}

/**
 * Check offline stereo samples. minPeak is linear amplitude on the first pass.
 * A mutation triggers a second pass on the same host. Reset transport in the
 * callback if you need sample-aligned comparisons. The caller owns the host.
 * @param {AudioHost} host
 * @param {AudioConfigure} [setupFn]
 * @param {AudioVerifyOptions} [opts={}]
 * @returns {Promise<AudioVerificationResult>}
 */
export async function verifyAudio(host, setupFn, opts = {}) {
  const safeOpts = opts === undefined ? {} : assertRecord(opts, 'opts', 'Audio verification options');
  if (setupFn !== undefined && typeof setupFn !== 'function') {
    throw new KitTypeError('INVALID_TYPE', 'setupFn', 'setupFn must be a function.');
  }
  const blocks = safeOpts['blocks'] === undefined ? 16 : safeOpts['blocks'];
  const frames = safeOpts['frames'];
  const minPeak = safeOpts['minPeak'] === undefined ? 0 : safeOpts['minPeak'];
  const mutateFn = safeOpts['mutateFn'];
  const requireChange = Boolean(safeOpts['requireChange']);

  if (typeof blocks !== 'number' || !Number.isSafeInteger(blocks) || blocks < 1) {
    throw new KitRangeError('OUT_OF_RANGE', 'opts.blocks', 'blocks must be a positive integer.');
  }
  if (frames !== undefined && (typeof frames !== 'number' || !Number.isSafeInteger(frames) || frames < 1)) {
    throw new KitRangeError('OUT_OF_RANGE', 'opts.frames', 'frames must be a positive integer.');
  }
  const cleanMinPeak = assertFiniteNumber(minPeak, 'opts.minPeak', 'minPeak');
  if (cleanMinPeak < 0) {
    throw new KitRangeError('OUT_OF_RANGE', 'opts.minPeak', 'minPeak must be finite and nonnegative.');
  }
  if (mutateFn !== undefined && typeof mutateFn !== 'function') {
    throw new KitTypeError('INVALID_TYPE', 'opts.mutateFn', 'mutateFn must be a function.');
  }
  if (requireChange && typeof mutateFn !== 'function') {
    throw new KitTypeError('MISSING_FIELD', 'opts.mutateFn', 'requireChange needs a mutateFn.');
  }

  const engine = createAudioEngine(host);
  await setupFn?.(engine);
  const first = engine.renderBlocks(blocks, frames);
  /** @type {string[]} */
  const issues = [];
  const metrics = inspect(first, issues);
  if (metrics.peak < cleanMinPeak) {
    issues.push(`Rendered buffer peak ${metrics.peak.toFixed(6)} < minPeak ${cleanMinPeak}`);
  }

  /** @type {number | null} */
  let deltaRms = null;
  if (typeof mutateFn === 'function') {
    const copy = { left: first.left.slice(), right: first.right.slice() };
    await mutateFn(engine);
    const second = engine.renderBlocks(blocks, frames);
    const after = inspect(second, issues, 'After mutation: ');
    if (metrics.frames !== after.frames) {
      issues.push('Mutation changed the frame count');
    } else if (metrics.frames && !metrics.hasNaN && !after.hasNaN
      && copy.left.length === copy.right.length && second.left.length === second.right.length) {
      deltaRms = stereoDifference(copy, second);
      if (requireChange && !deltaRms) issues.push('Mutating parameter produced zero waveform delta');
    }
  }
  return { ok: issues.length === 0, metrics, deltaRms, issues };
}

/**
 * Run the requested checks. A manifest supplies the report ID, not validation.
 * @param {AppVerifyOptions} [opts={}]
 * @returns {Promise<AppVerificationResult>}
 */
export async function verifyApp(opts = {}) {
  const safeOpts = opts === undefined ? {} : assertRecord(opts, 'opts', 'App verification options');
  /** @type {{ commands?: CommandVerificationResult; theme?: ThemeVerificationResult; audio?: AudioVerificationResult }} */
  const results = {};
  if (safeOpts['parts'] !== undefined) {
    results.commands = verifyCommandParts(/** @type {VerifyParts} */ (safeOpts['parts']));
  }
  if (safeOpts['theme'] !== undefined) {
    results.theme = await verifyTheme(/** @type {Parameters<typeof checkTheme>[0]} */ (safeOpts['theme']));
  }
  if (safeOpts['audioHost'] !== undefined) {
    results.audio = await verifyAudio(
      /** @type {AudioHost} */ (safeOpts['audioHost']),
      /** @type {AudioConfigure | undefined} */ (safeOpts['audioSetup']),
      /** @type {AudioVerifyOptions | undefined} */ (safeOpts['audioOpts']),
    );
  }
  const manifest = safeOpts['manifest'] && typeof safeOpts['manifest'] === 'object'
    ? /** @type {{ id?: unknown }} */ (safeOpts['manifest'])
    : null;
  const id = typeof manifest?.id === 'string' && manifest.id ? manifest.id : 'app';
  return {
    ok: Object.values(results).every(result => result.ok),
    id,
    results,
  };
}
