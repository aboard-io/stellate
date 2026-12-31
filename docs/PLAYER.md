# Modeling the player

A real player carries something from one note to the next: a bow with some length left, a breath running out, a hand that has to reach. The modelled instruments do too. This says what the player does, how the engine works it out and what it leaves out.

To hear it, choose Nylon Guitar and play two notes near each other, first with a gap and then joined. Turn **Player** down to nothing and play them again.

| Instrument | What carries over | Listen for |
| --- | --- | --- |
| Grand piano | Which hand and finger, how far it moved, how the soundboard still rings | Repeated notes a little lighter, and high notes less hard |
| Guitar | Which strings are busy, where the hand is on the neck | An open string that goes on ringing. A small noise when the hand moves |
| Bowed strings | Which way the bow goes and how much is left | A joined note uses the same bow. Long ones turn round |
| Winds and brass | How much breath is left | A short gap softens the start. A rest brings the breath back |
| Organ, accordion | How much air the held keys use | A big chord makes the wind sag |
| Material | The same bow and breath | Both change what the material does |

**Player** is how much of this there is, 0 to 100. **Handling** is the noise of contact: fingers, rosin, keys or hammer, by instrument. A new sound from the modelled presets has Player at about 50. An older song has it at 0, and sounds as it did.

## Rules in the engine

The score decides when, which and how hard. The player only decides how that is played. It adds no notes and moves none, but for the few thousandths of a second a chord's fingers take to land.

- Each track has one `Performer` ([Performer.h](../src/stellate88/Performer.h)) for its sound. A new sound starts a new one.
- Notes within 30 ms are one stroke, unless they are joined. So a very quick ornament can be taken for a chord.
- The feeling of being joined fades over 360 ms, and a rest over 550 ms starts afresh.
- The variation in touch is worked out, not random: the same notes sound the same each time.
- A lane you draw wins. A drawn bow speed takes over from the player's bow.
- Some things are fixed when the note starts. Moving Player during a held piano note does not change the hammer that has already struck.
- With Player at 0 it still keeps track, so you can turn it up while a key is down.

On the piano each hand reaches an octave with up to five fingers. On the guitar it looks for free strings, reach and four fingers, or a finger laid across. If no hand could play it, it still plays the notes you wrote.

## The touch

A listener that heard every model alone in a song said much the same of nearly all: every stroke is alike, and held notes stand still. It was right. The same grand piano key struck ten times gave ten copies of one sound, to the last sample. Three things were wrong: 105 of the 165 model sounds had Player at 0; what the player did to a stroke came to under half a dB; and struck things and reeds had no player at all.

So there is one touch for all of them ([Touch.h](../src/stellate88/Touch.h)). It is worked out from the song's seed, the track and the note's place in the song, never from a count of what was played before. So a song plays the same every time, at any block size or sample rate, from any bar, after a stop or a jump, and an export is what you heard. Each time round a loop is a new passage of time with strokes of its own, and a host's loop is the same as ours. One thing still differs: a slide or a slur from the last note into the first is heard where our loop comes round and not where a host's does. Keys that fall at one moment are taken in one order: first those let go, then the chord from the bottom up.

**A stroke** is one throw of an arm that drifts and puts itself right.

- How hard, with what and where. The three move together a little: a harder stroke is a brighter one.
- Quick strokes go down and up, thumb and finger, right hand and left. The second is weaker and lands in another place. The two lie either side of what is written. After a third of a second the hand is ready again, and a stroke alone is neither the strong one nor the weak.
- Each partial is a little its own at every stroke, more so if the string or bar still moved from the last.
- In a chord the arm is shared and each finger is a little its own, in weight and in time: up to 10 to 16 ms on keys, 28 on an accordion. The time is settled when the note is scheduled: it lasts as long as it was written to, and the MIDI output has the same spread. A chord you play yourself comes when you play it, and a clip's when it was recorded.

**The mean stays put.** A player moves each stroke but not the sound's level: some two hundred strokes together are within .3 dB of the same sound with Player at 0, soft, medium and loud, so a mix keeps its balance when Player is turned. What would add level gives it back: the spread of the partials, the two halves of a bar that beat, a string left ringing longer. `s88touch` holds fourteen sounds to it. The pitch keeps its middle too: a trumpet's lips go with the breath as it swells, and a picked bass's sharp start falls at the string's own rate.

**A held note** is one breath or one bow. The pressure comes on, leans, tires and tapers over the written length, and level, tone and a few cents follow it. Most notes swell and settle. Some are leaned on at once, some grow all the way. A note too short for that has none of it. A slur carries the pressure over from the note it leaves. While the pitch is between two notes the pressure eases and the tone darkens. Vibrato waits for the note to settle, and no two waits are alike.

**A bellows** is one for the whole instrument. It goes out and in, turns near a bar line (every one or two bars, or halfway, by the tempo), and dips as it turns.

**A bar or a pan** rings in pairs a hair apart, so it beats as metal does. The blow is shared between the two, so the bar gives under the mallet as it did.

**A section** is people: each desk has its own moment, weight, vibrato, swell and turn of the bow. The turns are counted in time from the note's start. Many bows are steadier than one, so a section's strokes differ by half as much.

Player is the depth. At 50 (100 for bowed strings) it is a natural player, at 100 a loose one, at 0 none of it is there and the sound is the old one to the last bit. The tabla, the guqin and the singer have players of their own and take none of this.

The Real and Before columns preserve the original study with `tools/listen/spread.py`. Now gives [WebAssembly engine renders](../tools/listen/open/engine.tsv) with the pre-refit gesture curves across five keys and three velocities, rounded here. The [open comparison](../tools/listen/open/README.md) uses seven decimal places and separate recordings. The first table gives the median difference in dB between two strokes meant alike for loudness, the first 40 ms and the next 260 ms.

| | Real | Before | Now |
| --- | --- | --- | --- |
| Upright piano | .5, 2.9, 3.1 | .2, 1.2, 1.8 | 1.039, 1.498, 1.725 |
| Grand piano | the upright's | 0, 0, 0 | 1.043, 1.807, 1.889 |
| Electric guitar | .7, 2.0, 2.4 | .2, .8, 1.2 | 1.302, 2.790, 4.247 |
| Finger bass model, plucked upright reference | .9, 2.7, 2.5 | .3, .7, 1.0 | 0.989, 2.434, 2.760 |
| Steel pan | .8, 3.2, 3.3 | .1, .6, .3 | 1.094, 1.356, 1.763 |
| Hand drums | 1.4, 3.5, 3.0 | .1, .4, .3 | 1.500, 2.324, 1.348 |

And how far a held note of three seconds moves, slowly, from its softest to its loudest, in dB:

| Level, tone | Real | Before | Now |
| --- | --- | --- | --- |
| Trumpet | 3.5, 6.2 | .6, .2 | 2.734, 2.049 |
| Trombone | 2.5, 2.1 | .6, .3 | 3.552, 1.959 |
| French horn | 1.5, 3.3 | .6, .3 | 3.256, 2.414 |
| Tuba | 4.4, 3.1 | .9, .8 | 3.220, 2.883 |
| Flute | 3.8, 7.8 | .7, .9 | 2.508, 3.644 |
| Clarinet | 2.8, 10 | .5, .5 | 1.679, 3.710 |
| Alto saxophone | .9, 6.8 | .5, .4 | 1.414, 4.495 |
| Bassoon | 1.7, 4.0 | .5, .2 | 2.792, 1.294 |
| Accordion | | .3, .5 | 1.888, 1.947 |
| Bandoneon | | 0, 0 | 2.257, 0.683 |
| Harmonica | | 0, 0 | 1.324, 0.829 |

**A horn’s edge can move independently of its loudness.** The following changes were made in the original study.

- The tone opens as the breath leans, and wanders by itself. The loudness that would bring is taken off again.
- The lips tremble, by half a cent to a cent, 8 to 40 times a second. The breath behind them does so a little.
- The bell sways, so the walls' echoes come and go, and each partial goes its own way.
- A trumpet's vibrato has its own depth and pace each time. A trombone, a horn and a tuba are held almost straight.
- Each tongued note is a little brighter or duller than the last, and a few cents off it.

A held second, by speed, 0.7 to 3, 3 to 8, 8 to 18 and 18 to 40 times a second (`spread.py tremble`):

| | Real | Before | Now |
| --- | --- | --- | --- |
| Trumpet, brightness, dB | .48, .35, .26, .14 | .07, .20, .05, .02 | 0.467, 0.393, 0.138, 0.085 |
| pitch, cents | 1.6, 1.1, .9, .4 | .8, 4.1, .1, .1 | 1.102, 2.716, 0.454, 0.412 |
| French horn | .43, .19, .11, .08 | .21, .12, .02, .03 | 0.288, 0.247, 0.123, 0.088 |
| | 1.5, .9, .5, .6 | .6, 2.5, .1, .1 | 1.156, 0.554, 0.468, 0.716 |
| Trombone | .34, .22, .26, .25 | .15, .14, .04, .03 | 0.362, 0.266, 0.218, 0.109 |
| | 2.3, .9, 1.0, .9 | .4, 4.0, .1, .1 | 1.140, 1.789, 0.902, 0.912 |
| Tuba | .73, .71, .36, .17 | .37, .21, .02, .03 | 0.304, 0.221, 0.122, 0.059 |
| | 2.5, 1.4, .7, 1.1 | 1.0, 2.6, .2, .9 | 0.892, 0.726, 0.578, 1.259 |

One note of a run against its neighbours (`spread.py repeats`), with brightness in dB and pitch in cents. All engine runs repeat one pitch. The historical French horn and trombone recordings change pitch and have no comparable engine run here.

| | Real | Before | Now |
| --- | --- | --- | --- |
| Trumpet, one pitch | 1.5, 9 | .7, .9 | 1.397, 5.121 |
| French horn, phrases | 3.6, 13 | .7, .9 | 1.313, 6.234 |
| Trombone, phrases | 2.7, 16 | .7, 1.6 | 1.387, 3.964 |
| Tuba, one pitch | 1.1, 7 | .8, 3.8 | 1.377, 5.074 |

A listener that did not know which was which could seldom tell the two apart: of 50 hearings, in songs and made-up phrases, it called 29 the same, 10 for the new and 11 for the old. It turned down a version whose breath leaned less, as in the single recorded notes, 8 to 4: in a line it wants the note to lean. What it still names is the front of each note. The cornett was heard and approved as it is, and takes none of this.

**The reeds' and the flutes' tone** differs from one tonguing to the next, and wanders under a held note. Their breath, pitch and vibrato were as uneven as real ones already. Only the brightness was too alike, so only it is changed. A flute's lip aims its jet a little anew each time, which sets the second partial. One note of a run against its neighbours, brightness in dB (`spread.py repeats`):

| | Real, one pitch | Before | Now |
| --- | --- | --- | --- |
| Flute | 2.2 | .6 | 1.011 |
| Clarinet | 2.2 | .7 | 2.422 |
| Bassoon | 1.4 | .6 | 1.518 |
| Oboe | .8 | .4 | 0.521 |
| Alto saxophone | .6 | .5 | 0.841 |

The original study limited the flute’s variation because a wider aim bent its pitch too far. In 40 hearings the listener called 33 the same, 4 for the new and 3 for the old.

**A bow comes on.** A real stroke takes the string at once and then gathers speed over a quarter of a second, and no two do it alike. Ours were at full strength in 60 ms, every time. The open comparison places all four families’ attack measurements within the observed take ranges. They also differ in how soon the string catches and in how much of the top the bite has. The arm gives back over the whole note what it loses at the start, so a line is as loud as it was. A slurred note is under a bow that is moving already and has none of this. How far a note is under its loudest, in dB, 45, 60, 100 and 160 ms in:

| | Real, two libraries | Before | Now |
| --- | --- | --- | --- |
| Violin | 8, 7, 5, 3 and 9, 7, 4, 4 | 5, 3, 2, 1 | 9.416, 7.945, 5.564, 3.922 |
| Viola | 9, 7, 5, 4 and 10, 7, 5, 4 | 4, 3, 1, 1 | 10.252, 8.902, 6.505, 4.352 |
| Cello | 7, 6, 4, 3 and 11, 9, 6, 4 | 4, 3, 2, 1 | 5.843, 4.595, 3.534, 2.244 |
| Double bass | 6, 5, 3, 3 and 12, 9, 6, 4 | 10, 8, 4, 2 | 6.020, 3.254, 1.559, 0.995 |

**A held bow moves along the string**, and the hand is never at one weight, so each harmonic goes its own way. The vibrato starts sooner or later, wider or narrower, and at a speed of its own. Where a score asks a note to grow or fade, the hand wanders half as much, or one swell in four is lost in it. How far the harmonics of a held note move, slowly, in dB: the first three, the next four, the eighth to the twelfth.

| | Real | Before | Now |
| --- | --- | --- | --- |
| Violin | 5.3, 8.0, 9.4 | 2.1, 2.4, 4.4 | 3.593, 3.354, 8.326 |
| Viola | 4.3, 6.4, 9.6 | 2.1, 2.2, 2.4 | 4.217, 3.922, 4.210 |
| Cello | 4.6, 5.3, 6.9 | 1.9, 2.7, 4.0 | 2.638, 2.643, 5.982 |

The double bass was tried and left as it was: a listener who did not know which was which liked the old one better. The viola's preset now has Player at 100, as the violin's has (it stood at 58, and its held notes moved a third as far as real ones). Heard blind it won 5 to 1. The cello and the double bass stay at 58: at 100 they lost 5 to 1 and 6 to 0, for a high whistle that comes and goes over the note, and at 76 the cello was even, 3 to 3. The viol and the other fiddles were not measured and are as they were.

## The measurements

The [open fit](../tools/listen/open/README.md) takes every point of 15 soft or firm profiles from the median of matched Iowa, TinySOL and VSCO takes. Firm viola has only one qualifying session and guitar has no matching takes. Those three profiles and both cello profiles keep the Philharmonia values. The old cello points all fall inside the open ranges. The [blind trial](../tools/listen/open/listening.tsv) of the measured replacements yielded two old, two same and zero new for cello, so both replacements were declined. [Bowed bass viol](../src/stellate88/BowedModels.h) shares the cello points. Viola and double bass use their own. The eight time points are design choices.

The original Philharmonia fit used 2,399 notes on 19 December 2026 and tested on 610 others. These errors describe that earlier fit only.

| The curve used | Average error in level over the first 350 ms |
| --- | ---: |
| One curve for everything | 0.178 |
| One for each instrument, soft and loud | 0.130 |

This says how well the curves describe the recordings. It does not say how real the engine sounds. The 610 may include the same players as the 2,399.

[fit_gestures.py](../tools/model_lab/fit_gestures.py) reproduces the original study. The [guitar replay](../tools/pluck/pluck_round3.md#why-the-16-onset-values-are-separate) reproduced all 16 levels from 27 soft and 29 firm notes, with seven and eight held out. To rebuild the current header, follow the [open fit instructions](../tools/listen/open/README.md#reproduce).

## What it leaves out

- It knows what has been played and not what comes next, so it cannot shape a phrase toward its end.
- Piano fingering is a set of rules, not learned from players.
- An organ's sag counts keys held, up to six, and not the pipes.
- The sounds of contact are made, not recorded.
- Drums have their own way of doing this.

## Check it

```sh
node tests/performer.test.mjs
node tests/string-contact.test.mjs
cmake --build build/native --target s88touch && build/native/s88touch
c++ -std=c++17 -O1 -Isrc -Isrc/stellate88 tests/performer-state.cpp -o build/performer-state && build/performer-state
```

The first plays ten sounds and checks sharing, finger release and recovery after 36 keys at once. It takes about half a minute. The second checks strings, damping and pickups. The third checks the touch: at four block sizes and rates, from a later bar, after a stop and round a loop. The fourth checks strokes, breath and reset at three sample rates.
