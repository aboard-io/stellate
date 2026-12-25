// The song's Map. Atlas draws and navigates. Only the page knows the
// selected track, how to keep a song, and how to open an editor.
(function (W) {
'use strict';
const { h, choice } = W.S88Plain, msg = W.S88L10n.t;
const exec = (id, args, how) => W.S88C.exec(id, args, how);
const song = () => W.S88.song;
const live = id => id === 'song' || id.startsWith('song/');
const address = (id, open = false) =>
  '#map/' + (open ? 'in/' : 'at/') + encodeURIComponent(id);
const button = (name, onclick, label) =>
  h('button', { type: 'button', onclick, 'aria-label': label }, name);

async function load(g) {
  const files = ['reading', 'sheet', 'scene', 'commands', 'model',
    'gl', 'atlas', 'columns', 'columns-view', 'access', 'text-view']
    .map(f => 'lib/atlas/' + f + '.js');
  const styles = ['atlas', 'access', 'columns-view'].map(f => 'lib/atlas/' + f + '.css');
  await W.S88Rooms.need('library-view.js');
  return W.S88LibraryView.load(g, files.concat(styles, 'surface-atlas.css'));
}

let preferences = { type: 1.2, ground: 'paper' };
function mount(host, options, pictures) {
  const { g } = options, source = W.S88LibraryView.catalog(options, pictures);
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
      W.S88LibraryPreview.adjust(() => previews.current())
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

  const previews = W.S88LibraryView.previews({
    g, source, pictures,
    look: () => map.model.set,
    keep: () => W.S88L.saveSongCopy(),
    edit: ops => map.run('preview.edit', { ops }),
    open: (n, entry) => exec('go.to', source.commands(n.id).press.args),
    like: entry => exec('library.alike', { id: entry.id }),
    draw: (n, box) => n.id === 'song' && reads.mode === 'browser' && miniature(n, box),
    done({ track }) {
      if (track != null) g.U.t = track;
      exec('go.song');
    }
  });
  // What is opened by a press does at once what it is for. In Columns, and by a pinch, it is only shown.
  function preview(n, box, columns) {
    const pressed = !columns && !restoring && (live(n.id) || map.lock.by === 'press');
    return previews.mount(n, box, { auto: pressed ? 'press' : '', focus: !columns });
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
