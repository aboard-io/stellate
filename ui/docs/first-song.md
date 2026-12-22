# A first song in five minutes

<!-- Start here 1 -->

This page is a document you can play. The boxes hold SPL, the language this machine is scripted in. Press RUN on a box and you hear what its text says. Change the text, press RUN again, and you hear the change.

You will need speakers or headphones. Nothing here touches your own song until you ask it to.

## A beat

A bar is sixteen steps. In the lines below each letter or dot is one step: `x` is a hit, `X` a loud one, `.` a rest. K is the kick, C the clap, H the closed hat and O the open hat.

```spl
use "songs"
song.init
song.name value="FIRST SONG"
song.bpm value=118
song.key value=9
song.scale value="MINOR"

drums(0, "DRUMS", "CLUB", 74, [0, 0, 10])
beat("FLOOR", {
  K: "x...x...x...x...",
  C: "....x.......x...",
  H: "..x...x...x...xx"
}, 100, 70, 118, 0)
```

The line that starts `song.init` makes an empty song with eight tracks. `drums(...)` sets up track 0: its name, its kit, its level, and how much of it goes to the delay, the chorus and the reverb. Tracks count from 0.

Try taking out the first `x` of the kick. The floor drops away at the start of each bar.

## A bass under it

This box goes on from the one above. You can see that in its bar: it says **after 1**. Running it runs box 1 first if box 1 has changed.

```spl
setup(1, 1, "BASS", 80, [0, 0, 0])
preset.load for="patch" name="FAT BASS" t=1
phrase.put t=1 bar=1 bars=1 text="a1@2 ~@2 a1@2 c2@2 ~@2 a1@2 g1@4"
```

`phrase.put` writes notes as text. `a1` is the A in octave 1, `@2` makes it two steps long, and `~` is a rest. Without an `@` a note lasts four steps, one beat.

## Four chords on top

Square brackets with commas stack notes into a chord. A bar line, `|`, keeps the text readable.

```spl
setup(2, 0, "KEYS", 52, [30, 20, 35])
preset.load for="patch" name="POLY SYNTH" t=2
preset.load for="fx" slot=0 name="PING-PONG 1/8"
preset.load for="fx" slot=2 name="BIG HALL"
phrase.put t=2 bar=1 bars=4 text="[a3,c4,e4]@12 ~@4 | [f3,a3,c4]@12 ~@4 | [c4,e4,g4]@12 ~@4 | [g3,b3,d4]@12 ~@4"
```

## Turn it with your hands

A box can put controls under itself. Move them while the song plays: the boxes that use them run again and the music carries on from where it is.

```spl
use "widgets"
let speed = slider("speed", "Tempo", 80, 160, 118)
let open = knob("open", "Bass filter", 20, 120, 60)
let hats = toggle("hats", "Busy hats", false)
```

```spl
song.bpm value=speed.value
track.select t=1
patch.value key="cut" value=open.value

track.select t=0
pattern.clear
beat("FLOOR", {
  K: "x...x...x...x...",
  C: "....x.......x...",
  H: hats.value ? "xxxXxxxXxxxXxxxX" : "..x...x...x...xx"
}, 100, 70, 118, 0)
```

## Make it a song

So far one scene goes round. A song is a list of sections, and a section says which pattern each track plays, or -1 for silence. The row of numbers after a section's name and length has one for each of the eight tracks. The first three are the drums, the bass and the keys.

```spl
section.bars k=0 bars=4
part(0, "KEYS ALONE", 4, [-1, -1, 0, -1, -1, -1, -1, -1])
part(1, "BASS IN", 4, [-1, 0, 0, -1, -1, -1, -1, -1])
part(2, "ALL", 8, [0, 0, 0, -1, -1, -1, -1, -1])
part(3, "FLOOR", 4, [0, 0, -1, -1, -1, -1, -1, -1])
part(4, "ALL AGAIN", 8, [0, 0, 0, -1, -1, -1, -1, -1])
section.select k=0
say "This song has " + len(song.sections) + " sections."
```

Press **OPEN IN THE TIMELINE** on that last box. The song becomes your project, with every note, knob and section there to edit. Undo brings back what you had before.

## Where to go next

- [How the REPL thinks](repl.md) is a faster way to type notes.
- [An acid line from nothing](acid.md) takes one bass line a long way.
- [The timeline and its rows](timeline.md) builds a whole song out of sections.
- [A sound from four operators](sound.md) makes a sound of your own.
- [The grand tour](grand-tour.md) puts the whole machine in one piece.
- [How these documents work](documents.md) shows how to write one.
