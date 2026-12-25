# Fork

A dinner fork at `#lab:fork/in`. Tap it, then slide its sound over itself. At most distances the two rub, and the window
steams up. At some it clears. Those places are the notes that suit the sound, and it can be any sound: a fork, a track, an
instrument of the library or a recording.

| File | What it has |
| --- | --- |
| `ui/os/app/fork-ear.js` | The listening: partials, rubbing, clear places, the scale and the shared chord. No page and no engine |
| `ui/os/app/fork.js` | The fork as an ordinary sound, and the `fork.` commands |
| `ui/fork.js`, `ui/fork-art.js`, `ui/fork-sound.js`, `ui/fork.css` | The room, its picture and what it is heard with |
| `ui/alike-worker.js` | Plays a note of any sound in an engine of its own, away from the page, and listens to it |

There is no new C++ and no SPL. The work is a measurement and a tuning, and an effect in SPL can neither look at a whole sound
nor write to the song. The fork itself is a patch.

## How it works

**The partials.** One held note is played for 4 s and two stretches of it are looked at: the tap (its first 0.18 s) and the ring
(from 0.45 s, for as long as there is sound, 1.4 s at most). The peaks of the spectrum that stand clear of what is beside them
are its partials, 24 at most, weighted by how well the ear hears each one. How much of the sound they make up says how clear a
tone it is.

**The rubbing.** Two tones close together rub: not at all when they are the same, most at about a quarter of the ear's critical
band, and not at all again when they are a band apart. Plomp and Levelt measured this in 1965. The curve and its constants are
Sethares' from 1993. The sound is moved from 0 to 1300 cents, one at a time, and at each place the rubbing of every pair of
partials is added up, each pair as strong as its softer one.

**The clear places.** They are the dips of that sum. One is *strong* when it is at least 0.15 of the curve's whole height deep and
at most 70 cents wide. Another is shown as weak, with a dashed ring as wide as the dip. A place is given to a cent only when the
floor of the dip is that narrow. Else it is rounded to 5, 10 or 20, as
wide as the floor is, and the room says "about". A sound with few clear partials has all
its dips made shallower, so noise is given no scale.

**The scale.** The strong places, coming round at 1200 cents, or at the sound's own place between 1130 and 1290 when it has
a strong one there. It is written with `fork.scale` as an ordinary tuning (`song.tuning` or a track's), so the Tuning room can
change it and export it as a Scala file. Each key is the next note, from middle C.

**The chord two sounds share.** For every distance, the rubbing inside the first sound, inside the second and between the two
are added. Of the 14 deepest dips the three-note chord with the least rubbing in all is taken. `fork.chord` writes it. Each note
takes the nearest key of its track's own tuning and is bent the rest of the way.

**The fork.** Four plain sines, one for a tine, an octave above the key. A tine is a bar held at one end, so its pitch goes with one
over the square of its length, and a longer one rings longer. A harder tap wakes the short ones. It is a patch of the program,
so its tines can be automated as the fine pitch of its four operators, and it is played, mixed and exported like any track.

**The picture.** The steam is the rubbing itself, measured from the line that joins the clear places, so that it clears at each of
them. The whole sum, which also falls as the two sounds part, is the bank of steam on the sill. About a clear place the hand
goes slower. The distance shown is always the one that is heard.

**What is heard in the room** is the sound's own recording, played faster or slower, so that its partials move together. A held
sound is a loop of the tap or of the ring with its fall taken out. It has nothing to do with the song's engine, and the
audio is suspended a moment after the last sound.

## Measured

In `tests/commands/fork.js` and `tests/fork.test.mjs`:

| What | Result |
| --- | --- |
| Six whole-number partials | rests at 316, 386, 498, 702, 884, 1200: the pure thirds, fourth, fifth, sixth and octave |
| Odd partials alone (1, 3, 5, 7, 9) | 435, 583, 884, and no octave |
| Partials stretched so that an octave is 2.1 | the scale comes round at 1284 |
| One sine, or noise | no scale |
| The five forks, played by the engine | every tine within 6 cents. The strong places worked out from the lengths are at most 2 cents from those heard, or 20 for the doll's fork, whose places are only said to within 20 |
| Two notes at a clear place, against 45 cents beside it | the loudness flutters 0.081 against 0.140, 0.067 against 0.164 and 0.049 against 0.111 |
| A track of a song or a library instrument, chosen to shown | 0.8 to 1.5 s on the test machine |

The browser test taps, slides to the first clear place, pulls a tine, runs along the keys, hears the two chords in turn, puts the fork on
a track, measures a track, tunes the song, finds a chord with a library sound and measures a recording, at 390 and 1280 px.

`ui/alike-worker.js` was split for this, and the page's search for similar sounds uses it too: ten sounds of the library measure
exactly as before. The file it is made into (`ui/presets/alike.json`) was not made again, so `tools/make_alike.mjs` will say that
the ear changed. `tests/alike.test.mjs` did not finish in 110 s on the test machine, before this change or after it.

## Weak

- The rubbing says which notes are smooth together. It does not say which are good, and it knows nothing of a tune.
- Strong and weak are two numbers chosen by hand, 0.15 and 70 cents. Another choice would move some places over the line.
- One key is measured, middle C, at one loudness. A sound that changes over the keyboard has other scales elsewhere.
- Drums are measured by their first pad. Kicks and hats mostly give nothing, and are said to.
- A voice with vibrato, or a chorus, smears its partials. Its ring is often called noise.
- An electric piano's ring can be left with two partials and no strong place. The room then opens on its tap.
- Keys of a short scale go up fast: with three notes to the octave, twelve keys are four octaves.
- A real fork has higher modes that die in a few hundredths of a second. This one has only the four that ring.
- How far the second sound is slid is not kept, and cannot be automated. The tines can, each by a semitone either way.
- The song's fork is heard through its track. The room works it out for itself, so an effect on the track is not in it.

## Not tested

- A real phone, its speaker and two thumbs at once. The browser test uses a mouse with a phone's screen size.
- Safari and Firefox.
- Whether people agree with the clear places. They were checked by flutter, not by listeners.
- Recordings of whole chords or mixes. They give an answer, and it was not judged.
- The plug-ins, where the page cannot start an engine of its own: there only the fork itself can be measured.
