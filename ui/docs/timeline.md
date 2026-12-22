# The timeline and its rows

<!-- Arranging and mixing 1 -->

The [timeline](#/) is the Studio's first page: time runs across, and every row is one kind of thing happening in time. This page builds a short song and shows what each row holds, so that you can read any song you open.

## The rows

From the top down, these rows belong to the whole song.

| Row | What it holds |
| --- | --- |
| REPL | A line to type commands on. |
| BARS | The bar numbers. Click one to go there. Double-click to loop it. TEMPO opens the tempo curve. |
| SECTIONS | The parts of the song in order, each so many bars long. Drag a section's right edge to stretch it. |
| CHORDS | The chord under each stretch of bars. |
| TRANS | What happens in the last bars of a section, on the way to the next. |
| Energy | Six curves that change the whole song at once: energy, complexity, tension, groove, space and warmth. |
| VIDEO | The picture, a scene at a time. |

Under them is a row for each track, then the buses, the effects and the final mix.

## A loop to start from

A pattern belongs to one track. It holds that track's notes. Four tracks here have one each.

```spl
use "songs"
song.init
song.name value="ROWS"
song.bpm value=112
song.key value=0
song.scale value="MINOR"
sequence(0, [["i", "MIN"], ["VI", "MAJ"], ["III", "MAJ"], ["VII", "MAJ"]])
drums(0, "DRUMS", "CLUB", 72, [0, 0, 8])
beat("MAIN", {K: "x...x...x...x...", C: "....x.......x...", H: "..x...x...x...x."}, 100, 70, 118, 0)
setup(1, 1, "BASS", 74, [0, 0, 0])
preset.load for="patch" name="FAT BASS" t=1
phrase.put t=1 bar=1 bars=4 text="c2@2 ~@2 c2@4 g1@4 c2@4 | ab1@2 ~@2 ab1@4 eb2@4 ab1@4 | eb2@2 ~@2 eb2@4 bb1@4 eb2@4 | bb1@2 ~@2 bb1@4 f2@4 bb1@4"
setup(3, 0, "PAD", 50, [0, 30, 40])
preset.load for="patch" name="SOFT PAD" t=3
phrase.put t=3 bar=1 bars=4 text="[c4,eb4,g4]@16 | [c4,eb4,ab4]@16 | [bb3,eb4,g4]@16 | [bb3,d4,f4]@16"
setup(5, 0, "LEAD", 58, [35, 0, 25])
preset.load for="patch" name="SQUARE LEAD" t=5
phrase.put t=5 bar=1 bars=4 text="g4@6 f4@2 eb4@8 | c5@6 bb4@2 ab4@8 | g4@4 bb4@4 g4@8 | f4@4 d4@4 bb3@8"
```

## Sections and scenes

Read down a column of the timeline and you see which pattern each track plays there. That set of choices is a scene. A section puts a scene in the song for a number of bars.

`part` is a word from the `songs` library. After the name and the bars comes one number for each track: which of its patterns it plays, or -1 for none. The tracks in order are drums, bass, keys, pad, texture, lead, singer and percussion.

```spl
section.bars k=0 bars=4
part(0, "PAD", 4, [-1, -1, -1, 0, -1, -1, -1, -1])
part(1, "BASS", 4, [-1, 0, -1, 0, -1, -1, -1, -1])
part(2, "ALL", 8, [0, 0, -1, 0, -1, 0, -1, -1])
part(3, "BREAK", 4, [-1, -1, -1, 0, -1, 0, -1, -1])
part(4, "ALL AGAIN", 8, [0, 0, -1, 0, -1, 0, -1, -1])
for x in song.sections as i
  say str(i + 1) + ". " + song.scenes[i].name + ", " + x.bars + " bars"
end
```

Four bars of notes fill an eight bar section by going round twice. A pattern does not have to be a bar long, or as long as its neighbours: a pattern of 12 steps under one of 16 meets it again every three bars.

## The same scene twice

Two sections can share one scene, and then a change to its patterns is heard in both. To change only one of them, give it a scene and a pattern of its own. `section.copy` does both: `k` is the section to copy and `vary` the track that gets a pattern of its own.

```spl
track.select t=5
section.copy k=2 vary=5
phrase.put t=5 bar=1 bars=4 text="eb5@6 d5@2 c5@8 | eb5@6 c5@2 ab4@8 | bb4@4 g4@4 eb5@8 | d5@4 f5@4 d5@8"
say "The lead now has " + len(song.tracks[5].patterns) + " patterns, and the song " + len(song.sections) + " sections."
```

On the timeline this is DUP on the section, then a double-click on the lead's notes in the new one.

## The way into the next part

A transition changes the sound of everything for the last moments of a section. Choose one, and say how much of the end it takes.

```spl
use "widgets"
let how = choice("how", "At the end of ALL", ["STUTTER", "SLOWDOWN", "BUILD", "FILTER DROP", "ECHO OUT", "REVERSE", "GATE", "BRAKE", "BREATH"], 2)
let where_ = slider("where", "Start from section", 1, 5, 3)
```

```spl
let names_ = ["STUTTER", "SLOWDOWN", "BUILD", "FILTER DROP", "ECHO OUT", "REVERSE", "GATE", "BRAKE", "BREATH"]
section.bars k=2 bars=4
section.transition k=2 mode=names_[how.value]
section.txLen k=2 value=1
repeat where_.value - 1
  section.remove k=0
end
say names_[how.value] + " over the last bar of a section. The song starts at section " + where_.value + "."
```

Leave the second slider on 3 to hear the change after four bars.

## Four views of a track

Each track's row can show four things. The four buttons under its name choose.

- [Its patterns](#/?rows=2.arrange) along the song.
- [Its changes](#/?rows=2.ops): ways to turn a pattern into another one.
- [Its automation](#/?rows=2.lanes): settings that move as the song plays.
- [Its sound and its mix](#/track/2?rows=2.sound), here filling the page.

The square on a row makes that row fill the page. Escape brings the others back.

## Try this

Make the song's middle do more. In the second box of [Sections and scenes](#sections-and-scenes), change BREAK so that only the drums play, and make ALL AGAIN sixteen bars. Then move the transition to the end of BREAK: it is `k=3`.

- [Notes and the note editor](notes.md) goes inside a pattern.
- [Automation](automation.md) moves the settings.
- [Mixing](mixing.md) sets the tracks against each other.
