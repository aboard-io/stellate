// Is the manual written to docs/MANUAL-STANDARD.md? What a program can check of it, a rule a code: [step-verb].
//   node tools/manual/check.mjs [NAME ...] [--count]      (no name: every chapter; --count: how many of each rule)
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { labels } from './labels.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..'), docs = join(root, 'ui/docs');
const KINDS = ['about', 'start', 'guide', 'tutorial', 'reference', 'language', 'appendix'];
const HYPE = /\b(powerful|simply|easy|easily|magic|magical|amazing|beautiful|beautifully|stunning|incredible|seamless|seamlessly|effortless|effortlessly|robust|leverage|delve|unleash|blazing|delightful|elegant|elegantly|of course|obviously|world-class|cutting-edge|just(?! (?:intonation|major|minor|tuning|fifth|third)))\b/i;
const CONTRACTION = /\b(?:\w+n['’]t|(?:it|that|there|here|what|who|let|he|she)['’]s|(?:you|we|they|I)['’](?:re|ve|ll|d|m)|I['’]m|cannot['’]t)\b/i;
const FRAMING = /\b(DSP-88|VSE-88|ISD-88|the year is 1988|in 1988|of 1988|1988 (?:machine|workstation|hardware))\b/i;
// how a step may not begin: a step tells the reader to do one thing
const NOT_VERB = /^(The|A|An|You|It|This|That|These|There|Your|We|I|Now|Then|Next|First|Finally|And|But|So|Also|Here|Each|Every|All|Some|Its|My)\b/;
const CONDITION = /^(If|When|In|On|At|With|To|For|While|Without|From|Under|Beside|Above|Below|Outside|Inside)\b/;
const DOES = /^(?:[*`]*)(?:Button|Switch|[A-Z][a-z-]+(?:s|es)?)\b/;

// ---- the words on the screens, for what is written in bold
let words = null;
function screen() {
  if (words) return words; const all = [];
  const go = d => { for (const f of readdirSync(d)) { if (/^(node_modules|docs|manual|patches|samples|fonts|presets|scores|vendor)$/.test(f) || f.startsWith('s88engine')) continue; const p = join(d, f), s = statSync(p); if (s.isDirectory()) go(p); else if (/\.(js|html|spl|json)$/.test(f) && s.size < 3e6) all.push(readFileSync(p, 'utf8')); } };
  go(join(root, 'ui')); return words = all.join('\n').replace(/&amp;/g, '&').toUpperCase();
}

const plainOf = s => s.replace(/`[^`]*`/g, 'code').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1');
const sentences = s => plainOf(s).split(/(?<=[.!?:])\s+(?=[A-Z"0-9])/).filter(Boolean);
const count = s => (s.match(/[\w'’.#-]*\w[\w'’.#-]*/g) || []).length;

/** what is wrong with a chapter: [{ line, rule, why }] */
export function check(text, name = '', { generated = false } = {}) {
  const lines = text.replace(/\r\n/g, '\n').split('\n'), bad = [], say = (n, rule, why) => bad.push({ line: n + 1, rule, why });
  // ---- a line's part: the code out, the rest told what it is
  const kindOf = []; let fence = '';
  lines.forEach((l, n) => { const f = /^```\s*(.*)$/.exec(l); if (f) { kindOf[n] = 'fence'; fence = fence ? '' : (f[1] || 'text'); } else kindOf[n] = fence ? 'code' : /^#{1,6}\s/.test(l) ? 'head' : /^\s*\d+\.\s/.test(l) ? 'step' : /^\s*[-*]\s/.test(l) ? 'item' : /^\|/.test(l) ? 'table' : /^>/.test(l) ? 'note' : /^!\[/.test(l) ? 'figure' : /^Table: /.test(l) ? 'caption' : /^<!--/.test(l) ? 'comment' : !l.trim() ? '' : /^\s{2,}\S/.test(l) ? 'under' : 'para'; });
  if (fence) say(lines.length - 1, 'fence', 'a code fence is not closed');

  const title = lines.findIndex(l => /^# /.test(l)); if (title !== 0) say(0, 'title', 'the first line is the title');
  const t = (lines[0] || '').replace(/^# /, '');
  if (/[.!]$/.test(t) || t.length > 60) say(0, 'title', 'at most 60 characters, with no full stop'); if (/^\d/.test(t)) say(0, 'title', 'the reader numbers the chapters');
  const k = lines.findIndex(l => /^<!--/.test(l)), kind = k >= 0 ? lines[k].replace(/<!--\s*|\s*-->/g, '').trim() : ''; if (!KINDS.includes(kind)) say(Math.max(0, k), 'kind', 'a comment under the title says the kind: ' + KINDS.join(', '));
  const guide = kind === 'guide' || kind === 'start';

  // the first paragraph
  const p = kindOf.indexOf('para'); let first = ''; for (let n = p; n >= 0 && kindOf[n] === 'para'; ++n) first += ' ' + lines[n].trim();
  const h1 = kindOf.findIndex((x, n) => x === 'head' && n > 0); if (p < 0 || (h1 > 0 && p > h1)) say(0, 'first', 'a paragraph that says what this is comes before the first section'); else if (sentences(first).length > 3) say(p, 'first', 'at most three sentences');

  // headings
  const heads = lines.map((l, n) => (kindOf[n] === 'head' ? { n, level: /^#+/.exec(l)[0].length, text: l.replace(/^#+\s*/, '') } : null)).filter(Boolean), seen = new Set();
  for (const h of heads) { const key = h.text.toLowerCase(); if (seen.has(key)) say(h.n, 'heading', 'used twice: ' + h.text); seen.add(key); if (h.text.length > 60) say(h.n, 'heading', 'over 60 characters'); if (/[.!:]$/.test(h.text) && !generated) say(h.n, 'heading', 'no stop at the end'); }
  heads.reduce((was, h) => { if (h.level > was + 1) say(h.n, 'heading', 'a level is missed out'); return h.level; }, 1);
  const has = re => heads.some(h => h.level === 2 && re.test(h.text)), at2 = heads.filter(h => h.level === 2);
  if (!generated) {
    if (guide && kind === 'guide' && !has(/^Purpose$/)) say(0, 'sections', 'a guide page has a section Purpose');
    if (kind === 'tutorial') for (const w of ['What you make', 'Before you start', 'Where to go next']) if (!has(new RegExp('^' + w + '$'))) say(0, 'sections', 'a tutorial has a section ' + w);
    if (['guide', 'language', 'appendix'].includes(kind)) { const last = at2[at2.length - 1]; if (!last || last.text !== 'Related topics') say(last ? last.n : 0, 'related', 'the last section is Related topics'); else if ((lines.slice(last.n).join('\n').match(/\]\([^)]+\)/g) || []).length < 2) say(last.n, 'related', 'at least two links'); }
  }

  // procedures
  let lists = 0;
  for (let n = 0; n < lines.length; ++n) {
    if (kindOf[n] !== 'step') continue;
    const start = n, steps = []; let result = false;
    for (; n < lines.length && (kindOf[n] === 'step' || kindOf[n] === 'under'); ++n) { if (kindOf[n] === 'step') steps.push([n, lines[n].replace(/^\s*\d+\.\s+/, '')]); else result = true; }
    --n; ++lists; if (generated) continue;
    let b = start - 1; while (b >= 0 && !lines[b].trim()) --b; if (kindOf[b] === 'note') { while (b >= 0 && (kindOf[b] === 'note' || !lines[b].trim())) --b; }
    let lead = '', c = b; while (c >= 0 && kindOf[c] === 'para') lead = lines[c--].trim() + ' ' + lead;
    if (!/(?:^|[.] )To [^.]*:\s*$/.test(lead)) say(start, 'step-lead', 'a sentence before the steps names the task: "To add a note:"');
    if (steps.length < 2 || steps.length > 9) say(start, 'step-count', steps.length + ' steps, and a list has 2 to 9');
    if (!result) say(start, 'step-result', 'no step has its result on the line below it');
    steps.forEach(([m, s], i) => { const w = plainOf(s); if (!new RegExp('^\\s*' + (i + 1) + '\\.').test(lines[m])) say(m, 'step-count', 'step ' + (i + 1) + ' has another number'); if (NOT_VERB.test(w) || !/^[A-Z]/.test(w)) say(m, 'step-verb', 'starts with a verb: ' + w.slice(0, 50)); if (CONDITION.test(w) && !/,/.test(w)) say(m, 'step-verb', 'a condition, a comma, then the verb'); if ((w.match(/\b(?:, and then|; then|, then|and then)\b/g) || []).length) say(m, 'step-one', 'one action in a step'); if (sentences(s).length > 2) say(m, 'step-one', 'more than two sentences: put the result on its own line'); });
  }
  if (kind === 'guide' && !generated && !lists) say(0, 'steps', 'a guide page has numbered steps');

  // tables have captions, on pages written by hand
  if (guide && !generated) for (let n = 0; n < lines.length; ++n) if (kindOf[n] === 'table' && kindOf[n - 1] !== 'table') { let b = n - 1; while (b >= 0 && !lines[b].trim()) --b; if (kindOf[b] !== 'caption') say(n, 'caption', 'a line "Table: ..." comes before a table'); }

  // the words
  const prose = lines.map((l, n) => ['code', 'fence', 'comment'].includes(kindOf[n]) ? null : l);
  prose.forEach((l, n) => { if (l == null) return; const w = l.replace(/`[^`]*`/g, 'code'), q = w.replace(/\]\([^)]*\)/g, ']'); let m;
    if (/[\u2013\u2014]/.test(q)) say(n, 'dash', 'a dash');
    if (FRAMING.test(q)) say(n, 'framing', FRAMING.exec(q)[0]);
    if (/\[(?:click )?here\]/i.test(q) || /\b(see|as) above\b/i.test(q)) say(n, 'here', 'name the place');
    if ((m = CONTRACTION.exec(q)) && kindOf[n] !== 'head') say(n, 'contraction', m[0]);
    if ((m = HYPE.exec(q.replace(/\*\*[^*]*\*\*|\*Just\*/g, '').replace(/\w+\.just\b/g, '').replace(generated ? /^Table: .*/ : /^$/, '')))) say(n, 'hype', m[0]);
    if (!/^index-/.test(name) && (m = /\b(we|our|us|I)\b(?![\w/])/.exec(q.replace(/^(Models|Modes): .*/, '').replace(/"[^"]*"/g, '').replace(/\*\*[^*]+\*\*|\*[^*]+\*/g, '')))) say(n, 'person', m[0]);
    if ((m = /\b(will|won['’]t|shall)\b/.exec(q.replace(/"[^"]*"/g, '')))) say(n, 'future', m[0]);
    if (kindOf[n] === 'figure' && !/^!\[[^\]]{20,}\]\(img\/[\w-]+\.png\)$/.test(l)) say(n, 'figure', 'a caption of at least 20 characters, and a picture in img/');
    if (kindOf[n] === 'figure') { const f = /\((img\/[^)]+)\)/.exec(l); if (f && !existsSync(join(docs, f[1]))) say(n, 'figure', 'no picture ' + f[1]); }
    if (!generated) for (const b of q.matchAll(/\*\*([^*]+)\*\*/g)) { if (/^(Note|Tip|Warning):$/.test(b[1])) continue; for (const part of b[1].split(/\s*>\s*/)) if (!labels.has(part) && !screen().includes(part.toUpperCase())) say(n, 'bold', 'not on any screen: ' + part); }
  });
  // sentences run over lines
  let para = '', from = 0; const end = () => { for (const s of sentences(para)) { const c = count(s), names = s.split(',').length; if (c > 30 && !(names > 8 && c / names < 3.2)) say(from, 'long', c + ' words: ' + s.slice(0, 60) + '...'); } para = ''; };
  lines.forEach((l, n) => { const here = kindOf[n]; if (['para', 'under', 'note'].includes(here)) { if (!para) from = n; para += ' ' + l.replace(/^>\s?/, '').trim(); } else { end(); if (here === 'step' || here === 'item') { from = n; para = l.replace(/^\s*(?:\d+\.|[-*])\s+/, ''); } } }); end();
  return bad;
}

export const chapters = () => readdirSync(docs).filter(f => f.endsWith('.md')).map(f => f.slice(0, -3)).sort();
/** what is still to be written: "<!-- to write: ... -->" on a line of its own, chapter by chapter */
export const toWrite = () => chapters().flatMap(n => [...readFileSync(join(docs, n + '.md'), 'utf8').matchAll(/^<!-- to write: (.+?) -->$/gm)].map(m => n + ': ' + m[1]));
if (process.argv.includes('--to-write') && process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) { const l = toWrite(); console.log(l.concat(l.length + ' sections to write').join('\n')); process.exit(0); }
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const names = process.argv.slice(2).filter(a => !a.startsWith('-')), tally = {}; let n = 0;
  for (const name of names.length ? names : chapters()) {
    const made = !existsSync(join(docs, name + '.md')), f = join(docs, made ? 'ref' : '', name + '.md');
    for (const b of check(readFileSync(f, 'utf8'), name, { generated: made })) { ++n; tally[b.rule] = (tally[b.rule] || 0) + 1; if (!process.argv.includes('--count')) console.log(name + '.md:' + b.line + ' [' + b.rule + '] ' + b.why); }
  }
  if (process.argv.includes('--count')) for (const [r, c] of Object.entries(tally).sort((a, b) => b[1] - a[1])) console.log(String(c).padStart(5) + '  ' + r);
  console.log(n ? n + ' to put right' : 'to the standard'); process.exit(n ? 1 : 0);
}
