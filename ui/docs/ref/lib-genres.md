# The genres library

<!-- reference -->

The `genres` library holds the words that a genre is written in: its tempo and key, its chords, the bar of the drummer, three themes, and the players. The band then writes songs from it.

```text
use "genres"
```

It brings in [`euclid`](lib-euclid.md), and their functions work too.

Start with `genre`, which opens a blank one, and say the rest in any order after it. Every function works on the genre that is open on the page GENRE DESIGN. To hear the result, run `design.genre.make`, which writes a song from the genre.

A genre has four players. Player 0 is the drummer, 1 the bass, 2 the keys and 3 the lead.

Table: Functions of genres

| Function | What it does |
| --- | --- |
| [`genre`](#genre) | Opens a new genre with nothing in the bar of the drummer. |
| [`idiom`](#idiom) | Takes the habits of the drummer, the singer, the form and the mix from a genre that comes with STELLATE. |
| [`field`](#field) | Sets any field that a genre's script can have, by its path. |
| [`tradition`](#tradition) | Names the group of music under which the catalogue lists the genre. |
| [`tempo`](#tempo) | Sets the tempo and the swing. |
| [`feel`](#feel) | Sets the swing that the whole band plays. |
| [`motion_insert`](#motion-insert) | Puts an insert effect on a player and lets its mix follow the filter sweep or the level of the part. |
| [`dice_score`](#dice-score) | Lets the genre play a printed dice game of 1793 in place of its own writing. |
| [`temperament`](#temperament) | Sets the tuning of the songs by its name. |
| [`practice`](#practice) | Says how the players share the space between them. |
| [`meter`](#meter) | Sets the meter. |
| [`key`](#key) | Sets the key, the mode of the chords and the scale of the themes. |
| [`harmony`](#harmony) | Says how rich the chords are and how the themes move with them. |
| [`form`](#form) | Sets the plan of a song and the length of a full section. |
| [`changes`](#changes) | Sets the chords of a kind of section. |
| [`named`](#named) | Returns chords with a name of their own. |
| [`verse`](#verse) | Sets the chords of the verse. |
| [`chorus`](#chorus) | Sets the chords of the chorus. |
| [`bridge`](#bridge) | Sets the chords of the bridge. |
| [`drums`](#drums) | Writes the whole bar of the drummer. |
| [`lane`](#lane) | Writes one drum of the bar and leaves the others alone. |
| [`four`](#four) | Returns a hit on each of the four beats. |
| [`backbeat`](#backbeat) | Returns a hit on beats 2 and 4. |
| [`offbeats`](#offbeats) | Returns a hit halfway between the beats. |
| [`eighths`](#eighths) | Returns a hit on every eighth note. |
| [`sixteenths`](#sixteenths) | Returns a hit on every step. |
| [`spread`](#spread) | Returns a line with its hits spread as evenly as the steps allow. |
| [`themes`](#themes) | Writes the three themes at once. |
| [`bassline`](#bassline) | Writes the theme of the bass. |
| [`comp`](#comp) | Writes the theme of the keys. |
| [`tune`](#tune) | Writes the theme of the lead. |
| [`drummer`](#drummer) | Sets the sound of the drummer and the character of the kit. |
| [`bass`](#bass) | Sets the sound of the bass player. |
| [`keyplayer`](#keyplayer) | Sets the sound of the keys and the way they play their theme. |
| [`chair3`](#chair3) | Does the same as `keyplayer`. |
| [`lead`](#lead) | Sets the sound of the lead, its phrases and its amplifier. |
| [`colour`](#colour) | Sets the effects of a player, its slow movement and its place from left to right. |
| [`rules`](#rules) | Sets how the band plays together. |
| [`began`](#began) | Says when and where the genre began. |
| [`placed`](#placed) | Puts the genre on the map of the page COMPOSE and names the genres nearest to it. |
| [`notes`](#notes) | Writes a note about the genre, 400 characters at most. |
| [`tags`](#tags) | Sets the words by which the genre is found. |
| [`tempos`](#tempos) | Sets a range of tempos. |
| [`variation`](#variation) | Adds a variation of a theme, made by a rule. |
| [`edited`](#edited) | Adds a variation of a theme that you write out. |
| [`vary`](#vary) | Sets how often a section plays a variation in place of the theme. |
| [`section`](#section) | Adds a section to a form of your own. |
| [`sectiondrums`](#sectiondrums) | Adds a section and also says what the drums play in it. |
| [`each`](#each) | Sets how long a part stays with one variation. |
| [`songlength`](#songlength) | Sets the shortest and the longest song. |
| [`must`](#must) | Names the sections that every song has. |
| [`norepeat`](#norepeat) | Keeps the same section from coming twice in a row. |
| [`energy`](#energy) | Sets how full the song is from its start to its end. |
| [`keychange`](#keychange) | Sets the change of key at the peak of the song. |
| [`rulescode`](#rulescode) | Gives the genre rules of its own, written in SPL. |
| [`prog`](#prog) | Writes a chord progression of the genre, with qualities and lengths. |
| [`dropprog`](#dropprog) | Removes a progression. |
| [`theme`](#theme) | Writes one of several themes of a player. |
| [`drumbar`](#drumbar) | Writes one of several bars of the drummer. |
| [`sectionplays`](#sectionplays) | Says by name what the last section plays. |
| [`fromsong`](#fromsong) | Opens a new genre made from the song: its sections, chords, themes and drum bars. |
| [`slide_to`](#slide-to) | Sets the genre slider target and moves the open song toward it. |
| [`slide_blend`](#slide-blend) | Mixes two genres as the slider target and moves the open song toward that mixture. |
| [`slide_layer`](#slide-layer) | Sets and holds one layer of the genre slider independently of the main slider. |
| [`slide_hold`](#slide-hold) | Holds a layer of the genre slider at its current position, or releases it back to follow the main slider. |
| [`slide_reset`](#slide-reset) | Returns the genre slider to 0, releases all held layers and restores the starting song unchanged. |

## genre

```text
genre(name, family)
```

Opens a new genre with nothing in the bar of the drummer.

Table: Parameters of genre

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name, 24 characters at most. It is kept in capitals. |
| `family` | string | The family it belongs to. With an empty string it has a family of its own. |

Returns: `none`.

Errors: design.genre.name REFUSED: OPEN A GENRE FIRST, when the name is empty.

```spl alone
use "genres"
genre("BACK ROOM", "HOUSE")
tempo(122, 10)
lane("K", four())
design.genre.make
say song.name
```

```result
BACK ROOM 3
```

See also: [`fromsong`](lib-genres.md#fromsong), [`tempo`](lib-genres.md#tempo), [`design.genre.make`](cmd-design-genre.md#design-genre-make).

## idiom

```text
idiom(name)
```

Takes the habits of the drummer, the singer, the form and the mix from a genre that comes with STELLATE.

Table: Parameters of idiom

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name of the genre, such as `"HOUSE"`. |

Returns: `none`.

```spl alone
use "genres"
genre("MINE", "")
idiom("HOUSE")
```

The song does not change.

See also: [`genre`](lib-genres.md#genre), [`design.genre.idiom`](cmd-design-genre.md#design-genre-idiom).

## field

```text
field(path, value)
```

Sets any field that a genre's script can have, by its path. With no value, the field goes back to its usual state.

Table: Parameters of field

| Parameter | Type | Description |
| --- | --- | --- |
| `path` |  | The field: the part of the script, a dot, and the name, such as "lead.chop" or "bass.mute". |
| `value` |  | What to put there: a number, a text, or true and false. |

```spl alone
use "genres"
genre("MINE", "")
field("lead.chop", "often")
```

The song does not change.

See also: [`genre`](lib-genres.md#genre), [`design.genre.idiom`](cmd-design-genre.md#design-genre-idiom).

## tradition

```text
tradition(group)
```

Names the group of music under which the catalogue lists the genre.

Table: Parameters of tradition

| Parameter | Type | Description |
| --- | --- | --- |
| `group` | string | The group, such as `"JAZZ"`. An empty string removes it. |

Returns: `none`.

```spl alone
use "genres"
genre("MINE", "")
tradition("HOUSE")
```

The song does not change.

See also: [`genre`](lib-genres.md#genre), [`tags`](lib-genres.md#tags).

## tempo

```text
tempo(bpm, swing)
```

Sets the tempo and the swing.

Table: Parameters of tempo

| Parameter | Type | Description |
| --- | --- | --- |
| `bpm` | number | Beats a minute. It is held between 40 and 240. |
| `swing` | number | How late the steps between the beats come, from 0 for straight to 90. |

Returns: `none`.

```spl alone
use "genres"
genre("MINE", "")
tempo(124, 0)
design.genre.make
say song.bpm
```

```result
124
```

See also: [`tempos`](lib-genres.md#tempos), [`meter`](lib-genres.md#meter).

## feel

```text
feel(swing, on)
```

Sets the swing that the whole band plays.

Table: Parameters of feel

| Parameter | Type | Description |
| --- | --- | --- |
| `swing` | number | The swing in percent, from 50 to 75. 50 is even. |
| `on` | number | The notes that swing: `8` for eighth notes, or `16` for sixteenth notes. |

Returns: `none`.

```spl alone
use "genres"
genre("MINE", "")
feel(62, 16)
```

The song does not change.

See also: [`tempo`](lib-genres.md#tempo), [`design.genre.feel`](cmd-design-genre.md#design-genre-feel).

## motion_insert

```text
motion_insert(m, device, low, high)
```

Puts an insert effect on a player and lets its mix follow the filter sweep or the level of the part.

Table: Parameters of motion_insert

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | number | The player, from 0 to 3. |
| `device` | string | The type of a built-in insert, such as `"DIODE CLIP"`. With `"OFF"` it is removed. |
| `low` | number | The mix when the part is closed or soft, from 0 to 100. |
| `high` | number | The mix when it is open or loud, from 0 to 100. A lower number here than in `low` fades the effect out. |

Returns: `none`.

Errors: design.genre.motion REFUSED: CHOOSE A MEMBER FROM 0 TO 3, A BUILT-IN INSERT AND TWO MIX AMOUNTS FROM 0 TO 100.

```spl alone
use "genres"
genre("MINE", "")
motion_insert(3, "DIODE CLIP", 5, 16)
```

The song does not change.

See also: [`colour`](lib-genres.md#colour), [`design.genre.motion`](cmd-design-genre.md#design-genre-motion).

## dice_score

```text
dice_score(id)
```

Lets the genre play a printed dice game of 1793 in place of its own writing.

Table: Parameters of dice_score

| Parameter | Type | Description |
| --- | --- | --- |
| `id` | string | The name of the score, such as `"waltz-1793"`. |

Returns: `none`.

Errors: design.genre.score REFUSED: CHOOSE A SCORE FROM THE SCORES FOLDER.

```spl alone
use "genres"
genre("MINE", "")
meter("3/4")
dice_score("waltz-1793")
```

The song does not change.

See also: [`design.genre.score`](cmd-design-genre.md#design-genre-score), [Taking scores apart](../scores.md).

## temperament

```text
temperament(name)
```

Sets the tuning of the songs by its name.

Table: Parameters of temperament

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name of a tuning preset, such as `"MEANTONE"` or `"PYTHAGOREAN"`. |

Returns: `none`.

Errors: DESIGN.GENRE.TUNING: VALUE IS "X", NOT INT, for a name that is not known.

```spl alone
use "genres"
genre("MINE", "")
temperament("MEANTONE")
```

The song does not change.

See also: [`key`](lib-genres.md#key), [Tunings and scales](../tunings.md).

## practice

```text
practice(name)
```

Says how the players share the space between them.

Table: Parameters of practice

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | `"AUTO"` for the usual parts, `"DRONE"` for a lowest part that holds the home note, `"RESPONSE"` for lead and keys in turns, `"INTERLOCK"` for eighth notes divided between the two, or `"FLEXIBLE"` for players who lean round the beat together. |

Returns: `none`.

Errors: DESIGN.GENRE.PRACTICE: VALUE IS "X", NOT INT, for a name that is not known.

```spl alone
use "genres"
genre("MINE", "")
practice("DRONE")
```

The song does not change.

See also: [`rules`](lib-genres.md#rules), [`design.genre.practice`](cmd-design-genre.md#design-genre-practice).

## meter

```text
meter(m)
```

Sets the meter. Say it before the drums and the themes, since they are cut to its length.

Table: Parameters of meter

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | string | `"2/4"`, `"3/4"`, `"4/4"`, `"5/4"`, `"3/8"`, `"5/8"`, `"6/8"`, `"7/8"`, `"9/8"` or `"12/8"`. |

Returns: `none`.

Errors: DESIGN.GENRE.PICK: VALUE IS "X", NOT INT, for a meter that is not there.

```spl alone
use "genres"
genre("MINE", "")
meter("5/4")
lane("K", "x.........x.........")
design.genre.make
say song.tracks[0].patterns[0].len
```

```result
20
```

See also: [`tempo`](lib-genres.md#tempo), [`themes`](lib-genres.md#themes).

## key

```text
key(note, mode, scale)
```

Sets the key, the mode of the chords and the scale of the themes.

Table: Parameters of key

| Parameter | Type | Description |
| --- | --- | --- |
| `note` | string | The home note, `"C"` to `"B"`, with sharps such as `"C#"`. |
| `mode` | string | The mode of the chords, such as `"ION"` for major, `"AEO"` for minor, or `"DOR"`, `"PHR"`, `"LYD"`, `"MIX"` and `"HAR"`. |
| `scale` | string | The scale of the themes: one of the modes, or `"PENT"` or `"BLUES"`. |

Returns: `none`.

Errors: DESIGN.GENRE.PICK: VALUE IS "X", NOT INT, for a name that is not known.

```spl alone
use "genres"
genre("MINE", "")
key("A", "AEO", "BLUES")
design.genre.make
say song.key
```

```result
9
```

See also: [`harmony`](lib-genres.md#harmony), [`verse`](lib-genres.md#verse), [`themes`](lib-genres.md#themes).

## harmony

```text
harmony(chords, follow)
```

Says how rich the chords are and how the themes move with them.

Table: Parameters of harmony

| Parameter | Type | Description |
| --- | --- | --- |
| `chords` | string | `"PLAIN"`, `"SEVENS"`, `"NINE"`, `"DOM7"` or `"JAZZ"`. |
| `follow` | string | `"DEG"` moves the themes by degrees of the scale, `"SEMI"` by semitones, and `"NONE"` leaves them where they are. |

Returns: `none`.

Errors: DESIGN.GENRE.PICK: VALUE IS "X", NOT INT, for a name that is not known.

```spl alone
use "genres"
genre("MINE", "")
verse("II V I I")
harmony("SEVENS", "DEG")
design.genre.make
say song.progs[0].chords[0]
```

```result
{deg: "ii", q: "M7B5", inv: 0, beats: 4}
```

See also: [`key`](lib-genres.md#key), [`changes`](lib-genres.md#changes).

## form

```text
form(plan, bars)
```

Sets the plan of a song and the length of a full section.

Table: Parameters of form

| Parameter | Type | Description |
| --- | --- | --- |
| `plan` | string | `"SONG"`, `"DANCE"`, `"HEAD"`, `"BLUES"`, `"DUB"` or `"ARC"`. |
| `bars` | number | 8, 12 or 16. |

Returns: `none`.

Errors: DESIGN.GENRE.PICK: VALUE IS "10 BARS", NOT INT, for another length.

```spl alone
use "genres"
genre("MINE", "")
form("DANCE", 16)
design.genre.make
for sc in slice(song.scenes, 0, 4)
  say sc.name
end
```

```result
INTRO/1
DROP 1/1
DROP 1/2
DROP 1/3
```

See also: [`section`](lib-genres.md#section), [`songlength`](lib-genres.md#songlength).

## changes

```text
changes(c, x)
```

Sets the chords of a kind of section.

Table: Parameters of changes

| Parameter | Type | Description |
| --- | --- | --- |
| `c` | number | The section: 0 verse, 1 chorus, 2 bridge. |
| `x` | string | The chords, or a map with `name` and `chords` from `named` or `cycle`. As text they are numerals of the mode with spaces between them, a bar each, 16 at most. |

Returns: `none`.

Errors: design.genre.chords REFUSED for text that is not numerals.

```spl alone
use "genres"
genre("MINE", "")
changes(0, "I VI IV V")
changes(1, named("LIFT", "IV V I VI"))
```

The song does not change.

See also: [`verse`](lib-genres.md#verse), [`named`](lib-changes.md#named), [`cycle`](lib-grooves.md#cycle).

## named

```text
named(name, chords)
```

Returns chords with a name of their own.

Table: Parameters of named

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name. |
| `chords` | string | The chords, numerals with spaces between them. |

Returns: a map for `verse`, `chorus`, `bridge` or `changes`.

```spl alone
use "genres"
let blues = named("TWELVE", "I I I I IV IV I I V IV I I")
say blues
verse(blues)
```

```result
{name: "TWELVE", chords: "I I I I IV IV I I V IV I I"}
```

See also: [`verse`](lib-genres.md#verse), [`cycle`](lib-grooves.md#cycle).

## verse

```text
verse(x)
```

Sets the chords of the verse.

Table: Parameters of verse

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | string | The chords, or a map with `name` and `chords` from `named` or `cycle`. As text they are numerals of the mode with spaces between them, a bar each, 16 at most. |

Returns: `none`.

Errors: design.genre.chords REFUSED for text that is not numerals.

```spl alone
use "genres"
genre("MINE", "")
verse("I VI IV V")
design.genre.make
say song.progs[0].chords[1]
```

```result
{deg: "VI", q: "MAJ", inv: 0, beats: 4}
```

See also: [`chorus`](lib-genres.md#chorus), [`bridge`](lib-genres.md#bridge), [`prog`](lib-genres.md#prog).

## chorus

```text
chorus(x)
```

Sets the chords of the chorus.

Table: Parameters of chorus

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | string | The chords, or a map with `name` and `chords` from `named` or `cycle`. As text they are numerals of the mode with spaces between them, a bar each, 16 at most. |

Returns: `none`.

Errors: design.genre.chords REFUSED for text that is not numerals.

```spl alone
use "genres"
genre("MINE", "")
verse("I I IV IV")
chorus("IV V I VI")
```

The song does not change.

See also: [`verse`](lib-genres.md#verse), [`bridge`](lib-genres.md#bridge).

## bridge

```text
bridge(x)
```

Sets the chords of the bridge.

Table: Parameters of bridge

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | string | The chords, or a map with `name` and `chords` from `named` or `cycle`. As text they are numerals of the mode with spaces between them, a bar each, 16 at most. |

Returns: `none`.

Errors: design.genre.chords REFUSED for text that is not numerals.

```spl alone
use "genres"
genre("MINE", "")
bridge("VI III IV V")
```

The song does not change.

See also: [`verse`](lib-genres.md#verse), [`chorus`](lib-genres.md#chorus).

## drums

```text
drums(lanes)
```

Writes the whole bar of the drummer. The drums that were there are removed.

Table: Parameters of drums

| Parameter | Type | Description |
| --- | --- | --- |
| `lanes` | map | A line for each drum by its letter: K kick, S snare, C clap, H hat, O open hat, T tom, R rim, B bell. `x` is a hit, `X` an accent and a dot a rest. |

Returns: `none`.

> **Note:** A letter that is not a drum is left out with no error.

```spl alone
use "genres"
genre("MINE", "")
drums({K: four(), C: backbeat(), H: offbeats()})
design.genre.make
```

```result
song.name: was "UNTITLED", now "MINE 3"
song.sections length: was 1, now 27
song.tracks length: was 8, now 4
song.scenes length: was 1, now 27
and 17 more changes
```

See also: [`lane`](lib-genre-room.md#lane), [`four`](lib-genres.md#four), [`drumbar`](lib-genres.md#drumbar).

## lane

```text
lane(letter, line)
```

Writes one drum of the bar and leaves the others alone.

Table: Parameters of lane

| Parameter | Type | Description |
| --- | --- | --- |
| `letter` | string | The letter of the drum, one of K, S, C, H, O, T, R and B. |
| `line` | string | The bar as text: `x` is a hit, `X` an accent and a dot a rest. An empty string removes the drum. |

Returns: `none`.

Errors: design.genre.lane REFUSED for another letter or another character.

```spl alone
use "genres"
genre("MINE", "")
lane("K", "x...x...x...x...")
lane("S", "....x.......x...")
lane("H", "..x...x...x...x.")
```

The song does not change.

See also: [`drums`](lib-genres.md#drums), [`spread`](lib-genres.md#spread).

## four

```text
four()
```

Returns a hit on each of the four beats.

Returns: a string of 16 characters.

```spl alone
use "genres"
say four()
genre("MINE", "")
lane("K", four())
```

```result
x...x...x...x...
```

See also: [`backbeat`](lib-genres.md#backbeat), [`eighths`](lib-genres.md#eighths), [`lane`](lib-genre-room.md#lane).

## backbeat

```text
backbeat()
```

Returns a hit on beats 2 and 4.

Returns: a string of 16 characters.

```spl alone
use "genres"
say backbeat()
genre("MINE", "")
lane("S", backbeat())
```

```result
....x.......x...
```

See also: [`four`](lib-genres.md#four), [`lane`](lib-genre-room.md#lane).

## offbeats

```text
offbeats()
```

Returns a hit halfway between the beats.

Returns: a string of 16 characters.

```spl alone
use "genres"
say offbeats()
genre("MINE", "")
lane("O", offbeats())
```

```result
..x...x...x...x.
```

See also: [`four`](lib-genres.md#four), [`eighths`](lib-genres.md#eighths).

## eighths

```text
eighths()
```

Returns a hit on every eighth note.

Returns: a string of 16 characters.

```spl alone
use "genres"
say eighths()
genre("MINE", "")
lane("H", eighths())
```

```result
x.x.x.x.x.x.x.x.
```

See also: [`sixteenths`](lib-genres.md#sixteenths), [`offbeats`](lib-genres.md#offbeats).

## sixteenths

```text
sixteenths()
```

Returns a hit on every step.

Returns: a string of 16 characters.

```spl alone
use "genres"
say sixteenths()
genre("MINE", "")
lane("H", sixteenths())
```

```result
xxxxxxxxxxxxxxxx
```

See also: [`eighths`](lib-genres.md#eighths), [`spread`](lib-genres.md#spread).

## spread

```text
spread(n, steps, rot)
```

Returns a line with its hits spread as evenly as the steps allow.

Table: Parameters of spread

| Parameter | Type | Description |
| --- | --- | --- |
| `n` | number | How many hits. |
| `steps` | number | How many steps. |
| `rot` | number | How many steps to turn it by, 0 for none. |

Returns: a string.

```spl alone
use "genres"
say spread(5, 16, 0)
say spread(3, 8, 1)
genre("MINE", "")
lane("R", spread(5, 16, 0))
```

```result
x...x..x..x..x..
..x..x.x
```

See also: [`picture`](lib-euclid.md#picture), [`lane`](lib-genre-room.md#lane).

## themes

```text
themes(three)
```

Writes the three themes at once.

Table: Parameters of themes

| Parameter | Type | Description |
| --- | --- | --- |
| `three` | list | The themes of the bass, the keys and the lead, each a string as `tune` takes it. |

Returns: `none`.

> **Note:** A character that a theme does not know is left out with no error.

```spl alone
use "genres"
genre("MINE", "")
themes(["1...5...1...5...", "..5...5...5...5.", "5-4-3---2-1-----"])
design.genre.make
```

```result
song.name: was "UNTITLED", now "MINE 3"
song.sections length: was 1, now 27
song.tracks length: was 8, now 3
song.scenes length: was 1, now 27
and 17 more changes
```

See also: [`bassline`](lib-genres.md#bassline), [`comp`](lib-genres.md#comp), [`tune`](lib-genres.md#tune), [`themes_house`](lib-grooves.md#drum-bars-and-themes).

## bassline

```text
bassline(line)
```

Writes the theme of the bass.

Table: Parameters of bassline

| Parameter | Type | Description |
| --- | --- | --- |
| `line` | string | The theme, a character for each step: 1 to 9 for a degree of the scale, `a`, `b` and `c` for the three below 1, a dot for a rest, and `-` to hold the note before. It lasts one bar or two. |

Returns: `none`.

```spl alone
use "genres"
genre("MINE", "")
key("A", "AEO", "AEO")
bassline("1..1..5.7..5.1..")
```

The song does not change.

See also: [`comp`](lib-genres.md#comp), [`tune`](lib-genres.md#tune), [`bass`](lib-genres.md#bass).

## comp

```text
comp(line)
```

Writes the theme of the keys.

Table: Parameters of comp

| Parameter | Type | Description |
| --- | --- | --- |
| `line` | string | The theme, a character for each step: 1 to 9 for a degree of the scale, `a`, `b` and `c` for the three below 1, a dot for a rest, and `-` to hold the note before. It lasts one bar or two. |

Returns: `none`.

```spl alone
use "genres"
genre("MINE", "")
comp("..5...5...5..5..")
```

The song does not change.

See also: [`bassline`](lib-genres.md#bassline), [`keyplayer`](lib-genres.md#keyplayer).

## tune

```text
tune(line)
```

Writes the theme of the lead.

Table: Parameters of tune

| Parameter | Type | Description |
| --- | --- | --- |
| `line` | string | The theme, a character for each step: 1 to 9 for a degree of the scale, `a`, `b` and `c` for the three below 1, a dot for a rest, and `-` to hold the note before. It lasts one bar or two. |

Returns: `none`.

```spl alone
use "genres"
genre("MINE", "")
tune("5-4-3---2-1-----")
```

The song does not change.

See also: [`bassline`](lib-genres.md#bassline), [`lead`](lib-genres.md#lead), [`theme`](lib-genres.md#theme).

## drummer

```text
drummer(sound, kit, level, tone)
```

Sets the sound of the drummer and the character of the kit.

Table: Parameters of drummer

| Parameter | Type | Description |
| --- | --- | --- |
| `sound` | string | The sound, such as `"DRUM:DRUM KIT"`. |
| `kit` | string | `"10"`, `"TIGHT"`, `"DEEP"`, `"80"`, `"STD"` or `"PERC"`. |
| `level` | number | The level, in half decibels above or below the usual one, from -60 to 60. |
| `tone` | number | A low-pass filter on the sound, from 0 for open to 3 for dark. |

Returns: `none`.

Errors: design.genre.member REFUSED for text that is not a sound. DESIGN.GENRE.PICK: VALUE IS "X", NOT INT, for a kit that is not known.

```spl alone
use "genres"
genre("MINE", "")
drums({K: four(), S: backbeat()})
drummer("DRUM:DRUM KIT", "DEEP", 6, 0)
```

The song does not change.

See also: [`bass`](lib-genres.md#bass), [`colour`](lib-genres.md#colour), [`drums`](lib-genres.md#drums).

## bass

```text
bass(sound, who, walk, level, tone)
```

Sets the sound of the bass player.

Table: Parameters of bass

| Parameter | Type | Description |
| --- | --- | --- |
| `sound` | string | The sound: an engine and its preset, such as `"ANALOG:ACID"`, or `PATCH:` and the name of a patch preset. |
| `who` | string | The player, such as `"PIANO"`. It counts for the style of playing. |
| `walk` | number | 1 lets the bass walk in solos, 0 does not. |
| `level` | number | The level, in half decibels above or below the usual one, from -60 to 60. |
| `tone` | number | A low-pass filter on the sound, from 0 for open to 3 for dark. |

Returns: `none`.

Errors: design.genre.member REFUSED for a patch that is not there.

```spl alone
use "genres"
genre("MINE", "")
bass("ANALOG:ACID", "ACID", 0, 6, 0)
bassline("1.18.1.13.1.6b1.")
```

The song does not change.

See also: [`bassline`](lib-genres.md#bassline), [`drummer`](lib-genres.md#drummer), [`keyplayer`](lib-genres.md#keyplayer).

## keyplayer

```text
keyplayer(sound, who, look, plays, level, tone)
```

Sets the sound of the keys and the way they play their theme.

Table: Parameters of keyplayer

| Parameter | Type | Description |
| --- | --- | --- |
| `sound` | string | The sound: an engine and its preset, such as `"ANALOG:ACID"`, or `PATCH:` and the name of a patch preset. |
| `who` | string | The player, such as `"PIANO"`. It counts for the style of playing. |
| `look` | string | How the player looks on the stage, such as `"KEYS"`. |
| `plays` | string | `"STAB"` plays the theme as chords, `"LINE"` as single notes. |
| `level` | number | The level, in half decibels above or below the usual one, from -60 to 60. |
| `tone` | number | A low-pass filter on the sound, from 0 for open to 3 for dark. |

Returns: `none`.

Errors: design.genre.member REFUSED for a patch that is not there.

```spl alone
use "genres"
genre("MINE", "")
keyplayer("SAMPLE:PIANO", "PIANO", "KEYS", "STAB", -15, 0)
comp("..5...5...5..5..")
```

The song does not change.

See also: [`comp`](lib-genres.md#comp), [`bass`](lib-genres.md#bass), [`lead`](lib-genres.md#lead).

## chair3

```text
chair3(sound, who, look, plays, level, tone)
```

Does the same as `keyplayer`. The genres of the factory use this name.

Table: Parameters of chair3

| Parameter | Type | Description |
| --- | --- | --- |
| `sound` | string | The sound: an engine and its preset, such as `"ANALOG:ACID"`, or `PATCH:` and the name of a patch preset. |
| `who` | string | The player, such as `"PIANO"`. It counts for the style of playing. |
| `look` | string | How the player looks on the stage, such as `"KEYS"`. |
| `plays` | string | `"STAB"` or `"LINE"`. |
| `level` | number | The level, in half decibels above or below the usual one, from -60 to 60. |
| `tone` | number | A low-pass filter on the sound, from 0 for open to 3 for dark. |

Returns: `none`.

```spl alone
use "genres"
genre("MINE", "")
chair3("SAMPLE:PIANO", "PIANO", "KEYS", "LINE", -15, 0)
```

The song does not change.

See also: [`keyplayer`](lib-genres.md#keyplayer).

## lead

```text
lead(sound, who, look, sentence, amp, level, tone)
```

Sets the sound of the lead, its phrases and its amplifier.

Table: Parameters of lead

| Parameter | Type | Description |
| --- | --- | --- |
| `sound` | string | The sound: an engine and its preset, such as `"ANALOG:ACID"`, or `PATCH:` and the name of a patch preset. |
| `who` | string | The player, such as `"PIANO"`. It counts for the style of playing. |
| `look` | string | How the player looks on the stage, such as `"KEYS"`. |
| `sentence` | string | The way its phrases go: `"VARY"`, `"LONG"`, `"HOLD"` or `"AABB"`. |
| `amp` | string | `"NONE"`, `"CLEAN"`, `"WAH"`, `"JAZZ"`, `"DRIVE"`, `"CRUNCH"`, `"FUZZ"`, `"NYLON"` or `"WASH"`. |
| `level` | number | The level, in half decibels above or below the usual one, from -60 to 60. |
| `tone` | number | A low-pass filter on the sound, from 0 for open to 3 for dark. |

Returns: `none`.

Errors: design.genre.member REFUSED for a patch that is not there.

```spl alone
use "genres"
genre("MINE", "")
lead("PATCH:Kalimba, sampled", "ACID BOX", "KEYS", "VARY", "NONE", -18, 0)
tune("....5-------4---")
```

The song does not change.

See also: [`tune`](lib-genres.md#tune), [`colour`](lib-genres.md#colour).

## colour

```text
colour(m, insert, amount, mix, chorus, delay, reverb, lfo, depth, sync, pan)
```

Sets the effects of a player, its slow movement and its place from left to right.

Table: Parameters of colour

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | number | The player, from 0 to 3. |
| `insert` | string | `"OFF"`, `"SOFT"`, `"HARD"`, `"FUZZ"`, `"CRUSH"`, `"CHOR"`, `"PHASR"` or `"FLANG"`. |
| `amount` | number | The amount of the insert, from 0 to 100. |
| `mix` | number | The mix of the insert, from 0 to 100. |
| `chorus` | number | The send to the chorus, from 0 to 127. |
| `delay` | number | The send to the delay, from 0 to 127. |
| `reverb` | number | The send to the reverb, from 0 to 127. |
| `lfo` | string | `"NONE"`, `"TREM"` for the level, `"WOB"` for the filter or `"VIB"` for the pitch. |
| `depth` | number | The depth of that movement, from 0 to 100. |
| `sync` | string | Its speed: `"FREE"`, a division `"8"`, `"4"`, `"2"` or `"1"`, or `"2BAR"` or `"4BAR"`. |
| `pan` | number | The place, from -64 for left to 64 for right. |

Returns: `none`.

Errors: design.genre.colour REFUSED for a name that is not known.

```spl alone
use "genres"
genre("MINE", "")
colour(1, "HARD", 55, 70, 0, 25, 0, "WOB", 45, "4BAR", 0)
colour(3, "OFF", 0, 0, 0, 40, 40, "NONE", 0, "FREE", 10)
```

The song does not change.

See also: [`motion_insert`](lib-genres.md#motion-insert), [`lead`](lib-genres.md#lead).

## rules

```text
rules(hold, anchor, glue, habits)
```

Sets how the band plays together.

Table: Parameters of rules

| Parameter | Type | Description |
| --- | --- | --- |
| `hold` | number | 1 holds chords that change every bar for two bars each, 0 does not. |
| `anchor` | number | 1 moves long notes that are not in the chord onto it, 0 does not. |
| `glue` | number | How hard the band is pressed together, from 0 to 9. |
| `habits` | list | Habits by name: ACID, HARM, HUMAN, LOCK, SQUARE, LEADGTR, LEAN, SPLIT, NOKIT, TREM, ROLLS. The list can be empty. |

Returns: `none`.

Errors: design.genre.flag REFUSED for a habit that is not known.

```spl alone
use "genres"
genre("MINE", "")
rules(1, 0, 5, ["LOCK", "HUMAN"])
```

The song does not change.

See also: [`practice`](lib-genres.md#practice), [`must`](lib-genres.md#must).

## began

```text
began(year, place, source)
```

Says when and where the genre began.

Table: Parameters of began

| Parameter | Type | Description |
| --- | --- | --- |
| `year` | number | The year. A year BC is below 0. |
| `place` | string | The place, or an empty string when nobody agrees on one. |
| `source` | string | Whose date it is: `"stellate"`, `"common"` or `"parent"`. |

Returns: `none`.

Errors: design.genre.origin REFUSED for another source.

```spl alone
use "genres"
genre("MINE", "")
began(1984, "Chicago", "common")
```

The song does not change.

See also: [`placed`](lib-genres.md#placed), [`notes`](lib-euro-sequence.md#notes).

## placed

```text
placed(x, y, how, kin)
```

Puts the genre on the map of the page COMPOSE and names the genres nearest to it.

Table: Parameters of placed

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | number | The place from left to right, 0 to 1. |
| `y` | number | The place from bottom to top, 0 to 1. |
| `how` | string | How the place was found, such as `"map"`. |
| `kin` | list | Names of genres. |

Returns: `none`.

```spl alone
use "genres"
genre("MINE", "")
placed(0.78, 0.74, "map", ["HOUSE", "DEEP HOUSE"])
```

The song does not change.

See also: [`began`](lib-genres.md#began), [`find_sibling_genres`](lib-step-compose.md#find-sibling-genres).

## notes

```text
notes(text)
```

Writes a note about the genre, 400 characters at most.

Table: Parameters of notes

| Parameter | Type | Description |
| --- | --- | --- |
| `text` | string | The text. |

Returns: `none`.

```spl alone
use "genres"
genre("MINE", "")
notes("Keep the bass low and leave beat 4 empty.")
```

The song does not change.

See also: [`tags`](lib-genres.md#tags), [`began`](lib-genres.md#began).

## tags

```text
tags(words)
```

Sets the words by which the genre is found.

Table: Parameters of tags

| Parameter | Type | Description |
| --- | --- | --- |
| `words` | list | Strings, 12 at most. |

Returns: `none`.

```spl alone
use "genres"
genre("MINE", "")
tags(["DARK", "SLOW"])
```

The song does not change.

See also: [`notes`](lib-euro-sequence.md#notes), [`tradition`](lib-genres.md#tradition).

## tempos

```text
tempos(lo, hi)
```

Sets a range of tempos. Each song gets one inside it, by its seed.

Table: Parameters of tempos

| Parameter | Type | Description |
| --- | --- | --- |
| `lo` | number | The slowest, from 40 to 240. |
| `hi` | number | The fastest, from 40 to 240. |

Returns: `none`.

```spl alone
use "genres"
genre("MINE", "")
tempo(122, 0)
tempos(118, 126)
design.genre.make
say song.bpm
```

```result
126
```

See also: [`tempo`](lib-genres.md#tempo).

## variation

```text
variation(t, kind, n, w)
```

Adds a variation of a theme, made by a rule.

Table: Parameters of variation

| Parameter | Type | Description |
| --- | --- | --- |
| `t` | number | The part: 0 bass, 1 keys, 2 lead, 3 drums. |
| `kind` | string | `"UP"` moves the theme up by degrees and `"SHIFT"` makes it later. `"THIN"` keeps every nth beat, `"ORN"` puts a neighbour after every nth note, and `"REV"` turns it round. The drums know `"SHIFT"`, `"THIN"`, `"REV"` and `"FILL"`, which rolls through the last beats. |
| `n` | number | The degrees, the steps, the beats or the notes that the kind counts. |
| `w` | number | How often it plays beside the others, from 0 for never to 9. |

Returns: `none`.

Errors: design.genre.var.add REFUSED: SIX AT MOST. The same text comes for a kind that the part does not know.

```spl alone
use "genres"
genre("MINE", "")
tune("5-4-3---2-1-----")
variation(2, "UP", 2, 3)
variation(3, "FILL", 1, 2)
vary(40)
```

The song does not change.

See also: [`edited`](lib-genres.md#edited), [`vary`](lib-genres.md#vary), [`each`](lib-genres.md#each).

## edited

```text
edited(t, line, w, name)
```

Adds a variation of a theme that you write out.

Table: Parameters of edited

| Parameter | Type | Description |
| --- | --- | --- |
| `t` | number | The part: 0 bass, 1 keys, 2 lead, 3 drums. |
| `line` | string | The theme, a character for each step: 1 to 9 for a degree of the scale, `a`, `b` and `c` for the three below 1, a dot for a rest, and `-` to hold the note before. It lasts one bar or two. For the drums it is the letter of each drum and its steps. |
| `w` | number | How often it plays beside the others, from 0 to 9. |
| `name` | string | The name, 12 characters at most. |

Returns: `none`.

Errors: design.genre.var.add REFUSED: SIX AT MOST.

```spl alone
use "genres"
genre("MINE", "")
edited(2, "5-4-3---2-1-----", 2, "TURN")
edited(3, "Kx...x...x.x.x.x.", 1, "PUSH")
```

The song does not change.

See also: [`variation`](lib-genres.md#variation), [`theme`](lib-genres.md#theme).

## vary

```text
vary(pct)
```

Sets how often a section plays a variation in place of the theme.

Table: Parameters of vary

| Parameter | Type | Description |
| --- | --- | --- |
| `pct` | number | The chance in per cent. It is held between 0 and 100. |

Returns: `none`.

```spl alone
use "genres"
genre("MINE", "")
variation(0, "SHIFT", 2, 1)
vary(25)
```

The song does not change.

See also: [`variation`](lib-genres.md#variation), [`each`](lib-genres.md#each).

## section

```text
section(role, bars, reps, keep, low, mid, top)
```

Adds a section to a form of your own. The first one replaces the plan that `form` chose.

Table: Parameters of section

| Parameter | Type | Description |
| --- | --- | --- |
| `role` | string | The kind of section: INTRO, VERSE, CHORUS, BRIDGE, BUILD, DROP, BREAK, HEAD, SOLO, TAG or OUTRO. |
| `bars` | number | The length in bars, from 0 to 64. With 0 it has the length that `form` gives. |
| `reps` | number | How many times it plays in a row, from 1 to 8. |
| `keep` | number | The chance that the song has it, in per cent. |
| `low` | number | What the bass plays: -1 for any, 0 for the theme, or the number of a variation. |
| `mid` | number | What the keys plays: -1 for any, 0 for the theme, or the number of a variation. |
| `top` | number | What the lead plays: -1 for any, 0 for the theme, or the number of a variation. |

Returns: `none`.

Errors: design.genre.sec.add REFUSED: OPEN A GENRE FIRST, for a kind of section that is not known and after 24 sections.

```spl alone
use "genres"
genre("MINE", "")
section("INTRO", 4, 1, 100, -1, -1, -1)
section("VERSE", 8, 2, 100, 0, 0, 0)
design.genre.make
for sc in song.scenes
  say sc.name
end
```

```result
INTRO
VERSE 1/1
VERSE 1/2
VERSE 2/1
VERSE 2/2
```

See also: [`sectiondrums`](lib-genres.md#sectiondrums), [`sectionplays`](lib-genres.md#sectionplays), [`form`](lib-genres.md#form).

## sectiondrums

```text
sectiondrums(role, bars, reps, keep, low, mid, top, drums)
```

Adds a section and also says what the drums play in it.

Table: Parameters of sectiondrums

| Parameter | Type | Description |
| --- | --- | --- |
| `role` | string | The kind of section: INTRO, VERSE, CHORUS, BRIDGE, BUILD, DROP, BREAK, HEAD, SOLO, TAG or OUTRO. |
| `bars` | number | The length in bars, from 0 to 64. With 0 it has the length that `form` gives. |
| `reps` | number | How many times it plays in a row, from 1 to 8. |
| `keep` | number | The chance that the song has it, in per cent. |
| `low` | number | What the bass plays: -1 for any, 0 for the theme, or the number of a variation. |
| `mid` | number | What the keys plays: -1 for any, 0 for the theme, or the number of a variation. |
| `top` | number | What the lead plays: -1 for any, 0 for the theme, or the number of a variation. |
| `drums` | number | What the drums play: -1 for any, 0 for their bar, or the number of a variation. |

Returns: `none`.

Errors: design.genre.sec.add REFUSED: OPEN A GENRE FIRST, for a kind of section that is not known.

```spl alone
use "genres"
genre("MINE", "")
variation(3, "FILL", 1, 2)
sectiondrums("BUILD", 4, 1, 100, 0, 0, 0, 1)
```

The song does not change.

See also: [`section`](lib-genres.md#section), [`variation`](lib-genres.md#variation).

## each

```text
each(n)
```

Sets how long a part stays with one variation.

Table: Parameters of each

| Parameter | Type | Description |
| --- | --- | --- |
| `n` | number | 1, 2 or 4 bars, or 0 for a whole section. Another number counts as 0. |

Returns: `none`.

```spl alone
use "genres"
genre("MINE", "")
variation(2, "UP", 2, 3)
each(2)
```

The song does not change.

See also: [`variation`](lib-genres.md#variation), [`vary`](lib-genres.md#vary).

## songlength

```text
songlength(lo, hi)
```

Sets the shortest and the longest song.

Table: Parameters of songlength

| Parameter | Type | Description |
| --- | --- | --- |
| `lo` | number | The fewest bars, up to 512, or 0 for any. |
| `hi` | number | The most bars, up to 512, or 0 for any. |

Returns: `none`.

```spl alone
use "genres"
genre("MINE", "")
songlength(32, 64)
design.genre.make
let bars = 0
for s in song.sections
  bars = bars + s.bars
end
say bars
```

```result
60
```

See also: [`form`](lib-genres.md#form), [`must`](lib-genres.md#must).

## must

```text
must(roles)
```

Names the sections that every song has.

Table: Parameters of must

| Parameter | Type | Description |
| --- | --- | --- |
| `roles` | list | Kinds of section, as `section` takes them. |

Returns: `none`.

Errors: design.genre.must REFUSED for a kind that is not known.

```spl alone
use "genres"
genre("MINE", "")
must(["CHORUS", "OUTRO"])
```

The song does not change.

See also: [`section`](lib-genres.md#section), [`norepeat`](lib-genres.md#norepeat).

## norepeat

```text
norepeat()
```

Keeps the same section from coming twice in a row.

Returns: `none`.

```spl alone
use "genres"
genre("MINE", "")
must(["BRIDGE"])
norepeat()
```

The song does not change.

See also: [`must`](lib-genres.md#must), [`section`](lib-genres.md#section).

## energy

```text
energy(curve)
```

Sets how full the song is from its start to its end.

Table: Parameters of energy

| Parameter | Type | Description |
| --- | --- | --- |
| `curve` | string | `"AUTO"`, `"RISE"`, `"FALL"`, `"ARC"`, `"WAVE"` or `"FLAT"`. Any other text counts as `"AUTO"`. |

Returns: `none`.

```spl alone
use "genres"
genre("MINE", "")
energy("RISE")
```

The song does not change.

See also: [`keychange`](lib-genres.md#keychange), [`form`](lib-genres.md#form).

## keychange

```text
keychange(n)
```

Sets the change of key at the peak of the song.

Table: Parameters of keychange

| Parameter | Type | Description |
| --- | --- | --- |
| `n` | number | 1, 2 or 3 moves the song up by that many semitones, -1 never moves it, and 0 moves it now and then. Another number counts as 0. |

Returns: `none`.

```spl alone
use "genres"
genre("MINE", "")
keychange(2)
```

The song does not change.

See also: [`energy`](lib-genres.md#energy), [`key`](lib-genres.md#key).

## rulescode

```text
rulescode(text)
```

Gives the genre rules of its own, written in SPL.

Table: Parameters of rulescode

| Parameter | Type | Description |
| --- | --- | --- |
| `text` | string | A script, with `\n` between its lines, that has any of these functions: `players()`, `sections(form)`, `variation(part, section, bar, now)` and `bar(part, section, bar, steps)`. An empty string removes the rules. |

Returns: `none`.

> **Note:** The rules run when a song is written, so an error in them comes then. The text `use "river-form"` is enough to take the rules of that library.

```spl alone
use "genres"
genre("MINE", "")
rulescode("def sections(form)\n  return slice(form, 0, 2)\nend")
design.genre.make
say len(song.sections)
```

```result
5
```

See also: [`sections`](lib-river-form.md#sections), [`section`](lib-genres.md#section).

## prog

```text
prog(i, name, chords)
```

Writes a chord progression of the genre, with qualities and lengths.

Table: Parameters of prog

| Parameter | Type | Description |
| --- | --- | --- |
| `i` | number | The progression, counted from 0. The first three are for the verse, the chorus and the bridge. The next free number makes a new one, 16 at most. |
| `name` | string | The name. |
| `chords` | string | Numerals with spaces between them. A colon gives a quality and a star a length in beats, as in `"IV V:7*2"`. |

Returns: `none`.

Errors: design.genre.prog.set REFUSED: NUMERALS OF THE MODE, AS `I IV V`. A number too high gives the same text.

```spl alone
use "genres"
genre("MINE", "")
prog(0, "VERSE", "I VI:MIN IV V:7")
prog(3, "TAG", "II:M7*2 V:7*2 I")
design.genre.make
say song.progs[0].chords[3]
```

```result
{deg: "V", q: "7", inv: 0, beats: 4}
```

See also: [`dropprog`](lib-genres.md#dropprog), [`verse`](lib-genres.md#verse), [`sectionplays`](lib-genres.md#sectionplays).

## dropprog

```text
dropprog(i)
```

Removes a progression. Those after it move up by one.

Table: Parameters of dropprog

| Parameter | Type | Description |
| --- | --- | --- |
| `i` | number | The progression, counted from 0. |

Returns: `none`.

Errors: design.genre.prog.remove REFUSED: A GENRE KEEPS ONE AT LEAST. A number that is not there gives the same text.

```spl alone
use "genres"
genre("MINE", "")
prog(3, "TAG", "II:M7 V:7")
dropprog(3)
```

The song does not change.

See also: [`prog`](lib-genres.md#prog).

## theme

```text
theme(chair, i, name, line)
```

Writes one of several themes of a player.

Table: Parameters of theme

| Parameter | Type | Description |
| --- | --- | --- |
| `chair` | string | `"bass"`, `"keys"` or `"lead"`. |
| `i` | number | The theme, counted from 0. The next free number makes a new one, 16 at most. |
| `name` | string | The name. |
| `line` | string | The theme, a character for each step: 1 to 9 for a degree of the scale, `a`, `b` and `c` for the three below 1, a dot for a rest, and `-` to hold the note before. It lasts one bar or two. |

Returns: `none`.

Errors: design.genre.tune.set REFUSED: PICK A THEME, for another player or a number too high.

```spl alone
use "genres"
genre("MINE", "")
theme("bass", 0, "MAIN", "1...5...1...5...")
theme("bass", 1, "CLIMB", "1.2.3.4.5.6.7.8.")
```

The song does not change.

See also: [`themes`](lib-genres.md#themes), [`sectionplays`](lib-genres.md#sectionplays).

## drumbar

```text
drumbar(i, name, lanes)
```

Writes one of several bars of the drummer.

Table: Parameters of drumbar

| Parameter | Type | Description |
| --- | --- | --- |
| `i` | number | The bar, counted from 0. The next free number makes a new one, 16 at most. |
| `name` | string | The name. |
| `lanes` | map | A line for each drum by its letter, as `drums` takes it. |

Returns: `none`.

Errors: design.genre.beat.set REFUSED: PICK A DRUM BAR, for a number too high.

```spl alone
use "genres"
genre("MINE", "")
drumbar(0, "MAIN", {K: four(), S: backbeat()})
drumbar(1, "FILL", {K: four(), S: "....x...x.x.xxxx"})
```

The song does not change.

See also: [`drums`](lib-genres.md#drums), [`sectionplays`](lib-genres.md#sectionplays).

## sectionplays

```text
sectionplays(changes, low, mid, top, kit)
```

Says by name what the last section plays.

Table: Parameters of sectionplays

| Parameter | Type | Description |
| --- | --- | --- |
| `changes` | string | The name of a progression. |
| `low` | string | The name of a theme of the bass. |
| `mid` | string | The name of a theme of the keys. |
| `top` | string | The name of a theme of the lead. |
| `kit` | string | The name of a drum bar. |

Returns: `none`.

Errors: design.genre.sec.parts REFUSED: NAME PARTS THE GENRE HAS, OR ANY.

> **Note:** For each of them an empty string stands for the usual one, and `"ANY"` lets the seed choose.

```spl alone
use "genres"
genre("MINE", "")
theme("bass", 1, "CLIMB", "1.2.3.4.5.6.7.8.")
section("CHORUS", 8, 1, 100, -1, -1, -1)
sectionplays("CHORUS", "CLIMB", "", "ANY", "")
```

The song does not change.

See also: [`section`](lib-genres.md#section), [`prog`](lib-genres.md#prog), [`theme`](lib-genres.md#theme), [`drumbar`](lib-genres.md#drumbar).

## fromsong

```text
fromsong()
```

Opens a new genre made from the song: its sections, chords, themes and drum bars. Use it in place of `genre`.

Returns: `none`.

> **Note:** Write some notes in the song first. From a song with no notes `design.genre.make` writes nothing.

```spl alone
use "genres"
track.select t=2
note.add notes=[{s: 0, n: 60, l: 4, v: 96}, {s: 8, n: 67, l: 4, v: 96}]
fromsong()
tempo(140, 0)
design.genre.make
say song.name
say song.bpm
```

```result
UNTITLED 3
140
```

See also: [`genre`](lib-genres.md#genre), [`design.genre.fromSong`](cmd-design-genre.md#design-genre-fromsong).

## slide_to

```text
slide_to(target, pos)
```

Sets the genre slider target and moves the open song toward it.

Table: Parameters of slide_to

| Parameter | Type | Description |
| --- | --- | --- |
| `target` | string | The target genre name, such as `"JAZZ"`. |
| `pos` | number | The slider position, from 0 to 100. |

Returns: `none`.

```spl alone
use "genres"
band.newSong genre="MINUET"
slide_to("JAZZ", 50)
say song.bpm
```

```result
198
```

See also: [`slide_blend`](lib-genres.md#slide-blend), [`slide_layer`](lib-genres.md#slide-layer), [`band.slider`](cmd-band.md#band-slider).

## slide_blend

```text
slide_blend(target, other, mix, pos)
```

Mixes two genres as the slider target and moves the open song toward that mixture.

Table: Parameters of slide_blend

| Parameter | Type | Description |
| --- | --- | --- |
| `target` | string | The primary target genre, such as `"JAZZ"`. |
| `other` | string | The second genre to mix in, such as `"DASTGAH"`. |
| `mix` | number | How much of the second genre to mix in, from 0 to 100. |
| `pos` | number | The slider position, from 0 to 100. |

Returns: `none`.

```spl alone
use "genres"
band.newSong genre="MINUET"
slide_blend("JAZZ", "DASTGAH", 50, 75)
say song.scale
```

```result
SHUR
```

See also: [`slide_to`](lib-genres.md#slide-to), [`slide_hold`](lib-genres.md#slide-hold), [`band.sliderTarget`](cmd-band.md#band-slidertarget).

## slide_layer

```text
slide_layer(layer, value)
```

Sets and holds one layer of the genre slider independently of the main slider.

Table: Parameters of slide_layer

| Parameter | Type | Description |
| --- | --- | --- |
| `layer` | string | One of `"feel"`, `"drums"`, `"bass"`, `"harmony"`, `"scale"`, `"ornament"`, `"instruments"` or `"formMix"`. |
| `value` | number | The layer position, from 0 to 100. |

Returns: `none`.

```spl alone
use "genres"
band.newSong genre="MINUET"
slide_to("JAZZ", 0)
slide_layer("drums", 80)
```

```result
song.name: was "UNTITLED", now "MINUET 3"
song.key: was 0, now 7
song.scale: was "MINOR", now "MAJOR"
song.sections length: was 1, now 13
and 34 more changes
```

See also: [`slide_hold`](lib-genres.md#slide-hold), [`band.sliderLayer`](cmd-band.md#band-sliderlayer).

## slide_hold

```text
slide_hold(layer, on)
```

Holds a layer of the genre slider at its current position, or releases it back to follow the main slider.

Table: Parameters of slide_hold

| Parameter | Type | Description |
| --- | --- | --- |
| `layer` | string | The layer name to hold or release. |
| `on` | boolean | `true` to hold, `false` to release. |

Returns: `none`.

```spl alone
use "genres"
band.newSong genre="MINUET"
slide_hold("harmony", true)
slide_to("JAZZ", 75)
```

```result
song.name: was "UNTITLED", now "MINUET 3"
song.bpm: was 120, now 209
song.swing: was 50, now 63
song.swingDiv: was 16, now 8
and 38 more changes
```

See also: [`slide_layer`](lib-genres.md#slide-layer), [`band.sliderHold`](cmd-band.md#band-sliderhold).

## slide_reset

```text
slide_reset()
```

Returns the genre slider to 0, releases all held layers and restores the starting song unchanged.

Returns: `none`.

```spl alone
use "genres"
band.newSong genre="MINUET"
slide_to("JAZZ", 50)
slide_reset()
```

```result
song.name: was "UNTITLED", now "MINUET 3"
song.key: was 0, now 7
song.scale: was "MINOR", now "MAJOR"
song.sections length: was 1, now 13
and 34 more changes
```

See also: [`slide_to`](lib-genres.md#slide-to), [`band.sliderReset`](cmd-band.md#band-sliderreset).

## Related topics

- [Genres and the composer](../genres.md)
- [Generative music](../generative.md)
- [SPL, a tour](../spl.md)
