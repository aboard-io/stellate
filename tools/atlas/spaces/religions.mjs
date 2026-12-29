// THE RELIGIONS OF THE WORLD AS A SPACE (docs/ZUI-SPACES.md), from an offline Wikipedia and from nothing
// else.
// The grouping is that of one article, "List of religions and spiritual traditions": what is under what,
// and in which words, is as it stands
// there, so no tradition is put under another by this program. Each name in that list has a place here,
// with or without an article of its own.
// What belongs to a tradition besides its branches (texts, people, places, festivals, beliefs) is told from
// the first sentence of its article:
// "Diwali is the Hindu festival of lights" is a festival, and is by Hinduism. That sentence is the note of
// the thing. MIT
import fs from 'node:fs';
import path from 'node:path';
import { all, markdown, noise, parse, text, titleOf } from './html.mjs';
import { readLines } from './gather.mjs';
import { indexTree } from './tree.mjs';

/** @typedef {import('./tree.mjs').Thing} Thing */
/** @typedef {import('./gather.mjs').Article} Article */
/** a name in the list, and what is under it. art: the path of its article, or ''
 * @typedef {{ name: string, art: string, group: boolean, kids: Named[], id: string, has: Map<string,
 * Article[]>, again?: Named }} Named */
/** @typedef {import('./html.mjs').El} El */

export const LIST = 'List of religions and spiritual traditions';
/** @type {import('./tree.mjs').Like[]} */ const LIKES = [
  { id: 'tradition', name: 'Traditions', color: '#7fa6d6', main: true },
  { id: 'belief', name: 'Beliefs', color: '#b59dcf' },
  { id: 'text', name: 'Texts', color: '#cdb565' },
  { id: 'person', name: 'People', color: '#e29a72' },
  { id: 'place', name: 'Places', color: '#86bf98' },
  { id: 'festival', name: 'Festivals', color: '#d98fa5' },
];
/** what is after the list itself, or says the same names over again by land and by number */
const PASS = /^(other categorisations|see also|references|bibliography|external links|notes|further reading)$/i;

/** the words that say what an article is about. The first of any of these in its first sentence is what it
 * is */
const SORTS = /** @type {Record<string, string>} */ ({
  person: 'prophet|prophetess|saint|pope|antipope|bishop|archbishop|cardinal|theologian|monk|nun|abbess|abbot|rabbi|imam|guru|missionary|preacher|mystic|priest|priestess|'
    + 'patriarch|caliph|lama|apostle|swami|evangelist|martyr|scholar|jurist|reformer|clergyman|pastor|friar|ayatollah|philosopher|hermit|disciple|founder|religious leader|spiritual leader|'
    + 'spiritual teacher|minister|televangelist|exegete|anchoress|sage|companion|matriarch|high priest|judge|archdeacon|deacon|poet',
  text: 'book|books|text|texts|scripture|scriptures|gospel|gospels|epistle|epistles|psalm|psalms|hymn|hymns|sutra|sutras|veda|vedas|upanishad|upanishads|purana|puranas|surah|canon|commentary|'
    + 'tractate|poem|epic|treatise|creed|encyclical|manuscript|manuscripts|codex|bible|anthology|liturgy',
  place: 'temple|temples|cathedral|mosque|monastery|shrine|abbey|basilica|pagoda|stupa|synagogue|gurdwara|chapel|tomb|mausoleum|convent|priory|church building|parish church|holy city|holy site|'
    + 'pilgrimage site|place of pilgrimage|sacred mountain|sanctuary|archaeological site',
  festival: 'festival|festivals|feast|holiday|holidays|holy day|holy days|observance|celebration|fast day|season|liturgical season|commemoration',
  belief: 'god|gods|goddess|goddesses|deity|deities|doctrine|belief|beliefs|concept|practice|practices|ritual|rituals|sacrament|prayer|prayers|angel|archangel|angels|demon|demons|spirit|spirits|afterlife|'
    + 'principle|principles|rite|rites|ceremony|symbol|law|virtue|sin|sins|meditation|worship|vow|incarnation|avatar|titan|titans|nymph|nymphs|creature|teaching|teachings|theology|being|beings|'
    + 'personification|monster|giant|muse|hero|heroes|queen of the|garment|pilgrimage|tenet|power|state|place in|abode|underworld|king of the gods|figure|term|title|mantra|posture|muses|fates',
});
const SORT = new RegExp(`\\b(${Object.entries(SORTS).map(([k, w]) => `(?<${k}>${w})`).join('|')})\\b(?!-)`,
  'i');
/** where the words that say what a thing is come to their end: "a festival | celebrated in", but not "one
 * of the festivals" */
const HEAD = /^\W*(?:is|was|are|were|refers to|denotes)\s+(?:(?:one|any|some|part|a (?:type|form|kind|collection|series|set|group|member)|the (?:name|term|collection|first|second|third|last|most \w+))\s+(?:given to|of|for)\s+)?(?:(?!\b(?:in|of|from|by|that|which|who|whose|described|recorded|used|on|for|dedicated|celebrated|to|at|with|located|and is|where|when)\b).)*/;
/** what is a branch of something, and is only told as one when it is not in the list */
const BRANCH = /\b(denomination|sect|branch|school of|movement|religious order|church body|tradition|congregation|communion)\b/i;
const FICTION = /\b(film|album|song|television|video game|novel|band|comic|fictional|manga|anime|sitcom|musical|footballer|politician|actor|actress|singer|rapper|baseball|company|battle|war|crusade)\b/i;

/** how a tradition is called when it is not called by its name: the word for its people, or for what is of
 * it. On the right, names of the list */
const CALLED = /** @type {Array<[string, string[]]>} */ ([
  ['Christian|New Testament|Bible|biblical|Jesus|Christ', ['Christianity']],
    ['Catholic|Roman Catholic|Papal|Pope|Holy See',
    ['Catholicism', 'Roman Catholicism', 'Catholic Church', 'Roman Catholic Church', 'Latin Church']],
  ['Eastern Orthodox', ['Eastern Orthodox Church']], ['Protestant', ['Protestant']],
    ['Church of England|Anglican', ['Anglicanism']], ['Lutheran', ['Lutheranism']],
    ['Methodist', ['Methodism']], ['Baptist', ['Baptists']],
  ['Calvinist|Presbyterian|Reformed', ['Reformed', 'Calvinism', 'Reformed tradition', 'Presbyterianism']],
    ['Mormon|Latter Day Saint|Latter-day Saint', ['Mormonism', 'Latter Day Saint movement']],
    ['Quaker', ['Quakers']],
  ['Islamic|Muslim|Muslims|Quranic|Quran|Muhammad|Allah', ['Islam']], ['Sunni', ['Sunni Islam', 'Sunni']],
    ['Shia|Shi\u02bfi|Shi\'ite|Shiite|Twelver', ['Shia Islam', 'Shia']], ['Sufi', ['Sufism']],
  ['Jewish|Hebrew Bible|Hebrew|Torah|Talmudic|Israelite|rabbinic|Kabbalistic|Jews', ['Judaism']],
    ['Kabbalah', ['Kabbalah']], ['Hasidic', ['Hasidic Judaism']],
  ['Hindu|Hindus|Vedic', ['Hinduism']], ['Shaiva|Shiva', ['Shaivism']],
    ['Vaishnava|Vishnu|Krishna', ['Vaishnavism/Krishnaism', 'Vaishnavism']], ['Shakta', ['Shaktism']],
  ['Buddhist|Buddha|Buddhists', ['Buddhism']], ['Zen', ['Zen Buddhism']],
    ['Tibetan Buddhist', ['Tibetan Buddhism']], ['Mahayana', ['Mahayana']], ['Theravada', ['Theravada']],
    ['Jain|Jains', ['Jainism']], ['Sikh|Sikhs', ['Sikhism']],
  ['Taoist|Daoist', ['Taoism']], ['Confucian', ['Confucianism']],
    ['Zoroastrian|Avestan|Avesta', ['Zoroastrianism']], ['Manichaean', ['Manichaeism']],
    ['Bah\u00e1\u02bc\u00ed|Bah\u00e1\'\u00ed', ['Bah\u00e1\u02bc\u00ed Faith', 'Baháʼí Faith']],
  ['Yazidi|Yazidis', ['Yazidism']], ['Druze', ['Druze', 'Druzism']], ['Mandaean', ['Mandaeism']],
    ['Samaritan', ['Samaritanism']], ['Gnostic', ['Gnosticism']], ['Rastafari|Rastafarian', ['Rastafari']],
  ['Norse mythology|Norse|Old Norse|Germanic mythology', ['Norse religion']],
    ['Greek mythology|Greek religion|ancient Greek religion|Greek|Olympian|Homeric',
    ['Ancient Greek religion']],
    ['Roman mythology|Roman religion|ancient Roman religion|Roman(?! Catholic)', ['Roman religion']],
  ['Egyptian mythology|ancient Egyptian|Egyptian', ['Egyptian religion']],
    ['Mesopotamian|Babylonian|Akkadian', ['Babylonian religion']], ['Sumerian', ['Sumerian religion']],
    ['Canaanite|Ugaritic|Phoenician', ['Canaanite religion']], ['Assyrian', ['Assyrian religion']],
  ['Celtic|Irish mythology|Welsh mythology|Gaulish', ['Celtic religion']],
    ['Slavic mythology|Slavic', ['Slavic paganism']], ['Finnish mythology', ['Finnish paganism']],
    ['Hittite', ['Hittite religion']], ['Etruscan', ['Etruscan religion']],
  ['Aztec|Mexica|Nahua', ['Aztec religion']], ['Maya', ['Maya religion', 'Mayan religion']],
    ['Inca|Incan', ['Inca religion', 'Andean religions']],
    ['Hopi|Navajo|Lakota|Native American', ['Native American religions']],
  ['Yoruba|Orisha', ['Yoruba religion']], ['Akan', ['Akom']], ['Vodou', ['Haitian Vodou', 'Vodou']],
    ['Hawaiian', ['Hawaiian religion']], ['M\u0101ori|Maori', ['Maori religion']],
    ['Inuit', ['Inuit religion']],
  ['Chinese mythology|Chinese folk religion|Chinese folk|Chinese', ['Chinese folk religion']],
    ['Shinto|Japanese mythology|kami', ['Shinto']], ['Korean', ['Musok']], ['Wiccan|Wicca', ['Wicca']],
    ['Neopagan|modern pagan', ['Neopaganism']],
  ['Scientology|Scientologists', ['Scientology']], ['Thelema|Thelemic', ['Thelema']],
    ['Satanic', ['Satanism']], ['theosophical|Theosophist', ['Theosophy']],
    ['Aboriginal Australian|Aboriginal', ['Australian Aboriginal religion']],
]);

/** the name of a people is the name of its religion only where the talk is of what is holy to it: "a Greek
 * goddess", and not "a Greek philosopher" */
const PEOPLE = /^(Greek|Homeric|Olympian|Roman|Egyptian|ancient Egyptian|Mesopotamian|Babylonian|Akkadian|Sumerian|Canaanite|Phoenician|Assyrian|Ugaritic|Celtic|Gaulish|Slavic|Norse|Old Norse|Hittite|Etruscan|Aztec|Mexica|Nahua|Maya|Incan?|Hopi|Navajo|Lakota|Native American|Yoruba|Akan|Hawaiian|M\u0101ori|Maori|Inuit|Chinese|Korean|Aboriginal|Aboriginal Australian|Israelite|Hebrew|Reformed)$/;
const HOLY = /\b(mytholog|religio|god|goddess|deit|pantheon|sacred|temple|ritual|priest|worship|cult|creation|spirit|underworld|titan|nymph|holy|prophet|myth)/i;
/** a heading that is the name of a land or a people, and not of a tradition */
const TRADITION = /ism\b|ity\b|relig|islam|shinto|church|faith|kabbalah|rastafari|orthodox/i;

const low = (/** @type {string} */ s) => s.toLowerCase().replace(/[\u2018\u2019\u02bb\u02bc\u02bf]/g, "'")
  .trim();
/** the first sentence, without how the name is said aloud: what is in brackets stays only when it is a date
 * */
const firstSentence = (/** @type {string} */ s) => /^(?:[^.(]|\([^)]*\)|\.(?!\s+[A-Z]))*(?:\.|$)/.exec(s)?.[0] ?? s;

const plainly = (/** @type {string} */ s) => s.replace(/\s*\((?:[^()]|\([^()]*\))*\)/g,
  (b, /** @type {number} */ at) => at < 160 && !/^\s*\([^a-z]*(?:[a-z.]+ )?\w* ?\d{3,4}[^/]*\)$/.test(b) ? '' : b)
  .replace(/\s+([,.;])/g, '$1').replace(/,\s*,/g, ',');

/** The names of the list article, as a tree in its own order @param {string} html @returns {Named[]} */
export function listed(html) {
  const make = (/** @type {string} */ name, group = false, art = '') =>
    /** @type {Named} */ ({ name, art, group, kids: [], id: '', has: new Map() });
  const root = make('');
  /** the headings that what comes next is under @type {Array<{ level: number, n: Named }>} */
  const under = [{ level: 1, n: root }];
  const last = () => /** @type {typeof under[number]} */ (under.at(-1));
  /** @type {Named | null} */ let label = null;
  let pass = true;
  /** @param {El} li @returns {Named | null} */
  const item = li => {
    const own = li.kids.filter(k => typeof k === 'string' || !['ul', 'ol', 'dl'].includes(k.tag)),
      said = text({ ...li, kids: own });
    const name = said.replace(/\s*\((?:disputed|syncretic|theorized|a\.k\.a|formerly|also)[^)]*\)?.*$/i, '')
      .replace(/\s+[\u2013\u2014]\s.*$/, '').replace(/\s*\($/, '').trim();
    if (!name || name.length > 90) return null;
    const a = all({ ...li, kids: own }, e => e.tag === 'a').find(e => titleOf(e)),
      n = make(name, false, a && low(name).startsWith(low(text(a)).slice(0, 5)) ? titleOf(a) : '');
    for (const k of li.kids) if (typeof k !== 'string' && (k.tag === 'ul' || k.tag === 'ol')) n.kids.push(
      ...items(k));
    return n;
  };
  /** @param {El} ul */
  const items = ul => ul.kids.flatMap(k => typeof k !== 'string' && k.tag === 'li' && !noise(k) ? [item(k)]
    : []).filter(n => n != null);
  /** a list right under a heading holds the heads that come after it as well: those are told once, where
   * they have their own @param {El} e */
  const walk = e => {
    for (const k of e.kids) {
      if (typeof k === 'string' || noise(k)) continue;
      const h = /^h([1-6])$/.exec(k.tag);
      if (h) {
        const level = Number(h[1]), name = text(k);
        label = null;
        if (level === 1) continue;
        if (level === 2) pass = PASS.test(name);
        while (last().level >= level) under.pop();
        const n = make(name, true);
        if (!pass) last().n.kids.push(n);
        under.push({ level, n });
      } else if (pass) {
        if (k.kids.length && !['ul', 'ol', 'table'].includes(k.tag)) walk(k);
      } else if (k.tag === 'ul' || k.tag === 'ol') (label || last().n)
        .kids.push(...items(k));
      else if (['p', 'b', 'dl'].includes(k.tag)) {
        const bold = k.tag === 'b' ? text(k) : all(k, q => q.tag === 'b' || q.tag === 'dt').map(text)[0] ||
          '', whole = text(k);
        if (bold && bold === whole && whole.length < 70) {
          label = make(whole, true);
          last().n.kids.push(label);
        }
      } else if (k.kids.length && ['div', 'section', 'details', 'summary'].includes(k.tag)) walk(k);
    }
  };
  walk(parse(html));
  const tidy = (/** @type {Named} */ n) => {
    /** @type {Map<string, Named>} */ const named = new Map();
    n.kids = n.kids.filter(k => {
      const was = named.get(low(k.name));
      if (!was) {
        named.set(low(k.name), k);
        return true;
      }
      was.kids.push(...k.kids);
      was.art = was.art || k.art;
      return false;
    });
    n.kids.forEach(tidy);
  };
  tidy(root);
  return root.kids;
}

/** @param {{ from: string, zim: { article: (name: string) => { title: string, path: string, html: string }
 * | null, close?: () => void }, list?: string }} o
 * from: the folder that gather.mjs wrote */
export function religions(o) {
  const about = /** @type {import('./gather.mjs').About} */ (
    JSON.parse(fs.readFileSync(path.join(o.from, 'about.json'), 'utf8')));
  /** @type {Map<string, Article>} */
  const articles = new Map(readLines(o.from, 'articles.jsonl').map(a => [a.path, a]));
  /** @type {Map<string, string>} */
  const names = new Map(/** @type {Array<[string, string]>} */ (
    JSON.parse(fs.readFileSync(path.join(o.from, 'names.json'), 'utf8'))));
  const pathOf = (/** @type {string} */ title) => { const p = title.replace(/ /g, '_'), q = articles.has(p)
    ? p : names.get(p) || ''; return articles.has(q) ? q : ''; };
  const page = o.zim.article(o.list || LIST);
  if (!page) throw Error('the ZIM file has no article "' + (o.list || LIST) + '"');
  const tree = listed(page.html);

  // ---- each name, once. The same tradition can be named in several places of the list: the first is its
  // home, and the others lead there
  /** @type {Map<string, Named>} */ const byArt = new Map();
  /** @type {Map<string, Named>} */ const byName = new Map();
  /** @type {Set<string>} */ const ids = new Set();
  /** @type {Array<{ from: string, to: string, kind: string, n?: number }>} */ const joins = [];
  let count = 0, without = 0;
  const RELIGIOUS =
    /religio|spiritual|sect\b|denominat|theolog|\bchurch|worship|scripture|deit|doctrine|\bfaith|Buddh|Hindu|Islam|Christian|Jewish|Judai|shaman|pagan|philosoph|mystic|occult|esoteric/i;
  const settle = (/** @type {Named} */ n, /** @type {Named | null} */ up) => {
    let art = n.art ? pathOf(n.art) : '';
    if (!art) {
      // (a name with no link is only taken for the article of that name when that article is about such a
      // thing)
      const p = pathOf(n.name), a = p ? articles.get(p) : null;
      if (a && RELIGIOUS.test(a.lead)) art = p;
    }
    n.art = art;
    const key = low(n.name), told = art ? byArt.get(art) : undefined,
      was = told && low(told.name) === key ? told : byName.get(key);
    if (was && was !== up && !n.group) n.again = was;
    else {
      if (art && !byArt.has(art)) byArt.set(art, n);
      if (!byName.has(key)) byName.set(key, n);
    }
    let id = 't:' + n.name.replace(/[#~]/g, ' ').slice(0, 90);
    for (let i = 2; ids.has(id); ++i) id = id.replace(/~\d+$/, '') + '~' + i;
    ids.add(id);
    n.id = id;
    if (!n.group) {
      ++count;
      if (!art) ++without;
    }
    for (const k of n.kids) settle(k, n);
  };
  for (const n of tree) settle(n, null);
  // (the homes are known when all have been seen: a heading is one before a name in a list is)
  /** @type {Map<Named, number>} */ const depths = new Map();
  const depth = (/** @type {Named} */ n) => /** @type {number} */ (depths.get(n));
  const deep = (/** @type {Named[]} */ l, /** @type {number} */ d) =>
    { for (const n of l) { depths.set(n, d); deep(n.kids, d + 1); } };
  deep(tree, 0);

  // ---- what each word for a tradition leads to
  /** @type {Array<[RegExp, Named]>} */ const called = [];
  for (const [words, to] of CALLED) {
    const n = to.map(t => byName.get(low(t))).find(Boolean);
    if (n) called.push([new RegExp(`(?<![\\w-])(${words})(?![\\w])`), n]);
  }
  /** @type {Map<string, Named>} */ const OWN = new Map();
  for (const [key, n] of byName) if (key.length > 4 &&
    !/^(other|syncretic|black|white|early|mainland)/.test(key) && (n.kids.length || n.art) &&
    depth(n) > 0 && (!n.group || TRADITION.test(n.name))) OWN.set(n.name, n);
  const own = [...OWN.keys()].sort((a, b) => b.length - a.length), OWNS = own.length
    ? new RegExp(`(?<![\\w-])(${own.map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\w-])`) : /$^/;
  /** the traditions some words are about, the first named first; of two in one line of descent, the nearer
   * @param {string} s */
  const about1 = s => {
    /** @type {Array<{ at: number, n: Named }>} */ const l = [];
    const m = OWNS.exec(s), owned = m && OWN.get(m[1] ?? '');
    if (m && owned) l.push({ at: m.index, n: owned });
    for (const [rx, n] of called) {
      const q = rx.exec(s);
      if (q && (HOLY.test(s) || !PEOPLE.test(q[0]))) l.push({ at: q.index, n });
    }
    l.sort((a, b) => a.at - b.at || depth(b.n) - depth(a.n));
    return [...new Set(l.map(q => q.n))];
  };

  // ---- the articles that are of a tradition and are not one
  let things = 0;
  for (const a of articles.values()) {
    if (byArt.has(a.path) ||
      /^(List|Index|Outline|Timeline|History|Religion in|Islam in|Christianity in) /i.test(
      a.title + ' ')) continue;
    const s = firstSentence(a.lead), is = /\b(?:is|was|are|were|refers to|denotes)\b/.exec(s);
    if (!is) continue;
    const says = s.slice(is.index).slice(0, 240), head = HEAD.exec(says)?.[0] ?? '', m = SORT.exec(head),
      early = says.slice(0, m ? m.index : 0);
    if (!m || !m.groups || m.index > 150 || FICTION.test(says.slice(0, 160)) ||
      /\b(academic|historian|scientist|mathematician|language|dynasty|king|emperor|province|town)\b/i.test(
      early)) continue;
    const sort = /** @type {string} */ (Object.keys(m.groups)
      .find(k => /** @type {Record<string, string>} */ (m.groups)[k])), of = about1(says);
    const found = of.length ? of : sort === 'belief' || sort === 'place' ? about1(a.lead.slice(0, 420)) : [];
    const [first, ...others] = found;
    if (!first || BRANCH.test(early)) continue;
    if (/^(poet|scholar|philosopher|judge|founder|minister|letter|manuscript|book|poem|power|state|season|term|title|law|figure|hero|giant|season|tomb)$/i.test(m[0]) && !of.length) continue;
    const l = first.has.get(sort);
    if (l) l.push(a);
    else first.has.set(sort, [a]);
    ++things;
    for (const n of others.slice(0, 3)) joins.push(
      { from: 'f:' + a.path + '.md', to: n.id, kind: 'also of' });
  }

  // ---- the tree of things. A tradition with things of its own has the same plan as every other: its
  // branches large, and what it holds in a row
  const cut = (/** @type {string} */ s, n = 150) => s.length <= n ? s
    : s.slice(0, n).replace(/\s+\S*$/, '') + '\u2026';
  const leaf = (/** @type {Article} */ a, /** @type {string} */ like, /** @type {string} */ kind,
    name = a.title) =>
    /** @type {Thing} */ ({ id: 'f:' + a.path + '.md', name, kind, like, size: a.words, words: true,
    note: cut(plainly(firstSentence(a.lead))) });
  /** ids of the names that have no article: what is read is what the list says of them @type {Map<string, {
   * n: Named, way: string[] }>} */ const bare = new Map();
  let turn = 0;
  /** @param {Named} n @param {string[]} way @returns {Thing} */
  const thing = (n, way) => {
    const a = n.art && !n.again && byArt.get(n.art) === n ? articles.get(n.art) : null,
      here = [...way, n.name];
    const kids = n.kids.map(k => thing(k, here)),
      told = a ? { ...leaf(a, 'tradition', 'article', 'About ' + n.name), aside: true } : null;
    const kind = way.length < 1 ? 'grouping' : n.group && !n.art ? 'group' : 'tradition';
    if (n.again) {
      const same = { from: n.id, to: n.again.id, kind: 'same as' };
      joins.push(same);
      if (!kids.length) {
        const id = 'f:also/' + (++turn) + ' ' + n.name.replace(/[/#]/g, ' ') + '.md';
        bare.set(id, { n, way });
        same.from = id;
        return { id, name: n.name, kind: 'tradition', like: 'tradition', size: 60, words: true,
          note: 'Named here too. Its place is under ' + (whereOf.get(n.again) || []).slice(-1).join('') };
      }
    }
    if (!kids.length && !n.has.size) {
      if (a) {
        const t = leaf(a, 'tradition', 'tradition', n.name);
        if (low(a.title) !== low(n.name)) t.note = `Told in the article \u201c${a.title}\u201d. ` + t.note;
        at.set(n, t.id);
        return t;
      }
      const id = 'f:named/' + (++turn) + ' ' + n.name.replace(/[/#]/g, ' ') + '.md';
      bare.set(id, { n, way });
      at.set(n, id);
      return { id, name: n.name, kind: 'tradition', like: 'tradition', size: 60, words: true,
        note: 'Named in the list, with no article in this selection' };
    }
    at.set(n, n.id);
    if (!n.has.size) return { id: n.id, name: n.name, kind, like: 'tradition', kids: told ? [told, ...kids]
      : kids };
    /** @type {Thing[]} */ const parts = [];
    if (told) parts.push(told);
    if (kids.length) parts.push({ id: 'k:' + n.id + '/tradition', name: n.group && way.length < 2
      ? 'Traditions' : 'Branches', kind: 'part', like: 'tradition', main: true, kids });
    for (const q of LIKES) {
      const l = n.has.get(q.id);
      if (l) parts.push({ id: 'k:' + n.id + '/' + q.id, name: q.name, kind: 'part', like: q.id,
        kids: l.map(b => leaf(b, q.id, q.id)) });
    }
    return { id: n.id, name: n.name, kind, like: 'tradition', planned: true, kids: parts };
  };
  /** @type {Map<Named, string[]>} */ const whereOf = new Map();
  /** @type {Map<Named, string>} */ const at = new Map();
  const wheres = (/** @type {Named[]} */ l, /** @type {string[]} */ way) =>
    { for (const n of l) { whereOf.set(n, way); wheres(n.kids, [...way, n.name]); } };
  wheres(tree, []);
  const top = tree.map(n => thing(n, []));
  const real = (/** @type {string} */ id) => { for (const [n, q] of at) if (n.id === id) return q; return id;
    };
  /** @type {Map<string, string>} */ const moved = new Map();
  for (const j of joins) for (const k of /** @type {const} */ (['from', 'to'])) if (j[k].startsWith('t:')) {
    const to = moved.get(j[k]) ?? real(j[k]);
    moved.set(j[k], to);
    j[k] = to;
  }

  const ABOUT = 'f:About this map.md',
    taken = `${about.title || about.name} (${about.name}, ${about.date}), an offline copy of ${about.source || 'Wikipedia'}`;
  const credit = `Text from Wikipedia, CC BY-SA 4.0. ${about.name}, ${about.date}`;
  top.push({ id: ABOUT, name: 'About this map', kind: 'note', like: 'text', size: 900, words: true, aside: true,
    note: 'Where the grouping is from, what a size means, and the licence' });
  const guide = () => `# About this map

${count.toLocaleString('en')} names of religions and spiritual traditions, and ${things.toLocaleString('en')} texts, people, places, festivals, beliefs and practices.

## Where the grouping is from

What is under what is taken from one article, [${LIST}](${LIST.replace(/ /g, '_')}.md), as it stands there. The map puts no tradition under another. Where that article is
disputed, so is this map. A tradition that is named in several places of the list has its home in the first, and says so in the others.

What belongs to a tradition besides its branches is told from the first sentence of its article: the first word in it that says what the thing is, and the first tradition it names. That
sentence is shown as the note of the thing. A thing that is of several traditions is in one place and is joined to the others.

## What a size means

The size of a thing is how many words its Wikipedia article has. It is not how many people follow it, how old it is, or what it is worth. Wikipedia in English writes far
more of some traditions than of others, and the map shows that. Small ones are drawn larger than their share, so that they can be found.

## What is missing

This copy has ${articles.size.toLocaleString('en')} articles. ${without.toLocaleString('en')} of the traditions in the list have none here. They have a place and a name all the same, and say that no article was found.

## Source and licence

${taken}. The text is by the authors of Wikipedia and is under the [Creative Commons Attribution-ShareAlike 4.0 licence](https://creativecommons.org/licenses/by-sa/4.0/). The authors of an article are
in its history at Wikipedia. Its words are as they were, without pictures, notes and boxes of links.`;

  /** where a title leads from inside an article: to a thing on this map, or nowhere @param {string} t */
  const link = t => { const p = pathOf(t);
    return p && here.has('f:' + p + '.md') ? encodeURI(p).replace(/[()#?]/g, encodeURIComponent) + '.md'
    : ''; };
  /** @type {Set<string>} */ const here = new Set();
  const gather = (/** @type {Thing} */ t) => { here.add(t.id); (t.kids || []).forEach(gather); };
  top.forEach(gather);
  // (an article's first links to other things on the map are its connections)
  for (const a of articles.values()) {
    const id = 'f:' + a.path + '.md';
    if (here.has(id)) for (const p of a.links) if (here.has('f:' + p + '.md')) joins.push(
      { from: id, to: 'f:' + p + '.md', kind: 'mentions' });
  }

  const index = indexTree({
    title: 'Religions and spiritual traditions', note: `${count.toLocaleString('en')} traditions`,
      unit: 'words', credit, likes: LIKES, things: top, ordered: true, joins,
    read(id) {
      if (id === ABOUT) return { text: guide(), end: 'md' };
      const none = bare.get(id);
      if (none) return { text: nothing(none.n, none.way), end: 'md' };
      const a = o.zim.article(id.slice(2, -3));
      return a && { text: `${markdown(parse(a.html), link)}\n\n---\n\n*From the Wikipedia article \u201c${a.title}\u201d, ${about.date}. Its authors are in the history of that article. CC BY-SA 4.0.*`, end: 'md' };
    },
  });
  /** @param {Named} n @param {string[]} way */
  const nothing = (n, way) => {
    const home = n.again, a = home && home.art ? articles.get(home.art) : null,
      under = home ? whereOf.get(home) || [] : [];
    const said = home
      ? `It is named here as well. Its own place is under ${under.join(', ')}.${a ? ` [${a.title}](${encodeURI(a.path)}.md)` : ''}` : 'This selection of Wikipedia has no article about it. That says something of the selection, and nothing of the tradition.';
    return `# ${n.name}\n\nIn the list under ${way.join(', ')}.\n\n${said}\n\n---\n\n*From the Wikipedia article \u201c${LIST}\u201d, ${about.date}. CC BY-SA 4.0.*`;
  };
  return Object.assign(index, { counts: { traditions: count, without, things, joins: index.links.count } });
}
