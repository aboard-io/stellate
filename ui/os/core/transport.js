// STELLATE 88 system software: the transport, as a statechart (song version 3: the song is a chain of scenes). Paul:
// "I don't understand pattern and song as menu options vs modes." So there are no modes: PLAY plays the song (its
// sections in order, from the position), SCENE loops the scene you are on. Four states:
//
//   STOPPED         nothing plays.
//   PLAYING         the song plays: section after section (a ghost plays its scene again).
//   LOOPING SCENE   the current scene loops; launching another scene queues it at the next bar.
//   RECORDING       LOOPING SCENE, and what you play goes into the patterns (and perform gestures into lanes).
//
//   event            STOPPED                      PLAYING                         LOOPING SCENE / RECORDING
//   PLAY             PLAYING, from the chosen     (already)                       PLAYING from the next bar, from
//                    section
//                                                                                 the looping scene's section
//   LOOP (SCENE)     LOOPING SCENE: the current   LOOPING SCENE: the scene        (already: SCENE never stops it)
//                    scene from its start         playing, from the next bar
//   STOP             (all notes off) and back     STOPPED, the position the       STOPPED
//                    to section 1                 section it stopped in
//   REC              arms: LOOP SCENE records     RECORDING (loops this scene)    RECORDING <-> LOOPING SCENE
//   launch scene     it is the current scene      in the song: its section from   it loops from the next bar
//                    (the position moves to it)   the next bar; not in the song:
//                                                 it loops from the next bar
//   SECTION (a       PLAYING from its start       its start from the next bar     its scene loops from the next bar
//   click on one)
//   LOCATE (a bar)   PLAYING from the bar         the bar, from the next bar      PLAYING: the bar, from the next bar
//   launch pattern   it is the track's now        from the next bar               from the next bar
//
// "From the next bar" is the machine's launch quantise (the engine's: a scene, a pattern, a locate while playing), so
// nothing stops on the way: what plays finishes its bar. Host sync: the host's play and stop move the chart as PLAY
// and STOP do. next(state, event) is pure: the new state and the effects for the screen to carry out (engine calls
// and song ops). Defines window.S88Transport.
//
// (Paul: "'Scene' doesn't do anything, it cuts out audio." SCENE was a toggle: pressed while a scene looped it was
// STOP. And the space bar, at start, looped the scene (the engine starts in PATTERN, so the chart's last was LOOP):
// the SCENE button was already lit when he pressed it, and it stopped the music. Pressed while the song played, SCENE
// stopped it and started the current scene (not the one playing) again from its first bar. Now SCENE never stops
// anything, the space bar plays the song at start, and the song and the scene hand over at the bar.)
(function (root) {
'use strict';
const X = /** @type {S88TransportApi} */ ({});
X.STATES = ['STOPPED', 'PLAYING', 'LOOPING SCENE', 'RECORDING'];
X.EVENTS = ['PLAY', 'LOOP', 'STOP', 'TOGGLE', 'REC', 'LAUNCH_SCENE', 'SECTION', 'LOCATE', 'LAUNCH_PATTERN', 'HOST_PLAY', 'HOST_STOP'];
X.initial = (o = {}) => ({ state: 'STOPPED', armed: !!o.armed, sync: !!o.sync, last: o.last || 'PLAY' });
/** @param {TransportState} st */
const playing = st => st.state !== 'STOPPED';
/** @param {TransportState} st */
const looping = st => st.state === 'LOOPING SCENE' || st.state === 'RECORDING';
X.playing = playing; X.looping = looping;

X.next = (st, ev) => {
  /** @type {TransportEvent} */
  const e = typeof ev === 'string' ? { type: ev } : ev;
  /** @type {TransportEffect[]} */
  const fx = [];
  const s = Object.assign({}, st);
  /** @returns {TransportStateName} */
  const loopState = () => (st.armed ? 'RECORDING' : 'LOOPING SCENE');
  switch (e.type) {
    case 'PLAY':
      if (st.state === 'PLAYING') break;
      s.state = 'PLAYING'; s.last = 'PLAY';
      if (looping(st)) { fx.push(['rec', false], ['songFromLoop']); break; } // (no stop: the song takes over at the bar)
      fx.push(['rec', false], ['mode', 'SONG'], ['fromAt'], ['play']); // (the song from the chosen section: where it stopped, or the one chosen since)
      break;
    case 'LOOP':
      if (looping(st)) break; // SCENE never stops anything: STOP does
      s.state = loopState(); s.last = 'LOOP';
      if (st.state === 'PLAYING') { fx.push(['loopHere'], ['rec', s.state === 'RECORDING']); break; } // the scene playing, from the bar
      fx.push(['sceneNow'], ['mode', 'PATTERN'], ['rec', s.state === 'RECORDING'], ['play']);
      break;
    case 'TOGGLE': return X.next(st, playing(st) ? 'STOP' : st.last === 'LOOP' ? 'LOOP' : 'PLAY');
    case 'HOST_PLAY': if (!playing(st)) s.state = st.last === 'LOOP' ? loopState() : 'PLAYING'; break;
    case 'STOP': case 'HOST_STOP':
      // (one rule: STOP leaves the song where it stopped, its section chosen; STOP again goes back to section 1)
      if (e.type === 'STOP' && st.state === 'PLAYING') fx.push(['stopAt']);
      if (e.type === 'STOP') fx.push(playing(st) ? ['stop'] : ['allOff']);
      if (e.type === 'STOP' && !playing(st)) fx.push(['home']);
      if (e.type === 'STOP' && playing(st)) fx.push(['allOff']);
      s.state = 'STOPPED';
      break;
    case 'REC':
      if (st.state === 'RECORDING') { s.state = 'LOOPING SCENE'; s.armed = false; fx.push(['rec', false]); break; }
      if (st.state === 'LOOPING SCENE') { s.state = 'RECORDING'; s.armed = true; fx.push(['rec', true]); break; }
      if (st.state === 'PLAYING') { s.state = 'RECORDING'; s.armed = true; s.last = 'LOOP'; fx.push(['loopHere'], ['rec', true]); break; }
      s.armed = !st.armed; fx.push(['rec', s.armed]);
      break;
    case 'LAUNCH_SCENE': // e.i: the scene; e.k: a section of it in the song (-1 or none: not in the song)
      if (!playing(st)) { fx.push(['sceneNow', e.i], ['locate', e.i]); if (e.k != null && e.k >= 0) fx.push(['song', e.k]); break; }
      fx.push(['curScene', e.i]);
      if (looping(st)) { fx.push(['scene', e.i]); break; }
      if (e.k != null && e.k >= 0) { fx.push(['at', e.k], ['song', e.k]); break; } // the song plays on, from its section
      s.state = loopState(); s.last = 'LOOP'; fx.push(['scene', e.i]); // not in the song: it loops
      break;
    case 'SECTION': // a click on a section: e.k, its scene e.i
      // Comparing sections should leave the editor selection and Undo intact.
      if (!e.audition) fx.push(['at', e.k], ['curScene', e.i]);
      if (looping(st)) { fx.push(['scene', e.i]); break; }
      fx.push(['song', e.k]);
      if (!playing(st)) { s.state = 'PLAYING'; s.last = 'PLAY'; fx.push(['rec', false], ['mode', 'SONG'], ['play']); }
      break;
    case 'LOCATE': // a bar of the song: e.bar
      fx.push(e.preview ? ['songBar', e.bar, e.preview] : ['songBar', e.bar]);
      if (st.state === 'PLAYING') break;
      s.state = 'PLAYING'; s.last = 'PLAY'; fx.push(['rec', false]);
      if (!playing(st)) fx.push(['mode', 'SONG'], ['play']);
      break;
    case 'LAUNCH_PATTERN':
      if (!playing(st)) fx.push(['cur', e.t, e.p]);
      else fx.push(['queue', e.t, e.p]);
      break;
    default: throw new Error(S88L10n.t('ui-transport-the-transport-has-no-event-type-error', { type: String((/** @type {any} */ (e)).type) }));
  }
  return { state: s, effects: fx };
};
// what the engine's status says, as a state (the chart follows the engine when the host moves it)
X.fromEngine = (st, T) => {
  const state = !T.playing ? 'STOPPED' : T.mode === 'SONG' ? 'PLAYING' : T.rec ? 'RECORDING' : 'LOOPING SCENE';
  return Object.assign({}, st, { state, armed: T.playing ? !!T.rec : st.armed });
};
X.LABEL = { STOPPED: 'STOP', PLAYING: 'SONG', 'LOOPING SCENE': 'LOOP', RECORDING: 'REC' };
root.S88Transport = X;
if (typeof module !== 'undefined' && module.exports) module.exports = X;
})(typeof window !== 'undefined' ? window : globalThis);
