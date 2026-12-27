// The loudness marks of a LilyPond score, and when each falls: many of the public-domain MIDI files leave them out, but the
// engraving beside them has them. The file is read as text and never run. Only time and marks are worked out: durations,
// voices, tuplets, repeats and names; pitches are kept as letters. tools/import_midi.mjs --marks uses it. The tree also has the
// notes' pitches, ties, metres, keys and tempos: tools/lily_notes.mjs plays it as a source of its own.
const num = s => { const m = /^(\d+|\\breve|\\longa)(\.*)((?:\*\d+(?:\/\d+)?)*)$/.exec(s); if (!m) return null; let d = m[1] === '\\breve' ? 8 : m[1] === '\\longa' ? 16 : 4 / +m[1], a = d; for (const _ of m[2]) d += a /= 2; for (const x of m[3].split('*').slice(1)) { const [p, q] = x.split('/'); d *= +p / (+q || 1); } return d; };
export const MARKS = new Set('ppppp pppp ppp pp p mp mf f ff fff ffff fp sf sff sfz fz rfz rf sp spp sfp'.split(' '));

function scan(src) {
  src = src.replace(/%\{[\s\S]*?%\}/g, ' ');
  const re = /%[^\n]*|"(?:[^"\\]|\\.)*"|#|\$|<<|>>|\\\\|\\[<>!()[\]]|\\[A-Za-z]+(?:[-_][A-Za-z]+)*|(?<=[\s}])[A-Za-z]+(?:_[A-Za-z]+)+(?=\s*=)|[{}<>=|~()[\]]|[-^_](?=\S)|(?:[A-Za-z]+(?:[-.][A-Za-z]+)*)|\d+(?:\/\d+)?|\.+|\*|[',!?:]+|\S/g, out = [];
  let m; while ((m = re.exec(src))) { const x = m[0]; if (x[0] === '%') continue;
    if (x === '#' || x === '$') { // a Scheme value: over it, brackets and all
      let i = re.lastIndex; while (/['`,#]/.test(src[i])) ++i; if (src[i] === '(') { let d = 0, q = false; for (; i < src.length; ++i) { const c = src[i]; if (c === '"' && src[i - 1] !== '\\') q = !q; else if (!q && c === ';') { while (i < src.length && src[i] !== '\n') ++i; } else if (!q && c === '(') ++d; else if (!q && c === ')' && !--d) { ++i; break; } } } else if (src[i] === '"') { ++i; while (i < src.length && src[i] !== '"') ++i; ++i; } else while (i < src.length && /[^\s{}()\\]/.test(src[i])) ++i;
      re.lastIndex = i; out.push({ x: '#', at: m.index, end: i }); continue; }
    out.push({ x, at: m.index, end: re.lastIndex }); }
  return out;
}

const NOTE = /^(?:[a-h](?:is|es|s|f|ff|ss|x|sharp|flat|isis|eses|sharpsharp|flatflat)?|do|re|mi|fa|sol|la|si|(?:do|re|mi|fa|sol|la|si)(?:d|b|dd|bb|x|s|f)|as|ases|bes|beses|aes|ees)$/;
const LETTER = x => ({ do: 'c', re: 'd', mi: 'e', fa: 'f', so: 'g', la: 'a', si: 'b' })[x.slice(0, 2)] || x[0];
/** how many semitones a note's name is over C, and its step of the scale @returns {{ s: number, a: number }} */
const pitchName = (x, lang) => {
  const sol = /^(do|re|mi|fa|sol|la|si)/.exec(x), l = LETTER(x), rest = sol ? x.slice(sol[0].length) : x.slice(1);
  let step = 'cdefgab'.indexOf(l === 'h' ? 'b' : l), a = 0;
  if (sol) a = { d: 1, x: 2, dd: 2, s: 1, b: -1, bb: -2, f: -1 }[rest] || 0;
  else if (/^eng/.test(lang)) a = { s: 1, sharp: 1, ss: 2, x: 2, sharpsharp: 2, f: -1, flat: -1, ff: -2, flatflat: -2 }[rest] || 0;
  else { a = { is: 1, isis: 2, es: -1, s: -1, eses: -2, ses: -2 }[rest] || 0; if (/^deu/.test(lang) && l === 'b') a = rest === 'b' || rest === 'eses' ? -2 : -1; }
  return { s: step, a };
};
const FEEL = [0, 2, 4, 5, 7, 9, 11];
/** the pitch of a name with its octave marks, as MIDI has it: c is 48, c' 60 */
const midiOf = q => 48 + 12 * q.o + FEEL[q.s] + q.a;
/** octaves written as the nearest to the note before made those they are. What was made so already keeps them */
function near(m, from) {
  let last = from;
  const one = (q, ref) => { let o = ref.o; const d = q.s - ref.s; if (d > 3) --o; else if (d < -3) ++o; q.o += o; q.sure = true; return q; };
  const walk = m => { if (!m) return; if (m.k === 'note' && m.q) { let ref = last, first = null; for (const q of m.q) { if (q.sure) continue; ref = one(q, ref); first ||= ref; } if (first) last = first; }
    if (m.list) m.list.forEach(walk); if (m.k === 'rep') { walk(m.m); (m.alt || []).forEach(walk); } else if (m.m) walk(m.m); };
  walk(m); return m;
}
const sure = m => { if (!m) return; if (m.q) for (const q of m.q) q.sure = true; (m.list || []).forEach(sure); (m.alt || []).forEach(sure); sure(m.m); };
function shift(m, a, b) {
  const walk = m => { if (!m) return; if (m.q) for (const q of m.q) { const n = midiOf(q) + midiOf(b) - midiOf(a), at = q.s + 7 * q.o + b.s + 7 * b.o - a.s - 7 * a.o; q.s = ((at % 7) + 7) % 7; q.o = Math.floor(at / 7); q.a = 0; q.a = n - midiOf(q); }
    if (m.k === 'key') { const q = { s: m.s, a: m.a, o: 0 }; const h = { q: [q] }; walk(h); m.s = q.s; m.a = q.a; } (m.list || []).forEach(walk); (m.alt || []).forEach(walk); walk(m.m); };
  walk(m); return m;
}
/** the pitches of some music, one after another */
const tones = m => { const out = []; const walk = m => { if (!m) return; out.push(...(m.q || [])); (m.list || []).forEach(walk); walk(m.m); }; walk(m); return out; };
/** moved along the steps of a scale: as far as from a to b, each note to another of the scale's */
function along(m, a, b, scale) {
  const by = b.s + 7 * b.o - a.s - 7 * a.o, of = new Map(scale.map(q => [q.s, q.a]));
  for (const q of tones(m)) { const off = q.a - (of.get(q.s) || 0), at = q.s + 7 * q.o + by; q.s = ((at % 7) + 7) % 7; q.o = Math.floor(at / 7); q.a = (of.get(q.s) || 0) + off; }
  return m;
}
const GRACE = new Set(['\\grace', '\\acciaccatura', '\\appoggiatura', '\\slashedGrace']);
const DROP = new Set(['\\header', '\\paper', '\\layout', '\\midi', '\\with', '\\lyricmode', '\\lyrics', '\\addlyrics', '\\figuremode', '\\figures', '\\chordmode', '\\chords', '\\markuplines', '\\markuplist']);

/** whether some music has a note in it */
export const sounding = m => !!m && (m.k === 'note' && !m.silent || (m.list || []).some(sounding) || (m.alt || []).some(sounding) || sounding(m.m));

/** what is said of the music and is none of it */
const SIGN = new Set(['time', 'key', 'tempo', 'partial', 'change', 'sounds']);

/** the files a file includes put in their place, from the same folder only @param {(name: string) => string | null} read */
export const whole = (text, read, deep = 0) => text.replace(/%\{[\s\S]*?%\}/g, ' ').replace(/^([^%\n]*)\\include\s+"([^"/]+)"/gm, (_, a, f) => { const said = /^(english|deutsch|norsk|italiano|nederlands)\.ly$/.exec(f); if (said) return a + '\\language "' + said[1] + '"'; const t = deep < 5 ? read(f) : null; return a + (t ? '\n' + whole(t, read, deep + 1) + '\n' : ' '); });

/** @returns {{ scores: any[] }} the music of each \\score, as trees */
export function parse(src) {
  const forPrint = /\\tag\s*[#'\s"]*midi/i.test(src), T = scan(src), vars = new Map(), scores = [], loose = []; const bare = (/\\version\s+"(\d+)\.(\d+)/.exec(src) || []).slice(1).reduce((n, x) => n * 100 + +x, 0) >= 219; let i = 0, dur = 1, was = '', lang = (/^[^%\n]*\\(?:language|include)\s+"(english|deutsch|norsk|italiano|nederlands)/m.exec(src) || [])[1] || '';
  const GRACES = new Set(GRACE);
  const is = x => T[i] && T[i].x === x, text = () => (T[i] ? T[i].x : '');
  const block = () => { if (is('{') || is('<<')) { const open = text(), shut = open === '{' ? '}' : '>>'; let d = 0; for (; i < T.length; ++i) { if (is(open)) ++d; else if (is(shut) && !--d) { ++i; return; } } } };
  /** a markup, and its words */
  const markup = () => { let s = ''; for (;;) { if (!text() || is('}') || is('>>') || is('|') || T[i + 1]?.x === '=' && /^[A-Za-z]/.test(text())) break; if (/^\\(?:natural|sharp|flat|doublesharp|doubleflat)$/.test(text())) { ++i; break; } if (is('{')) { const a = i; block(); s += T.slice(a, i).map(t => t.x).join(' '); break; } if (is('#')) { ++i; if (/^\\(?:tied-lyric|musicglyph|char|simple)$/.test(T[i - 2]?.x)) break; continue; } if (/^\\/.test(text())) { s += ' ' + text(); ++i; if (/^\\(p+|f+|mp|mf|sfz?)$/.test(T[i - 1].x)) break; continue; } s += ' ' + text(); ++i; break; } return s; };
  /** over a property's value: a Scheme value, a markup, or a number or word with its sign and its point */
  const value = () => { if (is('\\markup')) { ++i; markup(); return; } const sign = text() === '#' ? '#' : ''; ++i; while (!sign && T[i] && T[i].at === T[i - 1].end && /^[-\d.,\w]/.test(T[i].x)) ++i; };
  /** over a \\tweak's property and its value */
  const tweak = () => { ++i; value(); value(); };
  const octave = () => { let o = 0; while (/^[',!?]+$/.test(text())) { for (const c of text()) o += c === "'" ? 1 : c === ',' ? -1 : 0; ++i; } return o; };
  const named = () => { const { s, a } = pitchName(T[i++].x, lang); return { s, a, o: octave() }; };
  const length = () => { let s = '', a = T[i], b = a && a.x; if (!a) return null; if (/^\d+$/.test(b) || b === '\\breve' || b === '\\longa') { s = b; ++i; while (T[i] && T[i].at === T[i - 1].end && /^\.+$/.test(T[i].x)) s += T[i++].x; while (is('*') && T[i + 1] && /^\d/.test(T[i + 1].x)) { s += '*' + T[i + 1].x; i += 2; } const d = num(s); if (d === 0) return 0; if (d) return (dur = d); } return null; };
  const worded = s => { const w = s.toLowerCase(); return /cresc|cres\b/.test(w) && !/decresc/.test(w) ? '<~' : /\bdim|decresc|calando|smorz|morendo/.test(w) ? '>~' : /\\(p+|mp|mf|f+|sfz?)\b/.exec(s)?.[1] || (/\\dynamic\s+"?([pmf]+)\b/.exec(s) || [])[1] || ''; };
  /** what hangs on a note */
  const hangs = n => { for (;;) { const x = text();
    if (x === '-' || x === '^' || x === '_') { ++i; const y = text(); if (y === '~') { n.tie = true; ++i; } else if (/^[1-5]$/.test(y)) { n.fi ||= +y; ++i; } else if (y === '\\markup') { ++i; const w = worded(markup()); if (w) n.marks.push(w); } else if (y[0] === '"') { ++i; const w = worded(y); if (w) n.marks.push(w); } else if (y === '\\tweak') tweak(); else if (y[0] === '\\') continue; else { if (y === '>') n.accent = true; if (y === '^') n.accent = true; if (y === '.' || y === '!' || y === '-') n.how = [...(n.how || []), { '.': 'staccato', '!': 'staccatissimo', '-': 'tenuto' }[y]]; ++i; } continue; }
    if (x === '~') { n.tie = true; ++i; continue; }
    if (x === '(' || x === ')' || x === '[' || x === ']' || x === '\\(' || x === '\\)' || /^[!?:',]+$/.test(x)) { if (/^:/.test(x)) { ++i; if (/^\d+$/.test(text())) ++i; } else { if (/^[()[\]]$/.test(x)) n.joins = (n.joins || '') + x; ++i; } continue; }
    if (x === '\\<' || x === '\\cresc' || x === '\\cr') { n.marks.push('<'); ++i; continue; } if (x === '\\>' || x === '\\decresc' || x === '\\dim' || x === '\\decr') { n.marks.push('>'); ++i; continue; }
    if (x === '\\!' || x === '\\endcr' || x === '\\enddecr' || x === '\\endcresc' || x === '\\enddim' || x === '\\enddecresc') { n.marks.push('!'); ++i; continue; }
    if (x[0] === '\\' && MARKS.has(x.slice(1))) { n.marks.push(x.slice(1)); ++i; continue; }
    if (x === '\\accent' || x === '\\marcato') { n.accent = true; ++i; continue; }
    if (x === '\\markup') { ++i; const w = worded(markup()); if (w) n.marks.push(w); continue; }
    if (x === '\\rest') { n.silent = true; ++i; continue; }
    if (/^\\(trill|prall|mordent|turn|prallprall|reverseturn|pralltriller|prallmordent|startTrillSpan)$/.test(x)) { n.orn = x.slice(1); ++i; continue; }
    if (/^\\(?:lineprall|upprall|downprall|upmordent|downmordent)$/.test(x)) { n.orn = { '\\lineprall': 'prall', '\\upmordent': 'mordent', '\\downmordent': 'mordent' }[x] || 'trill'; ++i; continue; }
    if (/^\\(staccato|staccatissimo|tenuto|arpeggio)$/.test(x)) { n.how = [...(n.how || []), x.slice(1)]; ++i; continue; }
    if (/^\\(staccato|tenuto|fermata|trill|prall|mordent|turn|arpeggio|sustainOn|sustainOff|sustainDown|sustainUp|startTrillSpan|stopTrillSpan|portato|staccatissimo|upbow|downbow|rest|laissezVibrer|glissando|noBeam|startTextSpan|stopTextSpan|treCorde|unaCorda|sostenutoOn|sostenutoOff|stopped|open|thumb|flageolet|prallprall|reverseturn|segno|coda|espressivo|pralltriller)$/.test(x)) { ++i; continue; }
    if (vars.get(x)?.looks) { ++i; continue; }
    if (vars.get(x)?.post) { n.marks.push(...vars.get(x).marks); if (vars.get(x).fi) n.fi ||= vars.get(x).fi; ++i; continue; }
    return n; } };
  const seq = shut => { const list = []; while (i < T.length && !is(shut)) { const a = i, m = music(); if (m) list.push(m); if (i === a) ++i; } ++i; return list; };
  function music() {
    const x = text(); if (!x) return null;
    if (x === '{') { ++i; return { k: 'seq', list: seq('}') }; }
    if (x === '<<') { ++i; const parts = [[]]; while (i < T.length && !is('>>')) { if (is('\\\\')) { parts.push([]); ++i; continue; } const a = i, m = music(); if (m) parts[parts.length - 1].push(m); if (i === a) ++i; } ++i; return hangs({ k: 'par', list: parts.length > 1 ? parts.map(p => (p.length === 1 ? p[0] : { k: 'par', list: p })) : parts[0], marks: [] }); }
    if (x === '<') { was = 'note'; ++i; const p = [], q = []; while (i < T.length && !is('>')) { if (NOTE.test(text())) { p.push(LETTER(text())); q.push(named()); if (is('~')) (q.at(-1).tie = true); while (/^[-^_]$/.test(text()) || is('~')) { if (is('~')) { q.at(-1).tie = true; ++i; continue; } ++i; if (/^[1-5]$/.test(text())) q.at(-1).fi = +T[i++].x; } continue; } if (is('\\tweak')) { tweak(); continue; } ++i; } ++i; while (/^[',!?]+$/.test(text())) ++i; return hangs({ k: 'note', p, q, d: p.length ? length() ?? dur : 0, marks: [] }); }
    if (x === '#') { const s = /^#\(skip-of-length\s+\\?([A-Za-z]+)\)/.exec(src.slice(T[i].at, T[i].end)), as = s && vars.get('\\' + s[1]); ++i; return as ? { k: 'rest', p: [], d: layOut(as, false).end, marks: [] } : null; }
    if (x === '|') { const at = T[i++].at; return { k: 'bar', at }; }
    if (NOTE.test(x) && !(T[i + 1] && T[i + 1].x === '=')) { const q = [named()]; was = 'note'; return hangs({ k: 'note', p: [LETTER(x)], q, d: length() ?? dur, marks: [] }); }
    if (/^(?:1|2|4|8|16|32|64)$/.test(x) && bare && was && (!/^(?:\\(?:[A-Za-z]|$)|#|=)/.test(T[i - 1].x) || MARKS.has(T[i - 1].x.slice(1)) || vars.get(T[i - 1].x)?.post)) { const d = length() ?? dur; return hangs(was === 'note' ? { k: 'note', again: true, p: [], d, marks: [] } : { k: 'rest', p: [], d, marks: [] }); } // (a length alone: the same again)
    if (/^[rsRq]$/.test(x)) { was = x === 'q' ? 'note' : 'rest'; ++i; return hangs({ k: x === 'q' ? 'note' : 'rest', again: x === 'q', full: x === 'R', p: [], d: length() ?? dur, marks: [] }); }
    if (x[0] !== '\\') { ++i; return null; }
    ++i;
    if (vars.get(x)?.looks) return is('{') || is('<<') || is('<') || /^\\/.test(text()) || NOTE.test(text()) ? music() : null; // (how something looks, and then the music that looks so)
    if (is('.') && T[i].at === T[i - 1].end && !vars.has(x)) { while (T[i] && T[i].at === T[i - 1].end) ++i; return null; } // (a name with a point in it)
    if (x === '\\after') { const keep = dur; length(); dur = keep; while (/^[-^_]$/.test(text())) ++i; if (is('\\tweak')) tweak(); ++i; return music(); }
    if (x === '\\magnifyMusic' || x === '\\magnifyStaff') { if (is('#')) ++i; else while (/^[\d./]+$/.test(text())) ++i; return x === '\\magnifyMusic' ? music() : null; }
    if (x === '\\cadenzaOn' || x === '\\cadenzaOff') return { k: 'free', on: x === '\\cadenzaOn' };
    if (x === '\\alternative') { const a = music(); return { k: 'alts', list: a && a.list || [] }; }
    if (x === '\\skip') return hangs({ k: 'rest', p: [], d: length() ?? dur, marks: [] });
    if (DROP.has(x)) { while (T[i] && !is('{') && !is('<<') && (/^\\/.test(text()) || is('#') || /^"/.test(text()))) { if (/^\\/.test(text()) && x !== '\\addlyrics') { ++i; return null; } ++i; } block(); return null; }
    if (x === '\\lyricsto') { ++i; if (is('{')) block(); else if (/^\\/.test(text())) { ++i; block(); } return null; }
    if (x === '\\book' || x === '\\bookpart') { if (!is('{')) return null; ++i; seq('}'); return null; }
    if (x === '\\parallelMusic') { const names = is('#') ? src.slice(T[i].at, T[i++].end).match(/[A-Za-z]+/g) || [] : []; if (!names.length) while (T[i] && !is('{') && !/^\\/.test(text())) { if (/^[A-Za-z]/.test(text())) names.push(text()); ++i; } if (!is('{') && !is('\\relative')) return null; const all = music(), lists = names.map(() => []); let k = 0; for (const m of all?.list || []) { if (m.k === 'bar') k = (k + 1) % names.length; else lists[k].push(m); } names.forEach((n, j) => vars.set('\\' + n, { k: 'seq', list: lists[j] })); return null; }
    if (x === '\\relative') { const from = NOTE.test(text()) ? named() : { s: 3, a: 0, o: 0 }; return near(music(), from); }
    if (x === '\\fixed') { const { o } = named(), m = music(); const up = m => { if (!m) return; for (const q of m.q || []) if (!q.sure) { q.o += o; q.sure = true; } (m.list || []).forEach(up); (m.alt || []).forEach(up); up(m.m); }; up(m); return m; }
    if (x === '\\transpose') { const a = named(), b = named(), m = music(); sure(m); return shift(m, a, b); }
    if (x === '\\times' || x === '\\tuplet') { const [a, b] = text().split('/').map(Number); ++i; const keep = dur; if (x === '\\tuplet' && /^\d+$/.test(text())) length(); dur = keep; const m = music(); return { k: 'scale', by: x === '\\times' ? a / b : b / a, m }; }
    if (x === '\\scaleDurations') { const by = /(\d+)\s*(?:\/|\s\.\s)\s*(\d+)/.exec(src.slice(T[i].at, T[i].end)); ++i; const keep = dur, m = music(); void keep; return by && m ? { k: 'scale', by: +by[1] / +by[2], m } : m; }
    if (x === '\\modalTranspose') { const a = named(), b = named(), steps = tones(music()), m = music(); sure(m); return along(m, a, b, steps); }
    if (GRACES.has(x)) { const m = music(); return m && { k: 'scale', by: 0, m, lean: x === '\\appoggiatura' }; }
    if (x === '\\afterGrace') { if (/^\d+\/\d+$/.test(text())) ++i; const a = music(), b = music(); return { k: 'seq', list: [a, { k: 'scale', by: 0, m: b, after: true }].filter(Boolean) }; }
    if (x === '\\repeat') { const kind = text().replace(/"/g, ''); ++i; const n = +text(); ++i; const m = music(); let alt = null; if (is('\\alternative')) { ++i; const a = music(); alt = a && a.list || []; } else if (m?.k === 'seq' && m.list.at(-1)?.k === 'alts') alt = m.list.pop().list; return { k: 'rep', kind, n, m, alt }; }
    if (x === '\\new' || x === '\\context') { const type = text(); ++i; let name = ''; if (is('=')) { ++i; if (is('#')) name = src.slice(T[i].at, T[i].end); else name = text(); ++i; } if (is('\\with')) { ++i; block(); } if (/Lyrics|ChordNames|FiguredBass/.test(type)) { if (/^\\(lyricsto|lyricmode|figuremode|chordmode)/.test(text())) { music(); return null; } if (/^\\/.test(text())) { ++i; return null; } block(); return null; } let m = music(); while ((!m || SIGN.has(m.k)) && /^\\|^\{|^<<|^#/.test(text())) m = music(); return m && { k: 'ctx', type, name, m }; }
    if (x === '\\change') { i += 1; let to = ''; if (is('=')) { ++i; to = text(); if (to === '#') to = src.slice(T[i].at, T[i].end); ++i; } return { k: 'change', to: to.replace(/["#]/g, '') }; }
    if (x === '\\unfoldRepeats' || x === '\\applyMusic') { if (x === '\\applyMusic' && is('#')) { const s = src.slice(T[i].at, T[i].end); ++i; const m = music(); return /unfold/.test(s) ? { k: 'unfold', m } : m; } const m = music(); return m && { k: 'unfold', m }; }
    if (x === '\\partial') { const keep = dur, d = length(); dur = keep; return { k: 'partial', d }; }
    if (x === '\\time') { if (is('#')) ++i; const m = /^(\d+)\/(\d+)$/.exec(text()); ++i; return m && { k: 'time', num: +m[1], den: +m[2] }; }
    if (x === '\\bar' || x === '\\clef' || x === '\\language' || x === '\\include' || x === '\\version' || x === '\\ottava') { ++i; return null; }
    if (x === '\\key') { if (!NOTE.test(text())) { ++i; ++i; return null; } const { s, a } = pitchName(text(), lang); ++i; const mode = text().slice(1); ++i; return { k: 'key', s, a, mode }; }
    if (x === '\\transposition') { const q = named(); return { k: 'sounds', by: midiOf(q) - 60 }; }
    if (x === '\\tempo') { if (is('\\markup')) { ++i; markup(); } if (/^"/.test(text())) ++i; const keep = dur, d = length(); let bpm = 0; if (d !== null && is('=')) { ++i; bpm = +text() * d; ++i; while (is('-') || is('~') || /^\d+$/.test(text())) ++i; } dur = keep; return bpm > 0 ? { k: 'tempo', bpm } : null; }
    if (x === '\\mark' || x === '\\textMark') { if (is('\\markup')) { ++i; markup(); } else ++i; return null; }
    if (x === '\\markup') { markup(); return null; }
    if (x === '\\overrideProperty' && is('#')) { while (is('#')) ++i; return null; }
    if (x === '\\set' && /^(?:Timing|Score)\.measurePosition$/.test(text()) && T[i + 1]?.x === '=') { const at = /(\d+)\s*[/ ]\s*(\d+)/.exec(src.slice(T[i + 2].at, T[i + 2].end)); i += 3; return at && { k: 'position', at: 4 * at[1] / at[2] }; }
    if (x === '\\set' || x === '\\override' || x === '\\overrideProperty') { while (T[i] && !is('=')) { if (is('}') || is('{')) return null; ++i; } ++i; value(); while (is('=') || (is('#') && T[i - 1].x === '#' && !/^#\(skip/.test(src.slice(T[i].at, T[i].at + 6)))) ++i; return null; }
    if (x === '\\tweak') { --i; tweak(); return music(); }
    if (x === '\\unset' || x === '\\revert') { ++i; while (is('#') || is('.')) { ++i; if (/^[A-Za-z]/.test(text()) && T[i - 1].x === '.') ++i; } return null; }
    if (x === '\\tag' || x === '\\keepWithTag' || x === '\\removeWithTag') { let name = ''; if (is('#') || /^"/.test(text()) || (T[i + 1] && /^[A-Za-z]/.test(text()) && !NOTE.test(text()))) { name = src.slice(T[i].at, T[i].end); ++i; } const m = music(); return x === '\\tag' && forPrint && /\b(?:layout|print)\b/i.test(name) && m ? { k: 'printed', m } : m; } // (what is only printed, where the file has what is played beside it)
    if (x === '\\ifnmidi') { music(); return null; } if (x === '\\ifemidi') { music(); return music(); } // (one edition's own: what is only printed, and what is played instead)
    if (x === '\\score') { i -= 0; const open = i; if (!is('{')) return null; ++i; const list = seq('}'); scores.push({ m: { k: 'par', list }, midi: T.slice(open, i).some(t => t.x === '\\midi') }); return null; }
    if (vars.has(x) && !vars.get(x).post) return JSON.parse(JSON.stringify(vars.get(x)));
    if (x[0] === '\\' && (MARKS.has(x.slice(1)) || ['\\<', '\\>', '\\!', '\\cresc', '\\dim', '\\decresc'].includes(x))) { --i; const n = hangs({ k: 'rest', p: [], d: 0, marks: [] }); if (!n.marks.length) ++i; return n; }
    return null;
  }
  while (i < T.length) {
    if (T[i + 1] && T[i + 1].x === '=' && /^("|[A-Za-z])/.test(text())) { const name = '\\' + text().replace(/"/g, ''); i += 2; const a = i;
      if (is('#') && !/define-\w+-function/.test(src.slice(T[i].at, T[i].end))) { ++i; if (!GRACE.has(name)) vars.set(name, { looks: true, marks: [] }); continue; } if (is('#') && /\\grace/.test(src.slice(T[i].at, T[i].end))) { ++i; GRACES.add(name); continue; }
      if (is('#') || /^"/.test(text()) || /^\d/.test(text())) { ++i; continue; }
      { let j = i; while (T[j] && T[j].x !== '\\etc' && !/^[{}|]$|^<<$/.test(T[j].x) && T[j + 1]?.x !== '=') ++j; if (T[j]?.x === '\\etc') { i = j + 1; vars.set(name, { looks: true, marks: [] }); continue; } } // (`name = \\shape … \\etc`: only how the next thing looks)
      if (is('\\markup')) { ++i; const said = markup(), w = worded(said), f = /\\finger (?:\\concat \{ )?"?\s*([1-5])/.exec(said); vars.set(name, { post: true, marks: w ? [w] : [], fi: f ? +f[1] : 0 }); continue; }
      if (/^[-^_]$/.test(text()) || /^\\[<>!]$/.test(text()) || (/^\\/.test(text()) && MARKS.has(text().slice(1)))) { vars.set(name, { post: true, marks: hangs({ marks: [] }).marks }); continue; }
      const m = music(); if (m) vars.set(name, m); if (i === a) ++i; continue; }
    const a = i, m = music(); if (m) loose.push(m); if (i === a) ++i;
  }
  if (!scores.length && loose.length) scores.push({ m: { k: 'par', list: loose }, midi: true });
  return { scores };
}

/** a score laid out in quarters: { notes: [{ t, d, p, staff }], marks: [{ t, x, staff }], end } @param {boolean} unfold the repeats played */
export function layOut(m, unfold) {
  const notes = [], marks = [], bars = []; let staffs = 0;
  const walk = (m, t, by, st, un) => {
    if (!m) return t;
    if (m.k === 'bar') { if (by) bars.push({ t, at: m.at, staff: st.id }); return t; }
    if (m.k === 'note' || m.k === 'rest') { if (m.k === 'note' && by) notes.push({ t, d: m.d * by, p: m.p, staff: st.id, accent: !!m.accent }); for (const x of m.marks || []) marks.push({ t, x, staff: st.id }); return t + m.d * by; }
    if (m.k === 'seq') { for (const x of m.list) t = walk(x, t, by, st, un); return t; }
    if (m.k === 'par') { let e = t; for (const x of m.list) e = Math.max(e, walk(x, t, by, st, un)); for (const x of m.marks || []) marks.push({ t: e, x, staff: st.id }); return e; }
    if (m.k === 'scale') return m.by ? walk(m.m, t, by * m.by, st, un) : (walk(m.m, t, 0, st, un), t);
    if (m.k === 'unfold') return walk(m.m, t, by, st, unfold !== false);
    if (m.k === 'ctx') { const key = m.type + ':' + m.name; let s = st; if (/Staff$/.test(m.type) && !/Piano|Grand|Choir|Group/.test(m.type)) s = { id: 'S' + ++staffs + ' ' + m.name.replace(/"/g, ''), all: false }; else if (m.type === 'Dynamics') s = { id: 'D' + ++staffs }; void key; return walk(m.m, t, by, s, un); }
    if (m.k === 'rep') {
      const alt = m.alt || [], times = m.kind === 'volta' ? (un ? m.n : 1) : m.kind === 'tremolo' ? 1 : m.n;
      if (m.kind === 'tremolo') return walk(m.m, t, by * m.n, st, un); // (its two notes, held)
      for (let k = 0; k < times; ++k) { t = walk(m.m, t, by, st, un); if (alt.length && (un || m.kind !== 'volta')) t = walk(alt[Math.max(0, k - (m.n - alt.length))], t, by, st, un); }
      if (alt.length && !un && m.kind === 'volta') for (const a of alt) t = walk(a, t, by, st, un);
      return t;
    }
    return t;
  };
  const end = walk(m, 0, 1, { id: 'S0' }, unfold === true);
  return { notes, marks: marks.sort((a, b) => a.t - b.t), bars, end };
}

// ===================================================================== a score's marks against its MIDI file
const HAND = /HAND|PIANO|ORGAN|KEYS|PEDAL|MANUAL/;
/** the marks in the MIDI file's own time, each with the source parts it is for, or null when the two do not agree
 *  @param {string[]} texts the engraving's files, whole @param {any} sc readScore's @param {any} e the entry in tools/repertoire.json */
export function align(texts, sc, e) {
  const G = 16, of = notes => new Set(notes.map(x => Math.round(x.t * G))), played = of(sc.parts.flatMap(p => p.notes)); let best = null;
  const near = (on, o) => on.has(o) || on.has(o + 1) || on.has(o - 1);
  for (const text of texts) for (const { m } of parse(text).scores) for (const unfold of [false, true]) {
    const l = layOut(m, unfold), own = [...of(l.notes)]; if (!own.length) continue;
    for (let sh = -64; sh <= 64; sh += 2) { const hit = own.filter(o => near(played, o + sh)).length, fit = hit / own.length / 2 + Math.min(1, hit / played.size) / 2; if (!best || fit > best.fit + 1e-9 || (fit > best.fit - 1e-9 && l.marks.length > best.l.marks.length)) best = { fit, sh, l }; }
  }
  if (!best || best.fit < 0.85) return { fit: best ? best.fit : 0, marks: null };
  const { l, sh } = best, group = new Map(); // the source parts that one player reads: a keyboard's hands are one
  for (const p of e.parts) { const k = HAND.test(p.name) ? 'KEYS' : p.name; for (const f of [].concat(p.from)) { const id = f.replace(/[<>].*/, ''); group.set(id, group.has(id) && group.get(id) !== k ? 'KEYS' : k); } }
  const idsOf = k => [...group].filter(([, g]) => g === k).map(([id]) => id), keys = idsOf('KEYS'), one = new Set(group.values()).size === 1;
  const whose = staff => {
    if (one) return ''; const own = [...of(l.notes.filter(n => n.staff === staff))]; if (!own.length) return keys.length ? keys.join() : '';
    let top = null; for (const p of sc.parts) { if (!group.has(p.id)) continue; const on = of(p.notes), hit = own.filter(o => near(on, o + sh)).length / (own.length + on.size); if (!top || hit > top.hit) top = { hit, id: p.id }; }
    return top ? idsOf(group.get(top.id)).join() : ''; };
  const names = new Map(), out = [], seen = new Set();
  for (const s of new Set([...l.marks, ...l.notes].map(x => x.staff))) names.set(s, whose(s));
  const put = (t, x, staff) => { const r = [Math.round((t + sh / G) * 1000) / 1000, x, names.get(staff)], k = r.join(); if (!seen.has(k)) { seen.add(k); out.push(r); } };
  for (const x of l.marks) put(x.t, x.x, x.staff);
  if (out.length) for (const x of l.notes) if (x.accent) put(x.t, '^', x.staff);
  return { fit: best.fit, marks: out.sort((a, b) => a[0] - b[0]) };
}
