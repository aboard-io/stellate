# Music in plain text

New to SPL? The [pocket guide](POCKET.md) fits the core language, the chip boundary and two small experiments on one page.

The [interval table](libraries/intervals.spl) comes from [Tonal](https://github.com/tonaljs/tonal) through [its generator](../../tools/spl_intervals.mjs). Run `npm ci` once before rebuilding with `npm run spl:index`. Edit the other SPL files in a text editor. Open a file on GitHub to read it, or try it in Stellate under **Design → Script → Open**. From the console, try `open panels/orbit` and then `open run` on a melodic track. Save your work before running songs and lessons that start a new piece.

**Start Here** offers twelve things to hear. **All Folders** includes the full collection. In the console, type `open picks`. To change the selection, edit [first.txt](first.txt). Each line gives the path without its extension, the title and a short invitation to listen. Run `npm run spl:index` and `npm run spl:check` from the repository root.

| I want to… | Start here |
| --- | --- |
| Make a phone or desktop studio | [Studio guide](studios/README.md) · [Acid](studios/acid.spl) |
| Explore interval spelling | [Name the interval](panels/interval.spl) · [Light up the keys](../../docs/SPL-PANELS.md#light-up-the-keys) |
| Build a tool for selected notes | [Panels](panels) · [Fold a melody](panels/fold.spl) · [Move a rhythm](panels/drift.spl) |
| Write a short musical example | [Examples](examples) · [Build a chord](examples/first.spl) · [Call and response](examples/answer.spl) |
| Guide a player through the controls | [Tutorials](../tutorials/README.md) · [The Return](../tutorials/return.json) · [One Picture](../tutorials/mirror.json) |
| Teach something by ear | [Lessons](lessons) · [One note](lessons/one.spl) · [Courses](courses) |
| Bring a melody back over a different chord | [River Form](libraries/river-form.spl) · [Try it in Design → Genre → Code](../../docs/RIVER.md) |
| Compose a piece | [Songs](songs) · [Studio pieces](studios) |
| Make a cube of waves and draw paths through it | [Cube](libraries/cube.spl) · [Growl](examples/cube-growl.spl) · [A cube of waves](lessons/cube.spl) |
| Build a factory voice | [Voices](voices) · [Sine](voices/sine.spl) · [Drawbar organ](voices/organ.spl) |
| Design a rack or effect | [Give a voice its own controls](../../docs/SPL-PANELS.md#give-a-voice-its-own-controls) · [Racks](racks) · [Effects](effects) · [Tremolo](effects/modulation/tremolo.spl.spl) |
| Lead into the next section | [Transitions](../transitions) · [Breath](../transitions/breath.json) |
| Transform a phrase | [Mangles](mangles) · [Echo](mangles/echo.spl) |
| Edit a loop machine | [Digital memory](../loss/digital.json) · [Tape](../loss/tape.json) · [Room](../loss/room.json) · [Optical film](../loss/film.json) · [Worn disc](../loss/disc.json) · [Listening exercise](../../docs/SCENES-AND-LOSS.md#how-much-of-a-sound-survives-ten-copies) |
| Make visuals | [Pictures](pictures) · [Rings](pictures/rings.spl) |
| Change what a panel shows | [Faces](faces) · [The VOICE panel](faces/voice.spl): move a line from `more` to `rows` and RUN |
| Share functions | [Libraries](libraries) · [Music](libraries/music.spl) · [Panel controls](libraries/panels.spl) |
| Explore the sound and style collections | [Presets](presets) · [Genres](genres) |

## Find a key by name

Try this in Script. It prints the key number and the name of the key one octave higher. It leaves the song alone.

```spl
use "music"
let key = pitch("Bb4")
say key
say notename(key + 12)
```

B flat and A sharp share a key. The output uses sharps, so you’ll see `70` and `a#5`. Try `F♯3` or `C4`. The [pitch library](libraries/pitch.spl) accepts sharps and flats from C-1 to G9. Courses and lessons use it too. In the [first example](examples/first.spl), change the starting key by name and keep the same intervals.

## Standard library

Four libraries hold what many scripts need, so a script can say what it means in a line. Their names carry an underscore or a word of their own, so they rarely meet a script's names.

| Library | What it offers | Try |
| --- | --- | --- |
| [theory](libraries/theory.spl) | `scale`, `scale_notes`, `scale_run`, `degree`, `in_scale`, `snap`, `chord_tones`, `chord`, `chord_quality`, `chord_symbol`, `triad`, `seventh`, `numeral`, `numeral_root`, `pc`, `pitch_class`, and `pitch`, `notename` and `interval` from [pitch](libraries/pitch.spl) | `say scale_notes("A3", "MINOR", 1)` |
| [rhythm](libraries/rhythm.spl) | `grid_hits`, `count_aloud`, exact beat fractions (`fraction`, `fraction_add`, `fraction_steps`), and `euclid`, `onsets` and `picture` from [euclid](libraries/euclid.spl) | `say count_aloud(6, 4)` |
| [notes](libraries/notes.spl) | `note_at`, `note_rows`, `shift_notes`, `transpose_notes`, `notes_between`, `drum_grid` (a line a pad, `KSCHOTRB`), `parse_line` (words like `c4/2 e4*2 ~`) | `say drum_grid({K: "x...x..."}, {x: 100}, 0)` |
| [lists](libraries/lists.spl) | `unique`, `tally`, `wrap_at`, `rotate_list`, `flatten`, `lerp`, `pad_left`, `pad_right` | `say unique([3, 1, 3])` |

The scales and chord qualities are the machine's own: [theory-tables](libraries/theory-tables.spl) is written from `ui/model.js` by [its generator](../../tools/spl_theory.mjs), so `npm run spl:check` fails if the two drift. A scale takes the machine's names (`MAJOR`, `HARMONIC MIN`, `BLUES` ...) or the genres' (`ION`, `DOR`, `AEO` ...). Degrees count from 0 and wrap by octaves both ways. A root may be a key number or a name.

```spl
use "theory"
say triad("C4", "MAJOR", 4)        # [67, 71, 74]
say numeral("MIX", 4)              # v: the fifth of mixolydian is minor
say numeral_root("bVII", 60, "MAJOR")
```

The older libraries now read through these: [music](libraries/music.spl)'s `beats` is `fraction`, [course](libraries/course.spl)'s `voice` and [writing](libraries/writing.spl)'s parts read their words with `parse_line`, writing's `groove` and [songs](libraries/songs.spl)' `beat` play `drum_grid`. The demo songs share their score's words (`n`, `line`, `kit`, `drumbars`, `bassline`, `comp`, `four`, `pattern`, `sing`, `singer`, `cue` ...) from songs.

## Give one part a different ending

In a song with a bass pattern on track 2, run `section.copy k=0 vary=1`.
SPL counts from zero. The command copies the first section and opens the
new bass pattern in Notes. Edits to that pattern leave the opening alone.
Other tracks keep their original patterns. Undo once to remove the new
section and its pattern. Omit `vary` to share every pattern.

## Teach a course on the grid

A course can pair a listening example with a task that accepts different answers. In [Bass](courses/bass.spl), [Drums](courses/drums.spl) and [Harmony](courses/harmony.spl), the first `card` line appears under the example. Keep it short enough to read in two lines on a phone. Use the other card lines for details the player can open on demand.

Put `guide(prompt, segments, duration)` before `task`. The prompt goes under the grid. Each segment represents a bar in Bass and Drums or a chord in Harmony. The duration sets the initial note length on touch, in grid steps. Choose 1, 2, 4, 8 or 16. The course uses the rule named by `check` for live feedback and the detailed review. The first [Counterpoint](courses/counterpoint.spl) example also uses `cue` lines to point out successive intervals.

## Complete a word

Type `song.bp` and press **Tab**. Add `va` and press **Tab** again to get `song.bpm value=`. You can undo each completion separately. On the small display, **Tab** is beside **Space**.

Open [Spinning solid](pictures/solid.spl) and find `solid.cam key="pitch" value=pitch.value`. Shorten `pitch.value` to `pitch.v`. The hint shows **Tilt**, the label on the camera slider. Press **Tab** to complete the field. Try `pitch.valeu` and press **Tab** to accept the suggested spelling. **Undo** restores exactly what you typed. The editor reads the fields from the map returned by the library function.

In **Genre → Code**, type `def sec` and press **Tab**. You get `def sections(form)`. Press **Enter** to start the first indented line. Try `def var` to see the inputs to `variation`. Genre rules return values to the players. Song commands belong in Script.

In [Tremolo](effects/modulation/tremolo.spl.spl), shorten `speed` to `spe` on the `beatPhase` line. Press **Tab** just after the e. Try misspelling `DEPTH` as `DETPH` and look at the highlighted line. The editor suggests a spelling when the match is clear. You decide whether to change it.

Tab looks for names declared above the cursor, including loop variables, function inputs and knobs. A script with `use "panels"` also knows `slider` because panels imports controls. To make your own library functions available, run `npm run spl:index` after editing the file and reload Stellate.

The spelling check leaves the song untouched. Run can still encounter bad values or a missing selection after earlier commands have taken effect. See [how the source reaches the chip](../../docs/ARCHITECTURE.md#from-source-to-the-dsp).

## See the next argument

Type `use "music"` on one line, then `say pitches("C4",` on the next. The editor shows `2/2 offsets` and the function's signature. Try `[0, 4, 7])` to finish the [first example](examples/first.spl). The hint follows the cursor into nested calls on both displays. A unique library match can suggest a missing `use` line.

## Give a contributor or model a short reference

Run `node tools/spl.js --reference music song.bpm` from the repository root. It prints JSON with the language keywords, built-in names, music functions, their parameter names, imported libraries and the tempo command. No script runs. Pass `panels` to include its controls or `loss` to get the loop commands. Omit the filters for the full list.

Pair the result with the [pocket guide](POCKET.md) and one working file close to your idea. A trailing `?` marks an optional argument type. Command availability still depends on the current song and selection. For a command's description, use `node tools/spl.js --commands --json song.bpm`.

## Find a command

In **Design → Script**, choose a topic under **Commands**. Try **Video → Cues → vid.cueAdd**. Check **bar** to include it in the line below the columns. **Insert** writes the line at the cursor. You can edit it before you run it.

Use left and right to move between lists, then type the start of a name. Enter inserts the command and Escape closes the browser. The three columns beside the X show the whole topic. On the small display, start with **Open → Insert command** and swipe across long menus.

## Give a program a face

Put any of these comments above the first line of code. The library uses the title, picture, listening tip and credit. The filename remains the path you type in the console.

```spl
# @title Breath
# @icon rx:BREATH
# @about Keep counting through the gap on beat three.
# @author Your name
```

Choose the pencil in the Script title bar or **Open → Choose script icon** on the small display. Pick a group such as **Transitions**, then a drawing. **No icon** removes the line. The file carries the drawing’s name. Personal edits to its pixels stay on your machine. Choose art with both 12 and 24 pixel drawings so it reads on both displays. The catalogue checks the names and flags duplicate fields.

## Hear a voice before you use it

Open the [organ board](https://3.stellate.app/?boot=off#design/voices/organ). Click **Hold** next to the piano, then play a low key. Lower the drawbars one by one. Which numbered bar disappears when you lower the 8-foot drawbar? Choose **Stop** to release the sound. You can do this with Drums selected.

For a private copy, open the [organ script](https://3.stellate.app/?boot=off#design/script/voices/organ) or choose **Script → Open → Voices → Drawbar organ**. On the small display, tap **Preview**. Press **Hear** to try the displayed cycle at 125 Hz. Lower the 8-foot drawbar and listen again. Watch the second bar under the wave. Raise **Upper** and look for bars 4, 6 and 8.

The [organ](voices/organ.spl) builds six oscillators in a loop. Try replacing 6 with 7 in the harmonics list, preview again and raise **Upper**. Compare the spacing of the bars and the colour of the sound. Each bar shows one of the first sixteen harmonics relative to the strongest of those sixteen.

On the large display, select a track and choose **A**, **B**, **C** or **D** in
the preview. Each letter is one operator in the track's sound. **Use on**
replaces that operator with a wavetable of the previewed voice. On a drum
track this affects only the selected pad. Table opens on the new wave.
Play a key to hear how the track's envelope, tuning and effects shape it.
One Undo restores the operator and removes the new table and design.

**Reset** reads the script again. **Run** saves just the design. Choose
**Use** later to put it on an operator. Both displays support this route.
The preview accepts one self-contained voice starting with
`design.tool value=5` and `design.new`. It runs only graph construction commands.

To share your starting settings in the file, add lines like these after the graph.

```spl
design.setting k=0 value=75
design.setting k=2 value=28
```

Setting 0 chooses a position along the printed waves. Stellate maps 0–100 to the operator's 0–127 range. Settings 1–3 change the waves themselves. The [controls](../../docs/SPL-PANELS.md#give-a-voice-its-own-controls) keep their knob numbers when you rearrange the panel.

## Preview an effect

Open [Echo](effects/delay/echo.spl.spl) in Script. On the small display tap Preview.
Play Dry, then Effect. The upper trace shows the hit. Below it, the first
repeat lines up with the first vertical beat line. Move Delay from 4/16 to
3/16 and watch the repeats cross the beat. Where do they meet it again?

Use a single `effect` block with optional comments around it. Between the
knobs and signal calculations, add `signal hit` for a short noise burst or
`signal buzz` for a steady test tone (the default). The player can switch
between them. This choice costs no DSP instructions. The preview runs a
private copy of the program at 32 kHz and follows the song tempo.
Use `signal hit 8 beats` to hear a long delay through two bars of 4/4.
Either signal accepts 1 to 16 beats. Changing tempo resizes the preview.
A shorter `scope` in milliseconds zooms the picture while the sound plays in full.

Open [Duck](effects/dynamics/duck.spl.spl) and compare **B Hit** with **B Off**. The
middle trace shows a single hit half a second in. Listen for the buzz to
dip, then raise Release and watch how long the bottom trace takes to recover.
The test hit stays in the preview. After installing Duck, select a drum
track under **Input B** in Mix.

Inside an effect, `inputB` is the mono sample from that track. It reads
zero when disconnected. Use `if hasInputB` when silence and a missing
connection should behave differently. Both names are read-only. The compiler
only requests the signal or connection flag when your code reads it.

Reset restores the file settings. On the large display, select a track
and choose **Add to** followed by its name. Mix opens with the new insert
selected. The effect keeps the settings you heard. Undo once to remove both
the insert and its saved design.

To keep an effect for later, choose **Run**. It writes the settings into
the knob declarations and saves the program in Design. Choose **Use** to
insert it separately. This two-step route also works on the small display.
Each step has its own Undo.

## Filter a copy of the sound

Try [Exciter](effects/drive/exciter.spl.spl). Turn Amount down to hear the original. Bring it up to add the brightened copy. To hear the copy alone, change the last two output lines to `left = brightL` and `right = brightR`.

A filter on its own line processes the stereo input. Give it a signal in a `let` statement to process just that signal, even after other calculations.

```spl
let highL = highpass(left, 1200, 0.7)
let highR = highpass(right, 1200, 0.7)
left = left + highL * 0.2
right = right + highR * 0.2
```

Each named filter remembers its own samples. Use the same cutoff variable and Q on both sides to share a stereo filter slot. Keep the `let` outside functions, loops and branches so the filter runs every sample.

## Change the number of bands

Open [Band Shuffle](effects/spectral/band-shuffle.spl.spl) in Script. Choose **1 beat** under Every, then raise Spread. The green bars show the left channel and the amber bars show the right, from low frequencies to high. Each bar records that band's peak over the preview. The meter reads the band mix before the dry sound and high frequencies come back in.

Tap a bar to hear the first second of that band in stereo. The readout shows the band number and its starting centre frequency. The preview lifts quiet bands so you can hear them. Compare their levels using the bars. Press **Effect** to hear the full mix again. Auditioning a band leaves your program alone.

Choose **Source**. Change `let count = 16` to `let count = 7`. Preview again. The meter now has seven columns. With fewer bands, each turn moves a larger part of the spectrum. Try 24 next. In both factory programs you can choose any whole number from 1 to 32. Above 24, the examples use one filter stage per band to leave room for the rest of the circuit. At one band there is nowhere to shuffle.

[Chaos Vocoder](effects/spectral/chaos-vocoder.spl.spl) uses the same count setting. A vocoder takes the changing loudness of each band in one sound and applies it to the matching band in a second sound, the **carrier**. In the preview, disconnect Input B to hear two saw waves take over as the carrier. On a track, the saws follow its latest note.

Try a bank on its own. This example sends alternate bands to opposite sides.

```spl
effect "BAND PAIRS"
  knob WIDTH = 70
  signal buzz
  scope bands
  let sound = bands(8, 120, 7200, 2.6, 1)
  for i in sound
    pan = (2 * (i % 2) - 1) * WIDTH
  end
  mixBands(sound, 1, 1)
end
```

The chip numbers the bands from zero. Replace the pan line with `pan = (2 * i / 7 - 1) * WIDTH` to spread those eight bands from left to right in pitch order.

| SPL | What you hear |
| --- | --- |
| `bands(count, lowHz, highHz, Q, stages)` | A bank of band-pass filters on the stereo input averaged to mono. The centres are evenly spaced in octaves. A second stage narrows each band. |
| `keyBands(sound, fallback)` | The same filters applied to Input B. With no connection, `levelled(50, 0.01, 0.08)` steadies the track's level or `sawPair(45, 1.0046, 0.4, 0.09)` supplies detuned saws and noise. |
| `bandLevels(sound, attackMs, releaseMs)` | A separate loudness envelope per band. |
| `rotateBands(sound, shift)` | The bands move around a ring. The highest wraps back to the lowest. |
| `multiplyBands(carrier, levels)` | Each carrier band follows its matching envelope. Both banks need the same count. |
| `mixBands(sound, mix, gain)` | The result returns to stereo. Mix ranges from 0 for dry to 1 for wet. Two optional arguments add some of the original highs, for example `mixBands(sound, MIX, 30, 5000, 0.3)`. |

Use `let x = bandState(initial)` inside a band loop to give each band its own memory. Set `pan` from −1 to 1. A bank without a pan loop plays in the centre. The chip holds four banks at once and reuses their space as soon as the last reader finishes.

## Hear saturation inside a filter

Open [OTA filter](effects/filter/ota-filter.spl.spl) in Script. Set Cutoff near 400 Hz and Resonance near 50%. Raise Drive slowly. Watch the amber wave change shape where the green ramp is loudest. Turn Bass up and down. It changes the output level, so you can bring the low end forward again after raising Resonance.

Choose Source and find `let first = saturate(a)`. The chip rounds off the peaks of the first stage before passing its signal to the second. Try changing that one line to `let first = a`. Lower Drive before comparing the two versions. Leave the other stages in place.

Use `saturate(x)` anywhere in an effect equation, including inside a feedback loop. Use `softClip(gain, bias, rate)` at the input when you want to set the bias and oversampling rate. Both use the same clipper. `float32(x)` lets a script round a calculation to single precision at a specific step.

For a different curve, open [Diode WDF](effects/filter/diode-wdf.spl.spl). Set Mix to **Wet**. Raise Drive until the peaks flatten, then lower Tone. The capacitor in this model remembers the previous sample. Its interaction with the two diodes changes how quickly the voltage can follow the input. Try **Dry** to hear what the circuit removed.

## Build a stereo filter

Open [ZDF filter](effects/filter/zdf-filter.spl.spl). Raise Resonance, then sweep Mode. At **Low** the buzz loses its edge. Stop at **Band** to hear a narrow region around Cutoff. At **High** the bottom drops away. Move Cutoff with each setting and listen for what stays.

Choose Source. The three `mark` lines give names to positions on a continuous control. For example, `mark MODE 50 "Band"` changes the readout at the midpoint. The positions on either side still read 49% and 51%.

On MIX an effect's face is a cube of three of its controls. The first three are used unless the effect names its own with a `cube` line after the controls. For example, [Echo](effects/delay/echo.spl.spl) says `cube TIME step FEEDBACK decay TONE oct`. The word after each knob sets how the axis is spaced: `step` moves only between whole values, `oct` in octaves, `db` in decibels, `time` in log time, `decay` treats feedback as the number of repeats, `slope` a ratio as 1 − 1/ratio, and `lin` evenly. Drag the point and every move is heard as a similar change.

To see how a filter remembers a signal, try this small effect in Script.

```spl
effect SMOOTH
  knob CUTOFF = 50
  signal buzz
  scope wave 16 ms
  control CUTOFF "Cutoff" exp 20 20000 "Hz"

  let g = prewarp(scaled(CUTOFF))
  let amount = g / (1 + g)
  for x in stereo
    state memory = 0
    let change = (x - memory) * amount
    x = memory + change
    memory = x + change
  end
end
```

Turn Cutoff down and watch the sharp drop in the green wave become a curve in amber. A smaller `amount` makes the output follow the input more slowly. `prewarp` converts the cutoff in Hz to a coefficient for the current sample rate.

Write the calculation once. SPL runs it for the left sample and the right sample. Each has its own `memory`. Assigning to `x` sets the output for that channel. A state declared above the loop is shared.

The [ZDF ladder](effects/filter/zdf-ladder.spl.spl) connects four of these stages. Set Poles to 2 to listen halfway along the chain, then turn it to 4 to hear all four stages.

## Watch a wave fold

Open [Folder 2X](effects/drive/folder-2x.spl.spl) in Script. Turn **Fold** all the way down. Follow the green ramp from left to right. Now raise **Fold** slowly. Each time the amber line turns back on itself, listen for a change in brightness. Move **Bias** to shift where the turns happen.

Open [Fuzz 2X](effects/drive/fuzz-2x.spl.spl). Raise **Fuzz** and watch the peaks flatten. Match the level with **Dry** before comparing the sounds.

Both programs use `scope wave 16 ms`. The traces show the first 16 milliseconds of the left channel on the same scale. The centre line is silence. For longer sounds use `scope 160 ms` to see the peaks from both channels.

Place `waveFold(gain, bias, rate)` or `softClip(gain, bias, rate)` on its own line before the first calculation. You can put filters on either side. Gain and bias can follow controls. For rate, choose a fixed multiplier of 1, 2, 4 or 8. Try changing the last argument from 2 to 1, then 4. Higher rates can reduce aliasing. Watch the cycle count as you go. Only the shaper runs at the higher rate.

## Run some lines faster

A distortion makes harmonics too high for the sample rate, and they fold back as notes that were never played. Put `oversample 2`, `4` or `8` above the lines and `end` below them:

```spl
oversample 4
  left = saturate(left * drive)
  right = saturate(right * drive)
end
```

The lines in between run four times a sample, with a filter on the way in and another on the way out. Inside, `sr` is the higher rate, so filters keep their tuning. The block can hold states of its own, declared on its first lines, and any calculation. Put delay lines, `write` and the song's clocks outside and read their values inside.

The filters delay the sound by 3 samples at 2, 5 at 4 and 6 at 8. Stellate lines up the other tracks to match. Inside your effect, mix the original in before `end` so it takes the same trip. Higher rates cost more, so watch the cycle count.

## Hear what a decibel does

In [Compressor](effects/dynamics/compressor.spl.spl), set **Ratio** to 1:1. Find `let gain = fromDb(change + makeup)`. Try `let gain = fromDb(-6)` instead. The output wave is about half as tall. At 0 dB it returns to its original height.

`fromDb` turns a gain in decibels into a multiplier. `toDb` measures the size of a signal. Both `toDb(-0.5)` and `toDb(0.5)` give about −6.02 dB. Silence reads −600 dB so you can keep calculating with a finite number.

Restore the original gain line. Raise Ratio to 4:1 and listen to the start of each hit. Compare three ways to use the same level measurement.

- [Compressor](effects/dynamics/compressor.spl.spl) turns down loud peaks. Increase Attack to let the first click through.
- [Noise Gate](effects/dynamics/noise-gate.spl.spl) turns down quiet tails. Raise Threshold to hear the gate close sooner.
- [De-esser](effects/dynamics/de-esser.spl.spl) turns down only the high band. Switch on Listen to hear what the detector hears.

## Catch a peak before it arrives

Open [Look Comp](effects/dynamics/look-comp.spl.spl) in Script. Set **Ratio** to 1:1. Move **Look ahead** from 1.5 to 10 ms. The amber hit moves to the right. Its height stays the same.

Now raise **Ratio** and lower **Threshold**. The green trace is what the detector hears. The amber trace is what reaches the output. The detector has a few milliseconds to turn the sound down before the loudest part arrives. Raise **Release** to hear the volume come back more slowly.

Three parts of the script work together.

- `scaled(THRESH)` reads the threshold in dB. `THRESH` alone reads a position from 0 to 1. Change a control's range in its declaration and the calculation follows it.
- `let peak = peakHold(level, releaseMs)` remembers a peak as it fades. `let reduction = follow(target, scaled(LOOK) / 3, releaseMs)` smooths the gain change. Use each as a top-level `let`. Times are in milliseconds.
- `lookahead LOOK` sets up two delay lines. Use `left` and `right` for the detector, then `delayedLeft` and `delayedRight` for the output. The mixer reads the same timing control to align the other tracks.

In the chip listing, select a DLOOP to trace its delay time or a BENV to trace its rise and fall settings. The two BENV instructions keep their own history, so this program can process whole blocks.

## See a string go sharp

Open [Stiff string](effects/string/stiff-string.spl.spl). Set **Pitch** to E4 and **Stiffness** to zero. Choose **Effect**. The amber peaks show frequencies in the ringing string. The numbered lines show where they would fall if every frequency were an exact multiple of the pitch.

1. Find line 1 at about 330 Hz. That is the fundamental.
2. Find line 6 at about 1,980 Hz. Listen again with **Stiffness** at 100%.
3. Compare the two peaks. The first stays near its line. The sixth moves to the right. The upper partials have gone sharp, giving the string a metallic sound. This is called *inharmonicity*.

The preview runs at 32 kHz. The filter stages delay the signal by fractions of a sample, so the amount of stretch changes with sample rate. Try the same comparison on a track.

To use this view in another effect, add `scope partials PITCH` near the faceplate. Replace `PITCH` with the name of a knob whose control reads MIDI or Hz. The grid follows that control. The peaks come from the rendered output. Height shows level relative to the strongest visible frequency, over a 60 dB range.

The first instruction in Stiff string is `mono()`. It averages left and right before filtering. Both names then start with that same sound. You can still change them independently. Delete `right = left` at the end to compare the filtered hit on the right with the ringing string on the left.

## Tune a delay by ear

Open [Plucked string](effects/string/plucked-string.spl.spl). Leave **Follow** off and raise **Decay**. Move **Pitch** one step from E3. The display reads **F3-40c**, forty cents below F3. A hundred cents make a semitone. Turn **Follow** on and move **Test note** to hear how a track will tune the effect.

Find `4 / 1200` in the right string. Change the 4 to 0, then try 8. Listen for the slow rise and fall as the strings drift in and out of phase.

`tapSamples(stringL, 2.5)` reads halfway between the samples two and three places back. Use `tap(stringL, 0.02)` for a delay in seconds. `write(stringL, ringL)` feeds the result back into the string.

## Reuse a delay circuit

Open [Diffuser](effects/space/diffuser.spl.spl) and try **Mix** at 100% with **Ring** at zero. Move **Diffuse** from zero to 100%. Watch the amber trace spread beyond the green one. The line `scope 160 ms` zooms in on the first 160 milliseconds. Change it to `scope 80 ms` to see the first reflections more closely. You still hear the full tail. Omit the line to see the whole audition.

The function `scatter` takes a delay line as its first argument. The two calls below use the same calculation, each with its own memory.

```spl
l = scatter(firstL, l, size * 0.0041 * sr, amount)
r = scatter(firstR, r, size * 0.0044 * sr, amount)
```

Try changing `firstR` to `firstL`. The compiler points at the second call and tells you where the first write happened. Restore `firstR` to give each side its own reflections. A line can be read many times and written once per sample. To switch an echo off, keep the write running and change the value you feed it.

## Make copies of a circuit

A function can own its memory. Declare `state` or `line` on its first lines and each call gets a set of its own. In a `repeat`, so does each pass. [Eight Strings](effects/string/eight-strings.spl.spl) makes eight strings from one:

```spl
def string(x, hz, ring, soft)
  line loop = 0.03
  state dark = 0
  let y = cubicTap(loop, sr / hz - (1 - soft) / soft)
  dark = dark + (y - dark) * soft
  write(loop, softLimit(x + dark * ring))
  return y
end
```

`repeat 8 as i` numbers the copies from zero. Use `i` to detune each one, and to place it: multiply by `cosTurns(place)` for the left and `sinTurns(place)` for the right, with `place` from 0 to 0.25. Add the results to a total made before the `repeat`. A state can also start at a different number in each copy, as in `state phase = i / 8`.

An effect has room for eight delay lines and 16 filters, counting every copy.

## Filter the input

Try replacing `highpass(40, 0.7)` with `lowpass(1200, 0.7)` in the same file. Listen to the beginning of the hit. Stack filters by putting one on each line after the declarations and before the first calculation.

| SPL | What happens to the input |
| --- | --- |
| `lowpass(1200, 0.7)` | Softens frequencies above 1200 Hz |
| `highpass(40, 0.7)` | Removes low rumble |
| `bandpass(800, 3)` | Emphasizes a band around 800 Hz |
| `allpass(800, 1)` | Shifts phase while keeping frequency levels even |

Both frequency and Q can follow knobs. Try `lowpass(200 + 4000 * TONE, 0.7 + 8 * RES)`. Q ranges from 0.1 to 128. The chip uses QVAR for moving Q or a fixed Q above 40. Higher Q concentrates the effect near the chosen frequency. The chip has 16 stereo filter slots. Select a BQ row in the microcode listing to trace it to its filter settings.

## Hold a sample

Open [Crusher](effects/drive/crusher.spl.spl). Start with Crush and Hold at zero. Raise Crush to change the height of the steps in the amber wave. Lower Crush again, then raise Hold. The flat parts now last longer. Tone softens the edges.

Try this in a new effect. Each time the phase wraps, the chip takes another reading of the input. Both sides use the same trigger and remember separate values.

```spl
effect HOLD
  scope wave 12 ms
  let phase = phaseStep(1 / 16)
  let trigger = phase < 0.5
  let a = sampleHold(left, trigger)
  let b = sampleHold(right, trigger)
  left = a
  right = b
end
```

`sampleHold` takes a reading when a condition becomes true or a numeric trigger rises above 0.5. It starts at zero. `phaseStep` advances by a fraction of a turn each sample. Replace `phaseStep(1 / 16)` with `phaseHz(1000)` for a thousand readings per second at any supported sample rate. Both clocks advance before reporting their first position. They run independently of the song.

[Ring Mod](effects/modulation/ring-mod.spl.spl) uses `phaseHz` for a fast wave and `blockPhaseHz` for slow drift. The latter advances by 64 samples once per DSP block. `softLimit` rounds the peaks and reaches full scale at ±3. `roundAway` rounds to the nearest integer, taking half steps away from zero.

[Lo-Fi](effects/drive/lo-fi.spl.spl) gives `noise` a different whole number from 0 to 4294967295 for each stream. Keep the seeds to reproduce the same crackle. Change one to move the clicks without changing the hiss. `lag(burst, 0.4)` moves 40% of the way to the new value on each sample. Use a fixed fraction from 0 to 1.

Open [VHS](https://3.stellate.app/?boot=off#design/effects/vhs) and choose **Loop**. Turn Tracking and Dropouts down. Raise Ticks to hear the heads switch nearly 30 times a second. Now turn Ticks down and raise Tracking. Watch the amber wave move relative to the input. Can you hear both the slow bend and the faster flutter?

For a repeatable decision, declare `state bits = 625341585`. Each `bits = nextSeed(bits)` advances one step. Read `seedNoise(bits)` twice and you get the same value, from −1 up to but excluding 1. In VHS, raise Dropouts all the way. Find the line that sets `gap` and change 0.06 to 0.12. Listen for how long the hiss takes over. Each new gap draws its own duration. Keep the seed between 0 and 4294967295. Outside that range the chip uses zero.

Declare each clock, noise stream, lag and sample hold in a top-level `let`. Share its value wherever you need it.

## Watch a sound move

Open [Autopan](effects/modulation/autopan.spl.spl) and choose a one-beat cycle. The `scope stereo` display puts the left channel above the right. Follow the green and amber shapes across the four beats. At zero Depth they match. At full Depth each side falls silent in turn. Raise Shape to shorten the trip between the speakers.

`beatPhase(1)` measures one beat in turns from 0 to 1. `sinTurns(phase)` starts at zero and reaches its peak a quarter turn later. `cosTurns(phase)` starts at its peak. A `powers 16 0.125 "beat"` control halves the duration at each step, from sixteen beats to an eighth of a beat.

## Sweep a filter

Open [Sweeping filter](effects/filter/filter.spl.spl). Set Sweep to one octave. The cutoff moves from its centre up to twice that frequency, back through the centre and down to half. `exp2(octaves)` converts the distance in octaves to a frequency multiplier.

Replace both `svfLow` calls with `svfHigh` to hear the other side of the cutoff. Try `svfBand` to isolate the moving band or `svfNotch` to remove it.

```spl
let wet = svfLow(left, hz, resonance)
```

Each call needs its own top-level `let` and keeps its own filter history. Cutoff in Hz and resonance from 0 to 1 can change on every sample. Select the BSVF instruction in the listing to trace both controls.

[Wah](effects/filter/wah.spl.spl) uses the strength of a hit to move the cutoff. Its `choice 0 2` control selects the nearest of three positions. The `mark` lines label them Manual, Up and Down.

## Follow the beat

Open [Tremolo](effects/modulation/tremolo.spl.spl) in Script and choose **Preview** on the small display. Raise **Depth** to 100%. The graph shows one bar. At **Pulse** 1×, each beat begins loud and goes quiet halfway through. Turn Pulse to 2× and listen for the extra swell between beats.

`beatPhase(beats)` tells you how far the song has travelled through a repeating cycle. It starts at zero, rises towards one, then returns to zero. Try replacing the phase line with `let phase = beatPhase(3)`. The next swell lands on beat four. Apply the effect to hear how a three-beat pulse moves through four-beat bars.

[Sponsor Duck](effects/dynamics/sponsor-duck.spl.spl) uses `songPhase(beats)` to lower the volume at the end of a phrase. During playback it works like `beatPhase`. Before the song starts or when you stop, it returns −1. That lets the volume recover. Use `beatPhase` when you want the pulse to continue while stopped.

Try `signal buzz 7 beats from beat 28`. The preview shows beats 28 through 34, so you can see the dip at the end of bar eight and hear the return. Count the first beat as 1. The preview starts with empty effect memory and leaves the song playhead alone.

| Expression | One cycle lasts |
| --- | --- |
| `beatPhase(0.25)` | A sixteenth note |
| `beatPhase(0.5)` | An eighth note |
| `beatPhase(1)` | A quarter note |
| `beatPhase(4)` | One bar |

Use a number, a knob or a calculation that stays constant through a processing block. The shortest period is 1/16 of a beat. Save the result in a `let` to share one clock across several calculations. Seeking follows the new song position. While stopped, the effect keeps moving at the current tempo.

## Let the track tune an effect

Open [Second string](effects/string/string.spl.spl) in Script. On the small display, tap **Preview**. Leave **Test note** at **None** and listen to **Effect**. The string starts at 220 Hz. Move **Test note** to A4 and listen again. The ringing moves up an octave. Switch **Follow** off to compare with the fixed pitch.

`trackNote` is the latest MIDI note number on the track. It starts at −1 and can keep its value after a key is released. Use it for pitch and read `trackGate` for key releases. A send has no track note. The test setting stays in the preview. When you apply the effect, the track supplies the note.

```spl
let pitch = 220
if trackNote >= 0
  pitch = 440 * pow(2, (trackNote - 69) / 12)
end
```

Select the `if` line in the effect listing to find `KNOTE`. DSP-88 reads the note once for both channels. The formula uses equal temperament with A4 at 440 Hz.

## Shape a sound with a key

Open [Key swell](effects/dynamics/key-swell.spl.spl) in Script and choose **Preview** on the small display. Set **Test hold** to 50%. The top trace shows a steady buzz. The lower trace rises while the key is down, then falls halfway through the preview. Raise **Release** and listen for a longer tail. Lower **Velocity** and try again with **Touch** at zero. How much difference does a softer strike make now?

Only the preview uses Test hold and Velocity. Apply Key swell to a track with held notes. Drum hits leave the gate closed.

| SPL input | What it reads |
| --- | --- |
| `trackGate` | 1 while any voice on the track is held, 0 after the last release |
| `trackVelocity` | The newest strike from 0 to 1, retained during release |
| `trackNote` | The newest MIDI note, or −1 before the first note |

These inputs describe the whole track. If two notes overlap and you release the newer key, the gate stays open and the latest strike still sets the level. Each input compiles to one `KNOTE` instruction, even when several expressions use it.

## Try an effect before using it

In Design, **Loop** beside the piano repeats the test signal. **Sweep** moves a sine wave from 40 Hz to 10 kHz and back. Watch the frequency in place of **Buzz** or **Hit**. Click it to return to the original signal. Play a piano key to hold a pitch, or to strike a string at that pitch. Compare **Dry** and **Effect** while turning a knob. Escape stops the loop. On a live insert, choose **Test** first and **Live** to return. **Hide** folds the microcode table.

Copy the address to share a factory effect, for example [Stiff String](https://3.stellate.app/?boot=off#design/effects/stiff-string). The link opens a copy in Design if the song has none. Script addresses use `#design/script/folder/file` for programs in the shipped catalog. They open the original text without running the script. Open a link in a new tab to keep another draft in view. It carries no edits or song data. The browser tab title shows the build.

Open **ZDF Ladder** in **Design → Music Effect → Factory**. Compare **Dry** and **Effect**. Drag **Cutoff** left and watch the sharp corners round off in the lower trace. Switch **Buzz** to **Hit** and raise **Resonance** to hear the filter ring. The knobs update the SPL defaults in your draft. **Apply** keeps them and **Revert** restores the saved design. Once the effect is in the mix, its live knobs control the selected insert.

## Follow a decision

Open [Wavefolder](https://3.stellate.app/?boot=off#design/script/effects/folder). Choose **Loop**. Set **Drive** to 1× and **Bias** to zero. The amber wave follows the green ramp. Slowly turn up **Drive**. Each time the amber line turns back, listen for a change in brightness.

Find `if t > 2` near the bottom of the script. Before that line, `t` climbs from 0 to 4. Above 2 the program takes `4 - t`, so the second half travels downhill. Try changing `4 - t` to `2`. Leave **Loop** on as you type. When the line is incomplete, **Last valid sound** means you’re still hearing the previous version. Once the line works, listen for the change. What shape replaces the downhill slope? Compare the two sounds at the same Drive setting.

Press **Esc** while editing to undo the experiment, or click outside the editor to keep the text. Your track stays as it was until you apply the effect. Changing the circuit starts a fresh chip. Moving a knob or editing a comment keeps the sound in its memory.

In a microcode listing, **BGT** tests which samples are above the threshold and **BSEL** chooses the result for each sample. **BCMP** handles other comparisons such as equality. Inside a feedback loop, **KCMP** tests one pair of values and **KSEL** chooses which value to keep. Both branches still run. Keep delay writes outside the decision so the line advances once per sample.

## Follow an effect into the DSP

Open [ZDF Ladder](https://3.stellate.app/?boot=off#design/effects/zdf-ladder) and choose **Loop**. Raise **Drive**. What happens to the sharp corners of the buzz? Hover over the slider. Blue marks the starting value and yellow marks the lines that read it.

Click the number beside **Drive**. The first line softens the peaks. Click again to see how the effect turns down the output as you add drive. A third click takes you to the starting value. The number always shows where the next click will go. Press Escape to leave the text field before playing a note with the computer keyboard.

Run [Echo](effects/delay/echo.spl.spl) and open its SPL in **Design → Music Effect** on the large display. Put the cursor on the line beginning with `let secs`. The amber numbers in the **SPL** column show where the chip calculates the delay. Click a numbered step to return to its formula. Blank cells mark work the chip does automatically.

Change `15.99` to `14.99`. Look for the new value under **Draft Microcode**. You can inspect the instructions and cycle count before changing the sound. **Revert** discards the edit. **Apply** updates the effect.

The effect preview shows two DSP-88 limits. **Cycles** measure processing cost. **REG** counts the most writable scalar registers the program needs at once. The chip has 172 available after reserving the inputs. A long chain of calculations can reuse a handful of registers. If the compiler reports that the registers are full, move a calculation closer to where you use it or combine partial results earlier.

Choose **Design → Music Effect → Factory → Smoother**. The SPL label means you can edit the factory design in your song. Its [source file](effects/dynamics/smoother.spl.spl) defines the filter and its controls. If you change the file in the repository, run `npm run spl:index` to regenerate the factory program and `npm run spl:check` to check it.

To hear how it works, turn **Sense** to zero and lower **Base**. Then raise **Sense** and listen to the start of each hit. The two filters open when their outputs differ. Find the assignments to `firstL` and `secondL` in the listing. The chip can write each result directly into its state register once the old value is no longer needed.

Now select the last assignment to `left`. Look below `END`. The chip still has the original sound in B0 and the filtered sound in B2. It subtracts the original, scales the difference by **Mix**, adds the original back and sets the output level. These four steps work on a whole block at a time. The filters above them need the previous sample, so they stay inside the loop.

## Wire a DSP patch

Open [Tremolo patch](effects/modulation/patch-tremolo.spl.spl) in Script. Press **Run** to build it, then choose **Board** in Music Effect Design. Follow the wire from `rate` to `lfo`. Change the upper limit of the rate knob from 12 Hz to 6 Hz. Open **SPL** to see the new limit beside the knob. **Apply** sends text edits back to the board.

A small patch can use the same source format. This one trades the left and right channels.

```spl
design.tool value=2
design.dsp name="SWAP" knobs=["P1","P2","P3","P4"] nodes=[
  ["input","IN",30,100],
  ["output","OUT",240,100]
] wires=[
  ["input","L","output","R"],
  ["input","R","output","L"]
]
```

Each node row gives an ID, chip module, board coordinates and optional settings. Each cable row names the source, its output, the destination and its input. A socket accepts its name or its zero-based number. The editor marks broken connections on the cable row. A `NATIVE` node accepts the insert name in `{"fx":"ROOM"}`.

To contribute a template, copy an `effects/patch-*.spl` file. Give it a new name, title, icon, listening tip and the next unused `# @patch` number. Keep existing slot numbers stable. Run `npm run spl:index` and `npm run spl:check`. The board and Script share the same chip compiler. See [studio tools](studios/README.md#wire-a-studio-tool) to put a graph on a studio card.

## Give a knob a list of values

[Trance Gate](effects/modulation/trance-gate.spl.spl) offers three step lengths. This line converts the knob position into beats.

```spl
let beats = [0.25, 0.5, 0.125][scaled(RATE)]
```

Use a `choice` or `steps` control starting at zero, or a switch. Give each position one fixed number. Fractions like `1/3` work too. The compiler checks the length against the control and evaluates the selection once per chip block. [Ping-Pong](effects/delay/ping-pong.spl.spl) maps nine positions to straight, dotted and triplet delays.

## Follow an echo around the loop

Open [Machine Echo](effects/delay/machine-echo.spl.spl) in Script. Set **Time** near 250 ms and raise **Feedback**. Each orange peak in the preview is another trip through the delay. Turn **Tone** down. The first repeat still sounds bright compared with the last because every trip passes through the filter again.

Choose **Source**. Find `let wetL = cubicSat(darkL)` and the matching line for the right channel. Try replacing the two calls with `darkL` and `darkR`. This removes the soft bend that rounds off loud peaks. Use **Revert** to restore the original.

- `glide(target, amount)` starts at the first target, then moves a fraction of the remaining distance each sample. Targets below zero become zero. The fraction must be a constant above zero and at most one.
- `fastSinTurns(phase)` uses the chip's approximate sine for slow modulation. One turn is one cycle.
- `cubicSat(signal)` rounds peaks with a cubic curve and limits the output to ±1.
- `float32(value)` rounds a result to single precision. In the feedback loop even small rounding differences can accumulate.

The separate [Echo](effects/delay/echo.spl.spl) example measures delay in sixteenths and includes a dry/wet mix.

## Edit a gate or a repeating slice

Open [Trance Gate](effects/modulation/trance-gate.spl.spl) and choose **Source**. Find `stepMask`. Each `x` opens the gate. Replace one with a dot and preview the gap. The first step is zero. The mask repeats after its last mark and accepts 1 to 32 marks. The example resets the index after 16 steps. To change that cycle, change both 16s on the `position` line to the length you want.

[Amp Tremolo](effects/modulation/amp-tremolo.spl.spl) uses `syncPhase(beats, freeHz)`. A positive beat length aligns the wave to the song at the start of each chip block. Set beats to zero to keep the wave moving at the free rate through a seek.

[Chopper](effects/modulation/chopper.spl.spl) makes four decisions at the start of a slice. Each `noiseBlock(seed)` with the same seed draws the next block from one stream in declaration order. Use `noise(seed)` for independent generators that start alike.

Try [Tape](https://3.stellate.app/?boot=off#design/effects/tape). Choose **Loop**, play a high key and raise **Wow**. Listen for two speeds of pitch change. Turn on **Brake** and release it before the sound dies. Now let it stop completely before you release it. How does the restart sound different?

In [the source](effects/delay/tape.spl.spl), change the fast oscillator from 6.3 Hz to 3 Hz. The longer bend stays the same. Look for `let motion = slideKnob(WOW)`. With `automation step`, ordinary knob reads take the new value at the start of the audio block. `slideKnob` spreads that change evenly across the block. It starts at the first setting and reaches each new setting on the last sample. Give it a knob name and use the result in as many calculations as you like. The chip uses one BSLIDE instruction per ramp.

[Ensemble B](effects/modulation/ensemble.spl.spl) uses `phaseFrom(rateHz, initialTurns)` to start each oscillator at a different point. Changing the rate leaves the phase continuous. A `blockTap` can read a distant head before `delaySamples` records a nearer one on the same line. [Ensemble C](effects/modulation/ensemble-c.spl.spl) adds `@revision C` to the same `@insert` name. Design selects the revision when you open the effect. Existing copies keep their code. Both versions use `automation step` to take knob changes immediately at the next audio block.

[Transient](effects/dynamics/transient.spl.spl) uses `automation 16` to follow quick knob moves. Put the declaration above the signal code. During a change the mixer reads the ramp at the first sample of each group of 16. Try `automation 32` to spend fewer cycles. Omit the line for the default timing, which reads the end of each group of 64. The interval limits block length even when the knobs stay still. That keeps a clock-driven sweep steady.

Try [Formant](effects/filter/formant.spl.spl). Click **Loop** with a buzz selected and slide Vowel from EE to OO. Three resonances move together while the buzz keeps the same pitch. Start from AH and raise Move to sweep through the vowels every four beats. Each channel keeps its own filter history inside the stereo loop.

Use `scope spectrum 5000 Hz` in another faceplate to see the same graph. The numbers under the bars are frequencies. The tallest bar marks the strongest frequency in the output. The display covers 60 dB below that peak. Choose an upper limit between 500 and 16000 Hz.

[Flanger](effects/modulation/flanger.spl.spl) uses `let echo = feedbackDelay(tape, left, distance, gain, 0)`. The result is the delayed signal. Mix in the original yourself. Try changing the last argument to 0.5 to darken each repeat. Feedback ranges from −1 to 1 and damping from 0 to 1. Use a separate line per channel among the first four lines. Keep feedback below unity in magnitude for a fading echo.

[Doubler](effects/delay/doubler.spl.spl) uses `let target = noiseHz(21305, 4)` to pick a new value four times a second. The first draw happens immediately. The chip rounds each period up to a whole sample. Give it a fixed positive rate and an integer seed from 0 to 4294967295. Follow with `let drift = lag(target, 0.000015)` to turn the jumps into gradual changes.

[Wider](effects/space/wider.spl.spl) uses `delaySamples(line, signal, samples)` to hear a short copy of the signal. The chip reads each sample before writing the next, even when the delay is shorter than a block. Reserve a dedicated line among the first four. Lookahead takes the first two when enabled.

Use `blockTap(line, samples)` to read the delay as it stood before the block's writes. Read each line before writing it. For short delays that need to hear writes from earlier in the same block, use `tapSamples` throughout the effect. The chip processes up to 64 samples in a block.

## Add a factory effect

Copy [Line Enhancer](effects/filter/line-enhancer.spl.spl) into a new file in `ui/spl/effects/`. Give the file a lowercase name with hyphens and the effect a unique name starting with a letter. Keep the title, icon and listening tip directly above the effect. Use the next free `# @factory` number (15 after Look Comp). Existing numbers keep saved commands pointing at the same design. Leave out that line to publish a Script example alone.

To edit a machine insert, find its `@insert` line in `ui/spl/effects/`. Keep the exact machine name in both the declaration and the effect header. Keep the four controls in their original order with their original defaults. Check the generated program against the previous one and the native insert. An insert already has a place in the machine menu, so leave out `@factory`.

Run `npm run spl:index` and `npm run spl:check`. Open your effect under **Design → Music Effect → Factory**, change a value and press **Apply**. Open a fresh copy to check its starting settings. Include the generated catalogue, microcode table and JSON program with your SPL file.

For a listening exercise, open **Line Enhancer**, set Mix to 100 and start with Mode at zero. The filter guesses each sample from the previous four. Raise Mode to 100 to hear the part it missed. Try a steady buzz and then a short hit. Which was easier to predict?

## Switch effects in Mix

Run [Echo](effects/delay/echo.spl.spl) and [Tremolo](effects/modulation/tremolo.spl.spl) in Script. Open **Mix → Inserts** and add **USER**. Choose a program under **Design**. The icon comes from its `@icon` line and the knobs from its faceplate. Switching programs loads their starting settings and keeps the slot’s mix and bypass. Undo restores the previous program and knob values. Choose **Dry** to disconnect a program, or bypass it to keep the settings.

## Edit a shared effect

Open the pencil beside Tremolo in Mix. On the large display, **ON** lists the tracks, drum pads and groups that use this program. Choose one and turn **Depth** down. The volume on that copy steadies while the others keep pulsing.

To change the panel for every copy, replace `"Pulse"` with `"Speed"` on the `control RATE` line. On touch, tap **OK** to close the keyboard. **Apply** updates the running design in place, even with all 64 slots full. The arrow takes you back to the same insert. **Undo** restores the previous program. **Revert** discards a draft before applying it.

Knob values and automation stay at their numbered addresses. Move the `control` lines to rearrange the panel. Moving the `knob` lines changes the signal connections. The editor names the first one that changes.

Drafts stay with each open program during this session. Apply edits before saving or reopening the song. Use Script for a file that builds multiple designs or runs other commands.

## See the path of an effect

Open an effect's SPL in Design and choose **PATH**. Each box is a line the sound goes through. Click one to go to its line. An orange dot is a knob that reaches it. A dashed wire is feedback. Boxes in a frame belong to a `repeat` or an `oversample` block. Settings worked out along the way have no box.

## Follow a sound through an effect

Open the Tremolo study, choose the chip and click **Note** to start the loop. Turn **Depth** up. **IN** shows the sound entering Tremolo. **OUT** shows what leaves it, including any dry signal mixed in. **TRACK** shows the level after the rest of the strip. Bypass Tremolo and the first two meters go dark. The track still plays.

Add `meter level` to an effect faceplate to put the output meter beside its power button in Design. When a program runs twice on a track, the meters follow the selected slot. For a group or drum pad, play the song and use **Solo** to listen in context. In a voice preview, the eight bars beside the notes show the track’s voice envelopes. Turn the fader down to see how those voices keep working even when the output is silent.

## Play a picture loop

Choose an empty scene in **VID → Motion** or **Solid**. Hover over a picture to see it move. Click to open its source and controls. On either display, **Script → Open → Pictures → 1980s Loops** lists the collection. Run applies the loop to channel 1. You can undo that edit.

- [Pacific 88](pictures/80-coast.spl), [Last train](pictures/80-city.spl) and [Match point](pictures/80-rally.spl) use perspective, parallax and rebounds.
- [Prism club](pictures/80-prism.spl), [Night watch](pictures/80-radar.spl) and [Hyperspace](pictures/80-tunnel.spl) turn triangles and outlines into light.
- [Channel 8](pictures/80-channel.spl), [Side B](pictures/80-cassette.spl) and [Peak hold](pictures/80-levels.spl) use split type, spinning reels and a clocked meter. The meter follows the bar clock, independent of sound level.
- [Vector lab](pictures/80-vector.spl), [Memphis shuffle](pictures/80-confetti.spl) and [Satellites](pictures/80-orbit.spl) combine wireframes, moving shapes and tilted orbits.

### 1980s Broadcast

In **Script → Open → Pictures**, choose **1980s Broadcast**. The four pieces use the same three-colour station mark. [Station ident](pictures/tv-ident.spl) introduces it, [Evening news](pictures/tv-news.spl) brings up a headline and [Tonight](pictures/tv-tonight.spl) shows the schedule. Change the times and titles at the top of Tonight. Try reading them aloud before the bars slide away.

For [Lower third](pictures/tv-lower-third.spl), put a moving picture on channel 2. Change `name` and `place` in Script, then press **Run**. Channel 1 sits in front. The command `motion.air ch=0 key=true` sets its blend to KEY, so colour zero lets the picture behind it show through. The private preview shows the title alone. Drag **Height** to keep the lettering clear of the subject.

Try `headline("ON AIR",160,100,24,8)` after `use "broadcast"` and `motion.new`. Select that line in Motion and change **Face**. In SPL, put `motion.set key="face" value=1` just after the headline for upright bold. Use 2 for italic or 0 for the thin strokes used by `caption`. Each bold or italic letter uses one polygon, including both holes in an 8.

For mixed case, try `motion.add kind="TEXT" font="SCRIPT" text="Late Show" h=24 col=8`. Choose **Face** on the Shape tab to try the same line in News or Round. With the type cartridge or faces disk out, Motion shows its missing faces in Sans. Put the cartridge or disk back to restore them. The mask uses the colours already in the scene, so include shades between your text and background colours for smoother edges.

Open [Evening news](pictures/tv-news.spl) and turn **Spin** down to zero. Watch a meridian as you turn it back up. A negative value reverses it. The two balls share a rotation. The shaded one hides the far side of the wireframe. **Tilt** moves the camera so you can look over a pole while the headline stays put.

Pause a card and open **Typeface**. Compare the narrow letters of News with the wide strokes of Techno. Watch the smaller line under the headline or the programme names in Tonight. [Define your own menu](../../docs/SPL-PANELS.md#choose-a-font-by-name) with `choice`. The picture gets both the name and its position in the list.

Type your own call letters in **Station ident**. The three layers of the sign change together. In **Lower third**, edit **Name**, **Place** and **Station**. In **Evening news**, edit **Headline** and **Report**. Each time in **Tonight** labels a field for a programme title. To change the times, edit those labels in the script.

**Run** saves the card. Choose **Controls** in Motion to change the wording later. **Update** keeps the new version and **Undo** restores the old one. To make a card that other people can fill in, [add a text field](../../docs/SPL-PANELS.md#let-the-player-write-the-caption).

All four pieces run for four bars. Shorten **Entrance**, then watch how much longer you have to read the card. The [broadcast library](libraries/broadcast.spl) sets the easing, hold and exit for each layer. The entrance slows to a stop. The exit accelerates.

### Optical Toys

Use the gallery arrows to find [Paper iris](pictures/iris.spl), [Pendulum wave](pictures/pendulum.spl), [Spiro bloom](pictures/bloom.spl) and [Venetian blinds](pictures/shutters.spl). Try Phase at zero in Pendulum wave, then at 24. Watch one dot as the wave passes.

### Switch pictures

In **Motion** or **3D**, choose a thumbnail below the stage. On the small display, tap the scene name. Choose **Try in Sequence** or **Try Clip** on touch. Pick a layer and bar, then choose **In Mix** to watch the cut. **Edit Scene** takes you back to the stage and remembers the cut. **Place Scene** adds the clip. Undo removes the cut and keeps the artwork.

**No channel** means the scene is ready to assign. **Slot busy** means another scene is already drawing into that slot. Choose a different slot under **Plays Into**. Click a frame in **Timeline** to return to that pose.

### Reopen a loop

Save the song and open it again. In **VID → Motion** or **Solid**, select the scene and choose **Controls**. Try the switches and sliders without opening the editor. Tap the picture to pause, then drag **Step** to compare poses. **Cancel** discards the preview. Choose **Script** to edit the source. **Update** changes the scene in place. Paint stays in its slot and the channels stay connected. **Undo** restores the previous setting.

If you changed the shapes by hand, **Copy** previews the script in the first empty scene. **Run** keeps the new version and sends it to the channel named in the script. The first scene keeps its hand edits. Copy needs a free scene and enough room for the new palette. Editing the source starts a new picture and uses the defaults in the text.

The [neon library](libraries/neon.spl) draws the shapes. Copy a loop into a new file in `pictures/`, change its title, and set the controls with `slider`. Add `# @gallery Optical Toys` or name your own collection in the opening comments. Include `@title`, `@icon` and a short `@about` tip. Run `npm run spl:index`. The gallery and Script menu sort by collection and title. Use the arrows to turn pages of up to twelve pictures. On touch, step through one loop at a time. Each scene has room for sixteen shapes. A blank palette frame lets the background colour show through. Painting that frame gives the scene a backdrop.

## Draw with the pixel chip

Open [Rings](pictures/rings.spl) in **Pictures** and choose **Preview**. Pause the picture and raise Density. Notice where the bands meet. Play it again to see them travel. Tap the channel number to try a different seed and speed. Your knob settings follow you. **Run** replaces the source on the selected channel. To share a setting, edit `start` on its `design.control` line.

Try [Munching Squares](pictures/munching-squares.spl). Change `"XOR"` to `"OR"` and preview again. Look for the corners that stopped blinking. Change `palette="RAINBOW"` to `palette="MIAMI"` to see the same motion in Miami colours.

The picker above the picture on the Design board changes the same setting. Leave out the palette or choose `"OWN"` for colours from the layer seed. Numbers 0 through 8 also work.

[The palette library](libraries/palettes.spl) gives each named palette four RGB stops. The chip travels out and back through them in 256 steps. To change a stop, edit the three hex digits, run `npm run spl:index` and rebuild the chip with `bash wasm/build_vse88.sh`. Run `node tests/vse88.test.mjs` to compare Design with the chip. Keep the names and row order stable for saved work.

Each row of `design.pixel` gives a node name, its operation, two coordinates in the patch editor and an optional map of settings. In `["xo", "XOR", 150, 50, {"a": "x", "b": "y"}]`, the strings connect two earlier nodes to the inputs of XOR. A number sets a parameter. In [Mirror](pictures/mirror.spl), `"n": -1` shifts the width right by one bit to find the middle. READ and BOX2 sample the existing channel. Without either one, a picture patch draws its own source. Connect the result to OUT.

To add a factory patch, keep `design.tool value=1` and `design.pixel` first, use literal arguments, give the file an unused `# @pixel` number and add a tip with `# @about`. Run `npm run spl:index` and include [the generated table](../os/core/micro-pictures.js). A file without the number stays in Pictures only.

For a private preview, select the video tool, declare one pixel source, optionally rename it and declare controls, then select a channel and use the design. Give each adjustable source input a `start` byte from 0 to 255 on its `design.control` line. This supplies the factory starting point and the reset value. An explicit `vid.knob` after Use overrides it for a particular channel. Preview reads these declarations without executing the script. It shows the source alone at full opacity, before transforms, channel effects, feedback or other layers. Its meter counts a solo frame at the song’s resolution, antialiasing and frame rate.

### Give a picture its controls

Open [Sundown](pictures/sundown.spl) and choose **Preview**. Pause. Turn **Reflection** off, then on again. The strips of light return at the same point in their motion. Try **Swell** at zero and at full strength. Press Play. Which part of the image moves?

The Sun and Water groups come from three lines after the graph. Here is the switch.

```spl
design.control k=2 start=255 group="Water" label="Reflection" scale="switch" tip="Show the sun again below the horizon."
```

Move the Swell declaration above Reflection and preview again. The slider moves up in Water. The chip connections stay put. The switch still sends 0 or 255 to setting 2. The `mirror` node reads that byte and `off` tests whether it is below 128. The setting `start=255` starts the reflection on.

**Radius** shows how to display a measurement. Its `steps` scale runs from 36 to 99 pixels. The graph shifts setting 1 right by two bits and adds 36. The display range describes the calculation. Changing the label or unit alone leaves the image untouched. For a raw byte like Slant in Four Waves, set `high=255`.

**Run** keeps your current settings on the channel. To change them later, open the channel’s source script. **Update** keeps the new settings and **Undo** restores the previous ones.

### Follow four waves

Open [Four waves](pictures/plasma.spl) and choose **Preview**. The picture starts on channel 2. Pause on a bright patch. Move **Slant** from 0 to 128. One diagonal wave has moved half a turn. Now try **Bend**. Which parts of the picture stay put?

At zero on both controls this patch draws the chip’s standard Plasma. The first two waves run across the screen and down it. The third crosses them diagonally. The fourth bends around a smaller wave. **ROLL** reads the same draw from the channel seed each time, so the wavelengths stay steady as the picture moves. **AVG** mixes the two pairs of waves.

To see all four waves behind a wall of monitors, start with a fresh picture and run **Rings** and **Monitor wall** on channel 1. Run **Four waves** on channel 2. In **VID → Channels**, bring channel 1’s fader down to 50%. Follow one band of colour as it crosses the seam between two monitors. At 320 × 200 with smoothing on Low, the two channels use 480,000 of 512,000 cycles per frame. Watch **Chip load** while trying a wipe. The extra work lasts as long as the wipe.

### Draw the rim of a lava lamp

Preview [Lava](pictures/lava.spl). Pause and set **Swirl** to zero. Follow the straight rows and columns of pools. Raise **Swirl** slowly. Each row shifts across by an amount that depends on its height. Each column moves up or down according to its distance from the left edge.

Try **Rim** at 128. Only a thin outline changes. To widen it, find the two **RAMP** nodes at the end of the script. Change the second start from 150 to 175 and preview again. The first ramp switches the outline on above 128. The second switches to the inside colour above 175.

In **Script**, click the line starting with `"oct"`. The strip below the code shows which instruction the chip runs and how often. **FRAME** means once per frame. **ROW** and **COL** mean once per row or column. **PIXEL** runs at every dot. Press **Tab** at the end of a partial name inside quotes to complete a node type, input name or wire.

Lava uses all 64 instructions. On the `offset` line, replace `"three"` with `3`. The chip needs one more instruction to load that number. The editor points back to the input that can reuse `"three"`. Undo the change to fit again.

At its opening settings, Lava matches the [Lava Lamp backdrop](../backdrops/06-lava-lamp.json) when you use the same layer seed, pitch and speed. The backdrop runs at speed 40. The SPL version follows the layer speed. Allow four chip cycles per pixel for the editable picture or three for the backdrop, plus mixing.

### Fly through a tube

Preview [Through the tube](pictures/tunnel.spl). Turn **Twist** up, then switch **Rings** on. Follow a band towards the edge. How can the picture still move forward when it has stopped turning?

Find the node named `depth`. Dividing by the distance from the centre packs the bands close together around the opening. Adding time moves them. The `angle` branch wraps checks around the walls. Rings masks out that branch. Try `palette="MIAMI"` for Miami colours. With `black=true`, index zero stays black even when a note rotates the palette. Key still lets the next channel show through at zero.

With Twist at zero, Opening at six pixels and Rings off, this draws the standard round Tunnel. Here Twist adds turns to the seed’s own setting. The three designs below give you direct control over the number of turns.

### Change the walls of a tunnel

Open **Design → Script → Pictures**. Preview a design, then pause to see what each setting changes. Try a short station break with a title on layer 1 and the tunnel on layer 2. Choose **Save Scene** to keep a take for Sequence.

| Design | Try this | Match the built-in Tunnel |
|---|---|---|
| [Petals](pictures/petals.spl) | Widen the opening. Count the lobes and switch Rings on. Which way do your eyes follow the stripes now? | Flower with five petals. Rings off gives Stripes. Rings on gives Rings. |
| [Marquee](pictures/marquee.spl) | Switch Diamond on. Raise Bulb until the lights meet. Set Wall to zero and use Key to reveal another picture through the gaps. | Square or Diamond with Dots. Set Bulb to 8, Lamp to 231 and Wall to 11. |
| [Brickwork](pictures/brickwork.spl) | Set Twist and Stagger to zero, then move Stagger to 16. Watch every other row shift half a brick. | Round with Bricks. Set Stagger and Gap to 16, Brick A to 201, Brick B to 61 and Mortar to 31. |

For a direct comparison use the same palette, seed, opening, twist, speed and pitch. The built-in Tunnel costs three cycles per pixel before mixing. Through the tube costs four. The three designs above cost five each. Use the built-in version to free up space for more layers when you only need its standard shapes and textures.

### Turn a diamond into a square

Open [Diamonds](pictures/diamonds.spl) and pause the preview. Set **Drift** to zero and **Bands** to eight. Look at the top corner. Switch **Square** on. Where did the point go?

The two shapes share a centre. The node named `diamond` adds the horizontal and vertical distances from it. The node named `square` takes the larger distance. On the vertical axis those answers agree. Moving sideways from the top of a square leaves the colour unchanged until the horizontal distance wins.

Set **Bands** to one for a smooth gradient. Play the picture and raise **Drift**. The centre travels twice across for every three vertical swings. Try it under a station title. On touch, scroll down one row to reach Bands.

The **Solo** meter shows the share of the video chip’s frame budget used by this preview alone. **Run** puts the patch on the selected channel. Check the full mix in Video. If you need more room, native Cycle with Shape set to Diamond or Square saves three cycles per pixel. To match the opening picture, use four rings, Miami, Drift 80 and eight bands.

### Move the water or the colour

Open [Surf](pictures/surf.spl) in Script and press **Preview**. Pick a crest. The blue turns to white and back. Does the crest move sideways?

Switch **Hold colour** on. The frame stands still. Bring **Drift** halfway up. The crest travels left by a pixel each frame. Release **Hold colour** and watch the two motions together. Try **Bands** at one for a soft wash or eight for stripes.

For a title, keep the lettering on layer 1 and choose **To layer 2** before pressing **Run**. Run replaces that layer’s picture. For the opening look at a lower chip cost, use Cycle with Waves, two rings, Ice and eight bands. Cycle saves three cycles per pixel when you only need the colours to move.

### Set a title over a moving picture

Open **Scenes → Chip Pictures** to try [Petals](pictures/petals.spl) on the selected layer. On touch use **+** in Sequence. **CYC/PX** shows how many cycles the chip spends on one pixel. Adjust Twist, then choose **Save Scene → In Video** to try it at the current bar. **Place Scene** adds a clip. **Run** replaces the layer default.

To add a picture, give its SPL file a unique `@pixel` number, a `@title`, an `@icon` drawn at both sizes and an `@about` listening or viewing cue. Run `npm run spl:index`. The menu lists generators by title. Effects and wipes stay with their own tools.

Open **Scenes → New Title** to try [Title](pictures/title-card.spl). The text field and menus edit the same SPL line you see in Script. A slash starts the second line.

    vid.title text="EVENING/EDITION" font="NEWS" look="NEON" speed=64 knobs=[1, 0, 0, 0, 0, 0]

The six knobs control motion, size, typing speed, colour, position and entrance. Try motion 1 for still lettering or 2 for rolling credits. A size of zero fits the words to the screen.

**Save** adds a scene. Choose **In Video** (**Video** on touch) to try the saved title at the layer and bar you started from. Turn on **In Mix** to see the lettering against the other layers. Choose **Place Scene** to put it there or close the preview to leave the sequence alone. **Edit Scene** changes the lettering wherever the scene appears. The library name stays the same so you can still find it.

### Keep two takes of a picture

In Script, preview [Spiral](pictures/spiral.spl) and choose **Save Scene** (**Save** on the small display). Switch **Spiral** off and save again. Open **Video → Scenes**. Try **Spiral** and **Spiral 2** on the same layer at different bars. Add a wipe where they meet.

Each take keeps the preview’s settings, speed and seed. The two scenes share a design slot. Saving leaves the sequence alone. **Run** replaces the selected layer’s picture.

Select a clip in **Sequence** and choose **Edit Scene** (the pencil on touch). When the scene appears more than once, **This Clip** gives just that appearance its own scene. **All** shows how many clips will change together. Both keep the timing, wipe and Mangles on each clip. **Save Copy** (**Copy** on touch) adds a new scene without changing the sequence. The editor follows the new scene. Use **In Video** to return to the clip or try an unplaced copy at the original bar.

Try changing the palette in the code. If another scene or layer shares the design, Stellate uses a free slot for the changed program. Adjusting the controls alone needs no extra slot.

### Follow a stripe around the centre

Open [Spiral](pictures/spiral.spl) in Script and press **Preview**. Pause and follow a stripe around the centre. Where do you land after one turn? Switch **Spiral** off and trace it again. Now every point on the stripe is the same distance from the centre. In the graph, **DIST** draws those rings and **ANGLE** winds them into a spiral.

Try [Marble](pictures/marble.spl). Four waves make a still picture. The colours travel through it. Switch **Hold colour** on and move **Slant** to shift just the diagonal wave.

For a title, try Spiral on layer 2 at 47% opacity with Words on layer 1. Each editable picture costs four cycles per pixel before mixing. If the chip starts holding frames, the built-in Cycle shapes Spiral and Plasma save those four cycles.

### Put a shot over a presenter’s shoulder

Run **Station ident** on channel 1 with another picture on channel 2. Open [Over the shoulder](pictures/shoulder.spl) and press **Preview**. The station shrinks into the upper right. Press **Run** to see the scene behind it. The ident already uses Key. For other sources choose Key so the empty part of the frame shows the next channel.

Move the inset to the left by changing 136 to 24. The two shifts double the distance between samples, so a 320 × 200 picture fits into 160 × 100 pixels. [Monitor wall](pictures/monitor-wall.spl) uses the same trick, then wraps the coordinates to repeat the shot.

Pause on the globe in **Evening news** with **Monitor wall** in Preview. Change `BOX2` to `READ` and preview it again. Look at the thin lines on the globe. READ keeps one pixel in four. BOX2 blends all four colours and preserves the amount of transparent background. Connect BOX2 directly to OUT. It works even when smoothing is off.

Try [Key shadow](pictures/key-shadow.spl) on **Lower third**. The chip looks three pixels up and left. If it finds part of the title there and the current pixel is clear, it paints colour 1. Choose a dark colour for that swatch.

Each of these effects adds two cycles per pixel. To see where the time goes, open the pencil beside **Monitor wall** in **VID → Source**. Read the **Each** column in **Microcode**. The chip computes a column position once and reuses it all the way down the screen. Only the final blend needs four fresh samples at every pixel.

### Change the blades on Pinwheel

From a wipe cue in **Vid**, choose **Classic → Pinwheel** and press **Script**. The preview opens on that cue’s channel. To explore without changing a cue, open **Script → Open → Wipes → [Pinwheel](../wipes/27-pinwheel.json)**. Choose **Preview** and pause halfway. An empty **Words** channel shows test bars here so you can see the shape before you add a title. Count the four wedges. In the line named `hands`, change `"b": 4` to `"b": 3` and preview again. Three wider wedges now sweep across the same picture in the same time. Try one blade. Where does it start?

**Run** gives the channel your version. Choose **Its own** on a wipe cue to use it. Cues that call the original Pinwheel still have four blades. Press **Try** to see the cue’s direction and border. With **Its own** selected, **Script** reopens the version installed on that channel.

### Turn an edge or a clock

In **Vid → Wipes**, try **Linear 90**. Choose **Script**. The first NUMBER sets the phase to 64, a quarter of the way around a dial with 256 marks. Change it to 32 and preview again. The picture now enters on a diagonal. The [Bar](../wipes/48-bar.json) family opens two edges from a seam. In [Clock hands](../wipes/146-clock.json), try 4 and then -4. Watch which way the hands travel.

The ROM wipes are data, not scripts: [ui/wipes](../wipes) holds 372 tiles in 17 families, a JSON file each family (63 files, 32 of them the single classics). Each file has a `title`, an `about` (the editing tip), its `family`, the `tiles` names in cue order, and the graph's `nodes`. Script shows a wipe as the script that puts it on a channel, so you edit and run it like any other. ROM graphs must be self-contained. To build a family, give one or more NUMBER nodes a list of `variants`, as in [Linear](../wipes/32-linear.json).

```json
  "variants": {"phase": [0, 16, 32, 48]},
```

The file number gives the first slot. The values fill consecutive slots, starting with the value on the node. Keep the order for saved cues. Script opens the chosen value as an ordinary number. Run `npm run spl:index` to regenerate [the chip table](../../src/vse88/WipeRom.inc), then `sh wasm/build_vse88.sh` to rebuild the browser chip. Add new shapes in Pictures as described below.

### Make a nine-slat wipe

Open **Vid → Wipes → Blinds**. Choose **Blinds 8/135** and press **Script**. Pause when half the picture shows. Set **Slats** to 9. Move **Phase** from 96 to 64 to turn the edges from diagonal to horizontal. Press Play to watch all nine edges move together. Reset restores both numbers. Press **Run** to give this channel your variation. To use it in the song, choose **Its own** on a wipe cue for that channel.

To make a slider, give a NUMBER row a label and its lowest and highest values. Put the row on its own line. A wipe can show three sliders in row order.

```spl
  ["slats", "NUMBER", 20, 20, {"v": 9}, ["SLATS", 1, 32]],
```

Moving the slider edits `v` in the script and recompiles the preview. On the small display, tap the code icon to see the change. The song keeps its previous wipe until you run the script.

In [Angled blinds](../wipes/162-angled-blinds.json), two `variants` lists make 64 tiles. For each slat count, the compiler goes through every angle before moving to the next count. The list of the later node always changes fastest. `family` puts the tiles on the right page, and `tiles` names them in cue order. Keep each name unique and at most 14 characters long.

Three nodes are useful when drawing a new shape.

- **FIT** measures the lowest and highest values across the picture. Connect it directly to OUT. The lowest value appears first, the highest last. A constant map switches all at once. [Circle](../wipes/56-circle.json) uses it to reach the far corner from any starting point.
- **RAMP** starts at zero, rises by an amount over a span and holds that value. A negative rise makes it fall. [Heart](../wipes/91-heart.json) adds sixteen ramps to trace the outline.
- **HASHMOD** gives each pair of coordinates a repeatable number from zero to one below the limit. [Rain strips](../wipes/339-rain-strips.json) uses it to stagger the leading edge.

### Take the next shot with a wipe

Open **Script → Pictures → Chevron wipe**. Choose **Preview**. Press the channel name to try the wipe over the next picture. Pause halfway through to see how the point leads the picture in. **Run** assigns this wipe to the channel. It leaves existing cues in place.

In **Cues**, pick a **Wipe in** on that channel. Choose **Its own** in **Wipes** (**Its own wipe** on the small screen). Set **Edge** to 4 and choose **Gold** beside it. Try the same cue with [Ribbon wipe](pictures/wipe-ribbons.spl) or [Cascade wipe](pictures/wipe-cascade.spl). All cues set to **Its own** follow the channel’s current choice.

In [Chevron wipe](pictures/wipe-chevron.spl), change 192 to 224 and 128 to 64. Preview again. The bend gets shallower because more of the delay now comes from travelling across the screen. The chip draws a map once. A pixel worth 0 appears first and one worth 255 appears last. The cue sets the pace.

Write a wipe with `design.tool value=4` and `design.pixel name="..." wipe=true nodes=[...]`. Use coordinates, dimensions, numbers, maths and ROM wipes. The map cannot read the changing picture, time, notes or channel knobs. Add an unused `# @pixel` number and run `npm run spl:index` to include it in **Wipe Design → Factory**.

### Edit a channel’s program

Run [Rings](pictures/rings.spl). In **VID → Source** (**Channel** on the small display), press **‹ ›** beside **Rings**. The preview starts with the settings on that channel. You can also open **Script → Open → Pictures → Channel 1** and choose **Rings**. Move **Density** and watch the space between rings. **Update** applies the setting to this channel. **Undo** puts it back.

The same menu lists installed pixel effects and wipes. Two channels can share a design and still have different knob settings. Edit the wiring or a control label on a shared design and **Update** changes to **Copy**. The other channel keeps the original. A copy needs a free design slot. You can still adjust knobs and edit unshared designs with all 64 slots in use.

### Compare a pixel effect

Open [Mirror](pictures/mirror.spl) and press **Preview**. If the first channel has no words, press the layer button until it reads **ON 2 PLASMA**. This changes the channel number in the open script. Pause on a frame with a bright spot near the edge. Switch between **Source** and **Effect**, or tap **FX** on the small display. Which side of the picture did the chip keep?

Read the cycle meter twice. Mirror adds one cycle per pixel. On a 320 × 200 picture the difference is 64,000 cycles. The preview isolates the source and the proposed effect. The live mixer can spend more on other channels, transforms and feedback. **Run** replaces the channel’s pixel effect even when FX is off in the comparison. **Undo** restores it.

## Draw a beat

Open [Four corners](pictures/pulse.spl) under **Script → Open → Pictures**. Choose **Preview** and count the corners. Move **Bars** from 1 to 2. Each edge now takes two beats. Drag **Step** to stop the picture on a sixteenth. On the small display, drag across the picture.

To design the controls, import [controls](libraries/controls.spl), put sliders, choices, fields and step switches in `panel` in the order you want, then use their values anywhere in the scene. A slider takes a unique key, label, minimum, maximum and starting value. A picture has six rows for controls. Each slider, choice or text field takes one row. A bank of switches takes two.

In [Peak hold](pictures/80-levels.spl), switch off 1, 3, 5 and 7. The meters rise on beats 2 and 4 of each bar. To start with that backbeat, use `steps("beats", "Lift on beats", [0,1,0,1,0,1,0,1])`. Read `beats.value[0]` for the first switch. Your program decides how much time a switch covers.

```spl
use "controls"
let size = slider("size", "Diameter", 8, 160, 80)
let panel = [size]
motion.new bars=1
motion.add kind="OVAL" x=160 y=100 w=size.value h=size.value col=6
motion.air ch=0
```

On the small display, **Source** and **Controls** switch the left half of the screen. **Run** keeps the picture you previewed in the song. Changing the script resets the controls to their starting values. Edit the starting values to share your settings in the file.

Start with `motion.new` as the first command. Each optional palette row is `[index, red, green, blue]`. The index runs from 0 to 255. Each component runs from 0 to 15. For example, `[4, 15, 8, 4]` makes colour 4 orange. Use `motion.new independent=1` to keep the palette with the scene and leave every Paint slot available. Use `motion.new slot=2` to draw over the third Paint slot. Draw a full-size box first if you want an opaque background.

Preview works on a private scene at the song tempo. It accepts scene and shape commands from Motion and Solid, up to 512 commands. The meter shows the cost of drawing the scene before channel effects and mixing. **Run** builds it in the selected empty Motion scene. The last line of Four corners sends it to video channel 1. Undo removes the changes together.

Try [Moving title](pictures/title.spl) for keys and a path, [Spinning solid](pictures/solid.spl) for lighting, and [Growing chart](pictures/chart.spl) for timing. [Rings](pictures/rings.spl) uses a pixel program. Run it to open the video design and adjust Density.

## Leave a little space

In Arrange, click the Transitions row under a section and choose **Breath**. Click the same cell again and choose **Edit SPL**. The diagram shows the last bar before the next section.

```spl
section.transition k=here.section mode="BREATH" steps=[
  {op: "DRY", parts: 2},
  {op: "REST", parts: 1},
  {op: "PICKUP", parts: 1}
]
```

Listen to the last bar. The first two beats play unchanged. The third falls silent. The fourth repeats a short slice. Change `PICKUP` to `REVERSE`. Compare **Song** with **Draft**. Draft plays the edit once. Choose **Run** to keep it on this section. Try stretching the move over two bars in Arrange. Each part now lasts two beats. Undo restores the previous move.

Use 1 to 16 steps with 1 to 16 parts each. Their proportions divide the time available. The [chip operations](../model.js) are listed under `M.TX_OPS`. AUTO chooses its own sequence and SPLICER needs a recording bar, so each takes a whole move. A script can calculate its steps. For a standalone move ending in `section.transition k=here.section`, Run saves the source along with the steps. Edit SPL brings back your comments and calculations. Moves generated inside a larger song script reopen as a list of steps.

In **Design → Script**, open **Transitions → Breath**. Put the caret
inside the quotes at the end of an operation name. Replace it with
`FILTER DROP` and press **Tab**. The editor supplies the chip spelling
`FILTERDROP` and a listening tip from the pad. Clear the name and press
**Tab** for choices. **Draft** tries the edit once. **Song** plays the
saved version. **Run** keeps the change.

In **Arrange**, drag the amber strip to move the transition or pull an edge to resize it. The same placement works in SPL. With a transition already on the section, `section.txLen k=here.section beat=3 beats=5` starts on the fourth beat and runs for five beats. Use `beat=-1` to pin its end to the section boundary.

The editor checks literal steps before Run, including their weights, names
and position. A mistake points to the step that needs work. Calculated
values are checked when the script runs. **Splicer** records one bar before
it plays slices. If the section only lasts one bar, choose **Set section to
2 bars** or **Set 2 bars** on the small display. This changes the song
length immediately. Undo restores it.

The machine's pads are data, not scripts: a JSON file each in [ui/transitions](../transitions), shown in Script as the command that puts the move on a section. To contribute a pad, copy one, such as [Breath](../transitions/breath.json). Give it a `name`, a listening tip in `about`, its `steps`, a `slot` (counting from zero), a `colour` (`t0` to `t7`, or `plus`), an `icon` drawn at 12 and 24 pixels and, if the pad's 16/32 pixel drawing differs from the icon, a `pad`. Choose the next free slot. Use the move name as the filename in lowercase with hyphens. Keep existing slot numbers stable for automation. Run `npm run spl:index` and `npm run spl:check`, then rebuild the browser engine with `sh wasm/build.sh`. The factory compiler reads literal steps without executing scripts. Edits to a move in your own song work immediately.

## Your first pull request

Try changing one musical idea. For example, copy [Fold](panels/fold.spl) to `panels/low-mirror.spl`. Change the comparison so only low notes move, clamp the new pitches to 0–127 and update the title and listening instructions. Give the file a short lowercase name with hyphens.

1. Save the file as UTF-8 plain text. Start with a comment or statement. Use a folder-qualified path such as `panels/low-mirror` if two files share a name.
2. From the repository root, run the commands below with Node 22 or newer. These commands need no npm packages.

   ```sh
   npm run spl:index
   npm run spl:check
   python3 -m http.server 8088 --bind 127.0.0.1 --directory ui
   ```

3. Open [Stellate](http://127.0.0.1:8088/). Select a few notes and choose your tool under **Notes → Tools**. Listen to the original and the result. Check what happens on an empty pattern, then apply the edit and undo it.
4. Include your source and any changes to the [catalog](../os/app/spl-catalog.js) or [factory voices](../os/core/micro-voices.js) in the PR. Both are generated. If either conflicts with another contribution, rerun `npm run spl:index` after combining the sources.
5. Say where to find the change, what to listen for and how you tested it. A short written example is enough. Leave recordings, builds and unrelated formatting changes out of the PR.

## How files appear in Stellate

**Voices** appear under **Design → Voice → Factory**. Copy [Sine](voices/sine.spl), give the voice a new filename and change `design.rename` to a unique name. The first comment is a listening tip. A line such as `# @voice 15` puts it between Sine and Saw in the menu. Each file builds one voice using the graph commands in [the voice builder](../os/app/design.js). Keep performance instructions and notes in a separate example.

Try [Organ](voices/organ.spl) on a melodic track. Choose **Use**, then **Live**. Hold a low C, turn down the three lower drawbars and raise **Upper**. Change 6 to 7 in the harmonics list in the file, rebuild and reload. Open a fresh copy from Factory and compare the interval. For a quick experiment you can also open `voices/organ` in Script, edit and run it directly.

**Panels** use `use "panels"`. The first ordinary `# ` comment supplies the menu tip. Give the panel a literal title such as `let title = "Low mirror"`. Put `# @pitched` on a line by itself for tools that require a melody. See [Writing a panel](../../docs/SPL-PANELS.md) for note edits, previews and repeating variations.

**Lessons** use `use "lesson"`, a title such as `lesson("ONE NOTE")` and a `step("Listen")` for each section. Add one line such as `# @study 15 Hear a melody against a held note.` The number sets the order in Learn. Choose a number between two existing lessons. Test the lesson with `lesson NAME` in the console.

In Learn, the guide shows the first `say` line over the editor. Keep it short enough to read in two lines on a phone. Put longer explanations in later `say` lines. **More** opens the full text in the console. **Guide** returns to the same step with the player's edits.

To suggest an edit, write the command once, as in [The Talking Bass](lessons/acid.spl).

```spl
# @try step.slide s=2
```

The console prints the command. The grid points to the third slide cell and the touch screen offers **Slide 3**. The same arguments drive the button and feedback. A suggestion runs only when the player tries it. Use literal arguments for step pitch, gate, slide, accent, lane values, track selection, scene length or a mangle parameter. The catalogue checks each suggestion.

The same form works for an existing note's pitch (`note.edit`), string damping (`op.value`), oscillator decay (`env.value`), a chip control (`insert.param`) and picture timing (`paint.beats`). Give an insert its track, slot and knob number. The guide reads the name from the loaded chip. See [Tremolo](lessons/tremolo.spl) for a comparison you can undo.

Put `# @view picture` above the first step to follow a picture throughout a study. In [Home and Away](lessons/home.spl), `# @view chords` lights keys during playback and names the chord after one listening pass. The guide reads the current track's written notes, including edits and rests. It does not analyse the audio or infer notes added by effects. A view inside a step applies to that step alone.

Step actions open Steps automatically. Use `# @view steps` to show it during listening alone. The progress bar follows playback for four beats by default. Set `# @beats 8` inside a step for a longer comparison. The bar measures listening time. Players can try an edit or move on. Test both `lesson acid` and `lesson acid guided`.

**Give the player a choice.** Place one `# @explore` line inside a step. The guide remembers the notes after the step runs. It checks the player's edits against those notes, so Undo and Redo update progress too. The first `say` gives a listening cue. After the first pass the guide describes the gesture. Skip stays available until the edit is complete.

| What the player chooses | SPL | Example |
|---|---|---|
| Pitches for the final two notes, keeping their rhythm | `# @explore pitch last 2` | [Three against two](lessons/three.spl) |
| When the final note starts, keeping its pitch and length | `# @explore time last 1` | [The space after a note](lessons/echo.spl) |
| Which hit to move on the first pad and where it lands | `# @explore move pad 0` | [The missing beat](lessons/space.spl) |

Pitch exercises count notes in time order. Use a single melodic line with distinct starts. Drum pads count from zero. Players can remove the original hit or place the new one first.

A study can lead straight to a longer course. Add one line such as `# @course counterpoint FUX`. The first word after the tag names a file in [courses](courses). The second is a button label of two to eight uppercase letters. Choose **Finish** in [Two Voices](lessons/voices.spl), then **Fux**. The console saves a new copy in Files before opening the course. If the save fails or the song changes during the save, your piece stays open. Check Files before choosing **Retry**.

For an optional listening note, add a short paragraph per `# @listen` line under the study description. Name the work or experiment, tell the player what to listen for, and explain how your piece differs. Link to the source in [Listening beside the score](../../docs/LISTENING.md). Check **Context** and **Step** while the example loops.

**Libraries** contain functions and imports. A file named `libraries/intervals.spl` is imported with `use "intervals"`. Keep library names to 32 characters or fewer.

**Other scripts** appear in Design and the console by filename. Adding a script to the picker does not create new engine instructions or register a new course checker. The alternate graphs in [mangles/patched](mangles/patched) accompany their formulas.

**Genres and presets** have their own ordered indexes. Update the relevant [genre](genres/index.json) or [preset](presets/index.json) index when adding files. Run `node tools/genres.js` or `node tools/presets.js` from the repository root and include the generated data. Append `--check` to verify it.

The catalog check parses the source, checks imports and verifies that menu entries are current. The catalogue and Script preview share a private graph builder that compiles and verifies each voice on the DSP-88. Play the change as well. A program can parse correctly and still put the accent on the wrong beat.

## Start with a backdrop

Try `vid.previewLoop backdrop="SUNSET DRIVE"` in Video with playback stopped.
Close the preview to leave the sequence untouched. To save the picture and place
its first clip in one edit, run `vid.place ch=1 bar=0 backdrop="SUNSET DRIVE"`.
Layer and bar numbers start at zero in SPL. To repeat the same scene, use its
saved generator number. For example, if this was the first saved generator,
`vid.place ch=1 bar=2 generator=0` starts another clip at bar 3.

The names in **New Backdrop** select chip presets. The song stores the actual
settings on placement. A second placement by backdrop name creates a new
independent scene. Use only one of `backdrop`, `slot` or `generator` per call.

### Make a backdrop in SPL

In **Scenes → New Backdrop**, choose **Edit in SPL**. On touch, tap the code
icon between the arrows and Close. Try changing Size on the globe while it
turns. The control writes its value into the script. Reset restores the text
you started previewing. **Run** saves the picture in Scenes and leaves the
sequence alone. Place it wherever you want.

The factory backdrops are data, a JSON file each in [ui/backdrops](../backdrops); Script shows one as its
`vid.backdrop` command. Copy [Night Orbit](../backdrops/13-night-orbit.json) with a new filename. Give it a
unique name up to 24 characters, an icon drawn at 12 and 24 pixels and a short suggestion for using it. For example,

```json
{
  "name": "MIDNIGHT",
  "icon": "vidGlobe",
  "about": "Let the globe drift behind the credits.",
  "gen": "GLOBE",
  "speed": 20,
  "knobs": [140, 120, 88, 154, 6]
}
```

Speed and the first eight chip controls take whole numbers from 0 to 255. The controls appear in generator order.
Leave out trailing values to keep those registers at zero. The scene list follows filename order. The optional
`preset` number links an existing layer preset to a factory backdrop. Omit it for a new contribution.

Run `npm run spl:index` and include the updated catalogue with your file.
The new backdrop appears in both displays and in **Script → Open → Backdrops**.

### Return to a saved backdrop

Select a clip and choose **Edit Scene**, or open the saved picture in **Scenes**.
On touch, use **Clip Details** or tap **Edit** in the scene preview.
Script opens the base picture with its current settings. The optional `seed`
argument (1 to 9999) keeps the same pattern of stars or grain.

**Update** changes the scene everywhere it appears. Check the linked clip
count before committing. Timing, wipes and Mangle settings stay with each
clip. For a local edit, use **Make Independent** on that clip first.
Undo restores the previous picture. Reopen it after undoing or changing
the links to start another edit from the current version.

The link lives in the editor. Copying the command into a fresh script
and running it saves a new scene.

## Save a generator as a video scene

On a layer with a built-in generator, title or installed SPL picture, run `vid.capture ch=0 name="AFTERGLOW"`. The layer’s existing entrances that use its default picture now point to that scene. The first saved generator is number zero. Use `vid.place ch=1 bar=4 generator=0` to show it on layer two from bar five. Rename every appearance with `vid.generatorName generator=0 value="DUSK"`. To follow the layer default again, use `vid.place ch=1 bar=4 slot=-1`.

To make a variation, choose **Set Scene** in Generator Settings or on the touch display’s **Layer** page. Pick **DUSK** marked **Copy**. In SPL, use `vid.layer ch=1 generator=0`. Change the speed on layer two. At bar five the linked scene still plays at its saved speed. The copy plays wherever that layer uses its default.

## Record a control as SPL

1. Put a painting in Sequence twice. Choose its second clip and open the console with the backtick key. On touch, choose More, then Console.
2. Enter `macro start turn`. Close the console and choose **Mangle → Mirror**, then **Mangle → Bounce**. Choose **Apply** after each preview. Return to the console and type `macro stop`.
3. Select the first clip. Enter `turn()` to apply both changes. One Undo restores that clip.
4. Open **Design → Script → Open → Recorded this session** and choose **turn()**. Try changing `alternate=1` to `stride=1` and run the edited script. The console function keeps the original recording.

```spl
def turn()
  vid.mangle mirror=1
  vid.mangle hold=0 alternate=1
end

turn()
```

Type `macro` to list this session's recordings. Use `macro show turn` to read one and `macro save turn` to download its original source and call as `turn.spl`. Keep the file before you reload. During recording, `macro show` lists the steps and `macro cancel` leaves your edits in place.

Mangle follows the selected clip, even if you recorded on several clips. Motion keys and pose changes follow the selected shape at the recorded times. Layer edits keep their layer numbers (opacity, blend, seed, speed, knobs, position, zoom and rotation). Loss Studio records sends and machine settings with their original track and loop numbers. Use the same generator or machine when replaying its controls.

The recorder keeps the last value in a series of adjustments to the same control. Navigation, typing, transport, file actions and other controls are ignored. Keep each take within 256 steps and the Script editor's 20,000 characters.

## Change one video clip

Stop playback and choose **Mangle** on a clip in Sequence or in the touch display’s **Cues** list. Pick a tool. The first bar loops in the mix for up to four seconds per pass. **Before** and **After** compare the two versions. **Try Another** replaces the draft. **Apply** commits one edit. During playback and in SPL, changes take effect immediately.

Select a clip entrance in Sequence. Try `vid.mangle repeat=4 reverse=1 offset=2 rate=200`. Playback starts two sixteenths into the scene and plays a beat backward at double speed. The repeat lasts half a beat on screen. Other appearances keep playing as before.

Try this with a saved generator, title or SPL picture. Choose **Save as Scene** first, place the scene twice and select the second entrance. **Backspin** takes the first beat and runs it backward twice per beat. Choose **Save Variation**, then place the new **Mix** scene on another layer with a dissolve. Both sides keep their own clocks. **Copy Base** in the layer menu copies the generator settings alone. Use **Scene at Bar** to include the saved Mangle.

A generator can run forever. **Reverse** and **Hold** use a bar when there is no loop length. Try `vid.mangle reset=1 hold=1 repeat=8` to freeze the last frame of the second beat. A timing change starts the clock at the entrance. A mirror, crop or colour cycle alone leaves the original movement in time.

To add a menu choice, copy [Backspin](clip-mangles/14-backspin.spl) into [clip-mangles](clip-mangles) under a new name. Set `@title`, `@icon`, `@about` and `@section`. Both displays group tools by section in order of first appearance. Use up to 20 characters for a section. A later file can join an earlier group, as [Full frame](clip-mangles/20-pull-back.spl) does in Picture. [Step back](clip-mangles/21-retreat.spl) joins Each pass and walks backwards through a scene one sixteenth at a time. Finish with one `vid.mangle` command. Omit `k` so it follows the selection. Use literal integers for fixed settings.

For adjustable settings, import `controls` and list the controls in display order in `panel`. Here is the body of [Backspin](clip-mangles/14-backspin.spl).

```spl
use "controls"
let rate = slider("rate", "Speed %", 25, 400, 200)
let span = slider("repeat", "16ths", 1, 32, 4)
let panel = [rate, span]
vid.mangle reset=1 reverse=1 rate=rate.value repeat=span.value mirror=1
```

The first argument names the clip setting. The second labels the control in up to 12 characters. The last three numbers give the minimum, maximum and starting value. Use each slider’s `.value` once for the matching setting. The order in `panel` sets the order on both displays. Script and live performance use the starting values. While stopped, you can drag in the preview. Apply records the chosen values in the clip and in any macro you are recording.

To start from a clip's current settings, use `here.clip`. Select an entrance and open [Adjust](clip-mangles/23-adjust.spl) under Mangle while stopped. The panel reads all twelve settings, including a saved variation and any changes local to this appearance. Compare with Before or cancel without editing the clip.

For a smaller panel, try these two controls. Change the speed while keeping the direction you chose earlier.

```spl
use "controls"
let speed = slider("rate", "Speed %", 25, 400, here.clip.rate)
let way = choice("reverse", "Direction", ["Forward", "Reverse"], here.clip.reverse)
let panel = [speed, way]
vid.mangle rate=speed.value reverse=way.value
```

The last argument must read the same field as the control key. Give it the full range so reopening a clip preserves every possible value. The panel reads the settings when you open it. Before and After keep your edits. A recorded macro stores the numbers you applied.

Longer panels use two controls per page. Put settings you want to compare next to each other. [Shuttle](clip-mangles/22-shuttle.spl) pairs loop length with the distance the loop moves, speed with direction, and zoom with a switch that swaps sides. The desktop tabs take their names from those pairs. Tap the title on touch to turn the page. A final unpaired control gets a page of its own.

Give a setting a name for each possible value with `choice`. [Hold last frame](clip-mangles/09-hold.spl) pairs a length slider with a choice of endings.

```spl
use "controls"
let span = slider("repeat", "16ths", 0, 64, 0)
let tail = choice("hold", "At end", ["Loop", "Freeze"], 1)
let panel = [span, tail]
vid.mangle hold=tail.value repeat=span.value
```

The last argument selects the starting option, counting from zero. Here Loop sends 0 and Freeze sends 1. Use 2 to 16 distinct names of up to 16 characters each. The setting must accept every index. Use the control's `.value` once on the matching command argument.

Try four sixteenths on a moving picture. Which ending makes the next cut stand out? The preview follows the turn or freeze for up to four seconds, stopping at the next picture on the layer. Before and After show the same time span.

Run `npm run spl:index` and `npm run spl:check`. The indexer reads the declarations without running the script.

- Set `rate` in percent (25–400), `offset` (0–255) and `repeat` (0–256) in sixteenths. Zero repeat uses the full scene unless a pass changes. Use `reverse=1` to read the window backward or `hold=1` to stop on the last image.
- Use `mirror=1` for a horizontal flip, `crop` (100–400 percent) for a closer view and `cycle` (0–64 palette entries per beat) to shift colours. Index zero stays fixed.
- Set `alternate=1` to change direction on every pass, `flip=1` to swap left and right, and `stride` (−256 to 256) to move the loop start by that many sixteenths per pass. With these controls, zero repeat means one beat. A shorter source wraps inside that beat. Hold stops the changes.
- Try `vid.mangle reset=1 repeat=4 stride=1 alternate=1` on an animation. Watch steps 1–4 forward, 5–2 backward, then 3–6 forward. Use `stride=-1` to walk the other way.
- Settings accumulate. Use `reset=1` to start from the original. In a script, `k` selects a zero-based cue index. Compare with `bypass=1` and return with `bypass=0`.

Use `vid.saveVariation k=1` after changing a clip. It copies the artwork and saves those settings with the new scene. The selected clip uses the copy and keeps its transition. Later placements start with the saved settings. Use `vid.mangle k=1 reset=1` to return to them or `vid.mangle k=1 bypass=1` to see the original artwork. To visit the second event on layer one, use `vid.findClip k=1 ch=0` if that event belongs to the layer.

## Splice two scenes

Try `vid.clipLength k=0 value=2` when the first cue brings a picture in. The clip runs for two bars before the next cut or wipe starts. The command moves that boundary on the same layer, leaving captions in place. If the clip plays on, it adds a cut out. The length must leave at least one bar for the next clip. Cue indices start at zero and can change when a cut moves past another cue.

Place two scenes on the same layer. If their entrances are the first two events, try `vid.join k=1 value=1 beats=4`. The first picture dissolves into the second over one bar. Set `value=2` to use a wipe, then try `vid.cueWipe k=1 value=0` for a left wipe. Set `value=0` on `vid.join` to cut. The duration runs from 1 to 64 beats and stops at the next picture edit. The index `k` counts all events from zero, including titles.


### Loss Studio

[Machines](../loss/machines.json) defines the shared selectors, panel titles, listening hints and Colour labels. [Digital memory](../loss/digital.json), [Tape](../loss/tape.json), [Room](../loss/room.json), [Film](../loss/film.json) and [Disc](../loss/disc.json) define the menu order, tips, names and choices for both displays. Each machine’s `listenFor` gives the phone player a listening experiment during Recopy. Keep it within 104 characters and use the control names on that panel. Each item pairs a stored integer in `values` with the label at the same position in `options`. Add `widget: "bar"` for a draggable studio control. The bar follows the order of `values` and displays the corresponding `options` text, so tape speed can use its actual speed settings. Use `widget: "strip"` for up to five side-by-side choices. Omit `widget` for a menu such as tape stock. Keep the initial values aligned with the chip. Run `npm run spl:index` after editing the declaration. The catalog reads literal data without running the program.

To try settings from the console, first connect a track to loop 1 in Loss Studio. The SPL address for that loop is zero.

```spl
loss.set k=0 key="hz" value=12000
loss.set k=0 key="bits" value=12
loss.set k=0 key="linear" value=1
loss.set k=0 key="copy" value=2
```

Set `copy` to zero to freeze. Use `loss.reset k=0` to go back to the original. The recording stays intact.

Inside a quoted control name or value, press Tab to complete it from the panel. For example, type `loss.set k=0 key="speed" value="3.75 ips"` to set the copy speed. SPL checks literal settings before Run changes the song.

Use `loss.dry value=25` to hear the song at one quarter level under all four returns. Raising the song leaves Solo and keeps the recording sends unchanged. Use `loop.level k=0 value=80` to change only the first loop's volume.

After capture, run `loss.age k=0` to solo the latest copy and keep copying it through tape. The deck starts at 3.75 ips and 60% head wear unless you already chose those settings. Try `loss.set k=0 key="playback" value=50` to drop the loop an octave and double its duration. At 200 the loop runs twice as fast and makes two copies in the same time. Return to 100 for normal speed. Playback follows the current head position, so changing speed can shift the loop against the beat.

To change the next pass to tape manually, select the medium before setting the deck controls. Copy ips (`speed`) uses hundredths of an inch per second. A value of 375 means 3.75 ips. The seed identifies the deck and the placement of damaged spots. Every pass draws a fresh sequence of hiss from that seed.

```spl
loss.set k=0 key="medium" value=1
loss.set k=0 key="speed" value=375
loss.set k=0 key="seed" value=88
loss.set k=0 key="dropout" value=25
loss.set k=0 key="copy" value=2
```

For a room, set the dimensions in centimetres. The `depth` control is labelled **Length**. Choose axis 1 for length, 2 for width, 3 for height or 0 for all three. Try the [room listening exercise](../../docs/SCENES-AND-LOSS.md#which-sounds-does-the-room-keep).

```spl
loss.set k=0 key="medium" value=2
loss.set k=0 key="depth" value=500
loss.set k=0 key="axis" value=1
loss.set k=0 key="reflections" value=60
loss.set k=0 key="copy" value=2
```

Try a wide reader slit on a film print. The slit is measured in microseconds. A value of zero reads a single sample.

```spl
loss.set k=0 key="medium" value=3
loss.set k=0 key="slit" value=160
loss.set k=0 key="dust" value=40
loss.set k=0 key="copy" value=2
```

Switch the same loop to a disc at 45 rpm. Set `rpm` to 333 for 33⅓, 450 for 45 or 780 for 78. Each machine keeps its own settings.

```spl
loss.set k=0 key="medium" value=4
loss.set k=0 key="rpm" value=450
loss.set k=0 key="scratch" value=30
loss.set k=0 key="bleed" value=60
```

### Move a loop control

[The LFO panel](../loss/motion.json) sets the choices on both displays. On loop 1, reduce feedback over a three-beat cycle. Each completed pass keeps its changes.

```spl
loss.set k=0 key="period" value=12
loss.set k=0 key="amount" value=40
loss.set k=0 key="target" value=1
loss.set k=0 key="copy" value=2
```

To hear a live change without making new copies, set **Target** to **Playback**. At 40% amount the speed moves 20% above and below the deck speed. Try this on a four-beat loop and listen for the bend to land on a different beat each turn.

~~~spl
loss.set k=0 key="copy" value="Freeze"
loss.set k=0 key="target" value="Playback"
loss.set k=0 key="amount" value="40%"
loss.set k=0 key="period" value="3 beats"
~~~

Positive periods count sixteenths. A negative period gives hundredths of a hertz, so `-50` takes two seconds per cycle. Choose a value from the panel. Zero is invalid. Phase offset is in degrees. Use `loss.phase k=0` to restart the clock without losing a pass.

## Where the files go

Each kind of script has a folder (effects, racks, studios, libraries and so on), and a kind may file its scripts one
folder down by family: `effects/filter/wah.spl`, `effects/delay/echo.spl`, `libraries/modular/east.spl`. A script's
name is still its id wherever it is filed (`effects/wah`, `use "east"`), so names are unique across a kind's folders,
and moving a file between folders changes nothing that uses it. Folder names are lowercase. `node tools/spl_catalog.mjs`
checks this and writes where each one is.

`instruments` holds the modelled instruments (docs/INSTRUMENT.md 11): each script uses the `instrument` library, builds
its parts and joins, and ends with `design.instrument inst=i`, which gives the selected operator that instrument. The
shipped ones are built from these by `node tools/instrument_build.mjs`, which keeps each description beside its script
as JSON, tuned key by key. Copy one, change it and RUN it to play your own. The short way is the `parts` library
(docs/INSTRUMENT.md 12): `build("SLAP TUBE", [slap({}), pipe({}), room({})])` is a whole instrument; `slap-tube`,
`bowed-plate`, `wind-harp` and `prepared-string` are written with it.

`scores` holds the public-domain repertoire, a song a file with its source and licence at the top. `node
tools/import_midi.mjs` writes them and `scores/index.json` from `tools/repertoire.json`. `scripts.json` lists the other
folders for the Studio's library; `node tools/spl_scripts.mjs` writes it.

What is data, not a script, lives beside this folder as JSON: the ROM wipes ([ui/wipes](../wipes)), the transition
pads ([ui/transitions](../transitions)), the factory backdrops ([ui/backdrops](../backdrops)), the Loss Studio
panels ([ui/loss](../loss)) and the tutorials ([ui/tutorials](../tutorials)). Script still opens
each, shown as the command that does it (`wipes/27-pinwheel`, `transitions/breath`, `loss/tape`, `tutorials/acid`), to
edit and run like any script; the catalogue reads the JSON.

## Words, and their translations

The words a script shows people are kept in one list, [strings.json](strings.json): each with an id (its hash), its
placeholders and, where the screen holds only so much, a `max`. `npm run spl:index` writes it and `npm run spl:check`
fails when it is stale. Scripts stay in English. On deploy a translator (an LLM, all of them at once) turns the list
into a table, `{id: text}`, and `node tools/spl_strings.mjs --build LANG TABLE OUT` writes the translated scripts with
the catalog, pictures and voices made from them, to lay over `ui/`; `S88_LANG=fr S88_STRINGS=strings.fr.json node
tools/build_pwa.mjs` builds the web app with them. A translation longer than its `max`, or without a
placeholder, is refused. `--pseudo OUT` makes every word longer and accented, to see what a translation would break.

What counts as words is where a string stands, so write scripts to keep words and names apart:

- **Words**: `say` and `fail`; the `@title`, `@about`, `@study`, `@focus`, `@gallery`, `@section` and `@module`
  tags (and the comment lines under an `@module`); the first plain comment line of a panel or voice; a map's value
  under a word key (`title:`, `about:`, `goal:`, `ask:`, `recap:`, `tip:`, `label:`, `hint:`, `text:`, `guide:`,
  `listen:` ...); an argument to a function whose parameter has a word name (`card(text)`, `slider(label)`);
  `label=` and `tip=` on a command; `let title = "..."`.
- **Names**: everything else: modules, jacks and knobs (`"LADDER CV 1"`), commands, presets, songs, genres, keys
  (`field("headline", ...)`) and lyrics. A lesson finds a jack by its name, so a name is never translated.
- Put `{name}` in a sentence for a value, rather than joining strings: `say format("Turn {knob} up", {knob: k})`
  translates as one sentence.
  A sentence built from pieces with `+` is extracted piece by piece and reads badly in other languages.
- A function that takes words should name that parameter as words do (`text`, `label`, `title`, `tip`, `hint`).

## How a script starts

```
# @title East Coast
# @icon studioEast
# @about A big black cabinet modular. Patch oscillators through the ladder filter.
use "room"
```

Tags first, one per line, then `use`. `@about` is a sentence or two in plain words, saying what to do and what to listen
for. Comments below the header explain the code to the next person who edits it and are not translated. Songs, courses,
lessons and mangles begin with a comment `NAME: what it is`, which is for readers of the file. What the screen shows
comes from their `@study` tag or `lesson(...)`, `song.name` and `about`.
