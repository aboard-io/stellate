# Filters

<!-- guide -->

A filter removes part of a sound by pitch, and can raise the sound at the place where it starts to work. Every sound has one filter after its operators, and each note has a filter of its own.

## Purpose

Use a filter to make a sound darker or thinner, to give it a resonance, or to make it move. This chapter describes the controls and then plays the filters family by family.

[The list of filters](ref/ref-filters.md) has one line for each of the 40 models, with what SHAPE does and what the model costs. A filter for a whole track is an insert effect: see [The effects rack](effects-rack.md).

## The filter on its line

The instrument on the tab **Devices** shows its filter as one line: its name, its type, and a drawing of what it lets through. The low notes are at the left and the high notes at the right. The line falls where the filter takes sound away.

- Drag the point on the drawing to the side for **Cutoff**, and up or down for **Resonance**.
- Press the name **Filter** to see both as numbers.
- Press the type, such as **Low 12**, to choose another one.

A drum has a filter of its own, on the card with its name.

## Choosing a type

To choose the type of a filter:

1. Click the name of the track.
2. Open the tab **Devices**.
3. Press the type on the line **Filter**.
   A window opens with every type, in families. Each has a drawing of what it does.
4. Press a type.
   The sound has it at once. When the song is not playing, a note plays.
5. Try others, by a press or with the arrow keys.
6. Press **Done**, or Escape.

All the types that you try are one step for Undo. A type that you go back to has the settings that you left it with.

![The window Filter: 1 the point, for the cutoff and the resonance, 2 the setting that this type alone has, 3 how far the envelope moves the cutoff, 4 the second filter, 5 the type](img/filters-row.png)

The window shows only the settings that the type has.

Table: The controls of a filter

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Cutoff** | 0 to 127 | 110 | Sets the pitch at which the filter works. |
| **Resonance** | 0 to 127 | 10 | Raises the sound at the cutoff. Near the top, many types ring or whistle. |
| **Sweep** | −127 to 127 | 0 | Sets how far the envelope moves the cutoff. When the filter is **Off**, Sweep turns on Low 24 with a cutoff of 64. |
| **Follow** | 0 to 100% | 30% | Makes the cutoff rise with the key, so that high notes keep their brightness. |

Many types have one more setting, with a name that says what it does there: **Steepness**, **Vowel**, **Morph**, **Damping** and others. In a script it has one name for all of them, SHAPE: its key is `fshape`, and it goes from 0 to 127. See [Running a command on the open song](tracks.md#running-a-command-on-the-open-song).

A type that has a number in its name is that many decibels steep for each octave. Low 24 removes more above the cutoff than Low 12.

When a filter was **Off**, the type that you choose gets a cutoff where it is heard. The two combs and Flange get some resonance too, for they do little without it.

## The second filter

A sound can have a second filter, with the same types. It starts **Off**. While it is on, the sound goes through the first filter, then the drive, then the second filter. The first filter chooses what is distorted, and the second one takes away what you do not want of the result.

To add a second filter:

1. Press the type on the line **Filter**.
2. Press **Filter 2**, at the top of the window.
3. Press a type.
   What lies between the two filters appears under the settings: **Push** and **Drive**.

![The second filter of a track: 1 the first filter, 2 the second, 3 the cutoff of the second, 4 the gain into the drive, 5 the drive](img/filters-second.png)

Table: Between the two filters

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Push** | −24 to 24 dB | 0 dB | Makes the sound louder or softer on its way into the drive. When **Drive** is at 0 it does nothing. |
| **Drive** | 0 to 127 | 0 | Distorts what comes out of the first filter. |

**Follow** works on both filters. The presets Throat bass, Muttering bass and Caged lead use two filters. On a track that shares one filter between its keys, both filters come after the drive.

With **All settings**, the second filter has a card of its own.

## A filter on a whole track

The effect **Multimode** has all of these types, for all that a track plays. Add it from the tab **Devices**. Its type is at the top of its card, and opens the same window. See [The effects rack](effects-rack.md).

## Moving the cutoff with an envelope

To open the filter at the start of each note:

1. Press the type on the line **Filter**.
   The window of the filter opens. The filter's own envelope is a line in it.
2. Drag **Cutoff** to about 40.
3. Drag **Sweep** to about 50.
4. Press the kind on the line **Envelope**, such as **ADSR**.
   The window of the envelope opens.
5. Drag **Sustain** down to 0.
6. Drag **Decay** to the left.
   Each note of the track starts bright and turns dark.

[Envelopes](envelopes.md) describes the other kinds.

An LFO moves the cutoff in the same way, again and again. To connect one, press **Add** on the box **What moves what**: see [Modulation](modulation.md).

## The cells of this chapter

The next cell has the tools that the others use.

`row` puts one filter on each track and gives each one a bar, so that a family plays in order.

`one` plays one filter on a line of notes. The sound under them is always the same saw wave, and an LFO moves the cutoff.

```spl
use "songs"
use "widgets"
def number_of(kind)
  return index(["OFF", "LOW 12", "LOW 24", "BAND", "HIGH", "NOTCH", "ACID 24", "LOW 6", "HIGH 24", "BAND 24", "PEAK", "TILT", "LADDER 24", "DIODE 24", "OTA 24", "POLE MIX", "SVF MORPH", "SVF 24", "MULTI 12", "CLIP 12", "DUAL 12", "LPG", "PHASER", "SLOPE", "VOWEL", "THROAT", "COMB +", "COMB -", "FLANGE", "RESONATOR", "FOLD 24", "RING 24", "CHAOS", "FM CUT", "CRUSH 24", "CHIP 12", "LED 12", "BUTTER", "RIPPLE", "ELLIPTIC", "SCREAM 12"], kind)
end
def saw(t, name, kind, cut, res, shape, drive)
  setup(t, 0, name, 72, [0, 0, 0])
  sound.init
  op.kind operator=0 type="TABLE"
  op.table operator=0 value=0
  op.value operator=0 key="pos" value=85
  patch.value key="filter" value=number_of(kind)
  patch.value key="cut" value=cut
  patch.value key="res" value=res
  patch.value key="fshape" value=shape
  patch.value key="drive" value=drive
  lfo.shape lfo=0 value=1
  lfo.sync lfo=0 value=14
  mod.wire source="LFO 1" target="CUTOFF" amount=55
end
def row(kinds, cut, res, shape)
  song.bpm value=112
  for kind in kinds as i
    saw(i, kind, kind, cut, res, shape, 0)
    pattern.length value=len(kinds) * 16
    note.add notes=[{s: i * 16, n: 36, l: 14, v: 100}, {s: i * 16, n: 48, l: 14, v: 90}, {s: i * 16, n: 55, l: 14, v: 80}]
  end
  section.bars section=0 bars=len(kinds)
  say join(kinds, ", then ")
end
def one(kind, cut, res, shape, drive)
  song.bpm value=112
  saw(1, kind, kind, cut, res, shape, drive)
  phrase.put track=1 bar=1 bars=2 text="c2@2 c3@2 eb3@2 c2@2 g2@2 c3@2 bb2@2 g2@2 | ab1@2 ab2@2 c3@2 ab1@2 bb1@2 f2@2 bb2@2 d3@2"
  say f"{kind}, cutoff {cut}, resonance {res}, shape {shape}"
end
say "The numbers run from 0, OFF, to " + number_of("SCREAM 12") + ", SCREAM 12."
```

## Low-pass, high-pass and band filters

A low-pass filter keeps the sound under the cutoff, and a high-pass filter keeps the sound over it. The next cell plays two of one and three of the other.

```spl scope
song.init
row(["LOW 6", "LOW 12", "LOW 24", "HIGH", "HIGH 24"], 60, 25, 64)
```

Listen for the bass, which goes away in the last two bars.

BAND keeps the sound around the cutoff, and NOTCH removes it. PEAK raises or lowers it. TILT raises one side and lowers the other, by SHAPE.

```spl scope
song.init
row(["BAND", "BAND 24", "NOTCH", "PEAK", "TILT"], 64, 45, 100)
```

The next two cells give you one of these ten with its controls.

```spl
let k1 = choice("k1", "Filter", ["LOW 6", "LOW 12", "LOW 24", "HIGH", "HIGH 24", "BAND", "BAND 24", "NOTCH", "PEAK", "TILT"], 2)
let c1 = knob("c1", "Cutoff", 0, 127, 58)
let r1 = knob("r1", "Resonance", 0, 100, 40)
let s1 = knob("s1", "Shape", 0, 127, 64)
```

```spl scope
song.init
one(["LOW 6", "LOW 12", "LOW 24", "HIGH", "HIGH 24", "BAND", "BAND 24", "NOTCH", "PEAK", "TILT"][k1.value], c1.value, r1.value, s1.value, 0)
```

## Ladder filters

A ladder is a low-pass filter of four stages, with its end fed back to its start. It distorts when it is driven, and resonance makes it whistle. SHAPE does a different thing in each one.

Table: The ladder filters

| Model | What SHAPE does |
| --- | --- |
| **ACID 24** | Nothing. |
| **LADDER 24** | Takes the sound from an earlier stage, from 24 down to 6 dB an octave. |
| **DIODE 24** | Removes bass from the resonance. |
| **OTA 24** | Gives back the bass that resonance takes away. |
| **POLE MIX** | Moves from low-pass through band and notch to high-pass. |

```spl scope
song.init
row(["ACID 24", "LADDER 24", "DIODE 24", "OTA 24", "POLE MIX"], 48, 78, 40)
```

Listen for the whistle at the cutoff and for how much bass stays under it. The next cells give you one ladder, with **Drive**.

```spl
let k2 = choice("k2", "Ladder", ["ACID 24", "LADDER 24", "DIODE 24", "OTA 24", "POLE MIX"], 0)
let c2 = knob("c2", "Cutoff", 0, 127, 44)
let r2 = knob("r2", "Resonance", 0, 100, 82)
let s2 = knob("s2", "Shape", 0, 127, 64)
let d2 = knob("d2", "Drive", 0, 100, 35)
```

```spl scope
song.init
one(["ACID 24", "LADDER 24", "DIODE 24", "OTA 24", "POLE MIX"][k2.value], c2.value, r2.value, s2.value, d2.value)
```

## State variable filters

A state variable filter makes low-pass, band and high-pass at once. SHAPE moves between them. In CLIP 12, SHAPE sets how hard the resonance clips, and in DUAL 12 it sets the cutoff of a high-pass filter in front.

```spl scope
song.init
row(["SVF MORPH", "SVF 24", "MULTI 12", "CLIP 12", "DUAL 12"], 56, 65, 30)
```

```spl
let k3 = choice("k3", "Filter", ["SVF MORPH", "SVF 24", "MULTI 12", "CLIP 12", "DUAL 12"], 0)
let c3 = knob("c3", "Cutoff", 0, 127, 56)
let r3 = knob("r3", "Resonance", 0, 100, 60)
let s3 = knob("s3", "Shape", 0, 127, 64)
```

```spl scope
song.init
one(["SVF MORPH", "SVF 24", "MULTI 12", "CLIP 12", "DUAL 12"][k3.value], c3.value, r3.value, s3.value, 0)
```

## Steep filters

BUTTER, RIPPLE and ELLIPTIC remove what is over the cutoff with a very steep slope and little ringing. SLOPE has a steepness that SHAPE sets.

```spl scope
song.init
row(["BUTTER", "RIPPLE", "ELLIPTIC", "SLOPE"], 58, 10, 100)
```

Each bar has a clear edge, over which nothing is heard.

## Vowel filters

VOWEL and THROAT have several peaks at once, where a mouth has them. SHAPE moves through the vowels. The cutoff moves all the peaks up or down, as a smaller or a larger head does.

```spl
let k4 = choice("k4", "Filter", ["VOWEL", "THROAT"], 0)
let c4 = knob("c4", "Size of the head", 0, 127, 64)
let s4 = slider("s4", "Vowel", 0, 127, 20)
let r4 = knob("r4", "Resonance", 0, 100, 70)
```

```spl scope
song.init
one(["VOWEL", "THROAT"][k4.value], c4.value, r4.value, s4.value, 0)
```

Move the vowel slider slowly. The tone of the saw wave changes as if a mouth opens and closes.

## Combs and resonators

A comb is a very short echo that rings at one pitch, which the cutoff sets. RESONATOR has several of them. SHAPE changes their pitches from those of a string to those of a bar, a bell and a drum. PHASER and FLANGE put moving notches in the sound.

```spl scope
song.init
row(["COMB +", "COMB -", "FLANGE", "RESONATOR", "PHASER"], 60, 80, 70)
```

```spl
let k5 = choice("k5", "Filter", ["COMB +", "COMB -", "FLANGE", "RESONATOR", "PHASER"], 3)
let c5 = knob("c5", "Cutoff", 0, 127, 60)
let r5 = knob("r5", "Resonance", 0, 100, 85)
let s5 = knob("s5", "Shape", 0, 127, 90)
```

```spl scope
song.init
one(["COMB +", "COMB -", "FLANGE", "RESONATOR", "PHASER"][k5.value], c5.value, r5.value, s5.value, 0)
```

## Filters with distortion

LPG closes slowly after the note, and makes the sound darker as it fades. SCREAM 12 has diodes in its resonance. FOLD 24, RING 24, CHAOS, FM CUT and CRUSH 24 each put a distortion inside the filter.

```spl scope
song.init
row(["LPG", "SCREAM 12", "FOLD 24", "RING 24", "CHAOS", "FM CUT", "CRUSH 24"], 54, 80, 90)
```

```spl
let k6 = choice("k6", "Filter", ["LPG", "SCREAM 12", "FOLD 24", "RING 24", "CHAOS", "FM CUT", "CRUSH 24"], 1)
let c6 = knob("c6", "Cutoff", 0, 127, 50)
let r6 = knob("r6", "Resonance", 0, 100, 80)
let s6 = knob("s6", "Shape", 0, 127, 90)
let d6 = knob("d6", "Drive", 0, 100, 40)
```

```spl scope
song.init
one(["LPG", "SCREAM 12", "FOLD 24", "RING 24", "CHAOS", "FM CUT", "CRUSH 24"][k6.value], c6.value, r6.value, s6.value, d6.value)
```

Resonance and drive change these much more than they change LOW 24. Keep the level low when you try them.

## Filters of computer sound chips

CHIP 12 moves its cutoff in steps. LED 12 is a filter at a fixed place, and SHAPE turns on its second stage.

```spl scope
song.init
row(["CHIP 12", "LED 12"], 60, 80, 110)
```

## In SPL

These lines set the filter of the selected track. The filter has a number, which is its place in the list: 0 is OFF and 2 is LOW 24. [`filter.type`](ref/cmd-modulation.md#filter-type) chooses a type as the window does, with settings where it is heard; `which=2` is the second filter.

```spl
song.init
track.select track=2
sound.init
filter.type value=2
patch.value key="cut" value=50
patch.value key="res" value=60
patch.value key="fenv" value=40
patch.value key="drive" value=20
env.value where="menv" operator=0 key="d" value=180
note.add notes=[{s: 0, n: 36, l: 3, v: 100}, {s: 4, n: 36, l: 3, v: 100}, {s: 8, n: 48, l: 3, v: 100}, {s: 12, n: 39, l: 3, v: 100}]
```

Listen for the bright start of each note. [`patch.value`](ref/cmd-view.md#patch-value) and [`env.value`](ref/cmd-modulation.md#env-value) describe the arguments.

## Notes

- Models differ in cost, and the cost counts for each note. LOW 12 costs 1, and ACID 24 costs 6: see [the list](ref/ref-filters.md).
- The filter of a pad on a drum track has the same models: see [Drum kits](drum-kits.md).

## Related topics

- [Filter models](ref/ref-filters.md): every model, its cost and its SHAPE.
- [The sound of a track](sound.md): the operators and envelopes in front of the filter.
- [Modulation](modulation.md): LFOs and other sources for the cutoff.
- [An acid line](acid.md): a lesson that uses one resonant filter.
