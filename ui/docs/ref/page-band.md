# The COMPOSE page

<!-- reference -->

COMPOSE writes a new song in a genre, or moves the song you have toward one. The page has a list of 523 genres on the left. On the right is the genre you choose, with the settings of the song.

NEW SONG writes a complete song: the tracks, the sounds, the parts, the arrangement and the mix. It replaces the song you have, so save that one first. MIX IN keeps your song and changes it by a part of the way.

The program makes the song from the genre and a number, the SEED. The same genre, seed, players, length and words always give the same song. ANOTHER takes the next seed.

A new song starts to play at once. MIX IN is heard from the next bar, and starts playback when the song is stopped. You can mix in several genres, one after the other. The box at the bottom right says what changed.

A few genres are studies of printed scores. Their panel has other controls, because the notes of the score do not change.

## Writing a song in a genre

To start from a complete song:

1. Save the song you have.
2. Type a genre in the search field, such as FADO.
   The list shows the genres that match.
3. Click the genre.
   Its tempo, key and players show on the right.
4. Click NEW SONG.
   The song replaces yours and plays from the start.
5. Click ANOTHER for a different song in the same genre.
6. Click ARRANGE to see its sections.

## Leaving out a player

To write a song without a singer, or without drums:

1. Choose a genre.
2. Click LEAD or DRUMS above the field for the words.
   The button goes grey.
3. Click LOOP or SHORT for a shorter song.
4. Click NEW SONG.
   The song has no track for that role.

## Giving the singer your words

To set a text in a genre:

1. Choose a genre with a voice among its players.
2. Type the words in the field over NEW SONG.
3. Click NEW SONG.
   The voice sings one syllable to a note.

## Moving your song toward a genre

To give a song some of the character of a genre:

1. Start playback.
2. Choose the genre in the list.
3. Click 25%.
4. Click MIX IN.
   The change comes at the next bar, and the box says what is different.
5. Click MIX IN again to go further.
6. Click Undo in the top bar to go back one step.

## Getting the same song again

To repeat a song from its number:

1. Choose the same genre.
2. Set the same players, length and words.
3. Type the number in SEED.
4. Click NEW SONG.
   The song is the same as before.

## Rolling a waltz with dice

To make a waltz by the rules of the dice game:

1. Choose WALTZ in the list.
2. Click 1793 DICE GAME.
   The controls of the band give way to those of the game.
3. Click ROLL THE DICE.
   A waltz plays.
4. Click KEEP A to hold the first half.
5. Click ANOTHER.
   Only the second half changes.

## The parts of the page

### Search and any

Place: The top of the page.

The field finds a genre by a part of its name, or by place, family, metre, scale, instrument or score. The count beside it shows how many genres match. ANY chooses a genre at random. ARRANGE opens that page to show the song.

Commands: [`band.search`](cmd-band.md#band-search), [`band.any`](cmd-band.md#band-any).

### The list

Place: The left of the page.

One row for each genre, with its NAME, YEAR, PLACE, FAMILY, BPM and MODE. Click a heading to sort by it, and again to reverse the order. FAMILY groups the genres by family, and YEAR by decade. Click a row to choose the genre. Double-click it to write a song and open ARRANGE.

Commands: [`band.sort`](cmd-band.md#band-sort), [`band.pick`](cmd-band.md#band-pick), [`band.play`](cmd-band.md#band-play).

### The genre

Place: The top of the panel on the right.

The panel has the name of the genre, its family, year and place, and its tempo and key. PLAYERS lists the instruments. The colour of each shows its role: DRUMS, BASS, KEYS or LEAD. A role can have more than one player, up to eight in all.

### A new song in this genre

Place: The panel on the right, under the players.

SEED is 1 to 9999, 1 by default. ANOTHER writes the song of the next seed at once. DRUMS, BASS, KEYS and LEAD leave a role in or out, with one at least. LOOP writes only the peak, SHORT at most 32 bars, and FULL, the default, the whole form. The field takes words for the singer. The large button writes the song.

Commands: [`band.seed`](cmd-band.md#band-seed), [`band.another`](cmd-band.md#band-another), [`band.member`](cmd-band.md#band-member), [`band.length`](cmd-band.md#band-length), [`band.lyric`](cmd-band.md#band-lyric), [`band.newSong`](cmd-band.md#band-newsong).

### Scores

Place: The panel on the right, for a study such as MAZURKA.

PLAY plays the printed score. ANOTHER TAKE changes the touch, the tempo and the room, and not the notes. LEFT ALONE and RIGHT ALONE open one hand as a song to edit. A genre related to a study has a button with its name.

Commands: [`band.hand`](cmd-band.md#band-hand).

### 1793 dice game

Place: The panel on the right, for WALTZ.

Replaces the band with a keyboard waltz put together by dice, from an edition of 1793. ROLL THE DICE plays the waltz of the SEED, and ANOTHER that of the next one. KEEP A and KEEP B hold that half for the next roll. Click 1793 DICE GAME again to return to the band.

Commands: [`band.dice`](cmd-band.md#band-dice), [`band.hold`](cmd-band.md#band-hold).

### Mix it into this song

Place: The bottom of the panel on the right.

25%, 50%, the default, 75% and 100% set how far the song moves toward the genre. The large button does it. The box under it says what changed: the tempo, the key, the tracks, the sounds and the parts.

Commands: [`band.mixAmount`](cmd-band.md#band-mixamount), [`band.mixIn`](cmd-band.md#band-mixin).

### Undo and arrange

Place: The top bar, and the top of the page.

The Undo button of the top bar brings back the song as it was before NEW SONG or MIX IN. On the small screen COMPOSE has an UNDO button of its own. ARRANGE shows the sections of the song.

Commands: [`band.undo`](cmd-band.md#band-undo), [`band.toArrange`](cmd-band.md#band-toarrange).

## Related topics

- [Genres and the composer](../genres.md)
- [Taking scores apart](../scores.md)
- [Songs and files](../files.md)
