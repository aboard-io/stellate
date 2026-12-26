// node tools/grid-map.mjs SHEET...   moves each size of a style sheet to the nearest one on the scales of docs/GRID.md. It can be run again after a merge.
// Look at pictures afterwards: it does not see line heights, sizes in grid-template, inline styles or constants in code, nor two sizes that must agree (a circle and the margin that centres it).
import fs from 'node:fs';
const near = (n, l) => l.reduce((a, b) => Math.abs(b - n) < Math.abs(a - n) || (Math.abs(b - n) === Math.abs(a - n) && b > a) ? b : a);
const SP = [0, 1, 2, 3, 6, 12, 18, 24, 30, 36, 42, 48], CO = [0, 1, 2, 3, 6, 12], HI = [0, 1, 2, 3, 6, 12, 18, 24, 30, 36, 42, 48, 60, 72, 84];
const kind = n => /^font(-size)?$/.test(n) ? 'type' : /^((row-|column-)?gap|padding.*|margin.*)$/.test(n) ? 'space' : /^border-radius$/.test(n) ? 'corner' : /^((min-|max-)?(height|width)|flex-basis)$/.test(n) ? 'size' : null;
const type = (n, small) => n < 12.8 ? 12 : n === 15 && small ? 15 : n < 16 ? 14 : n <= 20 ? 18 : n <= 27 ? 24 : n <= 40 ? 30 : n;
for (const f of process.argv.slice(2)) {
  const s = fs.readFileSync(f, 'utf8'); let out = '', i = 0; const stack = []; let start = 0, n = 0;
  // walk: comments and strings as they are; a declaration is what is between { ; and ; }
  const decl = t => { const m = /^(\s*)([a-z-]+)(\s*:\s*)([\s\S]*)$/.exec(t); if (!m) return t; const k = kind(m[2]); if (!k) return t; const small = stack.some(q => /@media/.test(q) && /(coarse|max-width: *(6|8|5)\d\d)/.test(q));
    const v = m[4].replace(/(\/\s*)?(?<![\w.])(-?)(\d+(?:\.\d+)?)px/g, (all, slash, minus, num) => { const x = Number(num); if (slash) return all; let r = k === 'type' ? type(x, small) : k === 'space' ? (x > 48 ? x : near(x, SP)) : k === 'corner' ? (x > 20 ? x : x > 11 ? 12 : x > 4 ? 6 : x > 2 ? 3 : x) : null;
      if (k === 'size') { if ((x === 44 || x === 43) && !/calc|clamp|min\(|max\(/.test(m[4])) { n++; return 'var(--tap)'; } r = x > 84 ? Math.round(x / 6) * 6 : near(x, HI); if (/max-width/.test(m[2]) && x > 200) r = x; }
      if (r !== x) n++; return minus + r + 'px'; });
    return m[1] + m[2] + m[3] + v; };
  const flush = to => { out += decl(s.slice(start, to)); start = to; };
  while (i < s.length) { if (s.startsWith('/*', i)) { const e = s.indexOf('*/', i) + 2; if (!s.slice(start, i).trim()) { out += s.slice(start, e); start = e; } i = e; continue; }
    const c = s[i]; if (c === '"' || c === "'") { i = s.indexOf(c, i + 1) + 1; continue; } if (c === '(') { let d = 1; i++; while (d) { if (s[i] === '(') d++; if (s[i] === ')') d--; i++; } continue; }
    if (c === '{') { stack.push(s.slice(start, i)); out += s.slice(start, i + 1); start = ++i; continue; }
    if (c === ';') { flush(i); out += ';'; start = ++i; continue; } if (c === '}') { flush(i); stack.pop(); out += '}'; start = ++i; continue; } i++; }
  out += s.slice(start); fs.writeFileSync(f, out); console.log(f, n, 'sizes moved');
}
