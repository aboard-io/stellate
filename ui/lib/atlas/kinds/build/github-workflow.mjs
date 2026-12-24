// Reads GitHub Actions workflow YAML files: triggers, jobs, runners, and steps. MIT
import { parseYaml } from '../shared/yaml.mjs';
import { clean, clip, count } from '../shared/util.mjs';

/** Describe one GitHub Actions trigger event cleanly.
 * @param {string} evt
 * @param {any} cfg
 * @returns {string} */
function describeTrigger(evt, cfg) {
  if (!cfg || typeof cfg !== 'object') return 'all';
  /** @type {string[]} */
  const bits = [];
  if (Array.isArray(cfg.branches) && cfg.branches.length) {
    bits.push('branches ' + cfg.branches.map(String).join(', '));
  }
  if (Array.isArray(cfg.tags) && cfg.tags.length) {
    bits.push('tags ' + cfg.tags.map(String).join(', '));
  }
  if (Array.isArray(cfg.paths) && cfg.paths.length) {
    bits.push('paths ' + cfg.paths.map(String).join(', '));
  }
  if (Array.isArray(cfg.types) && cfg.types.length) {
    bits.push(cfg.types.map(String).join(', '));
  }
  if (evt === 'schedule' && Array.isArray(cfg)) {
    const crons = cfg.map(x => (x && typeof x.cron === 'string' ? x.cron : '')).filter(Boolean);
    if (crons.length) bits.push(crons.join(', '));
  }
  return bits.length ? bits.join('; ') : 'all';
}

/** Extract trigger summary and detailed rows from workflow `on`.
 * @param {any} on
 * @returns {{ summary: string, rows: Array<[string, string]> }} */
function readTriggers(on) {
  if (typeof on === 'string') return { summary: clean(on), rows: [] };
  if (Array.isArray(on)) {
    const names = on.map(x => clean(String(x))).filter(Boolean);
    return { summary: names.join(', '), rows: [] };
  }
  if (on && typeof on === 'object') {
    /** @type {Array<[string, string]>} */
    const rows = [];
    const names = Object.keys(on);
    for (const evt of names) {
      const desc = describeTrigger(evt, on[evt]);
      rows.push([clean(evt), clip(desc, 70)]);
    }
    const hasDetails = rows.some(([, d]) => d !== 'all');
    return { summary: names.join(', '), rows: hasDetails ? rows : [] };
  }
  return { summary: '', rows: [] };
}

/** Format a job runner cleanly.
 * @param {any} runsOn
 * @returns {string} */
function runnerOf(runsOn) {
  if (typeof runsOn === 'string') return clean(runsOn);
  if (Array.isArray(runsOn)) return runsOn.map(String).join(', ');
  if (runsOn && typeof runsOn === 'object' && runsOn.group) return clean(String(runsOn.group));
  return '';
}

/** Format one step label and short action note.
 * @param {any} step
 * @param {number} idx
 * @returns {[string, string]} */
function stepLabel(step, idx) {
  const stepName = typeof step.name === 'string' ? clean(step.name) : '';
  const uses = typeof step.uses === 'string' ? clean(step.uses) : '';
  const runRaw = typeof step.run === 'string' ? step.run : '';
  const firstRun = runRaw
    .split(/\r?\n/)
    .map(l => l.trim())
    .find(l => l && !l.startsWith('#')) || '';
  if (stepName) {
    const note = uses ? uses : firstRun ? clip(firstRun, 56) : '';
    return [clip(stepName, 56), note];
  }
  if (uses) return [clip(uses, 64), ''];
  if (firstRun) return [clip(firstRun, 64), ''];
  return [`Step ${idx + 1}`, ''];
}

/** @param {{ text: string, name: string }} file */
export function read({ text, name }) {
  const wf = parseYaml(text);
  if (!wf || typeof wf !== 'object' || Array.isArray(wf)) return null;
  if (!wf.jobs || typeof wf.jobs !== 'object' || Array.isArray(wf.jobs)) return null;

  const title = typeof wf.name === 'string' && clean(wf.name) ? clean(wf.name) : name;
  const triggers = readTriggers(wf.on);
  const jobEntries = Object.entries(wf.jobs).filter(([, j]) => j && typeof j === 'object');
  if (!jobEntries.length) return null;

  let totalSteps = 0;
  /** @type {Array<[number, string, string?]>} */
  const jobTree = [];

  for (const [jobId, job] of jobEntries) {
    const label = typeof job.name === 'string' && clean(job.name) ? clean(job.name) : clean(jobId);
    /** @type {string[]} */
    const meta = [];
    const runner = runnerOf(job['runs-on']);
    if (runner) meta.push(runner);
    if (typeof job.uses === 'string') meta.push('reuses ' + clean(job.uses));
    if (job.needs) {
      const needs = Array.isArray(job.needs) ? job.needs.join(', ') : String(job.needs);
      meta.push('after ' + clean(needs));
    }
    if (job.strategy && job.strategy.matrix && typeof job.strategy.matrix === 'object') {
      const axes = Object.keys(job.strategy.matrix).filter(k => k !== 'include' && k !== 'exclude');
      if (axes.length) meta.push('matrix ' + axes.join(', '));
    }
    jobTree.push([0, clip(label, 60), meta.length ? meta.join(', ') : undefined]);

    if (Array.isArray(job.steps)) {
      totalSteps += job.steps.length;
      job.steps.forEach((step, idx) => {
        if (!step || typeof step !== 'object') return;
        const [sLabel, sNote] = stepLabel(step, idx);
        jobTree.push([1, sLabel, sNote || undefined]);
      });
    }
  }

  /** @type {Array<[string, string]>} */
  const facts = [];
  if (triggers.summary) facts.push(['Runs on', clip(triggers.summary, 70)]);
  facts.push(['Jobs', count(jobEntries.length, 'job')]);
  if (totalSteps) facts.push(['Steps', count(totalSteps, 'step')]);
  if (wf.concurrency) {
    const group = typeof wf.concurrency === 'string' ? wf.concurrency
      : typeof wf.concurrency.group === 'string' ? wf.concurrency.group : '';
    if (group) facts.push(['Concurrency', clip(group, 48)]);
  }
  if (typeof wf.permissions === 'string') {
    facts.push(['Permissions', clean(wf.permissions)]);
  } else if (wf.permissions && typeof wf.permissions === 'object') {
    const perms = Object.entries(wf.permissions).map(([k, v]) => `${k}: ${v}`).join(', ');
    if (perms) facts.push(['Permissions', clip(perms, 60)]);
  }

  /** @type {any[]} */
  const parts = [];
  if (triggers.rows.length) parts.push({ name: 'Triggers', facts: triggers.rows });
  parts.push({ name: 'Jobs and steps', tree: jobTree });

  if (wf.env && typeof wf.env === 'object' && !Array.isArray(wf.env)) {
    /** @type {Array<[string, string]>} */
    const envRows = Object.entries(wf.env)
      .filter(([k, v]) => clean(k) && v !== null && v !== undefined)
      .map(([k, v]) => [clean(k), clip(String(v), 60)]);
    if (envRows.length) parts.push({ name: 'Environment', facts: envRows });
  }

  return { name: title, facts, parts };
}
