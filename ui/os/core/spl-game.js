// S88Game: a game said in SPL (ui/docs/spl-games.md, docs/STOATS.md). A block of facts, one a line, and no screen:
//
//   game "NAME"
//     about "WHAT IT IS"
//     actor maud plays KICK            who walks, and what they sound
//     tile soft "o" strength 45        a thing on a path, the mark that writes it, and what is known of it
//     tile burrow "|"
//     when anyone meets soft strike    what happens when a walker gets to one: strike, or go home
//     when anyone meets burrow go home
//     level four "FOUR ON FLOOR"       a place to play, up to the next level
//       set tempo 122                  what it is set to: the game reads its own
//       maud "x...x...x...x..."        a path, a mark a pace. x3 is three in one pace, x?50 is there half the time
//       start maud "x...x.......x..."  what is on it when a person arrives (without it, the path as it is)
//   end
//
// Everybody walks one pace at a time, and all start together. Nothing here knows the time: whoever has a clock says which
// pace it is, and `meet` says who strikes what. The same pace always gives the same answer. No drawing.
'use strict';
(function () {
  /** @typedef {{ tile: string, count: number, chance: number }} Cell */
  /** @typedef {{ name: string, mark: string, set: Record<string, any> }} Tile */
  /** @typedef {{ id: string, name: string, set: Record<string, any>, goal: Record<string, string>, start: Record<string, string> }} Level */
  /** @typedef {{ name: string, about: string, actors: { id: string, plays: string }[], tiles: Tile[], rules: { who: string, meets: string, does: string }[], levels: Level[] }} Game */
  const DOES = ['strike', 'go home'], MOST = { paces: 256, levels: 64, actors: 16, tiles: 16 };
  const WORDS = ['about', 'actor', 'plays', 'tile', 'when', 'anyone', 'meets', 'strike', 'go home', 'level', 'set', 'start'];
  /** @param {number} line @param {string} m */
  const bad = (line, m) => { const e = /** @type {Error & { line: number }} */ (new Error(m)); e.line = line; return e; };
  const LEX = /\s*(?:#.*|"([^"]*)"|(-?\d+(?:\.\d+)?)(?![\w.])|([A-Za-z_]\w*)|(\S))/y;
  /** @param {string} s @returns {{ t: 'str' | 'num' | 'id' | 'op', v: any }[]} */
  function words(s) {
    const out = []; LEX.lastIndex = 0;
    for (let m; LEX.lastIndex < s.length && (m = LEX.exec(s));) {
      if (m[1] != null) out.push({ t: /** @type {const} */ ('str'), v: m[1] });
      else if (m[2] != null) out.push({ t: /** @type {const} */ ('num'), v: +m[2] });
      else if (m[3] != null) out.push({ t: /** @type {const} */ ('id'), v: m[3] });
      else if (m[4] != null) out.push({ t: /** @type {const} */ ('op'), v: m[4] });
    }
    return out;
  }

  /** a path as its paces: null where there is nothing @param {Pick<Game, 'tiles'>} game @param {string} row @param {number} [line] @returns {(Cell | null)[]} */
  function row(game, row, line = 0) {
    const out = /** @type {(Cell | null)[]} */ ([]), text = String(row).replace(/\s+/g, '');
    for (let i = 0; i < text.length;) {
      const mark = text[i++];
      if (mark === '.') { out.push(null); continue; }
      const tile = game.tiles.find(t => t.mark === mark);
      if (!tile) throw bad(line, `Nothing in this game is written ${mark}. Use ${game.tiles.map(t => t.mark).join(' ')} or a full stop for nothing.`);
      const count = /^\d+/.exec(text.slice(i))?.[0] ?? '1'; if (count !== '1' || text[i] === '1') i += count.length;
      let chance = 100;
      if (text[i] === '?') { const n = /^\d+/.exec(text.slice(++i))?.[0]; chance = n ? +n : 50; i += n?.length ?? 0; }
      if (+count < 1 || +count > 8) throw bad(line, 'From 1 to 8 of a thing fit in one pace.');
      if (chance > 100) throw bad(line, 'A chance is from 0 to 100.');
      out.push({ tile: tile.name, count: +count, chance });
    }
    if (out.length > MOST.paces) throw bad(line, `A path has ${MOST.paces} paces at most.`);
    return out;
  }
  /** the paces as written @param {Pick<Game, 'tiles'>} game @param {(Cell | null)[]} cells */
  const text = (game, cells) => cells.map(c => !c ? '.' : (game.tiles.find(t => t.name === c.tile)?.mark ?? '.')
    + (c.count > 1 ? c.count : '') + (c.chance < 100 ? '?' + (c.chance === 50 ? '' : c.chance) : '')).join('');

  /** the lines of a game block @param {string} name @param {{ line: number, text: string }[]} lines @param {number} at @returns {Game} */
  function read(name, lines, at) {
    const game = /** @type {Game} */ ({ name, about: '', actors: [], tiles: [], rules: [], levels: [] });
    let level = /** @type {Level | null} */ (null);
    for (const { line, text: s } of lines) {
      const w = words(s); if (!w.length) continue;
      const [a, b, c, ...rest] = w, more = (/** @type {any[]} */ r) => { if (r.length) throw bad(line, `Nothing more is wanted after ${w[w.length - r.length - 1].v}.`); };
      if (a.t !== 'id') throw bad(line, 'A line of a game starts with a word: actor, tile, when, level, set, start or the name of an actor.');
      const row1 = (/** @type {any} */ who, /** @type {any} */ r) => {
        if (!level) throw bad(line, `Start a level before the path of ${who?.v}.`);
        if (!game.actors.some(q => q.id === who?.v)) throw bad(line, `No actor is called ${who?.v}. Add: actor ${who?.v} plays KICK`);
        if (r?.t !== 'str') throw bad(line, `Write the path of ${who.v} in quotation marks: "x...x..."`);
        row(game, r.v, line); return r.v.replace(/\s+/g, '');
      };
      if (a.v === 'about') { if (b?.t !== 'str') throw bad(line, 'Write what the game is in quotation marks.'); game.about = b.v; more(w.slice(2)); }
      else if (a.v === 'actor') {
        if (b?.t !== 'id' || c?.v !== 'plays' || !rest[0]) throw bad(line, 'Write an actor as: actor NAME plays KICK');
        if (WORDS.includes(b.v)) throw bad(line, `${b.v} is a word of the game itself. Pick another name.`);
        if (game.actors.some(q => q.id === b.v)) throw bad(line, `Two actors are called ${b.v}.`);
        game.actors.push({ id: b.v, plays: String(rest[0].v) }); more(rest.slice(1));
      } else if (a.v === 'tile') {
        if (b?.t !== 'id' || c?.t !== 'str' || !/^[^\s.?\d]$/.test(c.v)) throw bad(line, 'Write a tile as: tile NAME "x", with one sign that is not a digit, a full stop or a question mark.');
        if (game.tiles.some(q => q.name === b.v || q.mark === c.v)) throw bad(line, `There is a tile ${b.v} or a tile written ${c.v} already.`);
        const set = /** @type {Record<string, any>} */ ({});
        for (let i = 0; i < rest.length; i += 2) { if (rest[i].t !== 'id' || !rest[i + 1]) throw bad(line, 'After the sign come pairs: a word and its value.'); set[rest[i].v] = rest[i + 1].v; }
        game.tiles.push({ name: b.v, mark: c.v, set });
      } else if (a.v === 'when') {
        const does = rest.slice(1).map(q => q.v).join(' ');
        if (b?.t !== 'id' || c?.v !== 'meets' || rest[0]?.t !== 'id' || !DOES.includes(does)) throw bad(line, `Write a rule as: when anyone meets TILE ${DOES.join(', or ')}`);
        if (b.v !== 'anyone' && !game.actors.some(q => q.id === b.v)) throw bad(line, `No actor is called ${b.v}.`);
        if (!game.tiles.some(q => q.name === rest[0].v)) throw bad(line, `No tile is called ${rest[0].v}.`);
        game.rules.push({ who: b.v, meets: rest[0].v, does });
      } else if (a.v === 'level') {
        if (b?.t !== 'id') throw bad(line, 'Write a level as: level NAME "WHAT IT IS CALLED"');
        if (c && c.t !== 'str') throw bad(line, 'Put what the level is called in quotation marks.');
        if (game.levels.some(q => q.id === b.v)) throw bad(line, `Two levels are called ${b.v}.`);
        level = { id: b.v, name: c?.v ?? b.v, set: {}, goal: {}, start: {} }; game.levels.push(level); more(rest);
      } else if (a.v === 'set') {
        if (!level) throw bad(line, 'Start a level before you set anything in it.');
        if (b?.t !== 'id' || !c) throw bad(line, 'Write a setting as: set NAME VALUE');
        level.set[b.v] = c.v; more(rest);
      } else if (a.v === 'start') { const r = row1(b, c); /** @type {Level} */ (level).start[b.v] = r; more(rest); }
      else { const r = row1(a, b); /** @type {Level} */ (level).goal[a.v] = r; more(w.slice(2)); }
    }
    for (const k of /** @type {const} */ (['levels', 'actors', 'tiles'])) if (game[k].length > MOST[k]) throw bad(at, `A game has ${MOST[k]} ${k} at most.`);
    if (!game.levels.length) throw bad(at, 'A game wants at least one level.');
    return game;
  }
  /** the first game block of a script @param {string} src */
  function from(src) {
    const ls = String(src).split('\n'), i = ls.findIndex(l => /^\s*game\s+\S/.test(l)), n = ls.findIndex((l, k) => k > i && /^\s*end\s*(#.*)?$/.test(l));
    if (i < 0 || n < 0) throw bad(i + 1, 'Start with game "NAME" and finish with end.');
    const head = words(ls[i])[1];
    return read(String(head.v), ls.slice(i + 1, n).map((t, k) => ({ line: i + 2 + k, text: t })), i + 1);
  }

  /** a level to walk in: each actor's path, and how far it is before they are home. rows: the paths by actor (or by any id, with
   *  the actor in `who`) @param {Game} game @param {{ id: string, who?: string, cells: (Cell | null)[] }[]} rows */
  function world(game, rows) {
    const tiles = new Map(game.tiles.map(t => [t.name, t]));
    /** @param {string} who @param {string} meets */
    const rule = (who, meets) => game.rules.find(r => r.meets === meets && r.who === who) ?? game.rules.find(r => r.meets === meets && r.who === 'anyone');
    return { tiles, walkers: rows.map(r => {
      const who = r.who ?? r.id, does = r.cells.map(c => (c && rule(who, c.tile)?.does) || '');
      const home = does.indexOf('go home'); // (a path with no way home ends where it ends, and they start again)
      return { id: r.id, who, cells: r.cells, does, len: Math.max(1, home < 0 ? r.cells.length : home) };
    }) };
  }
  // (a number from 0 to 1 that is always the same for the same place: only for a game that brings no dice of its own)
  const chanceOf = (/** @type {number} */ a, /** @type {number} */ b) => { let h = Math.imul(a + 1, 0x9E3779B1) ^ Math.imul(b + 7, 0x85EBCA77); h = Math.imul(h ^ h >>> 15, 0xC2B2AE3D); return ((h ^ h >>> 13) >>> 0) / 4294967296; };
  /** who meets what at one pace, counted from when they set out, and what comes of it
   *  @param {ReturnType<typeof world>} w @param {number} pace
   *  @param {(walker: any, at: number, lap: number, cell: Cell) => boolean} [dice] is a thing there by chance there this time? */
  function meet(w, pace, dice = (q, at, lap, cell) => chanceOf(w.walkers.indexOf(q) * 257 + at, lap) * 100 < cell.chance) {
    const out = [];
    for (const q of w.walkers) {
      const at = ((pace % q.len) + q.len) % q.len, cell = q.cells[at]; if (!cell || !q.does[at]) continue;
      const lap = Math.floor(pace / q.len);
      out.push({ id: q.id, who: q.who, at, lap, pace, tile: cell.tile, does: q.does[at], count: cell.count, there: cell.chance >= 100 || dice(q, at, lap, cell) });
    }
    return out;
  }

  window.S88Game = { read, from, row, text, world, meet, WORDS, DOES };
  // SPL's block: game NAME ... end. It goes to the game that plays it, as a command (ui/spl/libraries/games.spl)
  if (window.S88Spl && window.S88Spl.block) window.S88Spl.block('game', {
    vocabulary: () => ({ names: [], funcs: [], words: WORDS.concat('end') }),
    read: (/** @type {any[]} */ head, /** @type {{ line: number, text: string }[]} */ lines, /** @type {number} */ line, /** @type {string} */ src) => {
      if (head.length !== 1 || (head[0].t === 'id' && head[0].v.includes('.'))) throw bad(line, 'Write a game as: game "NAME"');
      read(String(head[0].v), lines, line);
      return { lib: 'games', calls: [['game_build', src]] };
    },
  });
})();
