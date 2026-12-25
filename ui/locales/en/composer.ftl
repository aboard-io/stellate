### Composer
###
### In these messages:
### note  a musical note, never a remark
### bar  a bar of music, a measure
### key  the key of the music, or a key of a piano keyboard: the message or its comment says which
### scale  a musical scale
### part  a part of the song, such as a verse
### track  one instrument of the song and its notes
### voice  one of the sounds a sound is made of, or a singer: the message or its comment says which
### pad  one key of a drum machine
### take  one recording of the same thing
### rest  a silence, where it is about notes
### A comment above a message says where it stands on the page, where the words alone do not.

## Compose

# A bar of music, a measure.
compose-32-bars = 32 bars
compose-a-bar-of-its-drums = A bar of its drums
compose-a-kick-on-every-beat = a kick on every beat
compose-a-kick-that-moves = a kick that moves around
compose-a-late-kick = a late kick
compose-a-new-song = A new song
compose-a-snare-on-two-and-four = a snare on two and four
compose-add-a-copy = Add a copy
compose-another-one = Another one
# Written again, another way. Nothing is recorded.
compose-another-take = Another take
# The name of a part of the song and its length in bars.
compose-bars = { $count ->
        [one] { $name }, one bar
       *[other] { $name }, { $count } bars
    }
compose-bass = Bass
# The drum pattern of a style of music.
compose-beat = Beat
compose-beats-a-minute = { $bpm } beats a minute
compose-beats-a-minute-between = { $from } to { $to } beats a minute
compose-begin-from = Begin from
compose-change-the-dials-then-keep-it = Change the dials, then keep it under a name.
compose-changed-since-you-kept-it = Changed since you kept it.
compose-choose-a-genre-to-begin = Choose a genre to begin.
compose-chords = Chords
# Kinds of chord.
compose-chords-bluesy = Bluesy
# $chords is a kind of chord, $moves the chords one after the other, as Roman numerals.
compose-chords-in-scale = { $count ->
    [0] { $chords } in { $scale }
   *[other] { $chords } in { $scale }: { $moves }
    }
compose-chords-jazz = Jazz
compose-chords-ninths = Ninths
compose-chords-plain = Plain
compose-chords-sevenths = Sevenths
compose-claps-on-two-and-four = claps on two and four
compose-clear = Clear
compose-copy-is = Copy { $value } is
compose-drum-bell = Bell
compose-drum-clap = Clap
compose-drum-hat = Hat
compose-drum-hits = Drum hits
compose-drum-kick = Kick
compose-drum-open-hat = Open hat
compose-drum-rim = Rim
compose-drum-snare = Snare
compose-drum-tom = Tom
compose-drums = Drums
compose-energy = Energy
compose-energy-as-it-goes = As it goes
compose-energy-falls = Falls
compose-energy-level = Level
compose-energy-rises = Rises
compose-energy-up-and-down = Up and down
compose-energy-waves = Waves
compose-every-dial = Every dial
compose-family = Family
compose-few-hats = few hats
compose-find-a-genre = Find a genre
# $form says how a song is built. $bars is how long each of its parts is.
compose-form-in-parts = { $bars ->
    [one] { $form }, in { $bars }-bar parts
   *[other] { $form }, in { $bars }-bar parts
    }
# Head here means the opening tune in a jazz performance.
compose-forms-a-tune-solos-then-the-tune = a tune, solos, then the tune
compose-forms-builds-and-drops = builds and drops
compose-forms-one-long-rise = one long rise
# Rounds of twelve bars, the form of a blues.
compose-forms-twelve-bar-rounds = twelve-bar rounds
compose-forms-verses-and-choruses = verses and choruses
compose-forms-verses-that-fall-away-to-echoes = verses that fall away to echoes
compose-from-a-genre = From a genre
compose-from-an-idea = From an idea
compose-genres = Genres
compose-group-the-band = The band
compose-group-the-bass = The bass
compose-group-the-chords = The chords
compose-group-the-drums = The drums
compose-group-the-mix = The mix
compose-group-the-tune = The tune
compose-group-time = Time
compose-grow-again = Again
compose-grow-answer = Answer
compose-grow-backwards = Backwards
compose-grow-higher = Higher
compose-grow-lower = Lower
compose-grow-upside-down = Upside down
compose-grow-varied = Varied
compose-grown = Grown
compose-grown-into-a-line = Grown into a line
compose-hear = Hear
compose-hear-this = Hear { $name }
compose-high = High
# Drum hits in one bar.
compose-hits-a-bar = { $count ->
    [one] { $count } a bar
   *[other] { $count } a bar
    }
compose-how-high = How high
compose-how-it-is-played = How it is played
compose-how-long = How long
compose-how-this-copy-goes = How this copy goes
compose-is-kept-under-yours = { $name } is kept under Yours
compose-is-open-undo-brings-the-last = { $value } is open. Undo brings the last song back
compose-is-removed = { $name } is removed
compose-it-has-nothing-to-put-there = It has nothing to put there
compose-its-name = Its name
compose-its-own-form = its own form
# A musical scale, such as major.
compose-its-own-scale = its own scale
# A part of the song, such as a verse.
compose-its-parts = Its parts
# A part of the song, such as a verse. $parts is a list of them.
compose-its-parts-list = Its parts: { $parts }
compose-keep-it = Keep it
compose-length = Length
# A line about a style of music, made into a sentence.
compose-line = { $words }.
compose-low = Low
compose-middle = Middle
compose-mode-a-five-note-major-scale = a five-note major scale
compose-mode-chahargah = chahargah
compose-mode-dorian-a-minor-key-with-a = dorian, a minor key with a brighter sixth
compose-mode-harmonic-minor = harmonic minor
compose-mode-hijaz = hijaz
compose-mode-homayun = homayun
compose-mode-lydian-a-floating-major-key = lydian, a floating major key
compose-mode-major = major
compose-mode-minor = minor
compose-mode-mixolydian-a-bluesy-major-key = mixolydian, a bluesy major key
compose-mode-pelog = pelog
compose-mode-phrygian-a-dark-minor-key = phrygian, a dark minor key
compose-mode-shur = shur
compose-more-of-the-genre = More of the genre
compose-no-drums = No drums.
compose-no-kick = no kick
compose-nothing-by-that-name = Nothing by that name.
# A bar of music, a measure.
compose-one-bar = One bar
# A part of the song, such as a verse.
compose-one-part = One part
compose-one-part-of-this-song = One part of this song
compose-one-sound-of-this-song = One sound of this song
compose-open-as-the-song = Open as the song
# A part of the song, such as a verse.
compose-part = Part
compose-plain-chords = plain chords
compose-playing = Playing
compose-plays-it-in = { $track } plays it in { $part }
compose-press-again-to-remove-it-for = Press again to remove it for good
compose-press-to-put-a-note-down = Press to put a note down, and drag to the right to hold it. Press a
    note to take it away.
compose-put-it-in = Put it in
compose-quick-hats = quick hats
compose-remove-it = Remove it
compose-remove-this-genre = Remove this genre
compose-rewritten = { $name } is written again. Undo brings it back
compose-rich-bluesy-seventh-chords = Bluesy seventh chords
compose-rich-four-note-seventh-chords = Four-note seventh chords
compose-rich-jazz-chords-full-of-extra-notes = Jazz chords, full of extra notes
compose-rich-lush-ninth-chords = Lush ninth chords
compose-rich-plain-three-note-chords = Plain three-note chords
# A musical scale, such as major.
compose-scale = Scale
# How a song is built from its parts.
compose-shape = Shape
compose-sound = Sound
compose-speed = Speed
compose-steady-hats = steady hats
compose-step = { $value }, step { $index }
compose-stop = Stop
compose-stop-hearing = Stop { $name }
# The notes are evenly spaced, not swung.
compose-straight = straight
compose-style-bass = { $style } bass
compose-style-chords = { $style } chords
compose-style-tune = { $style } tune
# Every second note comes a little late.
compose-swung = swung
compose-take-it-from = Take it from { $name }
compose-that-could-not-be-written = That could not be written
compose-that-genre-is-not-here = That genre is not here
compose-the-copies-in-order = The copies, in order
compose-the-genre = The genre
compose-the-idea = The idea
compose-the-idea-steps-across-notes-of = The idea: steps across, notes of the scale up
compose-the-line = the line
compose-the-one-shown-here-your-song = The one shown here. Your song can be brought back with Undo.
compose-the-song-it-writes = The song it writes
compose-there-is-a-genre-by-that = There is a genre by that name already
compose-this-genre-has-nothing-to-put = This genre has nothing to put there
compose-this-genre-sets-none-turn-on = This genre sets none. Turn on every dial to add some.
compose-this-one-is-yours = This one is yours.
compose-this-sound-plays-no-tune-here = This sound plays no tune here
compose-tune = Tune
# A bar of music, a measure.
compose-two-bars = Two bars
compose-what-to-do-with-it = What to do with it
compose-who-plays = Who plays
compose-whole-song = Whole song
compose-write-a-song = Write a song
compose-write-it = Write it
compose-write-the-part-again = Write the part again
compose-write-the-sound-again = Write the sound again
compose-writing = Writing…
compose-your-own-genre = Your own genre

## First

first-a-beat-is-a-steady-pulse = A beat is a steady pulse. A bar groups { $value } beats. Read left to
    right. Each & is halfway to the next beat. Tap at least two more places for your note. An empty
    space is a rest.
first-a-chord-is-a-group-of = A chord is a group of notes heard together. A triad has three. Start on
    any letter in C D E F G A B and take every other letter, wrapping around. That’s how we built the
    choices below. If it shares a letter with your first melody note, listen for how the two fit.
first-a-clear-hummable-tune-with-light = A clear, hummable tune with light hand percussion.
first-a-court-dance-with-a-strong = A court dance with a strong first step and two lighter steps.
first-a-gap-in-the-tune-lets = A gap in the tune lets you hear the chord on its own. Try another chord.
first-a-melody-is-the-line-you = A melody is the line you could sing back. Each column is a moment in
    time. Tap a higher or lower row in the same column to move a note. These seven letters belong to C
    major. Try a neighbour, then a leap. Which feels more like you?
first-a-new-colour-at-the-end = A new colour at the end
first-a-note-has-a-pitch-how = A note has a pitch (how high or low) and a length (how long it lasts).
    Tap a letter to hear it on the { $value }. Try another until you like it.
first-a-pattern-is-a-bit-of = A pattern is a bit of music for one instrument. Your patterns play
    together for { $bars } bars to make section A. Copy your first section, A, to B. Give B a different
    melody ending. The other players keep going so we can hear what changed.
first-a-relaxed-groove-with-a-singing = A relaxed groove with a singing top line.
first-a-steady-pulse-with-room-for = A steady pulse with room for a bouncing bass.
# A louder note.
first-accent = Accent
first-accent-a-melody-note = Accent a melody note
first-acoustic-folk = Acoustic folk
first-add-a-pulse-of-your-own = Add a pulse of your own
first-back = Back
first-bass = Bass
first-bass-in-a-gap = Your bass begins on { $note } in a gap in the melody. Compare with and without bass.
first-bass-under = Your bass begins on { $note } under { $tune } in the melody. Compare with and without bass.
first-beat = { $half ->
        [yes] { $label } { $note } on the & after { $beat }
       *[other] { $label } { $note } on beat { $beat }
    }
# Stands before the numbers of the beats: 1 & 2 &.
first-beat-row = Beat
first-bring-a-back = Bring A back
first-change-at-least-one-note-in = Change at least one note in B and keep a melody.
first-change-the-harmony = Change the harmony
first-choose-a-different-chord-for-the = Choose a different chord for the last beat.
first-choose-a-note = Choose a note.
first-choose-one-chord-for-the-opening = Choose one chord for the opening.
first-chord-and-tune = { $shared ->
    [yes] The { $chord } chord shares { $note } with your tune. Try Without chords.
   *[no] The { $chord } chord leaves { $note } outside the chord. Can you hear the tension? Try Without chords.
    }
first-continue-step = Continue step { $value } →
first-copy-a-again = Copy A again
first-copy-a-to-b = Copy A to B
first-count-one-two-three-choose-a = Count ONE, two, three. Choose a note to lean on. Can you feel the
    first step without any drums?
first-decide-how-to-end = Decide how to end
first-end-on-b = End on B
first-explore-this-idea-on-ableton = Explore this idea on Ableton
first-find-the-beat = Find the beat
first-give-it-a-groove = Give it a groove
first-hear = Hear
first-hear-order = Hear { $order }
first-house = House
first-keep-the-melody-pick-a-different = Keep the melody. Pick a different chord for the last beat. A
    small m means minor. The middle note sits a little closer to the bottom note than in a major chord.
    Listen with and without chords. What changed about the same melody?
first-listen-for-the-change-between-a = Listen for the change between A and B. Try a smaller change or a
    bigger one.
first-listen-from-the-bottom-up = Listen from the bottom up
first-listen-to-a-followed-by-b = Listen to A followed by B. Try bringing A back. Does it feel like
    coming home, or do you prefer to leave the question open? Name your piece, then open it in Notes to
    keep writing.
first-make-a-melody = Make a melody
first-meter = { $tempo } { -bpm } · { $meter }
first-minuet = Minuet
first-my-song = My song
# The name of a new song.
first-my-song-in = My { $style } song
first-next = Next →
first-no-preview = Preview unavailable. Your choices are saved.
first-now-we-need-chords = Now we need chords
# One musical note.
first-one-note = One note
first-one-pitch-different-timing = One pitch, different timing
first-open-in-notes = Open in Notes
first-opening-chord = Opening chord · { $value }
first-pitch-and-rhythm-together = Pitch and rhythm together
first-place-at-least-one-hit-leave = Place at least one hit. Leave space to hear your bass.
first-place-at-least-two-bass-notes = Place at least two bass notes. Compare with and without bass.
# Stands before a row of squares, one for each time the note plays.
first-play = Play
first-position = { $name } position { $index }
first-put-a-chord-under-the-melody = Put a chord under the melody
# The squares that play the same note again.
first-repeat = Repeat
# The note a chord is built on.
first-root = Root
first-shape-the-dance = Shape the dance
first-song-name = Song name
first-soul = Soul
first-start = Start →
first-start-fresh = Start fresh
first-start-with-a-single-note-you = Start with a single note. You write every note. The style sets the
    instruments and speed in beats per minute ({ -bpm }). Each style keeps a separate draft in this browser.
first-step-of = Step { $index } of { $count }
first-stop = Stop
first-style-line = { $name } · { $bpm } { -bpm } · { $beats }/4
first-styles = ‹ Styles
first-take-back = Take back
first-tap-a-note-to-make-it = Tap a note to make it stronger.
first-tap-the-low-drum-where-you = Tap the low drum where you would stamp a foot. Add a lighter sound
    where you would clap.
first-the-bass-is-the-low-line = The bass is the low line. It can anchor a chord or move against the
    melody. Try the root, the letter that names the chord. Then put another low note where the melody
    rests or changes direction.
first-the-draft-is-not-kept = This draft can only stay open for this session.
first-the-editor-opens-a-new-song = The editor opens a new song. Undo brings your previous song back.
first-try-humming-your-line-without-pressing = Try humming your line without pressing Hear. Which note
    do you remember best?
first-try-the-numbered-beats-for-a = Try the numbered beats for a regular kick. Put a hat between two
    kicks and notice the lift.
first-try-the-snare-on-beats-two = Try the snare on beats two and four. Let the kick answer a gap in the
    bass.
first-tune = Tune
first-turn-a-loop-into-sections = Turn a loop into sections
first-use-at-least-three-spaces-tap = Use at least three spaces. Tap again to erase.
first-use-three-notes-and-at-least = Use three notes and at least two different pitches.
first-what-does-the-bass-do = What does the bass do?
first-without = Without { $mute }
first-write-an-answer = Write an answer
first-write-my-first-song = Write my first song
# $note is the letter of a note.
first-you-chose = You chose { $note }. Try another letter or keep this one and find its rhythm.
first-you-used-spaces = { $count ->
    [one] You used { $count } space. Tap a lit space to leave a rest. Can you clap your rhythm?
   *[other] You used { $count } spaces. Tap a lit space to leave a rest. Can you clap your rhythm?
    }
first-your-arrangement = Your arrangement
first-your-first-pitch = Your first pitch

## Lesson notes

lesson-notes-add-a-chip = Add a chip
lesson-notes-add-a-chord-one-move-away = Add a chord one move away
# Another song from the same rules.
lesson-notes-another = Another
lesson-notes-another-line-to-write-against-yours = Another line to write against. Yours is kept with the old one
lesson-notes-another-song-from-the-same-rules = Another song from the same rules. Yours stays
lesson-notes-between-two-waves = Between two waves
# Written small over a tune: here is a pause, as asked.
lesson-notes-breath = breath
lesson-notes-change-genre = Change genre
# What makes the tune eight bars long.
lesson-notes-eight-bars = Eight bars
lesson-notes-fewer-hits = Fewer hits
lesson-notes-genre = Genre
lesson-notes-go-back = Go back
lesson-notes-hear-a-better-note = Hear a better note
lesson-notes-hear-the-band = Hear the band
lesson-notes-hits-in = { $count ->
    [one] { $count } hit in { $steps } steps
   *[other] { $count } hits in { $steps } steps
    }
# $steps is a list of numbers.
lesson-notes-hits-on = Hits on steps { $steps }
lesson-notes-learn-another-genre-here = Learn another genre here
lesson-notes-more-hits = More hits
lesson-notes-mute = Mute
# Silences a part of the band.
lesson-notes-mute-part = Mute { $part }
lesson-notes-muted = Muted
lesson-notes-new-given-line = New given line
lesson-notes-new-path = New path
lesson-notes-not-this-one = Not this one
lesson-notes-part = { $part }, in the { $section }
# A part of the band, the instrument that plays it, and the section of the song: Bass (Upright), in the verse.
lesson-notes-part-by = { $part } ({ $who }), in the { $section }
# Written small over the highest note of a tune.
lesson-notes-peak = peak
lesson-notes-play-it = Play it
# Written small over a tune: take a breath here, play nothing.
lesson-notes-rest-here = rest here
lesson-notes-right = Right: { $answer }.
# Followed by the two halves of the tune, to choose which is shown.
lesson-notes-show = Show
lesson-notes-show-allowed-notes = Show allowed notes
# The part does not play in this section.
lesson-notes-silent-here = Silent here
lesson-notes-take-back-the-last = Take back the last
lesson-notes-the-band = The band
lesson-notes-the-band-s-own-song-for = The band's own song for a few bars, then yours comes back
lesson-notes-the-chords = The chords
lesson-notes-the-example-once-round = The example, once round.
# What can be done with the note put in last.
lesson-notes-the-last-note = The last note
lesson-notes-the-places-in-the-cube = The places in the cube
lesson-notes-the-shape-now = The shape now
lesson-notes-the-tune = The tune
lesson-notes-the-wave-you-hear = The wave you hear
# Written small on a button that adds a chord: the chord it goes to.
lesson-notes-to-chord = to { $chord }
lesson-notes-to-the-first-bar-that-still = To the first bar that still has a way on
lesson-notes-what-did-you-hear = What did you hear?
lesson-notes-what-the-part-needs = What the part needs
lesson-notes-wrap-x = Wrap X
lesson-notes-wrong = It was { $answer }. You hear it once more, then the next.
lesson-notes-your-note-then-one-that-keeps = Your note, then one that keeps the rules. Your line stays as it is
