// @ts-check
// THE ATLAS ON A PAGE: one state and one engine, a shell that says where things stand, and a stage that puts them there. It
// draws when something has changed and at no other time. MIT
import * as Address from '../core/address.js';
import { createEngine } from '../../../command-graph/engine.js';
import { FaultError as AtlasError, fault as faultOf, near, told } from '../../../command-graph/faults.js';
import { createKinds } from '../core/kinds.js';
import { part } from '../../commands.js';
import { placeOf, places, refuseAsked, rules, shellNow, wrongSetting } from '../core/places.js';
import { list, named as isNamed } from '../../../command-graph/json.js';
import { keyName as nameOfKey, keyOf } from '../../../command-graph/keys.js';
import { tongue } from '../../../command-graph/tongue.js';
import { defineShell, resolve } from '../core/shell.js';
import * as SHELLS from '../core/shells.js';
import { once } from '../core/data.js';
import { laid as laidOut, thingOf } from '../core/laid.js';
import { fromTree } from '../sources/rows.js';
import { details } from './details.js';
import { mountBar } from './bar.js';
import { SIGNS, h, writes } from './dom.js';
import { lookFrom } from './look.js';
import { mountList, mountTiles, wait } from './list.js';
import { createOver } from './menu.js';
import { createPinch } from './pinch.js';
import { measurer } from '../draw/measure.js';
import { BUDGET, drawing } from '../draw/pen.js';
import { svg } from '../draw/svg.js';
import { letters, marksOf } from './print.js';
import { dress as wear } from '../look/css.js';
import { STATE, sortOf } from '../core/look.js';
import { ratio } from '../look/color.js';
import { plugin as LAYOUTS } from '../plugins/layouts.js';
import { createStage } from './stage.js';
import { dress } from './style.js';
import { createTree } from './tree.js';

/** @typedef {import('../../../../../types/atlas.js').AtlasOptions} AtlasOptions */
/** @typedef {import('../../../../../types/atlas.js').Events} Events */
/** @typedef {import('../../../../../types/data.js').Data} Data */
/** @typedef {import('../../../../../types/data.js').Json} Json */
/** @typedef {import('../../../../../types/data.js').Source} Source */
/** @typedef {import('../../../../../types/data.js').Stop} Stop */
/** @typedef {import('../../../../../types/data.js').Thing} Thing */
/** @typedef {import('../../../../../types/pen.js').Draw} Draw */
/** @typedef {import('../../../../../types/plugin.js').Kind} Kind */
/** @typedef {import('../../../../../types/plugin.js').Layout} Layout */
/** @typedef {import('../../../../../types/plugin.js').Lens} Lens */
/** @typedef {import('../../../../../types/plugin.js').Overlay} Overlay */
/** @typedef {import('../../../../../types/plugin.js').Plugin} Plugin */
/** @typedef {import('../../../../../types/plugin.js').PluginHost} PluginHost */
/** @typedef {import('../../../../../types/plugin.js').Setting} Setting */
/** @typedef {import('../../../../../types/shell.js').Shell} Shell */
/** @typedef {import('../../../command-graph/registry.js').Entry} Entry */
/** @typedef {import('../core/places.js').Own} Own */
/** @typedef {import('../look/compile.js').Look} Look */
/** @typedef {import('./list.js').Painted} Painted */
/** @typedef {import('./menu.js').Row} Row */
/** @typedef {import('./stage.js').Frame} Frame */
/** @typedef {import('./stage.js').Inside} Inside */
/** @typedef {import('./stage.js').Laid} Laid */
/** @typedef {import('./tree.js').Read} Read */
/** @typedef {ReturnType<typeof createEngine<Kind>>} Engine */
/** @typedef {ReturnType<typeof createKinds>} Kinds */
/** the things as a map asks for them @typedef {ReturnType<typeof laidOut>} Things */
/** what an address says, or what is open at first @typedef {{ id: string, open: boolean, with: readonly string[], eye?: import('../core/address.js').Eye, set?: Readonly<Record<string, unknown>> }} Said */
/** What a plug-in says on things now. What went wrong once is null, and is not asked again
 * @typedef {{ whose: string, marks: readonly import('../../../../../types/plugin.js').Mark[], joins: readonly import('../../../../../types/plugin.js').Join[], roll?: NonNullable<Overlay['roll']>,
 *   live: Overlay['live'] | null, ruler: Overlay['ruler'] | null, controls: Overlay['controls'] | null }} Marked */
/** a part of the shell that folds @typedef {{ region: string, name: string, key: string, on: boolean }} Side */
/** What the library's own views ask of the app: the bar, the map, and the pictures on it
 * @typedef {{ words: (k: string, v?: string | number) => string, readonly root: string, readonly source: Things, thing: (id: string) => Thing | null, way: (id: string) => readonly Thing[],
 *   growing: (id: string) => boolean, engine: () => Engine, t: import('../../../command-graph/tongue.js').Tongue, noteOf: (t: Thing | null) => string, openOf: (t: Thing | null) => import('../../../../../types/body.js').Open | null,
 *   kindOf: (t: Thing) => Omit<Painted, 'name'> & { name: string }, kindAs: Kinds['of'], readonly kinds: Engine['registry']['kinds'], readonly look: Look, lenses: () => Map<string, Lens>,
 *   valueOfLens: (q: Lens | undefined, t: Thing | null) => number, overlays: () => readonly Marked[], signOf: (name: string, owner: string) => string | undefined, baseOf: (t: Thing, level: 'glance' | 'face' | 'page') => Draw | null,
 *   blame: (code: string, where: string, e: unknown, id: string) => void, state: () => Own, laid: () => Laid, run: (c: string, a?: Json, q?: { group?: string }) => import('../../../../../types/atlas.js').Ran,
 *   can: (c: string) => true | string, pressed: (c: string) => boolean | null, entry: (id: string) => Entry | undefined, nameOf: (e: Entry) => string, eye: (at: Json) => void, still: () => boolean, say: (words: string) => void,
 *   immediate: (id: string) => boolean, afar: (id: string) => boolean | '', hasMap: () => boolean, list: () => void, tipOf: (e: Entry) => string, bars: () => Entry[], choose: (id: string | null) => void,
 *   out: () => void, open: (id: string) => void, goTo: (id: string) => void, sides: () => Side[], side: (region: string) => void, menus: Record<'open' | 'view' | 'more', (at: Element) => void> }} App */

/** @type {Record<string, string>} */ const WORDS = {
  'view.bar': 'Bar', 'view.map': 'Map', 'view.list': 'List', 'shell.map': 'Map', 'shell.classic': 'Classic', 'shell.phone': 'Phone', close: 'Close', closeIt: 'Close {}', backTo: 'Back to {}', all: 'everything', top: 'All',
  unsaved: 'Not saved', open: 'Open', openN: '{} open', parts: 'Parts', size: 'Size of the part beside', letGo: 'Let go to leave', broken: 'This could not be shown.', loading: 'Loading', notYet: 'Not loaded', lost: 'This could not be loaded.', lostRows: 'Not loaded. Press to try again', none: 'There is no “{}” any more', again: 'Try again', up: 'Out by one', where: 'Where', view: 'View',
  previousPage: 'Previous page', nextPage: 'Next page',
  mapHelp: 'Use List for the tree and details. More has zoom and type controls.',
  empty: 'No items', closer: 'Zoom in', farther: 'Zoom out', home: 'Show all',
  more: 'More', shows: 'Show as', colors: 'Colors say', kinds: 'The kind', type: 'Type', larger: 'Larger type', smaller: 'Smaller type', plain: 'Type at its own size', nothing: 'Nothing else can be done here',
};
/** what is there before the plug-ins of a page */ const defaults = /** @type {readonly Plugin[]} */ (Object.freeze([LAYOUTS]));
/** all that can be said, and what `update` can change */
const OPTIONS = ['data', 'use', 'defaults', 'theme', 'mode', 'rules', 'density', 'type', 'shell', 'words', 'address', 'keys', 'shortcuts',
  'settings', 'history', 'log'];
/** the options that the look is made from */ const LOOKS = /** @type {const} */ (['theme', 'mode', 'rules', 'density']);
/** @param {string} where @param {Partial<AtlasOptions>} q */
function known(where, q) {
  if (q.type !== undefined && (!Number.isFinite(q.type) || q.type < 1 || q.type > 4))
    throw new AtlasError([faultOf('atlas.option', where + ' type', String(q.type),
      'a scale from 1 to 4', 'type: 1')]);
  for (const k of Object.keys(q)) if (!OPTIONS.includes(k)) throw new AtlasError([faultOf('atlas.option', `${where}({ ${k} })`,
    `"${k}" is not an option`, OPTIONS.join(', '), near(k, OPTIONS) || 'leave it out')]);
}
const TYPES = [1, 1.25, 1.5, 2, 2.5, 3, 4], MAC = /Mac|iP/.test(globalThis.navigator?.platform || '');

/** whether it is a source, and not a thing or a list of them @param {AtlasOptions['data']} d @returns {d is Source} */
const isSource = d => typeof (/** @type {{ children?: unknown } | undefined} */ (d))?.children === 'function';
/** what a thing has under a name such as 'size' or 'data.load' @param {Thing} t @param {string} field */
const fieldOf = (t, field) => field.split('.').reduce((v, n) => /** @type {Readonly<Record<string, unknown>> | null | undefined} */ (v)?.[n], /** @type {unknown} */ (t));

/** @param {string | HTMLElement} at
 * @param {AtlasOptions} o open: what is open at first, the last in front
 * @param {{ map?: (box: HTMLElement, app: App) => Inside }} [more] the view that shows the map. Without it there is none, and the
 *   shells that need one are not there
 * @returns {import('../../../../../types/atlas.js').Atlas & { stage: ReturnType<typeof createStage>, laid: () => Laid }} */
function createApp(at, o, more = {}) {
  const { check, open: opened0, ...options } = o;
  known(more.map ? 'createAtlas' : 'createApp', options);
  o = { ...o };
  const here = /** @type {HTMLElement | null} */ (typeof at === 'string' ? document.querySelector(at) : at);
  if (!here) throw Error(`There is no element ${at}. Give one that is in the page`);
  const el = here;
  /** the plug-ins, in their order @returns {Plugin[]} */ const use = () => [...o.defaults || defaults, ...o.use || []];
  /** the shells there are, and the name of the one that is asked for */
  function shellsOf() {
    /** @type {Record<string, Shell>} */ const l = Object.assign(Object.create(null), SHELLS);
    if (!more.map) for (const [n, s] of Object.entries(l)) if (Object.values(s.regions).some(r => r.view === 'map')) delete l[n];
    for (const p of use()) for (const [n, s] of Object.entries(p.shells || {})) {
      const name = p.name + ':' + n;
      l[name] = defineShell({ ...s, name });
    }
    const name = typeof o.shell === 'object' ? o.shell.name : o.shell || 'map';
    if (typeof o.shell === 'object') {
      if (l[name]) throw new AtlasError([faultOf('atlas.shell', 'shell', name,
        'a distinct shell name', 'rename this shell')]);
      l[name] = defineShell(o.shell);
    }
    for (const shell of Object.values(l)) for (const r of Object.values(shell.regions)) {
      const v = r.view;
      if (!v || ['list', 'bar'].includes(v) || v === 'map' && more.map) continue;
      if (!use().some(p => Object.keys(p.views || {}).some(n => p.name + ':' + n === v)))
        throw new AtlasError([faultOf('atlas.view', shell.name, v, 'a registered view', "view: 'list'")]);
    }
    if (!l[name]) throw new AtlasError([faultOf('atlas.shell', 'shell', `there is no shell "${name}"`,
      'one of ' + Object.keys(l).join(', '), `shell: '${near(String(name), Object.keys(l)) || Object.keys(l)[0]}'`)]);
    return { l, name };
  }
  let { l: shells, name: first } = shellsOf();
  const words = (/** @type {string} */ k, /** @type {string | number} */ v = '') => (o.words?.[k] ?? WORDS[k] ?? viewNamed(k) ?? k).replace('{}', String(v));
  /** the library's own sentences, in the words of the page */ const t = tongue(() => o.words);
  /** the language of the page, for numbers. What is no language is the browser's */
  const lang = (() => { try { return Intl.getCanonicalLocales(el.closest?.('[lang]')?.getAttribute('lang') || [])[0]; } catch { return undefined; } })();
  const number = (/** @type {number} */ n) => n.toLocaleString(lang);
  /** the view of a plug-in, by its whole name @param {string} name */
  const viewIn = name => { const i = name.indexOf(':'); return i > 0 ? use().reverse().find(p => p.name === name.slice(0, i))?.views?.[name.slice(i + 1)] : undefined; };
  const viewNamed = (/** @type {string} */ k) => k.startsWith('view.') ? viewIn(k.slice(5))?.name : undefined;

  // ---- the things
  /** Layouts and views use the full plug-in name. */
  function layoutsOf() {
    /** @type {Record<string, Layout>} */ const l = {};
    for (const p of use()) for (const [n, q] of Object.entries(p.layouts || {})) l[p.name + ':' + n] = q;
    return l;
  }
  /** the lenses of all plug-ins, by their whole names */
  const lensesOf = () => /** @type {Map<string, Lens>} */ (new Map(use().flatMap(p => Object.entries(p.lenses || {}).map(([n, q]) => /** @type {const} */ ([`${p.name}:${n}`, q])))));
  // A thing is replaced when its facts change. Do not retain unloaded pages.
  /** @type {WeakMap<Lens, WeakMap<Thing, number>>} */ const measured = new WeakMap();
  /** @param {Lens | undefined} q @param {Thing | null} t */
  function valueOfLens(q, t) {
    if (!q || !t) return -1;
    let values = measured.get(q);
    if (!values) measured.set(q, values = new WeakMap());
    if (!values.has(t)) values.set(t, q.value(t) ?? -1);
    return values.get(t) ?? -1;
  }
  /** @param {Thing} t */
  const layerOf = t => lens ? valueOfLens(lensesOf().get(lens), t) : -1;
  /** the colors of a lens, by their names outside the plug-in @param {string} name */
  function rampOf(name) {
    const whose = name.slice(0, name.indexOf(':')), colors = use().find(p => p.name === whose)?.tokens?.color || {};
    return lensesOf().get(name)?.ramp.map(c => c in colors ? whose + ':' + c : c);
  }
  /** what a rule says that moves a thing @param {Thing} t */
  const moves = t => { const k = kinds.of(t).id; return look.moves(k, sortOf(k, !!t.count), all ? all.way(t.id).length - 1 : 0); };
  const read = () => {
    const source = isSource(o.data) ? o.data : fromTree(list(o.data) ? { name: words('top'), children: o.data } : o.data);
    const things = laidOut(source, { name: words('top'), number, color: t => kinds.of(t).kind.color || '', kind: t => kinds.of(t).id, reads: t => !!kinds.of(t).kind.read,
      layouts: layoutsOf(), layout: up => up ? moves(up).layout : undefined, aspect: Math.max(0.5, Math.min(2, (el.clientWidth || 1) / (el.clientHeight || 1))) });
    return { source, things, all: things.data, tree: createTree(things.data, { loading: words('loading'), lost: words('notYet') }) };
  };
  const bright = matchMedia('(prefers-color-scheme: dark)'), strong = matchMedia('(prefers-contrast: more)');
  const lookNow = (/** @type {Map<string, number> | undefined} */ met) => lookFrom(o, use(), { dark: bright.matches, strong: strong.matches, met, ramp: rampOf(lens) });
  /** the lens that colors things now, by its whole name, or '' */ let lens = '';
  /** the theme made ready. The map, the lists and the windows have their colors from it */ let look = lookNow(undefined);
  /** @type {Read} */ let all;
  /** @type {Kinds} */ let kinds;
  /** @type {Source} */ let source;
  /** @type {Things} */ let things;
  /** @type {import('./tree.js').Tree} */ let tree;
  ({ source, things, all, tree } = read());
  /** live subscriptions through `data`, rebound seamlessly when `update({ data })` replaces `all`
   * @type {Set<{ method: keyof Data, begin: () => Stop, stop: Stop }>} */
  const liveSubs = new Set();
  /** @param {keyof Data} method @param {() => Stop} begin asks for it, of the things as they are now @returns {Stop} */
  const sub = (method, begin) => {
    const entry = { method, begin, stop: () => {} };
    liveSubs.add(entry);
    try { entry.stop = begin(); } catch (e) { liveSubs.delete(entry); throw e; }
    return () => { if (liveSubs.delete(entry)) entry.stop(); };
  };
  function rebindData() {
    for (const s of [...liveSubs]) {
      if (!liveSubs.has(s)) continue;
      try { s.stop(); } catch {}
      try { s.stop = s.begin(); } catch (e) { liveSubs.delete(s); blame('listener.throws', `data.${s.method}`, e); }
    }
  }
  /** what bodies and effects read with, and no more */ const data = Object.freeze(/** @type {Data} */ ({
    children: (id, q, tell) => sub('children', () => all.children(id, q, tell)), content: (id, q, tell) => sub('content', () => all.content(id, q, tell)),
    things: (ids, tell) => sub('things', () => all.things(ids, tell)), links: (id, tell) => sub('links', () => all.links(id, tell)) }));

  /** those who listen, each to what it is told of @type {Map<keyof Events, Set<(e: never) => void>>} */ const hears = new Map();
  /** @template {keyof Events} K @param {K} type @param {Events[K]} e */
  const tell = (type, e) => { for (const f of [.../** @type {Set<(e: Events[K]) => void> | undefined} */ (hears.get(type)) || []]) try { f(e); } catch (x) { blame('listener.throws', `atlas.on('${type}')`, x); } };
  /** @param {Own} own @param {string} n @returns {Setting['default'] | undefined} */
  const setting = (own, n) => /** @type {Setting['default'] | undefined} */ (own.settings[n]) ?? (n === 'type' ? o.type : undefined) ?? o.settings?.[n] ?? engine.registry.settings.get(n)?.default;
  /** the library's own state, as src/core/places.js began it and its commands keep it */
  const asOwn = (/** @type {import('../../../command-graph/index.js').JsonObject | undefined} */ s) => /** @type {Own} */ (/** @type {unknown} */ (s));
  const typeOf = (/** @type {Own} */ s) => /** @type {number} */ (setting(s, 'type'));
  /** @param {Engine} [from] the engine that this one goes on from @returns {Engine} */
  const start = from => createEngine({ ...from && { from }, ...o.log !== undefined && { log: o.log }, ...o.keys && { keys: o.keys }, ...o.history && { history: o.history }, ...o.check !== undefined && { check: o.check },
    t, parts: [places({ t, shells: () => shells, settings: () => engine.registry.settings, lenses: lensesOf, up: id => all.up(id), shell: first, called: n => shellName(n), may: id => thingOf(id) === id && all.is(id) === 'asked' }), part(t), ...use()],
    thing: id => all.thing(id), things: () => all.all(), data, ...rules, world: () => [...stage.frames.values()].find(f => f.view === 'map')?.body?.map?.model.see,
    setting: (s, n) => setting(asOwn(s), n), refuse: (s, c) => refuseAsked(s, c, t), fault: f => {
      console.error(`${f.at}: ${f.found}. Write: ${f.repair}`); tell('fault', f);
      if (f.code === 'effect.failed' || f.code === 'effect.answer') say(f.found);
    },
  });
  let engine = start();
  kinds = createKinds(engine.registry.kinds);
  const own = () => asOwn(engine.slices['']);
  const blame = (/** @type {string} */ code, /** @type {string} */ where, /** @type {unknown} */ e) => engine.blame(faultOf(code, where, told(e), 'no error', 'see the cause', e));
  /** a word or two beside a name @param {Thing | null} t */
  const noteOf = t => (t && t.up !== null && lens ? lensesOf().get(lens)?.say(t) : undefined) ?? t?.note ?? (t?.count && all.total(t.id) !== null ? number(t.count) : '');
  const openOf = (/** @type {Thing | null} */ t) => kinds.of(t).kind.open || null;

  // ---- the page
  dress(document);
  const still = matchMedia('(prefers-reduced-motion: reduce)'), touch = matchMedia('(pointer: coarse)');
  let instant = false;
  const stillNow = () => instant || still.matches;
  const had = { class: el.getAttribute('class'), big: el.getAttribute('data-big'),
    type: el.style.getPropertyValue('--za-type'), style: el.hasAttribute('style') };
  el.classList.add('za');
  /** takes the variables of the theme off again */ let bare = wear(el, look);
  /** other colors, or another theme. What moves things is laid out again, and the rest is only drawn again */
  function dressed() {
    const next = lookNow(look.met), same = next.geometry === look.geometry;
    look = next;
    bare();
    bare = wear(el, look);
    if (!same) things.again();
    for (const f of stage.frames.values()) if (f.view !== null) f.body?.renew?.();
    paint();
    tell('theme', { mode: look.mode, type: typeOf(own()) });
  }
  // Tab comes in at one end and goes out at the other. In between the order is that of the window, not that of the page
  const enter = h('span', { tabindex: 0, 'aria-hidden': 'true', class: 'za-out' }), leave = h('span', { tabindex: 0, 'aria-hidden': 'true', class: 'za-out' });
  const root = h('div', { style: 'position:absolute;inset:0;overflow:clip' }), live = h('div', { class: 'za-out', role: 'status', 'aria-live': 'polite' });
  el.append(enter, root, live, leave);
  const over = createOver(root, { still: () => still.matches });
  const stage = createStage(root, {
    mount, title: id => tree.thing(id)?.name || id, holds: id => own().holds[id] || [], close: id => run('place.close', { id }), front: id => run('place.front', { id }),
    tab: (region, tab) => run('shell.tab', { region, tab, shell: laid.shell }), instead: (id, instead) => run('place.open', { id, instead }), size: (region, px) => { run('shell.size', { region, px: Math.max(80, Math.min(4000, px)), shell: laid.shell }); },
    returns: id => { const p = own().open.find(q => q.id === id); return !p ? '' : p.returnTo.place === null ? words('all') : tree.thing(p.returnTo.place)?.name || ''; },
    words, motion: () => stillNow() || immediate ? 0 : look.motion.open, fault: (e, f) => blame('body.throws', f.key, e),
    from(id) {
      const f = [...stage.frames.values()].find(q => q.view === 'map'), m = f?.body?.map, b = f?.box0, s = m?.ready && m.lock.id !== id && m.scene.of(id);
      return s && b ? { x: b.x + s.x, y: b.y + s.y, w: Math.max(8, s.w), h: Math.max(8, s.h) } : null;
    },
    grown: () => { for (const f of stage.frames.values()) if (f.view === 'map') f.body?.show?.(placeOf(own())); },
  });

  // ---- what the library's own views and bodies ask
  /** where everything stands, once it was drawn @type {Laid} */ let laid = { shell: '', w: 0, h: 0, type: 1, said: 1, boxes: [], shades: [], grips: [], folded: [], forced: [], rest: [], modal: null };
  /** @type {import('../draw/measure.js').Measurer | null} */ let type1 = null;
  let drawn = 0;
  let immediate = '', afar = '', quiet = 0;
  const say = (/** @type {string} */ t) => {
    if (!t || shut) return;
    live.textContent = '';
    live.textContent = t;
    live.className = 'za-status';
    clearTimeout(quiet);
    // (it is read, and then the bar is empty again)
    quiet = +setTimeout(() => { live.className = 'za-out'; }, 5000);
    tell('said', { text: t });
  };
  const entry = (/** @type {string} */ id) => engine.registry.commands.get(id), ownEntry = (/** @type {string} */ id) => /** @type {Entry} */ (entry(id));
  /** what a command is called on a button: never made from its id, which nobody chose to be read */
  const nameOf = (/** @type {Entry} */ e) => o.words?.[e.id] ?? use().reverse().find(p => p.words?.[e.name] && p.name === e.owner)?.words?.[e.name] ?? e.command.label ?? e.command.doc;
  const shellName = (/** @type {string} */ n) => o.words?.['shell.' + n] ?? WORDS['shell.' + n] ?? shells[n]?.about ?? n;
  const keyName = (/** @type {string} */ k) => nameOfKey(k, MAC);
  /** the color of what has no kind */ const nothing = () => /** @type {import('../../../../../types/theme.js').OwnColor} */ (look.colors.own['nothing']).value;
  /** a kind with its color in this theme, and the ink that is read on that @param {Thing} t @returns {Painted} */
  function painted(t) {
    const { id, kind } = kinds.of(t);
    const color = id ? kind.color || '' : nothing();
    const row = look.row({ kind: id, sort: sortOf(id, !!t.count), color,
      depth: wayTo(t.id).length - 1, layer: layerOf(t), heat: 0, open: 0,
      state: t.id === own().chosen ? STATE.chosen : 0,
      of: field => fieldOf(t, field) });
    const edge = row.edgeWidth ? row.edgeWidth + 'px solid ' + row.edge : '';
    return { ...kind, color: row.now, ink: row.ink, edge };
  }
  /** the path of a sign: the one of a kind, in this plug-in or outside, or one of the library's own
   * @param {string} name @param {string} owner */
  function signOf(name, owner) {
    const own = use().find(p => p.name === owner)?.kinds?.[name]?.sign;
    return own ?? engine.registry.kinds.get(name)?.kind.sign ?? /** @type {Record<string, string>} */ (SIGNS)[name];
  }
  /** the picture of the kind that this one took the place of @param {Thing} t @param {'glance' | 'face' | 'page'} level @returns {Draw | null} */
  function baseOf(t, level) {
    const { id, owner } = kinds.of(t), l = use(), at = l.findIndex(p => p.name === owner);
    return l.slice(0, Math.max(0, at)).findLast(p => p.kinds?.[id]?.draw)?.kinds?.[id]?.draw?.[level] ?? null;
  }
  /** All that is so but for where the eye is, which changes at each step of a hand and is the map's to show. The same as long as nothing in it is another
   * @type {Engine['slices']} */ let rest = {};
  const apart = (/** @type {Engine['slices']} */ s) => { const l = Object.keys(s).filter(n => n !== 'map'); return l.length === Object.keys(rest).length && l.every(n => s[n] === rest[n]) ? rest : rest = /** @type {Engine['slices']} */ (Object.fromEntries(l.map(n => [n, s[n]]))); };
  /** what plug-ins say on things now. It is asked again only when something has changed
   * @type {{ of: readonly unknown[], said: Marked[] } | null} */ let marked = null;
  /** @returns {Marked[]} */
  function said2() {
    const of = [apart(engine.slices), o.use, o.defaults, all?.size.things];
    if (marked && marked.of.every((q, i) => q === of[i])) return marked.said;
    const said = use().flatMap(p => Object.entries(p.overlays || {}).map(([n, q]) => {
      const seen = () => /** @type {import('../../../../../types/command.js').Context} */ (engine.context(p.name));
      /** @type {Marked['marks']} */ let marks = [];
      try { marks = q.marks(seen()); } catch (e) { blame('overlay.throws', `${p.name} overlays.${n}`, e); }
      /** @type {Marked['joins']} */ let joins = [];
      try { joins = q.joins?.(seen()) || []; } catch (e) { blame('overlay.throws', `${p.name} overlays.${n}`, e); }
      const bad = marks.find(m => !m.on || !m.say);
      if (bad) engine.blame(faultOf('overlay.say', `${p.name} overlays.${n}`, bad.on ? 'a mark that says nothing' : 'a mark on nothing', 'on and say', `{ on: thing.id, say: 'waits for Ada' }`));
      return { whose: p.name, marks: marks.filter(m => m.on && m.say), ...q.roll && { roll: q.roll }, joins, live: q.live, ruler: q.ruler, controls: q.controls };
    }));
    marked = { of, said };
    return said;
  }
  /** what somebody hears who cannot see it @param {Thing} t */
  function saysOf(t) {
    const { kind } = kinds.of(t);
    /** @type {string[]} */ const words = [];
    try { if (kind.say) words.push(kind.say(t)); } catch (e) { blame('kind.throws', `${kinds.of(t).owner} say`, e); }
    for (const q of said2()) for (const m of q.marks) if (m.on === t.id) words.push(m.say);
    return words.filter(Boolean).join(', ');
  }
  /** @type {import('./list.js').Of} */ const lists = {
    get data() { return all; }, words, kind: painted, says: saysOf, opens: t => !!openOf(t) || !t.count || !!kinds.of(t).kind.read,
    note: t =>
      [...new Set([t.note, noteOf(t), saysOf(t)].filter(Boolean))].join(' · '),
    state: own, choose: id => { if (own().chosen !== id) run('choose', { id }); }, enter: id => { run('place.open', { id }); },
  };
  /** the way to a thing, as far as it is known. Everything is at its beginning @param {string} id @returns {readonly Thing[]} */
  function wayTo(id) { const l = all.way(id), t = tree.thing(id), from = /** @type {Thing} */ (all.thing(source.root)); return l[0]?.id === source.root ? l : [from, ...l.length || !t ? l : [t]]; }
  const ours = () => [...new Set(engine.registry.commands.values())].filter(e => e.owner && e.owner !== 'map' && !e.command.input?.required?.length);
  const shellRows = () => Object.keys(shells).map(n => ({ name: shellName(n), on: own().shell === n, run: () => run('shell.use', { name: n }) }));
  /** what the colors can say, when a plug-in has a lens. Each says its ends @returns {(Row | string | null)[]} */
  function lensRows() {
    const l = [...lensesOf()], row = (/** @type {string} */ n, /** @type {string} */ name) => ({ name, on: lens === n, run: () => run('see.lens', n ? { name: n } : {}) });
    return l.length ? [words('colors'), row('', words('kinds')), ...l.map(([n, q]) => row(n, q.name)), null] : [];
  }
  const typeRows = () => { const t = typeOf(own()), to = (/** @type {number | undefined} */ v) => () => run('setting.set', { name: 'type', value: v });
    const more = TYPES.find(v => v > t + 0.01), less = [...TYPES].reverse().find(v => v < t - 0.01);
    return [{ name: words('larger'), why: more ? '' : 'It is as large as it goes', run: to(more) }, { name: words('smaller'), why: less ? '' : 'It is at its own size', run: to(less) }]; };
  /** @param {Entry} e @param {Json} [args] @param {string} [name] @returns {Row} */
  function row(e, args, name = nameOf(e)) {
    const can = api.can(e.id, args);
    const on = args === undefined ? engine.pressed(e.id) : null;
    const key = o.shortcuts !== false && !touch.matches && e.keys[0] ? keyName(e.keys[0]) : '';
    return { name, ...(on === null ? {} : { on, turns: true }),
      why: can === true ? '' : can, key, run: () => run(e.id, args) };
  }
  const hasMap = () => laid.boxes.some(b => b.view === 'map');
  function showList() {
    const s = own();
    if (s.front !== null) engine.inner('place.set', {
      open: s.open.map(p => p.id),
      ...(s.chosen === null ? {} : { chosen: s.chosen }),
    });
    run('shell.use', { name: 'phone' });
    const f = stage.round().find(f => f.view === 'list');
    if (f) stage.focus(f, false);
  }
  /** @type {App} */ const app = {
    words, get root() { return source.root; }, get source() { return things; }, thing: id => all.thing(id), way: wayTo, growing: stage.growing, engine: () => engine, t,
    noteOf, openOf, kindOf: t => ({ ...painted(t), name: kinds.word(t) }),
    /** the kind of a thing as its plug-in wrote it, and whose it is */ kindAs: t => kinds.of(t),
    get kinds() { return engine.registry.kinds; }, get look() { return look; },
    lenses: lensesOf, valueOfLens, overlays: said2, signOf, baseOf,
    blame: (code, where, e, id) => engine.blame({ ...faultOf(code, where, told(e), 'no error', 'see the cause', e), thing: id }),
    state: own, laid: () => laid, run, can: c => api.can(c),
    pressed: c => engine.pressed(c), entry, nameOf,
    /** a map says where the eye is, once it rests */ eye: at => { engine.inner('eye.at', at); },
    still: stillNow, say, immediate: id => immediate === id,
    /** a map is to show all of it with this in its frame. '': it does now */
    afar: id => id ? afar === id : (afar = ''),
    hasMap, list: showList,
    tipOf: e => e.command.doc + (o.shortcuts !== false && e.keys[0] ? ` (${keyName(e.keys[0])})` : ''),
    bars: () => ours().filter(e => e.command.touch === 'bar'),
    choose: id => { run('choose', id === null ? {} : { id }); }, out: () => { run('choose.out'); }, open: id => { run('place.open', { id }); },
    /** a name in the bar was pressed: on the map one goes there, elsewhere it opens */
    goTo: id => {
      if (own().open.some(p => p.id === id)) run('place.front', { id });
      else if (!hasMap()) run('place.open', { id });
      else {
        if (own().front !== null) run('place.close');
        if (own().front === null) run('choose', { id });
      }
    },
    /** the parts of the shell that fold */
    sides: () => Object.entries(/** @type {Shell} */ (shells[laid.shell]).regions)
      .filter(([, r]) => r.folds).map(([region, r]) => ({
        region,
        name: r.view ? words('view.' + r.view) : all.thing(r.shows || source.root)?.name || words('parts'),
        key: o.shortcuts === false || r.key && engine.registry.keys.has(r.key) ? '' : r.key || '',
        on: !laid.folded.includes(region) || own().peek === region,
      })),
    side: n => {
      const on = !laid.folded.includes(n) || own().peek === n;
      if (laid.forced.includes(n)) run('shell.peek', { region: n }); else run('shell.fold', { region: n, on, shell: laid.shell });
      // (what is brought out is there to be used)
      const f = !on && [...stage.frames.values()].find(q => q.box0?.in === n && !q.resting);
      if (f) /** @type {HTMLElement} */ (f.box.querySelector('[tabindex="0"]') || f.box).focus();
    },
    menus: {
      open: e => over.menu(e, words('open'), own().open.map(p => ({ name: tree.thing(p.id)?.name || p.id, on: p.id === own().front, run: () => run('place.front', { id: p.id }) }))),
      view: e => over.menu(e, words('view'), [words('shows'), ...shellRows(), null, ...lensRows(), words('type'), ...typeRows()]),
      more: e => {
        // (what the bar shows at this moment is not said twice)
        const shown = new Set([...el.querySelectorAll('.za-bar [data-key]')].filter(n => n.getClientRects().length)
          .map(n => /** @type {HTMLElement} */ (n).dataset['key']));
        const mine = ours().filter(q => q.command.touch && q.command.touch !== 'inner' && !shown.has('do ' + q.id));
        const s = own(), way = wayTo(s.front ?? s.chosen ?? source.root);
        /** @type {(Row | string | null)[]} */
        const l = [words('type'), ...typeRows(), null];
        if (live.textContent) l.push(live.textContent, null);
        if (hasMap()) l.push({ name: words('view.list'), run: showList });
        for (const side of app.sides()) l.push({ name: side.name, on: side.on, turns: true,
          key: side.key, run: () => app.side(side.region) });
        l.push(...mine.map(q => row(q)));
        if (s.front !== null) l.push(row(ownEntry('place.close'), undefined,
          words('closeIt', tree.thing(s.front)?.name)));
        if (s.open.length) l.push(words('open'), ...s.open.map(p =>
          row(ownEntry('place.front'), { id: p.id }, tree.thing(p.id)?.name || p.id)));
        l.push(words('shows'), ...shellRows(), null, ...lensRows());
        if (hasMap() && s.front === null) for (const k of ['closer', 'farther', 'home'])
          l.push({ name: words(k), run: () => run('map:eye.' + k) });
        l.push(words('where'), ...way.map(t =>
          ({ name: t.name, run: () => app.goTo(t.id) })));
        l.push(null, ...['undo', 'redo', 'place.back'].map(id => row(ownEntry(id))));
        over.menu(e, words('more'), l.filter(q => q !== ''));
      },
    },
  };
  /** the views that a region can name @typedef {(box: HTMLElement, shows: string, host: PluginHost) => Inside} Mount */
  /** @type {Record<string, Mount>} */
  const views = { bar: box => mountBar(box, app), list: (box, shows) => mountList(box, shows || source.root, lists) };
  const { map } = more;
  if (map) views['map'] = box => map(box, app);
  /** @param {string} name @returns {Mount | undefined} */
  const viewOf = name => { const v = viewIn(name); return v ? (box, _, host) => v.mount(box, host) : views[name]; };

  // ---- a body or a view, and what it may do
  /** @param {string} owner @param {(() => void)[]} ends @returns {PluginHost} */
  function hostOf(owner, ends) {
    const id = (/** @type {string} */ c) => engine.registry.find(c, owner)?.id ?? c;
    const track = (/** @type {() => void} */ stop) => {
      let on = true;
      const off = () => { if (!on) return; on = false; const i = ends.indexOf(off); if (i >= 0) ends.splice(i, 1); stop(); };
      ends.push(off);
      return off;
    };
    const ownData = Object.freeze(/** @type {Data} */ ({
      children: (i, q, f) => track(data.children(i, q, f)), content: (i, q, f) => track(data.content(i, q, f)),
      things: (l, f) => track(data.things(l, f)), links: (i, f) => track(data.links(i, f)),
    }));
    return {
      run: (c, a, q) => run(id(c), a, q), can: (c, a) => api.can(id(c), a),
      go: api.go, thing: i => all.thing(i), data: ownData, menu: (e, l) => api.menu(e, l.map(q => ({ ...q, command: id(q.command) }))),
      on: (t, f) => track(api.on(t, f)),
      get place() { return api.place; }, get chosen() { return own().chosen; }, get state() { return /** @type {import('../../../command-graph/index.js').JsonObject} */ (engine.slice(owner)); },
      setting: n => setting(own(), engine.registry.settings.has(owner + ':' + n) ? owner + ':' + n : n),
      paint(token) {
        const color = look.names[owner + ':' + token] ?? look.names[token];
        if (color) return color;
        const names = Object.keys(look.names);
        throw new AtlasError([faultOf('theme.paint', owner + ' paint()', `there is no color "${token}"`, names.join(', '), near(token, names) || 'ink')]);
      },
      changed(/** @type {string[]} */ ...what) {
        for (const w of what) if (w !== 'things' && w !== 'overlays') {
          throw new AtlasError([faultOf('plugin.changed', `${owner} changed()`, `"${w}" is not valid`, `'things' or 'overlays'`, near(w, ['things', 'overlays']) || `'overlays'`)]);
        }
        const all1 = !what.length;
        if (all1 || what.includes('overlays')) marked = null;
        if (all1 || what.includes('things')) { things.again(); mapView()?.again?.(); }
        paint();
      },
      fault: e => e instanceof Error ? blame('plugin.fault', owner, e) : engine.blame(e),
    };
  }
  /** what the plug-ins have begun, and how to end it @type {Map<Plugin, () => void>} */ const begun = new Map();
  /** ends plug-ins that are no longer in `l`, while their state is still in `engine` @param {readonly Plugin[]} l */
  function endRemoved(l) {
    for (const [p, end] of [...begun]) if (!l.includes(p)) { begun.delete(p); end(); }
  }
  /** starts plug-ins in `l` that have not begun yet @param {readonly Plugin[]} l */
  function beginAdded(l) {
    for (const p of l) if (p.start && !begun.has(p)) {
      /** @type {(() => void)[]} */ const ends = [];
      const end = () => { for (const f of ends.splice(0).reverse()) try { f(); } catch (e) { blame('plugin.throws', `${p.name} start`, e); } };
      begun.set(p, end);
      try { const stop = p.start(hostOf(p.name, ends)); if (typeof stop === 'function') ends.push(stop); }
      catch (e) { begun.delete(p); end(); blame('plugin.throws', `${p.name} start`, e); }
    }
  }
  /** those that are here now have begun, and those that have gone have ended */
  function begins() {
    const l = shut ? [] : use();
    endRemoved(l);
    beginAdded(l);
  }
  /** what is in a place whose thing has not come @param {HTMLElement} box @param {string} id */
  function waiting(box, id) {
    /** @type {string} */ let was = '';
    let e = wait(words, null);
    box.append(e);
    return { show() { const r = tree.reading(id), now = r?.state === 'failed' ? r.fault.found : ''; if (now === was) return; was = now; const n = wait(words, r); e.replaceWith(n); e = n; } };
  }
  let holds = 0;
  /** @param {Frame} f @param {Json | undefined} was @returns {Inside} */
  function mount(f, was) {
    /** @type {(() => void)[]} */ const ends = [];
    const cleanup = () => { for (const e of ends.splice(0).reverse()) try { e(); } catch {} };
    /** @type {Inside | void} */ let b;
    let owner = '';
    try {
      f.box.style.overflow = '';
      if (f.view !== null) {
        const make = viewOf(f.view);
        if (!make) throw Error(`There is no view ${f.view}. There are ${Object.keys(views).join(', ')}`);
        owner = f.view.includes(':') ? f.view.slice(0, f.view.indexOf(':')) : '';
        b = make(f.box, f.box0?.shows || '', hostOf(owner, ends));
      } else {
        const at = /** @type {string} */ (f.place), t = all.thing(at), k = kinds.of(t), open = k.kind.open;
        owner = k.owner;
        f.thing = t;
        if (!t) b = waiting(f.box, at);
        else if (open) {
          f.box.style.overflow = open.scroll === 'none' ? 'hidden' :
            open.scroll === 'y' ? 'hidden auto' : open.scroll === 'x' ? 'auto hidden' : 'auto';
          b = /** @type {Inside | void} */ (open.mount(f.box, t, withGetters(hostOf(owner, ends), {
          hold: (/** @type {string} */ why) => {
            const key = String(++holds);
            engine.inner('place.hold', { id: at, key, why });
            let on = true;
            const letGo = () => {
              if (!on) return;
              on = false;
              const i = ends.indexOf(letGo);
              if (i >= 0) ends.splice(i, 1);
              if (!shut) engine.inner('place.let', { id: at, key });
            };
            ends.push(letGo);
            return letGo;
          } }), { kept: was }));
        } else {
          owner = '';
          if (t.count && !k.kind.read) b = mountTiles(f.box, t.id, lists);
          else b = details(f.box, t, k.kind.read, lists, id => { api.go(id, { open: true }); });
        }
      }
    } catch (e) { cleanup(); throw e; }
    f.owner = owner;
    return new Proxy(/** @type {Inside} */ (b || {}), { get(q, k) {
      if (k === 'close') return () => { cleanup(); q.close?.(); };
      const v = /** @type {unknown} */ (Reflect.get(q, k));
      return typeof v === 'function' ? v.bind(q) : v;
    } });
  }

  // ---- what is done
  /** something in the page, as a text that the state can have @type {Map<string, WeakRef<HTMLElement>>} */ const held = new Map();
  let named = 0;
  /** what had the focus as each place opened, when nothing else was said @type {Map<string, HTMLElement>} */ const came = new Map();
  /** @param {Element | null} e */
  function controlOf(e) {
    const f = e && stage.holding(e);
    if (!f || !(e instanceof HTMLElement)) return undefined;
    if (e.dataset['key']) return `${f.key}|${e.dataset['key']}`;
    const id = '~' + ++named;
    held.set(id, new WeakRef(e));
    if (held.size > 500) held.delete(/** @type {string} */ (held.keys().next().value));
    return id;
  }
  /** @param {string | null | undefined} id @returns {HTMLElement | null} */
  function control(id) {
    if (!id) return null;
    const i = id.indexOf('|'), f = i > 0 ? stage.frames.get(id.slice(0, i)) : null;
    const e = i > 0 ? [...f?.el.querySelectorAll('[data-key]') || []].find(q => /** @type {HTMLElement} */ (q).dataset['key'] === id.slice(i + 1)) : held.get(id)?.deref();
    return e instanceof HTMLElement && e.isConnected && !e.closest('[inert]') && e.getClientRects().length ? e : null;
  }
  /** @param {string} c @param {Json} [a] @param {{ group?: string }} [q] */
  function run(c, a, q) {
    // (what has the focus as a place opens has it again when that is closed)
    if (c === 'place.open' && isNamed(a) && a['control'] === undefined) { const k = controlOf(document.activeElement); if (k) a = { ...a, control: k }; }
    const r = engine.run(c, a, q);
    if (!r.ok) say(r.why);
    return r;
  }

  // ---- drawing: at once when something has changed, and at no other time
  let due = false;
  /** Something has come, or has changed at the source. What is not there any more closes, unless there is work in it */
  function news() {
    if (due || shut) return;
    due = true;
    queueMicrotask(() => {
      due = false;
      if (shut) return;
      const s = own(), gone = [...new Set([s.chosen, ...s.open.map(p => p.id)])].flatMap(id => id !== null && all.is(id) === 'gone' && !s.holds[id]?.length ? [id] : []), [one] = gone;
      if (one !== undefined) { const name = tree.thing(one); engine.inner('place.gone', { ids: gone }); say(words('none', name && !tree.waits(name) ? name.name : one)); }
      for (const f of stage.frames.values()) if (f.place !== null && !f.thing && all.thing(f.place)) came1(f);
      stage.changed(all.thing);
      marked = null;
      mapView()?.news?.();
      paint();
    });
  }
  /** the thing of a place has come, and its body takes the place of what waited @param {Frame} f */
  function came1(f) {
    const had = stage.anew(f);
    if (had || own().front === f.place && f.el.contains(document.activeElement)) arrived = f.place ?? '';
  }
  let arrived = '';
  /** @type {null | (() => void)} */ let isReady = null;
  const ready = /** @type {Promise<void>} */ (new Promise(done => { isReady = done; }));
  let pictured = false, painting = false, again = false, shut = false, before = own(), slices = engine.slices, written = '', opened = '', leaving = false;
  function paint() {
    if (shut) return;
    if (painting) { again = true; return; }
    painting = true;
    try { for (let n = 0; n < 20; ++n) { again = false; draw(); if (!again) break; } } finally { painting = false; }
  }
  function draw() {
    const s = own(), was = before, now = document.activeElement, inside = el.contains(now), f0 = inside ? stage.holding(now) : null;
    // (a theme with larger letters has more room for them everywhere)
    const said1 = typeOf(s), type = said1 * look.scale, w = el.clientWidth, height = el.clientHeight;
    before = s;
    if ((s.look.layer || '') !== lens) { lens = s.look.layer || ''; dressed(); }
    if (!w || !height) return;
    el.style.setProperty('--za-type', String(type));
    el.toggleAttribute('data-big', touch.matches || w / type < 600);
    tree.begin();
    const at0 = resolve({ shells, state: s, size: { w, h: height, type },
      tree: { root: source.root, thing: id => tree.thing(id) || (id === source.root ? all.thing(id) : null),
        kids: tree.kids, up: all.up, kind: t => kinds.of(t).id, is: kinds.is, open: openOf } });
    laid = { w, h: height, type, said: said1, ...at0, grips: at0.grips.map(g => ({ ...g, type, max: Math.ceil(Math.max(g.px, Math.min(4000, (g.wide ? w : height) / type))) })) };
    tree.end([source.root, ...(s.chosen === null ? [] : [s.chosen]), ...s.open.map(p => p.id), ...laid.boxes.flatMap(b => b.place ?? [])]);
    const closed = was.open.map(p => p.id).filter(p => !s.open.some(q => q.id === p));
    for (const p of s.open) if (now instanceof HTMLElement && inside && !was.open.some(q => q.id === p.id)) came.set(p.id, now);
    stage.place(laid, closed, !!s.asked);
    stage.heads();
    pinch.stop();
    for (const f of stage.frames.values()) if (f.view !== null || !f.owner) f.body?.show?.(placeOf(s));
    if (slices !== engine.slices) {
      const old = slices;
      slices = engine.slices;
      for (const f of stage.frames.values()) { const n = f.owner, t = f.place === null ? null : all.thing(f.place) || f.thing; if (t && n && old[n] !== slices[n]) f.body?.update?.(t); }
    }
    over.ask(s.asked, a => run('ask.answer', { answer: a }));

    // ---- the focus
    const at1 = document.activeElement, lost = inside && (at1 === document.body || !at1 || !!at1.closest('[inert]') || !at1.isConnected);
    const f = s.front === null ? null : stage.of(s.front);
    if (!s.asked && !over.open && (inside || now === document.body)) {
      if (s.front !== was.front && was.front !== null && closed.includes(was.front) && inside) {
        const back = was.open.find(p => p.id === was.front)?.returnTo, from = came.get(was.front), e = control(back?.control) || (from && control(controlOf(from)));
        // (it goes back to the very thing it came from, in what is in front now, or in the bar or the list)
        if (e && (!f || f.el.contains(e) || stage.holding(e)?.place == null)) e.focus({ preventScroll: true }); else home(f);
      } else if (s.front !== was.front && f && (inside || started)) { if (!f.el.contains(at1)) stage.focus(f, touch.matches); }
      else if (f && arrived === s.front) stage.focus(f, touch.matches, true);
      else if (lost) home(f && !f.resting ? f : f0 && !f0.resting ? f0 : null);
    }
    arrived = '';
    started = true;
    address(s);
    leaves(Object.keys(s.holds).length > 0);
    for (const id of closed) came.delete(id);
    const current = shellState(), key = JSON.stringify(current);
    if (lastShell && key !== lastShell) tell('shell', current);
    lastShell = key;
    if (was !== s) said(was, s);
    if (isReady && !all.size.going && !laid.boxes.some(b => b.place !== null && !all.thing(b.place) && tree.reading(b.place)?.state !== 'failed') && (pictured || !mapOf())) { isReady(); isReady = null; }
  }
  /** the map, when the shell shows one */
  const mapView = () => [...stage.frames.values()].find(f => f.view === 'map' && !f.resting)?.body ?? null, mapOf = () => mapView()?.map ?? null;
  /** what stands in the window, from the back @returns {[HTMLElement, readonly HTMLElement[], import('./print.js').MapNow | null]} */
  function seen() {
    const m = mapOf(), frames = [...stage.frames.values()].filter(f => !f.resting).sort((a, b) => (a.box0?.z ?? 0) - (b.box0?.z ?? 0)).map(f => f.el);
    return [el, [...frames, ...root.querySelectorAll('.za-over')].map(e => /** @type {HTMLElement} */ (e)), m && { el: m.el, marks: () => m.drawn, space: m.space, view: m.view, look }];
  }
  let started = false, lastShell = '';
  const shellState = () => ({ ...shellNow(own()), effective: laid.shell || own().shell });
  /** @param {Frame | null} f */
  function home(f) { const q = f && !f.resting ? f : stage.round().find(r => r.box0?.in === 'main') || stage.round().at(-1); if (q) stage.focus(q, touch.matches); }
  /** @param {Own} was @param {Own} s */
  function said(was, s) {
    const ids = (/** @type {Own} */ q) => q.open.map(p => p.id), a = ids(was), b = ids(s);
    for (const id of a) if (!b.includes(id)) tell('close', { id });
    for (const id of b) if (!a.includes(id)) tell('open', { id });
    if (was.chosen !== s.chosen) tell('choose', { id: s.chosen });
    if (was.settings !== s.settings) for (const [name, value] of Object.entries(s.settings)) if (was.settings[name] !== value) { tell('setting', { name, value }); if (name === 'type') tell('theme', { mode: look.mode, type: typeOf(s) }); }
    if (JSON.stringify(placeOf(was)) !== JSON.stringify(placeOf(s))) tell('place', placeOf(s));
  }

  // ---- the address. What is opened and closed is a step that Back takes, and what is only chosen is not
  // It is written when nothing has been chosen for a moment: a browser takes only so many in a while, and then none
  let later = 0;
  /** the address of the page, or what the page gives in its place */
  const web = () => /** @type {import('../../../../../types/atlas.js').Address} */ (typeof o.address === 'object' ? o.address : {
    read: () => location.hash,
    write: (/** @type {string} */ a, /** @type {boolean} */ step) => { history[step ? 'pushState' : 'replaceState'](null, '', a); },
    watch: (/** @type {() => void} */ f) => { addEventListener('popstate', f); return () => removeEventListener('popstate', f); },
  });
  /** hears of Back, as long as there is an address. It gives back how to stop */
  const follows = () => o.address ? web().watch?.(popped) || (() => {}) : () => {};
  /** where one is, with the settings that a link gives to others and that are not as they are at first */
  function addressNow() {
    const s = own(), set = [...engine.registry.settings].filter(([n, q]) => q.address && setting(s, n) !== q.default);
    return Address.write(placeOf(s), Object.fromEntries(set.map(([n]) => [n, setting(s, n)])));
  }
  /** @param {Own} s */
  function address(s) {
    if (!o.address || leaving) return;
    const step = written !== '' && JSON.stringify([s.front, s.open.map(p => p.id)]) !== opened;
    clearTimeout(later);
    if (step || written === '') writeNow(step); else if (addressNow() !== written) later = +setTimeout(writeNow, 200, false);
  }
  /** @param {boolean} step */
  function writeNow(step) {
    const s = own(), a = addressNow();
    if (shut || a === written) return;
    written = a;
    opened = JSON.stringify([s.front, s.open.map(p => p.id)]);
    web().write(a, step);
  }
  /** @param {Said} p */
  function setTo(p) {
    /** @type {Record<string, Json>} */ const settings = {}, set = p.set || {};
    for (const [name, q] of engine.registry.settings) {
      if (!q.address) continue;
      if (Object.hasOwn(set, name)) settings[name] = /** @type {Json} */ (set[name]);
      else if (setting(own(), name) !== q.default) settings[name] = q.default;
    }
    const open = p.open ? [...p.with, p.id] : p.with;
    engine.inner('place.set', {
      open,
      ...(p.open ? { front: p.id } : { chosen: p.id && all.thing(p.id) ? p.id : '' }),
      ...(Object.keys(settings).length ? { settings } : {}),
    });
    if (!p.open && p.eye && !own().asked) engine.inner('eye.at', { id: p.id, ...p.eye });
  }
  let blocked = false;
  function popped() {
    const p = Address.read(web().read());
    if (!p) return;
    if (own().asked) { web().write(written, !blocked); blocked = true; return; }
    clearTimeout(later);
    leaving = true;
    setTo(p);
    leaving = false;
    // (something is not saved: the address stays where it was until that is answered)
    if (own().asked) { web().write(written, !blocked); blocked = true; }
    else { blocked = false; written = web().read(); opened = JSON.stringify([own().front, own().open.map(q => q.id)]); }
  }
  /** @type {((e: Event) => void) | null} */ let warns = null;
  /** a page with work that is not saved asks before it goes, and any other one does not @param {boolean} on */
  function leaves(on) {
    if (on === !!warns) return;
    if (on) addEventListener('beforeunload', warns = e => e.preventDefault());
    else { removeEventListener('beforeunload', /** @type {(e: Event) => void} */ (warns)); warns = null; }
  }

  // ---- keys
  function bindings() {
    /** @type {Map<string, string>} */ const keys = new Map();
    if (o.shortcuts === false) return keys;
    const map = mapOf();
    if (map) for (const c of map.commands.values()) for (const k of c.keys) if (!keys.has(k)) keys.set(k, c.id);
    if (laid.shell) for (const q of app.sides()) if (q.key) keys.set(q.key, 'region ' + q.region);
    for (const [k, id] of engine.registry.keys) keys.set(k, id);
    return keys;
  }
  /** @param {KeyboardEvent} e */
  function key(e) {
    if (e.defaultPrevented || e.isComposing || over.open || over.asked) return;
    const t = /** @type {HTMLElement} */ (e.target), s = own();
    if (!el.contains(t)) return;
    if (e.key === 'Tab' && !e.altKey && !e.metaKey && !e.ctrlKey) {
      // (inside a player or a frame Tab is theirs)
      if (t.matches('audio,video,iframe')) return;
      const l = stage.stops(), i = l.indexOf(t), n = i < 0 ? (e.shiftKey ? l.length - 1 : 0) : i + (e.shiftKey ? -1 : 1);
      const next = laid.modal && l.length ? l[(n + l.length) % l.length] : l[n];
      if (next) { next.focus(); e.preventDefault(); }
      else { passing = true; (e.shiftKey ? enter : leave).focus(); passing = false; } // (from there the browser goes on)
      return;
    }
    if (e.key === 'F6') {
      const l = stage.round(), i = l.findIndex(f => f.el.contains(document.activeElement)), f = l[(i + (e.shiftKey ? -1 : 1) + l.length) % l.length];
      if (f) stage.focus(f, false);
      e.preventDefault();
      return;
    }
    if (e.key === 'Escape') {
      const f = s.front === null ? null : stage.of(s.front);
      if (s.peek !== null) run('shell.peek'); else if (f?.box0?.layer) run('place.close');
      else if (s.chosen && all.up(s.chosen) !== null) run('choose.out');
      else return;
      e.preventDefault();
      return;
    }
  }
  let passing = false;
  const come = (/** @type {boolean} */ end) => () => { if (passing) return; const l = stage.stops(); (end ? l.at(-1) : l[0])?.focus(); };
  enter.addEventListener('focus', come(false));
  leave.addEventListener('focus', come(true));
  // Resolve app bindings before map shortcuts and tree type-ahead.
  root.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => {
    if (e.isComposing || e.defaultPrevented || over.open || over.asked) return;
    const t = /** @type {HTMLElement} */ (e.target);
    if (['Tab', 'F6', 'Escape'].includes(e.key)) return;
    if (o.shortcuts === false) {
      if (t.closest('.za-map')) e.stopPropagation();
      return;
    }
    if (writes(t) && (!(e.ctrlKey || e.metaKey) || /^Mod\+(Shift\+)?[ZYXCVA]$/.test(keyOf(e)))) return;
    if ([' ', 'Enter'].includes(e.key) && t.closest('button,a,summary,input')) return;
    const k = keyOf(e), id = engine.registry.keys.get(k);
    const side = !writes(t) && app.sides().find(q => q.key === k);
    if (!id && !side) return;
    e.preventDefault();
    e.stopPropagation();
    if (id) run(id);
    else if (side) app.side(side.region);
  }, { capture: true });
  addEventListener('keydown', key);
  root.addEventListener('focusin', (/** @type {FocusEvent} */ e) => {
    const f = stage.holding(/** @type {Node} */ (e.target)), s = own();
    if (f?.place != null && f.place !== s.front && !s.asked && !painting &&
      s.open.some(p => p.id === f.place))
      run('place.front', { id: f.place });
  });
  // Safari gives a clicked button no focus, and then the keys go nowhere. Where the focus has left the atlas, the button has it.
  root.addEventListener('click', (/** @type {MouseEvent} */ e) => {
    const b = /** @type {Element} */ (e.target).closest?.('button');
    if (b instanceof HTMLElement && !root.contains(document.activeElement)) b.focus({ preventScroll: true });
  }, { capture: true });
  root.addEventListener('za-peek', () => run('shell.peek'));
  // (the map knows its first things now, and draws them in its next frame. The event does not rise, so it is met on its way down)
  root.addEventListener('atlas-ready', () => requestAnimationFrame(() => requestAnimationFrame(() => { pictured = true; paint(); })), true);
  // what is touched in a place that stands behind another brings it to the front
  root.addEventListener('pointerdown', (/** @type {PointerEvent} */ e) => {
    const f = stage.holding(/** @type {Node} */ (e.target)), s = own();
    if (f?.place != null && f.place !== s.front && s.open.some(p => p.id === f.place) && !s.asked && !/** @type {Element} */ (e.target).closest('.za-h button')) queueMicrotask(() => run('place.front', { id: f.place }));
  });
  const pinch = createPinch(root, {
    frame: e => { const f = e instanceof Node ? stage.holding(e) : null; return f?.box0?.from === 'place' && f.place === own().front && !own().asked ? f : null; },
    zooms: f => (openOf(f.thing)?.zoom || 'none') !== 'none', close: id => run('place.close', { id }), under: stage.under, still: () => still.matches, words,
  });
  const sized = new ResizeObserver(() => paint()), again1 = () => paint();
  sized.observe(el);
  touch.addEventListener('change', again1);
  /** the system has another mode now, or wants more contrast */
  const other = () => { if (!o.mode || o.mode === 'auto') dressed(); };
  bright.addEventListener('change', other);
  strong.addEventListener('change', other);
  let unfollow = follows();
  const stops1 = [engine.on(e => { if (e.said) say(e.said); if (!e.command?.startsWith('map:') || apart(e.was) !== apart(e.now)) paint(); }), () => watches()];
  let watches = all.watch(news);
  /** whether there is such a thing. One that is not here is asked for @param {string} id */
  const find = async id => {
    if (all.is(id) === 'asked' && thingOf(id) === id) {
      try { await once(tell => all.things([id], tell)); } catch { return false; }
    }
    return !!all.thing(id);
  };

  // ---- other options
  /** @param {Partial<AtlasOptions>} q */
  function update(q) {
    if (shut) return;
    known('update', q);
    const was = { ...o }, wasShells = shells, wasFirst = first, wasLayouts = [...Object.values(layoutsOf()), ...lensesOf().values()], has = (/** @type {(keyof AtlasOptions)[]} */ ...l) => l.some(k => k in q && q[k] !== was[k]);
    Object.assign(o, q);
    const opens = new Map([...stage.frames.values()].filter(f => f.place !== null).map(f => [f, openOf(f.thing)]));
    // (all that can be refused is made before anything is changed)
    /** @type {Engine | null} */ let next = null;
    try {
      if (has('shell', 'use', 'defaults')) ({ l: shells, name: first } = shellsOf());
      if (has('use', 'defaults', ...LOOKS)) lookNow(look.met);
      if (has('use', 'defaults', 'keys', 'history', 'log')) next = start(engine);
      const reg = (next || engine).registry;
      if ('type' in q) {
        const why = wrongSetting(reg.settings, 'type', o.type ?? 1);
        if (why) throw new AtlasError([faultOf('atlas.option', 'update({ type })', why, 'a number from 1 to 4', 'type: 2')]);
      }
      if ('settings' in q && q.settings) {
        for (const [name, value] of Object.entries(q.settings)) {
          const why = wrongSetting(reg.settings, name, value);
          if (why) throw new AtlasError([faultOf('atlas.option', `update({ settings })`, why, 'a setting that is there, with a value it takes', 'its whole name, as acme/review:mine')]);
        }
      }
      const nextKinds = next ? createKinds(next.registry.kinds) : kinds;
      const heldPlaces = [...stage.frames.values()].filter(f => {
        if (f.place === null || !own().holds[f.place]?.length) return false;
        if (!next || !f.thing) return false;
        const nextOpen = nextKinds.of(f.thing).kind.open || null;
        if (nextOpen === opens.get(f) && (nextOpen || f.owner === '')) return false;
        return !nextOpen || typeof f.body?.keep !== 'function';
      });
      if (heldPlaces.length) {
        const why = heldPlaces.map(f => { const id = /** @type {string} */ (f.place); return `${tree.thing(id)?.name || id}: ${(own().holds[id] || []).map(h => h.why).join(', ')}`; }).join('. ');
        throw new AtlasError([faultOf('update.held', 'update', why, 'no unsaved work in a place whose body would be replaced', 'save or close the held place before calling update()')]);
      }
    } catch (e) { Object.assign(o, was); for (const k of /** @type {(keyof AtlasOptions)[]} */ (Object.keys(q))) if (!(k in was)) delete /** @type {Partial<AtlasOptions>} */ (o)[k]; shells = wasShells; first = wasFirst; throw e; }
    if (next) endRemoved(use());
    if (next) { const old = engine; engine = next; old.close(next); kinds = createKinds(engine.registry.kinds); slices = engine.slices; before = own(); publicCommands = null; }
    const layouts = [...Object.values(layoutsOf()), ...lensesOf().values()], others = layouts.length !== wasLayouts.length || layouts.some((l, i) => l !== wasLayouts[i]);
    const drop = has('data') || others ? { tree, things } : null;
    if (drop) {
      watches();
      ({ source, things, all, tree } = read());
      tree.keep(drop.tree);
      watches = all.watch(news);
      rebindData();
    }
    // what is of another plug-in now is made anew, with what it kept. The views stand on the things
    for (const f of [...stage.frames.values()]) {
      if (f.view !== null ? drop && f.view !== 'bar' || next && f.view.includes(':') : next && f.thing && (openOf(f.thing) !== opens.get(f) || !openOf(f.thing) && f.owner !== '')) stage.anew(f, true);
    }
    if (next) beginAdded(use());
    drop?.tree.close();
    drop?.things.close();
    if (drop) news();
    if ('address' in q) { unfollow(); written = ''; unfollow = follows(); }
    if ('shell' in q && own().shell !== first || !shells[own().shell]) engine.inner('shell.use', { name: first });
    // (an option is what is so until a person says otherwise, and here it is said anew)
    if ('type' in q) engine.inner('setting.set', { name: 'type', value: o.type ?? 1 });
    for (const [name, value] of Object.entries(q.settings || {})) engine.inner('setting.set', { name, value });
    stage.renew();
    if (next || has(...LOOKS)) { dressed(); return; }
    for (const f of stage.frames.values()) if (f.view !== null) f.body?.renew?.();
    paint();
  }

  /** what stands on the map, in px of this element @returns {import('../../../../../types/shell.js').Placed[]} */
  function shown() {
    const m = mapOf();
    if (!m) return [];
    const a = el.getBoundingClientRect(), b = m.el.getBoundingClientRect();
    return m.scene.shown.flatMap(s => { const thing = all.thing(s.id); return thing ? [Object.freeze({ thing, x: s.x + b.x - a.x, y: s.y + b.y - a.y, w: s.w, h: s.h, depth: s.depth })] : []; });
  }
  /** Why a thing looks as it does: types/fault.d.ts. Of the rules that fit, each has what no later one set again
   * @param {string} id @returns {import('../../../../../types/fault.js').Inspection | null} */
  function inspect(id) {
    const t = all.thing(id);
    if (!t) return null;
    const s = own(), m = mapOf(), at = m?.scene.of(id), k = kinds.of(t);
    const isOpen = s.open.some(p => p.id === id), depth = at?.depth ?? wayTo(id).length - 1;
    const found = m?.model.found;
    const state = /** @type {import('../../../../../types/theme.js').RuleState[]} */ (Object.entries({ chosen: s.chosen === id, open: isOpen || !!at?.near, lit: !!found?.has(id),
      live: !!m?.model.heat.get(id) }).flatMap(([n, on]) => on ? [n] : []));
    // (as the map sees it, so that a rule fits here exactly when it fits there)
    const thing = { kind: k.id, sort: sortOf(k.id, !!t.count), color: k.id ? k.kind.color || '' : nothing(), depth,
      open: at?.near ? 1 : 0, layer: layerOf(t), heat: m?.model.heat.get(id) || 0,
      state: state.reduce((bits, n) => n === 'open' ? bits : bits | STATE[n], 0),
      of: (/** @type {string} */ f) => fieldOf(t, f) };
    const row = look.row(thing), moved = look.moves(k.id, thing.sort, depth), opened = thing.open === 1;
    const why = look.why(thing).flatMap(i => look.said[i] ?? []), fill = opened ? row.paper : row.now;
    const last = new Map(why.flatMap(r => Object.keys(r.rule.set).map(n => [n, r])));
    const words = /** @type {const} */ ([['ink', opened ? row.pageInk : row.ink], ['soft', opened ? row.pageNote : row.note]]).map(([name, ink]) => ({
      ink: name, on: fill, ratio: Math.round(ratio(ink, fill) * 100) / 100,
      moved: name === 'ink' && ink !== look.colors.ink && ink !== look.colors.on.kind }));
    return Object.freeze(/** @type {import('../../../../../types/fault.js').Inspection} */ ({ id, kind: k.id, from: { plugin: k.owner, by: k.by }, depth, state,
      level: isOpen ? 'open' : (at && mapView()?.level?.(id)) || 'name',
      look: { fill, edge: opened ? row.rim : row.edge, ink: opened ? row.pageInk : row.ink,
        edgeWidth: opened ? row.rimWidth : row.edgeWidth, corner: opened ? row.cornerOpen : row.corner,
        rule: row.lineWidth ? 'top' : 'none', ruleWidth: row.lineWidth,
        sign: moved.sign !== undefined ? moved.sign : k.kind.sign ? k.id : null,
        opensAt: Math.round(moved.opens * look.open.at), layout: moved.layout ?? null },
      rules: why.map(r => ({ ...r, set: Object.keys(r.rule.set).filter(n => last.get(n) === r) })),
      words, faults: [...look.faults, ...engine.faults.filter(f => f.thing === id)] }));
  }

  /** @type {ReadonlyMap<string, import('../../../../../types/command.js').AnyCommand> | null} */ let publicCommands = null;
  function commandsMap() {
    if (publicCommands) return publicCommands;
    const raw = new Map([...engine.registry.commands].map(([k, e]) => [k, Object.freeze({ ...e.command, keys: o.shortcuts === false ? [] : e.keys })]));
    return (publicCommands = new Proxy(raw, {
      get(t, k) {
        if (k === 'set' || k === 'delete' || k === 'clear') return () => { throw TypeError('atlas.commands is read-only'); };
        const v = /** @type {unknown} */ (Reflect.get(t, k, t));
        return typeof v === 'function' ? v.bind(t) : v;
      },
    }));
  }

  /** @type {(() => void) | null} */ let settleAsk = null;
  /** as in types/atlas.d.ts @type {ReturnType<typeof createApp>} */
  const api = {
    run, can: (c, a) => engine.can(c, a), update, shown, inspect, ready,
    toSVG: () => svg(marksOf(...seen()), el.clientWidth, el.clientHeight, {
      look: { paints: look.names, type: look.type }, say: wayTo(placeOf(own()).id || source.root).map(t => t.name).join(', '),
    }),
    picture(id, w, h) {
      const thing = all.thing(id);
      if (!thing || !(w > 0 && h > 0)) return '';
      const { id: name, kind, owner } = kinds.of(thing), draw = kind.draw || {}, how = draw.glance || draw.face || draw.page;
      if (!how) return '';
      type1 ||= measurer(look.type);
      const paint = (/** @type {string} */ c, /** @type {boolean | undefined} */ word) =>
        look.paintOn(look.names[owner + ':' + c] ? owner + ':' + c : c, look.colorOf(name, kind.color), look.colorOf(name, kind.color), !!word);
      const d = drawing(how, thing, w, h, { measure: type1.measure, look: { type: look.type }, budget: BUDGET.page, sign: (/** @type {string} */ q) => signOf(q, owner), paint });
      return svg(d.marks, w, h, { look: { paints: look.names, type: look.type }, say: thing.name, id: id + ++drawn });
    },
    toText: (cols, rows) => letters(...seen(), Math.max(1, cols | 0), Math.max(1, rows | 0)),
    async go(id, q = {}) {
      afar = q.afar ? id : '';
      if (shut || !await find(id) || shut) return false;
      const was = instant;
      if (q.now || q.afar) { instant = true; immediate = id; }
      try { return run(q.open ? 'place.open' : 'choose', { id }).ok; }
      finally { instant = was; immediate = ''; }
    },
    ask: q => new Promise((done, fail) => {
      const id = ++holds, r = engine.inner('ask', { id, ...q });
      if (!r.ok) { fail(Error(r.why)); return; }
      const stop = engine.on(e => {
        if (e.command === 'ask.answer') {
          stop();
          settleAsk = null;
          const answer = isNamed(e.args) ? e.args['answer'] : undefined;
          done(typeof answer === 'string' ? answer : q.safe);
        }
      });
      settleAsk = () => { stop(); settleAsk = null; done(q.safe); };
    }),
    menu(e, items) { over.menu(e, e.getAttribute('aria-label') || e.textContent || words('more'), items.flatMap(q => { const c = entry(q.command); return c ? [row(c, q.args, q.name)] : []; })); },
    thing: id => all.thing(id), data, get keys() { return bindings(); },
    get commands() { return commandsMap(); }, get history() { return engine.history; }, get log() { return engine.log; }, get faults() { return engine.faults; },
    get state() { const s = own(), { '': _, map: _m, ...plugins } = engine.slices; return { chosen: s.chosen, front: s.front, open: s.open, asked: s.asked, settings: s.settings, look: /** @type {import('../../../../../types/shell.js').State['look']} */ (s.look), plugins }; },
    get place() { return placeOf(own()); }, get chosen() { return own().chosen; }, get shell() { return shellState(); },
    address: addressNow,
    async goTo(a) {
      if (shut) return false;
      const p = Address.read(a);
      if (!p) return false;
      if (p.id && !await find(p.id) || shut) return false;
      if (p.with.length) await Promise.all(p.with.map(w => find(w)));
      if (shut) return false;
      setTo(p);
      return !own().asked;
    },
    on(type, f) { const l = hears.get(type) || /** @type {Set<(e: never) => void>} */ (new Set()); hears.set(type, l); l.add(f); return () => { l.delete(f); }; },
    destroy() {
      if (shut) return;
      shut = true;
      settleAsk?.();
      if (isReady) { isReady(); isReady = null; }
      clearTimeout(quiet);
      clearTimeout(later);
      for (const f of stops1) f();
      leaves(false);
      removeEventListener('keydown', key);
      unfollow();
      touch.removeEventListener('change', again1);
      bright.removeEventListener('change', other);
      strong.removeEventListener('change', other);
      sized.disconnect();
      over.close();
      pinch.close();
      stage.close();
      begins();
      for (const s of [...liveSubs]) { try { s.stop(); } catch {} }
      liveSubs.clear();
      engine.close();
      tree.close();
      things.close();
      for (const e of [enter, root, live, leave]) e.remove();
      if (had.class === null) el.removeAttribute('class'); else el.className = had.class;
      bare();
      hears.clear();
      came.clear();
      held.clear();
      if (had.big === null) el.removeAttribute('data-big'); else el.setAttribute('data-big', had.big);
      if (had.type) el.style.setProperty('--za-type', had.type); else el.style.removeProperty('--za-type');
      if (!had.style && !el.getAttribute('style')) el.removeAttribute('style');
    },
    /** for tests and the demo: the frames, and where they are now */ stage, laid: () => laid,
  };

  // ---- the first picture
  const a0 = o.address ? Address.read(web().read()) : null;
  if (a0 && (a0.id || a0.with.length || Object.keys(a0.set).length)) setTo(a0);
  else if (o.open?.length) setTo({ id: /** @type {string} */ (o.open.at(-1)), open: true, with: o.open.slice(0, -1) });
  before = own();
  paint();
  begins();

  return api;
}
/** the getters stay getters @template {object} A @template {object} B @param {A} a @param {B} b @returns {A & B} */
function withGetters(a, b) { return /** @type {A & B} */ (Object.defineProperties(b, Object.getOwnPropertyDescriptors(a))); }
export { createApp, defaults, known, OPTIONS };
