# The COMPOSE page

<!-- reference -->

COMPOSE has the band write you a new song in a genre, or mixes a genre into the song you have.

On the left is a list of genres, each with its year, its place, its family, its tempo and its mode. On the right is the genre you picked and what you can do with it.

NEW SONG has the band write a whole song in the genre: its tracks, sounds, parts and mix. It takes the place of the song you have, so save yours first if you want to keep it. The SEED is the number the song is made from: the same genre and the same seed make the same song again, and ANOTHER tries the next seed.

MIX IN keeps your song and pushes it toward the genre by 25, 50, 75 or 100 percent. While the machine plays you hear the change from the next bar; stopped, it starts playing. MIX INs stack, one on another.

UNDO, right on the page, takes back the last NEW SONG or MIX IN. A line at the bottom says in words what changed.

## Get a new song to start from

To do this:

1. Save the song you have, if you want to keep it: NEW SONG replaces it.
2. Find a genre in the list, or type part of its name in the search box.
3. Click the genre to pick it, then press the big NEW SONG button.
4. Not quite right?
   Press ANOTHER to hear the next seed's song.

## Make a song without a singer, or shorter

To do this:

1. Pick a genre.
2. Turn off LEAD (or any member you do not want) above the lyric box.
3. Choose LOOP for the peak alone, or SHORT for 32 bars at most.
4. Press NEW SONG.

## Give the singer your own words

To do this:

1. Pick a genre and type your words in the lyric box, a syllable a note.
2. Press NEW SONG.
   The singer sings your words in place of the style's.

## Push your song toward a genre

To do this:

1. Start your song playing.
2. Pick a genre, then choose 25%, 50%, 75% or 100%.
3. Press MIX IN.
   The change comes in at the next bar.
4. Do not like it?
   Press UNDO: from the next bar it is as it was.

## Find a song you heard before

To do this:

1. Pick the same genre, members, length and lyric, and type the same number in SEED.
2. Press NEW SONG: the same genre and seed make the same song.

## The parts of the page

### Search and any

Place: the top bar, at the right.

Type part of a genre's name, a place, a family or a mode, and the list shows only those that match; the first match is picked. ANY picks a genre at random. Beside the page's name, a count of the genres and families shown.

Commands: [`band.search`](cmd-band.md#band-search), [`band.any`](cmd-band.md#band-any).

### The list

Place: the left of the page.

The genres, a row each: NAME, YEAR, PLACE, FAMILY, BPM and MODE. Click a heading to sort by it, again to sort the other way. By FAMILY, each genre sits under its family, followed by those that came from it; by YEAR, they fall into decades. Click a genre to pick it. Double-click one to make its song and hear it on ARRANGE.

Commands: [`band.sort`](cmd-band.md#band-sort), [`band.pick`](cmd-band.md#band-pick), [`band.play`](cmd-band.md#band-play).

### The genre

Place: the top of the panel on the right.

Pick a genre to see its tempo, key and players. Match the colour beside a guest to the role that brings them in. In River Form, KEYS brings in the choir and LEAD brings in the bells. Switch a role off to hear who leaves space for the others.

### A new song in this genre

Place: the panel on the right, under the genre.

Choose a SEED to repeat a piece or ANOTHER to try the next one. DRUMS, BASS, KEYS and LEAD switch whole roles. A genre can have several players per role, up to eight tracks in all. LOOP plays the peak, SHORT gives you up to 32 bars and FULL plays the whole form. Type lyrics or let the style choose. Save your work before starting a new song.

Commands: [`band.seed`](cmd-band.md#band-seed), [`band.another`](cmd-band.md#band-another), [`band.member`](cmd-band.md#band-member), [`band.length`](cmd-band.md#band-length), [`band.lyric`](cmd-band.md#band-lyric), [`band.newSong`](cmd-band.md#band-newsong).

### Scores

Place: the panel on the right, for a study or a score game.

A study plays a printed score, so ANOTHER TAKE changes only the touch, tempo and room. A score for two hands has LEFT ALONE and RIGHT ALONE: hear each hand by itself. A genre with a historical dice game has 1793 DICE GAME. Turn it on, ROLL THE DICE, then KEEP A or KEEP B to hold one half while the dice choose the other. Turn it off to hear the band again.

Commands: [`band.hand`](cmd-band.md#band-hand), [`band.dice`](cmd-band.md#band-dice), [`band.hold`](cmd-band.md#band-hold).

### Mix it into this song

Place: the panel on the right, the middle.

25%, 50%, 75% and 100% set how far MIX IN pushes your song toward the genre; at 100% the genre plays it. The big button below does it.

Commands: [`band.mixAmount`](cmd-band.md#band-mixamount), [`band.mixIn`](cmd-band.md#band-mixin).

### Undo and arrange

Place: the bottom of the panel on the right.

UNDO takes back the last NEW SONG or MIX IN, and names it on the button. OPEN IN ARRANGE shows the song on ARRANGE. Under them, a line or three says what the last step did: the tempo, the key, the tracks, the sounds and parts it changed.

Commands: [`band.undo`](cmd-band.md#band-undo), [`band.toArrange`](cmd-band.md#band-toarrange).
