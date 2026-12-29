// A module of a rack as the reference tells it. What it does is said once, in the comment under "# @module" over its def, which
// ADD MODULE shows too. Its jacks and its knobs are read from one that is made. ref.mjs writes the tables, and an example
// that puts the module between an oscillator and the way out, or on the pitch of one, where nobody has written a better one.
import { facts } from './facts.mjs';
import { machine } from './machine.mjs';

/** what every library's script starts with: how a rack for its modules is made, an oscillator and where it goes */
const HOUSE = lib => (lib.startsWith('matrix') ? { use: 'matrix-systems', open: 'let r = rack("CABINET")\nmatrixrack(r)' } : !lib.startsWith('euro') ? { use: lib, open: 'let r = rack("RACK")' }
  : { use: 'euro-systems', open: 'let r = eurorack("CASE", 1, 104)', osc: 'let osc = oscillator(r, "OSC", 1)', way: 'let way = output2(r, "OUTPUT")', wire: (a, b) => 'patch(' + a + ', ' + b + ')', pitch: 'osc.voct', saw: 'osc.saw' });
const num = v => String(+(+v).toPrecision(4));

export const callOf = (fn, args, name) => fn + '(' + ['r', '"' + name + '"', ...args].join(', ') + ')';
/** what a drawer's title says beside the module's own name, left off as ADD MODULE leaves it */
export const nameOf = title => title.replace(/^(EURO|MATRIX) /, '').slice(0, 16);

/** the module that CALL makes in an empty rack, called NAME: { jacks: [{ key, name, dir, kind, side }], knobs: [{ name, at, low, high, start, shown }] } */
export async function made(lib, call, name) {
  const { run } = await machine(), F = await facts(), H = HOUSE(lib), R = F.w.S88Racks, C = F.w.S88RackCase;
  const r = await run('use "' + H.use + '"\n' + H.open + '\nlet m = ' + call + '\nsay m');
  if (!r.ok) throw Error(lib + ' ' + call + ': line ' + r.line + ': ' + r.error);
  const g = JSON.parse(r.after).micro.at(-1).graph, mod = F.A.rackOf(g, 'VOICE').modules.find(m => m.name === name), type = new Map(g.nodes.map(n => [n.id, n.type]));
  const back = JSON.parse(r.out[0].replace(/([{,]\s*)([A-Za-z_]\w*):/g, '$1"$2":').replace(/\bnone\b/g, 'null')), jacks = [];
  const take = (key, v) => { if (Array.isArray(v)) v.forEach((x, i) => take(key + '[' + i + ']', x)); else if (v && v.id && v.port != null) {
    const at = mod.jacks.filter(j => j.node === v.id && j.port === v.port && (!v.dir || v.dir === j.dir)), j = at.find(q => at.length < 2 || q.dir === (/^(out|sum|thru)/.test(key) ? 'out' : 'in')); if (j) jacks.push({ key, name: j.name, dir: j.dir, kind: j.kind, side: v.side || '' }); } };
  for (const [k, v] of Object.entries(back)) take(k, v);
  const knobs = mod.knobs.map(k => { const d = R.dial(k, type.get(k.node) || '', name), scale = d.scale || 1, unit = d.unit || '';
    return { name: k.name, node: k.node.slice(k.node.indexOf('.') + 1), param: k.param, low: d.min / scale, high: d.max / scale, start: k.value, shown: d.names ? d.names.map((n, i) => i + ' ' + n).join(', ') : d.kind === 'switch' ? 'OFF, ON' : num(d.min) + ' to ' + num(d.max) + (unit ? ' ' + unit : '') }; });
  return { jacks, knobs };
}

/** rows that differ in their number alone, three or more, as one: IN 1 to IN 8 */
function gathered(rows, same) {
  const out = [], split = s => /^(.*?)(\d+)(\D*)$/.exec(s);
  for (let i = 0; i < rows.length;) {
    let j = i + 1; const a = rows[i].map(split);
    const follows = (r, k) => r.every((x, c) => { if (same.includes(c)) return x === rows[i][c]; const p = split(x), q = a[c]; return x === rows[i][c] || (p && q && p[1] === q[1] && p[3] === q[3] && +p[2] === +q[2] + k); });
    while (j < rows.length && follows(rows[j], j - i)) ++j;
    if (j - i >= 3) { out.push(rows[i].map((x, c) => (x === rows[j - 1][c] ? x : x + ' to ' + rows[j - 1][c]))); i = j; } else out.push(rows[i++]);
  }
  return out;
}
/** its two tables: [caption, head, rows] each */
export function tables(fn, M) {
  const lines = { above: ', on the lines for sound', below: ', on the lines for control', both: ', on both sets of lines' }, way = j => (j.kind === 'j' ? 'Joint' : j.dir === 'in' ? 'In' : 'Out') + (lines[j.side] || '');
  return [M.jacks.length && ['Jacks of ' + fn, ['In the map', 'On the panel', 'Direction'], gathered(M.jacks.map(j => ['`' + j.key + '`', j.name, way(j)]), [2])],
    M.knobs.length && ['Knobs of ' + fn, ['Knob', 'Node and setting', 'Range', 'Start', 'On the panel'], gathered(M.knobs.map(k => [k.name, '`' + k.node + '` `' + k.param + '`', num(k.low) + ' to ' + num(k.high), num(k.start), k.shown]), [2, 3, 4])]].filter(Boolean);
}

/** a rack in which the module is heard. GROUP is the drawer that it says it belongs to: what moves a pitch, with a slow wave going
 * in where it takes something, or what a sound comes from, or goes through */
export function example(lib, fn, args, name, group, M) {
  const H = HOUSE(lib), call = 'let m = ' + callOf(fn, args, name), plain = M.jacks.filter(j => j.kind !== 'j');
  const key = (dir, best, any) => { const l = plain.filter(j => j.dir === dir).map(j => j.key), k = best.find(b => l.includes(b)) || (any && l[0]); return k && 'm.' + k; };
  const into = key('in', ['input', 'in1', 'a']), out = key('out', ['out', 'mix', 'low', 'out1', 'left', 'cv', 'steps', 'sine'], true); if (!out || !H.osc) return '';
  const moves = /^(CONTROL|SEQUENCE|UTILITY|RANDOM)$/.test(group), l = ['use "' + H.use + '"', 'track.select track=2', H.open];
  if (moves) l.push(H.osc, ...(into ? ['let slow = lfo4(r, "LFO")'] : []), call, H.way, ...(into ? [H.wire('slow.sine', into)] : []), H.wire(out, H.pitch), H.wire(H.saw, 'way.in1'));
  else if (/^(SOURCE|VOICE|MODEL)$/.test(group)) l.push(call, H.way, H.wire(out, 'way.in1'));
  else if (into) l.push(H.osc, call, H.way, H.wire(H.saw, into), H.wire(out, 'way.in1')); else return '';
  return [...l, 'play(r, 300)'].join('\n');
}
