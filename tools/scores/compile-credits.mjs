// SPDX-License-Identifier: MIT
// node tools/scores/compile-credits.mjs build/credits
import fs from 'node:fs';
import { gzipSync } from 'node:zlib';
import { ruleCredit, creditKey, isHandle, isNotComposer } from './clean.mjs';
import { boundedEditDist } from './works.mjs';
import { ftsFold } from './text.mjs';
import { COMPOSER_TABLE } from './clean-rules.mjs';

const dir = process.argv[2];
const known = new Map(COMPOSER_TABLE.flatMap(([name,,aliases]) =>
  [name,...aliases].map(x => [ftsFold(x), name])));
const read = file => fs.readFileSync(dir + '/' + file,'utf8').trimEnd().split('\n').map(x => x.split('\t'));
const entries = {}, disagreements = [];
let total = 0, low = 0, blocked = 0;
for (const file of fs.readdirSync(dir).filter(x => /^in-\d+\.tsv$/.test(x)).sort()) {
  const answers = new Map(read(file.replace('in-', 'out-')).map(([id,...a]) => [id,a]));
  for (const [id,raw,,,title] of read(file)) {
    total++;
    const [kind,who,arr,sure] = answers.get(id) || [];
    if (!(Number(sure) >= 6)) { low++; continue; }
    const cp = ruleCredit(raw,title);
    const name = kind === 'C' ? who : kind === 'T' ? (cp.name === 'Anonymous' ? cp.name : 'Traditional') : '';
    if (name === cp.name && arr === cp.arrangerOut) continue;
    if (/@|https?:|www\.|\d(?:[ .()+-]*\d){6}|\.com\b/i.test(raw+name+arr)) continue;
    const certain = known.has(ftsFold(cp.name)) || cp.arrangerOut ||
      /^(?:traditional|anonymous|after |lyrics|performed|arr\.)/i.test(raw) ||
      /^[A-Z]\p{Ll}+ (?:[A-Z]\. )?[A-Z]\p{Ll}+$/u.test(raw);
    if (certain && Number(sure) >= 8)
      disagreements.push([id,raw,cp.name,cp.arrangerOut,name,arr,sure]);
    // Reject expansions without a name in the composer portion of the line.
    const source = ftsFold(raw.split(/arrang|arr\.|lyrics|performed by|transcribed|edited by/i)[0]);
    const words = source.split(' ');
    const named = n => {
      if (known.get(source) === n || n === cp.name) return true;
      const parts = ftsFold(n).split(' ');
      const last = parts.at(-1);
      if (last.length >= 3 && words.includes(last)) return true;
      return last.length>=5 && words.some(w=>boundedEditDist(w,last,1)<=1) &&
        parts.slice(0,-1).some(w=>w.length>=3 && words.includes(w));
    };
    let comp = name;
    if (kind === 'C' && (!who.split(' & ').every(named) ||
        isNotComposer(who,raw) || isHandle(raw,raw) ||
        /^(?:opb|after|performed|sung|lyrics?|words|text|uploaded|arr\.|original artist)\b/i.test(raw) ||
        /^(?:isaac watts|john newton|francis scott key|julia ward howe|christina (?:georgina )?rossetti)$/i.test(who))) {
      blocked++;
      comp = cp.name;
    }
    if (known.has(ftsFold(comp))) comp = known.get(ftsFold(comp));
    // A title followed by a bare surname supplies no initials to expand.
    if (cp.name && !cp.name.includes(' ') && comp.endsWith(' '+cp.name) && raw.endsWith(' - '+cp.name))
      comp = cp.name;
    if (comp && comp === arr && kind === 'C' && !who.includes(comp)) comp = '';
    if (comp === cp.name && arr === cp.arrangerOut) continue;
    entries[creditKey(raw)] = [comp,arr];
  }
}
fs.writeFileSync(new URL('./credits.json.gz', import.meta.url),gzipSync(JSON.stringify(entries),{level:9}));
console.log({total,low,blocked,differences:Object.keys(entries).length,disagreements:disagreements.length});
for (const r of disagreements.sort((a,b)=>creditKey(a[0]).localeCompare(creditKey(b[0]))).slice(0,200))
  console.log(r[0],r[1],'=>',r[2],r[3] && '+'+r[3], '|',r[4],r[5] && '+'+r[5]);
