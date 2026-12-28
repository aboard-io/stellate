// A panel evaluates against a pattern snapshot. Only the explicit Apply gesture can write notes.
(function () {
'use strict';
const A = window.S88App, C = window.S88C, U = window.S88State.U, M = window.S88;
/** @type {ScriptPanel | null} */ let current = null;
/** @type {Record<string, PanelValue>} */ let values = Object.create(null);
A.panelButtons={
  before:S88L10n.t('ui-spl-panel-hear-the-original-notes-notice'),after:S88L10n.t('ui-spl-panel-hear-the-preview-notice'),stop:S88L10n.t('ui-spl-panel-stop-listening-notice'),
  apply:S88L10n.t('ui-spl-panel-write-the-preview-to-the-pattern-notice'),sequence:S88L10n.t('ui-spl-panel-hear-the-cycle-from-loopbutton-notice')
};
const isControl = (/** @type {ScriptWidget} */ w) => w?.kind === 'slider' || w?.kind === 'steps' || w?.kind === 'choice' || w?.kind === 'field';
const fitsField = (/** @type {ScriptWidget} */ w, /** @type {unknown} */ value) =>
  typeof value === 'string' && !/[\r\n]/.test(value) && value.length <= (w.limit ?? 0);
A.panelControl = (key,scene=false) => {
  const view = scene ? A.sceneDraft() : A.pictureDraft() || A.scriptPanel();
  return view?.widgets.find(o => isControl(o) && o.key === key);
};
let generation = 0, source = '', busy = false;
/** @type {SubPanel | undefined} */ let recalled;
let checked = '', isPanel = false;
A.hasPanel = () => {
  if (checked !== U.spl.src) {
    checked = U.spl.src;
    isPanel = !!window.S88Spl.parse(checked).uses?.includes('panels');
  }
  return isPanel;
};
A.closePanel = () => { if (current) A.hearStop(); generation++; current = null; busy = false; values = Object.create(null); };
// A section is explicit only when Arrange opened this exact pattern.
function sectionFor(/** @type {number} */ t, /** @type {number} */ p) {
  const cell=U.roll.editCell;
  if (U.page==='notes' && cell?.t===t && cell.p===p &&
      window.S88Edits.sceneOf(M.song,cell.k)?.pats[t]===p) return cell.k;
}
A.scriptPanel = () => {
  if (!current) return null;
  const { t, p, pat } = current, tr = M.song.tracks[t];
  if (!tr || current.section!==sectionFor(t,p) || (current.only && U.page!=='notes')) return null;
  return U.spl.src === source && t === U.track && A.patternIndex(t) === p && tr.patterns[p] === pat && current.selection === A.notesSel().join(',') ? current : null;
};

// A selection must survive a switch of variations, which reorders the note array.
// Store step, pitch and occurrence among unisons, independent of array position.
/** @param {Pattern} pat */
function inputKeys(pat,legacy=false) {
  const counts = new Map();
  return pat.notes.map(n => {
    const key = n.s * 128 + n.n, at = counts.get(key) || 0;
    counts.set(key, at + 1);
    // Reserve the old range for 64-step recipes. A unison at step zero
    // and a single note at step 64 otherwise share the same identifier.
    return legacy ? key+at*8192 : 33554432+key+at*32768;
  });
}

/** @param {ScriptPanel} view @returns {SubPanel} */
function recipe(view) {
  const controls = view.widgets.filter(isControl).map(w => ({ key: w.key, value: w.value }));
  const keys = inputKeys(view.pat);
  return { src: source, controls, input: A.notesSel().map(i => keys[i]) };
}

/** @param {SubVar | undefined} v */
function signature(v) {
  if (!v) return '';
  const notes = v.notes.map(n => JSON.stringify(Object.entries(M.note(n)).sort(([a],[b]) => a.localeCompare(b))));
  return JSON.stringify([v.rep, notes.sort()]);
}

/** @param {CycleReview} review */
function combined(review) {
  const vars = review.use.flatMap((use,i) => {
    const v = (use ? review.proposed : review.saved).vars[i];
    return v ? [v] : [];
  });
  return { ...review.proposed, vars };
}

/** @param {unknown} condition @param {string} message */
function check(condition, message) { if (!condition) throw Error(message); }
// A picture has six rows beside the frame. A switch bank needs a label row too.
A.checkControls = (widgets,picture,origins)=>{
  check(Array.isArray(widgets),S88L10n.t('ui-spl-panel-set-panel-to-a-list-of-notice'));
  const keys = new Set();
  let height = 0, rows=0, loops=0;
  for (const w of widgets) {
    /** @param {unknown} ok @param {string} message */
    function checkWidget(ok,message) {
      if (ok) return;
      const name=typeof w?.label==='string' && w.label.trim() ? w.label.slice(0,32) : '';
      throw Object.assign(Error((name?name+' — ':'')+message),{line:origins?.get(w)});
    }
    if (picture) {
      checkWidget(isControl(w),S88L10n.t('ui-spl-panel-use-sliders-choices-fields-and-steps-error'));
      rows+=w.kind==='steps'?2:1;
      checkWidget(rows<=6,S88L10n.t('ui-spl-panel-a-picture-holds-six-rows-steps-error'));
    }
    checkWidget(w && typeof w.label==='string' && w.label.trim(),S88L10n.t('ui-spl-panel-give-this-control-a-label-error'));
    if (!isControl(w) && !['caption','roll','levels','keylights','preset','loop'].includes(w.kind) &&
        !Object.hasOwn(A.panelButtons,w.kind)) {
      const names=Object.keys(A.panelButtons), hint=window.S88Spl.nearby(String(w.kind),names);
      checkWidget(false,S88L10n.t('ui-spl-panel-unknown-action-kind-value-error', { kind: String(w.kind), value: String(hint?'Try "'+hint+'".':'Use '+names.join(', ')+'.') }));
    }
    if (w.kind==='sequence') checkWidget(widgets.some(o=>o?.kind==='loop'),S88L10n.t('ui-spl-panel-add-a-loopbutton-to-hear-a-error'));
    if (w.kind==='loop') checkWidget(++loops===1,S88L10n.t('ui-spl-panel-use-one-loop-button-per-panel-error'));
    if (w.kind==='preset') {
      const inputs=widgets.filter(isControl), target=inputs.find(o=>o.key===w.key);
      if (!target) {
        const names=inputs.map(o=>o.key).filter(k=>typeof k==='string');
        const hint=window.S88Spl.nearby(String(w.key),names);
        checkWidget(false,S88L10n.t('ui-spl-panel-no-control-key-value-error', { key: String(w.key), value: String(hint?S88L10n.t('ui-spl-panel-try-hint-notice', { hint: String(hint) }):names.length?S88L10n.t('ui-spl-panel-choose-value-notice', { value: String(names.join(', ')) }):S88L10n.t('ui-spl-panel-add-a-control-to-panel-notice')) }));
      } else if (target.kind==='field') {
        checkWidget(fitsField(target,w.value),S88L10n.t('ui-spl-panel-label-needs-one-line-of-up-error', { label: String(target.label), limit: String(target.limit) }));
      } else if (target.kind==='steps') {
        const count=Array.isArray(target.value)?target.value.length:0;
        checkWidget(Array.isArray(w.value) && w.value.length===count && w.value.every(v=>v===0 || v===1),
          S88L10n.t('ui-spl-panel-label-needs-count-switches-use-0-error', { label: String(target.label), count: String(count) }));
      } else {
        checkWidget(typeof w.value==='number' && Number.isInteger(w.value) && w.value>=target.low && w.value<=target.high,
          S88L10n.t('ui-spl-panel-label-needs-value-yes-an-index-error', { label: String(target.label), value: (target.kind==='choice') ? 'yes' : 'no', low: String(target.low), high: String(target.high) }));
      }
    }
    height += w.kind === 'roll' || w.kind === 'levels' || w.kind === 'keylights' ? 96 : w.kind === 'steps' ? 44 : 26;
    if (!picture) checkWidget(height<=352,S88L10n.t('ui-spl-panel-too-many-controls-for-one-panel-error'));
    if (w.kind === 'keylights') {
      checkWidget(Number.isInteger(w.low) && w.low>=0 && w.low<=115 && w.low%12===0 &&
        Array.isArray(w.value) && w.value.length<=13 && w.value.every((/** @type {number} */ n)=>Number.isInteger(n) && n>=w.low && n<=w.low+12),
        S88L10n.t('ui-spl-panel-start-on-c-and-light-keys-error'));
    }
    if (!isControl(w)) continue;
    checkWidget(typeof w.key === 'string' && w.key.length <= 64 && /^[A-Za-z][A-Za-z0-9_]*$/.test(w.key), S88L10n.t('ui-spl-panel-start-the-key-with-a-letter-error'));
    checkWidget(!keys.has(w.key),S88L10n.t('ui-spl-panel-give-each-control-a-distinct-key-error', { key: String(w.key) }));
    keys.add(w.key);
    if (w.kind === 'steps') checkWidget(Array.isArray(w.value) && w.value.length >= 1 && w.value.length <= 12 && w.value.every((/** @type {number} */ v) => v === 0 || v === 1), S88L10n.t('ui-spl-panel-give-steps-1-to-12-zeroes-error'));
    else if (w.kind === 'field') {
      const limit = w.limit ?? 0;
      checkWidget(Number.isInteger(limit) && limit >= 1 && limit <= 24 && fitsField(w,w.value),
        S88L10n.t('ui-spl-panel-use-one-line-of-text-within-error'));
    }
    else if (w.kind === 'choice') {
      const names = w.options;
      checkWidget(Array.isArray(names) && names.length >= 2 && names.length <= 64 &&
        names.every(name => typeof name === 'string' && name.trim() && name.length <= 32 && !/[\r\n]/.test(name)) &&
        new Set(names.map(name=>name.trim().toUpperCase())).size === names.length,
        S88L10n.t('ui-spl-panel-give-a-choice-2-to-64-error'));
      checkWidget(w.low === 0 && w.high === (names?.length ?? 0)-1 && typeof w.value === 'number' &&
        Number.isInteger(w.value) && w.value >= 0 && w.value <= w.high, S88L10n.t('ui-spl-panel-check-the-choice-index-error'));
    }
    else checkWidget(typeof w.value==='number' && [w.low,w.value,w.high].every(Number.isSafeInteger) && w.low < w.high && w.low <= w.value && w.value <= w.high, S88L10n.t('ui-spl-panel-use-whole-numbers-set-the-minimum-error'));
  }
  return height;
};
/** @param {Map<string, any>} vars @param {number} t @param {number} p @param {Pattern} pat @param {number[]} selected @param {number[]} inputs @param {number[]} order @param {WeakMap<object,number>} origins */
function readPanel(vars, t, p, pat, selected, inputs, order, origins) {
  const title = vars.get('title'), widgets = vars.get('panel'), changes = vars.get('changes') ?? [];
  check(typeof title === 'string' && title.trim(), S88L10n.t('ui-spl-panel-give-the-panel-a-title-notice'));
  check(Array.isArray(widgets) && widgets.length, S88L10n.t('ui-spl-panel-set-panel-to-a-list-of-notice'));
  A.checkControls(widgets,false,origins);
  /** @param {any} list */
  function transform(list) {
    const notes = pat.notes.slice(), seen = new Set(), removed = new Set();
    /** @type {Note[]} */ const added = [];
    /** @type {Note[]} */ const ghosts = [];
    check(Array.isArray(list), S88L10n.t('ui-spl-panel-changes-must-be-a-list-notice'));
    for (const [position,change] of list.entries()) {
      /** @param {unknown} ok @param {string} message */
      function requireEdit(ok,message) {
        if (!ok) throw Object.assign(Error(S88L10n.t('ui-spl-panel-edit-value-message-error', { value: String((position+1)), message: String(message) })),{line:origins.get(change)});
      }
      requireEdit(change && typeof change === 'object' && !Array.isArray(change), S88L10n.t('ui-spl-panel-each-change-needs-a-note-map-error'));
      const { i: index, add, remove, ...fields } = change;
      const inserting = add === 1;
      requireEdit(add === undefined || inserting, S88L10n.t('ui-spl-panel-use-newnote-to-add-a-note-error'));
      requireEdit(remove === undefined || remove === 1, S88L10n.t('ui-spl-panel-use-omitnote-to-remove-a-note-error'));
      if (inserting) {
        requireEdit(index === undefined && remove === undefined && fields.s != null && fields.n != null, S88L10n.t('ui-spl-panel-a-new-note-needs-a-step-error'));
      } else {
        requireEdit(inputs.length, S88L10n.t('ui-spl-panel-no-notes-to-edit-add-a-error'));
        requireEdit(Number.isInteger(index) && index >= 0 && index < inputs.length, S88L10n.t('ui-spl-panel-use-a-note-index-i-from-error', { value: String((inputs.length-1)) }));
        requireEdit(!seen.has(index), S88L10n.t('ui-spl-panel-combine-the-changes-to-note-index-error', { index: String(index) }));
        seen.add(index);
      }
      const i = inputs[index], base = notes[i];
      if (remove === 1) {
        requireEdit(!Object.keys(fields).length, S88L10n.t('ui-spl-panel-a-removed-note-cannot-also-change-error'));
        requireEdit(!base.w && !base.ph, S88L10n.t('ui-spl-panel-keep-notes-that-carry-words-error'));
        removed.add(i);
        continue;
      }
      const entries = Object.entries(fields);
      requireEdit(entries.length, S88L10n.t('ui-spl-panel-give-each-change-at-least-one-error'));
      for (const [field, value] of entries) {
        const spec = limits.get(field);
        if (!spec) {
          const key = [...limits].find(([,v]) => v[0] === field)?.[0];
          requireEdit(false, key ? S88L10n.t('ui-spl-panel-use-key-for-field-error', { key: String(key), field: String(field) }) : S88L10n.t('ui-spl-panel-unknown-note-field-field-use-value-error', { field: String(field), value: String([...limits.keys()].join(', ')) }));
          continue;
        }
        if (field === 'n' && drum)
          requireEdit(inserting, S88L10n.t('ui-spl-panel-existing-hits-keep-their-pad-add-error'));
        if (field==='s' && drum) {
          const pad=inserting?fields.n:base.n, length=window.S88Edits.padLength(pat,pad);
          requireEdit(Number.isInteger(value) && value>=0 && value<length,
            S88L10n.t('ui-spl-panel-pad-value-has-length-steps-choose-error', { value: String((pad+1)), length: String(length), value2: String((length-1)) }));
          continue;
        }
        const [name,min,max,fractional] = spec;
        if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max || (!fractional && !Number.isInteger(value))) {
          const actual = typeof value === 'number' ? value : Array.isArray(value) ? 'list' : typeof value;
          requireEdit(false, S88L10n.t('ui-spl-panel-name-field-got-actual-use-value-error', { name: String(name), field: String(field), actual: String(actual), value: (fractional) ? 'yes' : 'no', min: String(min), max: String(max) }));
        }
      }
      if (inserting) {
        requireEdit(added.length < 4096, S88L10n.t('ui-spl-panel-too-many-new-notes-error'));
        added.push(M.note(fields));
      } else if (entries.some(([k,v]) => base[/** @type {keyof Note} */ (k)] !== v)) {
        notes[i] = { ...base, ...fields };
        if (base.n !== notes[i].n || base.s !== notes[i].s || base.l !== notes[i].l) ghosts.push(notes[i]);
      }
    }
    check(notes.length - removed.size + added.length <= 4096, 'A pattern holds up to 4096 notes');
    return { indexed: notes, notes: notes.filter((_,i) => !removed.has(i)).concat(added), ghosts: ghosts.concat(added), removed, added: added.length };
  }
  // Each pass is relative to the same source, never the preceding preview.
  const drum = M.song.tracks[t].mode === 3;
  /** @type {Map<string,[string,number,number,boolean?]>} */
  const limits = new Map([
    ['n', drum ? ['pad',0,7] : ['pitch',0,127]], ['v',['velocity',1,127]],
    ['s',['step',0,pat.len-1]], ['l',['duration',0.01,256,true]],
    ['o',['offset',-100,100,true]], ['p',['probability',0,100]],
    ['r',['ratchets',1,8]], ['a',['accent',0,1]], ['g',['slide',0,1]]
  ]);
  const { indexed, notes: preview, ghosts, removed, added } = transform(changes);
  // Surviving notes stay in storage order. Insertions follow them even
  // when they share the pitch and step of another note.
  const focus = vars.has('focus') ? vars.get('focus') : 'result';
  check(['result','changed','added','none'].includes(focus), S88L10n.t('ui-spl-panel-choose-result-changed-added-or-none-notice'));
  const resultSelection = /** @type {number[]} */ ([]), targets = new Set(selected);
  const keep = focus === 'result' && selected.length > 0;
  if (focus === 'changed' || keep) {
    let next = 0;
    indexed.forEach((note,i) => {
      if (removed.has(i)) return;
      if (keep ? targets.has(i) : note !== pat.notes[i]) resultSelection.push(next);
      next++;
    });
  }
  if (focus === 'added' || focus === 'changed' || keep) {
    for (let i = preview.length - added; i < preview.length; i++) resultSelection.push(i);
  }
  // Pair notes before deletions change their indices. Keep the original order
  // even when the panel also moves a note or changes its pitch.
  const levels = widgets.some((/** @type {ScriptWidget} */ w) => w.kind === 'levels') ? order.map(index => {
    const i = inputs[index];
    return { before: pat.notes[i].v ?? 100, after: removed.has(i) ? 0 : indexed[i].v ?? 100 };
  }) : [];
  const edits = added || removed.size ? [window.S88Ops.set(['tracks', t, 'patterns', p, 'notes'], preview)] : preview.flatMap((n,i) => n === pat.notes[i] ? [] : window.S88Edits.setNote(M.song, t, p, i, n));
  const loop = widgets.find((/** @type {ScriptWidget} */ w) => w.kind === 'loop');
  let cycle, review, problem = '';
  const target = recalled && U.spl.name === 'SUB' ? pat.subs?.findIndex(u => u.panel === recalled) ?? -1 : -1;
  if (loop) {
    const E = window.S88Edits;
    check(Array.isArray(loop.passes) && loop.passes.length > 0 && loop.passes.length < E.VAR_MAX, S88L10n.t('ui-spl-panel-give-the-loop-1-to-15-notice'));
    const passes = [{ rep: loop.first, notes: pat.notes }];
    for (const pass of loop.passes) passes.push({ rep: pass?.rep, notes: transform(pass?.changes).notes });
    check(passes.every(v => Number.isInteger(v.rep) && v.rep >= 1 && v.rep <= E.REP_MAX), S88L10n.t('ui-spl-panel-repeat-each-variation-1-to-16-notice'));
    const made = E.makeCycle(pat, passes, target);
    if (typeof made === 'string') problem = made;
    else if (target >= 0) {
      const saved = E.expandCycle(pat, target, made);
      if (saved.vars.some(v => v.notes.length > 1024)) problem = S88L10n.t('ui-spl-panel-choose-a-smaller-phrase-reason');
      else {
        const count = Math.max(saved.vars.length, made.vars.length);
        const different = Array.from({length: count}, (_,i) => signature(saved.vars[i]) !== signature(made.vars[i]));
        review = { k: target, saved, proposed: made, different, use: different.map(() => false), token: generation };
      }
    } else cycle = made;
  }
  const study = !edits.length && widgets.some((/** @type {ScriptWidget} */ w)=>w.kind==='keylights') &&
    !widgets.some((/** @type {ScriptWidget} */ w)=>['apply','loop','before','after','sequence'].includes(w.kind));
  return { title, widgets, study, levels, resultSelection, t, p, pat, preview, ghosts, removed, added, edits, cycle, review, revising: target >= 0 && !!loop, problem, selection: selected.join(',') };
}

// The kit chooses the variation. Each drum counts continuously from the
// beginning of the audition, even when the next variation has different hits.
/** @param {ScriptPanel} view @param {Note[]} pass @param {number} from @param {number} to @param {Note[]} out */
function appendPass(view,pass,from,to,out) {
  const drum=M.song.tracks[view.t].mode===3;
  for (const n of pass) {
    const span=drum?window.S88Edits.padLength(view.pat,n.n):view.pat.len;
    if (span<1 || n.s>=span) continue;
    const first=n.s+Math.max(0,Math.ceil((from-n.s)/span))*span;
    for (let s=first;s<to;s+=span) {
      if (out.length>=8192) {
        window.S88Host.say(S88L10n.t('ui-spl-panel-preview-too-long-try-fewer-repeats-notice'));
        return false;
      }
      out.push({...n,s});
    }
  }
  return true;
}

/** @param {ScriptPanel} view @param {Sub} cycle */
function hearCycle(view, cycle) {
  const E = window.S88Edits, length = view.pat.len;
  const outside = view.pat.notes.filter(n => !E.subInside(cycle, n));
  const pattern = { ...view.pat, subs: [cycle] };
  /** @type {Note[]} */ const notes = [];
  let offset = 0;
  for (let i = 0; i < cycle.vars.length; ++i) {
    const pass = outside.concat(E.variantNotes(pattern, 0, i));
    for (let j = 0; j < cycle.vars[i].rep; ++j) {
      if (!appendPass(view,pass,offset,offset+length,notes)) return;
      offset += length;
    }
  }
  A.hearPattern(view.t, { len: offset, notes });
}

A.runPanel = async src => {
  const id = ++generation, t = U.track, tr = M.song.tracks[t], p = A.patternIndex(t), pat = tr.patterns[p];
  const section=sectionFor(t,p), {only,target}=A.scriptPanel() || {};
  busy = true;
  const selected=A.notesSel(), drum=tr.mode===3;
  const inputs=(selected.length?selected:pat.notes.map((_,i)=>i)).filter(i=>{
    const n=pat.notes[i];
    return n && n.s<(drum?window.S88Edits.padLength(pat,n.n):pat.len);
  });
  const notes=inputs.map(i=>pat.notes[i]);
  const lengths=notes.map(n=>drum?window.S88Edits.padLength(pat,n.n):pat.len);
  const order = notes.map((_,i) => i).sort((a,b) => notes[a].s - notes[b].s || notes[a].n - notes[b].n);
  const defaults = recalled && U.spl.name === 'SUB' ? Object.fromEntries(recalled.controls.map(o => [o.key, o.value])) : {};
  const here = { order, lengths, notes: notes.map(n => ({ ...n, v: n.v ?? 100 })), length: pat.len, values: { ...defaults, ...values }, track: t, pattern: p };
  const session = { origins:new WeakMap(), vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88 };
  const r = await window.S88Spl.run(src, { song: () => ({}), here: () => here, lib: A.splHost.lib,
    has: () => false, check: () => [], exec: () => false, whyNot: () => S88L10n.t('ui-spl-panel-panels-cannot-run-commands-why-1') }, session);
  if (id !== generation) return r;
  busy = false; current = null;
  if (section!==sectionFor(t,p) || U.spl.src !== src || selected.join(',') !== A.notesSel().join(',') || t !== U.track || M.song.tracks[t]?.patterns[p] !== pat || A.patternIndex(t) !== p)
    return { ...r, ok: false, error: S88L10n.t('ui-spl-panel-pattern-or-script-changed-run-again-error') };
  source = src;
  if (r.ok) try { current = {...readPanel(session.vars, t, p, pat, selected, inputs, order, session.origins),section,only,target}; }
  catch (e) { r.ok = false; r.error = String(/** @type {Error} */ (e).message); r.line=/** @type {{line?:number}} */ (e).line; }
  U.spl.out = r.out.slice(-200); U.spl.err = r.error || ''; U.spl.ran = 0;
  return r;
};

A.panelRoll = view => {
  const {pat,ghosts}=view, drum=M.song.tracks[view.t].mode===3;
  const span=window.S88Edits.gridLength(pat,drum);
  const removed=new Set(/** @type {number[]} */ ([]));
  const notes=/** @type {{s:number,n:number,l:number}[]} */ ([]);
  const draw=(/** @type {Note} */ n)=>({s:n.s,n:n.n,l:Math.min(n.l||1,span-n.s)});
  pat.notes.forEach((n,i)=>{
    if (n.s>=(drum?window.S88Edits.padLength(pat,n.n):pat.len)) return;
    if (view.removed.has(i)) removed.add(notes.length);
    notes.push(draw(n));
  });
  return {from:0,to:span,notes,ghost:ghosts.map(draw),removed,cursor:-1,sel:null,span:[],drum,unit:'',error:''};
};
// A panel opened directly in Notes has no Arrange cell. Keep the chosen
// section by identity. A removed target must never redirect an edit.
A.panelTarget=view=>{
  const k=view.target ? M.song.sections.indexOf(view.target) : view.section ?? -1;
  return k>=0 && window.S88Edits.sceneOf(M.song,k)?.pats[view.t]===view.p ? k : -1;
};
function canCopy(/** @type {ScriptPanel} */ view,k=A.panelTarget(view)) {
  return k>=0 && window.S88Edits.sceneOf(M.song,k)?.pats[view.t]===view.p &&
    C.when('cell.copyNotes',{k,t:view.t});
}
A.panelPlaces=()=>{
  const view=A.scriptPanel();
  if (!view) return [];
  return A.placeItems(A.patternPlaces(M.song,view.t,view.p),view.t,true).map(item=>({
    ...item,cmd:'spl.scope',args:{only:true,k:item.args.k}
  }));
};
A.panelScope=view=>{
  if (U.page!=='notes' || view.study || view.revising) return [];
  const uses=A.patternPlaces(M.song,view.t,view.p).length;
  if (uses<2 && !view.only) return [];
  const number=(view.section ?? A.panelTarget(view))+1;
  const choose='ONE SECTION…';
  const selected='ONLY SECTION '+number;
  return [
    {cmd:'spl.scope',args:{only:false},label:S88L10n.t('ui-spl-panel-all-uses-uses-label', { uses: String(uses) }),icon:null,on:!view.only,
      tip:S88L10n.t('ui-spl-panel-change-the-pattern-everywhere-it-plays-tip')},
    view.section==null ? {cmd:'menu.places',icon:null,on:!!view.only,
      label:view.only && number ? selected+'…' : choose,
      tip:S88L10n.t('ui-spl-panel-choose-one-section-keep-the-preview-tip')} :
    {cmd:'spl.scope',args:{only:true},label:selected,icon:null,on:!!view.only,
      tip:canCopy(view)?S88L10n.t('ui-spl-panel-make-a-copy-for-section-number-tip', { number: String(number) }):C.whyNot('cell.copyNotes',{k:view.section,t:view.t})}
  ];
};
const tools = A.panelTools;
let toolRequest=0;

C.defs('global', [
  { id: 'spl.tool', args: { name: 'str' }, copyKeys: 'ltw', icon: 'shText',
    when: (c,a) => tools.some(o => o.name === a.name && (!c.drum || !o.pitched)),
    gen: () => ({ name: 'drift' }),
    run: (c,a) => {
      const original=U.spl.src, title=tools.find(o=>o.name===a.name)?.label || a.name;
      const open = async () => {
        const id=++toolRequest;
        const o = await A.splOpen('panels/' + a.name,()=>id===toolRequest && U.spl.src===original);
        if (id!==toolRequest || (!o.ok && U.spl.src!==original)) return;
        if (!o.ok || !A.hasPanel()) { window.S88Host.say(S88L10n.t('ui-spl-panel-could-not-open-that-panel-notice')); return; }
        const r = await A.splRun(o.src);
        if (!r.ok) window.S88Host.say(r.error || S88L10n.t('ui-spl-panel-check-the-panel-notice'));
      };
      if (!original.trim() || A.factoryPanelOpen()) return open();
      window.S88Host.confirm({ title: S88L10n.t('ui-spl-panel-open-tool-title'), text: S88L10n.t('ui-spl-panel-replace-the-script-in-design-with-text', { title: String(title) }), ok: S88L10n.t('ui-spl-panel-open-ok') }, () => { void open(); });
    } },
  { id: 'spl.compare', args: { action: 'str', i: 'int?' }, copyKeys: 'ltw', noIcon: 'variation choices',
    gen: () => ({ action: 'saved' }),
    when: (c,a) => {
      const review = A.scriptPanel()?.review;
      if (!review || busy) return false;
      if (a.action === 'toggle') return !!review.different[a.i];
      return ['saved','mix','all','stop'].includes(a.action);
    },
    run: (c,a) => {
      const view = A.scriptPanel(), review = view?.review;
      if (!view || !review) return;
      if (a.action === 'stop') return A.hearStop();
      if (a.action === 'saved') return hearCycle(view, review.saved);
      if (a.action === 'mix') return hearCycle(view, combined(review));
      if (a.action === 'toggle') review.use[a.i] = !review.use[a.i];
      if (a.action === 'all') review.use = review.use.some(Boolean) ? review.use.map(() => false) : review.different.slice();
      review.token = ++generation;
    } },
  { id: 'spl.update', args: { token: 'int' }, copyKeys: 'ltw', icon: 'check', writes: ['tracks.*.patterns'],
    gen: () => ({ token: -1 }),
    when: (c,a) => {
      const review = A.scriptPanel()?.review;
      return !!review && !busy && a.token === review.token && review.use.some(Boolean) && combined(review).vars.length >= 2;
    },
    run: (c,a) => {
      const view = A.scriptPanel(), review = view?.review;
      if (!view || !review || review.token !== a.token) return;
      const panel = recipe(view), sub = { ...combined(review), panel };
      U.roll.sub = review.k;
      A.closePanel(); recalled = panel;
      return [window.S88Ops.set(['tracks',view.t,'patterns',view.p,'subs',review.k], sub)];
    } },
  { id: 'spl.recall', args: { k: 'int' }, copyKeys: 'ltw', icon: 'shText',
    when: (c,a) => !!c.pat.subs?.[a.k]?.panel?.src, gen: () => ({ k: 0 }),
    confirm: { title: S88L10n.t('ui-spl-panel-open-sub-source-title'), text: S88L10n.t('ui-spl-panel-replace-the-open-script-with-this-text'), ok: S88L10n.t('ui-spl-panel-open-ok') },
    run: (c,a) => {
      const panel = c.pat.subs?.[a.k]?.panel;
      if (!panel || !window.S88Spl.parse(panel.src).uses?.includes('panels')) return;
      A.closePanel(); recalled = panel;
      if (c.pat.subs?.[a.k]?.sel) window.S88Host.say(S88L10n.t('ui-spl-panel-show-a-in-notes-to-revise-notice'));
      else if (panel.input) {
        const legacy=panel.input.some(key=>key<33554432);
        const indices=new Map();
        inputKeys(c.pat,legacy).forEach((key,i)=>indices.set(key,indices.has(key)?undefined:i));
        const idxs = panel.input.map(key => indices.get(key));
        if (idxs.every(i => i != null)) C.exec('sel.set', { idxs });
        else window.S88Host.say(S88L10n.t('ui-spl-panel-the-notes-changed-select-the-phrase-notice'));
      }
      U.spl.src = panel.src; U.spl.name = 'SUB'; U.spl.out = []; U.spl.err = ''; U.spl.ran = 0;
      C.exec('design.tool', { value: A.DESIGN_TOOLS.findIndex(t => t.name === 'SCRIPT') });
      C.exec('go.design', {});
    } },
  { id: 'spl.panel', args: {}, copyKeys: 'ltw', icon: 'shText',
    when: () => A.hasPanel(), on: () => !!A.scriptPanel(), gen: () => ({}),
    run: () => {
      if (A.scriptPanel()) return A.closePanel();
      return A.splRun(U.spl.src).then(r => { if (!r.ok) window.S88Host.say(r.error || S88L10n.t('ui-spl-panel-check-the-panel-notice')); });
    } },
  { id: 'spl.field', args: { key:'str', value:'str', scene:'bool?' }, copyKeys: 'lt', icon:'shText',
    gen:()=>({key:'name',value:'STUDIO'}),
    run: (c,a) => {
      const w=A.panelControl(a.key,a.scene);
      if (w?.kind !== 'field' || !fitsField(w,a.value)) return;
      const picture=a.scene ? A.sceneDraft() : A.pictureDraft();
      if (picture) {
        picture.values[w.key]=a.value;
        return A.refreshPicture(picture);
      }
      values[w.key]=a.value;
      return A.runPanel(source).then(()=>{});
    } },
  { id: 'spl.control', args: { key: 'str', value: 'int', scene: 'bool?' }, copyKeys: 'lt', noIcon: 'a panel control',
    gen: () => ({ key: 'turn', value: 1 }),
    run: (c, a) => {
      const picture = a.scene ? A.sceneDraft() : A.pictureDraft();
      const w = A.panelControl(a.key,a.scene), v = a.value;
      if (!w || !Number.isSafeInteger(v)) return;
      // Read pending values so rapid taps accumulate while the next preview loads.
      const settings = picture ? picture.values : values;
      if (w.kind === 'steps' && Array.isArray(w.value) && v >= 0 && v < w.value.length) {
        const bits = settings[w.key] ?? w.value;
        if (!Array.isArray(bits)) return;
        settings[w.key] = bits.map((b,i) => i === v ? 1 - b : b);
      } else if ((w.kind === 'slider' || w.kind === 'choice') && v >= w.low && v <= w.high) settings[w.key] = v;
      else return;
      if (picture) return A.refreshPicture(picture);
      return A.runPanel(source).then(() => {});
    } },
  { id:'spl.scope', args:{only:'bool',k:'int?'}, copyKeys: 'lt', noIcon:'a choice of sections',
    gen:()=>({only:false}),
    when:(c,a)=>{
      const view=A.scriptPanel();
      if (!view || busy || !A.panelScope(view).length) return false;
      if (!a.only) return a.k==null;
      return view.section==null ? Number.isInteger(a.k) && canCopy(view,a.k) : a.k==null && canCopy(view,view.section);
    },
    run:(c,a)=>{
      const view=A.scriptPanel();
      if (!view) return;
      view.only=a.only;
      view.target=a.only && a.k!=null ? c.s.sections[a.k] : undefined;
    } },
  { id: 'spl.action', args: { action: 'str', row: 'int?' }, writes: ['tracks.*.patterns','tracks.*.cur','scenes','sections'], copyKeys: 'lt', noIcon: 'a panel button',
    gen: () => ({ action: 'before' }),
    when: (c,a) => {
      const view = A.scriptPanel();
      return !busy && !!view && (!view.only || !['apply','loop'].includes(a.action) || canCopy(view)) &&
        (a.action!=='apply' || !!view.edits.length) && !(view.revising && a.action === 'apply') &&
        (a.action !== 'loop' || !!view.cycle) && (a.action !== 'sequence' || !!view.cycle || !!view.review) &&
        view.widgets.some((w,i) => w.kind === a.action && (a.row == null || i === a.row));
    }, whyNot: () => A.scriptPanel()?.problem || S88L10n.t('command-spl-action-why-1'),
    run: (c,a) => {
      const view = A.scriptPanel(); if (!view) return;
      if (a.action === 'sequence') {
        const cycle = view.review?.proposed || view.cycle;
        if (cycle) return hearCycle(view, cycle);
      }
      if (a.action === 'loop' && view.cycle) {
        const sub = { ...view.cycle, panel: recipe(view) };
        const subs = view.pat.subs || [];
        const next=[...subs,sub];
        const ops=view.only
          ? A.copyCellNotes(c,A.panelTarget(view),view.t,{field:'subs',value:next,selection:[]})
          : A.selectAfterEdit(c,[window.S88Ops.set(['tracks',view.t,'patterns',view.p,'subs'],next)],[]);
        if (!ops.length) return;
        U.roll.sub = subs.length;
        A.closePanel();
        window.S88Host.say(S88L10n.t('ui-spl-panel-sub-made-play-the-pattern-to-notice'));
        return ops;
      }
      if (a.action === 'stop') return A.hearStop();
      if (a.action === 'preset') {
        const w = view.widgets[a.row]; if (w?.kind !== 'preset') return;
        values[w.key] = w.value;
        return A.runPanel(source).then(() => {});
      }
      if (a.action === 'apply') {
        const ops=view.only
          ? A.copyCellNotes(c,A.panelTarget(view),view.t,{field:'notes',value:view.preview,selection:view.resultSelection})
          : A.selectAfterEdit(c,view.edits,view.resultSelection);
        if (ops.length) A.closePanel();
        return ops;
      }
      if (a.action === 'before' || a.action === 'after') {
        const len=window.S88Edits.gridLength(view.pat,c.drum);
        const notes=/** @type {Note[]} */ ([]);
        if (appendPass(view,a.action==='before'?view.pat.notes:view.preview,0,len,notes))
          A.hearPattern(view.t,{len,notes});
      }
    } },
]);
})();
