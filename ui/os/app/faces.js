// STELLATE 88: faces (docs/HIG.md 12). A face is what a panel shows, declared in SPL (ui/spl/faces, use "faces"): a
// title, rows of commands, the rows folded under MORE, and the shapes (a cube: three settings; a point: two). A face's
// radar (a face written before) is still read: its settings are drawn as bars, rows of four over the rows. A page asks for its face (A.face) and hands the
// rows to the toolkit (K.form), which draws each command as the control it is. So what a panel shows, and what it
// folds away, is a script in the library: a person opens it, moves a line, and RUN keeps their own (A.faceRun).
(function () {
'use strict';
const A = window.S88App, L = window.S88L, P = window.S88Spl, C = window.S88C;
const KEY = 's88.faces';
/** @type {Record<string, any>} */ const faces = Object.create(null);
/** @type {Record<string, string>} */ let mine = {};
try { mine = JSON.parse((typeof localStorage !== 'undefined' && localStorage.getItem(KEY)) || '{}') || {}; } catch (e) { mine = {}; }
const idOf = (/** @type {string} */ src) => { const m = /^#\s*@face\s+([a-z][a-z0-9.-]*)\s*$/m.exec(src); return m ? m[1] : ''; };
/** is this script a face? @param {string} src */
A.faceScript = src => /^\s*use\s+"faces"/m.test(src) && /^\s*let\s+face\b/m.test(src) && !!idOf(src);
// a cell is a command that exists, with plain arguments; a row a list of cells or a caption
const cellOk = (/** @type {any} */ c) => !!c && typeof c === 'object' && (typeof c.head === 'string' || (typeof c.cmd === 'string' && !!C.get(c.cmd)));
const rowsOk = (/** @type {any} */ rows) => Array.isArray(rows) && rows.every(r => Array.isArray(r) ? r.length > 0 && r.length <= 6 && r.every(cellOk) : cellOk(r));
/** a face's script, read: it declares, it runs no commands @param {string} src */
A.readFace = async src => {
  const parsed = P.parse(src);
  if (!parsed.ok) throw Object.assign(Error(parsed.error || 'Check the face.'), { line: parsed.line });
  const session = { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88 };
  const result = await P.run(src, { song: () => ({}), has: () => false, check: () => [], exec: () => false, whyNot: () => 'A face declares; it runs no commands.',
    lib: (/** @type {string} */ name) => name === 'faces' ? A.splHost.lib(name) : null }, session);
  if (!result.ok) throw Object.assign(Error(result.error || 'Check the face.'), { line: result.line });
  const face = /** @type {any} */ (session.vars.get('face')), id = idOf(src);
  if (!id) throw Error('Name the face: # @face voice');
  if (!face || typeof face.title !== 'string') throw Error('Declare let face with a title and rows.');
  for (const k of ['rows', 'more']) if (face[k] != null && !rowsOk(face[k])) throw Error('In ' + k + ', each row is a list of up to six commands that exist.');
  for (const k of ['cube', 'point', 'radar']) if (face[k] != null && !(Array.isArray(face[k]) && face[k].every(cellOk))) throw Error('In ' + k + ', list commands that exist.');
  if (face.cube && face.cube.length !== 3) throw Error('A cube is three settings.');
  if (face.point && face.point.length !== 2) throw Error('A point is two settings.');
  if (face.radar && (face.radar.length < 3 || face.radar.length > 8)) throw Error('A radar is three to eight settings.');
  return Object.assign({ id, rows: [], more: [] }, face);
};
/** the face `id`, or null until it has loaded (the page draws its own until then) @param {string} id */
A.face = id => faces[id] || null;
/** RUN on a face's script: keep it as yours on this machine, and show it @param {string} src */
A.faceRun = async src => {
  const face = await A.readFace(src);
  faces[face.id] = face; mine[face.id] = src;
  try { localStorage.setItem(KEY, JSON.stringify(mine)); } catch (e) { /* private mode */ }
  return face.id;
};
/** the factory's face again @param {string} id */
A.faceReset = async id => { delete mine[id]; try { localStorage.setItem(KEY, JSON.stringify(mine)); } catch (e) { /* private mode */ } const src = await L.fetchText('spl/faces/' + id + '.spl'); if (src) faces[id] = await A.readFace(src); };
/** a face's source: yours, else the factory's @param {string} id */
A.faceSource = async id => mine[id] != null ? mine[id] : L.fetchText('spl/faces/' + id + '.spl');
// read them all at the start: yours where you have one (a face of yours that no longer reads falls back to the factory's)
A.facesReady = (async () => {
  for (const id of A.splFaces || []) {
    try { const src = await A.faceSource(id); if (src) faces[id] = await A.readFace(src); }
    catch (e) { try { const src = await L.fetchText('spl/faces/' + id + '.spl'); if (src) faces[id] = await A.readFace(src); } catch (e2) { /* the page draws its own */ } }
  }
})();
})();
