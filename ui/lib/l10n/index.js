// SPDX-License-Identifier: MIT
// Classic scripts in the web view and the page. CommonJS in Node.
// catalog.js lists the languages. Each language with words has a catalog-<code>.js beside it, loaded when it is chosen.
// The page starts without any of them: a missing file or a broken message falls back to English, then to the message id.
(function (root) {
'use strict';
const node = typeof module !== 'undefined' && module.exports;
const { FluentBundle, FluentResource } = node ? require('./fluent.js') : root.FluentBundle || {};
/** @type {Record<string, {name: string, dir: string, font: string, numerals: string, plurals: string[], words: boolean, files?: string[]}>} */
const languages = (node ? require('./catalog.js') : root.S88Catalog)
  || { en: { name: 'English', dir: 'ltr', font: 'system-ui, sans-serif', numerals: 'latn', plurals: ['one', 'other'], words: true } };
/** The Fluent source of a language, once it is here. @param {string} code */
const source = code => languages[code]?.files || root.S88Words?.[code];
const here = /** @type {HTMLScriptElement|null} */ (root.document?.currentScript)?.src || '';
const listeners = new Set();
const bindings = new WeakMap();
const live = new Set();
const retired = new FinalizationRegistry(ref => live.delete(ref));

/** Each way of writing numbers, dates and lists, once it was asked for: a new one takes the browser longer than a hundred writings */
const writers = new Map();
/** @param {'NumberFormat'|'DateTimeFormat'|'ListFormat'} kind @param {object} [options] */
function writer(kind, options) {
  const key = kind + locale() + (options ? JSON.stringify(options) : '');
  if (!writers.has(key)) writers.set(key, new (/** @type {any} */ (Intl))[kind](locale(), options));
  return writers.get(key);
}

/** A closed room must be collectable even if the language never changes again.
 * @template {object} T @param {T} target @param {(item: T) => void} update */
function bind(target, update) {
  if (!bindings.has(target)) {
    const ref = new WeakRef(target);
    live.add(ref);
    retired.register(target, ref);
  }
  bindings.set(target, update);
  update(target);
  return target;
}

/** Keep fixed option tables up to date while preserving references held by controls.
 * @template {object} T @param {() => T} make @returns {T} */
function table(make) {
  const value = make();
  let initial = true;
  bind(value, item => {
    if (!initial) Object.assign(item, make());
    initial = false;
  });
  return value;
}

const missing = new Map();
const attributes = ['aria-label', 'aria-description', 'aria-valuetext', 'aria-roledescription', 'title', 'placeholder', 'alt'];
const pseudo = ['en-XA', 'ar-XB'];
const key = 's88.lang';

/** @param {string[]} choices */
function choose(choices) {
  for (const tag of choices) {
    if (!tag) continue;
    const base = tag.toLowerCase().split(/[-_]/)[0];
    const code = Object.keys(languages).find(k => k.split('-')[0] === base);
    if (code) return code;
  }
  return 'en';
}
function initial() {
  let setting;
  try { setting = root.localStorage?.getItem(key); } catch { /* storage disabled */ }
  const query = new URLSearchParams(root.location?.search).get('lang');
  if (pseudo.includes(query)) return query;
  const nav = root.navigator;
  return choose([query, setting, ...(nav?.languages || []), nav?.language]);
}

/** Only Fluent text nodes change. Variables, selectors and typed numbers stay intact.
 * @param {string} text @param {boolean} rtl */
function stretch(text, rtl) {
  if (!/[a-z]/i.test(text)) return text;
  const letters = 'abcdefghijklmnopqrstuvwxyz';
  const accents = 'ȧƀƈḓḗƒɠħīĵķŀḿƞǿƥɋřşŧŭṽẇẋẏẑ';
  const long = text.replace(/[a-z]/gi, c => {
    const a = accents[letters.indexOf(c.toLowerCase())];
    return (c === c.toUpperCase() ? a.toUpperCase() : a) + (/[aeiou]/i.test(c) ? a : '');
  });
  return rtl ? '\u202e' + long + '\u202c' : '[' + long + ']';
}

/** A language is looked through once, for where each of its messages stands. A message is parsed when it is first said:
 * a page says a few hundred of the many thousands.
 * @type {Map<string, {at: Map<string, string>, parsed: Map<string, object>, twice: string[]}>} */
const read = new Map();
const start = /^(-?[a-zA-Z][\w-]*) *= */gm; // (as Fluent itself finds them)
/** @param {string} code */
function words(code) {
  let r = read.get(code);
  if (r) return r;
  read.set(code, r = { at: new Map(), parsed: new Map(), twice: [] });
  for (const text of source(code)) {
    start.lastIndex = 0;
    for (let m = start.exec(text), next; m; m = next) {
      next = start.exec(text);
      // (a message said twice keeps its first words. The rest of the language still works)
      if (r.at.has(m[1])) r.twice.push(m[1]);
      else r.at.set(m[1], text.slice(m.index, next ? next.index : text.length));
    }
  }
  for (const id of r.twice) (globalThis.S88Faults || console).error('the words of ' + code, new Error('said twice: ' + id));
  return r;
}
const languageOf = code => languages[code] || languages[code.slice(0, 2)] || languages.en;
/** The messages of a language, or null when they are not here.
 * @param {string} code @param {boolean} [isolate] @param {string} [numerals] the digits its numbers are in */
function bundle(code, isolate = true, numerals = languageOf(code).numerals) {
  const demo = pseudo.includes(code);
  const from = demo ? 'en' : code;
  if (!FluentBundle || !source(from)) return null;
  const b = new FluentBundle(from + '-u-nu-' + numerals, {
    useIsolating: isolate,
    transform: demo ? text => stretch(text, code === 'ar-XB') : text => text
  });
  const { at, parsed } = words(from), added = new Set();
  /** @param {string} id */
  const add = id => {
    const text = at.get(id);
    if (text == null || added.has(id)) return;
    added.add(id);
    if (!parsed.has(id)) parsed.set(id, new FluentResource(text));
    b.addResource(parsed.get(id));
    if (text.includes('{')) for (const [name] of text.matchAll(/-?[a-zA-Z][\w-]*/g)) add(name); // (what it is made of)
  };
  const get = b.getMessage.bind(b);
  b.getMessage = (/** @type {string} */ id) => { add(id); return get(id); };
  return b;
}
const loading = new Map();
/** Fetch the words of a language. Without them the page stays in English.
 * @param {string} code @returns {Promise<void>|null} null when there is nothing to wait for */
function load(code) {
  if (!languages[code]?.words || source(code)) return null;
  if (!loading.has(code)) {
    loading.set(code, new Promise(/** @param {(value?: undefined) => void} done */ done => {
      const script = root.document.createElement('script');
      script.src = new URL('catalog-' + code + '.js', here || root.document.baseURI).href;
      script.onload = () => done();
      script.onerror = () => {
        (globalThis.S88Faults || console).error('the words of ' + code + ' did not load');
        loading.delete(code);
        script.remove();
        done();
      };
      root.document.head.append(script);
    }));
  }
  return loading.get(code);
}

// Plain English labels also appear in text exports. Isolate mixed scripts and every RTL fallback.
const english = bundle('en', false);
// (English on a page of another language has that page's digits, so there is one kind of digit on it)
const isolated = new Map();
/** @param {string} numerals */
function isolatedEnglish(numerals) {
  if (!isolated.has(numerals)) isolated.set(numerals, bundle('en', true, numerals));
  return isolated.get(numerals);
}
const rtlText = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/;
let current = 'en';
let active = english;
const meta = () => languageOf(current);
const locale = () => current + '-u-nu-' + meta().numerals;

/** With no messages at all a button still says something: app-play is Play.
 * @param {string} id */
function spelled(id) {
  const words = id.replace(/^[a-z0-9]+-/, '').replace(/-/g, ' ');
  return words[0].toUpperCase() + words.slice(1);
}

/** @typedef {Record<string, string|number|Date|undefined>} Args */
/** @param {string} id @param {Args} [args] @param {string} [attr] */
function format(id, args, attr) {
  if (!english) return spelled(id);
  const isolate = meta().dir === 'rtl' || (args && Object.values(args).some(v =>
    typeof v === 'string' && rtlText.test(v)));
  const fallback = isolate || meta().numerals !== 'latn' ? isolatedEnglish(meta().numerals) : english;
  const primary = active === english ? fallback : active;
  const miss = () => { // (counted, so what is not translated yet can be listed)
    const k = current + '/' + id + (attr ? '.' + attr : '');
    missing.set(k, (missing.get(k) || 0) + 1);
  };
  if (active === english && current !== 'en') miss();
  for (const b of primary === fallback ? [fallback] : [primary, fallback]) {
    const entry = b.getMessage(id);
    const pattern = attr ? entry?.attributes[attr] : entry?.value;
    if (pattern) {
      const errors = [];
      const value = b.formatPattern(pattern, args, errors);
      if (!errors.length && value.trim()) return value;
    }
    if (b === primary && (current === 'en' || active !== english)) miss();
  }
  return id;
}

/** @param {string} id @param {Args} [args] */
function t(id, args) {
  return format(id, args);
}

/** Attribute-only messages leave icons and child elements alone.
 * @param {Element} element @param {string} id @param {Args} [args] */
function el(element, id, args) {
  return bind(element, item => {
    const entry = english?.getMessage(id) || active?.getMessage(id);
    if (!entry || entry.value) item.textContent = t(id, args);
    for (const attr of attributes) {
      if (entry?.attributes[attr]) item.setAttribute(attr, format(id, args, attr));
    }
  });
}

function refresh() {
  const html = root.document?.documentElement;
  if (html) {
    html.lang = current;
    html.dir = meta().dir;
    html.style?.setProperty('--s88-language-font', meta().font);
  }
  for (const ref of live) {
    const element = ref.deref();
    if (!element) live.delete(ref);
    else bindings.get(element)(element);
  }
  for (const fn of listeners) fn(current);
}

let ready = Promise.resolve();
/** The direction, digits and font change at once. The words follow when their file is here.
 * @param {string} code @param {boolean} [save] */
function setLang(code, save = true) {
  current = pseudo.includes(code) ? code : choose([code]);
  const use = () => {
    active = current === 'en' ? english : bundle(current) || english;
    refresh();
  };
  const chosen = current;
  const wait = load(chosen);
  use();
  ready = wait ? wait.then(() => { if (current === chosen) use(); }) : Promise.resolve();
  if (save && !pseudo.includes(current)) {
    try { root.localStorage?.setItem(key, current); } catch { /* private web view */ }
  }
  return current;
}

const api = {
  t, el, table,
  /** Look up a Fluent id supplied by another file's data or generated catalog (e.g. ui/os/, instrument-specs.js).
   * @param {string} id @param {Args} [args] */
  fromKey: (id, args) => format(id, args),
  /** Library addresses are data. Personal presets keep their own descriptions.
   * @param {string} id @param {string} fallback */
  card(id, fallback) {
    const name = 'catalog-card-' + id.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '');
    return english?.getMessage(name)?.value ? format(name) : fallback;
  },
  /** Text supplied by a file, with an optional translation in the active language.
   * @param {string} id @param {string} text */
  fromSource(id, text) {
    if (pseudo.includes(current)) return stretch(text, current === 'ar-XB');
    if (active === english || !active?.getMessage(id)?.value) return text;
    const value = format(id);
    return value === id ? text : value;
  },
  /** is there such a message? (a name that is only known as the page runs: ui/os/core/menu.js) @param {string} id */
  has: id => !!english?.getMessage(id)?.value,
  languages, missing, choose, setLang, refresh, stretch,
  lang: () => current,
  dir: () => meta().dir,
  /** resolves when the words of the chosen language are here, or could not come */
  ready: () => ready,
  /** @param {(code: string) => void} fn */
  onChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  /** @param {number} n @param {Intl.NumberFormatOptions} [options] */
  number: (n, options) => writer('NumberFormat', options).format(n),
  /** @param {number|Date} d @param {Intl.DateTimeFormatOptions} [options] */
  date: (d, options) => writer('DateTimeFormat', options).format(d),
  /** @param {string[]} values @param {Intl.ListFormatOptions} [options] */
  list: (values, options) => writer('ListFormat', options).format(values),
  /** @param {number} n @param {string} unit @param {Intl.NumberFormatOptions} [options] */
  unit: (n, unit, options) => api.number(n, { style: 'unit', unit, ...options }),
  /** @param {number} n Hundredths: 50 is written 50%. @param {Intl.NumberFormatOptions} [options] */
  percent: (n, options) => api.number(n / 100, { style: 'percent', ...options })
};
setLang(initial(), false);
root.S88L10n = api;
if (node) module.exports = api;
})(globalThis);
