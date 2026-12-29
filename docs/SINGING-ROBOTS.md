# Singing bodies: bringing a track's voice into the Room

To put a singing track in the Room, give it a body with `track.stands`. The track supplies the sound and the timing of each speech sound (a *phone*). The figure moves its mouth in sync and the Room carries the voice to the microphones. The same route works for [SINGER](SINGER.md), SUNG and `M.VOICES`.

## The figure and the saved song

Songs still use the version 1 bodies `singer`, `baritone` and `choristers`. The first serves Soprano, Mezzo-soprano and Alto (the Contralto card), the second Tenor, Baritone and Bass. A choir has three pipes on one bellows, with longer throats for a lower section. Its number of sounding voices still comes from the patch. Each body keeps its old slot, dials and wear bits.

Each body radiates from the opening specified in its `page.json`, 19 cm forward at a height of 150 cm for the upper voices, 156 cm for the lower voices and 151 cm for the centre of the choir. These origins change the microphone paths in saved rooms. Direct keeps the Arrange sound.

[The shared meshes](../ui/table/figures.js) follow the smoothed phone cues. Jaw travel opens the felt rim, lip rounding narrows it and pushes it forward, and tongue position spreads it. Breath and voice level move the leather folds and their brass links. The coloured collar slides along the pipe with the held key and its pitch bend. A sampled choir uses straight pipes with brass rings. The vocoder has a square opening. In the absence of phone cues these mouths follow the voice envelope.

## Three ways

A singer inside the body would duplicate sequencing and require synchronisation on every edit. Rendering whole phrases in a worker would require new buffers after live keys or tempo changes. The engine uses a third approach, passing the track's audio and phone cues together through `Stand`.

- `Engine::renderTrackVoices()` already renders every singing track into `trackBuf` before `Engine::mix()` runs the Room track first.
- `SE_SINGER` already reads phrasing off-thread (`provisionSingers`) and steps frames incrementally with zero allocation; `SE_SUNG`, `M.VOICES`, choirs, and live keys render into the exact same `trackBuf`.
- Extending `Band::sit()` with `Thing::voices()` (generalising `Synth`'s `sized` check) gives any singing body the track's dry block (`World::Player::l, r`) and its block-relative `VoiceCues` (up to 8 `PhoneSpan`s with `sound`, `flags`, `t0`, `t1`) in the same block — zero copies, zero allocation, zero added latency.
- `Band::radiate()` keeps the stereo close signal on the song strip. It sends the body through `Air` to the pair and feeds the room reflections in stereo. When the pair moves close, the two pickup angles colour the strip directly. Mute, solo, fader, pan and inserts stay on the track.

The bridge uses a fixed-size structure and a virtual method. It adds no buffer copies, allocation on the audio thread or block delay.

## Jumps, loop seams, word changes, and stops

- **Jump (`locate`)**: `Engine` stops and relocates the singer (`singersStop`, `singOn`). `Tabletop::jump` replays `Body` silently from the last checkpoint while reading deterministic `Pattern::drum` at `w.pos16`, so muscles arrive in pose and hand straight over to `VoiceCues` on the first audible block.
- **Loop seam**: `Sequencer` schedules `singerSong` 1.7 s across the bar seam; `Tabletop::beginRound` calls `seam(w)` so the body preserves smooth mouth, chest, and blow state over the seam.
- **Word change**: `Engine::setSong` calls `singAgain()` (re-planning from 60 ms ahead) and rebuilds `Pattern::drum`; the figure sees the new sound and phones on the next block.
- **Stop**: `Engine::stop` fades `SingerLine` in 10 ms; `trackBuf` and `VoiceCues` clear to `PAU`, muscles relax shut, and `quiet()` lets the body sleep.

## Body mechanism (`SingingBody.h`)

One base class (`SingingBody : public Thing`) handles all singing bodies.
Each body sets a small `SingingProfile`: up to six chest modes (`hz`, `decay`, `ring`, `hit`), mouth radiation (`mouthR`, `mouthWide`, `mouthTilt`), and build (`massGrams`, `mouthZ`, `tough`, `jawZ`).
- **Mouth**: phones map to `{ jaw, lips, tongue, nose, breath }` in `0..1`, smoothed by critically damped muscle springs; diphthongs glide over `[t0, t1]`.
- **Whole body**: unity direct path plus subtle parallel chest modes stays within 1.5 dB of the track's voice across nine bands.
- **Damage**: four wear bits (`leak`, `crack`, `jaw`, `turned`) alter tone, mouth pose, and off-axis head radiation; `room.mend` restores them.
- A hit rings the chest. The singer keeps time.
