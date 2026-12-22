# The CHORDS page

<!-- reference -->

A song has as many chord sequences as you like. Each scene plays one of them; a scene that has not chosen one plays the first. The tracks that follow the chords move their notes to fit whatever chord is playing.,A chord is written as a degree of the song's key (I, IV, V ...) with a quality (major, minor, a seventh ...), so a sequence moves with the key. A chord can instead have a fixed ROOT that stays put when the key changes.,The page shows one sequence. SEQUENCE draws it on the circle of fifths, with every scale beside it and its operations under it, and lists it in a table you edit in place. VOICES shows each chord's notes. LOOP plays it round and round.

## Write a sequence

To do this:

1. Click the new sequence button in the header: it starts as I IV V I.
2. Click a chord on the circle to add it after the one chosen.
3. Drag round a dot's ring for how long it lasts.
4. Press LOOP to hear it round and round.

## Start from a known progression

To do this:

1. Open SETS in the header.
2. Click a sequence: a new one in the song's key.
3. Change any chord you like.

## Give the chorus its own chords

To do this:

1. Open ADD TO SONG in the header.
2. Choose the chorus's scene.

## Put a slash chord in

To do this:

1. Find the chord's row in the table.
2. Choose a note under BASS.
3. Choose the first, empty choice under BASS to take it away again.

## Try another tuning

To do this:

1. Click MORE on WHO FOLLOWS THE CHORDS, and open the TUNING list.
2. Choose one, and play the keyboard to hear it.
3. Or click LOAD SCALA to load a Scala file.

## Hold a pedal under a few chords

To do this:

1. Open VOICES.
2. Double-click the bass lane under the first chord.
3. Drag the pedal's right edge across the chords it holds under.

## Keep a sequence for other songs

To do this:

1. Open SETS in the header.
2. Choose KEEP IN A SET and name the set.
3. In any song, open SETS and choose it by name.

## Areas and controls

### THE VIEWS

the header.

SEQUENCE shows the circle of fifths with the sequence drawn on it, and a table of its chords beside it. VOICES shows each chord's notes over a keyboard: drag a note to voice the chord.

See also: [`chords.view`](cmd-chord.md#chords-view).

### LOOP

the header, the green button.

LOOP plays the sequence round and round on a plain keys sound, at the song's tempo, with no scene needed. The song does not change. The chord sounding is lit on the circle and in the table. STOP, Escape, another page or LOOP again ends it.

See also: [`prog.loop`](cmd-chord.md#prog-loop).

### THE CIRCLE'S OPERATIONS

under the circle, the ALL row.

Move the whole sequence a semitone or a fifth down or up, turn each chord to its relative (REL) or its parallel (PAR), reverse it (REV), rotate it (ROT: the first chord goes to the end), or play it in double (DBL) or half time. Each is one undo step. A script can also move it a scale step, or write every chord at once.

See also: [`prog.semitone`](cmd-chord.md#prog-semitone), [`prog.fifth`](cmd-chord.md#prog-fifth), [`prog.relative`](cmd-chord.md#prog-relative), [`prog.parallel`](cmd-chord.md#prog-parallel), [`prog.reverse`](cmd-chord.md#prog-reverse), [`prog.rotate`](cmd-chord.md#prog-rotate), [`prog.time`](cmd-chord.md#prog-time), [`prog.chords`](cmd-chord.md#prog-chords).

### THE CHORD'S MOVES

under the circle, the row with the chosen chord's number.

Move the chord chosen a semitone or a fifth down or up, in place. Its voicing moves with it.

See also: [`chord.semitone`](cmd-chord.md#chord-semitone), [`chord.fifth`](cmd-chord.md#chord-fifth).

### VOICING

VOICES, and the table.

Drag a note of a chord to another chord tone or octave: the chord keeps it, as an inversion where it is one, else as its own voicing. RESET VOICING goes back to the voice leading. ADD BASS doubles the root below. A PEDAL holds a bass note under this chord and the ones after it.

See also: [`chord.voicing`](cmd-chord.md#chord-voicing), [`chord.addBass`](cmd-chord.md#chord-addbass), [`chord.pedal`](cmd-chord.md#chord-pedal).

### WHO FOLLOWS

under the table.

Each pitched track and how it follows the chords: amber if the chords move it, click it to choose how. ALL FOLLOW makes every track follow, sounding as it does now. NONE FOLLOW makes each play its notes as written. It says how many do not follow.

See also: [`follow.all`](cmd-transport.md#follow-all), [`follow.none`](cmd-transport.md#follow-none).

### THE SCALES

beside the circle.

Every scale and mode the song can be in, all shown, the one it is in lit. Click another and every chord and note moves into it, in one undo step. The circle lights the new key's chords.

See also: [`song.mode`](cmd-song.md#song-mode).

### ADD TO ARRANGEMENT

the header, ADD TO SONG.

Give the sequence to a scene of the song by name, or to every scene. Each scene says what it plays now. The table's title names the scenes that play this sequence.

See also: [`prog.toArrange`](cmd-chord.md#prog-toarrange).

### SETS

the header.

KEEP THIS SEQUENCE IN A SET keeps it in a set of yours, for every song. Under it, sequences to start from: the song's own genres', then the general library, then your sets, each with RENAME and DELETE. Click a sequence to add it to the song, in its key.

See also: [`prog.set.add`](cmd-chord.md#prog-set-add), [`prog.set.keep`](cmd-chord.md#prog-set-keep), [`prog.set.remove`](cmd-chord.md#prog-set-remove), [`prog.set.rename`](cmd-chord.md#prog-set-rename), [`prog.library`](cmd-chord.md#prog-library).

### ONE STEP AROUND THE CIRCLE

LO-RES CHORDS, FIFTHS.

How far can you travel by changing one note? Open FIFTHS. Move one place clockwise and look for the six notes the two major scales share. In C major, the move to G replaces F with F sharp. Move another place and find the new note. Click the centre to come home. Your song stays in its original key. Choose VOICES to return to the keyboard.

See also: [`chords.inspect`](cmd-chord.md#chords-inspect).

### THE HEADER

the top of the page.

The sequence you are editing, by name: click to choose another. LOOP, SETS and ADD TO SONG come next. On the right: a new sequence, duplicate, rename and delete it.

See also: [`chords.pick`](cmd-chord.md#chords-pick), [`prog.new`](cmd-chord.md#prog-new), [`prog.dup`](cmd-chord.md#prog-dup), [`prog.rename`](cmd-chord.md#prog-rename), [`prog.remove`](cmd-chord.md#prog-remove).

### TUNING

WHO FOLLOWS' MORE.

The song's tuning: equal temperament, or just, meantone, maqam, gamelan and others. SCL imports a Scala file: a scale, or a keyboard map laid over the tuning already there. The keyboard at the foot of the screen marks keys that sound sharp or flat of equal temperament.

See also: [`song.tuning`](cmd-song.md#song-tuning), [`tuning.import`](cmd-track.md#tuning-import), [`tuning.set`](cmd-track.md#tuning-set).

### THE SEQUENCE

the circle of fifths, on the left.

Major chords round the outside, their relative minors inside, home at the top, the key's chords lit. Your chords are numbered dots joined by arrows. Click a chord to add it after the one chosen. Drag a dot to change its chord. Drag round its ring, or wheel on it, for its beats. Double-click a dot to take it out.

See also: [`chord.select`](cmd-chord.md#chord-select), [`chord.add`](cmd-chord.md#chord-add), [`chord.move`](cmd-chord.md#chord-move).

### THE CHORD

the table, on the right.

A row a chord: its number, its name, DEGREE (or a fixed root), QUALITY, INV, BASS (a slash note), +B (the root doubled below), PEDAL (a bass note held on) and BEATS. Each cell changes in place and the chord plays. Drag a row to move it. + CHORD adds one at the end.

See also: [`chord.deg`](cmd-chord.md#chord-deg), [`chord.root`](cmd-chord.md#chord-root), [`chord.q`](cmd-chord.md#chord-q), [`chord.inv`](cmd-chord.md#chord-inv), [`chord.bass`](cmd-chord.md#chord-bass), [`chord.beats`](cmd-chord.md#chord-beats), [`chord.dup`](cmd-chord.md#chord-dup), [`chord.remove`](cmd-chord.md#chord-remove).

### WALK THE LATTICE

under the circle: P, L, R and the chords after THEN.

P, L and R add, after the chord chosen, its neighbour that keeps two notes: the parallel (C to C minor), the leading tone (C to E minor) and the relative (C to A minor). The chords beside them often come next: click one to add it. A script reads a sequence as a path of places and writes one back.

See also: [`chord.walk`](cmd-chord.md#chord-walk), [`prog.path`](cmd-chord.md#prog-path).

### THE SEQUENCE AS A PATH

the harmony cube, on CUBE's GALLERY and in the rooms.

Every major and minor chord has a place on the harmony cube. The sequence is a path through it. WANDER writes four chords walked from home. REC, then drag the point: the chords it passes are the sequence. KEEP puts it in the PATHS library. A library path dropped on the cube becomes the sequence. A script reads and writes a sequence as places.

See also: [`prog.wander`](cmd-chord.md#prog-wander), [`prog.record`](cmd-chord.md#prog-record), [`prog.keep`](cmd-chord.md#prog-keep), [`prog.lay`](cmd-chord.md#prog-lay).

### MOVE THE SONG

beside the circle: KEY, the fifths and HOME.

Drag HOME, the tab at the top of the circle, onto another chord and the song moves there (onto the other ring: the other mode). KEY picks the key, the two 5TH buttons move it a fifth. Every chord written as a degree and every note of a pitched track goes with it. One undo takes it all back.

See also: [`song.modulate`](cmd-song.md#song-modulate).

### THE VOICES

VOICES.

Each chord a column as wide as its beats, its notes as bars over a keyboard. Lines join each voice to where it goes next. Drag a note to another chord tone, Shift for any note. AUTO chords follow the voice leading, MINE keep yours: RESET takes it back. Under the roll, the bass lane: click for ADD BASS, double-click for a PEDAL, drag its end to hold it longer.

### THE CHORDS ON ARRANGE

ARRANGE, the chord row under the scenes.

Each section's chords along the song. Click a chord to edit it there. The menu at the head of the row, or a section's own menu, chooses the sequence the chosen section's scene plays, by name. NEW SEQUENCE FROM HERE copies what it plays into a new sequence for it alone and opens it here.

See also: [`scene.prog`](cmd-arrange.md#scene-prog), [`scene.newProg`](cmd-arrange.md#scene-newprog).
