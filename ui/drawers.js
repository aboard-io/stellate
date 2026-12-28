// THE DRAWERS: long lists of large things (the genres, the sounds, the kits, the operators), of which a page wants every
// name and very few of the things. What is written on a drawer (ui/drawers/NAME.json: name, family, tempo, tags: what a
// menu shows and a search reads) is read at once. What is in it (NAME.bin) stays packed, 32 KB of it to a packet, and an
// entry is unpacked when one of its other fields is asked for. Both are made from ui/genres.json and ui/presets/*.json by
// node tools/drawers.mjs; those are the files to edit.
//
//   S88Drawers.list(name)     the entries, as the file has them: a field not on the drawer unpacks its entry when it is read
//   S88Drawers.whole(entry)   the entry unpacked, a copy of your own (anything else is given back as it is)
//   S88Drawers.also(entry, more)  as Object.assign({ ...more }, entry), and still packed
//   await S88Drawers.labels(name)  what is written on it is here
//   await S88Drawers.ready(name)   and what is in it: from now on nothing waits
//
// Asked for before it has come, a drawer is read there and then (a page waits for it; node reads its files so). A page
// asks for all of them quietly once the song can be played. A few packets and entries are kept open, and the rest let go.
(function (root) {
'use strict';
const NAMES = ['genres', 'studies', 'patches', 'kits', 'ops'], PACKETS = 8, ENTRIES = 24;
const AT = Symbol('its place'), OF = Symbol('its drawer');
const node = typeof XMLHttpRequest === 'undefined' && typeof module !== 'undefined' && module.exports ? require : null;
const here = (() => { const s = typeof document !== 'undefined' && document.currentScript; return s && s.src ? s.src.replace(/[^/]*$/, '') : ''; })();
const drawers = new Map(), of = name => { if (!NAMES.includes(name)) throw new Error(S88L10n.t('ui-drawers-there-is-no-drawer-called-name-error', { name: String(name) })); return drawers.get(name) || drawers.set(name, { name, index: null, list: null, bytes: null, first: null, labels: null, ready: null }).get(name); };

// ======================================================================= unpacking: DEFLATE (RFC 1951), at once
// (a browser unpacks only by and by, and a field that is read has to be there)
const LENS = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LENX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0],
  DIST = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DISX = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13],
  ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
/** a code's table: for each next `bits` bits, the sign << 4 | how many bits it is */
function table(lengths) {
  let bits = 0; for (const n of lengths) if (n > bits) bits = n;
  const next = new Uint16Array(17), count = new Uint16Array(17), out = new Uint16Array(1 << bits);
  for (const n of lengths) if (n) ++count[n];
  for (let n = 1, code = 0; n < 16; ++n) { next[n] = code; code = (code + count[n]) << 1; }
  lengths.forEach((n, sign) => {
    if (!n) return;
    let code = next[n]++, back = 0; for (let i = 0; i < n; ++i) { back = back << 1 | code & 1; code >>= 1; }
    for (let i = back; i < out.length; i += 1 << n) out[i] = sign << 4 | n;
  });
  return { out, bits };
}
let plain = null;
/** @param {Uint8Array} src @param {number} size how long it is unpacked @returns {Uint8Array} */
function inflate(src, size) {
  const dst = new Uint8Array(size); let at = 0, hold = 0, held = 0, put = 0, last = 0;
  const need = n => { while (held < n) { hold |= (src[at++] || 0) << held; held += 8; } };
  const take = n => { if (!n) return 0; need(n); const v = hold & (1 << n) - 1; hold >>>= n; held -= n; return v; };
  const sign = t => { need(t.bits); const v = t.out[hold & (1 << t.bits) - 1], n = v & 15; if (!n) throw new Error(S88L10n.t('ui-drawers-a-drawer-is-damaged-error')); hold >>>= n; held -= n; return v >> 4; };
  while (!last) {
    last = take(1); const kind = take(2);
    if (kind === 0) { at -= held >> 3; hold = held = 0; const n = src[at] | src[at + 1] << 8; at += 4; dst.set(src.subarray(at, at + n), put); put += n; at += n; continue; }
    let words, far;
    if (kind === 1) { plain ||= [table(Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8))), table(Array(30).fill(5))]; [words, far] = plain; }
    else {
      const nw = take(5) + 257, nf = take(5) + 1, nc = take(4) + 4, small = Array(19).fill(0), all = [];
      for (let i = 0; i < nc; ++i) small[ORDER[i]] = take(3);
      const t = table(small);
      while (all.length < nw + nf) { const s = sign(t); if (s < 16) { all.push(s); continue; } const was = s === 16 ? all[all.length - 1] : 0; for (let n = s === 16 ? 3 + take(2) : s === 17 ? 3 + take(3) : 11 + take(7); n; --n) all.push(was); }
      words = table(all.slice(0, nw)); far = table(all.slice(nw));
    }
    for (;;) {
      const s = sign(words); if (s < 256) { dst[put++] = s; continue; } if (s === 256) break;
      let n = LENS[s - 257] + take(LENX[s - 257]); const d = sign(far); let from = put - DIST[d] - take(DISX[d]);
      if (from < 0 || put + n > size) throw new Error(S88L10n.t('ui-drawers-a-drawer-is-damaged-error'));
      while (n--) dst[put++] = dst[from++];
    }
  }
  if (put !== size) throw new Error(S88L10n.t('ui-drawers-a-drawer-is-damaged-error'));
  return dst;
}

// ======================================================================= what is open now
const packets = new Map(), entries = new Map();
const keep = (map, key, value, most) => { map.delete(key); map.set(key, value); if (map.size > most) map.delete(map.keys().next().value); return value; };
/** an entry's text: a line of its packet */
function text(d, i) {
  contents(d); let k = 0; while (d.first[k + 1] <= i) ++k;
  const key = d.name + '/' + k, [from, long, size] = d.index.packets[k];
  const lines = keep(packets, key, packets.get(key) || new TextDecoder().decode(inflate(d.bytes.subarray(from, from + long), size)).split('\n'), PACKETS);
  return lines[i - d.first[k]];
}
const opened = e => { const d = e[OF], i = e[AT], key = d.name + '/' + i; return keep(entries, key, entries.get(key) || JSON.parse(text(d, i)), ENTRIES); };

// ======================================================================= the entries
function entriesOf(d) {
  const { n, own, columns, rest, orders, order } = d.index, names = Object.keys(columns), list = [];
  const get = k => ({ get() { return opened(this)[k]; }, set(v) { Object.defineProperty(this, k, { value: v, enumerable: true, configurable: true, writable: true }); }, enumerable: own, configurable: true });
  const fields = Object.fromEntries(rest.map(k => [k, get(k)]));
  // (few fields that are inside, sounds and kits: each entry has them as its own, so it can be copied and gone through like any
  // other object. The genres have fifty: theirs are behind them all, and whole() is for a copy)
  const common = own ? Object.prototype : Object.defineProperties({}, { ...fields, toJSON: { value() { return whole(this); } } });
  for (let i = 0; i < n; ++i) {
    const e = Object.create(common, { [AT]: { value: i }, [OF]: { value: d } });
    const put = k => { const [values, at] = columns[k], v = at ? at[i] : i; if (v >= 0) e[k] = values[v]; };
    if (own) for (const k of orders[order[i]]) if (fields[k]) Object.defineProperty(e, k, fields[k]); else put(k);
    else names.forEach(put);
    list.push(e);
  }
  return list;
}
const is = e => !!(e && typeof e === 'object' && e[OF]);
const whole = e => (is(e) ? Object.assign(JSON.parse(text(e[OF], e[AT])), written(e)) : e);
/** what has been written over a field since @returns {Record<string, unknown>} */
const written = e => Object.fromEntries(Object.entries(Object.getOwnPropertyDescriptors(e)).filter(([k, p]) => 'value' in p && e[OF].index.rest.includes(k)).map(([k, p]) => [k, p.value]));
const also = (e, more) => (is(e) ? Object.create(Object.getPrototypeOf(e), { ...Object.getOwnPropertyDescriptors(more), ...Object.getOwnPropertyDescriptors(e) }) : Object.assign({ ...more }, e));

// ======================================================================= how they come
const label = (d, index) => { if (d.index) return; d.first = []; let n = 0; for (const p of index.packets) { d.first.push(n); n += p[3]; } d.first.push(n); d.index = index; };
const fill = (d, bytes) => { const p = d.index.packets[d.index.packets.length - 1]; if (bytes.length !== p[0] + p[1]) throw new Error(S88L10n.t('ui-drawers-drawers-name-bin-is-not-the-error', { name: String(d.name) })); d.bytes = bytes; };
/** a file, now */
function now(file) {
  if (node) { const b = node('fs').readFileSync(node('path').join(__dirname, file.replace(/\?.*/, ''))); return new Uint8Array(b.buffer, b.byteOffset, b.length); }
  const x = new XMLHttpRequest(); let ok = false;
  try { x.open('GET', here + file, false); x.overrideMimeType('text/plain; charset=x-user-defined'); x.send(); ok = x.status === 200 || (!x.status && !!x.responseText); } catch { /* said below */ }
  if (!ok) throw new Error(S88L10n.t('ui-drawers-value-did-not-load-error', { value: String(file.replace(/\?.*/, '')) }));
  return Uint8Array.from(x.responseText, c => c.charCodeAt(0) & 255);
}
const inside = d => 'drawers/' + d.name + '.bin?v=' + d.index.stamp, outside = d => 'drawers/' + d.name + '.json';
const labelled = d => { if (!d.index) label(d, JSON.parse(new TextDecoder().decode(now(outside(d))))); };
const contents = d => { labelled(d); if (!d.bytes) fill(d, now(inside(d))); };
const list = name => { const d = of(name); labelled(d); return d.list ||= entriesOf(d); };
const get = async (file, how) => { const r = await root.fetch(here + file, how); if (!r.ok) throw new Error(file.replace(/\?.*/, '') + ': ' + r.status); return r; };
function labels(name) {
  const d = of(name); if (d.index || node) return Promise.resolve(list(name));
  return d.labels ||= get(outside(d)).then(r => r.json()).then(index => { label(d, index); return list(name); }).finally(() => { d.labels = null; });
}
function ready(name) {
  const d = of(name); if (node) contents(d); if (d.bytes) return Promise.resolve(list(name));
  return d.ready ||= labels(name).then(async () => {
    if (d.bytes) return list(name);
    const read = async how => new Uint8Array(await (await get(inside(d), how)).arrayBuffer());
    const bytes = await read(); if (!d.bytes) try { fill(d, bytes); } catch { fill(d, await read({ cache: 'reload' })); }
    return list(name);
  }).finally(() => { d.ready = null; });
}

/** what else is written on a drawer: the genres' scales */
const about = name => { const d = of(name); labelled(d); return d.index; };

const API = { NAMES, list, labels, ready, about, whole, also, is, inflate, open: () => ({ packets: packets.size, entries: entries.size, bytes: Object.fromEntries([...drawers].map(([k, d]) => [k, d.bytes ? d.bytes.length : 0])) }) };
root.S88Drawers = API;
if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
