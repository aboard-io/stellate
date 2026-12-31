# The sound of a track

<!-- guide -->

The sound of a track is four operators, a filter, and envelopes that shape each note. An operator is a source of tone, such as a wave, a string model or a recording. A sound can also have LFOs, a chip and a driver, which move its values.

## Purpose

This chapter covers the parts that every sound has. It describes the instrument tab of a track, then the four operators and how they are joined. On the screen an operator is called a layer.

To pick a finished sound, see [Choosing a sound](tracks.md#choosing-a-sound). The filter, the models, the voices, the recordings and the cubes have [chapters of their own](#related-topics).

## The tab Sound

To see the sound of a track, click the name of the track, and then the instrument tab. Look for the instrument name on a computer or **Sound** on a phone. Open **FX** for the effects, equalizer and channel.

The instrument shows its picture and a few settings: **Envelope**, the level, pitch and touch of its first layer, **Filter** and **Sweep**. They are the ones that change a sound the most. **All settings** shows the rest, a box for each part of the sound. It stays on when you go to another track, until you press it again.

![The first boxes of the instrument tab, with All settings on: 1 chooses another sound, 2 All settings, 3 the menu of the sound, 4 the place in a wave cube, 5 a layer, 6 the rest of its settings](img/sound-tab.png)

Table: The boxes of the tab Sound

| Box | Function |
| --- | --- |
| The instrument, with the name of the sound | Shows the place in a [cube](cubes.md), or [the picture of a modeled instrument](models.md#seeing-the-instrument-and-placing-the-microphones). **Replace** opens the [other sounds](models.md#choosing-a-model-as-a-preset). |
| One box for each layer | Sets its level, pitch, place and copies. **More** has the kind of layer and the controls of its own. |
| **Playing** | Sets glide, length and accent. **More** says how the layers are joined. |
| **Filter** | Sets how bright the sound is. See [Filters](filters.md). |
| **Shape** | Sets how a note starts and ends. |
| **Color** | Adds drive, grit, age and width. |
| **Envelope** | Draws the shape of a note as a line, for any layer. |
| Modulation | Lists [the movements](modulation.md) of the sound. |
| **Which keys play it** | Keeps the sound to [a part of the keyboard](tracks.md#splitting-the-keyboard-with-zones). |
| **Limits on the song** | Holds the whole song to the memory and the speed that you choose. |
| **EQ** and **Channel** | Set the tone, the level and the place of the track in [the mix](mixing.md). |

The three dots of the instrument open its menu. **Edit sound…** points to [the editor for this track](models.md#neuron), **Save preset** keeps it as your own, and **Tuning** sets its [tuning](tunings.md).

Drag a control to the right for more and to the left for less. Hold Shift for small steps, and double-click to go back to the usual value. [Making changes](making-changes.md#knobs-and-sliders) describes the controls, and [Controls](ref/ref-controls.md) lists every one with its range.

## The operators and the algorithms

The four operators have the letters A, B, C and D. On the screen they are layers 1 to 4, and an operator that is off has no box. Older songs keep their original operator routing.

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
2. Click the instrument tab, and press **All settings**.
3. Press the name **Envelope** in the box **Shape**.
   The settings of the envelope appear under the drawing.
4. Drag **Attack** to the right for a slower start.
5. Drag **Decay** and **Sustain** to set the fall and the level after it.
6. Drag **Release** to set how long the sound lasts after the key goes up.
7. Play a note.
   You hear the new shape.

You can also drag the handles of the drawing: attack, decay, sustain and release, from left to right. A piano, a guitar or a drum shapes its own notes, and its envelope says **Natural** until you move it.

The box **Shape** moves the envelopes of every layer together. The box **Envelopes** has a line for each layer. In an algorithm where a layer is a modulator, its envelope changes the tone and not the level.

Press the kind beside the name, such as **ADSR**, for the other kinds: with a delay and a hold, bent, going round, or drawn with up to 16 points. [Envelopes](envelopes.md) describes them.

The next two cells compare five envelopes on one wave. The menu chooses the envelope.

```spl
use "songs"
use "widgets"
def bench()
  setup(2, 0, "SOUND", 74, [10, 0, 18])
  sound.init
end
def tune()
  phrase.put track=2 bar=1 bars=2 text="[c3,g3]@4 eb4@2 g4@2 c4@4 bb3@2 g3@2 | [ab2,eb3]@4 c4@2 eb4@2 g4@4 f4@4"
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
op.kind operator=0 type="OSC"
op.value operator=0 key="wave" value=2
patch.value key="filter" value=2
patch.value key="cut" value=76
let e = [[0, 260, 0, 200], [2, 50, 100, 30], [320, 400, 80, 350], [700, 900, 40, 1200], [a.value, d.value, s_.value, r.value]][life.value]
for key in ["a", "d", "s", "r"] as i
  env.value where="op" operator=0 key=key value=e[i]
end
tune()
say f"attack {e[0]}, decay {e[1]}, sustain {e[2]}, release {e[3]}"
```

Listen to the start and the end of each note. A PLUCK stops while the key is still down, and A BREATH is slow to arrive and to go.

## Reading an older sound

In the [Script room](#room:script/in), **New from song** shows the saved patch. Its `algo` number identifies the routing in [Operator algorithms](ref/ref-algorithms.md). For example, 2 means TWO PAIRS and 11 means LAYER. The song keeps this setting when you open it.

For a new FM sound, choose a six-operator voice. The [operator commands](ref/cmd-op.md) describe its controls.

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
op.kind operator=0 type="OSC"
op.value operator=0 key="wave" value=wave_.value
op.value operator=0 key="unison" value=many.value
op.value operator=0 key="detune" value=apart.value
tune()
```

Listen for the number of harmonics: a sine has one, a saw has them all. With several copies the level beats slowly. [Oscillator waves](ref/ref-waves.md) lists every wave.

## One wave that bends another

In frequency modulation (FM), a modulator moves the pitch of another operator very fast. The ear hears new harmonics and not a moving pitch. The ratio of the two pitches sets which harmonics, and the level of the modulator sets how many.

In an older TWO PAIRS patch, changing the level of A changes the tone of B. Changing the level of B changes how loud that pair sounds. The same relationship holds between C and D.

Whole ratios give a clear pitch. Ratios such as 2.5 and 3.5 give the uneven partials of a bell.

## A tone from partials

An ADD operator makes a tone from 16 sines at 1, 2, 3 and more times the note. The first cell works out their levels, and the second plays them.

```spl
let slope = slider("slope", "Fall of the levels", 0, 30, 10)
let odd = slider("odd", "Even partials, percent", 0, 100, 100)
let bump = slider("bump", "Louder partial", 1, 16, 5)
let partials = []
for h in 1..17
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
op.kind operator=0 type="ADD"
for v in partials as h
  op.partial operator=0 partial=h value=v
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
for f in 0..8
  let w = []
  for i in 0..256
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
cube.put name="FOLDED" frames=frames
bench()
sound.put sound={patch: {ops: [{type: "TABLE", table: "SAW", level: 100}]}}
op.shape operator=0 table="FOLDED" x=0
lfo.shape lfo=0 value=1
lfo.sync lfo=0 value=15
mod.wire source="LFO 1" target="TABLE X" amount=60
op.value operator=0 key="pos" value=60
patch.value key="filter" value=1
patch.value key="cut" value=110
tune()
```

Listen for harmonics that come and go slowly. See [Wave cubes](cubes.md) to add another direction.

## Playing four operators as layers

In a saved LAYER patch the four sources play together. Lower the level of one layer to hear what the other three contribute. For example, a quiet layer of noise can give a plucked sound a rougher attack.

## In SPL

The cells of this chapter use these commands. The number `k` is the operator, 0 to 3 for A to D.

Table: The commands of a sound

| Command | Function |
| --- | --- |
| [`sound.init`](ref/cmd-sound.md#sound-init) | Starts the sound of the track from one plain operator. |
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
- [Wave cubes](cubes.md) in one, two or three directions.
- [Operators](ref/ref-operators.md): every kind of operator, with its controls.
