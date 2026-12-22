# The CHORDS page

<!-- reference -->

CHORDS is the page where you write the chord sequences of the song. A sequence is a list of chords, each with its length in beats, and every section of the song plays one. Tracks that follow the chords move their notes to fit.

A song has up to 64 sequences, each with a name. ADD TO SONG gives one to a section of the song. A verse and a chorus can use different sequences.

SEQUENCE, the first view, has the circle of fifths at the left and a table of the chords at the right. VOICES, the second view, shows the notes of each chord and lets you move them.

The circle of fifths puts next to each other the keys that share most of their notes. Major chords are on the outside and their relative minors inside. The key of the song is at the top, at HOME. A short step on the circle sounds smooth, and a long one sounds like a change.

A chord is written as a degree of the key, such as "V", or as a fixed root, such as G. A degree moves with the key. The table shows both the degree and the name.

## Writing a sequence

To write a chord sequence from nothing:

1. Click the new button in the header.
   A sequence of four chords appears.
2. Drag a dot on the circle to another chord to change it.
3. Click a chord on the circle to add it after the chosen one.
4. Set how long each lasts under BEATS in the table.
5. Click LOOP.
   The sequence plays round and round, and changes are heard at once.

## Starting from a known progression

To begin with a sequence from the library:

1. Open SETS in the header.
2. Click a sequence, for example "I V vi IV".
   A copy in the key of the song opens.
3. Change any chord in the table.

## Giving the chorus its own chords

To make a section play another sequence:

1. Choose the sequence in the header, or write a new one.
2. Open ADD TO SONG.
3. Choose the chorus.
   The title of the table now names it.

## Making a track follow the chords

To let the chords move the notes of a track:

1. Find the button of the track under WHO FOLLOWS THE CHORDS.
2. Choose CHORD TONES for an accompaniment, or DEGREE for a melody.
3. Change a chord.
   The track plays different notes, and the notes on its NOTES page stay as you wrote them.

## Changing the key of the song

To move the whole song to another key:

1. Open the KEY menu beside the circle and choose the key.
2. Press PLAY.
   Chords, melodies and bass all move together. Drums do not change.
3. Press Cmd-Z to go back.

## Putting another bass note under a chord

To write a slash chord such as C over E:

1. Find the row of the chord in the table.
2. Choose the note under BASS.
   The name of the chord now shows both.
3. Choose the first, empty line under BASS to remove it.

## Holding a pedal

To hold one bass note under several chords:

1. Click VOICES.
2. Double-click in the bass lane under the first chord.
   The pedal appears there.
3. Drag its right end across the chords it holds under.

## Voicing a chord by hand

To choose which octave each note is in:

1. Click VOICES.
2. Drag a note of the chord up or down.
   It moves to the next tone of the chord, and you hear it.
3. Hold Shift to reach a note outside the chord.
4. Click RESET to return to the automatic voicing.

## Keeping a sequence for other songs

To use a sequence again later:

1. Open SETS and choose KEEP THIS SEQUENCE IN A SET.
2. Type the name of the set.
3. Open SETS in another song and click the sequence.
   It opens in the key of that song.

## The parts of the page

### The header

Place: the top of the page.

The sequence you edit, by name. Click it to choose another. At the right are the buttons for a new sequence, a duplicate, a new name, and delete. A new sequence has four chords, "I IV V I".

Commands: [`chords.pick`](cmd-chord.md#chords-pick), [`prog.new`](cmd-chord.md#prog-new), [`prog.dup`](cmd-chord.md#prog-dup), [`prog.rename`](cmd-chord.md#prog-rename), [`prog.remove`](cmd-chord.md#prog-remove).

### The views

Place: the header.

SEQUENCE shows the circle of fifths and the table of chords. VOICES shows the notes of each chord over a keyboard.

Commands: [`chords.view`](cmd-chord.md#chords-view).

### Loop

Place: the header.

Plays the sequence round and round on a plain keyboard sound, at the tempo of the song. The song does not change. The chord that sounds is lit on the circle and in the table. LOOP again, STOP or Escape ends it.

Commands: [`prog.loop`](cmd-chord.md#prog-loop).

### Sets

Place: the header.

KEEP THIS SEQUENCE IN A SET stores it for every song. The list below has sequences to start from: those of the song's genres, then the general ones, such as "ii V I", 12-BAR BLUES and PACHELBEL, then your own sets. A click adds one to the song in its key. Each of your sets has RENAME and DELETE.

Commands: [`prog.set.add`](cmd-chord.md#prog-set-add), [`prog.set.keep`](cmd-chord.md#prog-set-keep), [`prog.set.remove`](cmd-chord.md#prog-set-remove), [`prog.set.rename`](cmd-chord.md#prog-set-rename), [`prog.library`](cmd-chord.md#prog-library).

### Add to arrangement

Place: the header, ADD TO SONG.

Lists the scenes of the song by name. Choose one and it plays this sequence. TO EVERY SCENE gives it to them all. The title of the table names the scenes that play the sequence now.

Commands: [`prog.toArrange`](cmd-chord.md#prog-toarrange).

### The sequence

Place: the circle of fifths, on the left.

The chords of the sequence are numbered dots joined by arrows. Click a chord on the circle to add it after the chosen one. Drag a dot to change its chord. Drag round its ring, or turn the wheel over it, for its beats. Double-click a dot to remove it. The chords of the key are lit.

Commands: [`chord.select`](cmd-chord.md#chord-select), [`chord.add`](cmd-chord.md#chord-add), [`chord.move`](cmd-chord.md#chord-move).

### Move the song

Place: beside the circle: KEY, the fifths and HOME.

KEY sets the key of the song. The two 5TH buttons move the song a fifth down or up. You can also drag HOME, the tab at the top of the circle, onto another chord. Every chord written as a degree moves too, and so does every note of a pitched track. One undo takes it all back.

Commands: [`song.modulate`](cmd-song.md#song-modulate).

### The scales

Place: beside the circle, under KEY.

MAJOR, MINOR, the modes DORIAN, PHRYGIAN, LYDIAN and MIXOLYDIAN, HARMONIC MIN, PENTA MAJOR, PENTA MINOR, BLUES, HIJAZ, SHUR, HOMAYUN, CHAHARGAH, PELOG and CHROMATIC. The one in use is lit. Click another and every chord and note moves into it, in one undo step.

Commands: [`song.mode`](cmd-song.md#song-mode).

### The circle's operations

Place: under the circle, the ALL row.

Each button changes every chord. SEMITONE and 5TH move them down or up. REL changes each to its relative, such as C to A minor. PAR changes major to minor on the same root. REV reverses the order. ROT moves the first chord to the end. DBL halves every length and HALF doubles it.

Commands: [`prog.semitone`](cmd-chord.md#prog-semitone), [`prog.fifth`](cmd-chord.md#prog-fifth), [`prog.relative`](cmd-chord.md#prog-relative), [`prog.parallel`](cmd-chord.md#prog-parallel), [`prog.reverse`](cmd-chord.md#prog-reverse), [`prog.rotate`](cmd-chord.md#prog-rotate), [`prog.time`](cmd-chord.md#prog-time).

### The chord's moves

Place: under the circle, the row with the chosen chord's number.

SEMITONE and 5TH move the chosen chord down or up. Its voicing moves with it.

Commands: [`chord.semitone`](cmd-chord.md#chord-semitone), [`chord.fifth`](cmd-chord.md#chord-fifth).

### Walk the lattice

Place: the same row: P, L, R and the chords after THEN.

Each adds a chord after the chosen one. P, L and R add a neighbour that keeps two of its three notes. From C, P gives C minor, L gives E minor and R gives A minor. The chords after THEN often follow the chosen one. Click one to add it.

Commands: [`chord.walk`](cmd-chord.md#chord-walk).

### The chord

Place: the table, on the right.

A row a chord. DEGREE is a degree or A FIXED ROOT. QUALITY lists major, minor, sevenths, suspended and others, those of the key first. INV is ROOT POS or 1ST to 3RD INV: which note is lowest. BASS puts another note under the chord. BEATS is the length, 1 to 64, normally 4. Drag a row to move it. + CHORD adds one at the end.

Commands: [`chord.deg`](cmd-chord.md#chord-deg), [`chord.root`](cmd-chord.md#chord-root), [`chord.q`](cmd-chord.md#chord-q), [`chord.inv`](cmd-chord.md#chord-inv), [`chord.bass`](cmd-chord.md#chord-bass), [`chord.beats`](cmd-chord.md#chord-beats), [`chord.dup`](cmd-chord.md#chord-dup), [`chord.remove`](cmd-chord.md#chord-remove), [`chord.close`](cmd-chord.md#chord-close), [`chord.suggest`](cmd-chord.md#chord-suggest).

### Voicing

Place: the table's +B and PEDAL, and VOICES.

+B doubles the root an octave lower. PEDAL holds one bass note under this chord and the ones after it. In VOICES, drag a note of the chord to another place and the chord keeps it. RESET gives the choice back to the program, which moves each note as little as it can.

Commands: [`chord.voicing`](cmd-chord.md#chord-voicing), [`chord.addBass`](cmd-chord.md#chord-addbass), [`chord.pedal`](cmd-chord.md#chord-pedal).

### The voices

Place: the second view.

Each chord is a column as wide as its beats, over a keyboard. Lines join each note to the next chord. Drag a note to another tone of the chord, or with Shift to any note. AUTO marks a chord the program voices and MINE one you moved. In the bass lane, click for ADD BASS, double-click for a PEDAL, and drag its end to hold it longer.

### Who follows

Place: under the table.

A button for each pitched track, lit if the chords move it. Click one to choose OFF, DEGREE, SEMITONE or CHORD TONES. ALL FOLLOW makes every track follow and keeps its sound as it is now. NONE FOLLOW makes each play its notes as written. The line beside them counts the tracks that do not follow.

Commands: [`follow.all`](cmd-transport.md#follow-all), [`follow.none`](cmd-transport.md#follow-none).

### Tuning

Place: MORE, beside WHO FOLLOWS THE CHORDS.

The tuning of the song. It is normally EQUAL. The others are pure intervals, PYTHAGOREAN, MEANTONE, 19 EQUAL, 24 EQUAL, RAST, BAYATI, SHUR, HOMAYUN, CHAHARGAH, SLENDRO and PELOG. LOAD SCALA reads a Scala file: a scale (.scl), or a keyboard map laid over the tuning in use. The keyboard marks the keys that differ from equal temperament.

Commands: [`song.tuning`](cmd-song.md#song-tuning), [`tuning.import`](cmd-track.md#tuning-import), [`tuning.set`](cmd-track.md#tuning-set).

### The chords on arrange

Place: ARRANGE, the chord row under the scenes.

The chords of each section along the song. Click one to edit it in a strip there. The menu at the head of the row chooses the sequence of the chosen section, by name. NEW SEQUENCE FROM HERE copies what it plays into a new sequence for it alone.

Commands: [`scene.prog`](cmd-arrange.md#scene-prog), [`scene.newProg`](cmd-arrange.md#scene-newprog).

### The sequence as a path

Place: the harmony cube, in the GALLERY of CUBE.

Every major and minor chord has a place on the harmony cube, and the sequence is a path through it. WANDER writes four chords from home. With REC on, drag the point: the chords it passes become the sequence. KEEP puts the path in PATHS. A path dropped on the cube becomes the sequence.

Commands: [`prog.wander`](cmd-chord.md#prog-wander), [`prog.record`](cmd-chord.md#prog-record), [`prog.keep`](cmd-chord.md#prog-keep), [`prog.lay`](cmd-chord.md#prog-lay).

### One step around the circle

Place: the small display (LO-RES): CHORDS, FIFTHS.

Shows two neighbouring keys and the notes they share. A step clockwise changes one note of the seven: from C major to G major, F becomes F sharp. The centre returns to the key of the song. The song does not change.

Commands: [`chords.inspect`](cmd-chord.md#chords-inspect).

### From a script

Place: no control: a script (SPL) or the console.

The command prog.chords writes every chord of a sequence at once. The command prog.transpose moves a sequence by steps of the scale. The command prog.path writes a sequence from a list of places on the harmony cube.

Commands: [`prog.chords`](cmd-chord.md#prog-chords), [`prog.transpose`](cmd-chord.md#prog-transpose), [`prog.path`](cmd-chord.md#prog-path).

## Related topics

- [Chords and voices](../chords.md)
- [Tunings and scales](../tunings.md)
- [The timeline](../timeline.md)
- [A sound with three directions](../cubes.md)
- [Counterpoint](../counterpoint.md)
- [Scales](ref-scales.md)
- [Tunings](ref-tunings.md)
- [The ARRANGE page](page-arrange.md)
- [The CUBES page](page-cubes.md)
- [Chord and progression commands](cmd-chord.md)
