// SPDX-License-Identifier: MIT
import { createHash } from 'node:crypto';
import { COMPOSER_TABLE, GENERIC_WORK_TITLES } from './clean-rules.mjs';
import { ftsFold } from './text.mjs';
import { coreWorkTitle, romanToInt } from './works.mjs';
import { matches, fingerprint, alignment, pitchScore } from './fingerprint.mjs';

const known = new Set(COMPOSER_TABLE.map(([name]) => name));
const anonymous = new Set(['', 'Anonymous', 'Traditional']);
const compound = /\b(?:medley|quodlibet|mash ?up|potpourri|method|methode|manual|songbook|mishmash|collection of|set of|variations? on|fantasy on|themes from|paraphrase|remix|inverted|inversion|mirror|backwards|retrograde|parody|reversal|new tune|but it s|missa super|missa sopra|scales|arpeggios|exercise book|joke|with vars|with variations|variations on|song book|anthology|book of|mash|megamix|mashup|pot pourri|potpourri|collection|omnibus)\b/i;
const form = /\b(?:sonat[ae]|symphon(?:y|ie)|sinfonia|suite|concerto|konzert|quartet|ballet|cycle|oratorio|opera|cantata|partita|variations|variationen|etudes|preludes|songs|lieder)\b/i;
const multi = /\b(?:sonat[ae]|symphon(?:y|ie)|sinfonia|concerto|konzert|quartet)\b/i;
const ordinal = ['first','second','third','fourth','fifth','sixth','seventh','eighth'];
const part = '(?:mvt|mvmt|mouv(?:ement)?|mov(?:imiento|imento|ement|t|mnt)?|mv|satz|part[ei]?|teil|pt|tempo)';
const token = '(\\d{1,3}[a-h]?|[ivxl]+|'+ordinal.join('|')+')';
const after = new RegExp('\\b'+part+'\\s*'+token+'\\b','i');
const before = new RegExp('\\b'+token+'\\s*(?:st|nd|rd|th|er|eme|o|a|º|°)?\\s*'+part+'\\b','i');

export function movement(title, subtitle='') {
  const sub = ftsFold(subtitle.normalize('NFKC')), name = ftsFold(title.normalize('NFKC'));
  const text = (sub+' '+name).trim();
  const section = /\b(?:act|acte|atto|akt|acto)\s*(\d+|[ivx]+)\b/.exec(text);
  const detail = sub.replace(/\b(?:symphony|symphonie|sinfonia|sonat[ae]|concerto|suite|op(?:us)? \d+)\s+(?:no|nr|numero)\s*\d+/g,'');
  const number = /\b(?:no|nr|numero|scene|scena)\s*(\d+[a-h]?)\b/.exec(detail);
  const match = section && number || after.exec(text) || before.exec(text) ||
    number || /^(\d{1,2}|[ivx]+)\b/.exec(sub) ||
    (form.test(name) || sub.startsWith(name+' ')) && /\b([ivx]+)$/.exec(sub || name);
  const n = match?.[1] || '';
  return parseInt(n) || ordinal.indexOf(n)+1 || romanToInt(n);
}

function push(map,k,v) {
  if (!map.has(k)) map.set(k,[]);
  map.get(k).push(v);
}
const hash = s => createHash('sha256').update(s).digest('base64url').slice(0,20);

export function authorities(items) {
  for (const it of items) {
    it.core = coreWorkTitle(it.title);
    it.name = ftsFold(it.title);
    it.detail = ftsFold(it.subtitle);
    const raw = it.r.title_raw+' | '+it.r.subtitle_raw;
    // Manuscript scans sometimes run into the next tune. Capture the
    // source and entry number before title cleanup removes shelf marks.
    it.entry = /\b([A-Za-z]{2,8}\d*\.|[A-Z]{2,8}(?:\/\d+)+\/)(\d+[a-z]?)\b/.exec(it.r.title_raw);
    const text = it.name+' '+it.detail;
    it.blocked = compound.test(text) ||
      /\b(?:rhymes|songs|tunes|pieces|dances|chorales)\b/i.test(it.title) && /[^,]+,[^,]+,[^,]+/.test(it.subtitle) || /\p{L}\s*[+/]\s*\p{L}|\b\d+\s*[-–]\s*\d{2,}\b/u.test(raw)
      || /\b(?:original composition|my own|composed by me|mvt[s]? [ivx]+ and [ivx]+)\b/.test(text);
    it.series = /\b\d+\s+(?:variations|variationen|partite|etudes|studies|pieces|dances|lessons)\b/i.test(text);
    it.movement = movement(it.title,it.subtitle);
    it.complete = /\b(?:complete|entire|all movements|first and second movements)\b/.test(text);
    it.project = /\b(?:project|exercise|lesson|study|example|quadrilles?|march|dance|variation|piece|song) (?:no )?(\d+)\b/.exec(text)?.[1];
    it.generic = GENERIC_WORK_TITLES.has(it.core) || it.core.length < 4;
    const simple = /\b(?:easy|beginner|simplified|excerpt|debutants)\b/.test(text);
    const piano = it.r.parts <= 2 && /^(?:grand |acoustic grand )?piano$/i.test(it.r.instruments);
    const solo = piano && !it.arr && it.r.bars >= 32 && known.has(it.comp);
    it.level = simple ? (/beginner|debutant/.test(text) ? 'Beginner' : 'Easy')
      : /\boriginal\b/.test(it.detail) || solo ? 'Original' : '';
    it.quality = (solo ? 1.5 : 0)+(it.arr ? 0 : .3)+(simple ? -2 : 0)
      + Math.min(1,it.r.bars/80)+it.r.rating+Math.log1p(it.r.views)/20;
  }
}

const badTitle = /^(?:(?:the |grand |alto |tenor |bass |soprano |solo |acoustic |electric |bb |eb )*(?:piano|sax(?:ophone)?|guitar|violin|viola|cello|flute|trumpet|clarinet|organ|horn|drums?|bass|trombone|tuba|harp|oboe|recorder|percussion|voice|soprano|tenor|alto)(?: solo| part)?(?: \d+)?|(?:hymn|psalm|song|piece|tune|no) (?:no )?\d+|untitled.*|\d+)$/;
function common(names) {
  const votes = new Map();
  for (const n of names) if (n) votes.set(n,(votes.get(n)||0)+1);
  return [...votes].sort(([a,x],[b,y]) => y-x || a.localeCompare(b,'en'))[0]?.[0] || '';
}

function decide(a,b,weight,closing=false) {
  if (a.blocked || b.blocked || a.complete !== b.complete ||
      a.entry && b.entry && a.entry[1] === b.entry[1] && a.entry[2] !== b.entry[2] &&
        (a.hasTuneCode || b.hasTuneCode || a.entry[1].endsWith('/')) ||
      a.movement && b.movement && a.movement !== b.movement ||
      a.project && b.project && a.project !== b.project ||
      a.number && b.number && a.set === b.set && a.number !== b.number ||
      a.catKey && b.catKey && a.catKey !== b.catKey &&
      (a.catInfo.baseCatKey !== b.catInfo.baseCatKey || a.catInfo.parsed.n2 && b.catInfo.parsed.n2)) return 0;
  if (a.fp.drums || b.fp.drums) return a.fp.drums === b.fp.drums && a.r.bars === b.r.bars && a.r.metre === b.r.metre ? 1000 : 0;
  const ratio = Math.max(a.r.bars,b.r.bars)/Math.max(1,Math.min(a.r.bars,b.r.bars));
  if (a.work.endsWith('|whole') !== b.work.endsWith('|whole') || !!a.combined !== !!b.combined) return 0;
  const composer = a.comp === b.comp && !anonymous.has(a.comp);
  const cat = composer && a.catKey && a.catKey === b.catKey && a.movement === b.movement &&
    (!a.set && !b.set || a.work === b.work && (a.movement || a.number && b.number));
  const title = a.core === b.core && !a.generic;
  const metre = !a.r.metre || !b.r.metre || a.r.metre === b.r.metre;
  if (!a.fp.lines.length || !b.fp.lines.length)
    return cat && metre && !a.fp.pitched && !b.fp.pitched && !/drum|percussion/i.test(a.r.instruments+b.r.instruments) ? 1 : 0;
  const {score,rhythm,diversity,coverage,longerCoverage} = alignment(a.fp.lines,b.fp.lines);
  if (!!a.movement !== !!b.movement && !metre && ratio > 2 && score < 40) return 0;
  // A re-barred or swung transcription can change almost every local
  // onset ratio. Require a long match spanning both melodic lines.
  if (score>=48 && coverage>=.85 && longerCoverage>=.80 && ratio<=2 && diversity>=6 && weight>=45 &&
      (title || score>=80)) return score;
  if (a.series || b.series) {
    if (score<32 || coverage<.45) return 0;
  }
  // Recheck a proposed cluster against every member. An ornament can
  // disrupt both adjacent intervals while preserving the surrounding pitches.
  if ((closing || cat && title) && !a.set && !b.set && !form.test(a.name) && !form.test(b.name) &&
      ratio<=8 && score>=7 && Math.max(a.r.bars,b.r.bars)<=180 &&
      (title || composer || score>=10) && pitchScore(a.fp.lines,b.fp.lines)>=27) return score;
  // A short edition can contain most of the tune. Never treat an
  // omnibus, or an entire movement vs a tiny theme, as such an edition.
  if (ratio > 3 && (!title && !composer && score < 45 || a.set || b.set || form.test(a.name) || form.test(b.name) ||
      Math.max(a.r.bars,b.r.bars)>180 || ratio>8 || score<32 && !(cat && title && score>=10))) return 0;
  if (!score || rhythm != null && rhythm < .42) return 0;
  // Do not give common dance-form nouns a title vote.
  if (!title && !cat && !composer && ratio>3 && coverage<.85) return 0;
  if (!title && !cat && !composer && !metre && score<35 && coverage<.85) return 0;
  if (score>=10 && score<32 && (cat || title || weight>=22 && score>=15 && (composer || coverage>=.45)) && rhythm>=.44 &&
      (!metre || rhythm<.7 || !title && !cat) &&
      (metre || title || composer || score>=16) &&
      pitchScore(a.fp.lines,b.fp.lines) >= (title || cat ? 21 : 27)) return score;
  if (score>=45 && coverage>=.35 && rhythm>=.72 && (weight>=22 && coverage>=.65 || title || composer)) return score;
  const timed = rhythm == null || rhythm >= .7;
  if (cat && title && !a.set && !b.set && score>=10 && rhythm>=.5) return score;
  if (composer && score>=48 && timed && (metre || rhythm>=.85)) return score;
  if (!metre && !(score >= 28 && rhythm >= .8 && (composer || title || coverage >= .7))) return 0;
  const related = title || cat || a.core.split(' ').some(w => w.length>=5 && !GENERIC_WORK_TITLES.has(w) && !form.test(w) && b.core.split(' ').includes(w));
  if (cat && score >= 9 || title && score >= 10 && timed && (coverage >= .65 || score >= 16 || weight >= 28)) return score;
  if (related && score >= 18 && weight >= 25 && timed) return score;
  if (score >= 22 && coverage >= .85 && diversity >= 5 && timed && weight >= 25) return score;
  if (timed && weight >= 45 && score >= (composer ? 38 : 40) && diversity >= 5 &&
      (coverage >= .32 || score >= 58)) return score;
  return 0;
}

export function reconcile(items,db) {
  const rows = items.filter(it => !it.hidden && !it.r.duplicate_of && !it.r.licence_conflict);
  const read = db?.prepare('SELECT spl FROM score_spl WHERE id=?');
  const buckets = new Map(), edges = new Map(), old = new Map();
  const key = (i,j) => Math.max(i,j)*rows.length+Math.min(i,j);
  function propose(i,j,w) {
    const k = key(i,j);
    if (edges.has(k)) return;
    const score = decide(rows[i],rows[j],w);
    if (score) edges.set(k,{i,j,score});
  }
  for (const [i,it] of rows.entries()) {
    it.fp = fingerprint(it.r,it.blocked ? null : read?.get(it.r.id)?.spl);
    if (it.blocked) continue;
    if (it.r.prior) push(old,it.r.prior,i);
    if (it.fp.drums) push(buckets,'d:'+hash(it.fp.drums),i);
    else {
      if (!it.generic) push(buckets,'t:'+it.core,i);
      if (form.test(it.name) && !anonymous.has(it.comp))
        push(buckets,'f:'+it.comp+'|'+it.name.match(form)[0],i);
      if (it.catKey) push(buckets,'c:'+it.comp+'|'+it.catKey,i);
    }
  }
  // When two files account for both the length and note count of a
  // catalogue entry, check that each contains a different stretch of it.
  for (const [name,group] of buckets) {
    if (!name.startsWith('c:') || group.length<3 || group.length>60) continue;
    const files=group.map(i=>rows[i]);
    for (const file of files) {
      if (file.r.bars<40 || anonymous.has(file.comp)) continue;
      const parts=files.filter(x=>x.r.bars>=8 && x.r.bars<=file.r.bars-8);
      for (let i=0;i<parts.length && !file.combined;i++) for (let j=0;j<i;j++) {
        const a=parts[i], b=parts[j];
        if (Math.abs(a.r.bars+b.r.bars-file.r.bars)>2 ||
            Math.abs(a.r.notes+b.r.notes-file.r.notes)>file.r.notes*.01) continue;
        if (alignment(a.fp.lines,b.fp.lines).score<20 &&
            alignment(a.fp.lines,file.fp.lines).score>=30 &&
            alignment(b.fp.lines,file.fp.lines).score>=30) {
          file.combined=true;
          a.component=b.component=true;
          break;
        }
      }
    }
  }
  matches(rows.map(it => it.blocked ? [] : it.fp.lines),propose);
  for (const group of [...buckets.values(),...old.values()]) {
    if (group.length>160) continue;
    for (const i of group) for (const j of group) if (i>j) propose(i,j,rows[i].r.prior && rows[i].r.prior===rows[j].r.prior ? 50 : 0);
  }
  const groups = rows.map((_,i) => [i]);
  function join(i,j) {
    const a = groups[i], b = groups[j];
    if (a===b) return;
    for (const x of a) for (const y of b) {
      // Sparse posting lists can miss a pair across two different
      // arrangements. Check it directly, without inheriting rarity votes.
      if (!edges.has(key(x,y))) {
        if (!decide(rows[x],rows[y],0,true)) return;
        edges.set(key(x,y), {i:x,j:y,score:1});
      }
      if (rows[x].r.prior && rows[y].r.prior && rows[x].r.prior !== rows[y].r.prior) return;
    }
    for (const y of b) { groups[y]=a; a.push(y); }
  }
  for (const group of old.values()) for (const i of group) join(i,group[0]);
  for (const e of [...edges.values()].sort((a,b)=> b.score-a.score || a.i-b.i || a.j-b.j)) join(e.i,e.j);

  const used = new Set();
  for (const group of new Set(groups)) {
    const list = group.map(i=>rows[i]);
    const saved = list.find(it=>it.r.prior && !used.has(it.r.prior));
    const good = list.map(it=>it.title).filter(t=>!badTitle.test(ftsFold(t)));
    const title = saved?.r.prior_title || common(good) ||
      common(list.map(it=>it.subtitle).filter(t=>!badTitle.test(ftsFold(t)) && !/arr\.|arranged/i.test(t))) ||
      list[0].catalogue || 'Untitled';
    const numbered = list.find(it=>it.catalogue && it.number) || list.find(it=>it.catalogue);
    const credited = new Set(list.filter(it=>known.has(it.comp)).map(it=>it.comp));
    const id = saved?.r.prior || 'w:'+hash(list.map(it=>it.r.id).sort().join('\0'));
    used.add(id);
    const mov = list.find(it=>it.movement)?.movement || 0;
    for (const it of list) {
      if (!it.comp && credited.size===1 && it.fp.lines.length) it.comp = [...credited][0];
      it.whole = it.complete || it.combined || it.work.endsWith('|whole');
      it.work = id;
      it.movement = mov;
      it.alias = it.title === title ? '' : it.title;
      it.title = title;
      if (numbered) {
        it.catalogue = numbered.catalogue;
        it.catSort = numbered.catSort;
      }
      it.fp = null;
    }
  }
  families(rows);
}

// A parent is a navigation aid only. It never supplies a composer or a
// musical edge. Learn unambiguous alternate titles from catalogue entries.
function families(rows) {
  const aliases = new Map(), sets = new Map(), byTitle = new Map();
  for (const it of rows) {
    if (it.blocked || anonymous.has(it.comp)) continue;
    const cat = multi.test(it.name) || it.catInfo.parsed?.n2 && !it.set ? it.catKey : it.catInfo.baseCatKey;
    it.stem = it.title.replace(/\s*(?:[-–—,:]\s*)?(?:\b(?:mvt|movement|movt?|satz|part)\.?\s*[\divx]+|\d+(?:st|nd|rd|th)\s+mov\w*|\b[ivx]+\.?$).*$/i,'').trim();
    if (!cat) continue;
    if (!(it.set || form.test(it.name) || it.movement || it.whole || it.component)) {
      if (!it.catInfo.parsed?.n2) continue;
      it.family = it.comp+'|'+it.catInfo.baseCatKey;
      continue;
    }
    it.family = it.comp+'|'+cat;
    push(byTitle,it.name+'|'+cat,it.family);
    for (const name of [it.stem,it.subtitle]) {
      const m = /^(.+?\b(?:sonat[ae]|suite|ballet|symphony))\b/i.exec(name);
      if (!m || /^(?:piano|violin|string|cello|flute|orchestral) /i.test(m[1])) continue;
      push(aliases,it.comp+'|'+ftsFold(m[1]),it.family);
    }
  }
  const workFamily = new Map();
  for (const it of rows) {
    if (it.blocked || anonymous.has(it.comp)) continue;
    const k = it.comp+'|'+ftsFold(it.stem.replace(/\s+(?:no|nr)\.?\s*\d+.*$/i,''));
    const a = new Set(aliases.get(k));
    it.family ||= a.size===1 ? [...a][0] : it.set || (it.movement || form.test(it.name)) && it.comp+'|'+ftsFold(it.stem);
    if (it.family && (!workFamily.has(it.work) || it.catKey)) workFamily.set(it.work,it.family);
  }
  for (const it of rows) {
    const candidates = new Set(byTitle.get(it.name+'|'+it.catKey));
    const family = workFamily.get(it.work) || (!it.blocked && !it.comp && it.catKey &&
      candidates.size===1 && [...candidates][0]);
    if (family) push(sets,family,it);
  }
  for (const [key,list] of sets) {
    if (new Set(list.map(it=>it.work)).size<2 || !list.some(it=>it.set || it.whole || it.movement || form.test(it.name))) continue;
    const alias = common(list.map(it=>/^(.+?\b(?:sonata|symphony|suite))$/i.exec(it.subtitle)?.[1])
      .filter(t=>t && !/^(?:from|violin|piano|flute|cello|organ|guitar|orchestral) /i.test(t)));
    const title = alias || common(list.map(it=>it.stem)) || list[0].title;
    const parent = 'p:'+hash(key);
    for (const it of list) {
      it.parent = parent;
      it.parentTitle = title;
      if (it.whole) it.movement = 0;
      else it.movement ||= parseInt(it.number) || 0;
      it.sequence = it.whole ? 0 : it.movement || 1000;
    }
  }
}
