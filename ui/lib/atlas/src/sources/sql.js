// @ts-check
// A DATABASE AS A MAP, from one function that asks it: tables, the rows in them a page at a time, and where a foreign key leads.
// It only reads. Every name in a query comes from the database itself, and every value goes beside the query and never in it.
// What asks can be anything: node:sqlite, SQLite in the page, a driver, psql (tools/atlas/spaces/db.mjs). MIT
import { fromPages } from './pages.js';
/** @typedef {{ name: string, type: string, key: number }} Column */
/** @typedef {{ cols: string[], table: string, to: (string | undefined)[] }} Ref */
/** @typedef {import('../../../../../types/data.js').Item} Item */
/** @typedef {import('../../../../../types/data.js').Hit} Hit */
/** @typedef {import('../../../../../types/sheet.js').Fact} Fact */
/** @typedef {import('../../../../../types/sheet.js').Part} Part */
/** @typedef {import('../../../../../types/sql.js').Row} Row */
/** a row that `cols` gives @typedef {{ s: string, t: string, kind: string, has: unknown, about: unknown, name: string, type: string | null, key: unknown }} ColRow */
/** and one of `refs` @typedef {{ s: string, t: string, n: unknown, c: string, rs: string, r: string, rc: string | null }} RefRow */
/** key: the columns that tell one row from another, or none. own: the database numbers its rows itself @typedef {{ id: string, name: string, kind: string, from: string, about: number | null, own: boolean, cols: Column[], key: Column[], refs: Ref[], text: Column[], says: Column | undefined }} Table */

const ROOT = '/', MOST = 200, LONG = 120, FEW = 20, SMALL = 1e5;
const NAMES = ['name', 'title', 'label', 'subject', 'full_name', 'display_name', 'username', 'email', 'slug', 'code', 'description'];
const quoted = (/** @type {string} */ s) => `"${s.replaceAll('"', '""')}"`, part = (/** @type {string} */ s) => encodeURIComponent(s).replaceAll('.', '%2E');

/** how each says what it has. about: roughly how many rows, null when only counting tells. pulse: another answer when a row is another */
const SPEAKS = {
  sqlite: {
    at: (/** @type {number} */ i) => `?${i}`, like: 'LIKE', row: 'rowid', text: /^$|CHAR|TEXT|CLOB/i, pulse: 'PRAGMA data_version',
    cols: `SELECT '' s, t.name t, CASE t.type WHEN 'view' THEN 'view' ELSE 'table' END kind, t.type = 'table' AND NOT t.wr has, NULL about, c.name name, c.type type, c.pk "key"
      FROM pragma_table_list t JOIN pragma_table_xinfo(t.name) c WHERE t.schema = 'main' AND t.type <> 'shadow' AND t.name NOT LIKE 'sqlite\\_%' ESCAPE '\\' AND c.hidden <> 1 ORDER BY t.name, c.cid`,
    refs: `SELECT '' s, t.name t, f.id n, f."from" c, '' rs, f."table" r, f."to" rc FROM pragma_table_list t JOIN pragma_foreign_key_list(t.name) f WHERE t.schema = 'main' ORDER BY t.name, f.id, f.seq`,
    about: (/** @type {Table} */ t) => `SELECT max(rowid) n FROM ${t.from}`,
  },
  postgres: {
    at: (/** @type {number} */ i) => `$${i}`, like: 'ILIKE', row: 'ctid', text: /char|text|name|uuid|USER-DEFINED/i, pulse: 'SELECT sum(n_tup_ins + n_tup_upd + n_tup_del) n FROM pg_stat_user_tables',
    cols: `SELECT n.nspname s, c.relname t, CASE WHEN c.relkind IN ('v', 'm') THEN 'view' ELSE 'table' END kind, c.relkind IN ('r', 'm') has,
      CASE WHEN c.relkind IN ('r', 'm') THEN CASE WHEN c.reltuples < 0 THEN pg_relation_size(c.oid) / 100 ELSE c.reltuples END END about,
      a.attname name, format_type(a.atttypid, NULL) type, coalesce(array_position(i.indkey::int2[], a.attnum) + 1, 0) "key"
      FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
      LEFT JOIN pg_index i ON i.indrelid = c.oid AND i.indisprimary
      WHERE c.relkind IN ('r', 'v', 'm', 'p', 'f') AND NOT c.relispartition AND n.nspname <> 'information_schema' AND n.nspname !~ '^pg_' AND has_table_privilege(c.oid, 'SELECT') ORDER BY 1, 2, a.attnum`,
    refs: `SELECT n.nspname s, c.relname t, k.oid::text n, a.attname c, rn.nspname rs, rc.relname r, ra.attname rc FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
      JOIN pg_class rc ON rc.oid = k.confrelid JOIN pg_namespace rn ON rn.oid = rc.relnamespace CROSS JOIN LATERAL unnest(k.conkey, k.confkey) WITH ORDINALITY u(f, t, o)
      JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum = u.f JOIN pg_attribute ra ON ra.attrelid = rc.oid AND ra.attnum = u.t WHERE k.contype = 'f' ORDER BY 1, 2, 3, u.o`,
    about: null,
  },
};

/** ask: does a query, and gives its rows as objects. live: how often to look whether something has changed, in ms
 * @param {(sql: string, values: string[]) => Promise<readonly Row[]> | readonly Row[]} ask @param {{ dialect?: 'sqlite' | 'postgres', name?: string, live?: number }} [o] @returns {import('../../../../../types/data.js').Source} */
function fromSQL(ask, o = {}) {
  const says = SPEAKS[o.dialect || 'sqlite'], pg = o.dialect === 'postgres';
  /** @type {Promise<Map<string, Table>> | null} */ let known = null;
  /** @type {Map<string, Promise<number>>} */ const counts = new Map();

  // ---- what tables there are
  const tables = () => known ||= read().catch((/** @type {unknown} */ e) => { known = null; throw e; });
  async function read() {
    const [cols, refs] = /** @type {[readonly ColRow[], readonly RefRow[]]} */ (await Promise.all([ask(says.cols, []), ask(says.refs, [])])), /** @type {Map<string, Table>} */ out = new Map();
    const idOf = (/** @type {string} */ s, /** @type {string} */ t) => (s && s !== 'public' ? part(s) + '.' : '') + part(t);
    for (const [id, l] of Map.groupBy(cols, c => idOf(c.s, c.t))) {
      const { s, t, kind, has, about } = /** @type {ColRow} */ (l[0]), all = l.map(c => ({ name: c.name, type: c.type || '', key: Number(c.key) })), key = all.filter(c => c.key).sort((a, b) => a.key - b.key), text = all.filter(c => says.text.test(c.type));
      out.set(id, { id, name: s && s !== 'public' ? `${s}.${t}` : t, kind, from: (s ? quoted(s) + '.' : '') + quoted(t), about: about === null ? null : Number(about), own: !!has, cols: all, refs: [], text,
        key: key.length || !has ? key : [{ name: says.row, type: '', key: 1 }], says: NAMES.flatMap(n => all.find(c => c.name.toLowerCase() === n) || [])[0] || text.find(c => /name|title/i.test(c.name)) || text.find(c => !c.key) });
    }
    for (const l of Map.groupBy(refs, r => [idOf(r.s, r.t), r.n].join(' ')).values()) {
      const q = /** @type {RefRow} */ (l[0]), at = out.get(idOf(q.s, q.t)), to = out.get(idOf(q.rs, q.r));
      if (at && to) at.refs.push({ cols: l.map(r => r.c), table: to.id, to: l.map((r, i) => r.rc ?? to.key[i]?.name) });
    }
    for (const t of out.values()) t.refs.sort((a, b) => t.cols.findIndex(c => c.name === a.cols[0]) - t.cols.findIndex(c => c.name === b.cols[0]));
    return out;
  }
  /** the number that a query comes to, which it calls n @param {string} sql @param {string[]} values */
  const numberOf = async (sql, values) => Number(/** @type {Row} */ ((await ask(sql, values))[0])['n']);
  const count = (/** @type {Table} */ t) => counts.get(t.id) || (counts.set(t.id, counted(t)), /** @type {Promise<number>} */ (counts.get(t.id)));
  const counted = (/** @type {Table} */ t) => numberOf(`SELECT count(*) n FROM ${t.from}`, []).catch((/** @type {unknown} */ e) => { counts.delete(t.id); throw e; });

  // ---- rows, and how they are named
  /** @param {string} id */
  async function find(id) { const [t = '', ...key] = id.split(/[/,]/), at = (await tables()).get(t); return at ? { t: at, key: key.map(decodeURIComponent) } : null; }
  // (a key goes out as text and comes back as text, and the database makes of it what the column is. Bytes go as hex)
  const bytes = (/** @type {Column} */ c) => !pg && /BLOB/i.test(c.type), name = (/** @type {Column} */ c) => c.type === '' && c.name === says.row ? c.name : quoted(c.name);
  const sent = (/** @type {Column} */ c) => pg ? `${name(c)}::text` : bytes(c) ? `hex(${name(c)})` : name(c), given = (/** @type {Column} */ c, /** @type {number} */ i) => bytes(c) ? `unhex(${says.at(i)})` : says.at(i);
  const order = (/** @type {Table} */ t) => t.key.length ? ` ORDER BY ${t.key.map(name).join(', ')}` : '';
  const whose = (/** @type {Table} */ t, from = 1) => t.key.map((c, i) => `${name(c)} = ${given(c, i + from)}`).join(' AND ');
  const refTo = (/** @type {Map<string, Table>} */ all, /** @type {Ref} */ r, /** @type {readonly unknown[]} */ values) => {
    const to = /** @type {Table} */ (all.get(r.table)), key = to.key.map(k => values[r.to.indexOf(k.name)]);
    return key.length && key.every(v => v != null) ? `${to.id}/${key.map(v => part(String(v))).join(',')}` : '';
  };
  /** what a list needs of a row: its key, its name, and where it leads @param {Table} t */
  const brief = t => [...t.key.map((c, i) => `${sent(c)} k${i}`), t.says ? `substr(CAST(${quoted(t.says.name)} AS text), 1, ${LONG}) says` : `NULL says`,
    ...t.refs.flatMap((r, i) => r.cols.map((c, j) => `${sent(/** @type {Column} */ (t.cols.find(q => q.name === c)))} r${i}_${j}`))].join(', ');
  /** @param {Map<string, Table>} all @param {Table} t @param {Row} row @param {number} n its number, for one that has no key @returns {Item & { id: string }} */
  function itemOf(all, t, row, n) {
    const key = t.key.length ? t.key.map((_, i) => String(row['k' + i])) : [String(n)], to = t.refs.flatMap((r, i) => refTo(all, r, r.cols.map((_, j) => row[`r${i}_${j}`])) || []), said = String(row['says'] ?? '').replace(/\s+/g, ' ').trim();
    return { id: `${t.id}/${key.map(part).join(',')}`, name: said || key.join(', '), kind: 'row', note: said && said !== key[0] ? key.join(', ') : '', data: { to } };
  }
  /** @param {Table} t @param {Map<string, Table>} all @returns {Promise<Item>} */
  async function tableItem(t, all) {
    const guess = t.about ?? (says.about && t.own ? await numberOf(says.about(t), []) : null);
    const n = guess !== null && guess <= SMALL ? await count(t) : null, size = Math.sqrt(n ?? guess ?? 1) + 1;
    return { id: t.id, name: t.name, kind: t.kind, size, ...(n !== 0 && { children: /** @type {true} */ (true) }), ...(n === null ? { note: guess ? `about ${Math.round(guess).toLocaleString('en')}` : '' } : { count: n }), data: { to: [...new Set(t.refs.map(r => r.table))].filter(q => q !== t.id && all.has(q)) } };
  }
  const shown = (/** @type {unknown} */ v) => v === null ? '—' : ArrayBuffer.isView(v) ? `${v.byteLength.toLocaleString('en')} bytes` : typeof v === 'object' ? JSON.stringify(v) : String(v);

  return fromPages(async (id, { from, limit }) => {
    const all = await tables(), most = Math.min(limit, MOST);
    if (id === ROOT) return { items: await Promise.all([...all.values()].slice(from, from + most).map(t => tableItem(t, all))), total: all.size, rev: 0 };
    const t = all.get(id);
    if (!t) return { items: [], total: 0, rev: 0 };
    const [rows, total] = await Promise.all([ask(`SELECT ${brief(t)} FROM ${t.from}${order(t)} LIMIT ${Math.trunc(most)} OFFSET ${Math.trunc(from)}`, []), count(t)]);
    return { items: rows.map((r, i) => itemOf(all, t, r, from + i)), total, rev: 0 };
  }, {
    root: ROOT,
    async get(ids) {
      return (await Promise.all(ids.map(item))).flat();
    },
    async locate(id) {
      const at = await find(id);
      if (!at) return id === ROOT ? { path: [] } : null;
      const { t, key } = at;
      if (!key.length) return { path: [ROOT], at: [...(await tables()).keys()].indexOf(t.id) };
      if (!(await row(t, key, '1 AS one')).length) return null;
      const before = t.key.length ? await numberOf(`SELECT count(*) n FROM ${t.from} WHERE (${t.key.map(name).join(', ')}) < (${t.key.map((c, i) => given(c, i + 1)).join(', ')})`, key) : Number(key[0]);
      return { path: [ROOT, t.id], at: before };
    },
    async content(id) {
      const at = await find(id), all = await tables();
      if (!at) return { type: 'text', lines: ['This is not here any more'], from: 0, total: 1 };
      const { t, key } = at, leads = (/** @type {Column} */ c) => t.refs.find(r => r.cols.includes(c.name));
      if (!key.length) return { type: 'sheet', sheet: { name: t.name, about: t.kind, facts: t.cols.map(c => { const r = leads(c); return r ? [c.name, `${c.type}, ${all.get(r.table)?.name}`, r.table] : [c.name, c.type + (c.key ? ', key' : '')]; }), parts: [] } };
      const [got] = await row(t, key, `${brief(t)}, ${t.cols.map((c, i) => `${quoted(c.name)}${pg ? '::text' : ''} v${i}`).join(', ')}`);
      if (!got) return { type: 'text', lines: ['This row is not here any more'], from: 0, total: 1 };
      const facts = await Promise.all(t.cols.map(async (c, i) => {
        const said = shown(got['v' + i]), r = leads(c), to = r && refTo(all, r, r.cols.map((_, j) => got[`r${t.refs.indexOf(r)}_${j}`]));
        if (!to) return /** @type {const} */ ([c.name, said]);
        const [there] = await item(to);
        return /** @type {const} */ ([c.name, there && there.name !== said ? `${there.name}, ${said}` : said, to]);
      }));
      return { type: 'sheet', sheet: { name: itemOf(all, t, got, Number(key[0])).name, about: t.name, facts, parts: await led(all, t, key) } };
    },
    async search(words, { limit, signal }) {
      const all = await tables(), like = `%${words.replace(/[\\%_]/g, '\\$&')}%`, low = words.toLowerCase();
      /** @type {Hit[]} */ const out = [...all.values()].filter(t => t.name.toLowerCase().includes(low)).map(t => ({ id: t.id, name: t.name, kind: t.kind, path: [] }));
      for (const t of all.values()) {
        signal?.throwIfAborted();
        if (out.length >= limit) break;
        if (!t.text.length || !t.key.length) continue;
        const rows = await ask(`SELECT ${brief(t)} FROM ${t.from} WHERE ${t.text.map(c => `CAST(${quoted(c.name)} AS text) ${says.like} ${says.at(1)} ESCAPE '\\'`).join(' OR ')} LIMIT ${Math.trunc(limit - out.length)}`, [like]);
        for (const r of rows) { const { id, name } = itemOf(all, t, r, 0); out.push({ id, name, kind: 'row', path: [t.name] }); }
      }
      return out.slice(0, limit);
    },
    ...(o.live && { watch }),
  });

  /** a thing by its id, in a list, or none @param {string} id @returns {Promise<Item[]>} */
  async function item(id) {
    if (id === ROOT) return [{ id, name: o.name || 'Database', kind: 'database', children: true }];
    const at = await find(id), all = await tables();
    if (!at) return [];
    const { t, key } = at;
    return key.length ? (await row(t, key, brief(t))).map(r => itemOf(all, t, r, Number(key[0]))) : [await tableItem(t, all)];
  }
  /** one row by its key, or by its number when it has none @param {Table} t @param {string[]} key @param {string} what */
  async function row(t, key, what) {
    if (t.key.length) return key.length === t.key.length ? ask(`SELECT ${what} FROM ${t.from} WHERE ${whose(t)}`, key) : [];
    const [at = ''] = key;
    return /^\d+$/.test(at) ? ask(`SELECT ${what} FROM ${t.from} LIMIT 1 OFFSET ${at}`, []) : [];
  }
  /** what leads here from other tables, a few of each @param {Map<string, Table>} all @param {Table} t @param {string[]} key @returns {Promise<Part[]>} */
  async function led(all, t, key) {
    const refs = [...all.values()].flatMap(q => q.refs.filter(r => r.table === t.id && r.to.every(c => t.key.some(k => k.name === c))).map(r => ({ q, r })));
    return (await Promise.all(refs.map(async ({ q, r }) => {
      const at = `${q.name}, by ${r.cols.join(', ')}`, where = r.cols.map((c, i) => `${quoted(c)} = ${given(/** @type {Column} */ (t.key.find(k => k.name === r.to[i])), i + 1)}`).join(' AND ');
      const rows = await Promise.resolve(ask(`SELECT ${brief(q)} FROM ${q.from} WHERE ${where} LIMIT ${FEW + 1}`, r.to.map(c => /** @type {string} */ (key[t.key.findIndex(k => k.name === c)])))).catch(() => null);
      if (!rows) return [{ name: at, text: 'This could not be read' }];
      if (!rows.length || !q.key.length) return [];
      /** @type {Fact[]} */ const facts = rows.slice(0, FEW).map((w, n) => { const { name: called, id } = itemOf(all, q, w, 0); return [String(n + 1), called, id]; });
      if (rows.length > FEW) facts.push(['…', `more than ${FEW}`]);
      return [{ name: at, facts }];
    }))).flat();
  }
  /** @param {(c: import('../../../../../types/data.js').SourceChange) => void} changed */
  function watch(changed) {
    let was = '', over = false;
    const look = async () => {
      const now = JSON.stringify(await Promise.resolve(ask(says.pulse, [])).catch(() => was && /** @type {unknown} */ (JSON.parse(was))));
      if (over) return;
      if (was && now !== was) { known = null; counts.clear(); changed({ type: 'reset' }); }
      was = now;
      timer = setTimeout(look, o.live);
    };
    /** @type {ReturnType<typeof setTimeout>} */ let timer = setTimeout(look);
    return () => { over = true; clearTimeout(timer); };
  }
}
export { fromSQL };
