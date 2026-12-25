# Stoats

A drum sequencer. Stoats walk through the bar, and what they meet is what you hear.

It opens at `#lab:stoats/in`. It is an experiment in the sense of [the standard](PLUGIN-STANDARD.md), section 6. Its rules are a
`game` written in SPL ([the words](../ui/docs/spl-games.md)); [Excalibur](../ui/lib/excalibur/README.md) only draws them.

## The bar is a hillside

Left to right is time. Each drum has a path of its own, cut across the hill, and one stoat who does nothing else. High
sounds are up in the branches, the snare is on the grass, the kick is under the ground. They all set out on the first beat, in
step, and each strikes what is standing on its path at the moment it gets there.

A stoat has a trade, and the trade is the drum. Each has its own shape, tool and thing to hit, so a path can be read
without its color or its name.

| Drum | Stoat | Strikes |
| --- | --- | --- |
| Kick | Maud, broad, with a rammer | a stump |
| Snare | Orrin, bobble hat and hatchet | a log |
| Clap | Mrs Alder, apron and carpet beater | a rug on a line |
| Hat | Tick, the smallest, with a spoon | a tin |
| Open hat | Fenn, long scarf and bellows | a dandelion clock, whose seeds hang in the air |
| Rim, clave | Nettie, flat cap and nutcracker | an acorn |
| Bell, ride | Bram, tall hat and a stick | a bell on a post |
| Tom, conga | Otto, with two ladles | a pot |

## One thing in the world, one meaning

| In the world | In the pattern |
| --- | --- |
| a thing on the path | a hit |
| a large one, a small one | an accent, a ghost note |
| two, three or four small ones in one pace | a roll of so many |
| a thing half out of a mole's hole | a hit that comes by chance. The more of it shows, the likelier it is. The mole decides just before the stoat arrives, and decides the same every time the song is played |
| the pebbles on the path, and the windsock | the shuffle. The off-beat pebbles are drawn where they are heard, so a shuffled path limps |
| a burrow before the end of the path | that drum's pattern is shorter. Its stoat goes in, comes out at the start, and is out of step with the rest: polymeter |
| a luggage label | something the game keeps and cannot draw. The label's words say what |

Everything else is scenery: the weather, the time of day, the hills. In winter the stoats are white. They keep the black tip.

## The hand

Six things to hold: **Hit, Loud, Soft, Roll, Maybe, Burrow.** Tap a pace and the thing goes there. Tap it with the same
thing and it is taken away; with another, it changes to that. Roll and Maybe go round their amounts. A drag along a path does
the same to every pace it crosses, and is one Undo.

On a phone a pace is 44 px wide, so the bar is folded: beats 1 and 2 above, 3 and 4 below. The stoats walk off the right
edge and on again lower down. On a wide screen it is one hill. Nothing is shrunk.

**Plain** shows the same notes as a table of every drum in the kit. The arrow keys move over the world and the table alike,
Space puts down what is in the hand, 1 to 6 choose it, Delete takes away.

## Learning

**Your own beat** is the pattern of the drum track that is open, with the song round it. The levels are fifteen kinds of
pattern, from four on the floor to polymeter. Each says what it is, where it comes from and what to listen for. Something in it
is missing or wrong. **The pattern** plays it as it should be and **Yours** as it stands; the words beside them count
what is right, what is missing and what is extra. There is no score and no clock, and no ending: a beat that is not the
pattern is still a beat.

A level is an ordinary pattern on an ordinary drum track called Stoats, which the first one adds. While the room is open it
is heard alone, at its own tempo. Nothing else in the song is touched. **Keep** gives the beat a drum track of its own, named
after the level, and plays it in the part of the song that is open.

## The rules and the notes

- Notes to world to notes changes nothing. A note the game can say in full is written from the level; one that has more
  (its own place off the step, a flam, a condition, an exact loudness) keeps it through every edit. Its place off the step is drawn where
  it is. What cannot be drawn is said on a label.
- The game is stepped by the song's position as it is heard. It has no clock, no dice and no sound of its own. The mole asks
  the same question of the same numbers as the engine.
- Hidden, shut, or in the plain view, nothing is drawn. Stopped, or with less motion asked for, it draws once and
  waits, and the number of the beat alone says where the song is.

`ui/spl/games/stoats.spl` is the game and its levels. `ui/os/core/spl-game.js` reads and runs any game.
`ui/os/app/stoats.js` has the commands and turns notes to a level and back. `ui/stoats.js` is the room, `ui/stoats-stage.js`
draws, and `ui/stoats-art.js` has the pictures, all of them as pixels.
