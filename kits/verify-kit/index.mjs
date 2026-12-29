// SPDX-License-Identifier: MIT
// Command proofs by ftrain/command-graph, theme checks by ftrain/zoom-atlas.
import { clashes, createEngine, explore, vouch } from '../command-kit/index.mjs';
import { check as checkTheme, tell as tellTheme } from '../atlas-kit/index.mjs';
import { analyzeBuffer, createAudioEngine } from '../audio-kit/index.mjs';

function checkKeys(parts, options) {
  const engine = createEngine({ parts });
  try {
    // Aliases share an ID. A command must never clash with itself.
    const commands = new Map();
    for (const entry of engine.registry.commands.values()) {
      if (entry.command.touch !== 'inner') commands.set(entry.id, entry);
    }
    return clashes(commands.values(), options);
  } finally {
    engine.close();
  }
}

function checkHelp(parts, options) {
  try {
    const { wrong, whole } = vouch(parts, options);
    return { ok: !wrong.length, whole, issues: wrong };
  } catch (error) {
    return { ok: false, whole: false, issues: [String(error?.message ?? error)] };
  }
}

/**
 * Look for broken transitions, shortcut conflicts and unreachable help steps.
 * A bounded walk can succeed with whole=false. Check both fields for a proof.
 */
export function verifyCommandParts(parts, opts = {}) {
  const list = Array.isArray(parts) ? parts : [parts];
  const graph = explore(list, opts.explore ?? {});
  const keyClashes = checkKeys(list, opts.clashes ?? opts.keyReasons ?? {});
  const help = opts.skipVouch
    ? { ok: true, whole: graph.whole, issues: [] }
    : checkHelp(list, opts.vouch ?? opts.explore ?? {});
  return {
    ok: !graph.broken && !keyClashes.twice.length && help.ok,
    states: graph.states.length,
    whole: graph.whole,
    broken: graph.broken ?? null,
    clashes: keyClashes,
    vouch: help,
  };
}

/** Check an Atlas theme and include readable advice with the structured report. */
export async function verifyTheme(theme) {
  const report = await checkTheme(theme);
  return { ok: report.ok, report, text: tellTheme(report) };
}

function inspect({ left, right }, issues, prefix = '') {
  // Measure actual samples, including the second pass, even for custom hosts.
  const metrics = analyzeBuffer(left, right);
  if (!metrics.frames) issues.push(prefix + 'Rendered buffer is empty');
  if (left.length !== right.length) issues.push(prefix + 'Channel lengths differ');
  if (metrics.hasNaN) issues.push(prefix + 'Rendered buffer contains NaN or Infinity');
  if (metrics.clipped) issues.push(prefix + `Rendered buffer clipped (peak ${metrics.peak.toFixed(4)})`);
  return metrics;
}

function stereoDifference(a, b) {
  let sum = 0;
  for (let i = 0; i < a.left.length; i++) {
    const dl = b.left[i] - a.left[i];
    const dr = b.right[i] - a.right[i];
    sum += dl * dl + dr * dr;
  }
  return Math.sqrt(sum / (2 * a.left.length));
}

/**
 * Check offline stereo samples. minPeak is linear amplitude on the first pass.
 * A mutation triggers a second pass on the same host. Reset transport in the
 * callback if you need sample-aligned comparisons. The caller owns the host.
 */
export async function verifyAudio(host, setupFn, opts = {}) {
  const { blocks = 16, frames, minPeak = 0, mutateFn, requireChange } = opts;
  if (!Number.isSafeInteger(blocks) || blocks < 1) throw new RangeError('blocks must be a positive integer');
  if (frames !== undefined && (!Number.isSafeInteger(frames) || frames < 1)) {
    throw new RangeError('frames must be a positive integer');
  }
  if (!Number.isFinite(minPeak) || minPeak < 0) throw new RangeError('minPeak must be finite and nonnegative');
  if (requireChange && typeof mutateFn !== 'function') throw new TypeError('requireChange needs a mutateFn');

  const engine = createAudioEngine(host);
  await setupFn?.(engine);
  const first = engine.renderBlocks(blocks, frames);
  const issues = [];
  const metrics = inspect(first, issues);
  if (metrics.peak < minPeak) issues.push(`Rendered buffer peak ${metrics.peak.toFixed(6)} < minPeak ${minPeak}`);

  let deltaRms = null;
  if (mutateFn) {
    // Some hosts reuse their output buffers on every render.
    const copy = { left: first.left.slice(), right: first.right.slice() };
    await mutateFn(engine);
    const second = engine.renderBlocks(blocks, frames);
    const after = inspect(second, issues, 'After mutation: ');
    if (metrics.frames !== after.frames) {
      issues.push('Mutation changed the frame count');
    } else if (metrics.frames && !metrics.hasNaN && !after.hasNaN &&
               copy.left.length === copy.right.length && second.left.length === second.right.length) {
      deltaRms = stereoDifference(copy, second);
      if (requireChange && !deltaRms) issues.push('Mutating parameter produced zero waveform delta');
    }
  }
  return { ok: issues.length === 0, metrics, deltaRms, issues };
}

/** Run the requested checks. A manifest supplies the report ID, not validation. */
export async function verifyApp({ manifest, parts, theme, audioHost, audioSetup, audioOpts } = {}) {
  const results = {};
  if (parts) results.commands = verifyCommandParts(parts);
  if (theme) results.theme = await verifyTheme(theme);
  if (audioHost) results.audio = await verifyAudio(audioHost, audioSetup, audioOpts);
  return { ok: Object.values(results).every(result => result.ok), id: manifest?.id || 'app', results };
}
