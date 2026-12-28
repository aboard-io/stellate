# Joined voice, round three

Start with `build/sing/joined/third/compare.wav`. Each excerpt plays
twice, [round two](SECOND.md) first. The three Rs play as a group.
The complete plain and widened takes are in `second` and `shared`.

I hear a sharper P, three clearer attacks in “row” and less hiss on
the high notes. I still have trouble hearing all of “sixth”. The high
“I” in leaps sounds more like a flute than a word. I knew the lyrics
when listening.

## Ten places to compare

I included the five reported trouble spots, then took the five largest
remaining jumps at fitted edges across all six plans. A weak consonant
can disappear without making a big jump. Times are seconds in the
full take. The last five rows give the old and new cut times.

| Phrase and time | Sounds | Before → after, dB | What went wrong and what changed |
| --- | --- | --- | --- |
| fast 0.100–0.185 | P–AE, pack | initial rise 13 → 18 | Air built up too gradually. Keep a quiet closure, a distinct burst and 45 ms of release. |
| row 0.100–0.150 | rest–R–OW | R contrast −17.4 → −2.1 | The only initial R spent much of its time in silence. Start closer to a voiced R centre. |
| row 0.850–0.900 | OW–R–OW | −1.4 → +4.9 | The first OW ran into the second. Use a whole R leading into OW. |
| row 1.600–1.650 | OW–R–OW | −5.0 → +3.3 | The shorter third note lost the R resonance. Use the same clear movement at the written pitch. |
| clusters 4.355–4.580 | S–TH–B, sixth bridge | TH −54.4 → −42.8, B cut 8.39 → 0.09 | The TH faded into the B closure. Use audible friction without borrowing a vowel, then keep the B release. |
| clusters 6.675 → 6.685 | R–D–S, yard sparks | 9.95 → 8.38 | Only 30 ms for D. Keep the closure before the release. Still the largest cut. |
| slow 14.235 → 14.250 | AE–T–AO, at all | 9.93 → 5.48 | The hum stopped abruptly. Let it fall before the burst. |
| clusters 7.605 → 7.630 | S–T–TH, glimpsed through | 9.00 → 1.13 | The cut fell at the start of T. Choose a release short enough to leave room for the closure. |
| fast 3.015 | IH–T–G, it goes | 7.72 → 5.68 | Two stops crowd the vowel exit. Squeeze the quiet part and keep the T release. |
| clusters 8.920 | K–W, thick woods | 6.82 → 5.48 | No matching movement. Start W from the end of K without smoothing the burst away. |

The first five rows use the plain WAVs. I measured power in 5 ms
blocks with a fourth-order Butterworth bandpass in both directions.
For P I took the biggest rise in 2–7.4 kHz in the first 30 ms.
For TH I took the median in that band. For R I compared 1.4–2.15 kHz
at 10–45 ms and 100–200 ms after each R starts, using medians.
That band is a clue to R, not a transcription test.

The other numbers are [fitted edge jumps](README.md#join-measurements).
The three R cuts fell from 7.39, 3.15 and 3.15 to 5.80, 1.71 and
1.71 dB. To complete the ten largest old cuts by that measure alone,
P–Y at 6.425 in clusters fell from 6.69 to 5.22, K–R at 5.825 went
from 6.06 to 6.04 with a continuous source, and the R of “run” at
1.425 in fast fell from 5.86 to 5.25. K–R barely changed.

## Timing and source

I analysed all 1,132 slt recordings again. The inventory contains
679,901 frames, 30,946 accepted phones and 23,460 adjacent movements.
I removed the high-note breath boost and the shuffled hold fragments.
The saved second-round frames never entered synthesis.

I compared the old fit and the ladder fit on the same new inventory,
with the same search, pitch, renderer and no boost. On plain WAVs the
old fit passed the held-vowel test only on scale. The ladder passed
all five eligible phrases. It stretched quiet lead-ins too, delaying
a vowel by 444 ms on slow and 165 ms on row. I kept the ladder's
shared timing and interpolation, limited extra vowel time to the
voiced centre and reserved each stop's release. The final worst late
starts on those phrases are 19 and 35 ms.

All 47 releases retained their measured noise frames. All 17 glides
start on the nearest planned hop. All 154 vowel halves matched stress.
All 6,858 steady plain-WAV pitch windows were within 35 cents, worst
24.25 cents. This excludes moving pitch. Both widths of all six WAVs
match rendering the new saved frames sample for sample after scaling.

## One voice

I measured the WAVs again, independent of their saved synthesis frames.
For each vowel I compared its centre with the preceding occurrence of
that vowel in the phrase. This separates a change of person from a
change of vowel as far as possible. There are 38 pairs. Scale has one
AA over fifteen notes, so it has no syllable pair. I also compared
breath between all 71 successive syllable pairs, including unlike vowels.

The only usable short reference I found here was the three sung
syllables around 5.49, 5.91 and 6.34 s in `ui/clips/bert.mp4`
(*Duck and Cover*). Their two changes were 3.41 and 4.19 dB in colour,
10.24 and 6.01 dB in breath. **This is a provisional upper bound.**
The soundtrack includes accompaniment and recording noise. Two pairs
cannot establish the normal range of one unaccompanied singer. The
ladder's solo VocalSet recordings were outside this workspace.

All entries below are maxima in dB, plain before → after.

| Phrase | Repeated vowel colour | Repeated vowel breath | Adjacent breath |
| --- | ---: | ---: | ---: |
| clusters | 8.75 → 2.97 | 6.70 → 3.79 | 9.79 → 4.01 |
| fast | 6.97 → 2.76 | 13.60 → 3.29 | 8.07 → 8.90 |
| leaps | 6.06 → 3.54 | 6.39 → 4.68 | 4.56 → 4.93 |
| row | 6.68 → 3.31 | 6.50 → 7.48 | 8.57 → 9.32 |
| slow | 5.55 → 2.14 | 4.02 → 2.18 | 6.52 → 6.74 |

The widened maxima across the phrases were 8.73 → 3.66, 13.44 → 7.53
and 9.89 → 9.16 dB respectively. Both widths now fall below the
reference maxima. Some breath changes grew, especially in row.
Listen to “gently down” and “stream” before deciding.

[The measurement](colour.py) uses seven 40 ms windows around the
middle of the vowel before any glide. Colour is the RMS difference
in the level-normalised harmonic envelope on 24 log-spaced points
from 350 to 4,200 Hz. Breath is the change in the fraction of power
that fails to repeat one period later, filtered to 270–4,500 Hz.
Movement and room sound can raise it too. The search checks the
harmonics at the sung pitch. The renderer brings each vowel towards
slt's own median shape, broadens narrow low resonances and keeps
breath in proportion to the adjusted tone, leaving the edges alone.

## Shared tests

**Every original-plan run failed arrival.** The plans store a note
index. The arrival test reads it as MIDI pitch. For example, the first
row note is index 0, MIDI 60. I left the plans, tests and thresholds
unchanged. The second arrival column uses the same runner with
`note = plan.notes[note]` in memory for non-rest phones. All applicable
tests then passed on all twelve files. This lookup also affects which
joins the person test considers. Scale still has just one nucleus.

| Phrase | Arrival median ms, original | With lookup | Latest beat ms | Flutter ratio | Worst 30 ms vowel jump, dB | Spike ratio |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| clusters | 410 | 10 | 55 | .59 / .53 | 2.83 / 2.85 | 3.72 / 3.80 |
| fast | 245 | 20 | 18 | skipped | 4.85 / 5.07 | 7.14 / 6.18 |
| leaps | 665 | 15 | 38.33 | .67 / .64 | 3.35 / 3.49 | 4.84 / 5.03 |
| row | 200 | 5 | 35 | .63 / .58 | 5.19 / 5.21 | 5.47 / 5.76 |
| scale | 8500 | 15 | 40 | .34 / .33 | 2.99 / 2.81 | 4.49 / 4.67 |
| slow | 1925 | 15 | 19 | .45 / .44 | 3.73 / 3.72 | 4.51 / 4.52 |

Pairs are plain / wide. Single figures apply to both. Beat and seams
passed throughout. Person passed on clusters, leaps and row and
skipped the others. Alive passed everywhere except fast, which had
no eligible hold. The JSON results in `build/sing/joined/third` use
`shared-` for the original plans and `midi-` for the lookup.

## What to listen for next

* Try to write down “bag and run” at speed. The D and R can sound
  like one sound. The biggest jump near a cut is 23.43 dB at 1.010
  in fast, around the B release. The cut itself is 3.82 dB.
* Listen for the D in “yard”, then TH–R at 7.710 in “through”.
  That second cut is now 7.63 dB. Compare the wide S and SH sounds.
* The worst measured jumps inside vowels are the third “row” glide
  at 1.975 and “little” at 0.670. Check whether the glide sounds like
  another syllable. On slow listen for two recognisably related OWs.
* On leaps, compare “high”, “I” and “fly”. On scale listen for a
  change of singer at the top. A stable pitch alone cannot settle either.
