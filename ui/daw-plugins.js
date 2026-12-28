// OTHER MAKERS' PLUG-INS ON A TRACK (docs/PLUGIN-HOSTING.md 5). Each is a module like any effect of ours: an effect among the
// track's effects, an instrument where its sound is. What is on its front are the knobs that somebody gave it (eight at most:
// Add a knob, then touch a control in its maker's window); with More, every setting it has. Its maker's window is one button.
// Where none opens (a browser, a phone, inside another music program) the module says so, and what is heard instead.
// Every change is a plugin.* command. Defines window.S88Plugins: { instrument, sounds, effects, addItems, mark, tellAway }.
(function () {
'use strict';
const msg = window.S88L10n.t, L10n = window.S88L10n;
const M = window.S88, C = window.S88C, P = window.S88Plain, { h, icon, menu } = P;
const S = () => M.song, host = () => M.host;
const MACROS = 8, SHOWN = 60; // (settings in the list at once: some plug-ins have thousands)
let page = /** @type {any} */ (null); // the page's helpers, once it has asked for a module
const paint = () => page?.paint();
const idOf = (t, p) => 't' + t + '.p' + p.slot;
const installed = p => host().list.some((/** @type {any} */ x) => x.pluginId === p.pluginId && x.format === p.format);
const healthOf = (t, p) => host().health[idOf(t, p)] || {};
const nameOf = (/** @type {any} */ p) => p.name || p.pluginId;
const plugins = tr => tr?.extPlugins || [];
/** the plug-in that is what track TR sounds like, or null */
const instrument = tr => M.hosting && tr?.mode !== 4 && plugins(tr).find(p => p.isInstrument) || null;

// ---- plug-ins that do not play here: a build with hosting off, a browser, a phone, or a Mac that has not got them. The song
// keeps them; but a silent track must say why it is silent
const away = (/** @type {any} */ tr, /** @type {number} */ t) => tr.freeze ? [] : plugins(tr).filter((/** @type {any} */ p) => {
  if (p.bypass) return false;
  return !host().here() || ['Missing', 'Crashed', 'Refused'].includes(healthOf(t, p).state);
});
/** the mark on its track, or '' */
const mark = (/** @type {any} */ tr, /** @type {number} */ t) => { const l = away(tr, t); return l.length ? msg('plugins-not-here', { plugin: nameOf(l[0]), more: l.length - 1 }) : ''; };
const tellAway = () => {
  if (host().here()) return; // (there each module says how it is)
  const list = (S()?.tracks || []).flatMap((/** @type {any} */ tr, /** @type {number} */ t) => away(tr, t).map((/** @type {any} */ p) => nameOf(p) + ' (' + tr.name + ')'));
  if (list.length && window.S88Host) window.S88Host.say(msg('plugins-not-here-song', { plugins: L10n.list(list) }));
};
let telling = 0;
window.S88Doc.listeners.push((/** @type {string} */ why) => { // (after whoever opened it has said so)
  if (why === 'load') { clearTimeout(telling); telling = setTimeout(tellAway, 1500); }
});
/** why nothing can be turned here, and what is heard: '' where the plug-in plays */
const saysOf = (t, p) => {
  if (S().tracks[t].freeze) return msg(host().here() ? 'plugins-frozen-here' : 'plugins-from-take');
  if (!host().here()) return msg('plugins-cannot-play-here');
  const { state, error } = healthOf(t, p);
  if (state === 'Live') return '';
  if (state === 'Missing' && installed(p)) return msg('plugins-did-not-open') + (error ? ' (' + error + ')' : '');
  if (state === 'Crashed') return msg('plugins-crashed') + (error ? ' (' + error + ')' : '');
  if (state === 'Missing') return msg('plugins-missing') + (error ? ' (' + error + ')' : '');
  if (state === 'Asked') return msg('plugins-asked');
  if (state === 'Refused') return msg('plugins-refused');
  return msg('plugins-loading');
};

// ======================================================================= what each has to turn, as it was last asked
// slotId -> { of: the plug-in and what the song had set in it when it was asked, list: [{ id, name, value, text, ... }] or null }
const settings = new Map();
const setting = (id, param) => settings.get(id)?.list?.find(x => x.id === param);
/** its settings, or null until they are here: then the page is painted again */
function settingsOf(t, p) {
  const id = idOf(t, p), of = JSON.stringify([p.pluginId, p.stateRef, p.params, p.macros, healthOf(t, p).state]), was = settings.get(id);
  // (while a hand is on a knob the list is right but for that one, whose text is asked for by itself)
  if (was && (was.of === of || P.dragging)) return was.list;
  const next = { of, list: was?.of.startsWith(JSON.stringify([p.pluginId]).slice(0, -1)) ? was.list : null };
  settings.set(id, next);
  void host().params(id).then(list => {
    if (settings.get(id) !== next) return;
    next.list = Array.isArray(list) ? list : [];
    paint();
  });
  return next.list;
}
/** how a setting reads, asked for once its value has gone out */
const reading = new Map();
function readSoon(id, param) {
  const key = id + ':' + param;
  clearTimeout(reading.get(key));
  reading.set(key, setTimeout(async () => {
    reading.delete(key);
    const now = await host().param(id, param), x = setting(id, param);
    if (!now || now.text == null) return;
    if (!x) return;
    x.text = now.text;
    // (the page may have been painted again since, so whoever shows it is looked for now)
    for (const e of document.querySelectorAll('[data-reads="' + key + '"]')) e.textContent = reads(x);
    document.querySelector('[data-k="plugset' + id + '.' + param + '"]')?.setAttribute('aria-valuetext', reads(x));
  }, 60));
}
const reads = x => [x.text || L10n.percent(x.value * 100), x.unit && !String(x.text).endsWith(x.unit) ? x.unit : ''].filter(Boolean).join(' ');

// ======================================================================= Add a knob: the next control that is touched in its window
let learning = ''; // whose, by its place
const free = p => { for (let i = 0; i < MACROS; ++i) if (!p.macroMap?.[i]) return i; return -1; };
const knobOf = (p, param) => (p.macroMap || []).findIndex(m => m && m.paramId === param);
function giveKnob(t, p, x) {
  const i = free(p);
  if (knobOf(p, x.id) >= 0) { page.say(msg('plugins-knob-already', { name: x.name })); return false; }
  if (i < 0) { page.say(msg('plugins-knobs-full')); return false; }
  return C.exec('plugin.macroMap', { t, slot: p.slot, index: i, id: x.id, name: x.name, lo: 0, hi: 1, value: x.value }) !== false;
}
async function openWindow(t, p) {
  const r = await host().openEditor(idOf(t, p), L10n.list([nameOf(p), page.nice(S().tracks[t].name)]));
  if (!r?.ok) page.say(r?.error || msg('plugins-no-settings'));
  return !!r?.ok;
}
async function learn(t, p) {
  const id = idOf(t, p);
  if (learning === id) learning = '';
  else if (free(p) < 0) return page.say(msg('plugins-knobs-full'));
  else {
    learning = id;
    if (!healthOf(t, p).window && !await openWindow(t, p)) learning = '';
  }
  paint();
}
/** a hand is on a setting, in its maker's window */
async function moved({ slotId, id, value, text }) {
  const [, t, slot] = /^t(\d+)\.p(\d)$/.exec(slotId) || [], p = plugins(S().tracks[t]).find(x => x.slot === +slot);
  const x = setting(slotId, id);
  if (x) { x.value = value; x.text = text; }
  if (!p || learning !== slotId) return;
  learning = '';
  const name = x?.name || (await host().params(slotId)).find(q => q.id === id)?.name || msg('plugins-title');
  if (giveKnob(+t, p, { id, name, value })) page?.say(msg('plugins-is-knob', { name }));
  paint();
}
// (a key that nothing in its window had a use for is the page's, as if it had been pressed here)
const KEYS = { space: () => page?.play(), undo: () => C.when('edit.undo') && C.exec('edit.undo'), redo: () => C.when('edit.redo') && C.exec('edit.redo') };
host().onNews = news => {
  for (const w of news.windows || []) if (w.what === 'moved') void moved(w); else if (w.what === 'key') KEYS[w.text]?.();
  for (const x of news.slots || []) if (x.state !== 'Live' && learning === x.slotId) learning = '';
  if (news.slots?.length && !P.dragging) paint();
};

// ======================================================================= the module
const button = (key, label, onclick, inside, o = {}) =>
  h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': key, 'aria-label': label, title: label, onclick, ...o }, inside);

/** the knobs it was given, each what one of its settings is called */
function knobs(g, t, p) {
  const id = idOf(t, p);
  return Array.from({ length: MACROS }, (_, i) => {
    const m = p.macroMap?.[i];
    if (!m) return null;
    const x = setting(id, m.paramId);
    return window.S88Controls.control({ id: 'plugin' + id + '.' + i, k: 'plugin', label: m.name || p.macroNames?.[i] || x?.name, about: x ? reads(x) : '', color: g.color(t),
      value: (p.macros?.[i] ?? .5) * 100, format: v => L10n.percent(Math.round(v)), done: paint,
      set: (v, drag) => g.act('plugin.macro', { t, slot: p.slot, index: i, value: v / 100 }, drag) });
  }).filter(Boolean);
}
const learnButton = (t, p) => {
  const on = learning === idOf(t, p);
  return h('button', { type: 'button', class: 'pl-b' + (on ? ' on' : ''), 'data-k': 'pluglearn' + p.slot, 'aria-pressed': String(on), title: msg('plugins-learn-about'),
    onclick: () => learn(t, p) }, msg(on ? 'plugins-learn-now' : 'plugins-learn'));
};

/** every setting: its name, where it is, and whether it has a knob. A few at a time, by the words somebody looks for */
const looked = new Map(); // (what was looked for, by place)
function everySetting(g, t, p) {
  const id = idOf(t, p), list = settingsOf(t, p);
  if (!list) return h('p', { class: 'plug-says' }, msg('plugins-loading'));
  if (!list.length) return h('p', { class: 'plug-says' }, msg('plugins-no-settings'));
  const rows = h('div', { class: 'plug-rows' }), count = h('p', { class: 'plug-says', role: 'status' });
  const fill = () => {
    const words = (looked.get(id) || '').toLowerCase().split(/\s+/).filter(Boolean);
    const hits = list.filter(x => words.every(w => x.name.toLowerCase().includes(w))), some = hits.slice(0, SHOWN);
    rows.replaceChildren(...some.map(x => row(g, t, p, x)));
    count.textContent = some.length < hits.length ? msg('plugins-all-count', { shown: some.length, count: hits.length }) : '';
    count.hidden = !count.textContent;
  };
  const find = h('input', { type: 'search', class: 'pl-in', 'data-k': 'plugfind' + p.slot, placeholder: msg('plugins-find-setting'), 'aria-label': msg('plugins-find-setting'), value: looked.get(id) || '',
    oninput: e => { looked.set(id, e.target.value); fill(); } });
  fill();
  return h('div', { class: 'plug-all' }, list.length > 12 && find, count, rows);
}
function row(g, t, p, x) {
  const id = idOf(t, p), k = knobOf(p, x.id), text = h('output', { 'data-reads': id + ':' + x.id }, reads(x)), last = Math.max(1, x.steps - 1);
  const bar = P.slider({ id: 'plugset' + id + '.' + x.id, label: x.name, color: g.color(t), min: 0, max: x.steps > 1 ? last : 1000, def: x.def * (x.steps > 1 ? last : 1000),
    value: x.value * (x.steps > 1 ? last : 1000), step: 1, format: () => text.textContent, done: paint,
    set: (v, drag) => {
      x.value = v / (x.steps > 1 ? last : 1000);
      g.act('plugin.param', { t, slot: p.slot, id: x.id, value: x.value, name: x.name }, drag);
      readSoon(id, x.id);
    } });
  return h('div', { class: 'plug-row' }, h('b', { title: x.name }, x.name), text, bar,
    h('span', null,
      button('plugknob' + x.id, msg(k < 0 ? 'plugins-to-knob' : 'plugins-no-knob', { name: x.name }), () => { if (k < 0) giveKnob(t, p, x); else C.exec('plugin.macroMap', { t, slot: p.slot, index: k }); paint(); },
        icon(k < 0 ? 'plus' : 'minus', 16), { 'aria-pressed': String(k >= 0) }),
      x.automatable && button('plugline' + x.id, msg('plugins-automate', { name: x.name }), () => {
        g.act('auto.add', { track: t, param: 'plugin:' + p.slot + ':' + x.id, label: x.name, name: x.name });
        location.hash = '#t' + t + '.lines';
      }, icon('bass', 16))));
}

function module(g, t, p) {
  const id = idOf(t, p), says = saysOf(t, p), { state, window: open } = healthOf(t, p), on = !p.bypass, name = nameOf(p), frozen = !!S().tracks[t].freeze;
  const switches = [g.Z.lamp(msg(on ? 'daw-on' : 'daw-off'), on, g.Z.LIGHT.in, { 'aria-label': msg('plugins-switch', { name }), 'data-k': 'plugon' + p.slot, onclick: () => { g.act('plugin.bypass', { t, slot: p.slot }); paint(); } }),
    !says && button('plugwin' + p.slot, msg('plugins-window-about'), () => open ? host().closeEditor(id) : openWindow(t, p), msg('plugins-window'), { 'aria-pressed': String(!!open), class: 'pl-b' + (open ? ' on' : '') }),
    button('plugoff' + p.slot, msg('daw-remove', { name }), () => g.act('plugin.remove', { t, slot: p.slot }), icon('close', 15))];
  const who = h('p', { class: 'plug-says' }, p.vendor ? msg('plugins-by-maker', { maker: p.vendor, format: p.format }) : p.format);
  if (!says) settingsOf(t, p); // (so that its knobs say where they are)
  const again = state === 'Crashed' || state === 'Refused' || (state === 'Missing' && installed(p));
  const front = says
    ? h('div', { class: 'g-list words' }, who, h('p', { role: 'status' }, says),
      again && !frozen && host().here() && h('button', { type: 'button', class: 'pl-b', 'data-k': 'plugagain' + p.slot, onclick: () => g.act('plugin.reload', { t, slot: p.slot }) }, msg(state === 'Refused' ? 'plugins-ask-again' : 'plugins-open-again')),
      frozen && host().here() && h('button', { type: 'button', class: 'pl-b', 'data-k': 'plugthaw' + p.slot, onclick: () => g.act('track.unfreeze', { t }) }, msg('print-thaw')))
    : h('div', { class: 'g-list words' }, who, healthOf(t, p).error && h('p', { role: 'status' }, healthOf(t, p).error), learnButton(t, p)); // (it plays, but not all is well: its state was not here, or cannot be kept)
  return { id: 'plugin' + id, name, off: !on, actsW: says ? 84 : 158, most: 4, acts: switches,
    sections: [{ w: says ? [3, 3, 5] : [2, 2, 3], fits: true, body: front, list: says ? [] : knobs(g, t, p) }],
    more: says ? null : () => [{ name: msg('plugins-all'), w: [4, 5, 8], fits: true, body: () => everySetting(g, t, p) }, !frozen && { name: '', w: [2, 2, 2], fits: true,
      body: h('div', { class: 'g-list' }, h('button', { type: 'button', class: 'pl-b', 'data-k': 'plugfreeze' + p.slot, onclick: () => window.S88Performance.freeze(g, t) }, msg('print-freeze'))) }].filter(Boolean) };
}
/** the cards of the chosen track's plug-ins: the one it sounds like, or its effects */
const modules = sounds => g => {
  page = g;
  const t = g.U.t | 0, tr = S().tracks[t];
  if (!M.hosting || !tr) return [];
  return plugins(tr).filter(p => !!p.isInstrument === sounds).map(p => ({ ...module(g, t, p), first: sounds, before: sounds ? '' : 'addfx' }));
};
window.S88Daw?.plug('sound', modules(true));
window.S88Daw?.plug('effects', modules(false));

// ======================================================================= added like any other effect
/** what the menu of effects has of them: the way to their shelf, since there may be a thousand */
function addItems() {
  if (!host().here()) return [];
  return ['-', { label: msg('plugins-add'), note: msg('plugins-add-about'), go: () => window.S88App.nav.library('plugins') }];
}

window.S88Plugins = { instrument, sounds: modules(true), effects: modules(false), addItems, mark, tellAway };
})();
