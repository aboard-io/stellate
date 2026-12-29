# How the films are made

Four songs stand in the library under Songs, Films. Each opens as any song does: play it, move a clip, change a scene, undo.

| Song | Script | Length |
| --- | --- | --- |
| Switchyard | `ui/spl/films/switchyard.spl` | 120 BPM, 20 bars, 40 seconds |
| Lunar Relay | `ui/spl/films/lunar-relay.spl` | 96 BPM, 20 bars, 50 seconds |
| Afterimage | `ui/spl/films/afterimage.spl` | 80 BPM, 12 bars, 36 seconds |
| Return Path | `ui/spl/films/return-path.spl` | 120 BPM, 10 bars, 20 seconds |

What the first two share is in `ui/spl/libraries/films.spl`.

## The sound of Switchyard and Lunar Relay

- **Loops.** The script plays five studies of the Hundred rack and three found sounds (struck metal, a sweep, pulses), and prints each to a recording. The tracks they were played on stay in the song, silent: change one, print it again, and the clips keep their places.
- **Decks.** Three audio tracks, DECK 1 to 3, hold fifteen clips, one a deck for each cue. A clip has its loop, its speed (`clip.speed`: 0.5 is twice as long and an octave down), whether it runs backwards, how often it goes round, its level, its fades and when it comes in.
- **Echo.** One echo stands behind the decks.

Both films have five cues of four bars.

| Cue | Switchyard | Lunar Relay |
| --- | --- | --- |
| 1 | 0 s · Points, with a backwards answer and short bursts of noise | 0 s · Uplink backwards at half speed, with a low sweep |
| 2 | 8 s · Signal enters above the pulse | 10 s · The bass turns forward under Beacon backwards |
| 3 | 16 s · A line at double speed slips in three sixteenths late | 20 s · Orbit and Eclipse, with a high answering phrase |
| 4 | 24 s · Struck metal marks the offbeat | 30 s · Both lines run backwards across the falling sweep |
| 5 | 32 s · Last Car, with Signal stretched across the close | 40 s · The low Return outlasts the high voice |

## The picture

- **Negatives.** Four scenes stand after the end of the song, so they never play by themselves. Each holds a few solids or lines and lasts a few beats.
- **Contact prints.** Each of the five scenes that play prints two of those strips over each other (a thing of the kind SCENE, with Two strips). `every` says after how many beats a strip goes round.
- **Exposures.** The gate holds each frame. Switchyard has 8 exposures a second, Lunar Relay 6.4: four to a beat in both.
- **Faults.** Torn rows, held frames and a smear come with the beat in Switchyard and with the bar in Lunar Relay.
- **Cuts.** Each scene has its own way in, among them ROW TEAR, BLOCK HOLD and SIGNAL SMEAR. A title stands over the first two bars and an end card over the last.

Afterimage and Return Path are simpler: their notes are written out, and each part of the song carries its own scene.

## To change them

Change the song in the app, or the script, and then `node tools/spl_scripts.mjs`. `node tests/browser/films.mjs` opens all four from the library, plays them and hears them. With `SHOTS=folder` it takes a picture of each cue.
Export makes the sound and the film.

Open the scripts under `ui/spl/films/` to compare the timing of a cut with the notes in its bar.
