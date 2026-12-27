# Round 3, the synths' engine

What docs/round-3 asked of the units, the drum voices and the starting sounds. **Measured** is by the tests named below, in the native
engine. **Read** is what the code says and no test shows. Nobody has listened to any of it: the marks in docs/round-3/README.md are of
the sound before. No wasm was built, so nothing here is heard in the page until `ui/s88engine.*` is built again.

**Build the engine before Chandelier is played in the page.** Its unit has one input more (`key_follow`). With an engine from before,
the list of units in `ui/os/core/net-units.js` does not fit it. In our trial of that pair the whole engine used 0.9 % of a core where it used 12, so Chandelier most likely did not run.

## For the faces: a knob that changes

- **Chandelier, KEYS.** New input `key_follow`, 0 to 1, at 1 as it starts. It multiplies what `key_third` and `key_two` add up to, so
  every song and preset sounds as it did. For one slider: set both switches on, turn `key_follow`. `ui/kit/classics/chandelier.js` still
  draws the two switches. With either of them off, the slider does not reach all the way.
- **Turnstile, IN TURN.** One key now sounds one oscillator, and the others are silent until they are given a key. A drawing that shows
  all four lit after one key is out of date.
- **Triphammer.** A cam at nothing leaves the pitch where it is. The lamp still goes to it.

## Mended, and a test fails without it

Each of these was run against the engine as it was, and failed there. `build/new_synths NAME` runs one.

| Unit | What | Before | Now | Test |
| --- | --- | --- | --- | --- |
| Spindrift | A note began with a flat step into both combs. Now one turn of the note itself, that swells and is gone, and a little dark noise. Under 200 Hz in the first 12 ms of A5 | -2 dB of all of it | under -12 dB | `bump` |
| Spindrift | The second comb stopped short of an octave over 3 kHz | 71 cents flat | 0 | `second` |
| Triphammer | A cam that misses bent the note that still rang | bent | stays | `miss` |
| Triphammer, Taproot | Let go on the very tick of the clock, they struck once more | 0.46, 0.53 | under 0.02 | `late` |
| Taproot | The four roots began at 2, 3, 2, 3 and not at what they are set to | the half of the note, 16 dB over it | the note, 10 dB over the half | `root` |
| Turnstile | IN TURN: how many sound for one key | 4 | 1 | `turn` |
| Turnstile | Another way of sharing, with four keys down: keys that are had | 1 | 4 | `turn` |
| Turnstile | The fourth oscillator's own way out stood still for a block | held | runs | `turn` |
| Vespers | The 4' at the top eight keys sounded an octave flat | -17 dB | under -60 dB | `top` |
| Vespers | A cord that is no number, once, silenced it for good | no number | sounds on | `mic` |
| Chandelier | TO ZERO, twelve keys in 48 ms: over one that is held | 1.7 times | under 1.12 | `zero` |
| Chandelier | How far the filter follows the keys, in one | was not there | there | `follow` |
| Roundelay | 160 quick notes, 32 beats behind: how many are sung | 64 | 160 | `canon` |
| Tandem | LOUD BY, turned as it sounds: its edge against its neighbours | 360 | 2 | `over` |
| Promenade | GATE, turned as it sounds | 1382 | 4 | `over` |
| Bellwether | A soft key slurred to a hard one | 3549 | 11 | `slur` |
| Sextant | KEYS and LEVEL both at the top | 18 dB | 12 dB at the most | `low` |
| Mayfly | The long cymbal, the middle of its spectrum as it rings | 7.7 kHz | 6.5 kHz | `drum_clones mayfly` |

## Mended by reading: no test fails without it

- **Brigade.** The bow is read before what is made good for it. The compander goes by the length of the block. The second line is
  waited for. The pails are emptied before a note from silence. Two tests were written, for the first block and for the second line, and
  the engine as it was passed both: the faults are in the code, and too small to be measured that way. The tests were taken out.
- **Chandelier.** The place of an arm that joins, the falling contours at a stop, TO ZERO read in the block of the key itself.
- **Waves that are chosen as they sound** go over in 4 ms in Chandelier, Promenade and Turnstile, and smoothly in Tandem, Snapper,
  Taproot and Triphammer. In the `over` test the engine as it was passes these too. They are there as a guard.
- **Sample rate.** Glides, meters and noise in Spindrift, Brigade, Bellwether, Roundelay, and the noise in Chandelier, Promenade and
  Turnstile, go by seconds and not by samples. The `rates` test now takes the mean of sixteen notes, since one breath is not like the next.
- **Vespers.** 8' and 16' fade out before the top of what can be heard, as the 4' did; tone and speech move without steps.

## How it starts

- **A little different each time.** Added for Taproot, Triphammer, Turnstile, Vespers, Chandelier (by UNWELL), Promenade, Spindrift.
  Brigade, Bellwether and Roundelay had something of the kind.
- **Nothing shrill.** What is over 5 kHz, in the loudest 20 ms of the phrase of tools/listen/new-synths.mjs: Tandem -14.4 to -16.2 dB,
  Cricket -13.9 to -20.4, Bellwether -16.7 to -20.8. Only the starting sounds changed, not the units.
- **Triphammer** was heard as muffled and even: its second oscillator starts as a square, the filter opens further, the cams differ more.
  Over 5 kHz, all through: -59 to -39 dB.
- Spindrift's unit starts as its rack does.

## Not so

- **Triphammer, the first oscillator bending the second too far.** `Vco::run` stops the step at .45 of a turn a sample.
- **The drum accent carried into another pattern** is so, but not in the engine: it waits in the panel's own state,
  `ui/kit/classic-drums.js:23` and `:86`, by the number of the step and not by the pattern. It is for claude/r3-faces-odd.

## Left

- **Chandelier's CPU.** Not made less. Best of a run, native, whole engine: 11.8 to 12.1 % plain, 14.0 to 14.3 % with oscillator 3 bending
  filter and pitch; the engine as it was gave 11.8 and 13.9. In the page it was 14.7 to 15.3 %, so the aim of under 15 % is not shown to be met.
- **Chandelier's slow oscillator**: its saws and its square go one way only. A choice, left as it is.
- **Cricket, Snapper, Tandem, Basement, Sextant** have no new variation in their attack. Basement's circuit was left alone, as asked.
- **Notes that end in their own time**: looked at only where a mend above touched it, not in all twenty.
- **Roundelay** was heard as 5 and **Jacquard, Sideboard** as 6 and 5.5: beside the queue, their sound is as it was.
- **Cricket's noise as a slow oscillator** is still not smoothed.
