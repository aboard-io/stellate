# Files, sharing and exports

<!-- The Studio 2 -->

A song here is a small piece of text that holds everything: notes, sounds, mix and pictures. This page looks inside one, and says how to save it, send it and take the sound out.

## Where your song is

The song on the timeline is kept in this browser as you work, and is there when you come back. Clearing the browser's data for this site removes it, so save what you want to keep.

SONG, at the top of the [Studio](#/), has Open and Save.

| In the menu | What you get |
| --- | --- |
| Open, a song or score from the library | One that comes with the Studio. |
| Open, a file (.json) | A song you saved. |
| Open, a saved picture | A song kept inside a picture of a floppy disk. |
| Save, as a file (.json) | The whole song as text. |
| Save, as a picture | A floppy disk with the song in its dots. [Here it is](#/?over=floppy). |
| Save, as a link | An address with the song in it, copied and ready to paste. |

A picture is good for sending in a message, if the message does not shrink it. A link is good for short songs. The file is the safe one.

## Inside a song

```spl
use "songs"
song.init
song.name value="LOOK INSIDE"
song.bpm value=104
drums(0, "DRUMS", "CLUB", 74, [0, 0, 8])
beat("BEAT", {K: "x...x...x...x...", H: "..x...x...x...x."}, 104, 70, 118, 0)
setup(2, 0, "KEYS", 70, [0, 0, 20])
preset.load for="patch" name="TINE EP" t=2
phrase.put t=2 bar=1 bars=2 text="[a3,c4,e4]@8 [g3,b3,d4]@8 | [f3,a3,c4]@16"
for k in keys(song)
  say k + ": " + type(song[k]) + (type(song[k]) == "list" ? " of " + str(len(song[k])) : "")
end
```

You can read any part of it by name, and what you read is what will be saved.

```spl
say song.tracks[2].name
say song.tracks[2].patterns[0].notes[0]
say song.sections
say len(str(song))
```

The last line is about how long the file would be, in letters.

## A song as a script

A song can also be written down as the commands that make it, as on these pages. That is easier to read and to change than the file. This writes the notes of a track as text you can paste into another song.

```spl
let names = ["c", "c#", "d", "eb", "e", "f", "f#", "g", "ab", "a", "bb", "b"]
def as_text(notes, length)
  let words = []
  let s = 0
  while s < length
    let here_ = []
    let l = 1
    for x in notes
      if x.s == s
        push(here_, note_text(x.n))
        l = x.l
      end
    end
    if len(here_) == 0
      push(words, "~@1")
    elif len(here_) == 1
      push(words, here_[0] + "@" + str(l))
    else
      push(words, "[" + join(here_, ",") + "]@" + str(l))
    end
    s = s + max(1, l)
  end
  return join(words, " ")
end
def note_text(n)
  let names_ = ["c", "c#", "d", "eb", "e", "f", "f#", "g", "ab", "a", "bb", "b"]
  return names_[n % 12] + str(floor(n / 12) - 1)
end
let p = song.tracks[2].patterns[0]
say "phrase.put t=2 bar=1 bars=" + str(p.len / 16) + " text=\"" + as_text(p.notes, p.len) + "\""
```

## Take a part of one song to another

A track, a pattern or a sound is a map like the rest, so it can be copied. Here a sound goes from one track to another, and is changed on the way.

```spl
let s = copy(song)
s.tracks[5].name = "KEYS, HIGHER"
s.tracks[5].patch = copy(song.tracks[2].patch)
s.tracks[5].patch.name = "TINE EP 2"
s.tracks[5].mode = 0
s.tracks[5].level = 60
track.select t=5
song.put value=s
phrase.put t=5 bar=1 bars=2 text="~@2 e5@2 d5@2 c5@2 ~@4 b4@4 | a4@6 c5@2 e5@8"
say song.tracks[5].patch.name
```

## Documents and scripts

OPEN IN THE TIMELINE on any of these cells puts its song in the Studio, where you can save it. What you type in a cell is kept in this browser until you press RESET.

The scripts in [the System](#/source/songs/river) are the Studio's own songs, sounds and effects. A song you change there is kept in this browser as your copy, and REVERT brings back the one it came with.

## Try this

Change `as_text` to work for the bass of a song of yours. A note that begins while another still sounds is left out: can you make it say so?

- [How the REPL thinks](repl.md) has more ways to look inside.
- [Memory and the budget](memory.md) for how large a song can be.
- [SPL, a tour](spl.md) explains `def`, `while` and the rest.
