// SPDX-License-Identifier: MIT
import { COMPOSER_TABLE, GENERIC_WORK_TITLES } from './clean-rules.mjs';
import { ftsFold } from './text.mjs';
import { coreWorkTitle, boundedEditDist, romanToInt, tunesBeginAlike, nonZeroOpenIvs } from './works.mjs';
import { matches, openings, splLines } from './fingerprint.mjs';
import { identify } from './repertoire.mjs';

const known = new Map(COMPOSER_TABLE.map(([name, , aliases]) => [name, [name, ...aliases]]));
const anonymous = new Set(['', 'Anonymous', 'Traditional']);
const generic = /^(?:gan ainm|waltz|march|reel|jig|polka|mazurka|hornpipe|minuet|retreat|air|quick march|slow march|tune|untitled|messiah)(?: [a-z])?$/;
const compound = /\b(?:medley|mash ?up|potpourri|method|methode|manual|songbook|mishmash|collection of|variations?|variationen|variaciones|var \d+|fantasy on|themes from|paraphrase)\b/;
const ordinals = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'];
function movement(s) {
  const n = /\b(\d+)\s*[º°o]?\s*(?:mv|movimiento|mouvement)\b/.exec(s)?.[1]
    || /\b(?:mvt|mvmt|movt?|movement|satz) *(\d+|[ivx]+)\b/.exec(s)?.[1]
    || /\b(\d+) *(?:st|nd|rd|th) (?:movement|mvt|mov)\b/.exec(s)?.[1]
    || /\b(first|second|third|fourth|fifth|sixth) movement\b/.exec(s)?.[1]
    || /\b(?:symphony|sonata|concerto|suite) .*?\b([ivx]+)$/.exec(s)?.[1];
  return n ? Number(n) || ordinals.indexOf(n) + 1 || romanToInt(n.toUpperCase()) : 0;
}

function spelling(name, target) {
  const a = ftsFold(name);
  if (a.length < 5) return false;
  return (known.get(target) || [target]).some(form => {
    const b = ftsFold(form), limit = a.length > 10 ? 2 : 1;
    return boundedEditDist(a, b, limit) <= limit;
  });
}

function credit(it, owner) {
  if (!owner || it.comp === owner) return;
  if (!anonymous.has(it.comp) && !spelling(it.comp, owner)
      && (!known.has(it.comp) || it.comp === 'John Williams'))
    it.arr ||= it.comp;
  it.comp = owner;
}

function push(map, k, v) {
  if (!map.has(k)) map.set(k, []);
  map.get(k).push(v);
}

function visible(it) {
  return !it.hidden && !it.r.duplicate_of && !it.r.licence_conflict;
}

// Learn standing from independent titles, not the number of uploads of a set.
export function authorities(items) {
  const titles = new Map(), witnesses = new Map();
  for (const it of items) {
    it.name = ftsFold(it.title);
    it.detail = ftsFold(it.subtitle);
    it.core = coreWorkTitle(it.title);
    const text = it.name + ' ' + it.detail;
    it.blocked = compound.test(text) || /\s\+\s/.test(it.title + ' ' + it.subtitle)
      && !/\b(?:trumpet|flute|piano|violin|organ|horn) \+ /i.test(it.subtitle)
      || /\b(?:bells|night|grace)\s*\/\s*[a-z]/i.test(it.subtitle) && !/night stille nacht/.test(text)
      || /\b(?:g major and g minor|overture and|suite of)\b/.test(text);
    it.movement = movement(text.trim());
    if (it.detail.startsWith(it.name + ' ')) {
      const suffix = it.detail.slice(it.name.length + 1);
      it.division = romanToInt(/^([ivx]+)$/.exec(suffix)?.[1] || '');
      it.movement ||= it.division;
    }
    it.project = /\b(?:project|exercise|lesson|study|example) (\d+)\b/.exec(it.name)?.[1];
    if (/\b(?:set of quadrilles|quadrille set|method book)\b/.test(text)) it.blocked = true;
    if (/\b(?:complete|entire|all movements|first and second)\b/.test(text)
        && /sonata|symphony|suite|ballet|concerto/.test(text)) it.blocked = true;
    if (/\b(?:messiah|passion|nutcracker|swan lake|ballet|moments musicaux|rigoletto|opera|missa)\b/.test(it.name))
      it.excerpt = true;
    if (/\b(?:sonata|concerto|symphony|suite|sonate|sinfonia)\b/.test(it.name))
      it.movement ||= romanToInt(/^([ivx]+)\b/.exec(it.detail)?.[1] || '');
    if (/\bbwv ?8(?:[4-8]\d|9[0-3])\b/.test(text) && /fug|clavier|klavier/.test(text))
      it.excerpt = true;
    it.generic = generic.test(it.core) || GENERIC_WORK_TITLES.has(it.core) || it.core.length < 5;
    it.original = /\b(?:my own|original composition|composed by me)\b/.test(text)
      || it.compYears?.birth > 1900 || it.compYears?.death > 1956;
    if (!visible(it) || anonymous.has(it.comp)) continue;
    if (!titles.has(it.comp)) titles.set(it.comp, new Set());
    titles.get(it.comp).add(it.core);
  }
  for (const it of items) {
    it.standing = known.has(it.comp) || titles.get(it.comp)?.size >= 3;
    if (!visible(it) || !it.standing || it.blocked) continue;
    if (!it.generic) push(witnesses, it.core, it);
    if (it.catKey) push(witnesses, '#' + it.catKey, it);
    if (it.r.tune && new Set(it.r.tune.split(' ')).size >= 5) push(witnesses, '@' + it.r.tune, it);
  }
  for (const it of items) {
    if (it.original || it.blocked) continue;
    const ref = identify(it);
    if (ref && (!known.has(it.comp) || ref[1] === it.comp ||
        ref[0] === 'Joy to the World' && it.comp === 'George Frideric Handel' ||
        ref[0] === 'Carol of the Bells' && it.comp === 'John Williams' ||
        ref[0] === 'When the Saints Go Marching In' && it.comp === 'James Milton Black' ||
        ref[1] === 'Christian Petzold' && it.comp === 'Johann Sebastian Bach')) {
      it.ref = ref;
      it.owner = ref[1];
    }
    if (it.owner) credit(it, it.owner);
    else if (!it.standing) {
      const same = witnesses.get(it.core) || [];
      const cat = witnesses.get('#' + it.catKey) || [];
      const tune = witnesses.get('@' + it.r.tune) || [];
      const choices = new Set();
      for (const other of [...same, ...cat, ...tune]) {
        if (it.catKey && other.catKey && it.catKey !== other.catKey) continue;
        if (spelling(it.comp, other.comp) || same.includes(other) &&
            (cat.includes(other) || tune.includes(other) ||
             same.length >= 3 && it.core.length >= 10 && /arrang|transcri|easy|beginner/.test(it.detail)))
          choices.add(other.comp);
      }
      if (choices.size === 1) credit(it, [...choices][0]);
    }
  }
}

function priority(it) {
  const { r } = it;
  const original = it.ref?.[3];
  const simple = /\b(?:easy|beginner|simplified|excerpt|debutants)\b/.test(it.detail + ' ' + it.name);
  // The two hands of a piano score often arrive as separate parts.
  const instruments = (r.instruments || '').toLowerCase();
  const scoring = original === 'piano'
    ? r.parts <= 2 && /^(?:grand |acoustic grand )?piano$/.test(instruments)
    : original && instruments.includes(original);
  it.level = simple ? (/beginner|debutant/.test(it.detail + it.name) ? 'Beginner' : 'Easy')
    : /\boriginal\b/.test(it.detail) || scoring && !it.arr && r.bars >= 32 ? 'Original' : '';
  return (scoring ? 2 : 0) + (it.arr ? 0 : 0.3) + (simple ? -2 : 0)
    + Math.min(1, r.bars / 80) + r.rating + Math.log1p(r.views) / 20;
}

function compatible(a, b) {
  if (a.original || b.original || a.blocked || b.blocked) return false;
  if (/^missa (?:super|sopra) /.test(a.name) !== /^missa (?:super|sopra) /.test(b.name))
    return false;
  if ((a.division || b.division) && a.movement !== b.movement) return false;
  if (a.core !== b.core && /\b(?:part|teil) [ivx0-9]+ no \d+/.test(a.name + ' ' + b.name)) {
    const ratio = a.r.bars / b.r.bars;
    if (ratio > 4 || ratio < 0.25) return false;
  }
  if (a.project && b.project && a.project !== b.project) return false;
  if (a.ref && b.ref) return a.ref[0] === b.ref[0];
  if ((a.ref || b.ref) && /\b(?:prelude and fugue|complete|entire)\b/.test(a.name + ' ' + b.name))
    return false;
  if (a.movement !== b.movement && (a.ref || b.ref || a.work !== b.work)) return false;
  if (a.movement && b.movement && a.movement !== b.movement) return false;
  if (a.work !== b.work && a.catKey && b.catKey && a.catKey !== b.catKey) return false;
  if (a.work !== b.work && (a.work.endsWith('|whole') || b.work.endsWith('|whole'))) return false;
  if (a.set && a.set === b.set && a.work !== b.work && a.number && b.number) return false;
  return !(a.comp !== b.comp && a.standing && b.standing);
}

// Recheck the proposed catalogue/title groups. Cross-title links must
// agree with every member, so a shared passage cannot chain A to C via B.
export function reconcile(items, db) {
  const rows = items.filter(visible);
  const lines = [], byKey = new Map(), edges = new Map(), exact = new Map();
  const read = db?.prepare('SELECT spl FROM score_spl WHERE id=?');
  for (const [i, it] of rows.entries()) {
    it.quality = priority(it);
    it.nz = nonZeroOpenIvs(it.r.tune_open, it.r.tune);
    const streams = openings(it.r);
    if (read && !it.blocked) streams.push(...splLines(read.get(it.r.id)?.spl));
    lines.push([...new Set(streams)]);
    if (it.blocked || it.original) continue;
    const opening = streams[0];
    if (opening?.length >= 16 && new Set(opening).size >= 5)
      push(exact, opening, i);
  }
  const size = rows.length;
  const key = (i, j) => Math.min(i, j) * size + Math.max(i, j);
  // A complete rare opening may have no rare seven-gram of its own.
  for (const [opening, group] of exact) if (group.length <= 16) {
    for (const i of group) for (const j of group) if (j < i && compatible(rows[i], rows[j]))
      edges.set(key(i, j), { i, j, score: opening.length, weight: 40, exact: true });
  }
  matches(lines, (i, j, score, weight) => {
    const a = rows[i], b = rows[j];
    const sameTitle = a.core === b.core && !!(a.ref || b.ref);
    const direct = sameTitle && !a.blocked && !b.blocked && !a.original && !b.original &&
      !a.movement && !b.movement && score >= 32;
    if (!direct && !compatible(a, b)) return;
    const k = key(i, j);
    if (score > (edges.get(k)?.score || 0)) edges.set(k, { i, j, score, weight });
  });

  // A conflicting attribution to another known musician needs direct
  // musical support. Admit only an unambiguous reference, never a bridge.
  const support = new Map();
  for (const { i, j, score } of edges.values()) {
    if (score < 32) continue;
    for (const [candidate, source] of [[rows[i], rows[j]], [rows[j], rows[i]]]) {
      if (!source.ref || candidate.ref || candidate.generic || candidate.core !== source.core) continue;
      push(support, candidate, source.ref);
    }
  }
  for (const [it, refs] of support) {
    if (refs.every(ref => ref[0] === refs[0][0])) it.ref = refs[0];
  }
  // A translation attested by the same named composer and melody can
  // also identify another scoring with a different introductory passage.
  const aliases = new Set();
  const aliasKey = (a, b) => JSON.stringify([a.comp, ...[a.core, b.core].sort()]);
  for (const { i, j, score } of edges.values()) {
    const a = rows[i], b = rows[j];
    if (score < 20 || anonymous.has(a.comp) || a.comp !== b.comp || a.core === b.core ||
        a.set || b.set || a.generic || b.generic || a.excerpt || b.excerpt) continue;
    aliases.add(aliasKey(a, b));
  }
  // Folk settings often change the pickup or ornaments. With the title
  // already in agreement, look for several shorter phrases in common.
  function sharedPhrases(i, j) {
    const a = lines[i].reduce((x, y) => x.length >= y.length ? x : y, '');
    const b = lines[j].reduce((x, y) => x.length >= y.length ? x : y, '');
    const common = new Set();
    for (let k = 0; k + 5 <= a.length; k++) {
      const phrase = a.slice(k, k + 5);
      if (b.includes(phrase) && new Set(phrase).size >= 3) common.add(phrase);
    }
    return common.size >= 4 && common.size >= 0.09 * Math.min(a.length, b.length);
  }
  function evidence(i, j) {
    const a = rows[i], b = rows[j];
    if (!compatible(a, b)) return false;
    if (a.ref && b.ref) return true;
    const same = a.work === b.work;
    const composer = a.comp === b.comp && !anonymous.has(a.comp);
    const title = a.core === b.core && !a.generic;
    const e = edges.get(key(i, j));
    // In a monothematic set even a long shared subject says little.
    if (a.catInfo?.baseCatKey === 'bwv 1080' && b.catInfo?.baseCatKey === 'bwv 1080')
      return !!e && e.score >= 40;
    if (composer && !a.set && !b.set && a.movement === b.movement && aliases.has(aliasKey(a, b)))
      return true;
    if (same && !a.excerpt && !b.excerpt && a.movement === b.movement) {
      if (a.set && (a.number || b.number || a.work.endsWith('|whole'))) return true;
      if (a.set && b.set && !e && !tunesBeginAlike(a.nz, b.nz) && a.detail !== b.detail)
        return false;
      // A bare tempo or dance title is easily reused. For two solo
      // scores in different metres require musical support as well.
      if (!a.catKey && a.r.parts === 1 && b.r.parts === 1 &&
          !/\b(?:cantus|altus|tenor|bassus|quintus|sextus)\b/.test(a.detail + ' ' + b.detail) &&
          a.r.metre && b.r.metre && a.r.metre !== b.r.metre && !e &&
          !tunesBeginAlike(a.nz, b.nz) && !sharedPhrases(i, j)) return false;
      if (composer && (a.catKey || title)) return true;
      if (title && !a.set && !b.set && a.core.length >= 8 &&
          anonymous.has(a.comp) && anonymous.has(b.comp) && sharedPhrases(i, j)) return true;
      if (title && tunesBeginAlike(a.nz, b.nz)) return true;
    }
    if (!e) return false;
    if (e.score >= 36 && e.weight >= 55 || e.exact && e.score >= 22) return true;
    if (a.generic || b.generic) return false;
    if (title && e.score >= 11) return true;
    if (composer && (e.score >= 20 || e.score >= 12 && a.catKey && a.catKey === b.catKey)) return true;
    const related = a.core.split(' ').some(w => w.length > 4 && b.core.includes(w));
    return e.score >= 16 && related || e.score >= 24 && e.weight >= 45 &&
      anonymous.has(a.comp) && anonymous.has(b.comp);
  }

  const parent = rows.map((_, i) => i);
  const members = rows.map((_, i) => [i]);
  function root(i) {
    while (i !== parent[i]) i = parent[i];
    return i;
  }
  function join(i, j) {
    let a = root(i), b = root(j);
    if (a === b) return;
    if (members[a].length < members[b].length) [a, b] = [b, a];
    for (const x of members[a]) for (const y of members[b]) if (!evidence(x, y)) return;
    parent[b] = a;
    members[a].push(...members[b]);
    members[b] = [];
  }
  // Include references discovered from the music before forming groups.
  for (const [i, it] of rows.entries()) {
    if (!it.blocked && !it.original) push(byKey, it.ref ? 'ref:' + it.ref[0] : it.work, i);
  }
  for (const group of byKey.values()) {
    const leaders = [];
    for (const i of group) {
      const first = leaders.find(j => evidence(i, j));
      if (first === undefined) leaders.push(i);
      else join(i, first);
    }
  }
  for (const e of [...edges.values()].sort((a, b) => b.score - a.score)) join(e.i, e.j);

  for (const group of members) {
    if (!group.length) continue;
    const list = group.map(i => rows[i]);
    const ref = list.find(x => x.ref)?.ref;
    const leader = list.find(x => known.has(x.comp)) || list.find(x => x.standing)
      || list.find(x => x.comp === 'Traditional') || list.find(x => x.comp) || list[0];
    const votes = new Map();
    for (const it of list) votes.set(it.title, (votes.get(it.title) || 0) + 1);
    const title = ref?.[0] || [...votes].sort((a, b) => b[1] - a[1] || a[0].length - b[0].length)[0][0];
    const catalogue = ref ? ref[2] : list.find(x => x.catalogue)?.catalogue;
    const numbered = list.find(x => x.catalogue === catalogue);
    const sort = numbered?.catSort || leader.catSort;
    const id = 'w:' + list.map(x => x.r.id).sort()[0];
    for (const it of list) {
      credit(it, ref?.[1] || leader.comp);
      it.work = id;
      it.alias = it.title !== title ? it.title : '';
      it.title = title;
      it.catalogue = catalogue || '';
      it.catSort = sort;
      if (ref && !it.ref) {
        it.ref = ref;
        it.quality = priority(it);
      }
    }
  }
}
