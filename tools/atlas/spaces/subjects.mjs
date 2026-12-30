// WHAT AN EVENT IS ABOUT (docs/ZUI-SPACES.md): the columns of a table of history, as in the printed ones. An
// article says what it is of in its first sentence ("was a French politician and writer"), and the first of
// those words counts. What the event itself says goes before that, when it says it plainly: a singer who is
// elected is in the column of states that year. MIT

/** @typedef {'sky' | 'life' | 'states' | 'belief' | 'arts' | 'science' | 'living'} Subject */
/** The subjects, in the order of the columns. since: the year a subject begins to be one, so that deep time has
 * the few it needs. early: before that, which subject has what would be in it
 * @type {Array<{ id: Subject, name: string, color: string, since: number }>} */
export const SUBJECTS = [
  { id: 'sky', name: 'Earth and sky', color: '#86bf98', since: -14e9 },
  { id: 'life', name: 'Life', color: '#b9c768', since: -4.2e9 },
  { id: 'states', name: 'States and war', color: '#7fa6d6', since: -3500 },
  { id: 'belief', name: 'Belief and thought', color: '#b59dcf', since: -3500 },
  { id: 'arts', name: 'Arts', color: '#d98fa5', since: -50000 },
  { id: 'science', name: 'Science', color: '#79c3c4', since: -3.4e6 },
  { id: 'living', name: 'Places and sport', color: '#cdb565', since: -12000 },
];

const words = (/** @type {string} */ s) => new RegExp('\\b(?:' + s.replace(/\s+/g, '|').replace(/_/g, ' ') + ')\\b', 'gi');
/** the words by which each is known. `_` is a space, and `\w*` any ending @type {Record<Subject, RegExp>} */
const SAYS = {
  sky: words(`earthquake\\w* volcan\\w* erupt\\w* tsunami hurricane cyclone typhoon tornado\\w* flood\\w* drought avalanche
    landslide supercontinent glaci\\w* ice_age asteroid\\w* comet\\w* meteor(?:ite|oid)?s? galax\\w* nebula\\w* supernova\\w*
    planets? moons? exoplanet\\w* constellation geolog\\w* epoch climate_change glacier wildfire\\w* storms? eclipse universe
    big_bang mineral\\w* solar_system sea_levels?`),
  life: words(`species genus fossil\\w* extinct\\w* dinosaur\\w* mammal\\w* bird\\w* reptile\\w* amphibian\\w* insect\\w*
    fish plants? trees? forest\\w* animal\\w* bacteri\\w* evolution\\w* evolved hominin\\w* hominid\\w* primate\\w* breed\\w*
    disease\\w* epidemic\\w* pandemic\\w* virus\\w* plague outbreak\\w* infection\\w* vaccin\\w* famine syndrome cancer
    hospital\\w* medical medicine surgeon\\w* physician\\w* surgery`),
  states: words(`politic\\w* politician\\w* president\\w* king queen emperor empress prince\\w* duke\\w* monarch\\w* statesman
    ruler\\w* sultan shah caliph\\w* pharaoh\\w* tsar minister\\w* parliament\\w* senat\\w* congress\\w* governor\\w* mayor
    election\\w* elected electoral government\\w* constitution\\w* republic\\w* kingdom\\w* empire\\w* dynast\\w* treat[yi]\\w*
    war wars warfare battle\\w* siege army armies navy naval military militar\\w* troops soldier\\w* general admiral
    commander\\w* officer invasion\\w* invaded revolution\\w* rebel\\w* revolt\\w* coup massacre\\w* genocide independence
    colon[yi]\\w* party vote\\w* voted referendum law lawyer\\w* judge\\w* court legislation diplomat\\w* activist\\w*
    protest\\w* assassinat\\w* terroris\\w* convicted murder\\w* prison\\w* criminal\\w* sanctions civil_rights nato
    united_nations european_union police crown throne reign\\w* lawman crusade\\w* squadron\\w* battalion\\w* brigade\\w* lord noble(?:man|men) bomb\\w* annex\\w* refugee\\w*
    habsburg\\w* aircraft_carrier\\w* fighter_aircraft airstrike\\w* combat occupation ceded conquer\\w* captured armed_forces air_force regiment surrender\\w*`),
  belief: words(`relig\\w* church\\w* pope papal bishop\\w* archbishop\\w* saint\\w* priest\\w* monk\\w* monaster\\w* abbey
    theolog\\w* christian\\w* catholic\\w* protestant\\w* orthodox islam\\w* muslim\\w* mosque\\w* jewish judaism synagogue
    rabbi buddhis\\w* hindu\\w* temple\\w* sikh\\w* prophet\\w* missionar\\w* cardinal deity god goddess bible quran
    philosoph\\w* mytholog\\w* cathedral\\w* crucifi\\w* baptis\\w* canoni\\w* heresy jesuit\\w* scripture\\w* sect
    pilgrim\\w* gospel\\w* apostle\\w* ideolog\\w* festival_of holiday\\w*`),
  arts: words(`film\\w* actor\\w* actress\\w* movie\\w* cinema\\w* director\\w* singer\\w* songwriter\\w* music\\w* album\\w*
    song\\w* band composer\\w* opera\\w* symphon\\w* orchestra\\w* rapper\\w* guitarist pianist novel\\w* writer\\w* author\\w*
    poet\\w* poem\\w* playwright\\w* book\\w* rock_band pottery figurine\\w* cave_painting\\w* megalith\\w* dolmen\\w* literature literary painter\\w* painting\\w* sculpt\\w* artist\\w* art arts
    museum\\w* galler\\w* theat\\w* broadway ballet dancer\\w* danc\\w* television tv sitcom\\w* tv_series episode\\w* comedian\\w*
    comic\\w* manga anime cartoon\\w* photograph\\w* architect\\w* fashion video_game\\w* shooter_game downloadable_content gameplay science_fiction fictional
    character\\w* magazine\\w* radio journalist\\w* broadcast\\w* grammy\\w* oscar\\w*
    academy_award\\w* emmy\\w* billboard premiere\\w* soundtrack concert\\w* screenwriter\\w* presenter\\w*
    media_personality entertainer\\w* record_label`),
  science: words(`scien\\w* physic(?:s|ist\\w*) chemi\\w* biolog\\w* mathemati\\w* astronom\\w* engineer\\w* invent\\w* patent\\w*
    technolog\\w* comput\\w* software internet website\\w* operating_system programming spacecraft satellite\\w* rocket\\w*
    nasa space_\\w+ astronaut\\w* cosmonaut\\w* orbit\\w* apollo aircraft airplane\\w* helicopter\\w* locomotive\\w* engine
    telescope\\w* laborator\\w* nuclear_\\w+ reactor\\w* element theorem theory research\\w* universit\\w* college\\w* school\\w*
    psycholog\\w* econom(?:ist\\w*|ics) historian\\w* linguist\\w* archaeolog\\w* anthropolog\\w* discover\\w* genome dna
    smartphone\\w* iphone microsoft google apple app electr\\w* missile\\w* rifle stone_tools man-made_structure bronze_age iron_age smelting metallurgy calendar language\\w*
    explorer\\w* navigator expedition\\w* social_media platform`),
  living: words(`football\\w* soccer basketball baseball cricket\\w* tennis golf\\w* hockey rugby boxer boxing wrestl\\w* wwe
    athlet\\w* olympi\\w* championship\\w* cup league club team player\\w* coach season tournament\\w* match racing driver
    formula_one swimmer gymnast\\w* cyclist chess compan(?:y|ies) corporation\\w* business\\w* entrepreneur\\w* bank\\w*
    brand retail\\w* store\\w* restaurant\\w* factory manufactur\\w* industr\\w* trade econom(?:y|ic) stock airline\\w*
    airport\\w* railway\\w* railroad\\w* station bridge\\w* road\\w* city cities town\\w* village\\w* district county
    municipalit\\w* capital suburb population building\\w* tower skyscraper\\w* stadium\\w* hotel\\w* park agricultur\\w*
    farm\\w* domesticat\\w* settle\\w* harvest\\w* island\\w* mountain\\w* river\\w* lake\\w* ocean sea desert region food drink dish beer wine socialite billionaire chef`),
};
const IDS = SUBJECTS.map(s => s.id);

/** what an article is of: by the first word that tells, in what it says it is @param {{ lead?: string }} a an article
 * @returns {Subject | ''} */
export function ofArticle(a) {
  const lead = String(a.lead || '').slice(0, 900), is = /\b(?:is|was|are|were|refers? to)\b(?! (?:born|also known))/.exec(lead),
    said = lead.slice(is ? is.index : 0, (is ? is.index : 0) + 260);
  /** @type {Subject | ''} */ let best = '';
  let at = Infinity;
  for (const id of IDS) {
    SAYS[id].lastIndex = 0;
    const m = SAYS[id].exec(said);
    if (m && m.index < at) { at = m.index; best = id; }
  }
  if (best) return best;
  const n = count(lead);
  /** @type {Subject | ''} */
  let found = '';
  for (const id of IDS) if (n[id] > (found ? n[found] : 0)) found = id;
  return found;
}
/** @param {string} s @returns {Record<Subject, number>} */
function count(s) {
  const has = (/** @type {Subject} */ id) => (s.match(SAYS[id]) || []).length;
  return { sky: has('sky'), life: has('life'), states: has('states'), belief: has('belief'), arts: has('arts'), science: has('science'), living: has('living') };
}

/** what was there first of what a subject came from: before there were states there were settlements, and before those, tools
 * @type {Partial<Record<Subject, Subject>>} */
const BEFORE = { states: 'living', living: 'science', belief: 'arts', arts: 'science', science: 'life', life: 'sky' };
const since = new Map(SUBJECTS.map(s => [s.id, s.since]));

/** What an event is about: one of the subjects there are at its time
 * @param {{ kind: string, text: string, from: number }} m @param {Subject | ''} article what its article is of
 * @returns {Subject} */
export function subjectOf(m, article) {
  let id = plain(m, article);
  for (let was = BEFORE[id]; was && m.from < /** @type {number} */ (since.get(id)); was = BEFORE[id]) id = was;
  return id;
}
/** @param {{ kind: string, text: string, from: number }} m @param {Subject | ''} article what its article is of
 * @returns {Subject} */
function plain(m, article) {
  const life = m.kind === 'born' || m.kind === 'died';
  if (life) return article || 'living';
  const colon = m.text.indexOf(': '), n = count(colon > 0 && colon < 60 ? m.text.slice(colon + 2) : m.text);
  if (m.kind === 'earth' || m.from < -4e6) return n.life > n.sky || article === 'life' ? 'life' : 'sky';
  const top = IDS.reduce((x, id) => n[id] > n[x] ? id : x, article || 'living');
  // (one word can be there by chance: an article's own subject gives way to two. A place has something of every subject happen in it, and gives way to one)
  return n[top] >= (article ? (n[article] || 0) + (article === 'living' ? 1 : 2) : 1) ? top : article || 'living';
}
