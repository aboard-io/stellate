// Read the same operator graph as Sound. Render each prefix of a transformation
// chain in a private engine so listening, selection and undo are untouched.
(function () {
'use strict';
const M = window.S88, D = window.S88D, K = window.S88App.consoleParts;
const letters = ['A', 'B', 'C', 'D'];
K.COMPLETE.route = w => w.length ? [] : letters.slice();
K.WORDS.route = ws => {
  const tr = M.song.tracks[K.trackHere()];
  if (!tr || tr.mode === 4) return K.err(S88L10n.t('ui-console-inspect-choose-an-instrument-track-first-error'));
  const pad = tr.mode === 3 ? tr.kit?.[window.S88State.U.pad] : null;
  const patch = /** @type {Patch} */ (tr.mode === 3 ? pad?.patch || pad : tr.patch);
  if (!patch?.ops) return K.err(S88L10n.t('ui-console-inspect-choose-an-instrument-or-a-drum-error'));
  const k = letters.indexOf((ws[0] || '').toUpperCase());
  if (ws.length > 1 || (ws.length && k < 0)) return K.err(S88L10n.t('ui-console-inspect-try-route-a-b-c-or-error'));
  const graph = D.algoPlayed(D.ALGOS[patch.algo] || D.ALGOS[0], M.opLayers(patch, tr.mode), patch);
  K.out(tr.name + '   ' + patch.name + '   ' + graph.name);
  for (let i = 0; i < 4; ++i) {
    if (k >= 0 && i !== k) continue;
    const op = patch.ops[i];
    if (!op || op.type === 'OFF') { K.out(letters[i] + ' is off.'); continue; }
    const name = letters[i] + ' (' + op.type + ')';
    const targets = letters.filter((_, j) => graph.mods[j]?.includes(i));
    if (op.level === 0) K.out(name + ' has level zero.');
    if (graph.out.includes(i)) K.out(name + ' goes to the output. Release ' + op.env.r + ' ms.');
    if (targets.length) K.out(name + ' feeds ' + targets.join(', ') + '.');
    if (!graph.out.includes(i)) {
      const ends = new Set();
      const seen = new Set();
      /** @param {number} j */
      const visit = j => {
        if (seen.has(j) || !patch.ops[j] || patch.ops[j].type === 'OFF') return;
        seen.add(j);
        if (graph.out.includes(j)) ends.add(letters[j]);
        graph.mods.forEach((inputs, dest) => { if (inputs.includes(j)) visit(dest); });
      };
      visit(i);
      K.out(ends.size ? S88L10n.t('ui-console-inspect-for-the-length-of-the-note-notice', { value: String([...ends].join(', ')) }) :
        S88L10n.t('ui-console-inspect-no-path-to-an-active-output-notice'));
    }
  }
};

const A = window.S88App, C = window.S88C;
K.WORDS.trace = ws => inspect(ws, false);
K.WORDS.stage = ws => inspect(ws, true);
/** @param {string[]} ws @param {boolean} listen */
async function inspect(ws, listen) {
  const t = K.trackHere(), track = M.song.tracks[t], p = window.S88App.patternIndex(t);
  const pat = track?.patterns[p];
  if (!pat || track.mode === 4) return K.err(S88L10n.t('ui-console-inspect-select-a-pattern-on-an-instrument-error'));
  const chain = pat.mangles || [];
  const index = Number(ws[0] || (listen ? '0' : '1'));
  const step = index - 1;
  if (ws.length > 1 || !Number.isInteger(index) || index < (listen ? 0 : 1) || index > (listen ? chain.length : pat.len)) {
    return K.err(listen ? S88L10n.t('ui-console-inspect-choose-a-stage-from-0-to-error', { length: String(chain.length) }) : S88L10n.t('ui-console-inspect-choose-a-step-from-1-to-error', { len: String(pat.len) }));
  }
  const snapshot = window.S88Ops.clone(M.song);
  const pattern = snapshot.tracks[t].patterns[p];
  const offer = (/** @type {number} */ current) => {
    /** @type {[string,string][]} */
    const choices = [];
    if (current > 0) choices.push(['PREVIOUS', 'stage ' + (current - 1)]);
    choices.push([current ? 'AGAIN' : 'ORIGINAL', 'stage ' + current]);
    if (current < chain.length) choices.push(['NEXT', 'stage ' + (current + 1)]);
    choices.push(['MIX', 'play']);
    K.links?.(choices);
  };
  /** @param {Note[]} notes */
  const describe = notes => notes.filter(n => n.s === step).map(n => {
    const pitch = track.mode === 3 ? 'pad ' + (n.n + 1) : M.noteName(n.n);
    return pitch + ' v' + n.v + (n.o ? ' offset ' + n.o + '%' : '') + (n.g ? ' slide' : '') + (n.a ? ' accent' : '');
  }).join(', ') || 'rest';
  if (!listen) K.out(track.name + '   Step ' + (step + 1) + '   Written   ' + describe(pattern.notes));
  const create = M.offline || window.S88Web?.offline;
  if (!create) return K.err(S88L10n.t('ui-console-inspect-playback-tracing-needs-the-offline-engine-error'));
  const engine = await create(48000);
  try {
    // Keep the original indices so lanes can still address their own transformation.
    for (let j = listen ? step : -1; j < chain.length; ++j) {
      if (!listen && j >= 0 && !chain[j].on) { K.out(chain[j].type + '   bypassed'); continue; }
      pattern.mangles = chain.map((m,i) => i <= j ? m : { ...m, on: 0 });
      engine.call('setSong', JSON.stringify(snapshot));
      const notes = engine.call('render', t, p, 0);
      if (!Array.isArray(notes)) return K.err(S88L10n.t('ui-console-inspect-could-not-render-this-pattern-error'));
      const label = j < 0 ? S88L10n.t('ui-console-inspect-before-transformations-label') : S88L10n.t('ui-console-inspect-type-value-yes-no-bypassed-label', { type: String(chain[j].type), value: (chain[j].on) ? 'yes' : 'no' });
      if (listen) {
        if (M.song.tracks[t] !== track || K.trackHere() !== t || window.S88App.patternIndex(t) !== p) return K.err(S88L10n.t('ui-console-inspect-the-selection-changed-try-again-error'));
        C.exec('transport.stop', {});
        A.hearPattern(t, { len: pat.len, notes });
        K.out('Stage ' + index + '   ' + label + '   ' + notes.length + ' notes');
        return offer(index);
      }
      K.out(label + '   ' + describe(notes));
    }
  } finally { engine.free(); }
  offer(0);
}
})();
