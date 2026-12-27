// MANY PEOPLE AT THE LIBRARY'S SEARCH, each with a vague idea of what they want (asks.json). They type it on a phone, read down what
// is found for up to three screens, press what would do, and take it in. Where nothing does, they try again with one word of it.
//   node tools/compose/finder.cjs [held] [--log]
'use strict';
const { house, say, SCREEN } = require('./house.cjs'), asks = require('./asks.json');
const which = process.argv.includes('held') ? 'held' : 'open', log = process.argv.includes('--log');
const SCREENS = 3;
const SMALL = new Set(['make', 'that', 'the', 'and', 'with', 'back', 'some', 'like', 'plus']);

(async () => {
  const a = await house(), { library: B, g, hand, C, M } = a, Preview = window.S88LibraryPreview;
  const line = e => [e.shelf, e.family, e.id, e.name, e.says || '', (e.item?.tags || []).join(' ')].join(' | ');
  // (somebody who looks for a command has a song: eight bars, a few notes chosen, and a change to take back)
  const song = await a.A.bandMake('HOUSE', 1);
  const begin = async () => {
    g.openSong(song, 'MINE');
    C.front({ track: 1, section: 0 });
    a.said.length = 0; hand.clear(); a.keys = a.rows = a.looks = 0; g.entered = '';
  };
  /** the rows as the finder draws them: a heading, a few of the group, and the way to all of it */
  const rowsOf = q => {
    const all = B.found(q, { chapters: a.chapters(q) });
    return all.flatMap(({ items }) => { const n = all.length === 1 ? 200 : B.few; return ['', ...items.slice(0, n), ...(items.length > n ? ['all'] : [])]; });
  };
  // (a question of the page: they give a number a little over what stands, or the second of a few)
  let asked = 0;
  window.S88Host.use({ prompt(q, answer) { ++asked; const v = parseFloat(q.value), t = isNaN(v) ? q.text.split('. ').at(-1).split(', ')[1] || 'x' : String(v + 2); a.type(t); a.button('save', () => answer(t)); } });
  let rows = [], picked = null;
  const list = a.list('found', () => rows.length, i => { picked = rows[i]; });
  /** it is put to use, by the first button of its preview. True, or what stands in the way */
  async function take(e) {
    if (e.open) { a.button('start', () => g.enter(e.id)); return true; }
    if (!e.use) return 'no button';
    // (a command that wants a number, and is not given one, has done nothing that was asked for)
    const asks = !!e.src?.value; asked = 0;
    a.button('use', () => {});
    const was = M.song, t = Preview.target(e, M.song.tracks, g.U.t);
    if (await B.use(e, t) === false) return a.said.at(-1) || 'refused';
    if (asks && !asked) return 'nowhere to say how much';
    return e.shelf === 'commands' || M.song !== was || 'nothing changed';
  }
  const out = [];
  for (const { ask, want } of asks[which]) {
    await begin();
    const fits = want.map(w => new RegExp(w, 'i')), does = e => !!e?.shelf && fits.some(r => r.test(line(e)));
    const words = ask.split(' '), again = words.filter(w => !SMALL.has(w)).sort((x, y) => y.length - x.length).slice(0, 2);
    const tries = [ask, ...(words.length > 1 ? again : [])];
    let at = -1, tried = 0, empty = 0;
    for (const q of tries) {
      ++tried;
      a.button('search', () => {}, 195, 110); a.type(q); a.looks++;
      rows = rowsOf(q); list.home();
      if (!rows.length) ++empty;
      at = rows.slice(0, SCREEN * SCREENS).findIndex(does);
      const read = at < 0 ? Math.min(rows.length, SCREEN * SCREENS) : at + 1;
      a.rows += read;
      for (let n = SCREEN; n < read; n += SCREEN) hand.scroll('found', { y: SCREEN * 44 });
      if (at >= 0) break;
    }
    let done = 'not found';
    if (at >= 0) { hand.reach('found', at); hand.press('found', at); done = await take(picked); }
    const w = a.weigh();
    out.push({ ask, at, tried, empty, done, w, name: picked?.name });
    if (log) say(`${done === true ? 'ok ' : '-- '} ${ask}: ${at < 0 ? 'not found' : `row ${at + 1} of try ${tried}, ${picked.shelf} ${picked.name}`}${done === true ? '' : ' (' + done + ')'}`);
  }
  const n = out.length, sum = f => out.reduce((t, x) => t + f(x), 0), row = (t, v) => say(t.padEnd(44) + v);
  say(`${n} vague asks, on a phone, ${which === 'held' ? 'held back until the end' : 'the ones worked with'}`);
  row('found with the first words', sum(x => +(x.at >= 0 && x.tried === 1)));
  row('found on the first screen, first words', sum(x => +(x.at >= 0 && x.tried === 1 && x.at < SCREEN)));
  row('found at all', sum(x => +(x.at >= 0)));
  row('searches that gave nothing', sum(x => x.empty));
  row('taken in', sum(x => +(x.done === true)));
  row('found, and could not be taken in', sum(x => +(x.at >= 0 && x.done !== true)));
  row('refusals', sum(x => +(x.at >= 0 && x.done !== true && x.done !== 'no button')));
  for (const k of ['motions', 'scrolls', 'keys', 'rows', 'seconds']) row(k + ' for each ask', (sum(x => x.w[k]) / n).toFixed(1));
  // (and whoever knows the name of a thing still finds it at once)
  const every = B.shelves.flatMap(s => s.families).flatMap(f => f.items).filter((_, i) => i % 41 === 0);
  const where = every.map(e => { const l = B.found(e.name, {}); return l.flatMap(x => x.items.slice(0, B.few)).findIndex(x => x.name === e.name); });
  row(`of ${every.length} things called by name, in sight`, where.filter(i => i >= 0 && i < SCREEN).length);
  if (log) say('by name: ' + every.filter((_, i) => where[i] < 0 || where[i] >= SCREEN).map(e => e.shelf + ' ' + e.name).join('; '));
  say('not found: ' + (out.filter(x => x.at < 0).map(x => x.ask).join(', ') || 'none'));
  say('found and stuck: ' + (out.filter(x => x.at >= 0 && x.done !== true).map(x => x.ask + ' (' + x.name + ': ' + x.done + ')').join(', ') || 'none'));
  process.exit();
})().catch(e => { say(String(e.stack)); process.exit(1); });
