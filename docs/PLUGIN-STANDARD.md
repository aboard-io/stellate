# The standard for instruments and effects

Everything that makes or changes sound in STELLATE is shown in one of two ways. This page says what each must do, how it must look, and how it is reviewed before it goes in. [The interface rules](HIG.md) hold for both.

| | Built in | Experimental |
| --- | --- | --- |
| For | a job every producer has | an idea nobody asked for |
| Examples | Compressor, Pump, EQ, Pitch fix, the bass, the piano | Stoats, Weather, Handwriting |
| Looks like | every other built-in | itself |
| Shows | the sound, as a shape you can take hold of | a world, in which the sound can be seen |
| Learned | once, for all of them | by playing with it |
| In the library | one home, under its job: Dynamics, Echo, Bass | one home, under Experiments, and found by its job too |

A classic machine is a built-in with a second view. It opens on the standard face, and **Panel** shows the hardware as it really was laid out. Both move the same settings. The view a person last chose comes back.

## 1. What both must do

**Sound**

1. Its starting settings suit its job, and every setting is useful from end to end.
2. An effect that is off gives back what came in, bit for bit, as late as the effect is. Off and on cross over without a click. When switched off during playback it keeps the same reported delay and delays the dry signal by that many samples until transport stops. Test a cold, disabled slot separately.
3. On, at its starting settings, music at a usual level comes out within 1 dB as loud, unless the job is to take sound away. Check the same passages through the native and SPL versions with monitoring aids off. A listening trim cannot fix a quiet starting sound.
4. No click when a setting moves or a sound is changed.
5. Tails ring for as long as they say they do. After that it sleeps and costs nothing.
6. It tells the mixer how late it is, and keeps to its price in the budget. If there is no room and it is passed over, the face says so.
7. The same song exports the same sound every time. Chance comes from a seed in the song. A gesture that was recorded comes back; one that was only played does not touch Undo.
8. It is right in mono and stereo, and from 44.1 to 192 kHz.

**The song**

9. One gesture is one Undo.
10. It has presets for each of its jobs, named for what they are for.
11. What it writes into a song is ordinary: notes, clips, automation. Before a thing that the sound depends on is removed, the page offers to print the sound.

**People**

12. It works at 390 px with a thumb. It is laid out again for the width, never shrunk. What is touched is at least 44 px, and its value is shown above the finger.
13. It works enlarged to 200 %. Every setting can be typed as a number, has its own name for a screen reader, and can be reached by keyboard. A handle that moves two settings is two controls to a keyboard.
14. Color, movement and sound are never the only sign. It stands still for a person who asks for less motion.
15. It has an icon, a page in the manual, a preview in the library and an address.

## 2. It is written in SPL

SPL is the one place where an instrument or an effect is said. Its file holds the settings, their groups and words, the picture and its handles, the presets, what is measured while it plays and, where it can be written there, the sound itself. The page, the plug-in window, the rack module, the manual and the phone are all made from that file. A person can open it, read it, change it and keep their own.

    effect PUMP
      about "Dip the sound on every beat, or when another track hits."
      family dynamics
      input B optional "Hears"
      knob DEPTH = 60
      control DEPTH "Depth" linear 0 100 "%" "How far it dips."
      main DEPTH
      group "Shape" HOLD BEND
      picture dip
      handle DEPTH up
      handle RELEASE across
      live gain            # what is read while it plays
      preset "Four on the floor" { DEPTH: 70, RELEASE: 55 }
      ...

The words for `family`, `main`, `group`, `live` and `preset` are added to the language with the first plug-in that needs them, beside `knob`, `control`, `picture` and `handle`, which are [there now](PICTURES.md).

- A new effect or instrument is written in SPL first. Its sound goes to C++ only when the language cannot say it, or a measurement shows it costs too much. The reason is written in its file.
- One with its sound in C++ still has its SPL file, with everything else. The face does not show the difference.
- That file says `native` and the engine's name for the sound, after its settings: `native "PITCH FIX"`. Code after it is refused. The file of an effect stands with the other effects. That of an instrument's unit is in `ui/spl/faces/`, under the unit's name, and its settings are the unit's own inputs, so the face turns the same knobs as the panel.
- A setting that is not a number (a recording, a drawing, a map of zones, a patch) is declared too, with its kind.

For an effect lab, put the layout and recalls in `ui/spl/libraries/labs`. Run `tools/spl_labs.mjs` to produce its native SPL face, parameter list and bounded path. Reuse the lab board, movement matrix, clock links, file format, Compare and Listen. Keep a letter attached to its section when changing order. Include the matched dry path, key, silence and last repeat in the insert checks.

## 3. Every setting is open

1. **One list.** The settings are declared once: id, name, unit, range, scale, starting value, group, and whether it may move while it sounds. The face, the commands, automation, modulation, a knob box, the manual and the plug-in formats all read that list. None guesses from a label.
2. **An id is for good.** It is a word, never a place in a row. If its range or curve changes, old songs are brought along.
3. **All of them go out.** In another music program every setting is a parameter, in named groups, the main ones first, each with its value in words ("520 Hz", "Deep"). What cannot go out is said in the list, with the reason. Our 20 Mac plug-ins do this now, with 6 to 466 settings each ([TARGETS.md](TARGETS.md) has the count), and a test fails when one has a setting that is neither published nor on the list.
4. **All of them come in.** A plug-in by someone else, on one of our tracks, has our face: its settings as our controls, in groups, with search. Eight are in front. Touch one in its own window and it is offered here.
5. **Anything moves anything.** An LFO, an envelope, a note's weight, the loudness of another track, a macro, a knob in the hand: each has a handle. Drag it to a control, or choose *Move this* on the control. The same by keyboard, and in a line of SPL.
6. **You see it move.** The reach is a band on the control and on the picture. The place it is at now runs inside the band. The value a person set stays marked and is never written over.
7. **It is smooth.** No steps and no clicks. Two movers add up and stay in the range.
8. **It says so.** The control names what moves it. That word leads there, and it can be taken off there.

## 4. The face of a built-in

It has two sizes, and a person's choice of size is remembered.

**The strip** is for forty tracks at once: the name, on, the main setting, and one small honest meter of what it is doing. Pressing it opens the face. If the meter is unavailable, name the source of the substitute picture. A still drawing never stands in for a meter without a label.

**The face** has three parts, always in this order.

    +--------------------------------------------------------------+
    | Name    Preset v                       Listen   On     More  |  the head
    +--------------------------------------------------------------+
    |                                                              |
    |        THE SOUND, as a shape, with its handles on it         |  the picture
    |                                                              |
    +--------------------------------------------------------------+
    |  Main one      two   three   four                            |  the settings
    +--------------------------------------------------------------+

**The head** belongs to the shared face. Every new effect gets the same preset menu, *Compare*, *Listen*, On and More. The face and the mixer supply the following behavior once. A program needs no audition parameter.

- **Listen** plays the input, delayed to the output clock, minus the complete output after **Mix**. At 0% it is silent. Adding it back to the output reconstructs the delayed input, including at partial Mix and with makeup. Test this on both channels. An instrument without an input omits this button.
- **Compare two versions** starts B as a copy of A. Each owns all its controls, Mix, On and the whole trigger choice, including the drum. Measure integrated loudness over identical audio, clock and seed. Align each output by its reported delay. Use [the reference meter and match rule](../ui/os/app/reference-math.js) to attenuate only the louder version. Show **Loudness matched** and both corrections in dB. Play both on one clock and crossfade when switching. An edit invalidates both the measurement and the audio. Silence, missing audio or an unavailable monitor must never claim a match.
- Monitor state, trim and drafts stay out of the song, Undo, automation, recordings and exports. **Keep this one** writes just the chosen settings in one undoable edit. Discard, close and interruption release the monitor and leave the song alone.
- Use **Mix** for the dry and processed balance. Call a trigger **Hears** or use its declared name, such as **Ducked by**, everywhere including Order. A shortcut promising a kick selects a kick pad. Say **No trigger signal** when its meter stays silent during playback. Show **Clipping** at overload, and say when a processor was bypassed for lack of budget.
- Reserve **Live** for measured sound. A setting describes a task, such as **Singing now**. Include the technical term in the tip. A one-note editor says **Selected note** immediately and keeps **Tune this note** and **Restore this note** together. Finding notes again warns that it replaces edits.

**The picture** is the largest thing on the face. There is one main picture that is changed by hand. A second, smaller one may stand beside it only when the first cannot answer "what is it doing to my sound now". The job is done on the picture wherever it can be.

**The settings** are what the picture does not hold: at most six out, the main one first. A row that is one thing (bands, steps, operators, zones) counts as one. *More* opens the rest in named groups, sideways where there is room and downwards on a phone.

**Color.** The picture takes the family's color. A control keeps the color of its job, the same on every built-in: a time is always one color, a level another. That is how a person finds the release on a face they have never seen. The strip carries the track's color. Clipping has its own mark and words, not only red.

**Words.** Each setting is called what it does (Speed, Amount, Throat). The engineer's name is in its tip. The value in hand is said in full: "Turns down 6 dB, back in 120 ms".

## 5. The geometry

These directions mean the same thing on every built-in.

| Direction or form | Means |
| --- | --- |
| left to right | time; or low to high in a picture of frequencies; or in to out in a curve |
| up | more: louder, higher, brighter |
| either side of a middle line | left and right speaker |
| grey | what came in |
| the color | what goes out |
| the space between them | what the thing is doing |
| a round handle | take hold here |
| a dashed line | a limit, a key, a grid. It is not sound |

Every axis is named and has its unit. Two things on one axis have one scale. Where they cannot (a spectrum behind an EQ's curve), each has its own marks and the one that is changed by hand is the strong one.

**A picture never pretends.** It shows one of three things and says which:

| Word | Shown | From |
| --- | --- | --- |
| **Live** | what is happening to the sound now | taps in the engine that plays, and nothing else |
| **Test** | what it does to a known sound | the engine, run on a test sound ([PICTURES.md](PICTURES.md)) |
| **Settings** | a drawing of the settings | the settings, by an exact rule that a test checks |

Label each independent picture separately. A measured history can stand beside a **Settings** curve. Test that rule against the sound across the range, including knee, makeup, trigger mode and Mix. Give both axes units and marks.

Every continuous measurement used by **Live** must be fresh. Events such as hits can have gaps. Discard old traces on a route change. **Test** must belong to these settings, tempo, tuning and program. A previous result cannot fill a gap. Say **Live meter unavailable. Showing a test.** only when that test is displayed. Otherwise say what is missing.

**What an instrument says of itself.** Three measurements are for its lamps, asked for like the others with `M.watch` (`ui/bridge.js`) and given 30 times a second. A page takes them from `ui/kit/true-lamps.js`.

| Kind | What it has |
| --- | --- |
| `drone` | where each of the Drone Lab's 12 LFOs is in its cycle, for each of the 4 voices, and the peak through each of its 13 throttles |
| `voices` | for each voice of the track: its note, whether its key is down, its level |
| `wave` | the track's own sound at about 12000 points a second, for a small scope |

A drone that is silent says nothing. `tests/lamp-taps.test.mjs` checks each against the sound, and that watching changes no sample of it.

**What it costs to look.** The engine measures only for a face that is on the screen, at most 30 times a second, into memory made beforehand. Release all subscriptions on refusal, close, invisibility or leaving the viewport, even if the element stays in the page. With reduced motion, show a still picture and redraw on a change. A closed face costs nothing.

### Effects

| Family | The main picture | Beside it | You take hold of |
| --- | --- | --- | --- |
| Compressor, limiter, gate | the last bars of loudness, in and out, with the reduction hanging from the top | the curve of in to out | threshold on the picture; ratio and knee on the curve; attack and release on the slope |
| Several bands | the spectrum, cut by upright lines, with each band's reduction | | the lines, each band's threshold |
| Pump | one dip on its beat, over the real hits of what it hears | | depth, length, bend |
| Freqlab | response of the actual sections over the input spectrum | section order and detector | frequency and gain on a point, Q on its shoulders |
| Delaylab | tap times and levels on a beat ruler | feedback tap and order of colours | time and level on a tap, pan and pitch below |
| Verblab | first walls, low and high decay | space, wait, walls and tail parts | drag the wait and the two decay ends |
| EQ, filters | the curve over the live spectrum | | each point, up, across and wide |
| Drive, fuzz | the curve of in to out, with where the sound now lies on it | one low note and the harmonics it gains | how hard, how lopsided; where the top goes, on the harmonics |
| Crusher | one wave as steps | | the height and the length of a step |
| Echo | the repeats on the beats, left up and right down | | the first repeat, the fall, the tone |
| Rooms, plates, springs, recordings of rooms | the sound dying away over time, highs and lows apart, as measured | | the wait before it, its length, how soon the highs go |
| Tremolo, auto-pan | one turn of the level | | depth, length, form |
| Chorus | the copies: how far behind, and how they drift | | spread, depth, speed |
| Phaser, flanger | the notches among the frequencies, moving | | where, how deep, how far they sweep |
| Pan, width | the two speakers from above and the sound between them, with a sign when mono loses something | | the middle and the edges |
| Pitch fix | the piano's lines over time: the pitch that came in, the pitch that goes out | | how fast, how much. The lines allowed are chosen below it |
| Harmony, shift | the voices as lines above and below the one that came in | | each one's distance and level |
| Ring and frequency shift | the spectrum, before and after | | the frequency |
| Vocoder | the bands of the voice, over the bands of what it plays through | | the band edges, the shift |
| Grains, stutter | the last seconds of real sound and the pieces taken from it | | where, how long, how scattered; freeze |
| Measuring | one quantity, one view: spectrum; loudness over the song; left against right | | the mark it should reach |

### Instruments

Drawn as the sound travels, left to right: **what makes it, what shapes it, where it stands.** One stage is open and large. The others are small, still true, and open at a touch.

| Kind | What makes it | What shapes it |
| --- | --- | --- |
| Synthesizer | each oscillator's wave (on Walnut, still only on its panel) | the filter's curve; the envelope over a note, on a line of time of its own |
| FM | the operators and the lines between them; the one in hand has its ratio, level and envelope | the same |
| Wave cube | the cube, its sides named, the point in it, and the wave that comes out | the same |
| Two that push one phase | the dial with a hand for each, end to end, as they stand now; the wave round its rim | the gate, on the same dial |
| Several that move one another | each as its own wave, and a string to the one it moves; what it does to it is a bead on the string | the same |
| Clocked delay line | the pails in a ring, one period round, with the level in each, and the clock's speed | the filters on both sides |
| Tuned combs | a tooth for each partial, as long as it is loud, where the comb has it; the wind that is blown in | the same |
| Modelled instrument | the instrument, where it is played, and the microphone, from above and from the side | the body: what it rings with |
| Sampler | the map of keys and weights; under it the recording in hand, with its start, loop, crossfade and end | as a synthesizer |
| Drums | named pads that can be played; the one in hand as the shape of its hit | its body, snap and length. The rhythm is elsewhere |
| Voice | the syllables on a line of time, each on its pitch | the mouth, for the vowel |

What fits none of these gets a row here before it gets a face.

## 6. Experiments

An experiment owes nobody a familiar look. It owes these:

1. **One plain sentence** at its door, before any joke: "A drum sequencer. Stoats walk through the bar, and what they meet is what you hear."
2. **You can see the sound in it.** With the sound off, a person watching can say what is being played. What is scenery is plainly scenery.
3. **Play works at once**, with no one touching it. Being good at it makes it more interesting, never possible.
4. **The same head** as a built-in, in the current look. The world begins under it.
5. **A plain view**, one press away, made by itself from the declared settings. Whatever can be done in the world can be done there, or in ordinary notes.
6. **Nothing can be lost.** No score, lives or clock takes a person's work away. One button keeps what it made.
7. **Its own people and pictures.** Homage to a kind of game is fine. Another's characters, names, levels, pictures and tunes are not.
8. **Words worth reading twice.** Few, dry, about these people and this place. None in the way of the work, none at the expense of the person using it.
9. **It stops drawing** when it is not on the screen.

Games use Excalibur. The song's clock moves the game, never the other way round, so the same song always plays the same game.

## 7. The review

Whoever builds a thing does not pass it. Two others do.

| Review | Owns | Brings |
| --- | --- | --- |
| **By measure** | section 1, points 1 to 8; section 3; section 5's three words | recordings before and after; the picture against the measured sound; clicks, tails, lateness and cost, with forty of them open; every setting turned from another music program; an old song opened again |
| **By use** | section 1, points 9 to 15; sections 4 and 6 | the jobs below, each step written down, wrong turns too, and the sound that came out |

The jobs are given in the words of a person who does not know the plug-in, and nobody helps:

- the main job, first by mouse, then by thumb at 390 px, then by keyboard at 200 %
- something is wrong: the kick that sets it off is silent, the sound clips, the drag was interrupted. Find out and put it right
- put it on a second track, compare two versions, undo, save, open the song again
- make something move a setting, see it, and take it off

A reviewer writes faults, not opinions: what was done, what happened, which line of this page it breaks. The builder repairs or answers each, and the reviewer looks again. An open fault stops it. What is left to taste goes to Paul, who also does the listening that no measure can.

## 8. What is first

The standard is tried before it is asked of everything. For each addition extend the declaration and measurement cases in [fx-face](../tests/fx-face.test.mjs) and the phone and keyboard jobs in [the face tests](../tests/browser/fx-face.mjs) and [the other faces](../tests/browser/fx-face-more.mjs). These are the first five cases.

| Face | Distinguishing check |
| --- | --- |
| Pump | Choose a drum under Hears, silence it, then add Listen back at partial Mix with lookahead. |
| Compressor | Check Ducked by, input level, reduction, attack and release. Verify the transfer curve independently of the measured history. |
| Drive | Check the transfer and harmonics separately, then interrupt Compare. |
| Pitch fix | Change Singing now between versions and check alignment. Live belongs only to the pitch trace. |
| Walnut | Keep the two drawings distinct, audition the rack settings, then open the full panel. No input difference is available. |

1. The shared parts: the face, the strip, the taps in the engine, the one list.
2. **Pump**, all of it in SPL.
3. **Compressor** and **Drive** made again. **Walnut** on the standard face, with its panel.
4. This page corrected by what was learned.
5. The rest: spectrum and loudness, the reference track, the surgical EQ, Pitch fix, and every effect and instrument already here. The pages that now show movement nobody measured come first.
6. **Stoats**, the first experiment built to section 6.
