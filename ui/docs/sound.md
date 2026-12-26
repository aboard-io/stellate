# The sound of a track

<!-- guide -->

The sound of a track is four operators, a filter, and envelopes that shape each note. An operator is a source of tone, such as a wave, a string model or a recording. A sound can also have LFOs, a chip and a driver, which move its values.

## Purpose

This chapter covers the parts that every sound has. It describes the tab **Devices** of a track, then the four operators and how they are joined. On the screen an operator is called a layer.

To pick a finished sound, see [Choosing a sound](tracks.md#choosing-a-sound). The filter, the models, the voices, the recordings and the cubes have [chapters of their own](#related-topics).

## The tab Sound

To see the sound of a track, click the name of the track, and then the tab **Devices**. It opens under the song, with the instrument, the effects, the equaliser and the channel from left to right, in the order in which the sound goes through them.

The instrument shows its picture and a few settings: **Envelope**, the level, pitch and touch of its first layer, **Filter** and **Sweep**. They are the ones that change a sound the most. **All settings** shows the rest, a box for each part of the sound. It stays on when you go to another track, until you press it again.

![The first boxes of the tab Devices, with All settings on: 1 chooses another sound, 2 All settings, 3 the menu of the sound, 4 the place in a wave cube, 5 a layer, 6 the rest of its settings](img/sound-tab.png)

Table: The boxes of the tab Sound

| Box | Function |
| --- | --- |
| The instrument, with the name of the sound | Shows the place in a [cube](cubes.md), or [the picture of a modelled instrument](models.md#seeing-the-instrument-and-placing-the-microphones). **Replace** opens the [other sounds](models.md#choosing-a-model-as-a-preset). |
| One box for each layer | Sets its level, pitch, place and copies. **More** has the kind of layer and the controls of its own. |
| **Playing** | Sets glide, length and accent. **More** says how the layers are joined. |
| **Filter** | Sets how bright the sound is. See [Filters](filters.md). |
| **Shape** | Sets how a note starts and ends. |
| **Colour** | Adds drive, grit, age and width. |
| **Envelope** | Draws the shape of a note as a line, for any layer. |
| **What moves what** | Lists [the movements](modulation.md) of the sound. |
| **Which keys play it** | Keeps the sound to [a part of the keyboard](tracks.md#splitting-the-keyboard-with-zones). |
| **Limits on the song** | Holds the whole song to the memory and the speed that you choose. |
| **EQ** and **Channel** | Set the tone, the level and the place of the track in [the mix](mixing.md). |

The three dots of the instrument open its menu. **Edit sound…** opens its layers in [NEURON](models.md#neuron), **Save preset** keeps it as your own, and **Tuning** sets its [tuning](tunings.md).

Drag a control to the right for more and to the left for less. Hold Shift for small steps, and double-click to go back to the usual value. [Making changes](making-changes.md#knobs-and-sliders) describes the controls, and [Controls](ref/ref-controls.md) lists every one with its range.

## The operators and the algorithms

The four operators have the letters A, B, C and D. On the screen they are layers 1 to 4, and an operator that is off has no box. [NEURON](models.md#neuron) shows the same four as voices.

An algorithm says how the operators are joined. An operator is either heard or used as a modulator, which means that it bends the wave of another operator. In TWO PAIRS, A bends B, and C bends D, so B and D are heard. In LAYER, all four are heard side by side. [The algorithms](ref/ref-algorithms.md) shows all 12, with their numbers.

Table: The values of an operator

| Key | Range | What it sets |
| --- | --- | --- |
| `type` | A kind | The kind of source. [Operators](ref/ref-operators.md) describes each one. |
| `level` | 0 to 100 | The level. On a modulator, how strongly it bends the other wave. |
| `ratio` | 0 to 19 | The pitch as a multiple of the note, by its place in a list from ×0.25 to ×16. 3 is the note itself. |
| `fine`, `coarse` | −50 to 50 cents, −48 to 48 semitones | Changes to the pitch. |
| `fixed`, `hz` | 0 or 1, 10 to 8000 Hz | One pitch for every key. |
| `fb` | 0 to 100 | How far the operator bends its own wave. |
| `unison`, `detune` | 1 to 8, 0 to 100 | Copies of the operator, and how far apart they are. |
| `pan` | −100 to 100 | The place from left to right. |
| `vel` | 0 to 100 | How much a hard note is louder. |
| `env` | `{a, d, s, r}` | The envelope, in milliseconds, with `s` from 0 to 100. |

Table: The values of the whole sound

| Key | Range | What it sets |
| --- | --- | --- |
| `algo` | 0 to 11 | The algorithm. |
| `filter`, `cut`, `res`, `drive` | | The [filter](filters.md). |
| `fshape` | 0 to 127 | The character of a filter that has a shape. |
| `filter2`, `cut2`, `res2`, `fenv2`, `fshape2`, `push` | | The [second filter](filters.md#the-second-filter), after the drive, and the gain into the drive. |
| `glide` | 0 to 1000 ms | The slide between notes. See [One note at a time, and glide](tracks.md#one-note-at-a-time-and-glide). |
| `accent` | 0 to 100% | How much more an accented note does. |
| `width` | 0 to 100% | How far the voices spread from left to right. |
| `level` | 0 to 100 | The level of the whole sound. |

## Shaping a note with an envelope

An envelope has four stages. The attack is the rise to full level, the decay is the fall to the sustain level, and the release is the fall after the key goes up.

To shape the envelope of the first layer:

1. Click the name of the track.
2. Click the tab **Devices**, and press **All settings**.
3. Press the name **Envelope** in the box **Shape**.
   The settings of the envelope appear under the drawing.
4. Drag **Attack** to the right for a slower start.
5. Drag **Decay** and **Hold** to set the fall and the level after it.
6. Drag **Release** to set how long the sound lasts after the key goes up.
7. Play a note.
   You hear the new shape.

You can also drag the points of the drawing: the first is the attack, the next the decay and **Hold**, and the last the release. The instrument has the same drawing without **All settings**, with the attack and the release only.

The box **Shape** is the envelope of the first layer. In an algorithm where this layer is a modulator, it changes the tone and not the level. The box **Envelope** has the envelopes of the other layers: choose one beside **Which envelope**.

An envelope can also be a line of 2 to 16 points.

To draw an envelope of points:

1. Press **All settings** on the instrument.
2. Click **More** in the box **Envelope**.
3. Click **Draw it in points**.
   The points appear on the line, and their controls stand beside it.
4. Drag a point up or down to change its level.
5. Hold Shift and drag a point to the side to change its time.
6. Click **Add one after** to add a point after the chosen one.
7. Click **Remove** to take the chosen point out.

**Pluck**, **Swell**, **Pulse** and the other shapes in **More** set the whole line at once. **Hold here** makes the line wait at a point while the key is down.

The next two cells compare five envelopes on one wave. The menu chooses the envelope.

```spl
use "songs"
use "widgets"
def bench()
  setup(2, 0, "SOUND", 74, [10, 0, 18])
  sound.init
end
def tune()
  phrase.put t=2 bar=1 bars=2 text="[c3,g3]@4 eb4@2 g4@2 c4@4 bb3@2 g3@2 | [ab2,eb3]@4 c4@2 eb4@2 g4@4 f4@4"
end
let wave_ = choice("wave_", "Wave", ["SINE", "TRIANGLE", "SAW", "PULSE", "TRIANGLE & SAW", "PULSE & SAW", "WHITE NOISE", "METAL"], 2)
let many = slider("many", "How many", 1, 7, 1)
let apart = slider("apart", "How far apart", 0, 60, 14)
```

```spl
let life = choice("life", "Like", ["A PLUCK", "AN ORGAN", "A BOW", "A BREATH", "YOUR OWN"], 0)
let a = slider("a", "Attack, ms", 0, 2000, 10)
let d = slider("d", "Decay, ms", 10, 4000, 400)
let s_ = slider("s_", "Sustain", 0, 100, 60)
let r = slider("r", "Release, ms", 5, 4000, 300)
```

```spl
song.init
song.name value="A LIFE"
song.bpm value=104
bench()
op.kind k=0 type="OSC"
op.value k=0 key="wave" value=2
patch.value key="filter" value=2
patch.value key="cut" value=76
let e = [[0, 260, 0, 200], [2, 50, 100, 30], [320, 400, 80, 350], [700, 900, 40, 1200], [a.value, d.value, s_.value, r.value]][life.value]
for key in ["a", "d", "s", "r"] as i
  env.value where="op" k=0 key=key value=e[i]
end
tune()
say "attack " + e[0] + ", decay " + e[1] + ", sustain " + e[2] + ", release " + e[3]
```

Listen to the start and the end of each note. A PLUCK stops while the key is still down, and A BREATH is slow to arrive and to go.

## Choosing an algorithm and operators

The algorithm is the menu **Joined as**, and the kind of an operator is the menu **Kind** of its layer.

To build a sound from operators:

1. Click the tab **Devices** of the track, and press **All settings**.
2. Click **More** in the box **Playing**.
3. Choose **Two pairs** beside **Joined as**.
4. Click **More** in the box of the first layer.
5. Choose **FM** beside **Kind**.
6. Choose a number beside **Pitch ratio**.
   The tone changes at the next note.
7. Do the same for the other layers.

The [Script room](#room:script/in) has every value of the sound as text. **This song, as a script** in its menu **More** writes the open song as a script, and the sound of a track is under its name, as `patch`. Change it and click **Run on the song**.

This is a patch of four operators in TWO PAIRS:

```text
bass.patch = {
  name: "Two pairs", algo: 2, filter: 2, cut: 90,
  ops: [
    {type: "FM", ratio: 12, level: 40, env: {a: 0, d: 600, s: 0, r: 300}},
    {type: "FM", ratio: 3, level: 90, env: {a: 0, d: 1800, s: 30, r: 300}},
    {type: "FM", ratio: 5, level: 25, env: {a: 0, d: 200, s: 0, r: 300}},
    {type: "FM", ratio: 3, level: 60, env: {a: 0, d: 1800, s: 30, r: 300}},
  ],
}
```

A command changes one value of your own sound: see [Running a command on the open song](tracks.md#running-a-command-on-the-open-song). The cells below use commands, so that you can try each value. **Use as the song** under a cell makes its song yours.

## One wave

An oscillator repeats one shape at the pitch of the note. The next cell plays the wave that you choose. `unison` plays several copies, and `detune` sets how far apart their pitches are.

```spl
let wave_ = choice("wave_", "Wave", ["SINE", "TRIANGLE", "SAW", "PULSE", "TRIANGLE & SAW", "PULSE & SAW", "WHITE NOISE", "METAL"], 2)
let many = slider("many", "Copies", 1, 7, 1)
let apart = slider("apart", "Detune", 0, 60, 14)
```

```spl scope
song.init
song.name value="ONE WAVE"
song.bpm value=104
bench()
op.kind k=0 type="OSC"
op.value k=0 key="wave" value=wave_.value
op.value k=0 key="unison" value=many.value
op.value k=0 key="detune" value=apart.value
tune()
```

Listen for the number of harmonics: a sine has one, a saw has them all. With several copies the level beats slowly. [Oscillator waves](ref/ref-waves.md) lists every wave.

## One wave that bends another

In frequency modulation (FM), a modulator moves the pitch of another operator very fast. The ear hears new harmonics and not a moving pitch. The ratio of the two pitches sets which harmonics, and the level of the modulator sets how many.

The next cells use TWO PAIRS. The ratio sliders count places in the list of ratios, and the cell says which ratio you have.

```spl
let r1 = slider("r1", "Ratio of A, its place in the list", 0, 19, 3)
let l1 = slider("l1", "Level of A", 0, 100, 55)
let r2 = slider("r2", "Ratio of C, its place in the list", 0, 19, 12)
let l2 = slider("l2", "Level of C", 0, 100, 30)
let die = slider("die", "Decay of A and C, ms", 30, 3000, 600)
let own = slider("own", "Feedback of A", 0, 100, 0)
```

```spl scope
song.init
song.name value="TWO PAIRS"
song.bpm value=104
bench()
sound.algo value=2
for k in range(4)
  op.kind k=k type="FM"
  env.value where="op" k=k key="a" value=0
  env.value where="op" k=k key="s" value=k % 2 == 0 ? 0 : 30
  env.value where="op" k=k key="d" value=k % 2 == 0 ? die.value : 1800
end
op.value k=0 key="ratio" value=r1.value
op.value k=0 key="level" value=l1.value
op.value k=0 key="fb" value=own.value
op.value k=2 key="ratio" value=r2.value
op.value k=2 key="level" value=l2.value
tune()
let list_ = [0.25, 0.5, 0.75, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16]
say "A runs at " + list_[r1.value] + " times the note, C at " + list_[r2.value]
```

Whole ratios give a clear pitch. Ratios such as 2.5 and 3.5 give the uneven partials of a bell.

## A tone from partials

An ADD operator makes a tone from 16 sines at 1, 2, 3 and more times the note. The first cell works out their levels, and the second plays them.

```spl
let slope = slider("slope", "Fall of the levels", 0, 30, 10)
let odd = slider("odd", "Even partials, percent", 0, 100, 100)
let bump = slider("bump", "Louder partial", 1, 16, 5)
let partials = []
for h in range(1, 17)
  let v = 100 / pow(h, slope.value / 10)
  if h % 2 == 0
    v = v * odd.value / 100
  end
  push(partials, round(min(100, v + (abs(h - bump.value) < 1 ? 60 : 0))))
end
partials
```

```spl scope
song.init
song.name value="SIXTEEN SINES"
song.bpm value=104
bench()
op.kind k=0 type="ADD"
for v in partials as h
  op.partial k=0 h=h value=v
end
tune()
```

With no even partials the tone is hollow. The louder partial is heard as a pitch of its own when you move its slider.

## A wave from numbers

A wave is a list of numbers from −1 to 1. A table holds up to 8 waves in a row, and the operator plays any place between two of them. The next cell makes 8 waves that go from a sine to a folded sine, and shows the last.

```spl
let fold_ = slider("fold_", "Folds in the last wave", 1, 9, 4)
let lean = slider("lean", "Lean", 0, 100, 30)
let frames = []
for f in range(8)
  let w = []
  for i in range(256)
    let p = pow(i / 256, 1 + lean.value / 100)
    push(w, sin(sin(p * 6.2832) * (1 + (fold_.value - 1) * f / 7) * 1.5708))
  end
  push(frames, w)
end
frames[7]
```

The next cell stores the waves in the song as the table FOLDED, and an LFO moves the place.

```spl scope
song.init
song.name value="MY OWN TABLE"
song.bpm value=104
table.put name="FOLDED" frames=frames
bench()
op.shape k=0 table="FOLDED" x=0
lfo.shape k=0 value=1
lfo.sync k=0 value=15
mod.wire src="LFO 1" dst="TABLE X" amt=60
op.value k=0 key="pos" value=60
patch.value key="filter" value=1
patch.value key="cut" value=110
tune()
```

Listen for harmonics that come and go slowly. [Cubes](cubes.md) covers tables with two and three directions.

## Playing four operators as layers

With LAYER, each operator is a layer of a different kind. The next cells play a plucked string, a wide saw, a low sine and noise.

```spl
let pluck_ = slider("pluck_", "Pluck", 0, 100, 80)
let pad_ = slider("pad_", "Pad", 0, 100, 45)
let low_ = slider("low_", "Low sine", 0, 100, 55)
let air_ = slider("air_", "Air", 0, 100, 10)
```

```spl scope
song.init
song.name value="FOUR LAYERS"
song.bpm value=104
bench()
sound.algo value=11
op.kind k=0 type="PLUCK"
op.kind k=1 type="OSC"
op.value k=1 key="wave" value=27
env.value where="op" k=1 key="a" value=500
op.kind k=2 type="OSC"
op.value k=2 key="wave" value=0
op.value k=2 key="ratio" value=1
op.kind k=3 type="OSC"
op.value k=3 key="wave" value=29
for v in [pluck_.value, pad_.value, low_.value, air_.value] as k
  op.value k=k key="level" value=v
end
tune()
```

Move one slider at a time to hear what each layer adds.

## In SPL

The cells of this chapter use these commands. The number `k` is the operator, 0 to 3 for A to D.

Table: The commands of a sound

| Command | Function |
| --- | --- |
| [`sound.init`](ref/cmd-sound.md#sound-init) | Starts the sound of the track from one plain operator. |
| [`sound.algo`](ref/cmd-sound.md#sound-algo) | Chooses the algorithm, 0 to 11. |
| [`op.kind`](ref/cmd-op.md#op-kind) | Chooses the kind of an operator. |
| [`op.value`](ref/cmd-op.md#op-value) | Sets one value of an operator. |
| [`patch.value`](ref/cmd-view.md#patch-value) | Sets one value of the whole sound, such as `cut`. |
| [`env.value`](ref/cmd-modulation.md#env-value) | Sets one stage of an envelope. |
| [`sound.keep`](ref/cmd-sound.md#sound-keep) | Saves the sound under a name. |

## Notes

- An operator costs from 1 to 12 voice slots a note. A sound that costs a lot plays fewer notes at once: see [Memory and the budget](memory.md).
- An LFO, an envelope or a key can move almost every value here: see [Modulation](modulation.md).

## Related topics

- [Filters](filters.md): the kinds of filter and their controls.
- [Models of instruments](models.md): operators that copy a string, a pipe or a drum.
- [Voices and lyrics](voices.md): operators that sing and speak.
- [Samples](samples.md): operators that play recordings.
- [Cubes](cubes.md): wave sets with three directions.
- [Operators](ref/ref-operators.md): every kind of operator, with its controls.
