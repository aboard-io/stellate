// Stellate 88 VerifyKit — Layer 3 (MIT)
// Closed-loop verification gate for LLM-authored apps: command-graph proofs,
// theme contrast checking, real 48 kHz WASM audio checks, and structured JSON reports.
import { clashes, createEngine, createHelp, explore, vouch } from '../command-kit/index.mjs';
import { check as checkTheme, tell as tellTheme } from '../atlas-kit/index.mjs';
import { analyzeBuffer, createAudioEngine } from '../audio-kit/index.mjs';

/**
 * Exhaustively verify a set of CommandKit parts via explore(), clashes(), and vouch().
 */
export function verifyCommandParts(parts, opts = {}) {
  const list = Array.isArray(parts) ? parts : [parts];
  const graph = explore(list, opts.explore || {});
  const engine = createEngine({ parts: list });
  const commands = [...new Map([...engine.registry.commands.values()].filter(q => q.command.touch !== 'inner').map(q => [q.id, q])).values()];
  const clashOpts = opts.clashes || (opts.keyReasons && !Array.isArray(opts.keyReasons) ? opts.keyReasons : {});
  const keyClashes = clashes(commands, clashOpts);
  const helpResult = opts.skipVouch ? { ok: true, whole: !!graph.whole, issues: [] } : (() => {
    try {
      const h = createHelp(engine);
      const v = vouch(list, opts.vouch ?? opts.explore ?? {});
      void h;
      const issues = Array.isArray(v?.wrong) ? v.wrong : [];
      return { ok: issues.length === 0, whole: !!v?.whole, issues };
    } catch (e) {
      return { ok: false, whole: false, issues: [String(e?.message || e)] };
    }
  })();
  engine.close?.();
  const ok = !graph.broken && keyClashes.twice.length === 0 && helpResult.ok;
  return {
    ok,
    states: graph.states.length,
    whole: !!graph.whole,
    broken: graph.broken || null,
    clashes: keyClashes,
    vouch: helpResult,
  };
}

/** Verify a Zoom Atlas theme definition for contrast/readability faults. */
export async function verifyTheme(theme) {
  const report = await checkTheme(theme);
  return { ok: !!report.ok, report, text: tellTheme(report) };
}

/**
 * Render audio through an AudioKit host (e.g. NodeHeadlessHost at 48 kHz) and verify
 * zero NaN/Inf, zero clipping, minimum peak energy, and optional parameter sensitivity.
 */
export async function verifyAudio(host, setupFn, opts = {}) {
  const blocks = Math.max(1, Math.round(Number(opts.blocks ?? 16)));
  const minPeak = Number(opts.minPeak ?? 0);
  const engine = createAudioEngine(host);
  if (typeof setupFn === 'function') await setupFn(engine);
  const rendered = engine.renderBlocks(blocks, opts.frames);
  const metrics = rendered.metrics || analyzeBuffer(rendered.left, rendered.right);
  let deltaRms = null;
  if (typeof opts.mutateFn === 'function') {
    await opts.mutateFn(engine);
    const second = engine.renderBlocks(blocks, opts.frames);
    let sq = 0;
    const n = Math.min(rendered.left.length, second.left.length);
    for (let i = 0; i < n; i++) {
      const dl = second.left[i] - rendered.left[i];
      const dr = second.right[i] - rendered.right[i];
      sq += dl * dl + dr * dr;
    }
    deltaRms = n ? Math.sqrt(sq / (2 * n)) : 0;
  }
  const issues = [];
  if (metrics.hasNaN) issues.push('Rendered buffer contains NaN or Infinity');
  if (metrics.clipped) issues.push(`Rendered buffer clipped (peak ${metrics.peak.toFixed(4)})`);
  if (metrics.peak < minPeak) issues.push(`Rendered buffer peak ${metrics.peak.toFixed(6)} < minPeak ${minPeak}`);
  if (deltaRms !== null && opts.requireChange && deltaRms <= 0) {
    issues.push('Mutating parameter produced zero waveform delta');
  }
  return { ok: issues.length === 0, metrics, deltaRms, issues };
}

/** Unified closed-loop gate returning structured JSON results across commands, theme, and audio. */
export async function verifyApp({ manifest, parts, theme, audioHost, audioSetup, audioOpts } = {}) {
  const results = {};
  let ok = true;
  if (parts) {
    results.commands = verifyCommandParts(parts);
    if (!results.commands.ok) ok = false;
  }
  if (theme) {
    results.theme = await verifyTheme(theme);
    if (!results.theme.ok) ok = false;
  }
  if (audioHost) {
    results.audio = await verifyAudio(audioHost, audioSetup, audioOpts);
    if (!results.audio.ok) ok = false;
  }
  return { ok, id: manifest?.id || 'app', results };
}
