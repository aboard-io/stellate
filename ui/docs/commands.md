# Finding a command

<!-- Scripting 4 -->

There are two sets of commands here: short words you type at the console, and the longer ones that scripts use, with a dot in them. This page shows how to find the one you want, and what to do when it refuses.

## Ask the console

`help` lists the short words. `help compose`, `help mix` and `help spl` say more about each kind.

```repl new
help
```

```repl
help compose
```

In the [console on the timeline](#/row/repl) you do not need to know the whole word. Type the first letters and a list opens with what each does; Tab takes the one that is lit. Type a space and the list shows what can come next, such as the names of presets after `preset`. The up arrow brings back what you typed before.

## Look round

These change nothing. They tell you where you are and what is there.

```repl
where
ls tracks
in b
show
```

## The short words by what they do

| To do this | Type |
| --- | --- |
| Write notes | `= c4 e4 g4`, `append`, `drums`, `euclid`, `cloud`, `chord` |
| Change notes | `up`, `down`, `oct`, `step`, `inv`, `rev`, `harm`, `vel`, `pitch`, `hold` |
| Change how it plays | `slide`, `accent`, `gate`, `mangle`, `sub`, `cascade` |
| Choose a sound | `preset`, `cutoff`, `mono`, `poly` |
| Set the song | `bpm`, `key`, `scale`, `swing`, `meter`, `tuning`, `section`, `bars` |
| Mix | `vol`, `pan`, `mute`, `solo`, `master` |
| Go somewhere | `in`, `out`, `where`, `ls`, `view` |
| Go back | `undo`, `redo`, `history` |

The [list in the System](#/source/commands/COMPOSE) has every one with an example you can run.

## Many at once

A line does one thing. A box or a script does as many as you like, in order.

```repl new
bpm 104
key D DORIAN
in b
preset sub bass
unit 1/8
= d2 d2 a1 d2 f2 d2 c2 a1
gate 60
in d
preset club
drums kick x...x...x...x... hat ..x...x...x...x.
in 3
preset poly synth
unit off
= [d4,f4,a4]@3 [c4,e4,g4]@5
vol 55
```

## Your own words

`alias` gives a command a shorter name. This makes `louder` mean `vol 90`.

```repl
alias louder=vol 90
louder
where
```

For more than a name, write a function. The console knows SPL, and a function you define stays until you load the page again.

```repl
def third(n) return n + 4 end
say third(60)
```

## Commands with a dot

Scripts use the machine's own commands, over a thousand of them. Everything the screens do is done with these. The part before the dot says what the command is about.

| Begins with | Is about |
| --- | --- |
| `song.` `section.` `scene.` | The whole song and its parts |
| `track.` `pattern.` `note.` `phrase.` `step.` | Tracks and what they play |
| `preset.` `patch.` `op.` `sound.` `lfo.` `env.` `mod.` | The sound of a track |
| `insert.` `fx.` `mix.` `group.` | Effects and the mix |
| `lane.` `path.` | Things that move |
| `mangle.` `sub.` `chord.` | Notes that change as they play |
| `vid.` `motion.` `solid.` `paint.` | Pictures |

What a command needs comes after it as `name=value`. If you leave out a name it needs, or spell one wrong, it says so.

```spl
use "widgets"
let wide = slider("wide", "Depth", 0, 100, 60)
```

```spl
song.init
song.bpm value=104
preset.load for="patch" name="POLY SYNTH" t=3
phrase.put t=3 bar=1 bars=2 text="[d4,f4,a4,c5]@16 | [g3,b3,d4,f4]@16"
insert.add t=3 type="ENSEMBLE"
insert.param t=3 slot=0 k=1 value=wide.value
say song.tracks[3].inserts
```

## Find the name of something

Three ways, from quick to thorough.

1. Do it by hand and look. Move a knob on the timeline, then ask for the part of the song it changed, as in the last line of the box above. The name in the song is often the name in the command.
2. Read a script that does it. The songs, sounds and pictures in [the System](#/source/songs/river) all use these commands, and on the page of a library function CALLERS shows where it is used.
3. On your computer, `node tools/spl.js --commands` prints them all with what each needs.

## When it refuses

| It says | What it means |
| --- | --- |
| No insert called CHORUS | The words are right but there is no such thing. The list on the timeline has the names. |
| Takes no T | The command works on the selected track. Put `track.select t=2` before it. |
| Refused | The names are right, but this cannot be done now: a preset that does not exist, or a wave for an operator that is not an oscillator. |
| A command's arguments are name=value | You wrote a value with no name before it. |
| No function | It has brackets but nothing of that name is known. A `use` may be missing. |

Nothing a box did before the mistake is kept, so you can try again without cleaning up.

## Try this

In the [console](#/row/repl) write a tune with `=`, then change it with `inv`, `rev` and `step 2`, one at a time, with `hear` after each. `undo` takes each one back.

- [How the REPL thinks](repl.md) goes through the short words slowly.
- [SPL, a tour](spl.md) is the language that both sets live in.
- [Files, sharing and exports](files.md) shows what is inside a song.
