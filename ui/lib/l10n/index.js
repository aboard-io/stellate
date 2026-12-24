// SPDX-License-Identifier: MIT
// Classic scripts in the web view and the page. CommonJS in Node.
(function (root) {
'use strict';
const node = typeof module !== 'undefined' && module.exports;
const { FluentBundle, FluentResource } = node ? require('./fluent.js') : root.FluentBundle;
const languages = node ? require('./catalog.js') : root.S88Catalog;
const listeners = new Set();
const bindings = new WeakMap();
const live = new Set();
const retired = new FinalizationRegistry(ref => live.delete(ref));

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
const attributes = ['aria-label', 'title', 'placeholder'];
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
  const letters = 'abcdefghijklmnopqrstuvwxyz';
  const accents = 'ȧƀƈḓḗƒɠħīĵķŀḿƞǿƥɋřşŧŭṽẇẋẏẑ';
  const long = text.replace(/[a-z]/gi, c => {
    const a = accents[letters.indexOf(c.toLowerCase())];
    return (c === c.toUpperCase() ? a.toUpperCase() : a) + (/[aeiou]/i.test(c) ? a : '');
  });
  return rtl ? '\u202e' + long + '\u202c' : '［' + long + '］';
}

/** @param {string} code @param {boolean} [isolate] */
function bundle(code, isolate = true) {
  const demo = pseudo.includes(code);
  const b = new FluentBundle(demo ? 'en' : code, {
    useIsolating: isolate,
    transform: demo ? text => stretch(text, code === 'ar-XB') : text => text
  });
  for (const source of languages[demo ? 'en' : code].files) {
    const errors = b.addResource(new FluentResource(source));
    if (errors.length) throw errors[0];
  }
  return b;
}
// Plain English labels also appear in text exports. Isolate mixed scripts and every RTL fallback.
const english = bundle('en', false);
let isolatedEnglish;
const rtlText = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/;
let current = 'en';
let active = english;
const meta = () => languages[current] || languages[current.slice(0, 2)];
const locale = () => current + '-u-nu-' + meta().numerals;

/** @typedef {Record<string, string|number|Date>} Args */
/** @param {string} id @param {Args} [args] @param {string} [attr] */
function format(id, args, attr) {
  const isolate = meta().dir === 'rtl' || (args && Object.values(args).some(v =>
    typeof v === 'string' && rtlText.test(v)));
  if (isolate && !isolatedEnglish) isolatedEnglish = bundle('en');
  const fallback = isolate ? isolatedEnglish : english;
  const primary = active === english ? fallback : active;
  for (const b of primary === fallback ? [fallback] : [primary, fallback]) {
    const entry = b.getMessage(id);
    const pattern = attr ? entry?.attributes[attr] : entry?.value;
    if (pattern) {
      const errors = [];
      const value = b.formatPattern(pattern, args, errors);
      if (!errors.length && value.trim()) return value;
    }
    if (b === primary) {
      const k = current + '/' + id + (attr ? '.' + attr : '');
      missing.set(k, (missing.get(k) || 0) + 1);
    }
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
    const source = english.getMessage(id) || active.getMessage(id);
    if (!source || source.value) item.textContent = t(id, args);
    for (const attr of attributes) {
      if (source?.attributes[attr]) item.setAttribute(attr, format(id, args, attr));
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

/** @param {string} code @param {boolean} [save] */
function setLang(code, save = true) {
  current = pseudo.includes(code) ? code : choose([code]);
  active = current === 'en' ? english : bundle(current);
  if (save && !pseudo.includes(current)) {
    try { root.localStorage?.setItem(key, current); } catch { /* private web view */ }
  }
  refresh();
  return current;
}

const api = {
  t, el, table, languages, missing, choose, setLang, refresh, stretch,
  lang: () => current,
  dir: () => meta().dir,
  /** @param {(code: string) => void} fn */
  onChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  /** @param {number} n @param {Intl.NumberFormatOptions} [options] */
  number: (n, options) => new Intl.NumberFormat(locale(), options).format(n),
  /** @param {number|Date} d @param {Intl.DateTimeFormatOptions} [options] */
  date: (d, options) => new Intl.DateTimeFormat(locale(), options).format(d),
  /** @param {string[]} values @param {Intl.ListFormatOptions} [options] */
  list: (values, options) => new Intl.ListFormat(locale(), options).format(values),
  /** @param {number} n @param {string} unit @param {Intl.NumberFormatOptions} [options] */
  unit: (n, unit, options) => api.number(n, { style: 'unit', unit, ...options })
};
setLang(initial(), false);
root.S88L10n = api;
if (node) module.exports = api;
})(globalThis);
