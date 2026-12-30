// Reads GitHub Actions workflow YAML files: triggers, jobs, runners, and steps. MIT
import { parseYaml } from '../shared/yaml.mjs';
import { branch, clean, clip, count, isList, isNames, namesIn, under } from '../shared/util.mjs';

/** @import { Branch, Data, Fact, Fields, Part, Read } from '../shared/util.mjs' */

/** Describe one GitHub Actions trigger event cleanly.
 * @param {string} evt
 * @param {Data | undefined} got
 * @returns {string} */
function describeTrigger(evt, got) {
  /** @type {Fields<'branches' | 'tags' | 'paths' | 'types'> | null} */
  const cfg = namesIn(got);
  if (!cfg) return 'all';
  /** @type {string[]} */
  const bits = [];
  if (isList(cfg.branches) && cfg.branches.length) {
    bits.push('branches ' + cfg.branches.map(String).join(', '));
  }
  if (isList(cfg.tags) && cfg.tags.length) {
    bits.push('tags ' + cfg.tags.map(String).join(', '));
  }
  if (isList(cfg.paths) && cfg.paths.length) {
    bits.push('paths ' + cfg.paths.map(String).join(', '));
  }
  if (isList(cfg.types) && cfg.types.length) {
    bits.push(cfg.types.map(String).join(', '));
  }
  if (evt === 'schedule' && isList(got)) {
    const crons = got.map(x => under(x, 'cron')).filter(x => typeof x === 'string' && x);
    if (crons.length) bits.push(crons.join(', '));
  }
  return bits.length ? bits.join('; ') : 'all';
}

/** Extract trigger summary and detailed rows from workflow `on`.
 * @param {Data | undefined} on
 * @returns {{ summary: string, rows: Array<[string, string]> }} */
function readTriggers(on) {
  if (typeof on === 'string') return { summary: clean(on), rows: [] };
  if (isList(on)) {
    const names = on.map(x => clean(String(x))).filter(Boolean);
    return { summary: names.join(', '), rows: [] };
  }
  const events = namesIn(on);
  if (events) {
    /** @type {Array<[string, string]>} */
    const rows = [];
    const names = Object.keys(events);
    for (const evt of names) {
      const desc = describeTrigger(evt, events[evt]);
      rows.push([clean(evt), clip(desc, 70)]);
    }
    const hasDetails = rows.some(([, d]) => d !== 'all');
    return { summary: names.join(', '), rows: hasDetails ? rows : [] };
  }
  return { summary: '', rows: [] };
}

/** Format a job runner cleanly.
 * @param {Data | undefined} runsOn
 * @returns {string} */
function runnerOf(runsOn) {
  if (typeof runsOn === 'string') return clean(runsOn);
  if (isList(runsOn)) return runsOn.map(String).join(', ');
  return clean(String(under(runsOn, 'group') || ''));
}

/** Format one step label and short action note.
 * @param {Fields<'name' | 'uses' | 'run'>} step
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

/** @type {Read} */
export function read({ text, name }) {
  const got = parseYaml(text);
  if (!isNames(got)) return null;
  /** @type {Fields<'name' | 'on' | 'jobs' | 'concurrency' | 'permissions' | 'env'>} */
  const wf = got;
  if (!isNames(wf.jobs)) return null;

  const title = typeof wf.name === 'string' && clean(wf.name) ? clean(wf.name) : name;
  const triggers = readTriggers(wf.on);
  /** @type {Array<[string, Fields<'name' | 'uses' | 'needs' | 'strategy' | 'steps'>]>} */
  const jobEntries = Object.entries(wf.jobs).flatMap(([id, held]) => {
    const job = namesIn(held);
    return job ? [[id, job]] : [];
  });
  if (!jobEntries.length) return null;

  let totalSteps = 0;
  /** @type {Branch[]} */
  const jobTree = [];

  for (const [jobId, job] of jobEntries) {
    const label = typeof job.name === 'string' && clean(job.name) ? clean(job.name) : clean(jobId);
    /** @type {string[]} */
    const meta = [];
    const runner = runnerOf(job['runs-on']);
    if (runner) meta.push(runner);
    if (typeof job.uses === 'string') meta.push('reuses ' + clean(job.uses));
    if (job.needs) {
      const needs = isList(job.needs) ? job.needs.join(', ') : String(job.needs);
      meta.push('after ' + clean(needs));
    }
    const matrix = namesIn(under(job.strategy, 'matrix'));
    if (matrix) {
      const axes = Object.keys(matrix).filter(k => k !== 'include' && k !== 'exclude');
      if (axes.length) meta.push('matrix ' + axes.join(', '));
    }
    jobTree.push(branch(0, clip(label, 60), meta.join(', ')));

    if (isList(job.steps)) {
      totalSteps += job.steps.length;
      job.steps.forEach((held, idx) => {
        const step = namesIn(held);
        if (!step) return;
        const [sLabel, sNote] = stepLabel(step, idx);
        jobTree.push(branch(1, sLabel, sNote));
      });
    }
  }

  /** @type {Fact[]} */
  const facts = [];
  if (triggers.summary) facts.push(['Runs on', clip(triggers.summary, 70)]);
  facts.push(['Jobs', count(jobEntries.length, 'job')]);
  if (totalSteps) facts.push(['Steps', count(totalSteps, 'step')]);
  const group = typeof wf.concurrency === 'string' ? wf.concurrency : under(wf.concurrency, 'group');
  if (typeof group === 'string' && group) facts.push(['Concurrency', clip(group, 48)]);
  const permissions = namesIn(wf.permissions);
  if (typeof wf.permissions === 'string') {
    facts.push(['Permissions', clean(wf.permissions)]);
  } else if (permissions) {
    const perms = Object.entries(permissions).map(([k, v]) => `${k}: ${v}`).join(', ');
    if (perms) facts.push(['Permissions', clip(perms, 60)]);
  }

  /** @type {Part[]} */
  const parts = [];
  if (triggers.rows.length) parts.push({ name: 'Triggers', facts: triggers.rows });
  parts.push({ name: 'Jobs and steps', tree: jobTree });

  if (isNames(wf.env)) {
    /** @type {Array<[string, string]>} */
    const envRows = Object.entries(wf.env)
      .filter(([k, v]) => clean(k) && v !== null && v !== undefined)
      .map(([k, v]) => [clean(k), clip(String(v), 60)]);
    if (envRows.length) parts.push({ name: 'Environment', facts: envRows });
  }

  return { name: title, facts, parts };
}
