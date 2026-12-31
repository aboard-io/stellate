# Genre Slider

Move any song from its own writing (`0`) to another genre's manner (`100`), or to a mixture of
two genres (such as Jazz and Dastgah). At `0` the song is unchanged to the bit. At every point
in between, each musical layer crosses on its own musical units—never by crossfading notes—while
the tune stays recognisable.

## Playing and comparing

The left end names the starting genre. For an unlabelled score the band estimates it from
the tempo, scale, swing and instruments. Choose the right end in the genre finder, then
choose **Mix with** for a second genre. Play uses the song transport. Changes and comparisons
take effect at the next bar while playing. During a drag, the ruler follows the pointer
and the score updates after 110 ms of rest or on release. One undo reverses the drag.

A dot marks the centre of a layer’s window. Dragging it moves the window, compressing
the half that reaches either end. For example, `band.sliderCross layer="feel" value=40`
puts Feel halfway across at 40%. Tap the layer name to hold or release it.
`band.sliderCompare on=true` monitors the original and `on=false` returns to the edit.
Moving the master to zero releases holds and restores the original. Reset also restores
the default crossings. Keep makes the edit the new starting point.

## Separating the tune from its dress

Before any layer moves, the slider finds the song's tune:

- **Lead line.** The lead chair (`membersOf(song)` role 3), or the highest-pitched melodic track
  when a song has no band roles (such as a two-hand keyboard score). On polyphonic tracks, the
  top note at each onset is the tune; inner notes are accompaniment.
- **Kept skeleton.** Strong-beat notes (downbeats and primary group accents of the source meter),
  the direction of intervals between consecutive strong-beat notes (contour), and phrase-end
  cadence arrivals (every 2–4 bars and section ends).

When harmony changes, the lead tracks’ chord follow switches to `OFF`. The scale layer
chooses a sequence of nearby scale pitches for the accents, favouring the original
directions over a series of independent roundings. The tuning travels as a keyed scale
in cents. At full retuning, individual pitched tracks inherit it from the song.

## Mixing two genres as a target

A target is one genre `A`, or `A` mixed with `B` at weight `w` (`0..100%`):

- **Scale and tuning:** if either genre defines a microtonal tuning or modal scale (`SHUR`,
  `HOMAYUN`, `CHAHARGAH`, `HIJAZ`, `PELOG`) with weight `>= 25%`, the mixture adopts it.
- **Tempo and swing:** tempo interpolates in log-BPM; swing blends toward the more swung genre.
- **Drums, bass, harmony:** the primary genre supplies the groove and chord richness when the
  secondary is drumless or drone-based (so Jazz + Dastgah keeps a jazz rhythm section under a
  Shur mode and quarter-tone tuning).
- **Ornaments and instruments:** dials merge by weight; chairs split between rhythm section and
  colour instruments once `w >= 35%`.

## Layers, order, and crossing rules

The master slider (`0..100`) drives eight layers in order. Each layer maps the master value
through its own window `[start, end]` to a local `0..100` position, and any layer can be **held**
(fixed at its own value, including `0`) independently of the master.

| # | Layer | Window | Crossing rule (by musical unit) |
| - | ----- | ------ | ------------------------------- |
| 1 | **Feel** | 5–55 | Log-BPM scales smoothly across the window. Swing engages from 20% and adopts the target `swingDiv` at 50%. Meter switches discretely at 50% using the accent rules below. |
| 2 | **Drums** | 10–60 | Enters by kit role, never by volume fade: 20% timekeeper (hat/ride/rim), 40% + backbeat (snare/clap), 65% + kick, 85% + fills and ghosts. Adds a drum track if the source has none; thins in reverse order toward a drumless target. |
| 3 | **Bass** | 15–65 | 0–33% keeps source bass; 33–66% keeps strong-beat roots with target articulation; 66–100% writes the target bass style (walking, drone, tumbao) against the active harmony. |
| 4 | **Harmony** | 25–75 | Reharmonises under the kept tune. 25–60%: respells chords on the same roots in the target's chord vocabulary where strong-beat tune notes do not clash by a minor 2nd. 60–100%: substitutes target progressions (e.g. `ii-V-I`, modal pedal) only on bars where every strong-beat tune note is a chord tone or legal tension (9th/11th/13th); phrase ends resolve home. Updates comping rhythm and chord follow. |
| 5 | **Scale & tuning** | 35–85 | Anchors the tonic/final (degree 0) and witness note (*shahed*, e.g. 4th in Shur, 5th in major/Homayun). 35–65%: shifts characteristic degrees only. 65–100%: maps every pitched note to the nearest target degree (breaking ties by contour direction) and installs the target `tuning` (e.g. `SHUR` with 150-cent koron 2nd). At 100%, zero notes lie outside the target scale. |
| 6 | **Ornament** | 45–90 | Scales target performance dials (`graces`, `trills`, `turns`, `melisma`, `slides`, `bends`, `tremolo`, `lilt`, `swells`, `accents`, `rubato`). Attaches ornaments to weak beats and held notes (`l >= 2`) without removing strong-beat skeleton notes; rubato writes a phrase-anchored tempo curve. |
| 7 | **Instruments** | 55–95 | Hands over one chair at a time in role order (drums at 20%, bass at 45%, chords at 70%, lead at 90%), switching at phrase/section boundaries during handover and matching loudness with `SOUND_TRIMS`. |
| 8 | **Form & mix** | 65–100 | Applies target sends (`song.fx`), track sends/EQ/inserts/pan, and Main strip `mix` (`glue`, `tape`, `monoHz`) from 65%; shapes section-level dynamic arcs and form markers from 80% without dropping tune sections. |

### Meter accent-mapping rules

When source and target meters differ, bar steps remap monotonically at `feel >= 50` so downbeats
and phrase endings land on target strong beats without dropping notes. If a pattern would
grow beyond the machine’s 256-step limit, the song keeps its source meter.

- **3/4 → 4/4** (`12 → 16` steps): beat 1 expands to beats 1–2 (`[0..3] → [0..7]`, doubling
  subdivisions); beat 2 maps to beat 3 (`[4..7] → [8..11]`); beat 3 maps to beat 4
  (`[8..11] → [12..15]`). Downbeat stays on 1, beat 2 lands on strong beat 3, beat 3 leads in on 4.
- **3/4 → 6/8** (`12 → 12` steps): beat 1 maps to dotted pulse 1 (`[0..3] → [0..5]`); beats 2–3
  compress into pulse 2 (`[4..7] → [6..8]`, `[8..11] → [9..11]`), placing accents on steps 0 and 6.
- **4/4 → 3/4** (`16 → 12` steps): beats 1–2 stay on beats 1–2 (`[0..7] → [0..7]`); beats 3–4
  compress into beat 3 (`[8..15] → [8..11]`).
- **4/4 → 6/8** (`16 → 12` steps): beats 1–2 map to pulse 1 (`[0..7] → [0..5]`); beats 3–4 map to
  pulse 2 (`[8..15] → [6..11]`).
- **Other meters (`N → M`):** source beat starts map to target `pulse.starts`, scaling inner
  subdivisions monotonically with minimum note length 1 step.

## Determinism, identity, and limits

- **Deterministic:** `(song, target, layers, seed)` always produces the same output song and plain
  account of changes. Moving back to `0` returns the original song bit-for-bit.
- **Simplifications on the Iranian end (to check by ear):** `SHUR` tuning uses a fixed 150-cent
  koron 2nd without directional or gusheh-specific inflection; the slider keeps the input tune
  instead of composing a radif/gusheh progression; jazz voicings over a koron 2nd can beat on
  piano patches; trills and slides approximate *tahrir* and *riz* without glottal breaks; and
  oud, violin, and world kit stand in for tar, setar, kamancheh, and tombak.
