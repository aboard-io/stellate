// SOMEBODY PLAYS A SET from the clips of a song: it is started, layered, thinned out, taken to another part and ended, on the screen and
// on a controller, and each time they think better of something. What is asked of it is what is heard: these sounds, for whole bars.
//   node tools/compose/live.cjs [--steps] [--log] [--held]
'use strict';
const { liveDesk } = require('./live-desk.cjs'), { main } = require('./jobs.cjs');
const DRUMS = 0, BASS = 1, KEYS = 2, PAD = 3, TEXTURE = 4, SINGER = 6, BUILD = 1, VERSE = 8, CHORUS = 9, PEAK = 5;

/** a sound comes in at the next bar, from a part's clip */
const add = (d, t, i) => d.clip(t, i);
/** a sound goes away at the next bar. A page that has nothing for it leaves the mute, which is at once */
const away = (d, t, i) => (d.Live.state ? d.clip(t, i) : d.mute(t));
/** what was asked for the next bar is not wanted after all */
const never = (d, t, i) => (d.Live.state ? d.clip(t, i) : d.mute(t));
/** one sound alone, with nothing else playing yet */
const alone = (d, t, i) => { if (!d.Live.state) d.song().scenes[i].pats.forEach((p, q) => { if (p >= 0 && q !== t && !d.song().tracks[q].mute) d.mute(q); }); d.clip(t, i); };
/** the clips are on the pads of the controller, or why not */
const clips = d => { if (d.box.view().mode !== 'clips') d.box.mode('clips'); return d.box.view().mode === 'clips'; };
const pad = (d, t, i) => { const k = d.box.view().pads.findIndex(p => p && p.kind === 'clip' && p.t === t && p.i === i); if (k >= 0) d.box.pad(k); return k >= 0; };
const part = (d, i) => { const s = d.box.view().steps.findIndex(p => p && p.i === i); if (s >= 0) d.box.step(s); return s >= 0; };

/** a part, all of it: what the hand took away stays away until it is pressed again */
const whole = (d, press) => { press(); if (d.Live.now()?.away?.length) press(); };

const JOBS = [
  ['up from the drums, one sound at a time', async (d, step) => {
    step('the drums alone');
    alone(d, DRUMS, VERSE); d.until(2);
    step('and the bass');
    add(d, BASS, VERSE); d.fresh(2);
    step('the singer: no, the keys');
    add(d, SINGER, VERSE); never(d, SINGER, VERSE); add(d, KEYS, VERSE); d.until(2);
    step('and the pad');
    add(d, PAD, VERSE); d.until(2);
    return d.was([[DRUMS], [DRUMS, BASS], [DRUMS, BASS, KEYS], [DRUMS, BASS, KEYS, PAD]].map(l => d.of(VERSE, l)));
  }],
  ['the floor falls away, another part, and back', async (d, step) => {
    d.part(VERSE); d.hand.clear(); d.until(2);
    step('no drums and no bass');
    away(d, DRUMS, VERSE); away(d, BASS, VERSE); d.fresh(2);
    step('the build: no, the chorus, still without them');
    const high = [KEYS, PAD, 7];
    d.part(BUILD); d.part(CHORUS);
    d.until(2);
    step('all of the chorus');
    if (d.Live.state) d.part(CHORUS); else { add(d, DRUMS, CHORUS); add(d, BASS, CHORUS); }
    d.until(2);
    return d.was([d.of(VERSE), d.of(VERSE, [KEYS, PAD, SINGER]), d.of(CHORUS, high), d.of(CHORUS)], 1);
  }],
  ['the same from the controller, eyes off the screen', async (d, step) => {
    d.box.join();
    step('the drums alone');
    const has = clips(d);
    if (has) pad(d, DRUMS, VERSE); else d.box.act('play');
    d.until(2);
    step('the bass, and a hand on its filter');
    if (has) pad(d, BASS, VERSE); if (d.box.view().track.t !== BASS) d.box.track(BASS); d.box.turn(0, 12); d.fresh(2);
    step('the singer: no, the keys');
    if (has) { pad(d, SINGER, VERSE); pad(d, SINGER, VERSE); pad(d, KEYS, VERSE); } d.until(2);
    step('the chorus');
    if (has) part(d, CHORUS); d.until(2);
    return [has ? '' : 'the clips are not on the controller: ' + d.box.view().said, ...d.was([d.of(VERSE, [DRUMS]), d.of(VERSE, [DRUMS, BASS]), d.of(VERSE, [DRUMS, BASS, KEYS]), d.of(CHORUS)])];
  }],
  ['thin it out, end well, and keep what was played', async (d, step) => {
    step('it is kept from the start');
    d.record(); d.part(CHORUS); d.until(2);
    step('the drums and the bass go');
    away(d, DRUMS, CHORUS); away(d, BASS, CHORUS); d.until(2);
    step('the end: no, two bars more, then the end');
    if (d.Live.end) { d.press('End', 420, 80, d.Live.end); d.press('End', 420, 80, d.Live.end); d.until(2); d.press('End', 420, 80, d.Live.end); d.pass(3); if (d.playing()) d.record(); else d.keep(); } else d.record();
    d.tail();
    const last = d.heard.filter(q => q.pats && q.pats.some(p => p >= 0)).at(-1), rung = d.heard.find(q => q.from >= last.to - 0.01 && q.pats), kept = d.kept || [];
    return [Math.abs(last.to - Math.round(last.to)) < 0.05 ? '' : `it was cut off inside a bar, at ${last.to.toFixed(2)}`, rung && rung.to - rung.from > 0.4 ? '' : 'its echoes were cut off', d.playing() ? 'it still runs' : '',
      kept.length ? '' : 'nothing was kept', kept.some(b => String(b) === String(d.of(CHORUS))) ? '' : 'the chorus is not in what was kept', kept.some(b => b.every(p => p < 0)) ? 'an empty bar was kept' : ''];
  }],
  // held back until the others are done with
  ['a drop: a bar of nearly nothing, then all of it at once', async (d, step) => {
    d.box.join(); d.part(BUILD); d.hand.clear(); d.until(2);
    step('all but the texture goes, for one bar');
    const has = clips(d), go = [DRUMS, BASS, KEYS, PAD];
    for (const t of go) if (has) pad(d, t, BUILD); else d.mute(t);
    d.until(1, 0.95);
    step('the peak, whole');
    if (has) whole(d, () => part(d, PEAK)); else { d.part(PEAK); for (const t of go) d.mute(t); }
    d.until(2);
    step('not so much of it: without the singer');
    if (has) pad(d, SINGER, PEAK); else d.mute(SINGER);
    d.until(2);
    return d.was([d.of(BUILD), d.of(BUILD, [TEXTURE]), d.of(PEAK), d.of(PEAK, [0, 1, 2, 3, 4, 5, 7])], 1);
  }, true],
];
main(liveDesk, JOBS);
