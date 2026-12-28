# Joined voice, round two

**Lengthening the vowels cost the most words, even before any joins.**
Changing her pitch to middle C lost six matches in 32. Keeping that
pitch and extending just her vowels lost another nine. Rebuilding her
speech from other sentences cost six matches at her original pitch and
timing. These are separate losses measured against the same recording.

The new voice improves the five short lines. On the longer shared
phrases the evidence is mixed. I hear a clearer P in “pack” and a
clearer “stream”. “And run” still runs together. I knew the words
when listening. This needs a blind transcription.

## What was measured

PocketSphinx was unavailable here. Its original **6/23** still stands.
I trained a separate speech recogniser and ran it on the original WAVs
too. It happened to get 6/23 there, with different guesses and 26 edits
instead of 18. The scores below all use that one local recogniser.
They cannot establish a new PocketSphinx score.

There was no `build/sing/real`. **15/32 on flat speech** is the
yardstick. The first three rows are identical audio before and after.
The next two use the same five sentences, excluded together from the
movement pool, including the material that varies a hold.

| Five slt sentences | Exact before | Exact after | Edits before → after |
| --- | ---: | ---: | ---: |
| Her frames at her pitch | 21/32 | 21/32 | 11 → 11 |
| Her frames at C4 | 15/32 | 15/32 | 20 → 20 |
| C4 with her vowels extended | 6/32 | 6/32 | 42 → 42 |
| Other sentences' movements at her timing and pitch | 15/32 | 15/32 | 22 → 20 |
| Other movements on the sung plan | 8/32 | 9/32 | 43 → 38 |

For the first three steps, consonants stay in their original frames.
The third repeats a centre frame to reach each planned vowel length.
Two of the 38 labelled vowels have no voiced frame at all, including
“for” in sentence 3. Repeating the noise there sounds particularly bad.
The fourth step goes back to her pitch and label times. The fifth uses
the shared planner, one half-second C4 per syllable. It changes consonant
timing as well as the vowels. The third step is a stress test of a hold,
not a model of how a human would sustain a vowel.

The five sentences are Arctic a0003, a0005, a0018, a0030 and a0036.
See `build/sing/joined/ladder/local.json` for every guess, and
`before/ladder/local.json` under the same root for the baseline.
For example, in sentence 3 the scores in order were 8, 4, 2, 6 and 2
out of 11 both times. The old vocoder's saved copy also scored 8/11.
I found no word advantage for the old vocoder.

## Sung results

“Before” keeps the first search and fit on the new inventory and shared
vocoder. The input plans are identical in each comparison. “Original”
uses the saved first-round plans to separate the change of machinery
from the change of repertoire.

| Set | Exact before | Exact after | Edits before → after |
| --- | ---: | ---: | ---: |
| Original five lines | 7/23 | 10/23 | 27 → 23 |
| Shared lyrics | 13/62 | 14/62 | 83 → 89 |
| Shared lyrics with widen | 13/62 | 14/62 | 89 → 87 |

| Shared plan | Words | Before | After | Before wide | After wide |
| --- | ---: | ---: | ---: | ---: | ---: |
| clusters | 16 | 4 | 3 | 4 | 2 |
| fast | 12 | 5 | 4 | 4 | 5 |
| leaps | 8 | 0 | 1 | 0 | 3 |
| row | 18 | 3 | 3 | 4 | 3 |
| slow | 8 | 1 | 3 | 1 | 1 |

Scale is one AA over fifteen notes. It has no word score. Widening
traded words between lines. I would compare like with like in the
listening test. I verified that all twelve WAVs match rendering the
saved frames with the plan pitch and the indicated width, sample for
sample after peak scaling.

The local check trains a phone classifier on the other 1,127 slt
recordings. It uses 16 kHz sound, 25 ms windows and 10 ms steps. A
search chooses a sequence from 2,789 words using the shared dictionary.
The vocabulary includes the test words. It gets no word order, count,
boundaries, notes or reference text for a take. The classifier has heard
the source speaker and much of the material used to build the voice.
I used these lines to compare changes. The numbers are development
results, with no claim about listeners or unseen songs.

Exact words count matches on a minimum-edit alignment, including repeats.
Edits count substitutions, deletions and insertions. The search can
invent several words during one held vowel, so edits can exceed the
number of words. “Eye” for “I” also counts as an error. It got 0/5 on
the rebuilt “I had faith in them”, which sounded clear to me.

## What changed

* Shared analysis gave 679,901 frames from 1,132 recordings. There are
  30,267 accepted phones and 22,363 adjacent movements. No local
  vocoder or note planner remains.
* The old search gave cheap joins to cuts that threw away a whole half.
  It now measures the jump against the neighbour even there. It favours
  consecutive movements when they fit. Both halves came from the same
  source phone 57 times, up from 31.
* Weak AH now selects AX. I matched dictionary stress to Arctic labels
  and preferred the same stress on both sides. Among 154 vowel halves,
  48 known stress mismatches and one unknown became zero of either.
  A label match is still an estimate of the stress she actually spoke.
* The search checks the whole selected side for unvoiced sound. In “at”
  on slow, the first voiced frame moved from 120 ms after the beat to
  5 ms. For 100 halves of stressed vowels lasting at least 120 ms, the
  count below −25 dB in the strongest centre band fell from nine to three.
  Ten still came from phones shorter than 60 ms.
* A hold spends more time near the stronger centre, then follows the
  exit movement. All 17 glides begin on the nearest planned frame.
  At high pitch the voice adds up to 6 dB of her own breath in voiced
  frames outside stops. Listen for excess hiss. Lowering vowel middles
  by 4 dB alone did not consistently help the earlier trial.
* The search measures the release and checks the preceding sound.
  The first P of “pack” came from after S with 25 ms left after the
  burst. The final choice has 75 ms. Smoothing a missing transition
  now leaves the stop alone. All 47 selected releases retained the
  original noise frames from the detected burst to the planned stop
  end, up from 44. This checks preservation, not detector accuracy.

The largest fitted edge fell from 30.96 to 9.95 dB. The worst remaining
edge is D near 6.68 s in clusters. The largest nearby jump is 21.99 dB
at the T of “to” in leaps. The fitted edge there is 2.57 dB. See
[the measurement notes](README.md) for the difference.

The independent pitch check found 6,821 of 6,858 steady vowel windows
within 35 cents, down from 6,828. Two windows had no estimate. The
95th percentile among tracked windows rose from 6.3 to 9.4 cents.
Fast accounts for 17 misses. A correlation peak can also be an octave
off. The pitch track itself is unchanged.

## What to listen for

Start with `ladder/3-own.wav`, then `3-flat`, `3-held`, `3-rebuilt`
and `3-sung`. Compare “twentieth”, “two” and “shook hands”.
Try `ladder/30-rebuilt.wav` before trusting the word counts.

In `shared`, listen for P versus B at the start of fast, the end of
“sixth” before “bridge” in clusters, and three distinct Rs in row.
Does “snow” keep its vowel until the glide? Does “I” survive the high
leap? Compare wide and narrow for the S sounds and the hiss on long
notes. For a fair word test, have a listener write down a single
unlabelled take before showing the lyric or playing the other version.
