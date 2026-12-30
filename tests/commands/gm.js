// THE GM CARD on the screen (docs/STELLATE88.md 58; ui/os/app/gm.js): the song asks for it and the screen puts it in
// (the engine's answers to card and cards stand in here: what the engine does with the pack is tests/s88gm.cpp and
// tests/gm_card.test.mjs); a program put on a track from SOUND's PRESET menu
// and by number; a DRUMS track refused; the card out, and sound.gm with it.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U } = H, C = window.S88C, A = window.S88App, S = window.S88Schema, Doc = window.S88Doc, LO = V.lo;
  const fs = require('fs'), path = require('path');
  const GM = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'ui', 'cards', 'gm.json'), 'utf8'));
  const T = {};
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
  const settle = async () => { for (let i = 0; i < 4; ++i) { H.frames(1); await H.tick(2); } H.frames(1); };
  // the engine's side: card(name, on) puts it in or out; cards() says so
  const engine = () => { const st = { in: false, calls: [] };
    H.replyOverride = (cmd, args) => {
      const info = () => ({ GM: { in: st.in, name: GM.name, samples: st.in ? GM.samples.length : 0, bytes: st.in ? GM.data.bytes : 0, programs: GM.programs, drums: GM.drums } });
      if (cmd === 'card') { st.calls.push(args[1]); st.in = !!args[1]; return info().GM; }
      if (cmd === 'cards') return info();
      return undefined;
    };
    return st; };

  T['gm: GENERAL MIDI, the demo, asks for the card and plays five of its programs'] = async () => {
    const song = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'ui', 'songs', 'general-midi.json'), 'utf8'));
    assert.strictEqual(song.machine.gm, 1, 'the song asks for THE GM CARD');
    assert.deepStrictEqual(song.tracks.map(t => t.patch.ops[0].sample), ['GM DRUMS', 'GM 034 ELECTRIC BASS (FINGER)', 'GM 001 ACOUSTIC GRAND PIANO', 'GM 049 STRING ENSEMBLE 1', 'GM 074 FLUTE']);
    assert(song.tracks[0].follow === 'OFF', 'the kit does not follow the chords');
    assert.deepStrictEqual(S.validate(song), [], 'a valid song');
  };

  T['gm: THE GM CARD is optional: GENERAL MIDI an extra, listed apart from the demos and asked about before it fetches the card; the boot song and the PWA ask for none of it'] = async () => {
    await window.S88L.songIndexReady();
    const F = A.filesParts, items = F.diskItems(), gm = items.find(d => d.file === 'general-midi.json');
    assert(gm && gm.needs === 'THE GM CARD' && gm.sub === 'NEEDS THE GM CARD', 'the disk says what it needs: ' + JSON.stringify(gm));
    const sh = F.shelves(items, 4), names = sh.map(r => r.name).filter(Boolean), at = g => sh.findIndex(r => r.name === g);
    assert(names.join() === 'YOUR SONGS,DEMOS,EXTRAS', 'the shelves: yours, the demos, the extras: ' + names.join());
    const demos = sh.slice(at('DEMOS'), at('EXTRAS')).flatMap(r => r.items);
    assert(!demos.some(d => d.file === 'general-midi.json') && sh.slice(at('EXTRAS')).flatMap(r => r.items).some(d => d.file === 'general-midi.json'), 'not among the demos: an extra');
    assert(F.songsListed().map(t => t.file).pop() === 'general-midi.json', 'listed last');
    const was = M.cardIn && M.cardIn('GM');
    const text = (C.get('disk.open').confirm.text)({ s: M.song }, { kind: 'demo', name: 'GENERAL MIDI', file: 'general-midi.json' });
    if (!was) assert(/needs THE GM CARD.*9 MB/.test(text), 'opening it asks first, saying what it fetches: ' + text);
    assert(!/needs/.test((C.get('disk.open').confirm.text)({ s: M.song }, { kind: 'demo', name: 'RIVER', file: 'river.json' })), 'a demo: no such word');
    // nothing of the card at boot or in the installed app
    const river = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'ui', 'songs', 'river.json'), 'utf8')), demo = fs.readFileSync(path.join(__dirname, '..', '..', 'docs', 'DEMO.md'), 'utf8');
    assert(!(river.machine && river.machine.gm) && !/GENERAL MIDI|GM CARD/.test(demo), 'the boot song asks for no card; the demo script does not use it');
    const { installAsset } = await import('../../tools/targets/web-bundle.mjs');
    for (const card of ['gm', 'archive']) assert(!installAsset('cards/' + card + '.bin'), 'the installed app fetches ' + card + ' only when a song needs it');
    assert(installAsset('surface.js'), 'the installed app keeps the page');
  };
  return T;
};
