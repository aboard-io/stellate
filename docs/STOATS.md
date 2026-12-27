# Stoats

A drum sequencer. Stoats walk through the bar, and what they meet is what you hear. It has a book of 278 drum patterns: the
stoats listen to one, and you build it by ear.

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
| a large one with a wedge over it, a small one in brackets | loud, soft. The signs are those of written music, so neither rests on size or colour alone |
| two, three or four small ones in one pace | a roll of so many |
| a thing half out of a mole's hole | a hit that comes by chance. The more of it shows, the likelier it is. The mole decides just before the stoat arrives, and decides the same every time the song is played |
| the pebbles on the path, and the windsock | the shuffle. The off-beat pebbles are drawn where they are heard, so a shuffled path limps |
| a burrow before the end of the path | that drum's pattern is shorter. Its stoat goes in, comes out at the start, and is out of step with the rest: polymeter |
| a luggage label | something the game keeps and cannot draw. The label's words say what |

Everything else is scenery: the weather, the time of day, the hills. In winter the stoats are white. They keep the black tip.

## The hand

Press a step and it goes round: **hit, loud, soft, nothing.** Command-click it (Ctrl elsewhere), or rest a finger on it, for a
**roll**; again for a longer one.

The six buttons work as they did: **Hit, Loud, Soft, Roll, Maybe, Burrow.** With another than Hit in the hand, a press puts
that down, and the same again takes it away. Roll and Maybe go round their amounts. A drag along a path does the same to
every step it crosses, and is one Undo.

On a phone a pace is 44 px wide, so the bar is folded where a beat begins: beats 1 and 2 above, 3 and 4 below. The stoats walk off the right
edge and on again lower down. On a wide screen it is one hill. Nothing is shrunk.

**Plain** shows the same notes as a table of every drum in the kit. The arrow keys move over the world and the table alike,
Space or Enter presses the step, R or Command-Enter gives a roll, 1 to 6 choose a button, Delete takes away. Every step says its
drum, its bar, its beat and what stands there.

## Learning a pattern

1. **It is played, twice round.** The hill is bare. The stoats stop, put their ears up and turn their heads; one taps a foot, and
   one is late. Then it is quiet.
2. **You build all of it.** The pattern is not shown, on the hill or to a screen reader.
3. **Listen**, **One drum** and **Slowly** are always there, and **Mine** plays what you have.
4. **Show me** shows the pattern, or one drum of it, for about four seconds. Nothing can be written while it shows. A pattern
   built with looks is built; the words at the end invite you to find more of it by ear another day, and the mark on the shelf is a smaller one.
5. **It is found** when every step is right: the drum, soft or not, the length of a roll. A loud step where the pattern has a
   plain hit does not hold it up. If the pattern swings, the swing is the last thing to find. Then the coach says what was new
   in it, and offers the next, one like it, and **Put it in the song**.

A pattern is an ordinary pattern on an ordinary drum track called Stoats, which the first one adds. While the room is open it
is heard alone, at its own tempo. Nothing else in the song is touched. **Put it in the song** gives it a drum track of its own,
named after the pattern, and plays it in the part of the song that is open. What has been built is kept in this browser.

**Your own beat** is the pattern of the drum track that is open, with the song round it. Fifteen older levels, beats with something
missing or wrong, are under **Beats to mend**.

### The coach

It has one thing to say at a time, in the order in which one learns to hear: the pulse, the snare, the kick between, the hats,
the ghost notes, the swing. It begins with the drum just touched.

- Asked once, it says how to listen. Asked again, whereabouts. Asked a third time, which step. The first two never name the step.
- It answers each press: what is right, that a stroke is one step early or late, that it is another drum's place.
- It praises what is right in music though not in this pattern: a backbeat, a kick on every beat, or a beat that is another
  pattern of the book, by name.

## The book

Twenty-four families in seven groups. The number is how many patterns.

| Group | Families |
| --- | --- |
| Start here | Building blocks 13, Fills 11 |
| The backbeat and its parents | Backbeat and rock 18, Soul 10, Funk 11, Blues and shuffle 10, Jazz and swing 12 |
| Loops and samplers | Hip hop 13, Trap and drill 10, Breakbeat and jungle 10 |
| On the dance floor | House 14, Techno 9, Garage and dubstep 8, Disco 8 |
| The Caribbean and Latin America | Reggae and dub 10, Cuban 14, Brazilian 12, Other Latin and Caribbean 16 |
| Africa | Afrobeat and highlife 11, West African 8 |
| Other ways to count | Middle Eastern 11, Indian 12, Marches and waltzes 15, Odd metres 12 |

Inside a family it goes from easy to hard, and each pattern adds one idea to those that it comes from, and says which. **The path** is the whole book in one line, from the
easiest, and no pattern comes before those that it comes from. It can be searched by name, family or idea, and sifted by
tempo, metre and difficulty. **One like this** compares the strokes, the tempo and the metre.

### Writing a pattern

A script to a family, in [ui/spl/stoats](../ui/spl/stoats). `index.spl` has the order of the families, their groups and the kits that are
mixed from several. `node tools/content.mjs` makes `ui/stoats/*.json` from them, which the room reads when it opens
([content in SPL](SPL-CONTENT.md)). A pattern:

```spl part
    "odd-seven": {
      name: "Seven, short-short-long", tempo: 132, grid: "8", metre: "7/8", groups: [2, 2, 3], level: 2,
      from: ["rock-first", "waltz-first"],
      drums: {
        kick: "X. .. ...",
        snare: ".. x. x..",
        hat: "xx xx xxx",
      },
      adds: "one beat longer than the others",
      why: "Two, two and three. Balkan weddings dance to it without counting: quick, quick, slow.",
      listen: "Three steps in a bar. Which of them lasts longer?",
    },
```

- A row is one or two bars. `x` hit, `X` loud, `o` soft, `2` `3` `4` a roll, `.` nothing. Spaces are for the eye.
- `grid` is what a step is: `16` (a sixteenth, when it is left out), `8`, or `8t` (three to a beat, and for 6/8, 9/8 and 12/8, where
  `tempo` counts dotted quarters). `groups` are the steps of each beat. `swing` is 51 to 75; left out, it is straight.
- `drums` are kick, snare, clap, hat, open, rim, bell and tom; `names` calls one by the instrument that it stands for.
- `kit` is a kit of the library, or one mixed in `index.spl`. `sounds` puts another drum of the library in one place:
  `sounds: {bell: "Club machine kit: RIDE"}`; `@70` after it plays it at that note. A row called Crash, Clap or Conga has
  to sound like one (tested), and where the library has no such drum, the row says what is heard.
- The closed hat and the open one choke each other, so never both on one step. Swing needs a stroke between the eighths to move.
- `from` is what it comes from. What it leads to is worked out. `level` is 1 to 5: how hard it is to hear and to build.
- Call it by its style and what it is. No names of companies, machines, songs, bands or people.

`node tests/stoats-book.test.mjs` reads every pattern and says what is wrong with it.

### What was read

The rhythms were written here, from this program's own genres and rhythm theory (`ui/genres.json`, `ui/spl/genres`,
`ui/spl/theory`), and checked against what these say in public. No file, text or arrangement of theirs is here.

- Pattern collections on GitHub: hydrogen-music/Song-and-pattern-repository, lvm/tidal-drum-patterns, bbearblyth/drum-atlas,
  canbmaj7/openstand, themccubbins/errorz-barz, bobbymeyer/gridi, JustinGOrefice/MusicTools, vsalesa/music-composition-skills
- Latin American and Brazilian: rvillalba1983/metronomo-latino, Vipigal/gerador-backing-track-samba, JoaoHenriqueBarbosa/ijexa
- Indian and Middle Eastern cycles: kennethreitz/pytheory, GeralPink123/rhythm-translator

- About single rhythms, as far as a search shows them: the encyclopedia's articles on tumbao, tresillo, adi tala, ektal, the
  bongo, the chico and drum rolls; the thekas of the Indian open school (NIOS) and of the University of Washington; dissertations on the
  zabumba from Rio de Janeiro and Natal; lessons on chacarera, candombe, the D-beat and the bell in twelve

**For somebody who plays them to hear.** Many are reductions: an ensemble of six drummers on three to five paths. Those with the least
behind them:

- Merengue (the drum's two sides), bachata's rim, samba-reggae, songo, festejo, maracatu, bomba, plena, soukous, gqom, baile funk
- Baião: which strokes the stick of the second head plays. Chacarera: the weight of the two deep strokes. Candombe: the hand's accent
- Pandeiro turn: a plain turn of the hand, and not one style's pattern. Texas shuffle: players differ about the kick and the hat
- Ektal and the film beat: the quick strokes, and which stroke rings
- Stand-ins: a bongo for the tamborim, three drums for the djembe's voices, a tuned bell for the ijexá's low one, three quick taps
  for a press roll, a hand drum with no bend for the talking drum

## The rules and the notes

- Notes to world to notes changes nothing. A note the game can say in full is written from the level; one that has more
  (its own place off the step, a flam, a condition, an exact loudness) keeps it through every edit. Its place off the step is drawn where
  it is. What cannot be drawn is said on a label.
- The game is stepped by the song's position as it is heard. It has no clock, no dice and no sound of its own. The mole asks
  the same question of the same numbers as the engine.
- Hidden, shut, or in the plain view, nothing is drawn. Stopped, or with less motion asked for, it draws once and
  waits, and the number of the beat alone says where the song is.

`ui/spl/games/stoats.spl` is the game and the older levels. `ui/os/core/spl-game.js` reads and runs any game.
`ui/os/app/stoats.js` has the commands, turns notes to a level and back, and plays a pattern without writing it in the song.
`ui/stoats-book.js` reads the book, finds, compares and keeps what is built. `ui/stoats-coach.js` judges and says what to
say. `ui/stoats-shelf.js` is the book as one sees it. `ui/stoats.js` is the room and `ui/stoats-stage.js` says where everybody is.
`ui/stoats-art.js` has the stoats, what they hit, the signs in the tray and the portraits; `ui/stoats-land.js` has the skies, the
hills, the paths and the halls. All of it is drawn as pixels by the program, and `ui/stoats-easel.js` puts it on the screen.

### The pictures

- A picture dot is a whole number of the screen's dots wide, one CSS pixel or a little more, and never finer than the pictures are.
- A stoat is put together from two arms, two legs and a body with its head and tail, so each moves by itself. A foot on the
  ground keeps its place while the body goes over it. A blow stops whoever strikes it for about a twentieth of a second.
- A picture is one byte a dot, in the graphics memory alone, with a table of 256 colours beside it. The table has a row for each
  light: the day outside, and six distances from a lamp. A new light costs a row of the table and no new pictures.
- Only what the pattern on the hill has is drawn: its stoats, its sky, its things. The poses of a blow are drawn a few at a time
  before they are wanted. Another hill lets go of all of it, and so does leaving the room.
- Without WebGL the same pictures are canvases, four bytes a dot, all in one light.
