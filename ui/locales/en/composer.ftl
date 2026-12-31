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
compose-genre-slider = Genre slider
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
compose-slider-controls = Genre slider controls
compose-slider-hear-orig = Hear original
compose-slider-hear-slid = Hear slider
compose-slider-keep = Keep as start
compose-slider-layer-bass = Bass
compose-slider-layer-drums = Drums
compose-slider-layer-feel = Feel
compose-slider-layer-formMix = Form & mix
compose-slider-layer-harmony = Harmony
compose-slider-layer-instruments = Instruments
compose-slider-layer-ornament = Ornament
compose-slider-layer-scale = Scale & tuning
compose-slider-layers = Layers
compose-slider-mix-amount = Blend amount
compose-slider-mix-with = Mix with
compose-slider-new-seed = Seed { $seed }
compose-slider-none = None
compose-slider-percent = { $value }%
compose-slider-position = Slider position
compose-slider-reset = Reset to 0
compose-slider-target = Target genre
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
    major. Try a neighbor, then a leap. Which feels more like you?
first-a-new-colour-at-the-end = A new color at the end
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
first-explore-this-idea = Explore this idea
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

# Another song from the same rules.
lesson-notes-another = Another
lesson-notes-another-line-to-write-against-yours = Another line to write against. Yours is kept with the old one
lesson-notes-another-song-from-the-same-rules = Another song from the same rules. Yours stays
# Written small over a tune: here is a pause, as asked.
lesson-notes-breath = breath
lesson-notes-change-genre = Change genre
# What makes the tune eight bars long.
lesson-notes-eight-bars = Eight bars
lesson-notes-genre = Genre
lesson-notes-go-back = Go back
lesson-notes-hear-a-better-note = Hear a better note
lesson-notes-hear-the-band = Hear the band
lesson-notes-learn-another-genre-here = Learn another genre here
lesson-notes-mute = Mute
# Silences a part of the band.
lesson-notes-mute-part = Mute { $part }
lesson-notes-muted = Muted
lesson-notes-new-given-line = New given line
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
lesson-notes-the-band = The band
lesson-notes-the-band-s-own-song-for = The band's own song for a few bars, then yours comes back
lesson-notes-the-chords = The chords
lesson-notes-the-example-once-round = The example, once round.
# What can be done with the note put in last.
lesson-notes-the-last-note = The last note
lesson-notes-the-tune = The tune
lesson-notes-to-the-first-bar-that-still = To the first bar that still has a way on
lesson-notes-what-did-you-hear = What did you hear?
lesson-notes-what-the-part-needs = What the part needs
lesson-notes-wrong = It was { $answer }. You hear it once more, then the next.
lesson-notes-your-note-then-one-that-keeps = Your note, then one that keeps the rules. Your line stays as it is

## Ways to play

# What an extra player does: counter.
band-extra-counter = Another line against the tune
# What an extra player does: drone.
band-extra-drone = A note held under everything
# What an extra player does: percussion.
band-extra-percussion = A second drummer: small instruments over the groove
# What an extra player does: rhythm.
band-extra-rhythm = More chords: a second guitar or keyboard
# What an extra player does: texture.
band-extra-texture = A layer behind the band
# What an extra player does: voice.
band-extra-voice = Another voice beside the lead

## Genres as scripts

# Beside the name of a genre in a list of words to type.
genre-a-genre = Genre
# Follows the name of a field, in a script of a genre: here the field is name.
genre-needs-a-name = needs a name
# Follows the name of a field, in a script of a genre.
genre-needs-its-fields = needs its fields in { "{" } { "}" }
# What the dial Complexity moves.
genre-quality-complexity = Note density, ornaments & ghost hits
# What the dial Energy moves.
genre-quality-energy = Velocity lift, drum drive & filter opening
# What the dial Groove moves.
genre-quality-groove = Swing, syncopation & micro-timing pocket
# What the dial Space moves.
genre-quality-space = Legato vs staccato, rests & FX send depth
# What the dial Tension moves.
genre-quality-tension = 7th/9th color tones, leading pull & resonance
# What the dial Warmth moves.
genre-quality-warmth = Analog drive warmth vs crisp top end
# Follows the name of a field, in a script of a genre.
genre-unknown-field = is not a field of a genre
# Follows the name of a field, in a script of a genre. $group is the field it is written in.
genre-unknown-field-in = is not a field of { $group }
# Follows the name of a field, in a script of a genre. $group is the field it is written in, $word a field with nearly that name.
genre-unknown-field-in-try = is not a field of { $group }. Try { $word }
# Follows the name of a field, in a script of a genre. $word is a field with nearly that name.
genre-unknown-field-try = is not a field of a genre. Try { $word }
# The part after the colon is typed as it stands.
genre-write-as = Write a genre as: let genre = { "{" }name: "MINE", from: "HOUSE"{ "}" }

# The genre slider. Both the master and the crossings use the same 0 to 100 scale.
# An estimate for a song with no genre of its own.
compose-slider-near = Near { $name }
compose-slider-pair = { $name } + { $second }
compose-slider-add = Mix with another genre. Current choice is { $name }.
compose-slider-choose = Choose a target genre. Current target is { $name }.
compose-slider-close = Close
compose-slider-unmix = Remove mix
compose-slider-journey = { $value } percent from { $from } toward { $to }
compose-slider-cross = { $label } crossing
compose-slider-at = Halfway at { $value } percent. { $amount }% from { $from } to { $to }.
compose-slider-release = Release { $label }
compose-slider-freeze = Hold { $label } here
compose-slider-tune = Keep the tune
compose-slider-pick = Pick layers
compose-slider-pick-about = Every layer as it was. Tap the ones that may cross
compose-slider-was = As it was
compose-slider-was-of = { $label } as it was
compose-slider-guide = Drag a bar to move its crossing. Tap a name to hold it.
compose-slider-speed = { $meter }, { $bpm } bpm
compose-slider-swing = Swing, { $meter }
compose-slider-glue = Glue { $value }%
compose-slider-walk = Walking bass
compose-slider-roots = Chord roots
compose-slider-drone = Drone
compose-slider-trills = Trills
# A grace note is a short decoration just before the main note.
compose-slider-grace = Grace notes
compose-slider-touch = Light touch
compose-slider-notes = { $count ->
    [one] One note
   *[other] { $count } notes
    }
compose-slider-count = { $count ->
    [one] One chord
   *[other] { $count } chords
    }
compose-slider-tempo-now = Now { $bpm } bpm with { $swing }% swing
compose-slider-thin = Thinned the drum part
compose-slider-fills = Brought in the full beat and fills
compose-slider-kick = Brought in the kick
compose-slider-backbeat = Added the backbeat
compose-slider-hats = Changed the timekeeping
compose-slider-bass-beat = Kept the roots and changed the rhythm
compose-slider-bass-now = Changed the bass line to { $style }
compose-slider-chords-now = { $count ->
    [one] Changed the backing over one chord
   *[other] Changed the backing over { $count } chords
    }
compose-slider-retuned = { $count ->
    [0] Changed the tuning
    [one] Moved one note
   *[other] Moved { $count } notes
    }
compose-slider-added = { $count ->
    [0] Changed the phrasing
    [one] Added one ornament
   *[other] Added { $count } ornaments
    }
compose-slider-swaps = { $count ->
    [one] Changed one instrument
   *[other] Changed { $count } instruments
    }
compose-slider-arc = Shaped the volume across sections
compose-slider-pan = Adjusted effects and stereo placement

# ---------------------------------------------------------------- Write a house track (ui/room-house.js, ui/house-ear.js)
# The layers of the track. Each is also the name of its part in the song.
house-layer-kick = Kick
house-layer-clap = Clap
house-layer-hats = Hats
house-layer-bass = Bass
house-layer-chords = Chords
house-layer-hook = Hook
house-open-hat = Open hat
house-closed-hat = Closed hat
# Before the buttons that silence a layer.
house-heard = Layers you hear
house-beats = Beats shown
house-half-0 = Beats 1 and 2
house-half-1 = Beats 3 and 4
# A place in the bar, read aloud. $part is how many quarters of the beat have gone by.
house-when = { $part ->
    [0] beat { $beat }
    [1] just after beat { $beat }
    [2] halfway after beat { $beat }
   *[3] just before beat { NUMBER($beat) } ends
    }
house-swing = Swing
house-swing-50 = None
house-swing-56 = Some
house-swing-62 = A lot
house-sound = Sound
house-height = Height
house-height-0 = An octave down
house-height-1 = Here
house-height-2 = An octave up
house-bass-round = Round, all bottom
house-bass-rubber = Rubbery, with an edge
house-bass-reed = Hard, like a struck bar
house-chords-organ = House organ
house-chords-piano = Piano
house-chords-glass = Glassy organ
house-hook-pluck = Synth pluck
house-hook-organ = Organ
house-hook-bars = Marimba
house-answer = Bar 2
house-answer-same = Says it again
house-answer-home = Ends at home
house-answer-rest = Leaves a silence
house-listen = Listen for:
# Puts the change just suggested into the pattern.
house-do = Do that
house-ideas = Start from one of these
house-from = Play from bar { $bar }
house-block = { $layer }, the eight bars from bar { $bar }
house-plan-how = Each column is eight bars. Tap a square to bring a layer in or take it out. Tap a number to hear the song from there.

# How far a note is from A, and what that distance does. They stand beside the note in a narrow column.
house-iv-root = home
house-iv-half = half step, rubs
house-iv-second = 2nd, floats
house-iv-minor-third = 3rd, dark
house-iv-third = major 3rd, bright
house-iv-fourth = 4th, open
house-iv-tritone = tritone, restless
house-iv-fifth = 5th, strong
house-iv-flat-sixth = flat 6th, sad
house-iv-sixth = 6th, warm
house-iv-seventh = 7th, cool
house-iv-major-seventh = major 7th, sweet
house-iv-octave = home, higher

# ---- 1. The kick
house-kick-title = The floor
house-kick-why = House begins with the kick drum, on every beat. It is called four on the floor. The dancer always knows where the next step is, so everything you add later is free to play around it.
    Look at the gaps. There are three small steps between one kick and the next. The rest of this track lives there.
house-kick-ear = where your foot goes. If you have to think about it, the beat is not steady enough yet.
house-kick-none = Put a kick on each of the four beats. It will feel too plain on its own. It should: it is a floor, and nothing is standing on it yet.
house-kick-gone = { $count ->
    [one] Beat { $beat } has no kick, so the floor drops away once in every bar. Save that for a big moment. We’ll use it in step 9.
   *[other] { $count } beats have no kick, starting with beat { $beat }. The dancer has to guess. Save the missing floor for a big moment in step 9.
    }
house-kick-busy = { $count ->
   *[other] { $count } extra kicks. They fill the gaps where the bass is going to play. Keep one at most, near the end of the bar.
    }
house-kick-push = The extra kick is a push: it trips you into the next beat. Once a bar is enough.
house-kick-four = Four even kicks. It is plain on purpose. Now each gap is an invitation.
house-idea-kick-0 = Four on the floor
house-idea-kick-0-why = The kick of nearly every house record.
house-idea-kick-1 = With a push
house-idea-kick-1-why = One more, just before the bar comes round.

# ---- 2. Clap and open hat
house-clap-title = Down and up
house-clap-why = The clap goes on beats 2 and 4. It answers the kick, and turns four equal steps into two pairs: step, clap, step, clap.
    The open hat goes halfway between the kicks. The kick pushes the body down and the hat lifts it. That lift, more than anything else, is what makes a beat sound like house.
house-clap-ear = the hat pulling you up off each kick. Switch Hats off in the row above and feel it go flat.
house-clap-back = Put a clap on beats 2 and 4. Without it every beat feels the same. With it the beats fall into pairs: step and answer.
house-open-off = { $count ->
    [0] Now the open hat, halfway between every pair of kicks.
   *[other] The open hat is halfway in { $count } of the four gaps. Fill the others and the lift never stops.
    }
house-open-on = An open hat on the beat hides behind the kick. Move it into the gap, where it has the air to itself.
house-clap-good = Kick down, hat up, clap on 2 and 4. You could dance to this already.
house-idea-clap-0 = The classic
house-idea-clap-0-why = Clap on 2 and 4, a hat in every gap.
house-idea-clap-1 = With a pickup
house-idea-clap-1-why = A quiet clap at the end leads back to the start.

# ---- 3. Closed hats and swing
house-hats-title = The small steps
house-hats-why = So far everything falls on a beat or halfway between two. The closed hat adds the small steps in between, sixteen to a bar. They do not hit. They shuffle.
    Swing plays every second small step a little late. A machine that plays them all exactly even sounds stiff. A machine that is slightly late sounds like a person.
house-hats-ear = your shoulders. Try no swing, then some. The notes are the same, and only the time between them has changed.
house-hats-none = Add closed hats on the small steps, around the open ones.
house-hats-straight = These are perfectly even. Try some swing.
house-hats-swing = The late steps make it roll. Most house sits about here.
house-hats-far = That is a heavy swing, close to garage. It is a good choice if the bass keeps to few notes.
house-idea-hats-0 = A steady shuffle
house-idea-hats-0-why = Every small step the open hat leaves free.
house-idea-hats-1 = Only the late ones
house-idea-hats-1-why = Four little pushes, and a lot of swing.

# ---- 4. When the bass plays
house-time-title = When the bass plays
house-time-why = Forget which notes for now. Give the bass one note, A, and choose only when it plays. In dance music the rhythm of the bass matters more than its notes.
    The bass and the kick are both very low. A clap or a hat can sit right on a kick, because it is so much higher. Two low sounds at once fight for the same air, and both lose their punch. So put most of the bass in the gaps: kick, bass, kick, bass. One note on beat 1 is fine if the rest keep clear.
house-time-ear = one engine made of two parts. If you can’t tell which is which, they are on top of each other.
house-bass-none = Start with the bass in the middle of each gap.
house-bass-kick = { $count ->
    [one] Your bass note lands on a kick. Both are down at the bottom, so they cover each other. Move it into the gap after it.
   *[other] { $count } of your bass notes land on a kick. Both are down at the bottom, so they cover each other. Move them into the gap after it.
    }
house-bass-busy = { $count ->
   *[other] { $count } bass notes in one bar. Take a few out. The rests are what make people move, because the body fills them in.
    }
house-bass-off = The bass answers every kick. It is steady and it works.
house-bass-sixteenth = Now add one small step, just after a note you have. One uneven place is what makes a steady line catch.
house-bass-pushed = It leans on the small steps and leaves { $count } of the 16 empty. That is a groove and not a list of notes.
house-idea-time-0 = Kick, bass, kick, bass
house-idea-time-0-why = The simplest there is, and hard to beat.
house-idea-time-1 = Doubled
house-idea-time-1-why = Two quick notes, then space.
house-idea-time-2 = In threes
house-idea-time-2-why = Threes laid over the kick’s fours. It tugs, then comes right.

# ---- 5. Which notes the bass plays
house-bass-title = Which notes it plays
house-bass-why = This track is in A minor. A is home, and every other note is heard as a distance from it. The words beside each row say what that distance feels like.
    Start with home and its octave. The octave is the same A, vibrating twice as fast, so the bass can jump without the harmony changing at all. That jump is the sound of house bass. After it, try the 5th, which agrees with everything, and then the 7th, which is cooler and wants to move.
    Can you go lower? Try it. This low A shakes the air 55 times a second. An octave down is 27, and most speakers cannot play it.
house-bass-ear = the first bass note of the bar. If it is A, the ear knows where home is, and the others can go anywhere.
house-bass-low = An octave down, the low A is 27 vibrations a second. Phones, laptops and most speakers have nothing there, and in a club it sits underneath the kick and blurs it. You will feel less bass, not more.
house-bass-high = An octave up, the bass has moved in with the chords and left the bottom empty. It can be a good trick for eight bars. Then bring it back down, and people will cheer.
house-bass-one = One note is honest, and many house records do no more. Now move some of them by an octave. The line starts to bounce and the harmony stays still.
house-bass-first = The bar begins on { $note }, so the ear takes { $note } for home until A arrives. Start on A, high or low, to anchor the line.
house-bass-octave = The octave: the line leaps, and the harmony does not move. That’s the bounce.
house-bass-fifth = E is the 5th. It fits major and minor alike, so it is always safe. Too much of it sounds like a march.
house-bass-seventh = G is the 7th. It is cooler than the 5th, and it sits just under A, so it pulls you back up to it.
house-bass-third = C is the 3rd, the note that makes this minor. It tells the whole mood, so use it once and it is remembered.
house-bass-fourth = D is the 4th. In a minor key it sits easily between C and E. Pass through it on the way up, or rest on it for a darker, open feel.
house-idea-bass-0 = Octave bounce
house-idea-bass-0-why = Low, high. The most famous bass line in house.
house-idea-bass-1 = Down through the chord
house-idea-bass-1-why = Home, home, octave, 7th, 5th. It tells a small story.
house-idea-bass-2 = Walk up at the end
house-idea-bass-2-why = Stays at home, then climbs so that the next bar has to come.

# ---- 6. The first chord
house-chords-title = One chord, played short
house-chords-why = A chord is notes stacked by skipping a letter: A, C, E. Keep stacking and you get the 7th, G, then the 9th, B. Each one softens the chord and makes its mood less certain. Plain chords sound like a hymn or a march. House loves 7ths and 9ths.
    Play it short and off the beat. A long chord is a cushion, but a short one is a drum that happens to have notes. The gaps let the clap and the bass through.
house-chords-ear = the hands of a piano player bouncing off the keys. If you hear a pad, there are too many.
house-colour-triad = A minor
house-colour-triad-is = Three notes. Plain and serious.
house-colour-seventh = A minor 7
house-colour-seventh-is = Adds G. Cooler, and less sad.
house-colour-ninth = A minor 9
house-colour-ninth-is = Adds B, and leaves the A to the bass. Warm and late at night.
house-chord-none = Choose the color of the chord first.
house-stab-none = Now choose when to play it. Try the places where neither the kick nor the clap is.
house-stab-on = Every chord falls on a kick, so it feels like marching. Move them off the beat and they start to push.
house-stab-busy = { $count ->
   *[other] { $count } chords in a bar. Nothing else can get in. Try four.
    }
house-stab-good = Short, off the beat, with air around it. The chords are part of the drums now.
house-idea-chords-0 = Push and push again
house-idea-chords-0-why = Halfway after beat 1, then just after beat 2. Then the same again. It never lands on a kick.
house-idea-chords-1 = Late
house-idea-chords-1-why = Leaning towards the next beat, with a 9th.
house-idea-chords-2 = Straight up
house-idea-chords-2-why = One in every gap, with plain chords. Early Chicago.

# ---- 7. The second chord
house-second-title = Somewhere to go
house-second-why = Your loop is two bars long. The second bar can stay on A minor, as many house records do for six minutes, or it can go somewhere and come back.
    Look at the letters. The trick of good chords is to move as few fingers as possible: keep the notes that both chords share, and move the others by one step. The bass makes the big move, and the hands hardly notice.
house-second-ear = the moment it comes back to A minor. A good second chord makes you want that.
house-second-A = Stay on A
house-second-A-is = No move. The groove does all the work.
house-second-F = F
house-second-F-is = Warm and hopeful. The hands barely move.
house-second-G = G
house-second-G-is = One step below home. It pushes back up.
house-second-D = D minor
house-second-D-is = Darker. The bass climbs to it.
house-second-E = E minor
house-second-E-is = Cool and dark. A gentle lean back home.
# The notes the hands play, and the one the bass plays under them.
house-over = { $notes } over { $bass }
house-second-none = Try F first, then each of the others. Listen to at least two times round before you judge.
house-second-stay = One chord. That is a real choice, and a brave one: now the interest has to come from what you add and take away.
house-second-moves = { $count ->
    [0] Nothing is shared with { $chord }: every note moves to { $move }. It is a jolt, and that can be what you want.
   *[other] { $stay } { $count ->
        [one] stays
       *[other] stay
    } where { $count ->
        [one] it is
       *[other] they are
    }, and the others step to { $move } for { $chord }. The fewer fingers move, the smoother it sounds.
    }
house-second-bass = The hands do not move at all. The bass steps from { $was } to { $now }, and the same notes become a different chord. It is the cheapest good trick in harmony.
# The hands keep all their notes and gain one or more.
house-second-joins = { $was } stay exactly where they are, and { $added } joins them. The bass makes the only move. That is why it sounds smooth.
house-second-f = F has A inside it, so it feels like the same room with the light on.
house-second-g = The bass sits one step under home. The ear expects it to climb back, and it does.
house-second-d = Both chords are minor. The mood stays, and the ground moves.
house-second-e = E is the 5th of A, and chords on the 5th lean towards home. This one is minor, so its pull is soft and moody and not urgent.

# ---- 8. The hook
house-hook-title = The bit they remember
house-hook-why = The hook is what people sing on the way home. Three or four notes are plenty. Say it, then leave space, so that there is time to want it again.
    The green rows are notes of the chord, and they always sound at ease. The brown ones rub against it. Rubbing is not wrong. Pass through a brown note quickly and it adds spice, but sit on it and it sounds like a mistake.
    The second bar answers the first. Say the same thing, or finish it by ending on A, or say nothing.
house-hook-ear = whether you can hum it after hearing it twice. If you can’t, take notes away.
house-hook-none = Try two or three notes. Start on E, which is high enough to be heard over the chords.
house-hook-rub = { $note }, { $when }, sits a half step above { $under } while the chord is there, so the two grind. Move it to { $under }, make it a quick passing note, or keep it if you like the bite.
house-hook-busy = { $count ->
   *[other] { $count } notes in a bar. That is a solo. A hook has four or five, and the silence is part of it.
    }
house-hook-leap = There is a leap from { $from } to { $to }. People remember leaps. After one, move by small steps.
house-hook-one = It is one note, over and over. In that case the rhythm is the hook, and it can work very well.
house-hook-same = Bar 2 repeats bar 1. If the chord changes underneath, the same few notes take on a new color. If it feels unfinished, let bar 2 end on A.
house-hook-home = Bar 1 stays open, and bar 2 lands on A. Over A minor that closes the sentence. Over another chord it hangs in the air until bar 1 comes round.
house-hook-rest = Bar 2 is silent, so the listener finishes it in their head. That’s a strong thing to do.
house-hook-low = An octave down, the hook is in the same place as the chords, and they hide it. Move it up, or take some chords out.
house-hook-high = An octave up it cuts through anything, but it gets tiring. Bring it down, and keep the high one for the last chorus.
house-idea-hook-0 = A question and an answer
house-idea-hook-0-why = Up and back in bar 1, up to home in bar 2.
house-idea-hook-1 = Falling
house-idea-hook-1-why = From home down to the 5th, then a silent bar.
house-idea-hook-2 = Almost one note
house-idea-hook-2-why = The rhythm is the tune.

# ---- 9. The arrangement
house-plan-title = A loop is not a song yet
house-plan-why = You have six layers, and played together they are the best your track will ever be. So don’t give it away at the start. A house track is a loop with things brought in and taken out, eight bars at a time.
    It opens on the drums so that a DJ can mix it into the record before. Then something new arrives every eight bars. Near the end the kick and the bass vanish. The floor drops away, everyone waits, and when it comes back it feels twice as big. Nothing got louder. You only took something away first.
    When you open it in Notes, go one step further. Let the chords grow slowly brighter through the break, and leave one beat of silence just before the kick returns. Inside every eight bars, something should be on its way somewhere.
house-plan-ear = the moment the kick returns after the break.
house-plan-empty = Nothing plays in column { $block }. Leave at least a hat, or people will think the song is over.
house-plan-all = Nearly everything is there from the first bar, so there is nothing left to arrive. Start with the drums.
house-plan-floor = The floor never drops away and comes back. Take the kick and the bass out for eight bars in the middle. Their return becomes the best moment of the track.
house-plan-still = Columns { $a } and { $b } are the same. After eight bars people want one change. It can be small: take the clap out, or bring a hat in.
house-plan-full = There is no moment when all six play. Give them one, after the kick comes back.
house-plan-good = It builds, it drops away, and it comes back bigger. That is an arrangement.

# ---- 10. The review
house-review-title = What a producer would tell you
house-review-why = Here is your track as another musician would hear it: first what might be better, then what already works. Every rule here can be broken. Break one because you like how it sounds, and not because you missed it.
    When you are happy, open it in Notes. Each layer becomes a part of its own, and you can change every note, sound and level.
house-review-ear = the whole of it, away from the screen. Walk round the room. Notice where you stop listening.

compose-world = World tunings
start-world-about = Try a melody in Bayati, Yu or Bhairav. Hear a band, then write for it.
compose-world-help = Hear a study without changing your song. Choose New lead to clear the first instrument and play along with the band. Start empty keeps the instruments, tuning, tempo and sections. Undo restores your song.
compose-world-open = Open song
compose-world-lead = New lead
compose-world-empty = Start empty
compose-world-error = This study couldn’t load. Try again.
compose-world-rai = Leave the last beat of the tenor’s line open for an accordion or trumpet reply.
compose-world-hijaz = Play the leap from E-flat to F-sharp on the qanun. Let the violin answer over the oud.
compose-world-arab = Let the oud lead. Hold a violin note while the qanun circles it.
compose-world-turkey = Count 2 + 2 + 2 + 3. Give the saz a pickup in the last three.
compose-world-iran = Repeat a short santur figure, then let the ney stretch the ending.
compose-world-segah = Hold a neighbor tone on the ney. Answer it on the santur.
compose-world-yaman = Climb slowly on the sitar. Let the sarangi finish the phrase.
compose-world-bhairav = Write a slow sarangi line. Land with the tabla at the start of the next 12 beats.
compose-world-hamsadhwani = Pass five notes from flute to violin. Keep the rhythm and change their order.
compose-world-china = Let a guqin note ring. Fit two quick pipa plucks inside its decay.
compose-world-korea = Count four groups of three with the janggu. Trade phrases between gayageum and haegeum.
compose-world-japan = Answer each koto phrase with a single breath on shakuhachi.
compose-world-java = Listen for the low gong. Change the saron melody but keep its landing there.
compose-world-bali = Split a fast line between two bronze parts. Give each the gaps in the other.
compose-world-gyil = Interlock the two hands on the gyil. Move just one accent.
compose-world-bati = Write a sax pickup that leads into the bass. Let the electric grand answer.

compose-world-rai-title = Night Bus to Oran
compose-world-rai-mode = Raï · D Bayati
compose-world-hijaz-title = Lanterns at the Port
compose-world-hijaz-mode = D Hijaz
compose-world-arab-title = Last Courtyard
compose-world-arab-mode = D Saba
compose-world-turkey-title = Ferry to Kadikoy
compose-world-turkey-mode = A Uşşak · 9/8
compose-world-iran-title = Threads of Copper
compose-world-iran-mode = C Chahargah
compose-world-segah-title = The Copper Mirror
compose-world-segah-mode = D Segah
compose-world-yaman-title = First Lamps
compose-world-yaman-mode = C Yaman
compose-world-bhairav-title = Before the Bells
compose-world-bhairav-mode = C Bhairav · Ektal
compose-world-hamsadhwani-title = Wingbeats
compose-world-hamsadhwani-mode = C Hamsadhwani
compose-world-china-title = Ferry at Dusk
compose-world-china-mode = D Yu
compose-world-korea-title = Ink on Snow
compose-world-korea-mode = C Gyemyeonjo · 12/8
compose-world-japan-title = A Door of Paper
compose-world-japan-mode = D In
compose-world-java-title = Lanterns on the Water
compose-world-java-mode = C Slendro · Manyura
compose-world-bali-title = Two Sparks
compose-world-bali-mode = D Selisir
compose-world-gyil-title = Between Two Hands
compose-world-gyil-mode = B♭ Gyil
compose-world-bati-title = After the Rain
compose-world-bati-mode = C Bati
compose-world-action = { $action } · { $title }

genre-accent = { $name } { $n } accent
genre-hit = { $name } { $n } hit
genre-rest = { $name } { $n }
genre-bar-count = { $n ->
    [one] { $n } bar
   *[other] { $n } bars
    }
# Chord for the numbered measure.
genre-bar-chord = Bar { $n } chord
# Measure number in the chord progression.
genre-bar = Bar { $n }
genre-step-range = Steps { $start }–{ $end } / { $count }
genre-step = Step { $n } { $name }
# Number of measures in the section.
genre-section-bars = Section { $n } bars
genre-section-role = Section { $n } role
genre-remove-section = Remove section { $n }
genre-standard = Using the standard { $name } arrangement. Click "Customize sections from form" to reorder or edit bars.
genre-editor-add-section = + Add section
genre-editor-blank = + Blank
genre-editor-1-bar-2-bars = 1 bar → 2 bars
genre-editor-1-pick-a-genre-or-blank = 1. Pick a genre or Blank
genre-editor-2-bars-1-bar = 2 bars → 1 bar
genre-editor-2-edit-drums-chords-themes-feel = 2. Edit Drums, Chords, Themes & Feel
genre-editor-3-hear = 3. Hear
genre-editor-4-keep-under-yours-write-into = 4. Keep under Yours & write into song
genre-editor-add-drum-lane = Add drum lane
genre-editor-anchor-long-notes = Anchor long notes
genre-editor-author-edit-genre = Author & edit genre
genre-editor-auto = Auto
# Musical meter or harmony in the genre editor.
genre-editor-bars = Bars
genre-editor-bass-keys-lead = Bass / Keys / Lead
genre-editor-bridge = Bridge
genre-editor-chord-section = Chord section
# Musical meter or harmony in the genre editor.
genre-editor-chords-key = Chords & Key
genre-editor-chorus = Chorus
genre-editor-click-steps-to-toggle-hit-accent = Click steps to toggle hit, accent (!), or rest.
genre-editor-customize-sections-from-form = Customize sections from form
genre-editor-default-section-bars = Default section bars
genre-editor-drums = Drums
genre-editor-edit-section = Edit section
genre-editor-ensemble = Ensemble
genre-editor-follow-chords = Follow chords
genre-editor-from-song = From song
genre-editor-hold-chords-2-bars = Hold chords 2 bars
genre-editor-hold = Hold
genre-editor-instrument-theme = Instrument theme
# Musical meter or harmony in the genre editor.
genre-editor-key = Key
# Musical meter or harmony in the genre editor.
genre-editor-keys-style = Keys style
genre-editor-kit = Kit
genre-editor-lead-amp = Lead amp
genre-editor-lead-phrasing = Lead phrasing
genre-editor-meter = Meter
genre-editor-mix-feel = Mix & Feel
genre-editor-mix-glue = Mix glue
genre-editor-next-steps = Next steps
genre-editor-pattern-1-9-scale-a-c = Pattern (1-9 scale, a-c below, - hold, . rest):
genre-editor-previous-steps = Previous steps
genre-editor-redo = Redo
genre-editor-reset-to-default-form = Reset to default form
genre-editor-sections = Sections
genre-editor-swing = Swing
genre-editor-theme-pattern = Theme pattern
genre-editor-undo = Undo
genre-editor-verse = Verse
genre-editor-walking-bass-solos = Walking bass solos
