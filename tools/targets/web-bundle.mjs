// The web build in few files (tools/targets/web.mjs). ui/ is hundreds of small files, and stays so to work on: a page
// there asks for each. In the build:
//   - a page's scripts are joined in the order it loads them, without their comments (slim.mjs), its styles too (bundle-*.js, bundle-*.css, beside the
//     pages, so an address inside them means what it meant);
//   - the scripts that wait until they are used (ui/later.js) are in one file, parts-*.js, that the page keeps as text;
//   - the small data a page asks for as it starts comes in packs (pack-*.bin), which its fetch() answers from. A pack that is not for the
//     start comes when a file of it is first asked for, and is let go soon after it is whole; those of the start go when the page
//     says that it has started. A file asked for again is fetched by itself;
//   - the packs and that file have what is in them in their names, so that a page that is open when the next release comes still finds
//     its own (web.mjs and tools/deploy keep them for one release);
//   - what each line of a joined file is in ui/ goes in faults.json, for ui/faults.js to tell a fault by, and in a source map beside it;
//   - everything is in a few larger packs (offline-*.bin) that the service worker unpacks into its cache.
// The separate files are in the build as well: what is fetched later, a Worker's scripts, and a browser that cannot
// unpack (no DecompressionStream) still find them.
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { plain } from '../atlas/plain.mjs';
import { slim } from './slim.mjs';
import { hash } from '../later.mjs';

const TYPES = /** @type {Record<string, string>} */ ({ html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', webmanifest: 'application/manifest+json',
  wasm: 'application/wasm', svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', gif: 'image/gif', wav: 'audio/wav', mp3: 'audio/mpeg', mp4: 'video/mp4', webm: 'video/webm',
  woff2: 'font/woff2', ttf: 'font/ttf', md: 'text/markdown; charset=utf-8', spl: 'text/plain; charset=utf-8', txt: 'text/plain; charset=utf-8' });
const UI = path.resolve(import.meta.dirname, '../../ui');
const typeOf = (/** @type {string} */ f) => TYPES[f.split('.').pop() || ''] || 'application/octet-stream';

/** the data each page asks for as it starts, and what it asks for together later: the sounds (ui/drawers.js), and the library with the
 * manual's contents. A pack comes whole, so what is only sometimes wanted is not here. @type {Record<string, RegExp>} */
const PACKS = {
  start: /^(cast|samples|tables)\.json$|^drawers\/(genres|studies)\.json$|^kit\/fx-start\.json$|^os\/packages\.json$|^page\.json$|^presets\/(inserts|fx|grooves|mangles|consoles|mics|masters|speakers|habits)\.json$|^songs\/(index|river)\.json$/,
  studio: /^spl\/libraries\/[\w-]+\.spl$|^spl\/racks\.json$/,
  sounds: /^drawers\/(genres|studies)\.bin$|^drawers\/(patches|kits|ops)\.(json|bin)$/,
  surface: /^docs\/(index|book)\.json$|^library-index\.json$|^presets\/library\.json$|^spl\/scripts\.json$|^spl\/scores\/index\.json$|^spl\/studios\/([\w-]+\/)?[\w-]+\.spl$/,
};
/** packs: what the page starts with, all of it read by then. later: when a file of it is asked for
 * shows: it says how much has come (ui/kit/loading.js)
 * @type {Record<string, { js?: string, packs: string[], later?: string[], shows?: 'page' | 'room' }>} */
const PAGES = { 'index.html': { js: 'surface', shows: 'page', packs: ['start'], later: ['sounds', 'surface'] }, 'room.html': { js: 'room', shows: 'room', packs: [], later: ['studio'] }, 'script.html': { packs: ['start', 'sounds'] } };
const LOAD = /const load = src => new Promise\(/, OFFLINE = 8 << 20;

/** files in one: how long its list is (4 bytes), the list [name, type, bytes], then the files end to end; gzipped
 * @param {[string, Buffer][]} files */
export function pack(files) {
  const list = Buffer.from(JSON.stringify(files.map(([f, d]) => [f, typeOf(f), d.length]))), n = Buffer.alloc(4); n.writeUInt32LE(list.length);
  return gzipSync(Buffer.concat([n, list, ...files.map(f => f[1])]));
}

/** a name with what is in the file in it */
const named = (/** @type {string} */ name, /** @type {Buffer} */ data, /** @type {string} */ end) => name + createHash('sha256').update(data).digest('hex').slice(0, 10) + end;
/** the files so named */
export const NAMED = /^(parts|pack-\w+)-[0-9a-f]{10}\.(js|bin)$/;

/** A module with all that it imports, as one script, or a script as it is. It is made from ui/ itself: the library's modules are not changed by a build
 * @param {string} f @param {(f: string) => Buffer} read */
const scriptOf = (f, read) => f.endsWith('.mjs') ? plain(path.join(UI, f), path.join(UI, 'bundle.js')) : read(f).toString('utf8');

/** scripts joined in order. A file that is strict as a whole stays so, and makes no other strict: a new part starts where that changes.
 * @param {string} name @param {string[]} files @param {(f: string) => Buffer} read */
function joinScripts(name, files, read) {
  const parts = /** @type {{ strict: boolean, files: string[], text: string[], full: string[] }[]} */ ([]);
  for (const f of files) {
    const text = scriptOf(f, read), strict = /^(\s|\/\/[^\n]*\n|\/\*[\s\S]*?\*\/)*(['"])use strict\2/.test(text);
    if (!parts.length || parts[parts.length - 1].strict !== strict) parts.push({ strict, files: [], text: [], full: [] });
    const p = parts[parts.length - 1]; p.files.push(f);
    // (without its comments, each line where it was: what the lines are is read from the full text)
    const mark = '/* ' + f + ' */\n', short = slim(text, path.basename(f)), gone = text.split('\n').length - short.split('\n').length;
    if (gone < 0) throw new Error(f + ' grew by ' + -gone + ' lines in the build');
    p.text.push(mark + short + '\n'.repeat(gone)); p.full.push(mark + text);
  }
  const whole = (/** @type {boolean} */ strict, /** @type {string[]} */ text) => (strict ? "'use strict';\n" : '') + text.join('\n;\n') + '\n';
  return parts.map((p, i) => ({ file: 'bundle-' + name + '-' + i + '.js', files: p.files, data: Buffer.from(whole(p.strict, p.text)), rows: linesOf(whole(p.strict, p.full)) }));
}

/** what the lines of a joined script are: [its line, the file, the line there], where each file begins @param {string} text */
export function linesOf(text) {
  const rows = /** @type {[number, string, number][]} */ ([]);
  text.split('\n').forEach((s, i) => { const m = /^(?:\/\* ([\w./-]+\.m?js) \*\/|\$part\.push\(\(\(\) => \{ \/\/ (\S+))$/.exec(s); if (m) rows.push([i + 2, m[1] || m[2], 1]); });
  return rows;
}
/** a source map that says the line and no more: the files themselves are in the build @param {string} file @param {string} text @param {[number, string, number][]} rows */
function mapOf(file, text, rows) {
  const DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', sources = [...new Set(rows.map(r => r[1]))];
  const vlq = (/** @type {number} */ n) => { let v = n < 0 ? -n << 1 | 1 : n << 1, s = ''; do { const d = v & 31; v >>>= 5; s += DIGITS[v ? d | 32 : d]; } while (v); return s; };
  let at = -1, src = 0, line = 0;
  const mappings = text.split('\n').map((_, i) => {
    while (rows[at + 1]?.[0] <= i + 1) ++at;
    if (at < 0) return '';
    const s = sources.indexOf(rows[at][1]), l = rows[at][2] - 1 + i + 1 - rows[at][0], one = 'A' + vlq(s - src) + vlq(l - line) + 'A';
    src = s; line = l; return one;
  }).join(';');
  return Buffer.from(JSON.stringify({ version: 3, file, sources, names: [], mappings }));
}

/** the page's own fetch and script loader, in its head. @BUILD@ becomes the build's version.
 * @param {Record<string, string>} scripts script -> bundle @param {Record<string, string>} data file -> pack
 * @param {string[]} first the packs of the start: they come at once, and go when the page has started
 * @param {{ sizes: Record<string, [number, number]>, start: string[], parts?: string }} [plan] what ui/kit/loading.js counts */
export const head = (scripts, data, first, plan) => `<script>${plan ? '\nwindow.S88Plan = ' + JSON.stringify(plan) + ';' : ''}
{ const scripts = ${JSON.stringify(scripts)}, data = ${JSON.stringify(data)}, v = '?v=@BUILD@', asked = {}, opened = {}, whole = {}, first = ${JSON.stringify(first)}, real = window.fetch.bind(window), base = new URL('./', location.href).href;
  window.S88Bundle = (src, load) => { const b = scripts[src.replace(/\\?.*/, '')]; return b ? asked[b] || (asked[b] = load(b + v)) : load(src.replace(/\\?.*/, '') + v); };
  // (a pack is read as it comes, each file of it told as soon as it is there. It is let go some time after all of it has come, or, one of
  // the start's, when the page has started: whoever wants a file again keeps it, or asks the site)
  const drop = f => { for (const k in data) if (data[k] === f) delete data[k]; delete opened[f]; };
  const open = f => opened[f] || (opened[f] = (async () => {
    const r = await real(f + v), L = () => window.S88Loading && S88Loading.start; if (!r.ok) return null; // (it may be here before ui/kit/loading.js is)
    L()?.need(f); let come = 0;
    const from = r.body.pipeThrough(new DecompressionStream('gzip')).getReader(); let some = new Uint8Array(0);
    const take = async n => { const all = new Uint8Array(n); for (let at = 0; at < n;) { if (!some.length) { const x = await from.read(); if (x.done) throw new Error(f + ' ends early'); some = x.value; come += some.length; L()?.at(f, come); } const k = Math.min(n - at, some.length); all.set(some.subarray(0, k), at); some = some.subarray(k); at += k; } return all; };
    const list = JSON.parse(new TextDecoder().decode(await take(new DataView((await take(4)).buffer).getUint32(0, true)))), files = new Map(), tell = [];
    for (const [name] of list) files.set(name, new Promise(ok => tell.push(ok)));
    whole[f] = (async () => { for (let i = 0; i < list.length; ++i) tell[i]([list[i][1], await take(list[i][2])]); if (L()) L().done(f); else if (window.S88Plan) S88Plan.start = S88Plan.start.filter(x => x !== f); })().catch(() => tell.forEach(ok => ok(null)));
    if (!first.includes(f)) whole[f].then(() => setTimeout(drop, 15000, f));
    return files; })().catch(() => null));
  if (typeof DecompressionStream === 'function') {
    first.forEach(open);
    window.fetch = async (what, how) => {
      const url = typeof what === 'string' || what instanceof URL ? new URL(what, document.baseURI).href.replace(/[?#].*/, '') : '', name = url.startsWith(base) ? url.slice(base.length) : '';
      if (Object.hasOwn(data, name) && !(how && how.method && how.method !== 'GET')) { const files = await open(data[name]), hit = files && await files.get(name); if (files) files.delete(name); if (hit) return new Response(hit[1], { headers: { 'Content-Type': hit[0] } }); }
      return real(what, how); };
    // the page has read what it starts with: what nobody asked for of that goes too, once it has all come
    window.S88FinishPacks = () => first.forEach(async f => { await opened[f]; await whole[f]; drop(f); });
  } }
</script>
`;

/** how much each file is on the way, in KB, and as it is read, in bytes. start: what every start waits for. more: what some do
 * @param {string[]} start @param {string[]} more @param {(f: string) => Buffer} read
 * @param {string} [parts] the file of the scripts that wait */
function planOf(start, more, read, parts) {
  const size = (/** @type {string} */ f) => { const d = read(f), pack = f.endsWith('.bin') ? gunzipSync(d) : d; return /** @type {[number, number]} */ ([Math.ceil((pack === d ? gzipSync(d).length : d.length) / 1024), pack.length]); };
  return { sizes: Object.fromEntries([...start, ...more].map(f => [f, size(f)])), start, parts };
}

/** the pages rewritten, and what they now load
 * maps: with source maps beside the scripts
 * @param {{ files: string[], read: (f: string) => Buffer, core: string[], maps?: boolean }} at @returns {Map<string, Buffer>} */
export function bundle({ files, read, core, maps }) {
  const lines = /** @type {Record<string, [number, string, number][]>} */ ({});
  const out = new Map(), have = new Set(files), scripts = /** @type {Record<string, Record<string, string>>} */ ({});
  const join = (/** @type {string} */ name, /** @type {string[]} */ list) => { scripts[name] = {}; for (const b of joinScripts(name, list, read)) {
    const text = b.data.toString('utf8'), rows = lines[b.file] = b.rows;
    if (maps) { out.set(b.file + '.map', mapOf(b.file, text, rows)); b.data = Buffer.from(text + '//# sourceMappingURL=' + b.file + '.map\n'); }
    out.set(b.file, b.data); for (const f of b.files) scripts[name][f] = b.file; } };
  // what waits, without comments, and where each begins and how long it is (in characters that are one byte each)
  createRequire(import.meta.url)(path.join(UI, 'later-index.js'));
  const later = /** @type {any} */ (globalThis).S88LaterIndex, waits = new Set(later.files.map((/** @type {{ file: string }} */ f) => f.file));
  let size = 0; const text = /** @type {Buffer[]} */ ([]), at = /** @type {Record<string, [number, number, string]>} */ ({});
  for (const f of waits) { const js = slim(read(f).toString('utf8'), path.basename(f)), own = Buffer.from(js), end = Buffer.from('\n;\n'); at[f] = [size, own.length, hash(js)]; text.push(own, end); size += own.length + end.length; }
  const whole = Buffer.concat(text), parts = named('parts-', whole, '.js'); out.set(parts, whole);
  // (and what each is by itself in this build, whatever was edited since the index was written)
  const known = read('later-index.js').toString('utf8').replace(/^(\{"file":"([^"]+)".*?"hash":")\w+/gm, (_, a, f) => a + hash(read(f).toString('utf8'))).replace(/\nlate: \[\n[^]*?\n\],/, ''), told = known.replace(/\nfiles: \[\n/, () => '\npack: ' + JSON.stringify({ file: parts, size, at }) + ',\nfiles: [\n');
  if (told === known) throw new Error('ui/later-index.js is not of the known shape');
  out.set('later-index.js', Buffer.from(told));
  const now = (/** @type {string} */ f) => out.get(f) ?? read(f);
  for (const b of joinScripts('later', ['later-index.js', 'later.js'], now)) { (scripts.later ||= {}); lines[b.file] = b.rows; out.set(b.file, b.data); for (const f of b.files) scripts.later[f] = b.file; }
  join('core', core.filter(f => !waits.has(f)));
  const packs = /** @type {Record<string, string>} */ ({});
  for (const [name, wants] of Object.entries(PACKS)) { const all = pack(files.filter(f => wants.test(f)).map(f => [f, read(f)])); out.set(packs[name] = named('pack-' + name + '-', all, '.bin'), all); }
  /** styles as one file @param {string[]} css */
  const sheetOf = css => Buffer.from(css.map(f => '/* ' + f + ' */\n' + read(f).toString('utf8').replace(/url\((['"]?)(?!data:|https?:|#|\/|['"])([^'")]+)\1\)/g, (_, q, u) => 'url(' + q + path.posix.join(path.posix.dirname(f), u) + q + ')')).join('\n'));
  for (const [page, p] of Object.entries(PAGES)) {
    let html = read(page).toString('utf8');
    if (!LOAD.test(html)) throw new Error(page + ' has no script loader of the known shape');
    let mine = { ...scripts.later, ...scripts.core };
    if (p.js) {
      // (a room's scripts are listed by its kind, ui/room-parts.js: a bundle for each group)
      if (p.js === 'room') {
        createRequire(import.meta.url)(path.join(UI, 'room-parts.js'));
        const { GROUPS, STYLES } = /** @type {{ GROUPS: Record<string, string[]>, STYLES: Record<string, string[]> }} */ (/** @type {any} */ (globalThis).S88RoomParts), styles = /** @type {Record<string, string[]>} */ ({}); mine = {};
        for (const [g, list] of Object.entries(GROUPS)) {
          for (const f of list) if (!have.has(f) || mine[f]) throw new Error('ui/room-parts.js names ' + f + (mine[f] ? ' twice' : ', not in ui/'));
          if (list.length) { join('room-' + g, list); Object.assign(mine, scripts['room-' + g]); }
        }
        for (const [g, list] of Object.entries(STYLES)) { const css = sheetOf(list), file = styles[g] = [named('bundle-room-' + g + '-', css, '.css')]; out.set(file[0], css); }
        const text = read('room-parts.js').toString('utf8'); out.set('room-parts.js', Buffer.from(text.replace('GROUPS, NEEDS, STYLES,', () => 'GROUPS, NEEDS, STYLES: Object.assign(STYLES, ' + JSON.stringify(styles) + '),')));
      } else {
        const list = JSON.parse(read('page.json').toString('utf8')).files.filter((/** @type {string} */ f) => !waits.has(f)), lost = list.filter((/** @type {string} */ f) => !have.has(f));
        if (!list.length || lost.length) throw new Error(page + (lost.length ? ' loads ' + lost.join(', ') + ', not in ui/' : ' has no list of scripts'));
        join(p.js, list.filter((/** @type {string} */ f) => !core.includes(f))); mine = { ...mine, ...scripts[p.js] };
      }
    }
    const css = /** @type {string[]} */ ([]);
    html = html.replace(/<link rel="stylesheet" href="([\w./-]+\.css)(?:\?v=\w+)?">\n?/g, (_, f) => { css.push(f); return css.length === 1 ? '<!-- styles -->' : ''; });
    if (css.length) {
      const file = 'bundle-' + p.js + '.css';
      out.set(file, sheetOf(css));
      html = html.replace('<!-- styles -->', '<link rel="stylesheet" href="' + file + '?v=@BUILD@">\n');
    }
    const data = /** @type {Record<string, string>} */ ({}); for (const k of p.packs.concat(p.later || [])) for (const f of files) if (PACKS[k].test(f)) data[f] ||= packs[k];
    html = html.replace(LOAD, 'const load = src => window.S88Bundle(src, src => new Promise(');
    // (the loader's own end: the first "});" that closes it)
    const at = html.indexOf('window.S88Bundle(src'), end = html.indexOf('});', at); html = html.slice(0, end) + '}));' + html.slice(end + 3);
    const first = p.packs.map(k => packs[k]), scriptsOf = [...new Set(Object.values(mine))];
    html = html.replace('</head>', () => head(mine, data, first, p.shows === 'page' ? planOf([...first, ...scriptsOf, 'lib/l10n/catalog-en.js'], ['s88engine.wasm', ...(p.later || []).map(k => packs[k]), parts], now, parts) : p.shows && planOf(scriptsOf, [], now)) + '</head>');
    // (the script of a page itself: its lines are what they were from the end of the head on)
    const top = (/** @type {string} */ s) => s.slice(0, s.indexOf('</head>')).split('\n').length;
    lines[page] = [[top(html), page, top(read(page).toString('utf8'))]];
    out.set(page, Buffer.from(html));
  }
  out.set('faults.json', Buffer.from(JSON.stringify({ ...JSON.parse(read('faults.json').toString('utf8')), about: undefined, lines })));
  return out;
}

/** The worker caches chapters, cards and large optional modules on first use.
 * @param {string} f */
export const installAsset = f => !/^docs\/.*\.md$|^docs\/search\.json$|^cards\/|^s88fit(-drums)?\.(js|wasm)$|^fit-(?!job\.).*\.js$|^table\/hand\.wasm$|^lib\/rapier\/|\.js\.map$/.test(f);

/** everything the app keeps offline, in packs of about 8 MB. Pages are left out: they are fetched as the site serves them.
 * @param {string} dir @param {string[]} files @returns {string[]} */
export function offline(dir, files) {
  const packs = /** @type {string[]} */ ([]); let some = /** @type {[string, Buffer][]} */ ([]), size = 0;
  const close = () => { if (!some.length) return; const name = 'offline-' + packs.length + '.bin'; fs.writeFileSync(path.join(dir, name), pack(some)); packs.push(name); some = []; size = 0; };
  for (const f of files) { if (f.endsWith('.html')) continue; const data = fs.readFileSync(path.join(dir, f)); if (size && size + data.length > OFFLINE) close(); some.push([f, data]); size += data.length; }
  close(); return packs;
}
