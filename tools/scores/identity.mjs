// SPDX-License-Identifier: MIT
import { createHash } from 'node:crypto';
import { COMPOSER_TABLE, GENERIC_WORK_TITLES } from './clean-rules.mjs';
import { ftsFold } from './text.mjs';
import { coreWorkTitle, numberPieces, romanToInt } from './works.mjs';
import { keepSolid, restoreSongs } from './solid.mjs';
import { matches, fingerprint, alignment } from './fingerprint.mjs';

const known = new Set(COMPOSER_TABLE.map(([name]) => name));
const anonymous = new Set(['', 'Anonymous', 'Traditional']);
const compound = /\b(?:based on|in the style of|various versions|compilation|medley|quodlibet|mash ?up|potpourri|method|methode|manual|songbook|mishmash|collection of|set of|variations? on|fantasy on|themes from|paraphrase|remix|inverted|inversion|mirror|backwards|retrograde|parody|reversal|new tune|but it s|missa super|missa sopra|scales|arpeggios|exercise book|joke|with vars|with variations|variations on|song book|anthology|book of|mash|megamix|mashup|pot pourri|potpourri|collection|omnibus)\b/i;
const ordinal = ['first','second','third','fourth','fifth','sixth','seventh','eighth'];
const part = '(?:mvt|mvmt|mvmnt|mouv(?:ement)?|mov(?:imiento|imento|ement|t|mnt)?|mv|satz|part[ei]?|teil|pt)';
const token = '(\\d{1,3}[a-h]?|[ivxl]+|'+ordinal.join('|')+')';
const after = new RegExp('\\b'+part+'\\s*'+token+'\\b','i');
const before = new RegExp('\\b'+token+'\\s*(?:st|nd|rd|th|er|eme|o|a|º|°)?\\s*'+part+'\\b','i');

export function movement(title, subtitle='') {
  const sub = ftsFold(subtitle.normalize('NFKC')), name = ftsFold(title.normalize('NFKC'));
  // Keep fields separate so an opus at the end of one cannot number the other.
  const mark = text => /\b(?:act|acte|atto|akt|acto) (?:\d+|[ivx]+) (?:no|nr|scene|scena) (\d+)\b/.exec(text)
    || after.exec(text) || before.exec(text.replace(/\b\d+ part\b/g, ''))
    || /^(\d{1,2}|[ivx]+) (?:allegro|adagio|andante|presto|largo|scherzo|finale|vivace|moderato|coro|chorus|aria|menuetto)\b/.exec(text);
  const match = mark(sub) || mark(name);
  const n = match?.[1] || '';
  return parseInt(n) || ordinal.indexOf(n)+1 || romanToInt(n);
}

function push(map,k,v) {
  if (!map.has(k)) map.set(k,[]);
  map.get(k).push(v);
}
const hash = s => createHash('sha256').update(s).digest('base64url').slice(0,20);

function authorities(items) {
  for (const it of items) {
    it.core = coreWorkTitle(it.title);
    it.name = ftsFold(it.title);
    it.detail = ftsFold(it.subtitle);
    const raw = it.r.title_raw+' | '+it.r.subtitle_raw;
    // Manuscript scans sometimes run into the next tune. Capture the
    // source and entry number before title cleanup removes shelf marks.
    it.entry = /\b([A-Za-z]{2,8}\d*\.|[A-Z]{2,8}(?:\/\d+)+\/)(\d+[a-z]?)\b/.exec(raw);
    const text = it.name+' '+it.detail;
    it.blocked = compound.test(text) ||
      /\b(?:rhymes|songs|tunes|pieces|dances|chorales)\b/i.test(it.title) && /[^,]+,[^,]+,[^,]+/.test(it.subtitle) || /\p{L}\s*[+/]\s*\p{L}|\b\d+\s*[-–]\s*\d{2,}\b/u.test(raw)
      || /\b(?:original composition|my own|composed by me|mvt[s]? [ivx]+ and [ivx]+)\b/.test(text);
    // A repeated title with a Roman suffix can distinguish sequels.
    it.volume = it.detail.startsWith(it.name+' ') && / ([ivx]+)$/.exec(it.detail)?.[1];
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

function incompatible(a,b) {
  const different = (x,y) => x && y && x !== y;
  return a.blocked || b.blocked || a.complete !== b.complete ||
    different(a.comp,b.comp) && known.has(a.comp) && known.has(b.comp) ||
    different(a.movement,b.movement) || different(a.project,b.project) ||
    different(a.volume,b.volume) || different(a.number,b.number) ||
    a.entry && b.entry && a.entry[1] === b.entry[1] && a.entry[2] !== b.entry[2] &&
      (a.hasTuneCode || b.hasTuneCode || a.entry[1].endsWith('/')) ||
    different(a.catKey,b.catKey) && (a.catInfo.baseCatKey !== b.catInfo.baseCatKey ||
      a.catInfo.parsed.n2 && b.catInfo.parsed.n2);
}

function decide(a,b) {
  if (incompatible(a,b)) return 0;
  const sameMeter = a.r.metre === b.r.metre;
  if (a.fp.drums || b.fp.drums)
    return a.fp.drums === b.fp.drums && a.r.bars === b.r.bars && sameMeter ? 1000 : 0;

  // Guard against an excerpt embedded in a cycle, scan or medley.
  const catalog = a.catKey && a.catKey === b.catKey && a.comp === b.comp && !anonymous.has(a.comp);
  const ratio = Math.max(a.r.bars,b.r.bars) / Math.max(1,Math.min(a.r.bars,b.r.bars));
  const sections = /\b(?:fugue|fuga|contrapunctus|sketches|songs|inventions|variations|movements|pieces|preludes|sonata|symphony|suite|mass|missa)\b/;
  if (ratio > 3 || ratio > 1.4 && (sections.test(a.name) || sections.test(b.name))) return 0;
  const {score,rhythm,diversity,longerCoverage} = alignment(a.fp.lines,b.fp.lines);
  if (!score || rhythm != null && rhythm < .7) return 0;

  // Music alone must span most of BOTH lines, even across languages or credits.
  if (score >= 22 && diversity >= 5 && longerCoverage >= .65) return score;

  // A common title or catalog can support a shorter match, never conflicting names.
  if (!sameMeter || !anonymous.has(a.comp) && !anonymous.has(b.comp) && a.comp !== b.comp) return 0;
  const title = a.core === b.core && !a.generic;
  return (title || catalog) && score >= 10 && longerCoverage >= (score < 16 ? .8 : .4) ? score : 0;
}

function fallbackTitle({r}) {
  return [r.instruments || 'Score', r.bars + ' bars', r.id.slice(-6)].join(' · ');
}

export function assignWorks(items, db, classify, every = false) {
  authorities(items);
  numberPieces(items);
  if (!every) {
    for (const it of items) classify(it);
    if (items[0]?.r.prior_hidden != null) {
      for (const it of items) {
        it.hidden = it.r.prior_hidden;
        it.hideReason = it.r.prior_reason;
      }
    } else {
      const { before, after } = keepSolid(items);
      console.log(`Solid: ${after} of ${before}`);
    }
    const read = db.prepare('SELECT spl FROM score_spl WHERE id=?');
    restoreSongs(items, (it, song) => {
      const fp = fingerprint(it.r, read.get(it.r.id)?.spl);
      if (!fp.pitched || !fp.lines.some(line => line.s.length >= 24)) return false;
      // Check the actual heading and credit before this row enters work grouping.
      const candidate = { ...it, hidden: 0, header: fp.header, reviewedSong: song };
      classify(candidate);
      return !candidate.living;
    });
  }
  reconcile(items, db);
  for (const it of items) {
    classify(it);
    if (/untitled/i.test(it.alias)) it.alias = '';
    if (!it.title || /untitled/i.test(it.title)) it.title = fallbackTitle(it);
  }
  markWorkBest(items, false);
  markWorkBest(items, true);
}

function reconcile(items,db) {
  const rows = items.filter(it => !it.hidden && !it.r.duplicate_of && !it.r.licence_conflict);
  const read = db.prepare('SELECT spl FROM score_spl WHERE id=?');
  const buckets = new Map(), edges = new Map(), old = new Map();
  const key = (i,j) => Math.max(i,j)*rows.length+Math.min(i,j);
  // Use the same alignment direction for every candidate source, including closure.
  function propose(i,j) {
    const k = key(i,j);
    if (edges.has(k)) return;
    const score = decide(rows[Math.min(i,j)], rows[Math.max(i,j)]);
    if (score) edges.set(k,{i,j,score});
  }
  for (const [i,it] of rows.entries()) {
    it.fp = fingerprint(it.r,read.get(it.r.id)?.spl);
    it.header = it.fp.header;
    if (it.blocked) continue;
    if (it.r.prior) push(old,it.r.prior,i);
    if (it.fp.drums) push(buckets,'d:'+hash(it.fp.drums),i);
    else {
      if (!it.generic) push(buckets,'t:'+it.core,i);
      if (it.catKey) push(buckets,'c:'+it.comp+'|'+it.catKey,i);
    }
  }
  matches(rows.map(it => it.blocked ? [] : it.fp.lines),propose);
  for (const group of [...buckets.values(),...old.values()]) {
    if (group.length>160) continue;
    for (const i of group) for (const j of group) if (i>j) propose(i,j);
  }
  const groups = rows.map((_,i) => [i]);
  function join(i,j) {
    const a = groups[i], b = groups[j];
    if (a===b) return;
    for (const x of a) for (const y of b) {
      // Sparse posting lists can miss a pair across two different
      // arrangements. Check it directly.
      if (!edges.has(key(x,y))) {
        propose(x,y);
        if (!edges.has(key(x,y))) return;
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
      list[0].catalogue || fallbackTitle(list[0]);
    const numbered = list.find(it=>it.catalogue && it.number) || list.find(it=>it.catalogue);
    const credited = new Set(list.filter(it=>known.has(it.comp)).map(it=>it.comp));
    const id = saved?.r.prior || 'w:'+hash(list.map(it=>it.r.id).sort().join('\0'));
    used.add(id);
    for (const it of list) {
      if (!it.comp && credited.size===1 && it.fp.lines.length) it.comp = [...credited][0];
      it.work = id;
      it.alias = it.title === title ? '' : it.title;
      it.title = title;
      if (numbered) {
        it.catalogue = numbered.catalogue;
        it.catSort = numbered.catSort;
      }
      it.fp = null;
    }
  }
}

function markWorkBest(items, pubOnly) {
  const byWork = new Map();
  for (const it of items) {
    if (pubOnly && it.living) {
      it.workVersionsPub = it.workBestPub = 0;
      continue;
    }
    if (it.work) push(byWork, it.work, it);
  }
  for (const list of byWork.values()) {
    list.sort((a,b) => b.quality-a.quality || b.r.rating-a.r.rating || b.r.views-a.r.views ||
      b.r.notes-a.r.notes || a.r.id.localeCompare(b.r.id));
    for (const [i,it] of list.entries()) {
      it[pubOnly ? 'workVersionsPub' : 'workVersions'] = list.length;
      it[pubOnly ? 'workBestPub' : 'workBest'] = Number(i === 0);
    }
  }
}
