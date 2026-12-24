// What SPL's tests touch, by definition: each public function of a library, each script of a kind (an
// effect, a rack, a genre, a studio, a course ...) and each preset. A run says what it called
// (ui/os/app/spl-test.js); this holds that against everything there is. What no test touches is known, in
// tools/spl-untested.json, and that list only gets shorter: a new definition with no test is not added to
// it, it fails.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { ROOT, SPL, language, testFiles } from './spl_tests.mjs';
import { isScript } from './spl_files.mjs';

const GAPS = join(ROOT, 'tools/spl-untested.json');
/** the kinds of script a player or a writer opens by name, and what one is called */
const KINDS = [
  'effects',
  'instruments',
  'racks',
  'genres',
  'studios',
  'courses',
  'lessons',
  'examples',
  'songs',
  'scores',
  'mangles',
  'clip-mangles',
  'pictures',
  'panels',
  'voices',
  'repertoire',
  'stellate-85',
  'faces',
];
const PRESETS = /** @type {Record<string, string>} */ ({
  patches: 'patch',
  kits: 'kit',
  inserts: 'insert',
  fx: 'fx',
  mangles: 'mangles',
  grooves: 'grooves',
});

/**
 * everything that wants a test, by kind: { functions: ["theory::scale", ...], effects: ["effects/wah", ...]
 * }
 */
export function definitions() {
  /** @type {Record<string, string[]>} */ const all = { functions: [] };
  const P = language().S88Spl,
    libs = join(SPL, 'libraries');
  // (a library goes by its file's name, whichever folder it is filed in)
  for (const f of readdirSync(libs, { recursive: true }).map(String).filter(isScript).sort()) {
    const lib = f.slice(0, -4).split(sep).at(-1),
      r = P.parse(readFileSync(join(libs, f), 'utf8'));
    if (!r.ok) throw new Error(`${f}:${r.line}: ${r.error}`);
    for (const [name, d] of [...Object.entries(r.defs || {}), ...Object.entries(r.dsps || {})])
      if (r.hasExport ? /** @type {any} */ (d).exported : !name.startsWith('_'))
        all.functions.push(lib + '::' + name);
  }
  for (const kind of KINDS) {
    const files = readdirSync(join(SPL, kind), { recursive: true }).map(String).filter(isScript).sort();
    all[kind] = files.map(f => kind + '/' + f.slice(0, -4).split(sep).at(-1));
  }
  all.presets = Object.entries(PRESETS).flatMap(([file, kind]) => {
    const list = JSON.parse(readFileSync(join(ROOT, 'ui/presets', file + '.json'), 'utf8'));
    return list.map((/** @type {any} */ p) => kind + '/' + p.name);
  });
  return all;
}
/** the functions a test names itself, not only ones another function called on the way */
function named() {
  const words = new Set();
  for (const f of testFiles())
    for (const w of readFileSync(join(ROOT, f), 'utf8').match(/[A-Za-z_]\w*/g) || []) words.add(w);
  return words;
}

/** @param {Set<string>} touched */
export function report(touched) {
  const all = definitions(),
    said = named();
  /** @type {Record<string, { all: number, touched: number, named?: number, missing: string[] }>} */
  const data =
    {};
  for (const [kind, list] of Object.entries(all)) {
    const key = (/** @type {string} */ n) =>
      kind === 'functions' ? n : (kind === 'presets' ? 'preset:' : 'script:') + n;
    // (a drum's sound is one of the patches, and goes on a pad)
    const missing = list.filter(
      n => !touched.has(key(n)) && !touched.has(key(n).replace('preset:patch/', 'preset:pad/')),
    );
    data[kind] = { all: list.length, touched: list.length - missing.length, missing };
    if (kind === 'functions')
      data[kind].named = list.filter(n => touched.has(n) && said.has(n.split('::')[1])).length;
  }
  return {
    data,
    /** @param {boolean} long every name left out */
    lines(long) {
      const out = ['what the tests touch'];
      for (const [kind, d] of Object.entries(data)) {
        const share = d.all ? Math.floor((d.touched * 100) / d.all) : 100;
        out.push(
          `  ${kind.padEnd(13)} ${String(d.touched).padStart(5)} of ${String(d.all).padEnd(5)}` +
          ` ${String(share).padStart(3)}%` +
            (d.named === undefined ? '' : `  (${d.named} named in a test, the rest called on the way)`),
        );
        if (long) for (const n of d.missing) out.push('        ' + n);
      }
      return out;
    },
    /** the known gaps written again with what is now tested, or gone, left out: never anything new */
    write() {
      const known = existsSync(GAPS) ? JSON.parse(readFileSync(GAPS, 'utf8')) : null,
        now = /** @type {Record<string, string[]>} */ ({});
      for (const [kind, d] of Object.entries(data)) {
        const left = known ? d.missing.filter(n => (known[kind] || []).includes(n)) : d.missing;
        if (left.length) now[kind] = left;
      }
      writeFileSync(GAPS, JSON.stringify(now, null, 1) + '\n');
      console.log(
        '\n' +
          relative(ROOT, GAPS) +
          ': ' +
          Object.values(now).reduce((n, l) => n + l.length, 0) +
          ' known gaps',
      );
    },
  };
}
/**
 * what is new and has no test, and what the list says that is no longer so
 * @param {ReturnType<typeof report>} cover
 */
export function gaps(cover) {
  const known = existsSync(GAPS) ? JSON.parse(readFileSync(GAPS, 'utf8')) : {},
    lines = [];
  const fresh = Object.entries(cover.data).flatMap(([kind, d]) =>
    d.missing.filter(n => !(known[kind] || []).includes(n)),
  );
  const closed = Object.entries(known).flatMap(([kind, list]) =>
    list.filter((/** @type {string} */ n) => !cover.data[kind]?.missing.includes(n)),
  );
  if (fresh.length)
    lines.push(
      '',
      'FAIL  new, with no test (docs/SPL-TESTS.md says how to write one): ' +
        fresh.slice(0, 20).join(', ') +
        (fresh.length > 20 ? ` and ${fresh.length - 20} more` : ''),
    );
  if (closed.length)
    lines.push(
      '',
      `FAIL  ${closed.length} of the known gaps closed, or gone: node tools/spl-test.mjs --write takes this off the list`,
    );
  return { ok: !fresh.length && !closed.length, lines };
}
