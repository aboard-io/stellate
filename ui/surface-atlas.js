// THE LIBRARY ON THE MAP. The shelves are folders of the one map (docs/SHELLS.md, "The plan"): what is in them is read from
// ui/library-source.js as somebody comes near, and one thing opens where it is, as the preview that it has beside the song too
// (ui/library-view.js). A shelf's id on the map is world.sounds; what is in it has the ids of the library, lib/sounds/...
// Defines window.S88LibraryMap: over(tree, g, pictures) and place(id).
(function (W) {
'use strict';
const shelfOf = id => id.startsWith('world.') ? 'lib/' + id.slice(6) : id;
const idOf = id => /^lib\/[^/]+$/.test(id) ? 'world.' + id.slice(4) : id;
const inside = id => id.startsWith('lib/') || id.startsWith('world.');
/** these have places of their own on the map, beside the library: the studios and the manual */
const ELSEWHERE = { racks: 'rooms.racks', studios: 'rooms', learn: 'rooms.lessons', manual: 'manual' };

/** Where an id of the library is on the map: { id }, or { chapter, at } for the manual. An old address may say any of them */
function place(id) {
  if (!id || id === 'lib') return { id: 'library' };
  if (id === 'song' || id.startsWith('song/')) return { id: 'whole' };
  const [, shelf, ...rest] = id.startsWith('lib/') ? id.split('/') : ['', '', id];
  if (shelf === 'manual' && rest.length && !rest[0].startsWith('@')) {
    const [chapter, at] = rest.join('/').split('#');
    return { chapter, at };
  }
  // (a studio, a rack or a lesson is on the map by its own id, which is the end of the library's)
  if (ELSEWHERE[shelf]) return { id: rest.length && !rest.at(-1).startsWith('@') ? rest.filter(q => !q.startsWith('@')).join('/') : ELSEWHERE[shelf] };
  return { id: idOf(id) };
}

/** A source of Zoom Atlas that is TREE, with what is in the shelves of the library read when it is asked for.
 * set(tree): the tree is another. renew(): so are the lists of the library. at(): the library's own source, or null until it is read.
 * picture(id), find(words): the picture of a thing, and the things with these words */
function over(tree, g, pictures) {
  const own = W.S88AtlasLibrary.fromTree(tree), watching = new Set();
  let reading = null, library = null, rev = 1;
  async function read() {
    await W.S88Rooms.need('library-view.js');
    const options = await W.S88LibraryView.load(g, []);
    return library = W.S88LibraryView.catalog(options, pictures, { song: false });
  }
  const ready = () => reading ||= read().catch(e => { reading = null; throw e; });
  /** what is in a folder of the library, as things of the map @type {Map<string, Promise<any[]>>} */
  let known = new Map();
  function kids(id) {
    if (!known.has(id)) known.set(id, make(id).catch(e => { known.delete(id); throw e; }));
    return known.get(id);
  }
  async function make(id) {
    const from = await ready(), c = await from.chunk(shelfOf(id));
    return c.ids.slice(1).map((q, i) => {
      const is = c.kinds[c.kind[i + 1]], more = c.more[i + 1], holds = is === 'folder';
      return { id: q, name: c.names[i + 1], kind: holds ? 'folder' : 'entry', note: c.notes[i + 1], data: { is, more },
        ...(holds ? { children: true, count: from.inside(q)?.length || 1 } : {}) };
    });
  }
  const shelves = page => ({ ...page, items: page.items.map(q => q.kind === 'shelf' ? { ...q, children: true, count: library?.inside(shelfOf(q.id))?.length || 1 } : q) });
  async function locate(id) {
    const from = await ready(), at = from.place(id);
    if (!at) return null;
    const path = (await from.path(at)).slice(1).map(idOf);
    return { path: ['all', 'library', ...path], at: (await kids(path.at(-1))).findIndex(q => q.id === at) };
  }
  const isEntry = id => id.startsWith('lib/');
  /** the picture of a thing, as an address that can be drawn. '' when it has none */
  async function picture(id) {
    const from = await ready(), url = from.picture(id) || (await from.content(id))?.data?.url || '';
    if (!url.startsWith('data:image/svg')) return url;
    return URL.createObjectURL(new Blob([decodeURIComponent(url.slice(url.indexOf(',') + 1))], { type: 'image/svg+xml' }));
  }
  /** the things of the library with these words in them, with the address of each */
  async function find(words) {
    const l = await (await ready()).search(words, 40);
    return l.map(n => ({ id: n.id, name: n.name, of: n.path.join(' / '), address: '#map/at/' + encodeURIComponent(n.id) }));
  }
  return {
    root: own.root, search: own.search,
    async children(id, q) {
      if (!inside(id)) return shelves(await own.children(id, q));
      const all = await kids(id);
      return { items: all.slice(q.from, q.from + q.limit), total: all.length, rev };
    },
    async get(ids, q) {
      const mine = await own.get(ids.filter(id => !isEntry(id)), q), theirs = [];
      for (const id of ids.filter(isEntry)) {
        const at = await locate(id), one = at && (await kids(at.path.at(-1)))[at.at];
        if (one) theirs.push(one);
      }
      return [...shelves({ items: mine }).items, ...theirs];
    },
    locate: (id, q) => isEntry(id) ? locate(id) : own.locate(id, q),
    watch(tell) {
      watching.add(tell);
      const stop = own.watch(tell);
      return () => { watching.delete(tell); stop(); };
    },
    set: next => own.set(next),
    ready, picture, find, at: () => library,
    renew() {
      if (!library) return;
      reading = library = null;
      known = new Map();
      rev++;
      for (const f of watching) f({ type: 'reset' });
    },
  };
}
/** One thing of the library, opened: the preview that it has beside the song. page: what ui/surface.js does with it */
function body(box, thing, { g, data, pictures, pressed, open, like, done, type }) {
  let made = null, closed = false;
  const { is, more } = thing.data, n = { id: thing.id, name: thing.name, note: thing.note, kind: is, more };
  data.ready().then(source => {
    if (closed) return;
    const previews = W.S88LibraryView.previews({ g, source, pictures,
      look: () => ({ type: type(), ground: 'paper' }), keep: () => W.S88L.saveSongCopy(),
      edit: ops => previews.current()?.change(ops), open, like, done });
    // (one that is pressed is heard at once; one that a hand has zoomed into is only shown)
    made = previews.mount(n, box, { auto: pressed ? 'press' : '', focus: true });
  });
  return { close() { closed = true; made?.close(); } };
}

W.S88LibraryMap = { over, place, body, inside };
})(window);
