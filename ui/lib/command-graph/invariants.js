// @ts-check
// Temporal / trace invariants over ordered command or workflow histories.
// Checks `before`, `never`, `within`, and `eventually` rules over a trace of `{ to, by? }` steps,
// returning minimal violation witnesses without mutating or inspecting private business data. MIT
/** @typedef {import('./index.js').TraceStep} TraceStep */
/** @typedef {import('./index.js').TraceRule} TraceRule */
/** @typedef {import('./index.js').TraceResult} TraceResult */

/** One rule followed move by move. All that it remembers is one small number, so a walk over every state can carry it along:
 * `before` and `never` remember whether it has happened, and the two deadlines how many moves ago they began (from 1), or 0.
 * @param {TraceRule} rule @param {number} mark what it remembers, 0 at first @param {TraceStep} move @returns {number} what it remembers then, or -1 when the move breaks it */
function follow(rule, mark, move) {
  if (rule.kind === 'before') {
    const so = mark || (move.by === rule.by ? 1 : 0);
    return move.to === rule.step && !so ? -1 : so;
  }
  if (rule.kind === 'never') return mark && move.to === rule.forbidden ? -1 : mark || (move.to === rule.step ? 1 : 0);
  const open = rule.targets.includes(move.to) ? 0 : mark;
  if (open && rule.kind === 'within' && open >= rule.within) return -1;
  // (only `within` counts, so that `eventually` has no more than two things to remember)
  return open ? (rule.kind === 'within' ? open + 1 : open) : move.to === rule.step ? 1 : 0;
}

/** whether a rule that remembers this has a deadline still open @param {TraceRule} rule @param {number} mark */
const open = (rule, mark) => mark > 0 && (rule.kind === 'within' || rule.kind === 'eventually');

/** Evaluate one temporal rule over an ordered trace of visited nodes/states.
 * A partial trace (`ended = false`) leaves open deadlines as `'pending'`; a finished trace
 * (`ended = true`) marks still-open deadlines as `'violation'`. The oldest pending deadline
 * survives loops through its origin step.
 * @param {TraceRule} rule @param {readonly TraceStep[]} trace @param {boolean} [ended] @returns {TraceResult} */
function checkTrace(rule, trace, ended = false) {
  let observed = false, mark = 0;
  /** @param {'violation' | 'observed' | 'pending' | 'untested'} status @param {number} index @returns {TraceResult} */
  const result = (status, index) => ({
    status,
    index,
    witness: status === 'violation'
      ? trace.slice(0, index + 1).map(({ to, by }) => ({ to, ...(by !== undefined ? { by } : {}) }))
      : [],
  });
  for (const [i, move] of trace.entries()) {
    mark = follow(rule, mark, move);
    if (mark < 0) return result('violation', i);
    if (move.to === rule.step) observed = true;
  }
  return result(open(rule, mark) ? (ended ? 'violation' : 'pending') : observed ? 'observed' : 'untested', trace.length - 1);
}

/** Evaluate a list of temporal rules over a trace, attaching each rule's `id` if present.
 * @param {readonly TraceRule[]} rules @param {readonly TraceStep[]} trace @param {boolean} [ended]
 * @returns {(TraceResult & { id?: string })[]} */
function auditTrace(rules, trace, ended = false) {
  return rules.map(rule => ({
    ...(rule.id !== undefined ? { id: rule.id } : {}),
    ...checkTrace(rule, trace, ended),
  }));
}

export { auditTrace, checkTrace, follow, open };
