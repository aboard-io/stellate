// A score in Humdrum's **kern (https://www.humdrum.org/rep/kern/) as its notes: the Chopin Institute's scores of the first editions
// are written so. A line of the file is a moment and a column is a voice; a column splits (*^) and joins (*v) as voices do. The
// file is read as text and never run. The notes come out as tools/lily_notes.mjs has them.
import { sounded } from './lily_notes.mjs';
const GRACE = 9 / 40, FEEL = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }, KEYS = { c: 0, d: 2, e: 4, f: -1, g: 1, a: 3, b: 5 };
const pitch = x => { const m = /([a-g]+|[A-G]+)(#+|-+)?/.exec(x); if (!m) return null; const l = m[1][0], low = l.toLowerCase(), n = m[1].length; return (l === low ? 60 + 12 * (n - 1) : 48 - 12 * (n - 1)) + FEEL[low] + (m[2] ? (m[2][0] === '#' ? 1 : -1) * m[2].length : 0); };
/** a length in quarter notes: 4, 8., 0 for a breve, 3%2 for two thirds of a whole */
const long = x => { const m = /(\d+)(?:%(\d+))?(\.*)/.exec(x); if (!m) return 0; let d = /^0+$/.test(m[1]) ? 4 * 2 ** m[1].length : 4 / +m[1] * +(m[2] || 1), a = d; for (const _ of m[3]) d += a /= 2; return d; };

/** @param {string} text @param {{ plain?: boolean, quarter?: number, above?: boolean }} [o] as notesOf takes them. The staves come from the top down
 *  @returns {{ parts: any[], tempos: any[], meters: any[], key: string, pickup: number, end: number, off: number[], fresh: number[], count: number, lines: number[], marks: any[], repeats: boolean }} */
export function readKern(text, o = {}) {
  const staves = new Map(), meters = [], tempos = [], keys = [], marks = [], lines = []; let cols = [], t = 0, key = '', repeats = false, small = null, bar = 0;
  const staff = n => { if (!staves.has(n)) staves.set(n, { n, notes: [], open: new Map() }); return staves.get(n); };
  for (const line of text.split(/\r?\n/)) {
    if (!line || line.startsWith('!')) continue; const at = line.split('\t');
    if (at.some(x => x.startsWith('**'))) { cols = at.map(x => ({ kind: x, staff: '1', busy: 0, grace: [] })); continue; }
    if (at.length !== cols.length) throw new Error('kern: ' + at.length + ' columns where there are ' + cols.length + ' at ' + t);
    const pending = cols.map(c => c.busy).filter(b => b > t + 1e-6);
    if (at[0].startsWith('=')) {
      const sure = cols.filter(c => c.kind === '**kern' && c !== small?.c).map(c => c.busy), stop = Math.max(bar, ...sure);
      // (a run in small notes has the length of what is under it, whatever its notes say)
      if (small && small.c.busy > stop + 1e-3 && small.b > small.a) { const by = (small.b - small.a + stop - small.c.busy) / (small.b - small.a); for (const x of small.notes) if (x.t >= small.a - 1e-6) { const e = x.t + x.d, to = q => (q <= small.b ? small.a + (q - small.a) * by : q + stop - small.c.busy); x.t = to(x.t); x.d = to(e) - x.t; } small.c.busy = stop; }
      small = null; t = Math.max(...cols.map(c => c.busy)); t = Math.round(t * 1e6) / 1e6; bar = t; for (const c of cols) c.busy = t; lines.push(t); if (/:/.test(at[0])) repeats = true; continue; }
    if (at.some(x => x.startsWith('*'))) {
      const next = []; let joined = null;
      at.forEach((x, i) => { const c = cols[i], notes = c.kind === '**kern';
        if (x === '*^') { next.push(c, { ...c, grace: [] }); joined = null; return; } if (x === '*v') { if (joined) { joined.busy = Math.max(joined.busy, c.busy); joined.grace.push(...c.grace.filter(g => !joined.grace.includes(g))); } else next.push(joined = c); return; } joined = null; if (x === '*-') return;
        next.push(c); let m; if ((m = /^\*staff(\d+)/.exec(x))) c.staff = m[1]; if (!notes) return;
        if (x === '*cue') small = { c, a: Math.max(c.busy, bar), b: 0, notes: [] }; if (x === '*Xcue' && small) small.b = c.busy;
        if ((m = /^\*M(\d+)\/(\d+)$/.exec(x)) && !meters.some(q => Math.abs(q.t - t) < 1e-6)) meters.push({ t, num: +m[1], den: +m[2] });
        if ((m = /^\*MM(\d+(?:\.\d+)?)$/.exec(x)) && !tempos.some(q => Math.abs(q.t - t) < 1e-6)) tempos.push({ t, bpm: +m[1] });
        if ((m = /^\*k\[(.*)\]$/.exec(x))) { const f = (m[1].match(/#/g) || []).length - (m[1].match(/-/g) || []).length; if (keys.at(-1)?.f !== f) keys.push({ t, f }); }
        if (!key && (m = /^\*([A-Ga-g])([#-]?):/.exec(x))) key = m[1].toUpperCase() + ({ '#': ' sharp', '-': ' flat' }[m[2]] || '') + (m[1] === m[1].toLowerCase() ? ' minor' : ' major'); });
      cols = next; continue;
    }
    // the moment of a line is where the first voice still sounding ends
    if (at.some((x, i) => cols[i].kind === '**kern' && x !== '.' && !/[qQ]/.test(x)) && pending.length) t = Math.min(...pending); else if (at.some((x, i) => cols[i].kind === '**dynam' && x !== '.') && pending.length && !at.some((x, i) => cols[i].kind === '**kern' && /q/i.test(x))) t = Math.min(...pending);
    at.forEach((x, i) => { const c = cols[i]; if (x === '.') return;
      if (c.kind === '**dynam') { for (const y of x.match(/[<>]|[[\]]|[a-z]+/g) || []) if (/^(<|>)$/.test(y)) marks.push([t, y, '']); else if (/^[[\]]$/.test(y)) marks.push([t, '!', '']); else if (/^(p+|f+|m[pf]|s?fz?p?|rfz?|sfz)$/.test(y)) marks.push([t, y === 'fz' ? 'sfz' : y, '']); return; }
      if (c.kind !== '**kern') return; const s = staff(c.staff), list = x.split(' ').filter(y => !/r/.test(y)), quick = /q/i.test(x);
      if (quick) { if (list.length) c.grace.push({ d: long(x) * GRACE || GRACE / 2, ns: list.map(pitch) }); return; }
      const from = c.busy > bar - 1e-6 && Math.abs(c.busy - t) < 0.4 ? c.busy : t, d = long(x); c.busy = from + d;
      if (c.grace.length) { let g = Math.max(0, from - c.grace.reduce((a, y) => a + y.d, 0)); for (const y of c.grace) { for (const n of y.ns) s.notes.push({ t: g, d: y.d, n, v: 76, grace: true }); g += y.d; } c.grace = []; }
      const ns = list.map(pitch), up = [...ns].sort((a, b) => a - b), roll = /:/.test(x) && ns.length > 1;
      list.forEach((y, k) => { const n = ns[k]; if (n == null) return; const again = /[\]_]/.test(y), was = again ? s.open.get(n) : null; let note = was && Math.abs(was.t + was.d - from) < 1e-6 ? was : null;
        const orn = /t/i.test(y) ? 'trill' : /[wW]/.test(y) ? 'mordent' : /m/i.test(y) ? 'prall' : /S/.test(y) ? 'turn' : /\$/.test(y) ? 'reverseturn' : '';
        if (note) note.d += d; else s.notes.push(note = { t: from, d, n, v: 80, ...(orn ? { orn } : {}), ...(roll ? { roll: up.indexOf(n) / up.length } : {}), ...(/`/.test(x) ? { wedge: true } : /'/.test(x) ? { dot: true, ten: /~/.test(x) } : {}) });
        if (small?.c === c) small.notes.push(note);
        if (/[[_]/.test(y)) s.open.set(n, note); else s.open.delete(n); }); });
  }
  const end = Math.max(t, ...cols.map(c => c.busy)), full = m => m.num * 4 / m.den, first = lines.find(x => x > 1e-6) || 0; if (!meters.length) meters.push({ t: 0, num: 4, den: 4 });
  const pickup = first && first < full(meters[0]) - 1e-3 ? first : 0;
  // a bar longer or shorter than its metre is as long as it is: the next one begins afresh
  const whole = q => full(meters.filter(m => m.t <= q + 1e-6).pop() || meters[0]), fresh = new Set();
  lines.forEach((x, i) => { const a = i ? lines[i - 1] : 0; if (x - a < 1e-6 || (!i && pickup) || x > end - 1e-3 || Math.abs(x - a - whole(a)) < 1e-3) return; fresh.add(x); if (!meters.some(m => Math.abs(m.t - x) < 1e-6)) meters.push({ ...meters.filter(m => m.t < x).pop(), t: x }); meters.sort((p, q) => p.t - q.t); });
  const line = x => { let a = pickup, m = meters[0], k = 0; for (;;) { while (meters[k + 1] && meters[k + 1].t <= a + 1e-6) m = meters[++k]; if (a >= x - 1e-3) return Math.abs(a - x) < 1e-3; a += full(m); if (meters[k + 1] && meters[k + 1].t < a - 1e-6 && fresh.has(meters[k + 1].t)) a = meters[k + 1].t; } };
  const parts = [...staves.values()].filter(s => s.notes.length).sort((a, b) => a.n - b.n).map((s, i) => ({ id: String(i), name: 'staff ' + s.n, notes: (o.plain ? s.notes : sounded(s.notes, keys, o)).sort((a, b) => a.t - b.t || a.n - b.n) }));
  return { parts, tempos, meters, key, pickup, end, off: lines.filter(x => x > 1e-6 && x < end - 1e-3 && !fresh.has(x) && !line(x)), fresh: [...fresh], count: lines.length, lines, marks, repeats };
}
