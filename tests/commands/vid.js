// VID, the VSE-88's page (docs/STELLATE88.md 43): the tab, the picture from the chip's own wasm module (ui/vse88.js),
// the four strips and a channel's card; the song's video made on the first edit, valid, one undo step; a track sent to
// a channel (one track a channel); the notes of the track followed from the status into the chip (its pitch, its
// envelope); the budget's meter at four PLASMAs; a song with video through a save and a load.
'use strict';
const fs = require('fs'), path = require('path');
module.exports = (H, assert) => {
  const { M, V, U } = H, C = window.S88C, S = window.S88Schema;
  const T = {};
  const UI = path.join(__dirname, '..', '..', 'ui');

  // Paul: "CUES don't seem to do anything". A cue made on CUES is seen: the channel it brings in is brought up with it
  // (a new song keeps channels 2 to 4 down); played, the channel is out before its bar and in after, on the picture
  // Text on a cue (roadmap 4.3): a WORDS cue gives its channel its text from its bar on, so titles change bar by bar
  // PULSE (STROBE was a white flash: Paul found it dangerous), each source a page of its own, FULL SCREEN
  // BLOCKS (43.12; it was CABLE, which Paul found broken: one line, random text, the music starting and stopping). A
  // row of boxes, each a picture, words and music, played in order in a loop, unattended: a night of it on the test's
  // clock, the boxes in order (a skipped one never, an every-other one every other loop), a band song made ahead,
  // your song under the rest without a stop, no undo steps, nothing growing; your song back after
  // Ad clips (roadmap 4.4): a box of BLOCKS as an ad, a moving clip of the chip's own parts
  // Karaoke's live line and score (roadmap 4.1), with a microphone the test makes: tones on and off the singer's notes
  T['vid: the chip is reached only through its interface (os/video/vse.js): no other file touches its module, and a backend of the calls drives it'] = async () => {
    const { V } = H, vid = V.vid, X = window.S88Vse;
    // nothing on the screen's side but os/video/vse.js knows the module's functions or its memory
    const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : /\.js$/.test(e.name) ? [path.join(d, e.name)] : []);
    const bad = walk(path.join(UI, 'os')).filter(f => !/os\/video\/vse\.js$/.test(f) && /_vse_|\bVSE88\b|vse88\.js/.test(fs.readFileSync(f, 'utf8'))).map(f => path.relative(UI, f));
    assert.deepStrictEqual(bad, [], 'only os/video/vse.js reaches the chip\'s module');
    // a port's backend: the same calls, in plain values; the driver runs the song's video on it unchanged
    const real = X.backend(), seen = {}, wipes = ['CUT'];
    const fake = { start: (f, w) => { seen.start = [f, w]; return w ? { w: 384, h: 216 } : { w: 320, h: 200 }; }, tick: () => { seen.tick = (seen.tick | 0) + 1; return true; },
      stats: () => ({ cost: 1, next: 1, budget: 2, drawn: 1, frame: 1, vram: 1 }), rgba: () => new Uint8Array(320 * 200 * 4), checksum: () => 7, opacity: () => 0, note: () => -1,
      wipeCount: () => 1, wipeFamilies: () => 1, wipeFamily: () => 0, wipeName: i => wipes[i] || '', familyName: () => 'CLASSIC', wipeIcon: (i, w, h) => new Uint8Array(w * h), clip: () => 0 };
    for (const k of ['set', 'master', 'text', 'title', 'crawl', 'cart', 'pitch', 'noteOn', 'noteOff', 'allOff']) fake[k] = (...a) => { (seen[k] = seen[k] || []).push(a); };
    try {
      X.use(fake);
      C.exec('vid.text', { ch: 0, value: 'PORTED' }); C.exec('vid.gen', { ch: 0, value: vid.GENS.indexOf('WORDS') });
      C.exec('vid.fps', { value: 1 }); vid.step(2);
      assert(seen.start && seen.start[0] === 25 && seen.tick >= 2, 'started and ticked through the interface');
      assert(seen.set && seen.set.some(a => a[0] === 0 && a[1] === X.P.GEN && a[2] === vid.GENS.indexOf('WORDS')), 'a channel\'s source as a parameter');
      assert(seen.text && seen.text.some(a => a[0] === 0 && a[1] === 'PORTED'), 'its words as a string, not the chip\'s memory');
      assert.strictEqual(vid.checksum(), 7, 'read back from the backend');
    } finally { X.use(real); C.exec('vid.fps', { value: 0 }); vid.step(1); }
    assert(vid.ready() && vid.checksum() !== 7, 'the chip back');
  };
  return T;
};
