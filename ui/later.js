// THE SCRIPTS THAT WAIT. The page runs what a song needs; every other file of it is run the first time something in it is used.
// ui/later-index.js (tools/later.mjs writes it) says which wait, and what each would put where: its globals, the members it adds
// to others' objects, its commands. Until a file has run, a stand-in is in each of those places. It can be kept, passed on and
// asked whether it is there. The first time it is called or looked into, the file is run, there and then, and the real thing
// answers. So whoever uses it need not know.
//   S88Later.open(o)       puts the stand-ins in. o: { run(file) } where scripts are run some other way (node); { files } for these only
//   S88Later.list(man, l)  every script in its order     waits(file) whether it is one of those that wait
//   S88Later.ran(file)     whether it has run (a listener with nothing to do until then asks this)     need(file) runs it
//   S88Later.gently(files) runs these one at a time, with room between them
//   S88Later.fetch()       the files' text brought in and kept, so that they run with no network and no wait
//   S88Later.commands(o)   for the registry (os/core/commands.js): the commands of the files that wait
//   S88Later.told          fn(file, names) after each has run     log: what ran, when, how long, and what asked for it
//   S88Later.sure()        asked before something of the site's is run late (a script, a worker): throws when the site has another release
//   S88Later.same()        whether it has this page's     newer() it has not: the page says so (onNewer), and this is the error to throw
//   S88Later.place(line)   the file and line of a line of a script the page ran itself, where the browser gives it no name (ui/faults.js)
(function (root) {
'use strict';
/** keeps: what it puts in a list by name (S88LabStore, S88Hosts), found by bring */
/** @typedef {{ keeps?: Record<string, string[]>, hash?: string, file: string, lines: number, names: Record<string, string>, with?: string[], needs?: string[], about?: number, commands?: [string, string, number, any][] }} Part */
/** @typedef {{ shapes: string[], order: string[], files: Part[], late?: [string, string][], near?: string[], next?: string[], pack?: { file: string, size: number, at: Record<string, [number, number, string]> } }} Index */
const I = /** @type {Index | undefined} */ (root.S88LaterIndex), doc = root.document;
let all = I ? I.files : [], parts = new Map(all.map(p => [p.file, p])); const state = /** @type {Map<string, 'runs' | 'ran'>} */ (new Map());
const log = /** @type {{ file: string, at: number, ms: number, by: string }[]} */ ([]), told = /** @type {((file: string, names: string[]) => void)[]} */ ([]);
const now = () => (root.performance ? root.performance.now() : 0);
const here = doc ? (doc.currentScript?.src || root.location.href).replace(/[?#].*/, '').replace(/[^/]*$/, '') : '', tag = doc && /\?.*/.exec(doc.currentScript?.src || '')?.[0] || '';

// ======================================================================= the text of a file, and running it
let run = /** @type {((file: string) => void) | null} */ (null), text = /** @type {Uint8Array | null} */ (null), coming = /** @type {Promise<void> | null} */ (null);
const own = /** @type {Map<string, string>} */ (new Map()), NEAR = 's88_near';
/** a part that did not come: whoever asked says so in plain words, and it may be asked for again */
const missing = (/** @type {string} */ file, /** @type {any} */ why) => Object.assign(new Error(file + ' did not come' + (why ? ': ' + why : '')), { part: file });
// AN OPEN PAGE IS OF ONE RELEASE. The index says what each text was when it was written, and a text that is another is not run: a new
// release has come to the site since. A page served from ui/ while somebody works on it is told from that by the index that is there now:
// if that one has not the text either, a file was only edited, and it runs
/** what a text is, in a few letters (two sums of 32 bits) @param {string} s */
const hash = s => {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; ++i) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ a >>> 16, 2246822507) ^ Math.imul(b ^ b >>> 13, 3266489909); b = Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
};
const build = doc?.documentElement?.dataset?.build || 'dev', built = build !== 'dev', edited = /** @type {Set<string>} */ (new Set());
/** the text that FILE has on the site now, all at once (null: it did not come) */
const nowAt = (/** @type {string} */ file) => { const r = new XMLHttpRequest(); r.open('GET', here + file, false); try { r.send(); } catch (e) { return null; } return r.status && (r.status < 200 || r.status > 299) ? null : r.responseText; };
/** what an index says that each file is */
const rows = (/** @type {string} */ t) => new Map([...t.matchAll(/^(?:\{"file":|\[)"([^"]+)",(?:.*?"hash":)?"(\w+)"/gm)].map(m => [m[1], m[2]]));
/** JS, if it is the text that the index means by FILE */
const fits = (/** @type {string} */ file, /** @type {string} */ js, want = parts.get(file)?.hash) => {
  const is = want && hash(js); if (is === want || !want) return js;
  if (built || rows(nowAt('later-index.js') || '').get(file) === is) throw Later.newer(file);
  if (!edited.has(file)) { edited.add(file); root.console?.info(file + ' is not as ui/later-index.js has it: node tools/later.mjs'); }
  return js;
};
let asking = /** @type {Promise<boolean> | null} */ (null);
/** the page that a room is in has them already */
const above = () => { try { return root.parent !== root && root.parent.S88Later || null; } catch (e) { return null; } };
const read = (/** @type {string} */ file) => {
  const at = I?.pack?.at[file], whole = Later.text(file); if (whole != null) return fits(file, whole, at && text ? at[2] : undefined);
  const theirs = above()?.text(file); if (theirs != null && (!built || !at || hash(theirs) === at[2])) return theirs;
  const r = new XMLHttpRequest(); r.open('GET', here + file + tag, false); try { r.send(); } catch (e) { throw missing(file, 'no connection'); }
  if (r.status && (r.status < 200 || r.status > 299) || !r.responseText) throw missing(file, r.status); return fits(file, r.responseText);
};
const bring = async () => {
  if (!I || run || above()) return;
  if (I.pack) { if (text) return; const r = await root.fetch(here + I.pack.file + tag); if (!r.ok) throw missing(I.pack.file, r.status); const all = new Uint8Array(await (root.S88Loading?.start.count(I.pack.file, r) || r).arrayBuffer()); root.S88Loading?.start.done(I.pack.file); if (all.length !== I.pack.size) throw missing(I.pack.file, 'it is of another version'); text = all; return; }
  // (file by file, as they are written, they are asked for one at a time as each is used. With no network they would not come, so a page that can be used so has them)
  if (!root.navigator?.serviceWorker?.controller) return;
  for (const p of all) if (!own.has(p.file) && !state.has(p.file)) { const r = await root.fetch(here + p.file + tag); if (r.ok) own.set(p.file, await r.text()); }
};
// (a script written into the page is run before the next line. Its name is given at its end; a browser that does not take one
// there tells a fault in it by the page's name and the script's own line, so each is given lines of its own: place)
let named = /** @type {boolean | null} */ (null), lines = 1000, done = ''; const places = /** @type {[number, string][]} */ ([]);
const write = (/** @type {string} */ js, /** @type {string} */ name) => { const s = doc.createElement('script'); s.textContent = js + '\n//# sourceURL=' + here + name; doc.head.append(s); s.remove(); };
const evaluate = (/** @type {string} */ file, /** @type {string | undefined} */ js) => {
  if (run || js == null) { run?.(file); return; }
  if (named == null) { named = false; Later.probe = (/** @type {string} */ stack) => { named = /later-probe/.test(stack); }; write('S88Later.probe(new Error().stack)', 'later-probe.js'); }
  let pad = ''; if (!named) { places.push([lines, file]); pad = '\n'.repeat(lines); lines += js.split('\n').length + 1; }
  done = ''; write(pad + js + '\n;S88Later.did(' + JSON.stringify(file) + ')', file);
  if (done !== file) throw new Error(file + ' did not run');
};

// ======================================================================= what stands in for a file's things
const from = new WeakMap(); // (a stand-in, and how to have the real thing)
/** @param {string} kind @param {() => any} real */
const standIn = (kind, real) => {
  const target = kind === 'f' ? function () {}.bind(null) : kind === 'a' ? [] : {}, on = (/** @type {any} */ v) => v; // (its kind, for typeof, new and Array.isArray)
  const p = new Proxy(target, {
    get: (_, k) => real()[k], set: (_, k, v) => { real()[k] = v; return true; }, has: (_, k) => k in real(), deleteProperty: (_, k) => delete real()[k],
    ownKeys: () => { const l = Reflect.ownKeys(real()); return kind === 'a' ? [...new Set([...l, 'length'])] : l; },
    getOwnPropertyDescriptor: (_, k) => { const d = Reflect.getOwnPropertyDescriptor(real(), k); return d && (kind === 'a' && k === 'length' ? { ...d, value: d.value } : { ...d, configurable: true }); },
    defineProperty: (_, k, d) => Reflect.defineProperty(real(), k, { ...d, configurable: true }), getPrototypeOf: () => Object.getPrototypeOf(real()),
    apply: (_, self, args) => Reflect.apply(real(), on(self), args), construct: (_, args, nu) => Reflect.construct(real(), args, nu === p ? real() : nu),
  });
  from.set(p, real); return p;
};
/** NAMES put on OWNER: 'S88Foo' on the page, 'bar' on what S88App is, or will be. A tree of names, since a thing may be made late */
/** @typedef {{ file?: string, kind?: string, more: Map<string, Node> }} Node */
const tree = /** @type {Map<string, Node>} */ (new Map());
const node = (/** @type {string} */ path) => { let at = tree, n = /** @type {Node | undefined} */ (undefined); for (const k of path.split('.')) { n = at.get(k); if (!n) at.set(k, n = { more: new Map() }); at = n.more; } return /** @type {Node} */ (n); };
const able = (/** @type {any} */ v) => v && (typeof v === 'object' || typeof v === 'function') && !from.has(v);
/** what K of OWNER is until the file has run @param {any} owner @param {string} k @param {Node} n @param {string} path */
const put = (owner, k, n, path) => {
  const had = Object.getOwnPropertyDescriptor(owner, k);
  if (had && 'value' in had) { if (able(had.value)) dress(had.value, n.more, path); if (had.value !== undefined || !n.file) return; }
  if (had && !had.configurable) return;
  let real = /** @type {any} */ (undefined), is = false, stand = /** @type {any} */ (null);
  const set = (/** @type {any} */ v) => { if (v === stand && v) return; Object.defineProperty(owner, k, { value: v, writable: true, enumerable: true, configurable: true }); if (!is && v !== undefined) { real = v; is = true; } if (able(v)) dress(v, n.more, path); };
  /** the file has made it with a getter of its own: it is read and written by that, each time */
  const theirs = () => { const g = /** @type {any} */ (Object.getOwnPropertyDescriptor(owner, k)?.get); return !!g && !g.later; };
  const file = n.file, whole = () => { if (!is) need(/** @type {string} */ (file), path); if (!is) { const d = Object.getOwnPropertyDescriptor(owner, k); if (d && 'value' in d) { real = d.value; is = true; } else if (theirs()) return owner[k]; else throw new Error(file + ' has no ' + path); } return real; };
  const get = () => { if (is) return real; if (!file || state.get(file) === 'runs') return undefined; if (n.kind === 'p' || state.get(file) === 'ran') return whole(); return stand || (stand = standIn(/** @type {string} */ (n.kind), whole)); };
  /** @type {any} */ (get).later = true;
  Object.defineProperty(owner, k, { configurable: true, enumerable: true, get, set: v => { if (file && !state.has(file) && from.get(v) !== whole) need(file, path + ' is set'); if (theirs()) owner[k] = v; else set(v); } });
};
const dress = (/** @type {any} */ owner, /** @type {Map<string, Node>} */ more, /** @type {string} */ path) => { for (const [k, n] of more) put(owner, k, n, path ? path + '.' + k : k); };

// ======================================================================= running one
let deep = 0, said = -1e9;
/** in words, once for one press */
const say = () => { if (now() - said < 1500) return; said = now(); try { root.S88Host.say(root.S88L10n.t('fault-part')); } catch (e) { /* (there is nothing to say it with yet) */ } };
const need = (/** @type {string} */ file, by = '') => {
  const p = parts.get(file); if (!p || state.has(file)) return;
  const all = (p.with || [file]).filter(f => !state.has(f)), t = now();
  for (const f of all) state.set(f, 'runs');
  // (all of them are here, and of this release, before the first is run)
  const js = /** @type {Map<string, string>} */ (new Map());
  ++deep; try {
    if (!run) for (const f of all) js.set(f, read(f));
    for (const f of all) { const t1 = now(); evaluate(f, js.get(f)); state.set(f, 'ran'); own.delete(f); log.push({ file: f, at: Math.round(t1), ms: Math.round((now() - t1) * 10) / 10, by: Later.trace ? by + ' ' + String(new Error().stack).split('\n').filter(l => /:\d+/.test(l) && !/later\.js/.test(l)).slice(0, 3).map(l => l.trim().replace(/https?:\/\/[^/]*\/|\?[^:]*|\/.*\/ui\//g, '')).join(' < ') : by }); }
  } catch (e) { for (const g of all) if (state.get(g) === 'runs') state.delete(g); if (/** @type {any} */ (e).part && !/** @type {any} */ (e).newer) say(); throw e; } finally { --deep; }
  for (const f of all) for (const tell of told) tell(f, Object.keys(/** @type {Part} */ (parts.get(f)).names));
};

// ======================================================================= the commands of the files that wait
const FN = /^:/;
/** put: (spec) => the registry has it; get: (id) => it */
const commands = (/** @type {{ put(spec: any): void, get(id: string): any }} */ o) => {
  if (!I) return null;
  const file = /** @type {Map<string, string>} */ (new Map()), rank = /** @type {Map<string, number>} */ (new Map()), needs = /** @type {Map<string, string>} */ (new Map());
  const shapes = I.shapes.map(s => s.split(' ').filter(Boolean));
  for (const l of I.order) for (const id of parts.has(l) ? (/** @type {Part} */ (parts.get(l)).commands || []).map(c => c[0]) : l.split(' ')) rank.set(id, rank.size);
  for (const p of all) {
    for (const n of p.needs || []) needs.set(n, p.file);
    for (const [id, scope, shape, words] of p.commands || []) {
      if (state.has(p.file)) continue;
      const real = () => { need(p.file, id); const c = o.get(id); if (c === spec) throw new Error(p.file + ' has no command ' + id); return c; }, spec = /** @type {any} */ ({ id, scope });
      for (const k in words) spec[k] = words[k];
      for (const k of shapes[shape]) if (FN.test(k)) { const n = k.slice(1); spec[n] = (/** @type {any[]} */ ...a) => real()[n](...a); } else Object.defineProperty(spec, k, { enumerable: true, configurable: true, get: () => real()[k] });
      file.set(id, p.file); o.put(spec);
    }
  }
  return {
    /** the command as it is, its file run */ whole: (/** @type {any} */ c) => { const f = c && file.get(c.id); if (!f) return c; need(f, c.id); return o.get(c.id); },
    waits: (/** @type {string} */ id) => { const f = file.get(id); return !!f && state.get(f) !== 'ran'; }, rank: (/** @type {string} */ id) => rank.get(id) ?? 1e9,
    need: (/** @type {string} */ name) => { const f = needs.get(name); if (f) need(f, 'need ' + name); }, needs: () => { for (const f of new Set(needs.values())) need(f, 'every need'); },
    about: () => { for (const p of all) if (p.about) need(p.file, 'what arguments are'); },
  };
};

/** the file that puts ID in the list called KIND */
const holder = (/** @type {string} */ kind, /** @type {string} */ id) => all.find(p => p.keeps?.[kind]?.includes(id));

const Later = root.S88Later = {
  /** the scripts of the packages (ui/os/packages.json) and then MORE, in their order, by their paths */
  list: (/** @type {{ packages: any[] }} */ man, /** @type {string[]} */ more = []) => man.packages.filter(p => !p.bootstrap && !p.lazy).flatMap(p => p.files.map((/** @type {string} */ f) => new URL('os/' + p.dir + '/' + f, 'x:/').pathname.replace(/^\/+/, ''))).concat(more),
  knows: (/** @type {string} */ kind, /** @type {string} */ id) => !!holder(kind, id), bring: (/** @type {string} */ kind, /** @type {string} */ id) => { const p = holder(kind, id); if (p) need(p.file, kind + ' ' + id); },
  brings: (/** @type {string} */ kind) => { for (const p of all) if (p.keeps?.[kind]) need(p.file, 'all the ' + kind); },
  /** say in the log what asked, by its line */ trace: false,
  open: (/** @type {{ run?: (file: string) => void, files?: string[] }} */ o = {}) => {
    if (!I) return; run = o.run || null; if (!run && doc) above()?.joins?.(build);
    if (o.files) { all = all.filter(p => o.files?.includes(p.file)); parts = new Map(all.map(p => [p.file, p])); }
    for (const p of all) for (const [name, kind] of Object.entries(p.names)) Object.assign(node(name), { file: p.file, kind });
    if (o.files) for (const k of tree.keys()) if (Object.hasOwn(root, k) && tree.get(k)?.file) delete root[k]; // (a room has the page's by that name)
    dress(root, tree, '');
  },
  ran: (/** @type {string} */ file) => !parts.has(file) || state.get(file) === 'ran', need, commands, told, log,
  waits: (/** @type {string} */ file) => parts.has(file), did: (/** @type {string} */ file) => { done = file; }, probe: (/** @type {string} */ _s) => {},
  /** files that something slow is about to use, run one at a time with room between them for a hand @param {string[]} files */
  gently: async files => { for (const f of files) if (!Later.ran(f)) { await new Promise(r => setTimeout(r)); need(f, 'gently'); } },
  /** the texts that the start is about to use are asked for now, all together: those of the last start here, or OTHERS. One that has not
   *  come when it is used is read then @param {string[]} [others] */
  near: (others = []) => {
    let l = others; try { l = JSON.parse(root.localStorage.getItem(NEAR) || '') || others; } catch (e) { /* (a first visit) */ }
    for (const f of l) if (parts.has(f) && !state.has(f)) root.fetch(here + f + tag).then(r => r.ok ? r.text() : null).then(t => { if (t && !state.has(f)) own.set(f, t); }, () => {});
  },
  /** the song is on screen: the text of what waits is brought in when the page has nothing to do. Resolves then, or when it did not come */
  soon: () => new Promise(come => {
    try { root.localStorage.setItem(NEAR, JSON.stringify(log.map(x => x.file).slice(0, 60))); } catch (e) { /* (it is not kept) */ }
    Later.guard(root);
    const idle = (/** @type {() => void} */ go) => (root.requestIdleCallback || root.setTimeout)(go, root.requestIdleCallback ? { timeout: 6000 } : 250);
    idle(async () => {
      try { await Later.fetch(); } catch (e) { if (await Later.same()) root.S88Faults?.warn('the parts of the page that wait', e); return; } finally { come(null); }
      // then those that the first touch of a sound, a note or a fader is sure to use, one at a time
      for (const f of I?.next || []) if (!Later.ran(f)) { await new Promise(r => idle(() => r(null))); try { need(f, 'next'); } catch (e) { return; } }
    });
  }),
  /** a page kept on this computer, or in an app, has them here: they are read before the song is opened, as a file asked for in
   *  the middle of something comes from the network alone. Elsewhere there is nothing to wait for */
  kept: async () => { if (I?.pack && (root.navigator?.serviceWorker?.controller || root.__S88_APP__ || !/^http/.test(root.location.protocol))) await Later.fetch().catch(() => {}); },
  text: (/** @type {string} */ file) => { const at = I?.pack?.at[file]; return at && text ? new TextDecoder().decode(text.subarray(at[0], at[0] + at[1])) : own.get(file) ?? null; },
  hash, /** there is another release on the site */ old: false, /** what the page does about it @type {null | (() => void)} */ onNewer: null,
  newer: (what = '') => {
    const up = above(); if (up?.newer) return up.newer(what);
    Later.old = true; Later.onNewer?.();
    return Object.assign(new Error(root.S88L10n?.t('app-a-newer-one-is-ready') || 'A newer version is ready'), { part: what || 'the page', newer: true });
  },
  // (asked after a thing has come, it tells of that thing: a site only goes forward. Those that come together are asked for once. The
  // built site says which release it is in build.txt; ui/ has the index, which stays as it is while a file is only edited)
  same: () => {
    const up = above(); if (up?.same) return up.same();
    if (!I || run || root.__S88_APP__ || !/^http/.test(root.location?.protocol || '')) return Promise.resolve(true);
    if (Later.old) return Promise.resolve(false);
    return asking ||= new Promise(r => setTimeout(r, 5)).then(() => { asking = null; return root.fetch(here + (built ? 'build.txt' : 'later-index.js'), { cache: 'no-store' }); }).then(r => r.ok ? r.text() : '').then(t => {
      const of = built ? /^[0-9a-f]{16}$/m.exec(t)?.[0] : [...rows(t).values()].join(), is = !of || of === (built ? build : [...(I.late || []).map(l => l[1]), ...I.files.map(p => p.hash)].join());
      if (!is) Later.newer(); return is;
    }).catch(() => true);
  },
  sure: async () => { if (!await Later.same()) throw Later.newer(); },
  /** a page in a frame of this one, a room or the page of the scripts, says which release it is of: another's does not go on */
  joins: async (/** @type {string | undefined} */ of) => { if (built ? of !== build : !await Later.same()) throw Later.newer(); },
  /** what the program of a page asks for late, a script of a language or of the engine, is of this release or is not had @param {any} w */
  guard: w => {
    if (!built || !I || run || root.__S88_APP__) return;
    const get = w.fetch.bind(w), sound = w.AudioWorklet?.prototype, add = sound?.addModule;
    w.fetch = async (/** @type {any} */ what, /** @type {any} */ how) => { const r = await get(what, how); if (/\.spl(\?|$)/.test(r.url)) await Later.sure(); return r; }; // (what a pack of this release has has no address)
    if (add) sound.addModule = async function (/** @type {any[]} */ ...a) { await Later.sure(); return add.apply(this, a); };
  },
  fetch: () => coming || (coming = bring().catch(e => { coming = null; throw e; })),
  place: (/** @type {number} */ line) => { for (let i = places.length; i--;) if (line > places[i][0]) return { file: places[i][1], line: line - places[i][0] }; return null; },
};
if (typeof module !== 'undefined' && module.exports) module.exports = Later;
})(typeof window !== 'undefined' ? window : globalThis);
