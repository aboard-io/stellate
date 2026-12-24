// A JSON file as a tree of its keys and values, for the map (docs/ZUI.md, 16). It is made when someone goes in, not when the index is built. MIT
const MOST = 60000, FAN = 40, short = (s, n = 48) => s.length > n ? s.slice(0, n - 1) + '\u2026' : s, esc = k => String(k).replace(/~/g, '~0').replace(/\//g, '~1');
const isBox = v => v !== null && typeof v === 'object', kindOf = v => Array.isArray(v) ? 'list' : isBox(v) ? 'object' : 'value';
/** what a thing in a list is called: by the words it has for itself, after its number */
const titleOf = v => { if (!isBox(v) || Array.isArray(v)) return ''; for (const k of ['name', 'title', 'label', 'id', 'key', 'type', 'kind']) if (typeof v[k] === 'string' && v[k]) return short(v[k], 40); return ''; };
const said = v => typeof v === 'string' ? short(v.replace(/\s+/g, ' ')) || '\u201c\u201d' : String(v);

/** @param {string} text @returns {boolean} whether there is anything in it to go into */
export function hasParts(text) { const c = /\S/.exec(text)?.[0]; if (c !== '{' && c !== '[') return false; try { const v = JSON.parse(text); return Object.keys(v).length > 0; } catch { return false; } }

/** Fills `root` (the file's own node) with what is in the text. make: makes a node under another, from { id, name, kind, note, size, value } */
export function grow(text, root, rel, make) {
  let left = MOST;
  const fill = (node, at, entries, list, way = /** @type {string[]} */ ([])) => {
    if (entries.length > FAN * 1.5) { // (a long list goes in by ranges, each of them named by its ends)
      let per = FAN; while (Math.ceil(entries.length / per) > FAN) per *= FAN;
      for (let i = 0; i < entries.length; i += per) { const l = entries.slice(i, i + per), a = l[0][0], b = l[l.length - 1][0], g = make(node, { id: `j:${rel}#${at}/[${i}]`, name: short(String(a), 20) + ' \u2013 ' + short(String(b), 20), kind: 'range', note: l.length + (list ? ' items' : ' keys'), size: 0, value: list ? l.map(e => e[1]) : Object.fromEntries(l) }); g.way = [...way, String(a)]; g.wayTo = [...way, String(b)]; --left; fill(g, at + `/[${i}]`, l, list, way); }
      return;
    }
    for (const [k, v] of entries) {
      if (--left < 0) return; const id = `j:${rel}#${at}/${esc(k)}`, kind = kindOf(v), own = isBox(v) ? Object.entries(v) : [], flat = kind === 'list' && own.length > 0 && v.every(q => !isBox(q)), t = list ? titleOf(v) : '';
      if (kind === 'value') { make(node, { id, name: list ? said(v) : `${short(String(k), 40)}: ${said(v)}`, kind, note: list ? '#' + k : '', size: typeof v === 'string' ? 1 + Math.floor(v.length / 80) : 1, value: v }).way = [...way, k]; continue; }
      const name = list ? t ? `${k} ${t}` : `${k}${kind === 'list' ? '' : ' ' + short(Object.keys(v).slice(0, 3).join(', '), 40)}` : short(String(k), 60);
      // (a row of plain values is one thing: its numbers say nothing one by one)
      if (flat && own.length > 8 || !own.length) { make(node, { id, name, kind, note: own.length ? `${own.length} values: ${short(v.slice(0, 12).map(said).join(', '), 80)}` : 'empty', size: Math.max(1, Math.ceil(own.length / 8)), value: v }).way = [...way, k]; continue; }
      const n = make(node, { id, name, kind, note: own.length + (kind === 'list' ? ' items' : ' keys'), size: 0, value: v }); n.way = [...way, k]; fill(n, at + '/' + esc(k), own, kind === 'list', n.way);
    }
  };
  const v = JSON.parse(text); fill(root, '', Object.entries(v), Array.isArray(v));
}

/** The lines a value is on in the text of its file, by the keys that lead to it: [first, one after the last], or null. The text has been parsed before, so it is JSON @param {string} text @param {string[]} way @returns {[number, number] | null} */
export function locate(text, way) {
  let i = 0; const ws = () => { while (i < text.length && ' \n\r\t'.includes(text[i])) ++i; }, str = () => { const a = i++; while (i < text.length && text[i] !== '"') i += text[i] === '\\' ? 2 : 1; return text.slice(a, ++i); };
  const skip = () => { ws(); if (text[i] === '"') { str(); return; } let d = 0; for (; i < text.length; ) { const c = text[i]; if (c === '"') { str(); continue; } if (c === '{' || c === '[') ++d; else if (c === '}' || c === ']') { if (!d) return; ++i; if (!--d) return; continue; } else if (!d && (c === ',' || ' \n\r\t'.includes(c))) return; ++i; } };
  let from = 0; for (const key of way) {
    ws(); const list = text[i] === '['; if (!list && text[i] !== '{') return null; ++i; let n = 0, hit = -1;
    for (;;) { ws(); if (i >= text.length || text[i] === '}' || text[i] === ']') break; const at = i; let k = String(n++); if (!list) { k = JSON.parse(str()); ws(); ++i; ws(); } if (k === key) { hit = at; from = at; const v = i; if (list) { i = v; break; } /* (of a key written twice the last is the one that counts) */ skip(); const end = i; let again = -1; const back = i; for (;;) { ws(); if (text[i] !== ',') break; ++i; ws(); const a2 = i, k2 = JSON.parse(str()); ws(); ++i; ws(); if (k2 === key) { again = i; from = a2; } skip(); } i = again >= 0 ? again : v; void end; void back; break; } skip(); ws(); if (text[i] === ',') ++i; }
    if (hit < 0) return null;
  }
  skip(); const line = (/** @type {number} */ at) => { let n = 0; for (let k = text.indexOf('\n'); k >= 0 && k < at; k = text.indexOf('\n', k + 1)) ++n; return n; }; return [line(from), line(Math.max(from, i - 1)) + 1];
}
