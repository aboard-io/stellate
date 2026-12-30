// @ts-check
// WHAT IS SO, WHICHEVER SHELL SHOWS IT: what is chosen, what is open and who opened it, the question that is asked, the
// settings. These are the library's own commands. They are a plug-in like any other, but for its name, which is ''. MIT
import { MOVES } from '../../commands.js';
import { near } from '../../../command-graph/faults.js';
import { same } from '../../../command-graph/json.js';
import { tongue } from '../../../command-graph/tongue.js';
/** @typedef {import('../../../../../types/shell.js').OpenPlace} OpenPlace */
/** @typedef {import('../../../../../types/data.js').Json} Json */
/** @typedef {import('../../../../../types/shell.js').Shell} Shell */
/** @typedef {import('../../../../../types/command.js').Context<Own>} Ctx */
/** @typedef {import('../../commands.js').Look} Look */
/** @typedef {import('../../../command-graph/index.js').Call} Call */
/** @typedef {import('../../../command-graph/index.js').Schema} Schema */
/** @typedef {import('../../../command-graph/index.js').Setting} Setting */
/** @typedef {import('../../../command-graph/tongue.js').Tongue} Tongue */
/** what a person has done to a shell @typedef {{ folded: readonly string[], sizes: Readonly<Record<string, number>>, tabs: Readonly<Record<string, string>> }} Changed */
/** a question that is asked. then: what each answer does, where it does anything
 * @typedef {{ id: number, text: string, answers: readonly string[], safe: string, then: Readonly<Record<string, readonly Call[]>> }} Asked */
/** what was open once, to come back to @typedef {{ front: string | null, open: readonly OpenPlace[], seen: readonly string[], chosen: string | null }} Visit */
/** `seen` is the same places as `open`, the one that was in front last at the end. `open` keeps its order, as tabs do
 * @typedef {{ chosen: string | null, front: string | null, open: readonly OpenPlace[], seen: readonly string[], asked: Asked | null,
 *   settings: Readonly<Record<string, Json>>, eye: { readonly id: string, readonly x?: number, readonly y?: number, readonly wide?: number } | null, visits: readonly Visit[],
 *   holds: Readonly<Record<string, readonly { key: string, why: string }[]>>, shell: string, shells: Readonly<Record<string, Partial<Changed>>>, peek: string | null, look: Look }} Own */

const STRING = /** @type {const} */ ('string'), BOOLEAN = /** @type {const} */ ({ type: 'boolean' });
const id = { type: STRING, minLength: 1, maxLength: 2000 }, text = { type: STRING, maxLength: 2000 }, ids = { type: /** @type {const} */ ('array'), items: id };
/** @template const P @template {readonly string[]} [const R=[]] @param {P} properties @param {R} [required] */
const takes = (properties, required = /** @type {R} */ (/** @type {readonly string[]} */ ([]))) => ({ type: /** @type {const} */ ('object'), properties, required });
/** what a schema lets through @template S @template {boolean} [Filled=true] @typedef {import('../../../../../types/plugin.js').Taken<S, Filled>} Taken */
/** the commands as they are written: what each takes follows from its `input` @template {Record<string, unknown>} const I
 * @param {{ [K in keyof I]: import('../../../command-graph/index.js').Command<Own, Taken<I[K]>, Ctx, Taken<I[K], false>, I[K]> & { input?: Schema } }} c
 * @returns {NonNullable<import('../../../command-graph/index.js').Part<Own, ''>['commands']>} */
const written = c => c;
const VISITS = 100;
/** what a map shows and how, before anything was done @type {Readonly<Look>} */
const LOOK = Object.freeze({ layer: '', scope: null, calm: 'lit', links: false, ground: 'paper', one: false, quiet: false, like: '', turn: '', follow: null });
/** what a person has done to a shell, before anything was done @type {Readonly<Changed>} */
const FRESH = Object.freeze({ folded: Object.freeze([]), sizes: Object.freeze({}), tabs: Object.freeze({}) });

/** what the address says @param {Own} s */
const placeOf = s => Object.freeze({
  id: s.front ?? (s.eye?.id || null) ?? s.chosen ?? '', open: s.front !== null,
  with: Object.freeze(s.open.map(p => p.id).filter(p => p !== s.front)),
  ...(s.front === null && s.eye?.wide ? { eye: Object.freeze({ x: s.eye.x, y: s.eye.y, wide: s.eye.wide }) } : {}),
});
/** the shell that is chosen, and what was done to it @param {Own} s @param {string} [name] @returns {Changed & { name: string }} */
const shellNow = (s, name = s.shell) => ({ name, ...FRESH, ...s.shells[name] });

/** a visit, to come back to @param {Own} s @returns {readonly Visit[]} */
const visit = s => [...s.visits, { front: s.front, open: s.open, seen: s.seen, chosen: s.chosen }].slice(-VISITS);
/** The places that go away have work that is not saved: it is asked, and only then done
 * @param {Own} s @param {readonly string[]} gone @param {Call} again @param {Ctx['thing']} thing
 * @param {Tongue} t @returns {{ set: { asked: Asked } } | null} */
function held(s, gone, again, thing, t) {
  const l = gone.filter(p => s.holds[p]?.length);
  if (!l.length) return null;
  const why = l.map(p => `${thing(p)?.name || p}: ${s.holds[p]?.map(h => h.why).join(', ')}`).join('. ');
  const keep = t`Keep it open`, lose = t`Close without saving`;
  return { set: { asked: { id: 0, text: why, answers: [keep, lose], safe: keep, then: { [lose]: [again] } } } };
}
/** without these. The focus goes to what opened the one in front, or to the newest that is still open
 * @param {Own} s @param {readonly string[]} gone */
function without(s, gone) {
  const open = s.open.filter(p => !gone.includes(p.id)), seen = s.seen.filter(p => !gone.includes(p));
  let front = s.front;
  // (what opened it may be going too: then it is what opened that; cycles and root fall back to the newest still open)
  /** @type {Set<string>} */ const tried = new Set();
  while (front !== null && gone.includes(front) && !tried.has(front)) {
    tried.add(front);
    const back = s.open.find(p => p.id === front)?.returnTo.place ?? null;
    if (back !== null && (open.some(p => p.id === back) || gone.includes(back))) front = back;
    else front = seen.at(-1) ?? null;
  }
  if (front !== null && !open.some(p => p.id === front)) front = seen.at(-1) ?? null;
  return { open, seen: front === null ? seen : [...seen.filter(p => p !== front), front], front, holds: Object.fromEntries(Object.entries(s.holds).filter(([p]) => !gone.includes(p))) };
}

/** what is wrong with a setting value, or '' @param {ReadonlyMap<string, Setting>} settings @param {string} name @param {unknown} value
 * @param {Tongue} [t] */
function wrongSetting(settings, name, value, t = tongue()) {
  const q = settings.get(name);
  if (!q) { const n = near(name, settings.keys()); return t`There is no setting ${name}. ` + (n ? t`Did you mean ${n}?` : t`See the settings of the plug-ins`); }
  const what = { boolean: 'boolean', number: 'number', text: 'string', choice: 'string' }[q.type];
  if (typeof value !== what) return t`${name} takes ${q.type === 'choice' ? t`one of ${q.choices.join(', ')}` : q.type === 'boolean' ? t`true or false` : q.type === 'number' ? t`a number` : t`a text`}`;
  if (q.type === 'choice' && !q.choices.includes(/** @type {string} */ (value))) return t`${name} is one of ${q.choices.join(', ')}`;
  if (q.type === 'number' && (typeof value !== 'number' || !Number.isFinite(value) || value < (q.least ?? -Infinity) || value > (q.most ?? Infinity))) {
    const low = q.least !== undefined ? t`from ${q.least}` : '', high = q.most !== undefined ? low ? t`to ${q.most}` : t`up to ${q.most}` : '';
    return t`${name} goes ${[low, high].filter(Boolean).join(' ') || t`as a number`}`;
  }
  return '';
}

/** @param {{ shells: () => Readonly<Record<string, Shell>>, settings: () => ReadonlyMap<string, Setting>, up: (id: string) => string | null, shell: string,
 *   lenses?: () => ReadonlyMap<string, Pick<import('../../../../../types/plugin.js').Lens, 'name' | 'ends'>>, called?: (shell: string) => string, may?: (id: string) => boolean, t?: Tongue | undefined }} o t: how a sentence is said. called: what a person calls a shell. may: whether there may be such a thing, though it is not loaded
 * @returns {import('../../../command-graph/index.js').Part<Own, ''>} */
function places(o) {
  const t = o.t || tongue();
  const there = (/** @type {Ctx} */ ctx, /** @type {string} */ p) => !!ctx.thing(p) || !!o.may?.(p);
  const here = (/** @type {Ctx} */ ctx, /** @type {string} */ p) => there(ctx, p) || t`There is no "${p}" here. Give the id of a thing that is there`;
  const isOpen = (/** @type {Ctx} */ ctx, /** @type {string} */ p) => ctx.open.some(q => q.id === p) || t`${ctx.thing(p)?.name || p} is not open. Open it first`;
  const known = (/** @type {string} */ name) => {
    const l = Object.keys(o.shells()), n = near(name, l);
    return l.includes(name) || t`There is no shell ${name}. ` + (n ? t`Did you mean ${n}?` : t`Give one of ${l.join(', ')}`);
  };
  const region = (/** @type {Ctx} */ ctx, /** @type {{ readonly region: string, readonly shell?: string }} */ a, /** @type {'drag' | 'folds' | 'tabs'} */ can) => {
    const l = Object.entries(o.shells()[a.shell || ctx.state.shell]?.regions || {}).filter(([, r]) => r[can]).map(([k]) => k);
    return l.includes(a.region) || t`${a.region} is not a part of this shell that ${can === 'drag' ? t`has another size` : can === 'folds' ? t`folds` : t`has tabs`}. ` + (l.length ? t`Give one of ${l.join(', ')}` : t`It has none`);
  };
  const change = (/** @type {Own} */ s, /** @type {{ readonly shell?: string }} */ a, /** @type {(k: Changed) => Partial<Changed>} */ f) => {
    const name = a.shell || s.shell, { name: _, ...k } = shellNow(s, name);
    return { set: { shells: { ...s.shells, [name]: { ...k, ...f(k) } } } };
  };
  const looks = (/** @type {Ctx} */ ctx) => /** @type {Readonly<Record<string, Json>>} */ (/** @type {unknown} */ (ctx.state.look));
  const ofShell = { shell: { ...text, description: 'the shell that it is done to. The one that is used, when nothing is said' } };

  /** @type {Own} */ const state = {
    chosen: null, front: null, open: [], seen: [], asked: null, settings: {}, eye: null, visits: [], holds: {},
    shell: o.shell, shells: {}, peek: null, look: LOOK,
  };
  const commands = written({
    'choose': {
      doc: 'Chooses a thing, or lets go of the one that is chosen', words: ['select', 'pick'], label: 'Choose', touch: 'tap', input: takes({ id }),
      can: (ctx, a) => a.id === undefined || here(ctx, a.id),
      does: (_, a) => ({ set: { chosen: a.id ?? null } }),
    },
    'choose.out': {
      doc: 'Chooses what the chosen thing is in', words: ['parent', 'up'], label: 'Out by one', keys: '[', touch: 'tap',
      can: ctx => ctx.chosen === null ? t`Nothing is chosen. Choose a thing first` : o.up(ctx.chosen) !== null || t`This is everything`,
      does: ctx => ({ set: { chosen: o.up(/** @type {string} */ (ctx.chosen)) } }),
    },
    'place.open': {
      doc: 'Opens a thing. Where it stands is for the shell to say', words: ['show', 'read', 'view'], label: 'Open', touch: 'tap',
      input: takes({
        id, by: { ...id, description: 'the open place that opens it. The one in front, when nothing is said' },
        control: { ...text, description: 'what has the focus now, to have it again when this is closed' },
        instead: { ...id, description: 'an open place that it takes the place of' },
      }, ['id']),
      can: (ctx, a) => {
        for (const p of [a.by, a.instead]) if (p !== undefined && isOpen(ctx, p) !== true) return isOpen(ctx, p);
        return here(ctx, a.id);
      },
      does(ctx, a) {
        const s = ctx.state, was = s.open.find(p => p.id === a.id);
        const seen = [...s.seen.filter(p => p !== a.id), a.id], set = { chosen: a.id, front: a.id, peek: null };
        if (was) return s.front === a.id ? { set } : { set: { ...set, seen, visits: visit(s) } };
        const old = a.instead && s.open.find(p => p.id === a.instead);
        if (old) {
          const q = held(s, [a.instead], ['place.instead', a], ctx.thing, t);
          if (q) return q;
          // (it stands where the other stood, and goes back to where that one goes back to)
          return { set: { ...set, open: s.open.map(p => p === old ? { ...old, id: a.id } : p.by === old.id ? { ...p, by: a.id, returnTo: p.returnTo.place === old.id ? { place: a.id, control: null } : p.returnTo } : p),
            seen: seen.filter(p => p !== old.id), visits: visit(s) } };
        }
        const by = a.by ?? s.front;
        return { set: { ...set, seen, visits: visit(s), open: [...s.open, { id: a.id, by, returnTo: { place: by, control: a.control ?? null } }] } };
      },
    },
    'place.front': {
      doc: 'Brings an open place to the front', words: ['switch', 'focus'], label: 'Bring to the front', touch: 'tap', input: takes({ id }, ['id']),
      can: (ctx, a) => isOpen(ctx, a.id), needs: (ctx, a) => there(ctx, a.id) ? [['place.open', { id: a.id }]] : [],
      does: (ctx, a) => ({ set: { front: a.id, chosen: a.id, peek: null, seen: [...ctx.state.seen.filter(p => p !== a.id), a.id] } }),
    },
    'place.close': {
      doc: 'Closes an open place, the one in front when nothing is said. It asks first when there is work in it that is not saved', words: ['shut', 'dismiss'], label: 'Close',
      keys: 'Mod+Alt+W', touch: 'bar', input: takes({ id }),
      can: (ctx, a) => a.id !== undefined ? isOpen(ctx, a.id) : ctx.front !== null || t`Nothing is open in front. Say which place`,
      does(ctx, a) {
        const s = ctx.state, p = /** @type {string} */ (a.id ?? s.front);
        return held(s, [p], ['place.shut', { ids: [p] }], ctx.thing, t) || { run: [['place.shut', { ids: [p] }]] };
      },
    },
    'place.shut': {
      doc: 'Closes open places and does not ask', touch: 'inner', input: takes({ ids }, ['ids']),
      does: (ctx, a) => ({ set: { ...without(ctx.state, a.ids), visits: visit(ctx.state) } }),
    },
    'place.back': {
      doc: 'Goes back to what was open before', words: ['previous', 'return'], label: 'Back', keys: 'Alt+ArrowLeft', touch: 'bar',
      can: ctx => ctx.state.visits.length > 0 || t`This is where it began`,
      does: ctx => ({ run: [['place.visit', { at: ctx.state.visits.length - 1 }]] }),
    },
    'place.visit': {
      doc: 'Goes back to a visit', touch: 'inner', input: takes({ at: { type: 'integer', minimum: 0 }, sure: BOOLEAN }, ['at']),
      can: (ctx, a) => !!ctx.state.visits[a.at] || t`There was no such visit`,
      does(ctx, a) {
        const s = ctx.state, v = /** @type {Visit} */ (s.visits[a.at]);
        const q = !a.sure && held(s, s.open.map(p => p.id).filter(p => !v.open.some(n => n.id === p)), ['place.visit', { ...a, sure: true }], ctx.thing, t);
        if (q) return q;
        const open = v.open.filter(p => there(ctx, p.id)), ids = open.map(p => p.id);
        const seen = v.seen.filter(p => ids.includes(p));
        return { set: { open, seen, front: v.front === null || ids.includes(v.front) ? v.front : seen.at(-1) ?? null, chosen: v.chosen !== null && there(ctx, v.chosen) ? v.chosen : null,
          peek: null, visits: s.visits.slice(0, a.at), holds: without(s, s.open.map(p => p.id).filter(p => !ids.includes(p))).holds } };
      },
    },
    'place.set': {
      doc: 'Goes where an address says: these are open, and one is in front', touch: 'inner',
      input: takes({ open: ids, front: id, chosen: text,
        settings: { type: 'object', additionalProperties: true }, sure: BOOLEAN }, ['open']),
      does(ctx, a) {
        const s = ctx.state, ids = [...new Set(a.open)].filter(p => there(ctx, p));
        const q = !a.sure && held(s, s.open.map(p => p.id).filter(p => !ids.includes(p)), ['place.set', { ...a, sure: true }], ctx.thing, t);
        if (q) return q;
        const kept = s.open.filter(p => ids.includes(p.id)), front = a.front !== undefined && ids.includes(a.front) ? a.front : null;
        const open = [...kept, ...ids.filter(p => !kept.some(k => k.id === p)).map(p => ({ id: p, by: null, returnTo: { place: null, control: null } }))];
        const seen = [...s.seen.filter(p => ids.includes(p) && p !== front), ...ids.filter(p => !s.seen.includes(p) && p !== front), ...(front === null ? [] : [front])];
        const chosen = front ?? (a.chosen === '' ? null : a.chosen !== undefined && there(ctx, a.chosen) ? a.chosen : s.chosen);
        let settings = s.settings;
        if (a.settings) {
          const all = o.settings(), next = /** @type {Record<string, Json>} */ ({ ...s.settings });
          for (const [k, v] of Object.entries(a.settings)) if (v !== undefined && all.get(k)?.address && !wrongSetting(all, k, v)) next[k] = v;
          settings = next;
        }
        return { set: { open, seen, front, peek: null, chosen, settings, visits: visit(s), holds: without(s, s.open.map(p => p.id).filter(p => !ids.includes(p))).holds } };
      },
    },
    'place.gone': {
      doc: 'Things are not there any more. What holds work that is not saved stays open', touch: 'inner', input: takes({ ids }, ['ids']),
      does(ctx, a) {
        const s = ctx.state, gone = a.ids.filter(p => !s.holds[p]?.length);
        return { set: { ...without(s, gone), chosen: s.chosen !== null && a.ids.includes(s.chosen) ? null : s.chosen } };
      },
    },
    'place.hold': {
      doc: 'Says that an open place has work that is not saved', touch: 'inner', input: takes({ id, key: text, why: text }, ['id', 'key', 'why']),
      // (a region may show a place that nobody opened, and there is work in it all the same)
      can: (ctx, a) => here(ctx, a.id),
      does: (ctx, a) => ({ set: { holds: { ...ctx.state.holds, [a.id]: [...(ctx.state.holds[a.id] || []).filter(h => h.key !== a.key), { key: a.key, why: a.why }] } } }),
    },
    'place.let': {
      doc: 'Says that the work is saved', touch: 'inner', input: takes({ id, key: text }, ['id', 'key']),
      does(ctx, a) {
        const { [a.id]: l = [], ...rest } = ctx.state.holds, left = l.filter(h => h.key !== a.key);
        return { set: { holds: left.length ? { ...rest, [a.id]: left } : rest } };
      },
    },
    'eye.at': {
      doc: 'Says what the eye is over, on a map', touch: 'inner',
      input: takes({ id: { type: 'string' }, x: { type: 'number' }, y: { type: 'number' }, wide: { type: 'number', exclusiveMinimum: 0 } }, ['id']),
      does: (_, a) => ({ set: { eye: a } }),
    },
    // What the map's own commands change (commands.js) comes here, and is taken back like everything else
    'map.look': {
      doc: 'Changes what a map shows, and how', touch: 'inner',
      input: takes({ set: { type: 'object', properties: Object.fromEntries(Object.keys(LOOK).map(k => /** @type {const} */ ([k, {}]))) }, failed: { ...BOOLEAN, description: 'it could not be shown, and is as it was: there is nothing to take back' } }, ['set']),
      can: (ctx, a) => Object.keys(a.set).some(k => !same(looks(ctx)[k], a.set[k])) || t`The map shows that already`,
      does(ctx, a) {
        const was = looks(ctx), set = { look: /** @type {Look} */ ({ ...ctx.state.look, ...a.set }) };
        return a.failed ? { set } : { set, back: [['map.look', { set: Object.fromEntries(Object.keys(a.set).filter(k => k in was).map(k => /** @type {const} */ ([k, was[k]]))) }]] };
      },
    },
    'see.lens': {
      doc: 'Colors things by what a lens measures, or by their kind again when none is named', words: ['tint', 'heat'], label: 'Color by', touch: 'more', input: takes({ name: text }),
      can(ctx, a) {
        const l = [...o.lenses?.().keys() || []], n = a.name && near(a.name, l);
        if (!a.name || l.includes(a.name)) return (ctx.state.look.layer || '') !== (a.name || '') || t`The colors say that already`;
        return t`There is no lens ${a.name}. ` + (n ? t`Did you mean ${n}?` : l.length ? t`Give one of ${l.join(', ')}` : t`No plug-in has one`);
      },
      does(_, a) {
        const q = a.name && o.lenses?.().get(a.name);
        return { run: [['map.look', { set: { layer: a.name || '' } }]], say: q ? t`Colored by ${q.name}: from ${q.ends[0]} to ${q.ends[1]}` : t`Colored by kind` };
      },
    },
    'ask': {
      doc: 'Asks a question that must be answered', touch: 'inner',
      input: takes({ id: { type: 'integer' }, text, answers: { type: 'array', items: { ...text, minLength: 1 }, minItems: 1, maxItems: 6 }, safe: text }, ['id', 'text', 'answers', 'safe']),
      can: (ctx, a) => ctx.state.asked ? t`Another question is asked already` : a.answers.includes(a.safe) || t`The safe answer must be one of the answers`,
      does: (_, a) => ({ set: { asked: { ...a, then: {} } } }),
    },
    'ask.answer': {
      doc: 'Answers the question that is asked', words: ['reply', 'confirm'], label: 'Answer', touch: 'view', input: takes({ answer: text }, ['answer']),
      can: (ctx, a) => !ctx.state.asked ? t`Nothing is asked` : ctx.state.asked.answers.includes(a.answer) || t`Give one of ${ctx.state.asked.answers.join(', ')}`,
      does: (ctx, a) => ({ set: { asked: null }, run: ctx.state.asked?.then[a.answer] || [] }),
    },
    'place.instead': {
      doc: 'Opens a thing in place of another, whose work is let go', touch: 'inner', input: takes({ id, by: id, control: text, instead: id }, ['id', 'instead']),
      does: (_, a) => ({ run: [['place.free', { id: a.instead }], ['place.open', a]] }),
    },
    'place.free': {
      doc: 'Lets go of all the work in a place', touch: 'inner', input: takes({ id }, ['id']),
      does: (ctx, a) => ({ set: { holds: Object.fromEntries(Object.entries(ctx.state.holds).filter(([p]) => p !== a.id)) } }),
    },
    'setting.set': {
      doc: 'Changes a setting. Without a value it is as it was at first', words: ['option', 'preference'], label: 'Change a setting', touch: 'more', input: takes({ name: { ...text, minLength: 1 }, value: {} }, ['name']),
      can: (ctx, a) => a.value !== undefined ? wrongSetting(o.settings(), a.name, a.value, t) || true : a.name in ctx.state.settings || t`It is as it was at first`,
      does(ctx, a) { const { [a.name]: _, ...rest } = ctx.state.settings; return { set: { settings: a.value === undefined ? rest : { ...rest, [a.name]: a.value } } }; },
    },
    // ---- the shell is a person's own, and is in no address and no undo
    'shell.use': {
      doc: 'Shows the same in another shell', words: ['layout', 'view'], label: 'Show as', touch: 'more', input: takes({ name: { ...text, minLength: 1 } }, ['name']),
      can: (_, a) => known(a.name),
      does: (_, a) => ({ set: { shell: a.name, peek: null }, say: o.called?.(a.name) || a.name }),
    },
    'shell.fold': {
      doc: 'Folds a part of the shell away, or brings it back', words: ['collapse', 'hide', 'expand'], label: 'Fold a part', touch: 'bar', input: takes({ region: text, on: BOOLEAN, ...ofShell }, ['region']),
      can: (ctx, a) => region(ctx, a, 'folds'),
      does: (ctx, a) => change(ctx.state, a, k => {
        const on = a.on ?? !k.folded.includes(a.region), rest = k.folded.filter(r => r !== a.region);
        return { folded: on ? [...rest, a.region] : rest };
      }),
    },
    'shell.peek': {
      doc: 'Shows a part that has no room over the others, or puts it away', words: ['drawer', 'sidebar'], label: 'Show a part', touch: 'bar', input: takes({ region: text }),
      can: (ctx, a) => a.region === undefined || region(ctx, { region: a.region }, 'folds'),
      does: (ctx, a) => ({ set: { peek: a.region === undefined || a.region === ctx.state.peek ? null : a.region } }),
    },
    'shell.size': {
      doc: 'Gives a part of the shell another size, in px at type 1', label: 'Size of a part', touch: 'view', input: takes({ region: text, px: { type: 'number', minimum: 80, maximum: 4000 }, ...ofShell }, ['region', 'px']),
      can: (ctx, a) => region(ctx, a, 'drag'),
      does: (ctx, a) => change(ctx.state, a, k => ({ sizes: { ...k.sizes, [a.region]: Math.round(a.px) } })),
    },
    'shell.tab': {
      doc: 'Shows another tab of a part of the shell', label: 'Show a tab', touch: 'tap', input: takes({ region: text, tab: id, ...ofShell }, ['region', 'tab']),
      can: (ctx, a) => { const r = region(ctx, a, 'tabs'); return r === true ? here(ctx, a.tab) : r; },
      does: (ctx, a) => change(ctx.state, a, k => ({ tabs: { ...k.tabs, [a.region]: a.tab } })),
    },
    // (these two are the engine's. They are here for their words and their keys)
    undo: { doc: 'Takes back the last change', label: 'Undo', keys: 'Mod+Z', touch: 'bar', does: () => ({}) },
    redo: { doc: 'Does again what was taken back', label: 'Redo', keys: ['Mod+Shift+Z', 'Mod+Y'], touch: 'bar', does: () => ({}) },
  });
  const named = (/** @type {Ctx} */ ctx, /** @type {string} */ p) => ctx.thing(p)?.name || p;
  /** What to do with what is open: the question first, then the place that was in front before, and out of the one that is
   * @param {Ctx} ctx @returns {import('../../../command-graph/index.js').Hint[]} */
  function hints(ctx) {
    const s = ctx.state, { front, chosen, asked } = s, other = s.seen.findLast(p => p !== front), is = chosen !== null && s.open.some(p => p.id === chosen);
    if (asked) return [{ command: 'ask.answer', args: { answer: asked.safe }, ask: ['answer'], why: asked.text }];
    return [
      ...(chosen !== null && !is && there(ctx, chosen) ? [{ command: 'place.open', args: { id: chosen }, why: t`${named(ctx, chosen)} is chosen` }] : []),
      ...(other !== undefined ? [{ command: 'place.front', args: { id: other }, why: t`${named(ctx, other)} is open as well` }] : []),
      ...(front !== null ? [{ command: 'place.close', why: t`${named(ctx, front)} is in front` }] : []),
      ...(front === null && s.visits.length ? [{ command: 'place.back', why: t`Something was open before` }] : []),
    ];
  }
  // (what only chooses or brings to the front makes nothing)
  for (const k of ['choose', 'choose.out', 'place.front', 'place.back']) { const q = commands[k]; if (q) q.goes = true; }
  return { name: '', state, commands, hints: ctx => hints(/** @type {Ctx} */ (ctx)), settings: { type: { doc: 'The size of all type', type: 'number', default: 1, least: 1, most: 4 } } };
}
/** what a command sees of all this. Done again, it is done to what was chosen then, whatever is chosen now. (What is kept under the
 * name '' in an engine is what `places` made) @param {unknown} s */
const sees = s => { const own = /** @type {Own} */ (s); return { place: placeOf(own), chosen: own.chosen, front: own.front, open: own.open, look: own.look, settings: own.settings }; };
const keeps = ['chosen'], GOING = { 'choose': ['choose', 'choose.out'], 'eye.at': ['eye.at'], ...MOVES };
/** what an engine must know of all this: ui/lib/command-graph/engine.js */
const rules = Object.freeze({ sees, keeps, moves: GOING });
/** while a question is asked, only its answer is taken @param {unknown} own @param {string} command
 * @param {Tongue} [t] */
const refuseAsked = (own, command, t = tongue()) => { const { asked } = /** @type {Own} */ (own); return asked && command !== 'ask.answer' ? t`First answer this: ${asked.text}` : ''; };

export { placeOf, places, refuseAsked, rules, shellNow, wrongSetting };
