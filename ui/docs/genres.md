# Genres and the composer

<!-- Writing 7 -->

The machine knows several hundred styles. Each is a short SPL file that says how fast it goes, what the drummer plays, which chords come round, who is in the band and what they are allowed to do. The composer reads that and writes a song.

## Ask for one

```spl
song.init
band.seed value=88
band.newSong genre="HOUSE"
say song.name + ", " + song.bpm + " beats a minute, " + len(song.sections) + " sections"
for t in song.tracks
  say t.name
end
```

A seed is a starting number for the dice. The same seed and the same genre give the same song. That means a song can be written down as two words.

## Turn the dial

```spl
use "widgets"
let styles = ["HOUSE", "ACID HOUSE", "JAZZ", "BOSSA", "DUB", "FUNK", "GAMELAN", "WALTZ", "CHORALE", "RAGTIME", "AMBIENT", "SYNTHWAVE"]
let style = choice("style", "Genre", styles, 4)
let seed = slider("seed", "Seed", 1, 200, 7)
```

```spl
song.init
band.seed value=seed.value
band.newSong genre=styles[style.value]
say styles[style.value] + " " + seed.value + " in " + song.scale + " at " + song.bpm
```

Leave it on one style and move the seed. The style stays and the tune changes.

## What a genre file says

This is a whole genre. It starts from House and says what differs. It makes nothing by itself: it describes.

```
let genre = {
  name: "PORCH HOUSE", from: "HOUSE", tempo: [112, 118],
  drums: {clap: [4, 12], tom: none},
  bass: {sound: "UPRIGHT BASS"},
  dials: {swells: 30},
}
```

A range lets the seed choose. `none` takes something away. Open [house](#/open/genre/house) to see its script beside pictures of it, and change either.

Read a real one in the Library: [house](#/source/genres/house), [bossa](#/source/genres/bossa), [gamelan](#/source/genres/gamelan).

## Its dials

Each genre has a few dials for how it is played. They come first on its page. [Minuet](#/open/genre/minuet) has trills, turns, hands, lilt, rubato, echoes and touch. HANDS gives the tune to the low part for a phrase. A dial does one thing: the rest of the song stays, and turning it up adds to what was there.

In the REPL:

```
genre minuet
genre dials.trills 60
genre hear
```

## Write over the band

The song is ordinary notes on ordinary tracks, so a script can go on from where the band stopped. This one thins the drums and adds a bell on the off-beats of the first section.

```spl
song.init
band.seed value=12
band.newSong genre="AMBIENT"
let first = song.sections[0].scene
say "The band wrote " + len(song.tracks) + " tracks."
track.add mode=0
let t = len(song.tracks) - 1
preset.load for="patch" name="TABLE BELLS" t=t
track.level t=t value=46
track.send t=t k=0 value=35
for k in range(len(song.sections))
  section.select k=k
  track.select t=t
  if k == 0
    pattern.len value=64
    for bar in range(4)
      note.add notes=[{s: bar * 16 + 6, n: 72 + song.key, l: 2, v: 70}, {s: bar * 16 + 10, n: 79 + song.key, l: 2, v: 56}]
    end
  end
end
section.select k=0
```
