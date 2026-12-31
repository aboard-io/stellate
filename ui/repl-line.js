// THE PROMPT'S SONGS IN ONE LINE (docs/ONE-LINE.md): what a line typed there does, the pictures of what it made, what may come next
// as it is typed, and the library's own lines to begin with (ui/spl/lines). The language: ui/os/music/one-line.js. The song is
// changed by the command song.line. window.S88ReplLine:
//   is(raw)               for here?                       run(raw, push)    done, with { prefill } when it was refused
//   suggest(raw)          { help, items }                 starts()          what an empty prompt offers
//   place(said)           where an address that an answer prints goes: { id, text }, or null when there is no such place
//   picture(made, take)   the parts as small drawings; take(text) is given a part's own line when its name is pressed
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t, A = () => root.S88App, C = () => root.S88C;
let songs = /** @type {{ id: string, name: string, about: string, line: string }[] | null} */ (null), wait = /** @type {Promise<any> | null} */ (null), last = '';
const nice = (/** @type {string} */ s) => s[0].toUpperCase() + s.slice(1).toLowerCase();
/** the library's lines, asked for once */
const library = () => wait ||= (root.S88L ? root.S88L.fetchJSON('spl/scripts.json') : Promise.resolve(null)).then((/** @type {any} */ d) => { songs = (d && d.lines || []).filter((/** @type {any} */ x) => x.line).map((/** @type {any} */ x) => ({ ...x, name: nice(x.name) })); if (!songs || !songs.length) wait = null; return songs || []; }, () => { wait = null; return []; });
const one = () => A() && A().oneLine;
/** (a command of the graph given a line, song.line text="Am 126; ...", is SPL's) */
const COMMAND = /^\s*[a-z]\w*\.\w+(?:\s|$)/i;
const is = (/** @type {string} */ raw) => /^lines?(\s+\w+)?$/i.test(raw.trim()) || /^explain\s+.+/i.test(raw.trim()) || (/[:\s<]/.test(raw) && !COMMAND.test(raw) && !!one() && one().is(raw));

/** Older names of chapters, which some answers still print, and the chapters that say it now. @type {Readonly<Record<string, string>>} */
const MOVED = { labs: 'effects-rack', tuning: 'tunings', notation: 'score', voice: 'voices', canvas: 'studios', world: 'tunings', shortcuts: 'access' };
/** every address in a text: #manual.repl, #/docs/repl, #room:score, #lab:handwriting/in */
const ADDRESS = /#(?:manual\.|\/docs\/|room:|lab:)[a-z0-9]+(?:[/_-][a-z0-9]+)*/gi;
/** @param {string} said @returns {{ id: string, text: string } | null} */
const place = said => {
  const m = /^#(manual\.|\/docs\/|room:|lab:)([a-z0-9/_-]+)$/i.exec(said);
  if (!m || !m[1] || !m[2]) return null;
  const chapter = m[1] === 'manual.' || m[1] === '/docs/', name = m[2].toLowerCase().replace(/\/in$/, '');
  if (!chapter && m[1] + name === 'room:voice') return null; // (the voice is on its track's own panel: `lab voice`)
  const id = chapter ? 'manual.' + (MOVED[name] || name) : m[1].toLowerCase() + name;
  return { id, text: '#' + id };
};

let refused = ''; // the line that the log has just said is wrong: it is not said twice
/** @param {string} raw @param {(kind: string, text: any) => void} push */
const run = async (raw, push) => {
  refused = '';
  const exp = /^explain\s+(.+)$/i.exec(raw.trim());
  if (exp && exp[1]) {
    await one().ready();
    const q = exp[1].trim(), all = await library();
    const found = all.find((/** @type {{ id: string, name: string, line: string }} */ x) => x.id === q.toLowerCase() || x.name.toLowerCase() === q.toLowerCase());
    const target = found ? found.line : q;
    const ex = one().explain(target);
    if (!ex.ok) { push('err', ex.error); return { prefill: raw, adjust: null }; }
    push('out', (found ? found.name + ': ' + target + '\n\n' : '') + one().explained(ex));
    return { prefill: null, adjust: null };
  }
  const list = /^lines?(?:\s+(\w+))?$/i.exec(raw.trim());
  if (list) {
    const pick = list[1];
    const all = await library(), it = pick && all.find((/** @type {any} */ x) => x.id === pick.toLowerCase() || x.name.toLowerCase().startsWith(pick.toLowerCase()));
    if (it) { push('out', it.about); return { prefill: it.line, adjust: null }; }
    if (pick) { push('err', msg('line-no-such', { name: pick, some: all.map((/** @type {any} */ x) => x.id).join(', ') })); return { prefill: null, adjust: null }; }
    for (const x of all) push('out', { text: x.name + ': ' + x.line, line: x.line }); return { prefill: null, adjust: null };
  }
  try {
    await one().ready(); const playing = A().playing(), r = one().read(raw); if (!r.ok) throw new Error(r.error);
    const known = (await library()).find((/** @type {any} */ x) => x.line === raw), made = await C().exec('song.line', known ? { text: raw, name: known.name } : { text: raw }); last = raw;
    if (made) { push('out', { text: said(made, playing), made, lineText: raw }); if (made.hint) push('out', made.hint); } else push('out', msg('line-set'));
  } catch (e) { refused = raw; push('err', /** @type {Error} */ (e).message); return { prefill: raw, adjust: null }; }
  return { prefill: null, adjust: null };
};
/** in a sentence @param {any} m @param {boolean} playing */
const said = (m, playing) => msg('line-made', { parts: m.parts.map((/** @type {any} */ p) => p.name).join(', '), bars: m.bars, seconds: Math.round(m.bars * m.bar * 15 / root.S88.song.bpm) }) + ' ' + msg(playing ? 'line-next-bar' : 'line-press-play');

// ============================================================ the pictures
const SVG = 'http://www.w3.org/2000/svg';
/** @param {any} made @param {(text: string) => void} [take] */
const picture = (made, take) => {
  const doc = root.document, W = made.bars * made.bar, el = (/** @type {string} */ n, /** @type {any} */ a = {}, /** @type {any[]} */ ...kids) => { const x = /^(svg|path|text|rect)$/.test(n) ? doc.createElementNS(SVG, n) : doc.createElement(n); for (const k in a) x.setAttribute(k, a[k]); x.append(...kids); return x; };
  const box = el('div', { class: 'lnp' });
  // (each section's name over where it begins)
  const top = el('div', { class: 'lnp-s', 'aria-hidden': 'true' }); for (const s of made.sections) if (s.name !== 'END') top.append(el('span', { style: 'left:' + (s.at / made.bars * 100).toFixed(2) + '%' }, s.name)); box.append(el('i'), top);
  for (const p of made.parts) {
    const ns = p.notes, lo = p.drum ? 0 : Math.min(...ns.map((/** @type {any} */ n) => n.n)), hi = Math.max(lo + (p.drum ? 4 : 7), ...ns.map((/** @type {any} */ n) => n.n)), H = 28, y = (/** @type {number} */ n) => (H - 3 - (n - lo) / (hi - lo) * (H - 6)).toFixed(1);
    const d = ns.map((/** @type {any} */ n) => 'M' + n.s + ' ' + y(n.n) + 'h' + (p.drum ? 0.8 : Math.max(0.6, n.l - 0.3)).toFixed(1)).join(''), bars = made.sections.map((/** @type {any} */ s) => 'M' + s.at * made.bar + ' 0v' + H).join('');
    const name = (/** @type {number} */ n) => root.S88Phrase.name(n, root.S88.song.key, root.S88.song.scale), about = ns.length ? p.drum ? msg('line-drum-part', { name: p.name, count: ns.length }) : msg('line-part', { name: p.name, count: ns.length, low: name(lo), high: name(Math.max(...ns.map((/** @type {any} */ n) => n.n))) }) : msg('line-part-silent', { name: p.name });
    const b = p.text && take ? el('button', { type: 'button', title: msg('line-change', { name: p.name }) }, p.name) : el('span', {}, p.name); if (p.text && take) b.addEventListener('click', () => take(p.text));
    box.append(b, el('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', role: 'img', 'aria-label': about }, el('path', { class: 'lnp-b', d: bars }), el('path', { class: p.drum ? 'lnp-d' : 'lnp-n', d })));
  }
  const srcLine = made.lineText || last;
  if (srcLine && one()?.explain) {
    const detail = el('pre', { class: 'lnp-explain', hidden: '' });
    const btn = el('button', { type: 'button', class: 'lnp-exp-btn', 'aria-expanded': 'false' }, msg('line-explain'));
    btn.addEventListener('click', () => {
      const open = detail.hidden;
      if (open && !detail.textContent) detail.textContent = one().explained(one().explain(srcLine));
      detail.hidden = !open;
      btn.setAttribute('aria-expanded', String(open));
      btn.textContent = msg(open ? 'line-explain-hide' : 'line-explain');
    });
    box.append(el('span', {}), btn, el('span', {}), detail);
  }
  return box;
};

// ============================================================ what may come next
/** @type {[string, string][]} */
const NEXT = [['x8', 'line-word-beat'], ['xA', 'line-word-eighths'], ['x(3,8)', 'line-word-spread'], ['&2', 'line-word-voice'], ['%4[g f e]', 'line-word-every'], ['+<0 3>', 'line-word-move'], ['!8', 'line-word-accent'], ['^2', 'line-word-slide'], ['cut20..85', 'line-word-cut'], ['echo0..60..15', 'line-word-echo'], ['/ ', 'line-word-section']];
/** @type {[string, string][]} */
const DRUMS = [['k8', 'line-word-kick'], ['s08', 'line-word-snare'], ['c08', 'line-word-clap'], ['h2', 'line-word-hat'], ['hA', 'line-word-hats'], ['k(3,8)', 'line-word-spread'], ['%8s000F', 'line-word-fill'], ['/ ', 'line-word-section']];
/** @type {[string, string][]} */
const HEAD = [['120', 'line-word-tempo'], ['AAaB', 'line-word-form'], ['AABACA', 'line-word-form'], ['<Am F C G>', 'line-word-harmony'], ['3/4', 'line-word-metre'], ['swing60', 'line-word-swing'], [';', 'line-word-part']];
/** the words that go on from what is typed: all of them after a space, the ones that begin so in a word @param {string} raw */
const suggest = raw => {
  const o = one(), at = raw.lastIndexOf(';') + 1, piece = raw.slice(at), colon = piece.indexOf(':'), typed = (/\S*$/.exec(piece) || [''])[0], before = raw.slice(0, raw.length - typed.length), row = (/** @type {string} */ w, /** @type {string} */ why, from = before) => ({ label: w, insert: from + w, desc: why, cat: 'LINE', match: w });
  let items = /** @type {any[]} */ ([]);
  if (/^lines?\b/i.test(raw)) { library(); const q = (/\s+(\w*)$/.exec(raw) || ['', ''])[1].toLowerCase(); items = (songs || []).filter(x => x.id.startsWith(q)).map(x => ({ label: x.name, insert: x.line, desc: x.about, cat: 'LINE' })); return { help: { syntax: 'lines', cat: 'LINE', desc: msg('repl-cmd-lines'), live: '' }, items }; }
  const names = (/** @type {string} */ q) => Object.keys(o.SOUNDS).filter(k => k.startsWith(q)).map(k => row(k + ':', (o.SOUNDS[k].kit || o.SOUNDS[k].preset), raw.slice(0, raw.length - q.length)));
  if (at && colon < 0) { const q = piece.trimStart().toLowerCase(); items = names(q); if (q.length > 2 && items.length < 4 && root.S88L) items = items.concat((root.S88L.loadPresets('patches') || []).filter((/** @type {any} */ x) => x.name.toLowerCase().includes(q)).slice(0, 6).map((/** @type {any} */ x) => row(x.name + ':', x.cat || '', raw.slice(0, raw.length - q.length)))); }
  else if (colon >= 0) { let drum = false; try { drum = !!o.sound(piece.slice(0, colon).trim()).kit; } catch (e) { /* its name is wrong: said below */ } const q = typed.slice(typed.lastIndexOf(':') + 1), from = raw.slice(0, raw.length - q.length); items = (drum ? DRUMS : NEXT).filter(([w]) => !q || (w.startsWith(q) && w !== q)).map(([w, k]) => row(w, msg(k), q || /[\s:]$/.test(raw) ? from : raw + ' ')); }
  else items = HEAD.filter(([w]) => !typed || w.startsWith(typed)).map(([w, k]) => row(w, msg(k), w === ';' ? raw.trimEnd() : before));
  // (what it is as it stands: a song, or what is wrong with it)
  let live = '', bad = ''; try { const r = o.read(raw.replace(/[;\s]+$/, '')); if (r.ok && r.tracks.length) live = r.tracks.map((/** @type {any} */ t) => nice(t.name)).join(', ') + ' · ' + msg('line-bars', { bars: r.bars }); else if (!r.ok) bad = r.error; } catch (e) { bad = /** @type {Error} */ (e).message; }
  return { help: { syntax: '', cat: 'LINE', desc: (raw === refused ? '' : bad) || live || msg('line-how'), live: raw.length + '' }, items };
};
/** for an empty prompt: play what the last line made, the last line to change, the library's */
const starts = () => { library(); return [...(last ? [{ label: 'play', insert: 'play', desc: msg('repl-cmd-play') }, { label: msg('line-last'), insert: last, desc: last }] : []), ...['acid', 'minuet', 'dub', 'fugue', 'maths'].map(id => (songs || []).find(x => x.id === id)).filter(Boolean).map((/** @type {any} */ x) => ({ label: x.name, insert: x.line, desc: x.about })), { label: 'lines', insert: 'lines', desc: msg('repl-cmd-lines') }]; };
root.S88ReplLine = { is, run, suggest, starts, picture, library, place, ADDRESS };
})(typeof window !== 'undefined' ? window : globalThis);
