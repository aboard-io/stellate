# Singing robots: bringing a track's voice into the Room

A singing robot is a mouth and a body for a track that already sings (`SE_SINGER` — her, him, choir — or `SE_SUNG` and `M.VOICES`).
It needs the finished sound at its mouth in the Room, and the phones with their times to move it, with no copied singers and no allocation on the audio thread.

## Three ways

**A. Put a singer inside the `Thing`.**
Give `table/` its own `singer::Line` or `Choir`.
- Copies the singer machinery and cards; duplicates phrasing and sequencing.
- Loses `M.VOICES`, `SE_SUNG`, choirs, and the sequencer's 1.7 s look-ahead (`singerAhead`).
- Two singers to keep in step on every jump, edit, mute, and live key.

**B. Pre-render phrases in a worker (`s88_take_put`) and stream PCM into the Table.**
- Zero singer work on the audio thread for a fixed song, easy to index by sample.
- Breaks or stalls on live MIDI keys, word edits while playing, tempo curves, and loop-to-loop phrasing takes.
- Requires invalidating and transferring audio buffers across threads on every edit, jump, or stop.

**C. Stand the track at the robot (`track.stands`) and hand its block and phone cues through `Stand`.**
- `Engine::renderTrackVoices()` already renders every singing track into `trackBuf` before `Engine::mix()` runs the Room track first.
- `SE_SINGER` already reads phrasing off-thread (`provisionSingers`) and steps frames incrementally with zero allocation; `SE_SUNG`, `M.VOICES`, choirs, and live keys render into the exact same `trackBuf`.
- Extending `Band::sit()` with `Thing::voices()` (generalising `Synth`'s `sized` check) gives any singing body the track's dry block (`World::Player::l, r`) and its block-relative `VoiceCues` (up to 8 `PhoneSpan`s with `sound`, `flags`, `t0`, `t1`) in the same block — zero copies, zero allocation, zero added latency.
- `Band::near()` clears the dry `trackBuf` after the robot speaks into `Air` and replaces it with the near-microphone mix. Distance, walls, microphones, and sympathetic strings stay the Room's business; mute, solo, fader, pan, and inserts stay on the track.
- Compatible with worker pre-renders later: if a track ever plays a worker-sung take, `Stand` still hands the same `trackBuf` and `VoiceCues`.

## Choice: C

C is chosen. It copies nothing, allocates nothing on the audio thread, works for every voice engine and live playing alike, and costs only a `bool` virtual and a small fixed struct on `Stand`.

## Jumps, loop seams, word changes, and stops

- **Jump (`locate`)**: `Engine` stops and relocates the singer (`singersStop`, `singOn`). `Tabletop::jump` replays `Body` silently from the last checkpoint while reading deterministic `Pattern::drum` at `w.pos16`, so muscles arrive in pose and hand straight over to `VoiceCues` on the first audible block.
- **Loop seam**: `Sequencer` schedules `singerSong` 1.7 s across the bar seam; `Tabletop::beginRound` calls `seam(w)` so the body preserves smooth mouth, chest, and blow state over the seam.
- **Word change**: `Engine::setSong` calls `singAgain()` (re-planning from 60 ms ahead) and rebuilds `Pattern::drum`; the robot sees the new sound and phones on the next block.
- **Stop**: `Engine::stop` fades `SingerLine` in 10 ms; `trackBuf` and `VoiceCues` clear to `PAU`, muscles relax shut, and `quiet()` lets the body sleep.

## Body mechanism (`SingingBody.h`)

One base class (`SingingBody : public Thing`) handles all singing bodies.
Each body sets a small `SingingProfile`: up to six chest modes (`hz`, `decay`, `ring`, `hit`), mouth radiation (`mouthR`, `mouthWide`, `mouthTilt`), and build (`massGrams`, `mouthZ`, `tough`).
- **Mouth**: phones map to `{ jaw, lips, tongue, nose, breath }` in `0..1`, smoothed by critically damped muscle springs; diphthongs glide over `[t0, t1]`.
- **Whole body**: unity direct path plus subtle parallel chest modes stays within 1.5 dB of the track's voice across nine bands.
- **Damage**: four wear bits (`leak`, `crack`, `jaw`, `turned`) alter tone, mouth pose, and off-axis head radiation; `room.mend` restores them.
- **Blows**: a hit rings the chest, cracks, catches breath, ducks one syllable while the track keeps time, and rejoins in place.
- **Nerves**: one `NerveState` hook (`tense`, `gaze`, `flinch`) waits for the shared robot nerve layer.
