// What a genre says of its room, its era, its microphones and its players (ui/genre-intel.js): put on a new song before the console
// plans, on no other song, and changed by commands that are one undo step and are said once the song has taken them.
'use strict';
/** @typedef {{ type: string, irId?: string, mix?: number, p?: number[] }} Slot @typedef {{ name?: string, inserts?: Slot[] }} TestBus */
/** @typedef {{ name: string, inserts?: Slot[], mic?: { name: string }, spaceLfo?: object }} TestTrack @typedef {Record<string, string | number | boolean>} Args */
/** @typedef {{ members: number[], place: { ir: string }, room?: string, performer: { ornament?: string, amount?: number }, notation: { font?: string }, canvas: { paper?: string }, vocal: { breath?: number }, performance: { fours?: boolean } }} TestBand */
/** @typedef {{ tracks: TestTrack[], buses: TestBus[], band: TestBand, stage?: object, tuning: { scale: number[] }, mix: { inserts?: Slot[] }, console: { era?: string, name?: string } }} TestSong */
/** @typedef {{ song: TestSong, band: { moreLike(s: TestSong, o: { genre: string, amount: number, seed: number }): TestSong, genres(): { name: string }[] } }} TestModel */
/** @typedef {{ exec(id: string, args: Args): unknown, tipOf(id: string): string }} TestCommands @typedef {{ dispatch(ops: object[], o: { label: string }): boolean, undo(): void }} TestDoc */
/** @typedef {{ bandMake(name: string, seed: number): Promise<TestSong>, replaceSong(s: TestSong, label: string): boolean }} TestApp @typedef {{ say(x: string): void }} TestHost */
/** @typedef {{ (value: unknown, why?: string): void, strictEqual(a: unknown, b: unknown, why?: string): void, notStrictEqual(a: unknown, b: unknown, why?: string): void }} Assert */
/** @typedef {{ run(line: string, push: (k: string, x: unknown) => void): Promise<void> }} TestLine */
/** @param {{ M: TestModel, tick(n: number): Promise<void>, frames(n: number): void, reset(): void }} H @param {Assert} assert */
module.exports = (H, assert) => {
  const win = Object(window), O = Object(win.S88Ops);
  /** @type {Record<string, () => unknown>} */
  const T = {};
  const M = H.M, B = M.band, U = Object(win.S88State.U);
  /** @type {TestCommands} */
  const C = win.S88C;
  /** @type {TestDoc} */
  const Doc = win.S88Doc;
  /** @type {TestApp} */
  const A = win.S88App;
  /** @type {TestHost} */
  const Host = win.S88Host;
  const text = () => JSON.stringify(M.song), copy = (/** @type {TestSong} */ s) => JSON.parse(JSON.stringify(s));
  /** a new song of a genre, on the screen @param {string} name */
  const open = async (name, seed = 7) => { const s = await A.bandMake(name, seed); assert(A.replaceSong(s, 'TEST SONG'), name); await H.tick(10); return M.song; };
  /** what is said while f runs @param {() => unknown} f */
  const saying = async f => {
    /** @type {string[]} */
    const l = [], was = Host.say;
    Host.say = (/** @type {string} */ x) => { l.push(x); };
    try { return { got: await f(), l }; } finally { Host.say = was; }
  };
  const dials = (/** @type {TestBus[] | undefined} */ l) => JSON.stringify((l || []).map(b => (b.inserts || []).map(x => [x.type, x.irId, x.p])));

  T['genre room: a new song is planned with its genre\'s era and microphones, as MASTER would plan it'] = async () => {
    const s = await open('JAZZ'), made = JSON.stringify(s.mix), lead = (s.band.members[3] ?? -1);
    assert.strictEqual(s.console.era, 'LP, 1975');
    assert.strictEqual(s.tracks[lead]?.mic?.name, 'Ribbon');
    await C.exec('mix.era', { value: 'LP, 1975' });
    await H.tick(10);
    assert.strictEqual(JSON.stringify(M.song.mix), made, 'the era it was made with is the era MASTER gives');
    await C.exec('mix.era', { value: 'OFF' });
    await H.tick(10);
    assert.notStrictEqual(JSON.stringify(M.song.mix), made, 'and it is heard');
  };
  T['genre room: intel.era does what MASTER does'] = async () => {
    await open('HOUSE');
    const under = copy(M.song);
    await C.exec('mix.era', { value: 'Cassette' }); await H.tick(10);
    assert.strictEqual(M.song.console.era, 'Cassette');
    const want = text();
    A.replaceSong(under, 'TEST SONG'); await H.tick(10);
    await C.exec('intel.era', { value: 'cassette' }); await H.tick(10);
    assert.strictEqual(text(), want);
  };
  T['genre room: MIX IN changes the band and leaves the room, the era, the stage and the microphones as they were'] = async () => {
    await open('JAZZ');
    const lead = (M.song.band.members[3] ?? -1);
    Doc.dispatch([O.set(['tracks', lead, 'mic'], { name: 'Carbon', near: 2 })], { label: 'MIC' });
    await C.exec('mix.era', { value: 'Shellac, 1930s' }); await H.tick(10);
    const name = M.song.tracks[lead]?.name, stage = JSON.stringify(M.song.stage), era = M.song.console.era;
    assert.strictEqual(era, 'Shellac, 1930s');
    U.band.amount = 50;
    C.exec('band.mixIn', { genre: 'HOUSE' });
    await H.tick(60); H.frames(5); await H.tick(60);
    const t = M.song.tracks.find((/** @type {TestTrack} */ x) => x.name === name);
    assert.strictEqual(JSON.stringify(M.song.stage), stage);
    assert.strictEqual(M.song.console.era, era);
    if (t) assert.strictEqual(t.mic?.name, 'Carbon');
    assert(!M.song.tracks.some((/** @type {TestTrack} */ x) => x.spaceLfo), 'nobody went into orbit');
  };
  T['genre room: a song with no drums takes a genre\'s drums and bass from MIX IN'] = async () => {
    const s = await A.bandMake('GREGORIAN', 7), more = B.moreLike(copy(s), { genre: 'HOUSE', amount: 100, seed: 3 });
    const names = more.tracks.map((/** @type {TestTrack} */ x) => x.name).join();
    assert(/DRUMS/.test(names) && /BASS/.test(names), names);
  };
  T['genre room: taking the console off takes its rooms off'] = async () => {
    const s = await open('JAZZ'), under = dials(win.S88Consoles.before(s).buses);
    assert(/jazz-club/.test(dials(s.buses)));
    assert(!/jazz-club/.test(under), 'the console\'s rooms are still the console\'s');
    await C.exec('mix.consoleOff', {}); await H.tick(10);
    assert.strictEqual(dials(M.song.buses), under);
  };
  T['genre room: a song that no band made takes the words too, and hears that they did'] = async () => {
    /** @type {[string, Args, (s: TestSong) => unknown][]} */
    const l = [
      ['intel.performer', { ornament: 'roll' }, s => s.band.performer.ornament === 'roll'], ['intel.notation', { font: 'petaluma' }, s => s.band.notation.font === 'petaluma'],
      ['intel.canvas', { paper: 'chalk' }, s => s.band.canvas.paper === 'chalk'], ['intel.vocal', { style: 'folk', breath: 20 }, s => s.band.vocal.breath === 20],
      ['intel.performance', { fours: true }, s => s.band.performance.fours === true], ['intel.room', { value: 'house' }, s => s.band.room === 'house'],
    ];
    for (const [id, args, has] of l) {
      H.reset();
      assert.strictEqual(M.song.band ?? null, null);
      const { got, l: said } = await saying(() => C.exec(id, args));
      assert(got !== false, id);
      assert(M.song.band && has(M.song), id + ' ' + JSON.stringify(M.song.band));
      assert(said.some(x => /^Kept with the song/.test(x)), said.join('|'));
      Doc.undo();
      assert.strictEqual(M.song.band ?? null, null, id + ': one step back');
    }
  };
  T['genre room: a lab goes where it was sent: the track in front, the track named, or the main mix'] = async () => {
    await open('HOUSE');
    const room = dials(M.song.buses), has = (/** @type {Slot[] | undefined} */ x) => (x || []).some(q => q.irId === 'jazz-club');
    C.exec('lab.put', { type: 'verblab', ir: 'jazz-club', mix: 20, main: true });
    assert(has(M.song.mix.inserts));
    U.track = 1;
    C.exec('lab.put', { type: 'VERBLAB', ir: 'jazz-club' });
    assert(has(M.song.tracks[1]?.inserts));
    C.exec('lab.put', { type: 'VERBLAB', ir: 'jazz-club', t: 0 });
    assert(has(M.song.tracks[0]?.inserts));
    assert.strictEqual(dials(M.song.buses), room, 'the song\'s own room is not touched');
    C.exec('intel.ir', { value: 'spring tank' });
    assert(/spring-tank/.test(dials(M.song.buses)), 'intel.ir is the song\'s own room');
    assert.strictEqual(M.song.band.place.ir, 'spring-tank');
  };
  T['genre room: the quick line\'s lab goes to the main mix when told, and says only what was taken'] = async () => {
    await open('HOUSE');
    if (!win.S88Repl) require('../../ui/repl-engine.js');
    let takes = true;
    /** @type {TestLine} */
    const eng = win.S88Repl.create({ song: () => M.song, activeTrack: () => 1, selectedSec: () => 0, activePat: () => 0, presets: () => [], clearLog() {}, lastDocError: () => '',
      dispatch: (/** @type {object[]} */ ops, /** @type {string} */ label) => takes ? Doc.dispatch(ops, { label }) : false });
    const run = async (/** @type {string} */ line) => {
      /** @type {string[]} */
      const l = [];
      await eng.run(line, (/** @type {string} */ k, /** @type {unknown} */ x) => { if (k !== 'in') l.push(k + ' ' + x); });
      return l.join('\n');
    };
    const room = dials(M.song.buses);
    assert(/main mix/.test(await run('lab verblab ir=jazz-club mix=30 main')));
    assert((M.song.mix.inserts || []).some((/** @type {Slot} */ x) => x.irId === 'jazz-club' && x.mix === 30));
    assert.strictEqual(dials(M.song.buses), room, 'the song\'s own room is not touched');
    takes = false;
    const said = await run('lab verblab ir=concert-hall main') + await run('lab delaylab');
    assert(/err/.test(said) && !/Added|Set/.test(said), said);
  };
  T['genre room: a change that is not taken is not said, and one that changes nothing is no step'] = async () => {
    await open('HOUSE');
    /** @type {[string, Args][]} */
    const l = [['lab.put', { type: 'DELAYLAB', t: 999 }], ['intel.ir', { value: 'jazz-club', t: 999 }], ['lab.put', { type: 'DELAYLAB', ir: 'jazz-club' }]];
    for (const [id, args] of l) {
      const was = text(), { l: said } = await saying(() => C.exec(id, args));
      assert.strictEqual(text(), was, id);
      assert(!said.some(x => /VERBLAB on|Added/.test(x)), id + ': ' + said.join('|'));
    }
    C.exec('intel.canvas', { paper: 'chalk' });
    const was = text(), { l: said } = await saying(() => C.exec('intel.canvas', { paper: 'chalk' }));
    assert.strictEqual(text(), was);
    assert(said.some(x => /already/.test(x)), said.join('|'));
    Doc.undo();
    assert.notStrictEqual(text(), was, 'the first undo takes the change itself back');
  };
  T['genre room: a region\'s tuning comes and goes by command'] = async () => {
    const s = await open('TARAB'), third = s.tuning.scale[3] ?? NaN;
    C.exec('intel.performer', { profile: 'shelf' });
    assert.strictEqual(M.song.tuning.scale[3], third + 12);
    C.exec('intel.performer', { profile: 'egypt', amount: 50 });
    assert.strictEqual(M.song.tuning.scale[3], third + 6);
    assert.strictEqual(M.song.band.performer.amount, 50);
  };
  T['genre room: what nothing uses yet is said to be so'] = async () => {
    await open('JAZZ');
    const { l } = await saying(() => C.exec('intel.show', {}));
    const kept = l.find(x => x.startsWith(win.S88GenreIntel.KEPT)) || '';
    assert(/petaluma/.test(kept) && /trading fours/.test(kept), l.join('\n'));
    assert(!l.some(x => x !== kept && /petaluma|trading/i.test(x)));
    for (const k of ['room', 'notation', 'canvas', 'performance', 'vocal']) assert(/Nothing uses it yet/.test(String(C.tipOf('intel.' + k))), k);
  };
  T['genre-intel: the console comes off a new song of any genre'] = async () => {
    /** @type {string[]} */
    const no = [];
    const Doc = win.S88Doc, was = Doc.onRefused;
    try {
      for (const { name: g } of B.genres().filter((x, i) => i % 12 === 0 || x.name === 'HOUSE')) {
        A.replaceSong(await A.bandMake(g, 7), 'NEW');
        await H.tick(1);
        if (!M.song.console) continue;
        Doc.onRefused = (/** @type {string} */ why) => { no.push(g + ': ' + why); };
        await C.exec('mix.consoleOff', {});
        await H.tick(1);
        if (M.song.console?.name) no.push(g + ': still on');
      }
    } finally { Doc.onRefused = was; }
    assert.strictEqual(no.join('; '), '');
  };
  return T;
};
