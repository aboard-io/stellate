// THE LIBRARY'S SPACE, AND WHAT A THING IN IT LOOKS LIKE. The Map (ui/surface-atlas.js) and the library beside the song
// (ui/finder.js) both show the space of ui/library-source.js, and both draw a chosen thing with the preview here: its name,
// what can be done with it, and then what it is. Loaded when one of them is first opened. Defines S88LibraryView:
//   load(g, files)              the page's lists, and the files that every view needs (and FILES)
//   catalog(options, pictures)  the space, made from those lists
//   previews(host)              a function (node, box, how) that draws a thing, and gives back what closes it
(function (W) {
'use strict';
const { h, icon } = W.S88Plain, msg = W.S88L10n.t;
// Each word by its whole id, so that a tool that reads this file finds it (docs/LANGUAGES.md).
const READING = {
  defines: 'genre-reading-defines', how: 'genre-reading-how', rhythm: 'genre-reading-rhythm', melody: 'genre-reading-melody',
  harmony: 'genre-reading-harmony', instruments: 'genre-reading-instruments', form: 'genre-reading-form', production: 'genre-reading-production',
  story: 'genre-reading-story', who: 'genre-reading-who', where: 'genre-reading-where', when: 'genre-reading-when',
  from: 'genre-reading-from', led: 'genre-reading-led', hear: 'genre-reading-hear', cannot: 'genre-reading-cannot',
  articles: 'genre-reading-articles', sources: 'genre-reading-sources', sure: 'genre-reading-sure', own: 'genre-reading-own',
};
const exec = (id, args, how) => W.S88C.exec(id, args, how);
const song = () => W.S88.song;
const address = (id, open = false) => '#map/' + (open ? 'in/' : 'at/') + encodeURIComponent(id);
const live = id => id === 'song' || id.startsWith('song/');
// (scripts loaded by Rooms run in order, so their downloads may start together)
const need = (...files) => Promise.all(files.map(f => W.S88Rooms.need(f)));

async function load(g, files = []) {
  const json = f => fetch(f + '/index.json')
    .then(r => r.ok ? r.json() : []).catch(() => []);
  const [songs, films, photos, book] = await Promise.all([
    json('songs'), json('clips'), json('photos'), g.bookReady, g.browse.ready(), g.indexReady,
    W.S88L.presetsReady('patches'),
    need('atlas-parts.mjs', ...files, 'library-song.js', 'library-source.js',
      'library-preview.js', 'lib/atlas/look.css', 'library-view.css')
  ]);
  // (the list is on screen by now: what makes its pictures is run a piece at a time, so that no key waits)
  await W.S88Later?.gently(['os/core/micro-pix.js', 'os/core/micro-pictures.js', 'os/app/spl-catalog.js', 'os/app/video.js', 'os/app/art.js', 'chapter.js']);
  W.S88App.vid.setLibrary(films);
  W.S88App.art.setPhotos(photos);
  const docs = g.index || [];
  const paths = new Map(docs.map(d => ['docs/' + (d.path || d.name) + '.md', d]));
  return { g, songs, films, photos, book, docs, song, browse: g.browse,
    folders: W.S88LibraryFamilies, l10n: W.S88L10n,
    read: path => g.readChapter(paths.get(path)), searchDocs: W.S88Chapter.search };
}

/** the picture of a thing by its icon's name, as the lists and the previews have it */
function sign(name, size) {
  if (/^synth:/.test(name || '')) return h('span', { class: 'ic' }, icon(name, size + 2));
  return h('span', { class: 'ic', 'aria-hidden': 'true', html: name && W.S88Icons.svg(name, size) || '' });
}

/** without the song that is open in it, if { song: false } */
function catalog(options, pictures, own = {}) {
  const patches = new Map((W.S88L.loadPresets('patches') || [])
    .map(p => [p.name.toUpperCase(), p]));
  const patchOf = e => {
    const p = e.item?.kind === 'patches'
      ? patches.get((e.item.name || e.name).toUpperCase()) : null;
    return p ? p.patch || p : p;
  };
  const images = new Map();
  function picture(e) {
    if (!e) return '';
    if (images.has(e.id)) return images.get(e.id);
    if (['room', 'studios', 'racks', 'learn'].includes(e.shelf) && W.S88Shelf.pictured(e.src))
      return 'kit/shelf/' + W.S88Shelf.thumb(e.src) + '.webp';
    const p = patchOf(e);
    return p ? wave(e, p) : '';
  }
  // An SVG inside a canvas image cannot inherit the page's model colours.
  // (whichever sheet they are in: a build joins them into one)
  const modelRules = () => [...document.styleSheets].filter(s => s.href)
    .flatMap(s => [...s.cssRules]).map(r => r.cssText).filter(t => /\.mp\b(?!-)/.test(t)).join('\n');
  let modelStyle;
  function wave(e, p) {
    const patch = W.S88.patch(structuredClone(p));
    const model = W.S88.layers(patch).filter(o => o.type !== 'OFF' && o.level > 0)
      .map(o => W.S88LibraryPreview.instrument(o, patch, pictures)).find(Boolean);
    const svg = (model || pictures.wavePic({ patch }, '#3566bf')).firstChild;
    if (model) {
      const style = document.createElementNS(svg.namespaceURI, 'style');
      style.textContent = modelStyle ??= modelRules();
      svg.prepend(style);
    }
    svg.setAttribute('width', '512');
    svg.setAttribute('height', '256');
    const url = 'data:image/svg+xml,' +
      encodeURIComponent(new XMLSerializer().serializeToString(svg));
    images.set(e.id, url);
    return url;
  }
  // The other sounds (kits, saved voices, models) have no patch in
  // the index. Ask for the same track as Hear, without starting playback.
  async function poster(e) {
    if (e?.shelf === 'pictures') {
      const url = await W.S88DawVideo.poster(e);
      images.set(e.id, url);
      return url;
    }
    if (e?.shelf !== 'sounds' || !e.hear) return '';
    try {
      const tr = (await options.browse.sample(e)).tracks[0];
      const p = tr.mode === 3 ? tr.kit?.[0] : tr.patch;
      return p ? wave(e, p) : '';
    } catch { return ''; }
  }
  // A song's file has the names of its tracks in capitals. The page writes them as it writes all names.
  const calm = x => typeof x === 'string' ? (/[A-Z]{2}/.test(x) ? options.g.nice(x) : x)
    : Array.isArray(x) ? x.map(calm)
      : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, calm(v)])) : x;
  async function sheet(n, data) {
    if (n.kind === 'genre') {
      const page = W.S88LibraryPreview.genre(n, data, msg, options.g.nice);
      try {
        await W.S88Later?.sure();
        const [{ reading }, { script }, text] = await Promise.all([import('./library-kinds/stellate/genre.mjs'),
          import('./library-kinds/stellate/spl.mjs'), fetch(W.S88LibraryPreview.script(data)).then(r => r.ok ? r.text() : '')]);
        page.parts.unshift(...reading(script(text).lets.reading, k => msg(READING[k])));
      } catch { /* What the catalog says of it still works offline. */ }
      return page;
    }
    const path = n.disk ? 'songs/' + n.disk.file : n.entry?.src?.path;
    if (!path || !/\.(json|spl)$/.test(path)) return;
    try {
      await W.S88Later?.sure();
      const reader = await import('./library-kinds/stellate/' + n.kind + '.mjs');
      if (!reader.read) return;
      const r = await fetch(path);
      if (!r.ok) return;
      const sheet = await reader.read({ text: await r.text(), name: path.split('/').pop(), path });
      return sheet && { ...sheet, facts: calm(sheet.facts), parts: calm(sheet.parts) };
    } catch { /* The catalog description still works offline. */ }
  }
  // (held upright, the boxes take the shape of the room under the bar; a phone that unfolds is wider than most)
  const upright = innerWidth / Math.max(1, innerHeight - 108);
  const aspect = innerWidth < innerHeight ? Math.min(0.9, Math.max(0.5, upright)) : 1.8;
  const arrangement = box => W.S88LibraryPreview.arrangement(options.song(), options.g, box);
  return W.S88LibrarySource.create({
    ...options, ...(own.song === false ? { song: null, name: msg('app-library') } : {}),
    aspect, patchOf, picture, poster, sheet, arrangement
  });
}

// A preview belongs to the view it is in. The view (host) says:
//   source, pictures, g    the space, the drawings of the page, the page's helpers
//   look()                 { type, ground } of its words
//   edit(ops)              a change to the sound in the preview, made by the command preview.edit
//   open(node, entry)      go into a studio, a lesson or a chapter
//   done({ whole, track }) something was put in the song, or (whole) the song is another one
//   draw(node, box)        a picture of its own, for what it draws better
//   keep()                 saves the song before another one takes its place
//   like(entry)            the sounds that are like it
//   corner(node, entry)    small buttons of its own, at the end of the line of the name
// and for each preview, how: { auto: 'press' | 'hear', focus }.
function previews(host) {
  const { g, pictures } = host;
  const source = { content: (...a) => host.source.content(...a) };
  let current; // the sound that can be changed now, or null

  async function documentView(n, box, focus) {
    await need('vendor/tlo/doc.js', 'lib/atlas/doc-view.css');
    const part = await source.content(n.id);
    const id = part.of || n.id;
    const page = part.of ? await source.content(id) : part;
    const lines = page.lines.slice();
    while (lines.length < page.total) lines.push(...(await source.content(id, lines.length)).lines);
    if (!box.isConnected) return;
    return W.S88AtlasDoc.mount(box, {
      reader: W.TLODoc, name: n.name, text: lines.join('\n'), at: part.at,
      focus, go: address => exec('go.to', { address }),
      ways: {
        link(href) {
          const to = W.S88Chapter.leads(href, id.slice(11));
          if (!to) return null;
          const link = address('lib/manual/' + to[0] + (to[1] ? '#' + to[1] : ''), true);
          return { href: link, id: link };
        },
        picture: src => /^(?!\/|\w+:)/.test(src) ? 'docs/' + src : null
      }
    });
  }

  function mount(n, box, how = {}) {
    if (!live(n.id) && !(n.more & 2)) return;
    const P = W.S88LibraryPreview, page = n.kind === 'manual';
    const entry = live(n.id) ? null : host.source.entry(n.id);
    const content = h('div', { class: 'map-content' });
    const acts = h('div', { class: 'map-acts', role: 'group', 'aria-label': n.name });
    const corner = h('div', { class: 'map-corner' }, host.corner?.(n, entry));
    const status = h('span', { role: 'status' });
    const head = h('header', { class: 'map-actions' },
      sign(live(n.id) ? 'pSong' : host.source.icon(n.id), 26), h('h2', {}, n.name), corner, acts, status);
    const body = h('section', { class: 'map-preview', 'aria-label': n.name }, head, content);
    box.append(body);
    const active = () => body.isConnected;
    function error(e) {
      status.textContent = msg('surface-this-did-not-open', { error: String(e.message || e) });
    }
    let reader, draft, unwatch, busy = false;
    // The track may change while the preview is open, so it is asked for each time.
    const target = () => host.target?.(entry) ?? P.target(entry, song().tracks, g.U.t);
    const pairOf = () => n.kind === 'picture' ? null : host.source.commands(n.id, { t: target() });
    const pair = pairOf(), media = n.kind === 'film' || n.kind === 'image';
    const editable = P.editable(entry);

    /** heard, or stopped if it is what is heard. With its settings as they are in the preview */
    async function hear() {
      if (g.browse.on === entry.id) {
        draft?.stop();
        return exec('library.hush');
      }
      return draft ? draft.hear() : exec('library.hear', { id: entry.id });
    }
    /** put in the song, or made the song */
    async function use(add) {
      if (n.kind === 'picture') {
        return W.S88DawVideo.loop(g, entry, null, (i, thing) => {
          const { cmd, args } = host.source.commands(n.id, { i, thing }).press;
          return active() && W.S88DawVideo.run(cmd, args);
        });
      }
      const now = pairOf(), before = song();
      draft?.stop();
      if (entry && g.browse.on === entry.id) exec('library.hush');
      // A saved preview has not selected its stock film or photo yet.
      if (media && (await exec(now.press.cmd, now.press.args) === false || !active())) return;
      const track = add ? before.tracks.length : target();
      const ok = add || draft?.changed ? await draft.put(track, add)
        : await P.perform(now, true, {
          exec, active: () => active() && song() === before,
          // (one step of undo brings the last song back; the Map saves it as well)
          keep: () => host.keep?.()
        });
      if (ok === false || !active()) return;
      host.done({ whole: !!now.keep, track: draft ? track : null });
    }
    const jobs = {
      hear, use: () => use(false), add: () => use(true),
      select: () => exec(pair.press.cmd, pair.press.args),
      open: () => live(n.id) ? exec(pair.press.cmd, pair.press.args) : host.open(n, entry)
    };
    async function act(job) {
      // (a sound may take a while to begin. It is not waited for, by a press that wants something else)
      if (!active() || busy || !jobs[job]) return;
      busy = job !== 'hear';
      status.textContent = '';
      try { await jobs[job](); }
      catch (e) { if (active()) error(e); }
      finally { if (job !== 'hear') busy = false; }
    }

    // ---- what can be done with it: the first is what Return and a double click do
    const whole = entry && ['songs', 'genres', 'commands'].includes(entry.shelf) || n.kind === 'song';
    const opens = live(n.id) || entry?.open || page && !how.focus;
    const uses = n.kind === 'picture' || media || !live(n.id) && !page && pair && (!entry || entry.use);
    const first = opens ? 'open' : uses ? 'use' : '';
    function useWord() {
      if (n.kind === 'picture') return msg('library-put-in-scene');
      if (media) return msg('library-put-in-slot');
      if (n.kind === 'genre') return msg('browse-write-a-song');
      if (entry?.shelf === 'commands') return msg('browse-do-it');
      if (whole) return msg('app-open');
      const track = song().tracks[target()];
      return track && msg('app-use-on', { name: g.nice(track.name) });
    }
    let hearing, using;
    function button(job, words, look = '') {
      return h('button', { type: 'button', class: 'pl-b ' + look, 'data-k': job,
        onclick: () => act(job) }, words);
    }
    function paintHear(on) {
      if (!hearing) return;
      hearing.replaceChildren(on ? h('i', { class: 'sq' }) : icon('audio', 17),
        on ? msg('app-stop') : msg('app-hear'));
      hearing.setAttribute('aria-pressed', String(on));
    }
    /** said again after a change in the page: another track may be the chosen one */
    function refresh() {
      if (!using) return;
      const words = useWord();
      using.hidden = !words;
      if (words && using.textContent !== words) using.textContent = words;
    }
    function buttons() {
      if (entry?.hear) {
        hearing = button('hear', '');
        unwatch = g.browse.watchHearing(id => paintHear(id === entry.id));
        paintHear(g.browse.on === entry.id);
      }
      if (uses) using = button('use', '', 'go');
      refresh();
      acts.append(...[
        hearing, using,
        opens && button('open', entry?.shelf === 'learn' && entry.src?.kind !== 'sound_page' ? msg('app-start') : msg('app-open'), uses ? '' : 'go'),
        media && button('select', msg('library-select', { name: n.name }), 'pl-q'),
        draft && entry.shelf === 'sounds' && song().tracks.length < W.S88App.maxTracks()
          && button('add', msg('library-add-to-song'), 'pl-q'),
        host.like && entry?.hear && ['sounds', 'racks'].includes(entry.shelf) || entry?.item && ['waves', 'recordings'].includes(entry.item.kind)
          ? h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'alike', onclick: () => host.like(entry) }, msg('alike-sounds-like-this')) : '',
        n.kind === 'genre' && h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'change',
          onclick: () => g.enter('room:compose?genre=' + entry.src.raw.name) }, msg('app-change-it-first'))
      ].filter(Boolean));
      if (entry?.id) recordOf(entry.id);
    }
    // a sound that the Synth Book has a record of: a way to it
    async function recordOf(id) {
      const r = await W.S88SynthbookDesk.find(id);
      if (r && active()) acts.append(h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'record',
        onclick: () => W.S88C.exec('synthbook.record', { value: id }) }, msg('synthbook-its-record')));
    }

    async function draw() {
      if (page) return documentView(n, content, !!how.focus);
      const own = host.draw?.(n, content);
      if (own) return own;
      const about = entry?.about || n.note || '';
      if (editable) {
        content.append(h('p', {}, about));
        const phrase = await g.browse.sample(entry);
        if (!active()) return;
        draft = P.editor(entry, phrase, content, g, pictures,
          ops => active() && draft === current && host.edit(ops));
        current = draft;
        return;
      }
      const data = live(n.id) ? {} : await source.content(n.id);
      if (!active()) return;
      if (data.sheet) {
        await need('lib/atlas/sheet-view.css');
        if (!active()) return;
        const { type: u, ground } = host.look();
        return W.S88AtlasSheetView.mount(content, { sheet: data.sheet, u, ground, focus: !!how.focus });
      }
      content.append(h('p', {}, about));
      const url = data.url || host.source.picture(n.id);
      if (url) content.append(h('img', { src: url, alt: '' }));
    }
    // A pinch, a saved address and a selection in Columns preview silently.
    // Mount the draft before playing, so the first note and every edit share it.
    function start() {
      if (!active()) return;
      buttons();
      if (host.shown?.() === false) return; // (the library was closed while this was made)
      const job = entry?.hear && !(how.auto === 'press' && whole) ? 'hear'
        // (a command is only done by its own button)
        : how.auto === 'press' && entry?.shelf !== 'commands' ? media ? 'select' : first : '';
      if (how.auto && job && !(job === 'hear' && g.browse.on === entry.id)) queueMicrotask(() => act(job));
    }
    draw().then(view => {
      if (!active()) return view?.close();
      reader = view;
      if (editable) start();
    }).catch(e => {
      if (!active()) return;
      error(e);
      if (editable) buttons();
    });
    if (!editable) {
      if (page && how.focus) head.hidden = true; // (opened on the Map, a chapter has the whole window)
      else start();
    }
    return { act, refresh, first,
      close() {
        unwatch?.();
        draft?.close();
        if (current === draft) current = null;
        reader?.close();
        body.remove();
        if (entry && g.browse.on === entry.id) exec('library.hush');
      } };
  }
  return { mount, current: () => current };
}

W.S88LibraryView = { load, need, catalog, previews, sign };
})(window);
