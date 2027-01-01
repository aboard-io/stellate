// WHAT IS SAID WHEN SOMETHING GOES WRONG (docs/FAULTS.md). It is loaded before every other script, in each page, room, worker and
// audio worklet, and does nothing until there is a fault. Then one block goes to the console, and never a flood:
//   STELLATE  fault in Stoats (room lab:stoats)
//   TypeError: undefined is not an object (evaluating 'data.len')
//   at draw, ui/stoats-stage.js:143:58
//   from draw, ui/stoats.js:233:11; tick, ui/stoats.js:241:120
//   while: transport.play, 2.1 s before; playing    address #lab:stoats/in    build 109 a1b2c3d    Safari 27
// What it says has no contents of a song, no names of a person's own, no keys and no address but the part after the #.
//   S88Faults.error(what, e)   something did not work: said in the same form. what: a few words, or leave it out
//   S88Faults.warn(what, e)    it goes on without something
//   S88Faults.run(f, ...a)     one part of what is drawn each frame: a fault in it does not stop the others
//   S88Faults.did(id)          a command was run     S88Faults.command(e, id, args)   it threw
//   S88Faults.list, text()     the last ones, for a comment (ui/feedback.js) and for faults.copy
// Defines S88Faults. (root.S88Faults || console).warn(what, e) works in either.
(function (root) {
'use strict';
if (root.S88Faults) return;
// The host supplies context only when it has a document to protect.
/** @type {Parameters<S88FaultsApi['use']>[0] | undefined} */
let context;
const doc = root.document, con = root.console, here = doc?.currentScript?.src || root.location?.href || '';
const worker = !doc && typeof root.importScripts === 'function', worklet = typeof root.registerProcessor === 'function';
const MOST = 10, KINDS = 60, FRAMES = 5, KEPT = 's88.faults', WAIT = 3000, LATE = 10000;
/** the folder that the program is in: every file of it is called by its name from there */
const base = here.replace(/[?#].*/, '').replace(/[^/]*$/, '');
/** nothing here may make a fault of its own @template T @param {() => T} f @param {any} [or] @returns {T} */
const safe = (f, or) => { try { return f(); } catch { return or; } };

// ======================================================================= what was thrown, as plain data
const isError = e => !!e && typeof e === 'object' && ('stack' in e || 'message' in e);
/** what was said to be wrong. A thing that is no error is only named by its kind: it may be a part of the song */
function said(e) {
  if (isError(e)) return (e.name && e.name !== 'Error' ? e.name + ': ' : '') + (e.message || 'no message');
  return typeof e === 'string' ? e : e == null ? 'no reason was given' : 'no error, but ' + Object.prototype.toString.call(e);
}
/** Chrome: "at name (url:1:2)". Safari and Firefox: "name@url:1:2" */
function frames(stack) {
  const out = [];
  for (const line of String(stack || '').split('\n')) {
    const m = /^\s*at (?:(.*?) \()?(?:.*\()?((?:[a-z-]+:|\/)[^()]*?|<anonymous>|native)(?::(\d+))?(?::(\d+))?\)*$/.exec(line)
      || /^\s*([^@\s]*(?: [^@\s]*)?)@(.*?)(?::(\d+))?(?::(\d+))?$/.exec(line);
    if (!m) continue;
    const name = (m[1] || '').replace(/^(async|new) /, '').replace(/ \[as .*/, '').replace(/^.*[./](?=[^./<]+$)/, '').replace(/^<anonymous>$|[/<]+$/g, '');
    if (!base || !m[2].startsWith(base + 'faults.js')) out.push({ name, url: m[2], line: +m[3] || 0, col: +m[4] || 0 });
  }
  return out;
}
/** a url as the file it is, from ui/. '' when it is not ours */
function fileOf(url) {
  if (!base || !String(url).startsWith(base)) return '';
  return decodeURIComponent(url.slice(base.length).replace(/[?#].*/, '')) || 'index.html';
}

// ======================================================================= what may be told
const SHOWN = /(?:reading|property|setting|variable|module|identifier|method|function|token|execute|execute '\w+' on):? ?\(?$/i;
/** the names in the open song, which are nobody else's business @param {any} song @returns {string[]} */
function names(song) {
  const out = new Set(), seen = new Set(), look = [song];
  for (let n = 0; look.length && n < 20000; ++n) {
    const o = look.pop();
    if (!o || typeof o !== 'object' || seen.has(o)) continue;
    seen.add(o);
    for (const k of Object.keys(o)) {
      const v = o[k];
      if (typeof v === 'string') { if (/name|title|text|lyric|word|line|label|author|note|src/i.test(k) && v.trim().length > 2) for (const s of v.split('\n')) if (s.trim().length > 2) out.add(s.trim()); } else if (v && typeof v === 'object') look.push(v);
    }
  }
  return [...out].sort((a, b) => b.length - a.length).slice(0, 2000);
}
/** TEXT with what is private left out @param {any} text @param {number} [most] */
function clean(text, most = 300) {
  let t = String(text ?? '').split('\n').slice(0, 3).join(' ').slice(0, 4000);
  t = t.replace(/\b[a-z][a-z-]*:\/\/[^\s'"`)]+|\b(?:blob|data):[^\s'"`)]+/gi, u => { const f = fileOf(u); return f ? 'ui/' + f : '(an address)'; })
    .replace(/(?:\/(?:Users|home|private|var|Volumes)|[A-Z]:\\)[^\s'"`)]*/g, '(a path)').replace(/[^\s@"'<>]+@[^\s@"'<>]+\.\w+/g, '(an address)')
    .replace(/\b(?:sk|pk|gh[a-z]|AIza|xox[a-z])[-_][\w-]{6,}|(?=[\w+=-]*\d)[\w+=-]{32,}/g, '(…)')
    .replace(/(^|[^\w])(["'`“‘])([^\n]*?)(["'`”’])(?!\w)/g, (all, before, a, inside, b, at, whole) =>
      /evaluating ?$/.test(whole.slice(0, at + before.length)) && !/["`]/.test(inside) || SHOWN.test(whole.slice(0, at + before.length)) && /^[\w$.#[\]:-]{1,60}$|^\W$/.test(inside) || /^(ui\/)?[\w./-]+\.(m?js|json|wasm|css|bin|wav)$/.test(inside) ? all : before + a + '…' + b)
    .replace(/[[{][^[\]{}]{24,}[\]}]?/g, '{…}');
  const song = safe(() => context?.song);
  if (song) for (const n of safe(() => names(song), [])) if (t.includes(n)) t = t.replace(new RegExp('(?<!\\w)' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?!\\w)', 'g'), '…');
  return t.length > most ? t.slice(0, most - 1) + '…' : t;
}
/** where the page is: the part after the #, without a song or a person's own names in it */
function address() {
  const hash = String(root.location?.hash || '');
  if (/^#[sp]=/.test(hash)) return hash.slice(0, 3) + '…';
  const whole = safe(() => decodeURIComponent(hash), hash), cut = whole.replace(/\?.*/, '?…').replace(/(mine:\w+\/).*/, '$1…').replace(/[^/:]+/g, s => /^[\w#@&,.+?…-]+$/.test(s) ? s : '…');
  return clean(cut === whole ? hash : cut, 160) || '#';
}
function browser() {
  const ua = root.navigator?.userAgent || '', v = r => r.exec(ua)?.[1];
  const is = [['Edge', /Edg\/(\d+)/], ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/], ['Chrome', /(?:Chrome|CriOS)\/(\d+)/], ['Safari', /Version\/(\d+(?:\.[1-9]\d*)?)/]].find(([, r]) => v(r));
  return (is ? is[0] + ' ' + v(is[1]) : root.__S88_APP__ ? 'in an app' : 'a browser') + (/iPhone|iPad|Android/.exec(ua)?.[0].replace(/^/, ', ') || '');
}
const build = () => { const d = doc?.documentElement?.dataset || {}; return d.made ? 'build ' + d.made : d.build && d.build !== 'dev' ? 'build ' + d.build.slice(0, 7) : 'not built'; };

// ======================================================================= what was being done
/** the last commands: their names and when, and nothing that they were given @type {[string, number][]} */ const did = [];
/** of the page and all its rooms together, since an error of one is caught in another. told: errors that have been told already (a catch
 *  may tell what a command did, and throw it on). by: what a command let go of, with its name @type {{ told: WeakSet<object>, by: WeakMap<object, { id: string, args: string[] }> }} */
const own = { told: new WeakSet(), by: new WeakMap() };
const marks = () => doc && above()?.marks || own;
const ago = ms => ms < 950 ? '0.' + Math.max(1, Math.round(ms / 100)) + ' s before' : ms < 9950 ? (ms / 1000).toFixed(1) + ' s before' : ms < 90000 ? Math.round(ms / 1000) + ' s before' : Math.round(ms / 60000) + ' min before';
function doing(rec) {
  const last = [...did, ...rec.did || []].filter(d => d[1] <= rec.time + 5).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, t]) => id + ', ' + ago(rec.time - t));
  const on = safe(() => !!(context?.transport?.playing ?? context?.status?.transport?.playing), false);
  return 'while: ' + [...last.length ? last : ['no command yet'], on ? 'playing' : 'not playing'].join('; ');
}

// ======================================================================= a fault, on its way to the page
/** @param {any} e @param {any} [more] */
function tell(e, more = {}) {
  const m = marks(), thing = e && typeof e === 'object';
  if (thing) { if (m.told.has(e)) return true; m.told.add(e); }
  if (thing && e.newer) return true; // (the site has another release, and the page says so itself: ui/later.js)
  const at = frames(isError(e) && e.stack || more.stack), cmd = thing && m.by.get(e) || undefined;
  if (!at.length && more.url) at.push({ name: '', url: more.url, line: more.line || 0, col: more.col || 0 });
  if (at.length && at.every(f => /-extension:/.test(f.url))) return false; // (a browser's extension: none of ours)
  return send({ time: Date.now(), level: 'fault', error: clean(said(e)), ...more, what: more.what ? clean(more.what, 120) : '', at: at.slice(0, 12), cmd, stack: undefined });
}
/** the page over this one that tells what happens in both, or null */
const above = () => { let up = null; for (let w = root; w.parent && w.parent !== w;) { w = w.parent; const F = safe(() => w.S88Faults); if (!F) break; up = F; } return up; };
function send(rec) {
  if (worker) { root.postMessage({ s88fault: rec }); return true; }
  if (worklet) return false;
  const up = doc && above();
  if (up) {
    // (as text: nothing of a room that is about to close stays with the page)
    const room = safe(() => decodeURIComponent(root.location.hash.slice(1)), '');
    return up.take(JSON.stringify({ ...rec, room: rec.room || (/room\.html/.test(root.location.pathname) ? room : ''), did: [...did, ...rec.did || []] }));
  }
  take(rec);
  return true;
}

// ======================================================================= told once, then counted
/** @type {Map<string, any>} */ const all = new Map();
/** @type {any[]} */ let last = [];
let others = 0;
const lost = []; // (files that did not come, and when: who asked for one says so too, and that is the same fault)
function take(from) {
  const rec = typeof from === 'string' ? JSON.parse(from) : from;
  rec.at = (rec.at || []).filter(f => fileOf(f.url) !== 'faults.js'); // (a worklet cannot say which file it is itself)
  const a = rec.at[0] || {};
  const key = [rec.level, rec.error.replace(/\d+/g, '0'), a.url, a.line, a.col].join('|'), had = all.get(key);
  if (had) { ++had.count; had.latest = rec.time; again(had); return true; }
  if (rec.file) lost.push([rec.file, rec.time]);
  else if (lost.some(([f, t]) => rec.time - t < LATE && rec.error.includes(f.split('/').at(-1)))) return true;
  if (all.size >= KINDS) { if (!others++) print('error', 'STELLATE  more faults, of other kinds. They are only counted now: S88Faults.others'); return true; }
  rec.count = 1;
  all.set(key, rec);
  rec.doing = doing(rec); rec.address = address(); rec.open = opened(rec); rec.did = undefined;
  last.push(rec);
  if (last.length > MOST) last.shift();
  rec.told = Promise.race([book(), new Promise(ok => root.setTimeout(ok, WAIT))]).catch(() => null).then(b => {
    rec.text = safe(() => write(rec, b || {})) || `STELLATE  ${rec.level}\n${rec.error}`;
    print(rec.level === 'fault' ? 'error' : 'warn', rec.text);
    keep();
  });
  return true;
}
/** how often it came again: after 5 seconds, then after twice as long each time */
function again(rec) {
  if (rec.timer) return;
  rec.wait = (rec.wait || 2500) * 2;
  rec.timer = root.setTimeout(() => {
    rec.timer = 0;
    print(rec.level === 'fault' ? 'error' : 'warn', `STELLATE  again, ${times(rec.count - 1)}: ${rec.title || rec.level}. ${rec.error}${rec.spot ? '. ' + rec.spot : ''}`);
    keep();
  }, rec.wait);
}
const times = n => n === 1 ? 'once' : n + ' times';
const print = (how, text) => safe(() => con[how](text));
/** they are there after the page is loaded again too, in this tab */
const keep = () => safe(() => root.sessionStorage.setItem(KEPT, JSON.stringify(texts())));
const texts = () => [...before(), ...last.map(r => (r.text || r.error) + (r.count > 1 ? `\nagain, ${times(r.count - 1)}` : ''))].slice(-MOST);
let old = null;
const before = () => old ||= safe(() => JSON.parse(root.sessionStorage.getItem(KEPT)), null) || [];

// ======================================================================= in words
let asked = null;
/** which part each file is, and in a build what each line of its joined files is */
const book = () => asked ||= root.fetch(base + 'faults.json' + (doc?.documentElement?.dataset.build ? '?v=' + doc.documentElement.dataset.build : '')).then(r => r.ok ? r.json() : null).catch(() => { asked = null; return null; });
/** a place in what is running, as the place in ui/ that it was made from */
function place(f, b) {
  let file = fileOf(f.url), line = f.line;
  // (a script that waited until it was used is told of by the page's name in some browsers, by lines of its own: ui/later.js)
  const late = /^[\w-]+\.html$/.test(file) && safe(() => ((file === 'index.html' && root.parent.S88Later) || root.S88Later).place(line));
  if (late) return { name: f.name, file: late.file, line: late.line, col: f.col };
  const rows = b.lines?.[file];
  if (rows && line) { const row = rows.filter(r => r[0] <= line).at(-1); if (row) { file = row[1]; line += row[2] - row[0]; } }
  return { name: f.name, file, line, col: f.col };
}
const spotOf = p => [p.name, p.file ? 'ui/' + p.file + (p.line ? ':' + p.line + (p.col ? ':' + p.col : '') : '') : ''].filter(Boolean).join(', ');
/** the room that is open, and its name */
function opened(rec) {
  const id = clean(rec.room || safe(() => root.S88Faults.roomId?.()) || '', 80);
  return id ? { id, name: safe(() => doc.querySelector('.room')?.getAttribute('aria-label')) || '' } : null;
}
function partOf(rec, at, b) {
  if (rec.part) return rec.part;
  const shared = f => (b.shared || []).some(r => new RegExp(r).test(f)), ours = at.map(p => p.file).filter(Boolean);
  const own = ours.find(f => !shared(f) && !/\.html$/.test(f)), called = f => (b.parts || []).find(([r]) => new RegExp(r).test(f))?.[1] || 'the page';
  if (own) return called(own);
  // (a room's own files are drawn with shared ones: then the room is the part)
  return rec.room && rec.open?.name || (rec.file ? called(rec.file) : ours.length ? called(ours[0]) : rec.cmd ? 'the song\'s commands' : 'the page');
}
function write(rec, b) {
  const at = rec.at.map(f => place(f, b)), known = at.filter(p => p.file), first = known.length ? at.indexOf(known[0]) : -1;
  const part = partOf(rec, at, b), id = rec.open?.id;
  rec.spot = first < 0 ? '' : 'at ' + spotOf(at[first]);
  rec.title = `${rec.level} in ${part}${rec.where ? ` (${rec.where})` : ''}${id ? ` (room ${id})` : ''}`;
  // (what it stands on: the name alone of what the browser has itself, such as forEach)
  const under = at.slice(first + 1).filter(p => p.file || /^\w+$/.test(p.name)).slice(0, FRAMES).map(spotOf);
  const failed = rec.level === 'fault' && !rec.file ? missed(rec.time) : '';
  return ['STELLATE  ' + rec.title, (rec.what ? rec.what + ': ' : '') + rec.error + (rec.promise ? ' (in a promise)' : ''),
    rec.cmd && `in the command ${rec.cmd.id}${rec.cmd.args.length ? ', given ' + rec.cmd.args.join(', ') : ''}`,
    rec.spot, under.length && 'from ' + under.join('; '), failed,
    [rec.doing, 'address ' + rec.address, build(), browser()].join('    ')].filter(Boolean).join('\n');
}
/** the files that were refused in the last seconds, by what the browser remembers of each */
const missed = time => safe(() => {
  const now = root.performance.now() - (Date.now() - time);
  const l = root.performance.getEntriesByType('resource').filter(r => r.responseStatus >= 400 && now - r.responseEnd < LATE && fileOf(r.name)).map(r => `ui/${fileOf(r.name)} (${r.responseStatus})`);
  return l.length ? 'did not load: ' + [...new Set(l)].slice(-3).join(', ') : '';
}, '');

// ======================================================================= where faults come from
/** a test's browser is told as well: it counts what the browser itself says */
const tested = !!root.navigator?.webdriver;
const done = (e, told) => { if (told && !tested) e.preventDefault(); };
/** a script, a style or a picture that did not come: which one, and what the server said */
async function notHere(el, where) {
  const url = el.src || el.href || '', file = fileOf(url);
  if (!file || el.onerror && /^(IMG|VIDEO|AUDIO)$/.test(el.tagName)) return;
  lost.push([file, Date.now()]);
  let why = safe(() => root.performance.getEntriesByName(url).at(-1)?.responseStatus);
  if (!why) why = await root.fetch(url, { method: 'HEAD', cache: 'no-store' }).then(r => r.status, () => 0);
  send({ time: Date.now(), level: 'fault', error: `ui/${file} did not load (${!why ? 'no answer' : why < 400 ? `the server has it, ${why}: it was cut off or blocked` : why})`, file, where, at: [] });
}
if (doc || worker) {
  root.addEventListener('error', e => safe(() => {
    const el = e.target;
    if (el && el !== root && el.tagName) return void notHere(el).catch(() => {});
    if (!e.message && !e.error || /^ResizeObserver loop/.test(e.message)) return; // (that one is no fault: ui/kit/sizes.js)
    const told = tell(e.error ?? e.message, { url: e.filename, line: e.lineno, col: e.colno });
    if (!worker) done(e, told); // (a worker's goes on to who made it, which may start it again)
  }), true);
  root.addEventListener('unhandledrejection', e => safe(() => done(e, tell(e.reason, { promise: true }))));
}
/** from a processor, by its port to the page */
const post = (port, e, what = '') => safe(() => port.postMessage({ s88fault: { time: Date.now(), level: 'fault', error: clean(said(e)), what, at: frames(e?.stack).slice(0, 12) } }));
/** the engine's own way to the page is its port: whatever a processor throws goes there with its place, before the browser stops it */
if (worklet) {
  const real = root.registerProcessor;
  root.registerProcessor = (name, Of) => real(name, class extends Of {
    process(a, b, c) { try { return super.process(a, b, c); } catch (e) { post(this.port, e); throw e; } }
  });
}
/** what a worker or a processor says of its own faults is for here alone: who made it does not hear of it. It gives a way to tell a
 *  fault that only the browser speaks of, if FROM has not told it itself @param {EventTarget} from @param {string} where */
function hears(from, where) {
  let at = 0;
  from.addEventListener('message', /** @param {any} e */ e => {
    const rec = e.data?.s88fault;
    if (!rec) return;
    e.stopImmediatePropagation();
    at = Date.now();
    safe(() => send({ ...rec, where }));
  });
  return (/** @type {() => any} */ f) => root.setTimeout(() => { if (Date.now() - at > 1000) safe(f); }, 150);
}
if (doc && root.Worker) root.Worker = class Worker extends root.Worker {
  constructor(/** @type {any} */ url, /** @type {any} */ o) {
    super(url, o);
    const from = safe(() => new URL(url, doc.baseURI).href, ''), file = fileOf(from), where = 'worker ' + (file || 'of its own'), unless = hears(this, where);
    this.addEventListener('error', e => {
      // (with no line it never began)
      unless(() => !e.message && !e.lineno && file ? notHere({ src: from }, where) : tell(e.message || 'it stopped', { url: e.filename || from, line: e.lineno, col: e.colno, where }));
      if (!tested) e.preventDefault();
    });
  }
};
if (doc && root.AudioWorkletNode) root.AudioWorkletNode = class AudioWorkletNode extends root.AudioWorkletNode {
  constructor(/** @type {any} */ ac, /** @type {any} */ name, /** @type {any} */ o) {
    super(ac, name, o);
    const where = 'audio worklet', unless = hears(this.port, where);
    this.addEventListener('processorerror', () => unless(() => tell('the audio processor ' + name + ' stopped', { part: name === 's88' ? 'the sound engine' : '', where })));
  }
};

// ======================================================================= for the rest of the program
/** (what, e), (e) or (what) */
function note(level, what, e, more) {
  if (e === undefined && typeof what !== 'string') { e = what; what = ''; }
  // (called by a line of ours with words alone: its own place is where it comes from)
  const only = e === undefined;
  if (!tell(only ? what : e, { level, what: only ? '' : what, stack: isError(e) && e.stack ? '' : new Error().stack, ...more })) con[level === 'fault' ? 'error' : 'warn'](what, e);
}
root.S88Faults = {
  use(source) { context = source; },
  error: (what, e, more) => note('fault', what, e, more), warn: (what, e, more) => note('warning', what, e, more),
  run(f, ...a) { try { return f(...a); } catch (e) { tell(e); } },
  did(id) { root.S88Faults.onCommand?.(id); if (did.at(-1)?.[0] === id) did.pop(); did.push([id, Date.now()]); if (did.length > 5) did.shift(); },
  /** what a command threw. A slip of the program is told at once, since who ran it may say nothing of it. A refusal in words is the caller's */
  command(e, id, args) {
    const { by } = marks();
    if (!e || typeof e !== 'object' || by.has(e)) return false;
    by.set(e, { id, args: Object.keys(args || {}) });
    const slip = /^(Type|Reference|Range)Error$/.test(e.name);
    if (slip) tell(e);
    return slip;
  },
  /** an error made of the words of one that has been told where it happened @param {Error} e */
  told(e) { marks().told.add(e); return e; },
  take, address, build, browser, clean, frames, post, marks: own,
  /** once what has happened so far is written */
  ready: () => Promise.all(last.map(r => r.told)),
  get list() { return texts(); }, get others() { return others; },
  text: () => texts().join('\n\n'),
  clear() { last = []; old = []; all.clear(); lost.length = others = 0; safe(() => root.sessionStorage.removeItem(KEPT)); },
};
})(globalThis);
