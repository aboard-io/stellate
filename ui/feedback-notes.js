// WHAT WAS SAID OF THE PAGE (docs/FEEDBACK.md), with no drawing: what a comment keeps, and what the events of many hands add up to.
// Nothing is ever changed in place. Each act is an event: add, change (its words or its state) or answer. The page
// (ui/feedback.js), the keeper (tools/feedback/store.mjs) and who gathers them (gather.mjs) add them up with this one function.
// Defines S88FeedbackNotes, and is a module in node.
(function (root) {
'use strict';
const STATES = ['open', 'answered', 'closed', 'deleted'];
/** the longest text, the longest name or address, and the largest song that is kept with a comment */
const MOST = { text: 20000, name: 4000, faults: 12000, glitches: 90000, song: 200000, path: 24 };

/** a comment as it was sent: { id, time, text, page, screen, thing, build, song ... } */
const born = e => {
  const { e: _event, do: _act, ...note } = e;
  return { ...note, state: 'open', answers: [] };
};
/** NOTES with EVENTS on top of them, in their order. The same event twice counts once @param {any[]} events @param {any[]} [notes] */
function add(events, notes = []) {
  const all = new Map(notes.map(n => [n.id, { ...n, answers: [...n.answers || []] }])), seen = new Set();
  for (const e of events) {
    if (!e || !e.id || e.e && seen.has(e.e)) continue;
    seen.add(e.e);
    const n = all.get(e.id);
    if (e.do === 'add') { if (!n) all.set(e.id, born(e)); }
    else if (!n) continue;
    else if (e.do === 'answer') {
      if (n.answers.some(a => a.time === e.time && a.text === e.text)) continue;
      n.answers.push({ time: e.time, text: e.text, ...(e.commit ? { commit: e.commit } : {}) });
      n.state = 'answered';
    } else if (e.do === 'change') {
      if (typeof e.text === 'string' && e.text !== n.text) { n.text = e.text; n.edited = e.time; n.state = 'open'; }
      if (STATES.includes(e.state)) n.state = e.state;
    }
  }
  return [...all.values()];
}

/** a name for an event or a comment, that no other has */
const id = () => {
  const part = () => Math.floor(Math.random() * 36 ** 5).toString(36).padStart(5, '0');
  return Date.now().toString(36) + part();
};
const event = (act, more) => ({ e: id(), do: act, time: new Date().toISOString(), ...more });

const text = (v, most) => typeof v === 'string' ? v.slice(0, most) : undefined;
const number = v => typeof v === 'number' && Number.isFinite(v) ? Math.round(v * 10000) / 10000 : undefined;
const numbers = (v, n) => Array.isArray(v) && v.length === n && v.every(Number.isFinite) ? v.map(number) : undefined;
const KEY = /^[\w-]{4,40}$/;
/** only what a comment has, each of its own kind and no longer than it may be. A wrong one is null
 * @param {any} e an event from outside */
function clean(e) {
  if (!e || typeof e !== 'object' || !KEY.test(e.id) || !KEY.test(e.e) || Number.isNaN(Date.parse(e.time))) return null;
  const head = { e: e.e, do: e.do, id: e.id, time: new Date(e.time).toISOString() };
  if (e.do === 'change') {
    const words = text(e.text, MOST.text), state = STATES.includes(e.state) ? e.state : undefined;
    return words?.trim() || state ? { ...head, ...(words?.trim() ? { text: words } : {}), ...(state ? { state } : {}) } : null;
  }
  if (e.do !== 'add' || !text(e.text, MOST.text)?.trim()) return null;
  const t = e.thing || {}, s = e.screen || {}, song = e.song || {};
  const src = typeof song.spl === 'string' && song.spl.length <= MOST.song ? song.spl : undefined;
  return JSON.parse(JSON.stringify({
    ...head, text: text(e.text, MOST.text), page: text(e.page, MOST.name), build: text(e.build, 100), faults: text(e.faults, MOST.faults),
    glitches: text(e.glitches, MOST.glitches),
    screen: { id: text(s.id, 200), name: text(s.name, 200) },
    thing: {
      name: text(t.name, 300), k: text(t.k, 200), whole: t.whole === true || undefined, by: text(t.by, 20),
      path: Array.isArray(t.path) ? t.path.slice(0, MOST.path).map(p => text(p, 200)).filter(Boolean) : [],
      box: numbers(t.box, 4), window: numbers(t.window, 2), at: numbers(t.at, 2),
    },
    song: { id: text(song.id, 100), name: text(song.name, 200), spl: src },
  }));
}

const api = { STATES, MOST, add, event, id, clean };
root.S88FeedbackNotes = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
