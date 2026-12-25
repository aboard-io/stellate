// The song's Map. Atlas draws and navigates. Only the page knows the
// selected track, how to keep a song, and how to open an editor.
(function (W) {
'use strict';
const { h, choice } = W.S88Plain, msg = W.S88L10n.t;
const exec = (id, args, how) => W.S88C.exec(id, args, how);
const song = () => W.S88.song;
const live = id => id === 'song' || id.startsWith('song/');
const manual = n => n.kind === 'manual';
const address = (id, open = false) =>
  '#map/' + (open ? 'in/' : 'at/') + encodeURIComponent(id);
const button = (name, onclick, label) =>
  h('button', { type: 'button', onclick, 'aria-label': label }, name);

async function load(g) {
  // Scripts loaded by Rooms have async=false. Start their downloads together.
  const files = ['reading', 'sheet', 'space', 'scene', 'commands', 'model',
    'gl', 'atlas', 'columns', 'columns-view', 'access', 'doc-view',
    'sheet-view', 'text-view', 'source-song'].map(f => 'lib/atlas/' + f + '.js');
  const styles = ['atlas', 'access', 'columns-view', 'doc-view', 'sheet-view']
    .map(f => 'lib/atlas/' + f + '.css');
  const need = f => W.S88Rooms.need(f);
  const json = f => fetch(f + '/index.json')
    .then(r => r.ok ? r.json() : []).catch(() => []);
  const [songs, films, photos, book] = await Promise.all([
    json('songs'), json('clips'), json('photos'), g.bookReady, g.browse.ready(),
    W.S88L.presetsReady('patches'),
    ...files.concat('library-source.js', 'library-preview.js', styles, 'surface-atlas.css').map(need)
  ]);
  W.S88App.vid.setLibrary(films);
  W.S88App.art.setPhotos(photos);
  const docs = g.index || [];
  const paths = new Map(docs.map(d => ['docs/' + (d.path || d.name) + '.md', d]));
  return { g, songs, films, photos, book, docs, song, browse: g.browse,
    folders: W.S88LibraryFamilies, l10n: W.S88L10n,
    read: path => g.readChapter(paths.get(path)), searchDocs: W.S88Chapter.search };
}

function catalog(options, pictures) {
  const patches = new Map((W.S88L.loadPresets('patches') || [])
    .map(p => [p.name.toUpperCase(), p.patch || p]));
  const patchOf = e => e.item?.kind === 'patches'
    ? patches.get((e.item.name || e.name).toUpperCase()) : null;
  const images = new Map();
  function picture(e) {
    if (!e) return '';
    if (images.has(e.id)) return images.get(e.id);
    if (e.shelf === 'studios' && W.S88Shelf.pictured(e.src))
      return 'kit/shelf/' + W.S88Shelf.thumb(e.src) + '.webp';
    const p = patchOf(e);
    return p ? wave(e, p) : '';
  }
  // An SVG inside a canvas image cannot inherit the page's model colours.
  const sheetOfModels = [...document.styleSheets].find(s => s.href?.endsWith('/model-pictures.css'));
  function wave(e, p) {
    const patch = W.S88.patch(structuredClone(p));
    const model = patch.ops.filter(o => o.type !== 'OFF' && o.level > 0)
      .map(o => W.S88LibraryPreview.instrument(o, patch, pictures)).find(Boolean);
    const svg = (model || pictures.wavePic({ patch }, '#3566bf')).firstChild;
    if (model && sheetOfModels) {
      const style = document.createElementNS(svg.namespaceURI, 'style');
      style.textContent = [...sheetOfModels.cssRules].map(r => r.cssText).join('\n');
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
  async function sheet(n, data) {
    if (n.kind === 'genre') return W.S88LibraryPreview.genre(n, data, msg, options.g.nice);
    const path = n.disk ? 'songs/' + n.disk.file : n.entry?.src?.path;
    if (!path || !/\.(json|spl)$/.test(path)) return;
    try {
      const reader = await import('./lib/atlas/kinds/stellate/' + n.kind + '.mjs');
      if (!reader.read) return;
      const r = await fetch(path);
      if (r.ok) return reader.read({ text: await r.text(), name: path.split('/').pop(), path });
    } catch { /* The catalog description still works offline. */ }
  }
  // (held upright, the boxes take the shape of the room under the bar; a phone that unfolds is wider than most)
  const upright = innerWidth / Math.max(1, innerHeight - 108);
  const aspect = innerWidth < innerHeight ? Math.min(0.9, Math.max(0.5, upright)) : 1.8;
  const arrangement = box => W.S88LibraryPreview.arrangement(song(), options.g, box);
  return W.S88LibrarySource.create({
    ...options, aspect, patchOf, picture, poster, sheet, arrangement
  });
}

let preferences = { type: 1.2, ground: 'paper' };
function mount(host, options, pictures) {
  let currentDraft;
  const { g } = options, source = catalog(options, pictures);
  const el = h('div', { id: 'library-plane' });
  const name = h('strong'), tools = h('div', { class: 'map-tools' });
  const bar = h('header', { class: 'bar' }, tools);
  const results = h('div', { class: 'map-results', hidden: true });
  host.replaceChildren(bar, el, results);
  let reads, restoring = true, closed = false, finding = false;
  const map = W.S88Atlas.create(el, {
    source, ground: '#f4f3ee', address: write,
    commands: [
      W.S88LibraryPreview.gesture(W.S88AtlasCommands, W.S88AtlasMath),
      W.S88LibraryPreview.adjust(() => currentDraft)
    ],
    words: { map: msg('library-map-help'), close: msg('app-close'), letGo: msg('app-let-go') },
    traits: n => live(n.id) || n.more & 2
      ? { width: 760, height: 680, scroll: 'y', zoom: 'none' } : null,
    mount: (n, box) => preview(n, box, false),
    told: message => reads?.announce({ message }),
    moved: () => requestAnimationFrame(update)
  });
  const views = [
    ['song', msg('app-song'), 'pSong'], ['map', msg('app-map'), 'vidGlobe'],
    ['tree', msg('library-outline'), 'noteRowsAll'],
    ['browser', msg('library-columns'), 'pTable']
  ];
  function caption(name, icon) {
    const mark = h('span');
    if (icon === 'minus' || icon === 'plus') mark.append(W.S88Plain.icon(icon));
    else W.S88Icons.draw(mark, icon, 18);
    return [mark, h('span', { class: 'map-word' }, name)];
  }
  const view = choice(msg('app-view'), views.map(([key, name, icon]) =>
    [key, caption(name, icon)]), 'map', key => {
    if (key === 'song') return exec('go.song');
    if (map.model.L) map.out();
    reads.show(key);
  });
  views.forEach(([, name], i) => {
    const b = view.children[i];
    b.setAttribute('aria-label', name);
    b.title = name;
  });
  let little;
  reads = W.S88AtlasAccess.mount(el, map, {
    bar: true, count: source.count,
    navigation(mode) {
      views.forEach(([key], i) =>
        view.children[i].setAttribute('aria-pressed', String(mode === key)));
    },
    words: {
      fold: msg('library-fold'), unfold: msg('library-unfold'), open: msg('app-open'),
      smaller: msg('library-smaller'), larger: msg('library-larger'),
      paper: msg('library-paper'), white: msg('library-white'), black: msg('library-black'),
      type: (name, value) => msg('library-type', { name, value })
    },
    preview: (n, box) => n.kind === 'folder' ? miniature(n, box) : preview(n, box, true)
  });

  // One read-only canvas shared by the folder previews. Columns owns input.
  function miniature(n, box) {
    if (!little) {
      const el = h('div', { class: 'browser-map', inert: true, 'aria-hidden': 'true' });
      little = W.S88Atlas.create(el, {
        source, ground: '#f4f3ee', address: false, plain: true, traits: () => null
      });
    }
    box.append(little.el);
    little.run('type.size', { times: map.model.set.type });
    little.run('type.ground', { name: map.model.set.ground });
    little.go(n.id, { now: true, share: 1 });
    return { close: () => little.el.remove() };
  }
  let started;
  const ready = new Promise(resolve => { started = resolve; });
  el.addEventListener('atlas-ready', started, { once: true });

  function current() {
    const root = map.scene.of('lib');
    if (!map.ready) return root;
    if (map.model.L) return map.model.L.n;
    if (reads.path?.length) return reads.path.at(-1);
    if (!map.model.spot()) return root;
    return map.facing() || root;
  }
  function where() {
    const n = current();
    return { view: 'map', at: n?.id || 'lib', name: n?.name || msg('app-title'),
      open: map.lock.state === 'locked', zoom: map.view.z };
  }
  function update() {
    if (closed || !map.ready) return;
    const w = where();
    if (name.textContent !== w.name) name.textContent = name.title = w.name;
    host.style.setProperty('--map-type', map.model.set.type);
    host.dataset.ground = map.model.set.ground;
    tools.hidden = w.open;
    for (const b of bar.querySelectorAll('.map-switch > button')) b.hidden = w.open;
    for (const b of [...view.children].slice(2)) b.hidden = w.open;
  }
  let returning = false, homeward = false;
  function write(hash) {
    update();
    if (closed || restoring || finding || returning) return;
    // A studio or the editor makes its own history step on entry.
    if (map.model.L && map.lock.state === 'locked') {
      const { id, kind } = map.model.L.n;
      if (live(id)) return;
      if (map.lock.by === 'press' && kind !== 'picture') {
        const entry = source.entry(id);
        if (entry?.open || entry?.shelf === 'genres' || entry?.shelf === 'songs') return;
      }
    }
    const next = '#map' + (hash ? '/' + hash.slice(1) : '');
    if (next === location.hash) return;
    const locked = hash.startsWith('#in/');
    if (locked && !location.hash.startsWith('#map/in/')) {
      history.pushState({ mapLock: true }, '', next);
    } else if (!locked && history.state?.mapLock && !homeward) {
      returning = true;
      history.back();
    } else history.replaceState(locked ? history.state : null, '', next);
    homeward = false;
  }
  async function restore(hash) {
    await ready;
    if (closed) return;
    map.run('type.size', { times: preferences.type });
    map.run('type.ground', { name: preferences.ground });
    const raw = hash.slice(5);
    if (raw) {
      const path = raw.replace(/^(at|in)\//, '').split(/[@&]/)[0];
      if (/^(at|in)\//.test(raw) && (!path || /^(lib|song)(%2f|\/|$)/i.test(path))) {
        map.restore('#' + raw);
      } else {
        const id = source.place(decodeURIComponent(raw.replace(/^(at|in)\//, '')));
        if (id) await map.go(id, { now: true, lock: id.startsWith('lib/manual/') });
      }
    }
    await map.settle();
    if (closed) return;
    restoring = false;
    update();
    if (!map.model.L && reads.mode === 'map') el.focus();
  }

  function back() {
    if (finding) return find(false);
    if (map.model.L) return map.out();
    if (reads.mode !== 'map') return reads.show('map');
    map.out();
  }
  function all() {
    if (finding) find(false);
    reads.show('map');
    homeward = !!map.model.L;
    map.home();
  }
  function zoom(by) {
    if (map.model.L) {
      if (by < 1) back();
      return;
    }
    if (reads.mode === 'tree') return reads.zoom(by);
    if (reads.mode !== 'map') reads.show('map');
    map.run('eye.zoom', { factor: by, x: map.size.w / 2, y: map.size.h / 2 });
    requestAnimationFrame(() => {
      if (!closed) map.run('lock.gesture', { factor: by, ended: true });
    });
  }
  async function places(q) {
    const list = q.trim() ? await source.search(q, 40) : [];
    if (!q.trim()) {
      const top = await source.chunk('lib');
      top.ids.slice(1).forEach((id, i) => list.push({ id, name: top.names[i + 1], path: [] }));
    }
    return list.map(n => ({ id: n.id, name: n.name, of: n.path.join(' / '),
      address: address(n.id) }));
  }

  // go.to also serves the song's own Finder. A chapter opened here stays
  // in Atlas. The command names the chapter, the selected node its heading.
  function route(key) {
    if (key.startsWith('#manual.')) {
      const id = source.place(key.slice(1));
      if (map.lock.id?.split('#')[0] !== id) location.hash = address(id, true);
      return true;
    }
    if (key.endsWith('/in') && !key.startsWith('#map/')) {
      g.enter(decodeURIComponent(key.slice(1, -3)));
      return true;
    }
    return false;
  }

  async function documentView(n, box, columns) {
    await W.S88Rooms.need('vendor/tlo/doc.js');
    const part = await source.content(n.id);
    const id = part.of || n.id;
    const page = part.of ? await source.content(id) : part;
    const lines = page.lines.slice();
    while (lines.length < page.total) lines.push(...(await source.content(id, lines.length)).lines);
    if (!box.isConnected) return;
    return W.S88AtlasDoc.mount(box, {
      reader: W.TLODoc, name: n.name, text: lines.join('\n'), at: part.at,
      focus: !columns, go: address => exec('go.to', { address }),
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

  function preview(n, box, columns) {
    if (!live(n.id) && !(n.more & 2)) return;
    const P = W.S88LibraryPreview;
    const content = h('div', { class: 'map-content' });
    const actions = h('div', { class: 'map-actions', role: 'group', 'aria-label': n.name });
    const status = h('span', { role: 'status' });
    const body = h('section', { class: 'map-preview', 'aria-label': n.name }, actions, content);
    box.append(body);
    const active = () => body.isConnected && !closed;
    function error(e) {
      status.textContent = msg('surface-this-did-not-open', { error: String(e) });
    }
    let reader, draft, unwatch, busy = false;
    const entry = live(n.id) ? null : source.entry(n.id);
    const t = P.target(entry, song().tracks, g.U.t);
    const track = song().tracks[t];
    const pair = n.kind === 'picture' ? null : source.commands(n.id, { t });
    const media = n.kind === 'film' || n.kind === 'image';
    const hear = pair?.press.cmd === 'library.hear';
    const editable = P.editable(entry);
    const auto = !columns && !restoring && (live(n.id) || map.lock.by === 'press');

    async function act(action) {
      if (!active()) return;
      if (action === 'press' && hear && g.browse.on === entry.id) {
        draft?.stop();
        return exec('library.hush');
      }
      if (busy) return;
      const add = action === 'add', use = action === 'use' || add;
      busy = true;
      status.textContent = '';
      try {
        if (!pair) {
          await W.S88DawVideo.loop(g, entry, null, (i, thing) => {
            const { cmd, args } = source.commands(n.id, { i, thing }).press;
            return active() && W.S88DawVideo.run(cmd, args);
          });
          return;
        }
        draft?.stop();
        if (draft && !use) return draft.hear();
        // A saved preview has not selected its stock film or photo yet.
        if (use && media) {
          if (await exec(pair.press.cmd, pair.press.args) === false || !active()) return;
        }
        const before = song(), to = add ? before.tracks.length : t;
        const ok = use && (add || draft?.changed) ? draft.put(to, add)
          : await P.perform(pair, use, {
            exec, active: () => active() && song() === before,
            keep: () => W.S88L.saveSongCopy()
          });
        if (ok !== false && active() && (pair.keep || use)) {
          if (draft) g.U.t = to;
          exec('go.song');
        }
      } catch (e) { error(e); }
      finally { busy = false; }
    }

    function row() {
      const primary = !pair ? msg('library-put-in-scene')
        : media ? msg('library-select', { name: n.name })
        : n.kind === 'genre' ? msg('browse-write-a-song')
        : hear ? msg('app-hear-it')
        : !pair.keep && pair.press.cmd === 'library.use' && track
          ? msg('library-put-on', { name: g.nice(track.name) })
          : msg('library-open', { name: n.name });
      const press = button(primary, () => act('press'));
      actions.append(press);
      if (hear) unwatch = g.browse.watchHearing(id => {
        press.textContent = id === entry.id ? msg('app-stop') : primary;
      });
      if (pair && pair.use !== pair.press && (media || track)) {
        const label = media ? msg('library-put-in-slot')
          : msg('library-put-on', { name: g.nice(track.name) });
        actions.append(button(label, () => act('use')));
      }
      if (draft && entry.shelf === 'sounds' && song().tracks.length < W.S88App.maxTracks())
        actions.append(button(msg('library-add-to-song'), () => act('add')));
      actions.append(status);
    }

    async function draw() {
      if (manual(n)) return documentView(n, content, columns);
      if (columns && n.id === 'song') return miniature(n, content);
      if (editable) {
        content.append(h('h2', {}, n.name), h('p', {}, n.note || ''));
        const phrase = await g.browse.sample(entry);
        if (!active()) return;
        draft = P.editor(entry, phrase, content, g, pictures,
          ops => active() && draft === currentDraft && map.run('preview.edit', { ops }));
        currentDraft = draft;
        return;
      }
      const data = live(n.id) ? {} : await source.content(n.id);
      if (!active()) return;
      if (data.sheet) return W.S88AtlasSheetView.mount(content, {
        sheet: data.sheet, u: map.model.set.type, ground: map.model.set.ground, focus: !columns
      });
      const url = data.url || source.picture(n.id);
      content.append(h('h2', {}, n.name), h('p', {}, n.note || ''));
      if (url) content.append(h('img', { src: url, alt: n.name }));
    }
    // A pinch, a saved address and a selection in Columns preview silently.
    // Mount the draft before playing, so the first note and every edit share it.
    function start() {
      if (!active() || manual(n)) return;
      row();
      if (auto) queueMicrotask(() => act('press'));
    }
    if (manual(n)) actions.append(status);
    draw().then(view => {
      if (!active()) return view?.close();
      reader = view;
      if (editable) start();
    }).catch(e => {
      if (active() && editable) actions.append(status);
      error(e);
    });
    if (!editable) start();
    return { close() {
      unwatch?.();
      draft?.close();
      if (currentDraft === draft) currentDraft = null;
      reader?.close();
      body.remove();
      if (entry && g.browse.on === entry.id) exec('library.hush');
    } };
  }

  let query = 0;
  const input = h('input', { type: 'search', placeholder: msg('app-find'),
    'aria-label': msg('app-find-on-map'), autocomplete: 'off' });
  const search = h('div', { class: 'map-search', hidden: true },
    button(msg('library-back'), () => find(false)), input);
  function find(on) {
    finding = on;
    query++;
    results.replaceChildren();
    results.hidden = search.hidden = !on;
    bar.hidden = el.inert = on;
    input.value = '';
    if (on) input.focus();
    else el.focus();
  }
  input.oninput = async () => {
    const mine = ++query, q = input.value.trim();
    const hits = q ? await places(q).catch(() => []) : [];
    if (mine !== query) return;
    results.replaceChildren(...hits.map(n => button([
      n.name, h('small', {}, n.of)
    ], () => {
      find(false);
      reads.show('map');
      map.go(n.id);
    })));
    if (q && !hits.length) results.append(h('p', { role: 'status' }, msg('app-nothing-found')));
  };
  input.onkeydown = e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      results.firstElementChild?.click();
    }
    if (e.key === 'ArrowDown') results.firstElementChild?.focus();
  };
  results.onkeydown = e => {
    if (e.key === 'ArrowDown') e.target.nextElementSibling?.focus();
    if (e.key === 'ArrowUp') (e.target.previousElementSibling || input).focus();
  };
  el.addEventListener('keydown', e => {
    if (e.target !== el || e.ctrlKey || e.metaKey || map.model.L) return;
    // An address with an exact eye restores a view without a selection.
    if (e.key === 'Enter' && !map.chosen && (map.facing()?.more & 2)) {
      e.preventDefault();
      map.act({ type: 'press', id: map.facing().id });
      return;
    }
    if (!['+', '=', '-'].includes(e.key)) return;
    e.preventDefault();
    exec('go.zoom', { by: e.key === '-' ? 1 / 1.6 : 1.6 });
  }, true);
  el.addEventListener('pointerdown', e => {
    if (e.target.matches('.atlas-cv')) el.focus({ preventScroll: true });
  });
  host.onkeydown = e => {
    // Unclaimed keys here must never edit notes behind the library.
    e.stopPropagation();
    if (e.defaultPrevented) return;
    if (e.key === 'Escape') back();
    else if (e.key === '/' && !finding && !map.model.L) find(true);
    else return;
    e.preventDefault();
  };
  function tool(name, icon, onclick) {
    return h('button', { type: 'button', class: 'pl-b', title: name,
      'aria-label': name, onclick }, caption(name, icon));
  }
  tools.append(tool(msg('library-back'), 'left', () => exec('go.back')), name,
    tool(msg('app-find'), 'magnifier', () => find(true)));
  bar.prepend(h('div', { class: 'map-switch' }, view,
    tool(msg('app-everything'), 'full', () => exec('go.all')),
    tool(msg('app-further'), 'minus', () => exec('go.zoom', { by: 1 / 1.6 })),
    tool(msg('app-nearer'), 'plus', () => exec('go.zoom', { by: 1.6 }))));
  host.prepend(search);
  return { map, where, places, restore, route, all, zoom, back,
    repaint() {
      source.touch();
      map.wake();
      little?.wake();
    },
    close() {
      closed = true;
      started();
      query++;
      const { type, ground } = map.model.set;
      preferences = { type, ground };
      reads.close();
      little?.close();
      map.close();
    } };
}

W.S88LibraryMap = { load, mount };
})(window);
