// Customizable pro keymaps (our own, and two that hands may know from elsewhere) + user overrides + ARIA live status announcements.
// Zero dependencies. Works in browser (window.S88Keymaps) and Node (module.exports).
(function (root) {
'use strict';

const KEY_PRESET = 's88.keymap';
const KEY_OVERRIDES = 's88.keymap.overrides';

const PRESETS = {
  stellate: {
    'transport.toggle': 'space',
    'transport.rewind': 'enter',
    'transport.loop': 'l',
    'transport.record': 'r',
    'edit.undo': 'cmd+z',
    'edit.redo': 'cmd+shift+z',
    'track.mute': 'm',
    'track.solo': 's',
    'track.lanes': 'a',
    'clip.split': 'cmd+e',
    'song.keep': 'cmd+s',
    'song.saveAs': 'cmd+shift+s',
    'view.browser': 'b',
    'view.mixer': 'x',
    'view.mixerWhole': 'shift+x',
    'view.find': '/',
    'library.alike': '.',
    'view.fit': '0',
    'view.focus': 'f',
    'view.zoomIn': '=',
    'view.zoomOut': '-',
    'view.back': 'esc',
    'view.toggleMap': 'tab',
    'view.arrange': 'alt+1',
    'view.notation': 'alt+2',
    'view.room': 'alt+3',
    'view.canvas': 'alt+4',
    'view.map': 'alt+5',
    'track.add': 'alt+t',
    'bus.add': 'alt+b',
    'track.prev': 'alt+k',
    'track.next': 'alt+j',
    'drawer.toggle': '',
    'drawer.notes': '',
  },
  pencil: {
    'transport.toggle': 'space',
    'transport.rewind': 'enter',
    'transport.loop': 'c',
    'transport.record': 'r',
    'edit.undo': 'cmd+z',
    'edit.redo': 'cmd+shift+z',
    'track.mute': 'm',
    'track.solo': 's',
    'track.lanes': 'a',
    'clip.split': 'cmd+e',
    'song.keep': 'cmd+s',
    'song.saveAs': 'cmd+shift+s',
    'view.browser': 'b',
    'view.mixer': 'x',
    'view.mixerWhole': 'shift+x',
    'view.find': 'cmd+f',
    'library.alike': '.',
    'view.fit': 'z',
    'view.focus': 'f',
    'view.zoomIn': 'cmd+=',
    'view.zoomOut': 'cmd+-',
    'view.back': 'esc',
    'view.toggleMap': 'tab',
    'view.arrange': 'alt+1',
    'view.notation': 'alt+2',
    'view.room': 'alt+3',
    'view.canvas': 'alt+4',
    'view.map': 'alt+5',
    'track.add': 'alt+t',
    'bus.add': 'alt+b',
    'track.prev': 'alt+k',
    'track.next': 'alt+j',
    'drawer.toggle': '',
    'drawer.notes': 'p',
  },
  classic: {
    'transport.toggle': 'space',
    'transport.rewind': 'home',
    'transport.loop': 'cmd+l',
    'transport.record': 'f9',
    'edit.undo': 'cmd+z',
    'edit.redo': 'cmd+shift+z',
    'track.mute': 'm',
    'track.solo': 's',
    'track.lanes': 'a',
    'clip.split': 'cmd+e',
    'song.keep': 'cmd+s',
    'song.saveAs': 'cmd+shift+s',
    'view.browser': 'b',
    'view.mixer': 'x',
    'view.mixerWhole': 'shift+x',
    'view.find': 'cmd+f',
    'library.alike': '.',
    'view.fit': '0',
    'view.focus': 'f',
    'view.zoomIn': '=',
    'view.zoomOut': '-',
    'view.back': 'esc',
    'view.toggleMap': 'tab',
    'view.arrange': 'alt+1',
    'view.notation': 'alt+2',
    'view.room': 'alt+3',
    'view.canvas': 'alt+4',
    'view.map': 'alt+5',
    'track.add': 'alt+t',
    'bus.add': 'alt+b',
    'track.prev': 'alt+k',
    'track.next': 'alt+j',
    'drawer.toggle': 'shift+tab',
    'drawer.notes': 'e',
  },
};

const PRESET_NAMES = Object.keys(PRESETS);
const listeners = new Set();

/** @param {string} k */
function readStorage(k) {
  try { return root.localStorage ? root.localStorage.getItem(k) : null; } catch { return null; }
}
/** @param {string} k @param {string} v */
function writeStorage(k, v) {
  try { if (root.localStorage) root.localStorage.setItem(k, v); } catch { /* ignore */ }
}

let curPreset = (() => {
  const saved = String(readStorage(KEY_PRESET) || '').toLowerCase();
  return Object.hasOwn(PRESETS, saved) ? saved : 'stellate';
})();

let userOverrides = (() => {
  try {
    const raw = JSON.parse(readStorage(KEY_OVERRIDES) || '{}');
    return raw && typeof raw === 'object' ? raw : {};
  } catch { return {}; }
})();

/** @param {string} str */
function normCombo(str) {
  if (!str) return '';
  const parts = String(str).toLowerCase().trim().split('+').filter(Boolean);
  /** @type {string[]} */
  const mods = [];
  let key = '';
  for (const p of parts) {
    if (p === 'cmd' || p === 'ctrl' || p === 'control' || p === 'meta' || p === 'mod') {
      if (!mods.includes('cmd')) mods.push('cmd');
    } else if (p === 'alt' || p === 'option') {
      if (!mods.includes('alt')) mods.push('alt');
    } else if (p === 'shift') {
      if (!mods.includes('shift')) mods.push('shift');
    } else if (p === 'escape') key = 'esc';
    else if (p === 'return') key = 'enter';
    else if (p === ' ') key = 'space';
    else if (p === '+') key = '=';
    else key = p;
  }
  const ordered = ['cmd', 'alt', 'shift'].filter(m => mods.includes(m));
  return key ? ordered.concat(key).join('') .replace(/^(cmd|alt|shift)+/, '') && ordered.concat(key).join('+') : '';
}

function eventCombo(e) {
  if (!e || !e.key) return '';
  let raw = e.key === ' ' ? 'space'
    : e.key === 'Escape' ? 'esc'
      : e.key === 'Enter' ? 'enter'
        : e.key === 'Tab' ? 'tab'
          : e.key === 'Home' ? 'home'
            : e.key === '+' ? '='
              : e.key.toLowerCase();
  if (e.altKey && e.code) {
    const m = /^(?:Digit([0-9])|Key([A-Z]))$/.exec(e.code);
    if (m) raw = (m[1] || m[2]).toLowerCase();
  }
  const mods = [];
  if (e.metaKey || e.ctrlKey) mods.push('cmd');
  if (e.altKey) mods.push('alt');
  // Avoid adding shift+ for shifted punctuation like '?' or '+' where key already differs
  if (e.shiftKey && !/^[^a-z0-9]$/.test(raw)) mods.push('shift');
  if (raw === 'meta' || raw === 'control' || raw === 'shift' || raw === 'alt') return '';
  return mods.concat(raw).join('+');
}

function notify() {
  for (const fn of listeners) {
    try { fn({ preset: curPreset, overrides: { ...userOverrides } }); } catch { /* ignore */ }
  }
}

function preset() { return curPreset; }

function setPreset(name) {
  const n = String(name || '').toLowerCase();
  if (!PRESETS[n]) return curPreset;
  curPreset = n;
  writeStorage(KEY_PRESET, n);
  notify();
  return curPreset;
}

function bindings() {
  const base = { ...PRESETS[curPreset] };
  for (const [action, combo] of Object.entries(userOverrides)) {
    if (typeof combo === 'string') base[action] = normCombo(combo);
  }
  return base;
}

function overrides() { return { ...userOverrides }; }

function override(action, combo) {
  if (!action) return bindings();
  userOverrides[action] = normCombo(combo);
  writeStorage(KEY_OVERRIDES, JSON.stringify(userOverrides));
  notify();
  return bindings();
}

function clearOverrides() {
  userOverrides = {};
  writeStorage(KEY_OVERRIDES, '{}');
  notify();
  return bindings();
}

function comboOf(action) {
  const b = bindings();
  return b[action] || '';
}

function formatCombo(combo) {
  if (!combo) return '';
  const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent || '');
  return combo.split('+').map(p => {
    if (p === 'cmd') return mac ? '\u2318' : 'Ctrl';
    if (p === 'alt') return mac ? '\u2325' : 'Alt';
    if (p === 'shift') return mac ? '\u21e7' : 'Shift';
    if (p === 'space') return 'Space';
    if (p === 'esc') return 'Esc';
    if (p === 'enter') return 'Enter';
    if (p === 'tab') return 'Tab';
    if (p === 'home') return 'Home';
    return p.toUpperCase();
  }).join(mac ? '' : '+');
}

/** the pointer has pressed something, whatever it was, since the keyboard last went anywhere */
let byHand = false;
if (typeof document !== 'undefined') {
  addEventListener('pointerdown', () => { byHand = true; }, true);
  addEventListener('keydown', e => { if (/^(Tab|Arrow|F6$)/.test(e.key)) byHand = false; }, true);

  // A button is pressed when the finger, the mouse or Space comes up again. The page can be made again in between (the song has just
  // stopped, a level has come in), and the browser then presses nothing: the button that went down is gone. The one in its place is
  // pressed instead. Not after a drag, and not when going down has already done something
  const BUTTON = 'button[data-k], summary[data-k], a[data-k], [role][data-k]';
  /** @type {{ el: HTMLElement, by: any, x: number, y: number } | null} */
  let down = null;
  const goes = (e, el) => { root.S88Pressed = el || null; down = el ? { el, by: e, x: e.clientX, y: e.clientY } : null; };
  /** what stands now where the button that went down was */
  const instead = at => { const was = down; down = null; return was && !was.el.isConnected && !was.by.defaultPrevented && at?.dataset.k === was.el.dataset.k && !at.disabled ? was : null; };
  addEventListener('pointerdown', e => goes(e, e.isPrimary && !e.button && e.target.closest?.(BUTTON)), true);
  addEventListener('pointercancel', () => { down = root.S88Pressed = null; }, true);
  addEventListener('pointerup', () => { root.S88Pressed = null; }, true);
  addEventListener('blur', e => { if (e.target === root) down = null; }, true);
  addEventListener('pointerup', e => {
    if (!down || down.by.pointerId !== e.pointerId) return;
    const at = /** @type {any} */ (document.elementFromPoint(e.clientX, e.clientY))?.closest(BUTTON), was = instead(at);
    // (on the same button as it went down on, however far the hand slid over it)
    if (was && !root.S88Plain?.dragging) at.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: root, detail: 1, clientX: e.clientX, clientY: e.clientY }));
  }, true);
  addEventListener('keydown', e => { if (e.key === ' ' && !e.repeat) goes(e, e.target.closest?.(BUTTON)); }, true);
  addEventListener('keyup', e => {
    if (e.key !== ' ' || !down || down.by.key !== ' ') return;
    const at = /** @type {any} */ (document.activeElement)?.closest(BUTTON);
    if (instead(at)) { e.preventDefault(); at.click(); }
  }, true);
}
/** Whether the keyboard has gone to this control, so that Space and Return press it. One that was pressed with the pointer has them only
 *  after the keyboard has moved: a person who has muted a track with the mouse, and presses Space, wants the song to play. (The browser
 *  says :focus-visible of it as soon as any key is down.) */
const reached = el => !!el?.matches?.(':focus-visible') && !byHand;

/** whether a key belongs to the field that it was pressed in. A fader has the keys that turn it, and the others are the page's */
function inField(e) {
  const f = e.target.closest?.('input, select, textarea, [contenteditable]');
  if (!f) return false;
  // (a menu that was used last has nothing to cut, copy, delete or undo: those are the page's)
  if (f.matches('select, input[type=checkbox], input[type=radio]') && !/^Arrow/.test(e.key) && (e.metaKey || e.ctrlKey || /^(Backspace|Delete)$/.test(e.key))) return false;
  return f.type !== 'range' || /^(Arrow|Page|Home$|End$)/.test(e.key);
}

function match(e) {
  const combo = eventCombo(e);
  if (!combo) return null;
  const b = bindings();
  for (const [action, want] of Object.entries(b)) {
    if (want && normCombo(want) === combo) return action;
  }
  // Treat '+' equivalently to '=' for zoomIn across keyboard layouts
  if (e && e.key === '+' && !e.metaKey && !e.ctrlKey && !e.altKey) {
    for (const [action, want] of Object.entries(b)) {
      if (normCombo(want) === '=') return action;
    }
  }
  return null;
}

let liveEl = null;
/** the one element whose words are read aloud. It is there from the start: words that come together with their element are often not read */
let saidAt = 0, /** @type {string[]} */ saidNow = [];
// (and what a new key brings is said by itself)
if (typeof document !== 'undefined') document.addEventListener('keydown', () => { saidAt = 0; }, true);
function live() {
  if (liveEl?.isConnected) return liveEl;
  liveEl = document.getElementById('s88-live');
  if (!liveEl) {
    liveEl = document.createElement('div');
    liveEl.id = 's88-live';
    liveEl.className = 'where';
    liveEl.setAttribute('role', 'status');
    liveEl.setAttribute('aria-live', 'polite');
    liveEl.setAttribute('aria-atomic', 'true');
    document.body.append(liveEl);
  }
  return liveEl;
}
if (typeof document !== 'undefined') { if (document.body) live(); else document.addEventListener('DOMContentLoaded', live, { once: true }); }
function announce(text) {
  if (typeof document === 'undefined' || !document.body || !text) return;
  live();
  // Toggle text cleanly so repeated identical announcements still fire for screen readers. What is said in one moment is said
  // together: "Added Keys. Library", or the last would put away the others before they were read
  const s = String(text), now = Date.now();
  if (now - saidAt > 400) { saidNow = []; saidAt = now; }
  saidNow = [...saidNow.filter(q => q !== s), s];
  const all = saidNow.join('. ');
  liveEl.textContent = '';
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => { if (liveEl) liveEl.textContent = all; });
  else liveEl.textContent = all;
}

function onChange(fn) {
  if (typeof fn === 'function') listeners.add(fn);
  return () => listeners.delete(fn);
}

const api = {
  PRESETS,
  PRESET_NAMES,
  preset,
  setPreset,
  bindings,
  overrides,
  override,
  clearOverrides,
  comboOf,
  /** the keys that do ACTION, as a menu shows them */
  keysOf: action => formatCombo(comboOf(action)) || null,
  formatCombo,
  eventCombo,
  normCombo,
  match,
  inField,
  reached,
  announce,
  onChange,
};

root.S88Keymaps = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
