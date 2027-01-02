// A family is one page of headed rows. Moving the hand never writes the track.
(function (W) {
'use strict';
const { h, icon, action } = W.S88Plain, msg = W.S88L10n.t;
const command = 'track.instrument';
// In catalog order, independent of the language of the names.
const familyArt = [
  ['PIANO', 'chord'], ['GUITAR', 'pick'], ['PLUCK', 'bass'], ['BOW', 'line'],
  ['FLUTE', 'line'], ['BRASS', 'line'], ['ORGAN', 'chord'], ['BELL', 'strike'],
  ['KIT', 'beat'], ['VOICE', 'words'], ['RACK', 'line'], ['SPECTRA', 'held'], ['SAMPLE', 'note']
];

// A more specific drawing where the design system has one.
 /** @type {Record<string, string>} */
const kindArt = {
  'electric-pianos': 'FM', 'harpsichords-clavs': 'PIANO', 'synth-tape-keys': 'SAMPLE',
  'lutes-folk': 'PLUCK', 'harps-zithers': 'PLUCK', 'synth-basses': 'OSC', 'acid-basses': 'SHAPER',
  'synth-strings': 'VECTOR', 'clarinets': 'WIND', 'double-reeds': 'WIND', 'saxophones': 'WIND',
  'free-reeds': 'SQUEEZE', 'barred-mallets': 'STRUCK', 'gongs-glass-plates': 'PHYS',
  'electronic-kits': 'DRUM', 'single-drums': 'DRUM', 'world-drums': 'HAND', 'hand-percussion': 'HAND',
  'choirs': 'FORMANT', 'speech-mechanical': 'WILD', 'wave-cubes': 'TABLE',
  'leads-plucks': 'OSC', 'synth-pads': 'VECTOR', 'chip-synths': 'PD', 'song-studios': 'STUDIO',
  'drones': 'ADD', 'hits-sweeps': 'AUDIO', 'machines': 'WILD',
  'synth-labs': 'OSC', 'samplers': 'SAMPLE', 'sample-keys': 'PIANO', 'sample-strings': 'BOW', 'sample-winds-brass': 'WIND',
  'sample-drums': 'DRUM', 'sample-percussion': 'HAND', 'sample-voices-synths': 'VOICE',
  'sample-found': 'AUDIO',
};
/** @type {Record<string, string>} */
const entryArt = {
  'sample-harps': 'PLUCK', 'sample-free-reeds': 'SQUEEZE', 'pizzicato-strings': 'PLUCK',
  'piano-resonances': 'PIANO', 'voice-effects': 'VOICE', 'speech-synth': 'VOICE',
  'vocoder-and-robot-choir': 'FORMANT', 'percussion-kits': 'KIT', 'synth-keys': 'PIANO',
  'lab-fm': 'FM', 'lab-rack': 'RACK', 'lab-cubic': 'TABLE', 'lab-drums': 'KIT',
  'sample-organs-reeds': 'ORGAN', 'sample-mallets-bells': 'BELL', 'sample-guitars': 'GUITAR',
  'sample-basses': 'PLUCK', 'sample-brass': 'BRASS', 'sample-synths': 'OSC',
  'sample-metal-wood-perc': 'STRUCK', 'sample-fx-objects': 'WILD', 'fm-and-digital-bass': 'FM',
  'sub-organ-brass': 'ORGAN', 'synth-pluck': 'PLUCK', 'synth-vowel-voice': 'FORMANT',
};

/** @param {number} index @param {InstrumentEntry} [entry] */
function symbolFor(index, entry) {
  return entry && (entryArt[entry.id] || kindArt[entry.kind]) || familyArt[index]?.[0] || 'OSC';
}
if (typeof module !== 'undefined') module.exports = symbolFor;

/** Only used for suggestions after the catalog's own search has found nothing.
 * @param {string} query @param {InstrumentEntry[]} entries */
function nearest(query, entries) {
  /** @param {string} s */
  const fold = s => s.normalize('NFD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '').slice(0, 64);
  const q = fold(query);
  /** @param {string} name */
  function distance(name) {
    let prev = Array.from({ length: q.length + 1 }, (_, i) => i);
    for (const c of fold(name)) {
      const row = [(prev[0] ?? 0) + 1];
      for (let i = 0; i < q.length; i++) row.push(Math.min((row[i] ?? 0) + 1,
        (prev[i + 1] ?? 0) + 1, (prev[i] ?? 0) + Number(q[i] !== c)));
      prev = row;
    }
    return prev[q.length] ?? 0;
  }
  return entries.map(entry => ({ entry, score: distance(entry.name) }))
    .sort((a, b) => a.score - b.score).slice(0, 3);
}

W.S88InstrumentPicker = (g, catalog, t, origin, address, closed) => {
  const host = W.S88Plain.instruments;
  if (!host) throw Error('Missing instrument picker host');
  const { commands: C, model: M } = host;
  const B = g.browse, families = catalog.families();
  const params = new URLSearchParams(address.split('@')[1]);
  const requested = Number(params.get('t')) - 1;
  if (M.song.tracks[requested]) t = requested;
  const track = M.song.tracks[t];
  if (!track) throw Error();
  const first = catalog.of(track);
  // Only restore across our own choices. A recording or another edit made
  // while the dialog is open must never be rolled back with the sound.
  const { ops: O } = g.pickerSong, opening = first && O.clone(M.song);
  let expected = opening, changed = false;
  let current = first;
  const held = catalog.get(params.get('id') || '');
  let family = params.get('family') ?? held?.family ?? first?.entry.family ?? '';
  /** @type {InstrumentHit | null} */
  let hand = held ? { entry: held } : params.has('family') ? null : first;
  let busy = false, gone = false, playing = g.playing();
  const dialog = document.createElement('dialog');
  dialog.setAttribute('class', 'pl ip-picker');
  dialog.setAttribute('aria-label', msg('instruments-choose'));
  const search = document.createElement('input');
  search.type = 'search';
  search.setAttribute('class', 'pl-in');
  search.placeholder = msg('instruments-search');
  search.setAttribute('aria-label', search.placeholder);
  search.value = params.get('q') || '';
  const done = action(msg('instruments-done'), { onclick: () => close(true) }, { variant: 'primary' });
  const up = h('button', { type: 'button', class: 'pl-b ip-up', onclick: () => view('') }, icon('back1'), msg('instruments-all'));
  const title = h('h2', { tabindex: -1 });
  const viewport = W.visualViewport;
  function fit() {
    if (!viewport) return;
    const phone = W.innerWidth <= 820;
    dialog.style.height = phone ? viewport.height + 'px' : '';
    dialog.style.top = phone ? viewport.offsetTop + 'px' : '';
  }
  viewport?.addEventListener('resize', fit);
  viewport?.addEventListener('scroll', fit);
  fit();
  const back = first && action(msg('instruments-back', { name: first.entry.name }), {
    class: 'ip-back', onclick: () => { if (first) void choose(first, true); }
  });
  const status = h('div', { role: 'status', class: 'ip-status' });
  const list = h('div', { class: 'ip-list' });
  const sounds = h('div', { class: 'ip-sounds', role: 'group' });
  let expanded = '';
  dialog.append(h('div', { class: 'ip-top' }, search, done),
    h('div', { class: 'ip-line' }, up, title, back), status, list);
  /** @type {HTMLElement[]} */ let buttons = [];
  /** @type {Map<HTMLElement, InstrumentHit>} */ const hits = new Map();
  /** @type {Map<HTMLElement, InstrumentHit>} */ const players = new Map();
  /** @type {Set<Element>} */ const loaded = new Set();
  /** @param {Element} img @param {string} src */
  function load(img, src) {
    loaded.add(img);
    img.setAttribute('src', src);
  }
  const eye = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(rows => {
    for (const row of rows) if (!gone && list.contains(row.target)) {
      const img = row.target, src = img.getAttribute('data-src');
      if (row.isIntersecting && src) load(img, src);
      else unload(img);
    }
  }, { root: list, rootMargin: '480px 0px' });
  /** @param {Element} img */
  function unload(img) {
    if (!loaded.delete(img)) return;
    img.removeAttribute('src');
    img.parentElement?.classList.remove('pictured');
  }

  function locate() {
    const q = new URLSearchParams({ t: String(t + 1), family });
    if (hand) q.set('id', hand.entry.id);
    if (search.value) q.set('q', search.value);
    try { history.replaceState(history.state, '', '#instruments@' + q); } catch { /* embedded host */ }
  }
  /** @param {InstrumentFamily} f @param {string | null} src @param {InstrumentEntry} [entry] */
  function art(f, src, entry) {
    const image = h('span', { class: 'ip-art', 'aria-hidden': 'true', style: { '--c': f.color } },
      icon('synth:' + symbolFor(families.indexOf(f), entry), 72));
    if (src) {
      const img = h('img', { 'data-src': src, alt: '', decoding: 'async', loading: 'lazy', width: 240, height: 180,
        onload: () => image.classList.toggle('pictured', img.hasAttribute('src')), onerror: () => { if (img.hasAttribute('src')) { eye?.unobserve(img); unload(img); img.remove(); } } });
      image.append(img);
      if (eye) eye.observe(img); else load(img, src);
    }
    return image;
  }
  /** @param {InstrumentHit} hit */
  const chosen = hit => current?.entry.id === hit.entry.id;
  /** @param {InstrumentHit} hit */
  const soundOf = hit => hit.sound ?? (chosen(hit) ? current?.sound : undefined) ?? 0;
  /** @param {InstrumentHit} hit */
  const args = hit => ({ t, id: hit.entry.id, ...(hit.entry.sounds.length ? { sound: soundOf(hit) } : {}) });
  /** @param {InstrumentHit} hit */
  const key = hit => 'instrument:' + t + ':' + hit.entry.id + ':' + soundOf(hit);
  function hearing() {
    for (const [b, hit] of players) {
      const on = B.on === key(hit);
      if (b.getAttribute('aria-pressed') === String(on)) continue;
      b.setAttribute('aria-pressed', String(on));
      b.setAttribute('aria-label', msg(on ? 'instruments-stop' : 'instruments-play', { name: hit.entry.name }));
      b.replaceChildren(on ? W.S88Plain.sign('stop') || icon('power') : icon('play'));
    }
  }
  const unwatch = B.watchHearing(hearing);
  const transport = () => {
    const on = g.playing();
    if (on && !playing) C.exec('library.hush');
    playing = on;
  };
  M.statusTo.add(transport);
  /** @param {InstrumentHit} hit */
  function play(hit) {
    const id = key(hit), a = args(hit);
    const stop = B.on === id;
    C.exec('library.hush');
    if (stop) return;
    playing = g.playing();
    hold(hit);
    const phrase = familyArt[families.findIndex(f => f.id === hit.entry.family)]?.[1] || 'line';
    void B.audition({ id, name: hit.entry.name, track: t, phrase,
      async instrumentOps(s) {
        // Ask for the same ops as a choice, with the audition's one track as context.
        // Only choose() dispatches to the document.
        const tr = s.tracks[0], pat = tr?.patterns[0];
        if (!tr || !pat) throw Error(msg('instruments-load'));
        const ctx = { ...C.ctx(), s, t: 0, tr, p: 0, pat, drum: tr.mode === 3, mono: tr.mode === 1 || tr.mode === 2 };
        const ops = await C.get(command)?.run?.(ctx, { ...a, t: 0 });
        if (!Array.isArray(ops)) throw Error(C.whyNot(command, a) || msg('instruments-load'));
        return ops;
      }
    });
  }
  /** @param {InstrumentHit} hit @param {boolean} [restore] */
  async function choose(hit, restore = false) {
    if (busy) return;
    C.exec('library.hush');
    status.classList.remove('ip-spoken');
    status.textContent = '';
    let notice = '';
    const a = args(hit);
    if (restore || !chosen(hit) || current?.sound !== soundOf(hit)) {
      busy = true;
      try {
        if (expected && !O.equal(expected,M.song)) expected = null;
        if (restore) {
          if (!expected || !opening || C.exec('song.load', { song: opening, back: true }, { label: back?.textContent || command }) === false) {
            status.textContent = msg('instruments-changed');
            return;
          }
        } else if (!C.when(command, a) || await C.exec(command, a, {
          instrumentNotice: text => { notice = text; }
        }) === false) {
          status.textContent = C.whyNot(command, a) || msg('instruments-load');
          return;
        }
        if (expected) expected = O.clone(M.song);
        changed = !restore;
        current = { entry: hit.entry, sound: soundOf(hit) };
        g.paint();
      } catch {
        status.textContent = msg('instruments-load');
        return;
      } finally { busy = false; }
    }
    if (gone) { if (notice) g.say(notice); return; }
    if (restore) view(hit.entry.family, hit);
    else hold(hit);
    status.textContent = notice || msg('instruments-chosen', { name: hit.entry.sounds[soundOf(hit)]?.name || hit.entry.name });
    status.classList.toggle('ip-spoken', !notice);
  }

  /** @param {InstrumentHit | null} hit */
  function hold(hit) {
    hand = hit;
    const { entry } = hit || {};
    for (const [button, item] of hits) {
      button.setAttribute('aria-pressed', String(chosen(item)));
      button.classList.toggle('in-hand', entry?.id === item.entry.id);
    }
    if (back && first) back.hidden = !changed;
    const focused = sounds.contains(document.activeElement);
    const tile = inHand()?.parentElement;
    if (entry?.id !== expanded) expanded = '';
    sounds.remove();
    sounds.replaceChildren();
    if (entry && tile && entry.sounds.length > 1) {
      // A full grid row immediately follows the active item, including in Tab order.
      tile.after(sounds);
      const label = msg('instruments-sounds', { name: entry.name });
      sounds.setAttribute('aria-label', label);
      const variants = h('div', { class: 'ip-variants' }, ...entry.sounds.map((s, sound) =>
        h('button', { type: 'button', class: 'pl-b', 'data-sound': sound,
          'aria-pressed': String(current?.entry.id === entry.id && sound === current.sound),
          onclick: () => choose({ entry, sound }) }, s.name)));
      if (entry.sounds.length > 6) {
        variants.hidden = expanded !== entry.id;
        const toggle = h('button', { type: 'button', class: 'pl-b', 'aria-expanded': String(!variants.hidden),
          onclick: () => {
            variants.hidden = !variants.hidden;
            expanded = variants.hidden ? '' : entry.id;
            toggle.setAttribute('aria-expanded', String(!variants.hidden));
          } }, label, icon('down', 18));
        sounds.append(toggle);
      } else sounds.append(h('strong', null, entry.name));
      sounds.append(variants);
      if (focused && hit) variants.querySelectorAll('button')[soundOf(hit)]?.focus();
    }
    hearing();
    locate();
  }
  /** @param {InstrumentFamily} f @param {InstrumentHit} hit */
  function tile(f, hit) {
    const { entry } = hit;
    const button = h('button', { type: 'button', class: 'ip-tile', 'data-entry': entry.id,
      'aria-keyshortcuts': 'Enter Space',
      onclick: () => choose(hit) }, art(f, entry.picture, entry), h('span', { class: 'ip-label' }, entry.name));
    const player = h('button', { type: 'button', class: 'pl-b ip-play', onclick: () => play(hit) });
    hits.set(button, hit);
    players.set(player, hit);
    buttons.push(button);
    return h('div', { class: 'ip-item' }, button, player);
  }
  /** @param {InstrumentFamily} f */
  function cover(f) {
    const count = f.kinds.reduce((n, k) => n + k.entries.length, 0);
    const button = h('button', { type: 'button', class: 'ip-tile', 'aria-current': String(current?.entry.family === f.id), 'data-family': f.id, onclick: () => view(f.id) },
      art(f, f.picture), h('span', { class: 'ip-label' }, f.name, h('span', null, String(count))));
    buttons.push(button);
    return button;
  }
  /** @param {string} name @param {HTMLElement[]} items */
  function row(name, items) {
    if (!items.length) return;
    list.append(h('section', null, name && h('h3', null, name), h('div', { class: 'ip-grid' }, items)));
  }
  function clearList() {
    eye?.disconnect();
    for (const img of loaded) unload(img);
    buttons = [];
    hits.clear();
    players.clear();
    list.replaceChildren();
    sounds.replaceChildren();
  }
  function draw() {
    clearList();
    list.scrollTop = 0;
    const q = search.value.trim(), f = families.find(item => item.id === family);
    up.hidden = !q && !f;
    title.textContent = q ? msg('instruments-results') : f?.name || msg('instruments-all');
    status.classList.remove('ip-spoken');
    status.textContent = '';
    if (q) {
      const found = catalog.find(q);
      status.textContent = found.length ? msg('instruments-count', { n: found.length }) : msg('instruments-none');
      status.classList.toggle('ip-spoken', !!found.length);
      /** @type {Map<string, InstrumentHit[]>} */ const groups = new Map();
      for (const hit of found.length ? found : nearest(q, catalog.all())) {
        const id = hit.entry.family;
        if (!groups.has(id)) groups.set(id, []);
        groups.get(id)?.push(hit);
      }
      for (const [id, group] of groups) {
        const home = families.find(item => item.id === id);
        if (home) row(home.name, group.map(hit => tile(home, hit)));
      }
    } else if (f) {
      for (const kind of f.kinds) row(kind.name, kind.entries.map(entry => tile(f, { entry })));
    } else row('', families.map(cover));
    hold(hand && buttons.some(b => hits.get(b)?.entry.id === hand?.entry.id) ? hand : null);
  }
  const inHand = () => buttons.find(b => hand && hits.get(b)?.entry.id === hand.entry.id);
  /** @param {string} id @param {InstrumentHit | null} [hit] */
  function view(id, hit = null) {
    search.value = '';
    family = id;
    hand = hit;
    draw();
    (inHand() || buttons[0] || done).focus();
  }
  search.addEventListener('input', () => { hand = null; family = ''; draw(); });
  dialog.addEventListener('keyup', ev => ev.stopPropagation());
  dialog.addEventListener('keydown', ev => {
    ev.stopPropagation();
    if (ev.isComposing || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    if (ev.key === 'Escape') { ev.preventDefault(); close(true); return; }
    const from = ev.target instanceof HTMLElement ? ev.target : null;
    if (from === search) {
      if (ev.key === 'ArrowDown' || ev.key === 'Enter') {
        ev.preventDefault();
        const button = inHand() || buttons[0];
        if (ev.key === 'Enter') button?.click(); else button?.focus();
      }
      return;
    }
    if (!from) return;
    const i = buttons.indexOf(from);
    if (i < 0) return;
    const hit = hits.get(from);
    if (ev.key === ' ' && hit) { ev.preventDefault(); if (!ev.repeat) play(hit); return; }
    if (ev.key === 'Enter') { ev.preventDefault(); if (!ev.repeat) from.click(); return; }
    if (!ev.key.startsWith('Arrow')) return;
    ev.preventDefault();
    // Each headed row has its own grid. Find the nearest column on the next visual line.
    const dir = ev.key === 'ArrowLeft' || ev.key === 'ArrowUp' ? -1 : 1;
    let next = buttons[i + dir];
    if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') {
      const rect = from.getBoundingClientRect();
      let j = i + dir;
      while (buttons[j]?.getBoundingClientRect().top === rect.top) j += dir;
      next = buttons[j];
      if (next) {
        const y = next.getBoundingClientRect().top;
        for (let b = buttons[j]; b && b.getBoundingClientRect().top === y; b = buttons[j += dir]) {
          if (Math.abs(b.getBoundingClientRect().left - rect.left) < Math.abs(next.getBoundingClientRect().left - rect.left)) next = b;
        }
      }
    }
    if (next) { next.focus(); hold(hits.get(next) || null); }
    else if (ev.key === 'ArrowUp') search.focus();
  });
  /** @param {boolean} leave */
  function close(leave) {
    if (gone) return;
    gone = true;
    viewport?.removeEventListener('resize', fit);
    viewport?.removeEventListener('scroll', fit);
    clearList();
    M.statusTo.delete(transport);
    unwatch();
    B.end();
    dialog.close?.();
    dialog.remove();
    const goBack = leave && history.state?.instrumentPicker;
    closed(goBack ? base.slice(1) : undefined);
    if (leave) {
      try {
        if (goBack) history.back();
        else history.replaceState(history.state, '', base);
      } catch { closed(); }
    }
    if (origin?.isConnected && origin.getClientRects().length) origin.focus({ preventScroll: true });
    else {
      const owner = origin?.ownerDocument || document;
      const names = Array.from(owner.querySelectorAll('button')).filter(b => b.dataset.k === 'instrument.pick.' + t && b.getClientRects().length);
      const name = names.find(b => b.closest('.nroom')) || names[0];
      name?.focus({ preventScroll: true });
    }
  }
  dialog.addEventListener('cancel', e => { e.preventDefault(); close(true); });
  dialog.addEventListener('click', e => { if (e.target === dialog) close(true); });
  const base = history.state?.under ?? (address ? g.pickerBase?.() || '#song' : W.location?.hash ?? '#song');
  if (!address || !history.state?.instrumentPicker) {
    try {
      if (address) history.replaceState(history.state, '', base);
      history.pushState({ instrumentPicker: true, under: base }, '', '#instruments');
    } catch { /* embedded host */ }
  }
  C.exec('library.hush');
  document.body.append(dialog);
  draw();
  const target = innerWidth <= 820 ? title : search;
  target.setAttribute('autofocus', '');
  dialog.showModal?.();
  target.focus({ preventScroll: true });
  inHand()?.scrollIntoView({ block: 'center' });
  if (origin && !W.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    const r = origin.getBoundingClientRect(), box = dialog.getBoundingClientRect();
    dialog.style.transformOrigin = (r.left + r.width / 2 - box.left) + 'px ' + (r.top + r.height / 2 - box.top) + 'px';
    dialog.animate?.([{ transform: 'scale(.82)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 180, easing: 'ease-out' });
  }
  return () => close(false);
};
})(window);
