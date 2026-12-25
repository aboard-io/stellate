### Studio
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

## Terms

-bpm = bpm
-brand = STELLATE 88
-db = dB
-khz = kHz
-ms = ms
-notes-german = C D E F G A H
-notes-letters = C D E
-notes-syllables = Do Re Mi
-seconds = s
-short-brand = Stellate

## App

app-a-newer-one-is-ready = A newer { -short-brand } is ready. Reload to use it
app-a-question = A question
app-add = Add
app-all = All { $n }
app-are-you-sure = Are you sure?
# The playhead (head) marks the current time. This button returns it to the start.
app-back-to-start = Back to the start
app-bar-and-beat = Bar and beat
# Tempo in beats per minute. Keep the abbreviation short.
app-bpm = { $n } { -bpm }
app-cancel = Cancel
app-change-it-first = Change it first
app-chosen = Chosen
app-close = Close
app-close-library = Close the library
app-commands = Commands
app-done = Done
app-everything = Everything
app-export = Export
app-find = Find
app-find-on-map = Find on the map
# Zoom until the current song or the entire map fits on screen.
app-fit-button = Fit
    .aria-label = Fit view
    .title = Fit song or everything (0)
app-fit-view = Fit view
app-further = Further
# Movement is the tab where settings change over time.
app-has-a-line-in-movement = { $name } has a line in Movement
app-hear = Hear
app-hear-it = Hear it
app-in-this-song = In this song
# The key the music is in, such as D minor.
app-key = Key
app-key-and-scale = Key and scale
# Shown under the fingers while a room is being pinched away.
app-let-go = Let go to leave
app-library = Library
app-library-tip = Sounds, songs, studios, lessons: everything there is (/)
app-load-error = The page did not load: { $error }
app-loading = Loading the instruments…
app-manual = Manual
app-manual-about = Every chapter
app-map = Map
app-map-of-everything = Map of everything
app-more = More
app-name = Name
app-nearer = Nearer
app-no-limit = No limits
app-nothing-found = Nothing is called that.
app-ok = OK
app-open = Open
app-play = Play
app-put-away = Put it away
app-redo = Redo
app-remove = Remove
app-repeat-part = Repeat this part
app-repeat-part-button =
    .aria-label = Repeat this part
    .title = Repeat the part that is chosen
app-save = Save
# A musical scale, such as major.
app-scale = Scale
# A layer is one of the sounds a sound is built from.
app-setting-of-layer = { $name }, layer { $index }
app-shelf = Shelf
app-shortcut-announcement = Shortcuts: { $preset }
app-show = Show
app-song = Song
app-start = Start
app-stop = Stop
app-swing = Swing
app-tempo = Tempo
app-throw-away = Throw away
app-title = { -brand }
app-title-update-ready = { -short-brand } · Update ready
# Two short messages one after the other. Neither has its own full stop.
app-two-sentences = { $first }. { $second }
app-undo = Undo
app-use-on = Use on { $name }
app-view = View
app-where-you-are = Where you are

## Audition

audition-one-engine = This app has one engine, the song’s, so nothing can be heard beside it. Use it, and Undo takes it off again

## Browse

browse-a-kit-goes-on-the-drums = A kit goes on the drums. Choose them first
browse-did-not-load = { $name } did not load
# Runs the command that is chosen.
browse-do-it = Do it
browse-has-no-bass-line = { $name } has no bass line. It goes on the drums
browse-instrument = Instrument
browse-is-not-here = { $name } is not here
browse-is-now = { $track } is now { $name }
browse-is-on = { $name } is on { $track }
browse-is-on-in-part = { $name } is on { $track }, in { $part }
# Some of the track goes to this shared effect.
browse-is-sent-to = { $track } is sent to { $effect }
# A set of drums.
browse-kit = Kit
browse-new-song-is-open = { $name }: a new song, yours to change. Undo brings the last one back
browse-not-here = Not here
browse-not-the-drums = Choose a sound other than the drums first
browse-opening = Opening { $name }…
# The track is silent in this part of the song.
browse-rests-here = { $track } rests in { $part }. Choose a part it plays in
browse-script = Script
browse-song-is-full-of-effects = This song has { $most } effects of its own already
browse-sound = Sound
browse-that-song-did-not-open = That song did not open
browse-too-many-effects = This sound has all the effects it can hold
# Puts the sound or effect that is chosen on the track.
browse-use = Use
browse-will-not-play = { $name } will not play
browse-write-a-song = Write a song
browse-writing-a-song = Writing a song…

## Clip

clip-control-fade-in = Fade in
clip-control-fade-out = Fade out
clip-control-level = Level
clip-control-pitch = Pitch

## Clips

clips-backwards = Backwards
clips-duration = The sound of { $name }, { $time }
clips-record-and-edit = Record and edit
clips-recording = Recording
clips-silent = Silent

## Control

# Headings over a few knobs each. How dirty the sound is: distortion.
control-dirt = Dirt
control-level = Level
control-modulation = Modulation
control-more = More
control-options = Options
control-pitch = Pitch
# How much room is around the sound: echo, reverb.
control-space = Space
control-time = Time
# How bright or dark a sound is.
control-tone = Tone
# How many notes play at once, and how they join.
control-voice = Voice

## Count

# Lengths and amounts, in digits.
count-bars = { $count ->
    [one] { $count } bar
   *[other] { $count } bars
    }
count-beats = { $count ->
    [one] { $count } beat
   *[other] { $count } beats
    }
# Hits of a drum.
count-hits = { $count ->
    [one] { $count } hit
   *[other] { $count } hits
    }
# Notes that are played.
count-notes = { $count ->
    [one] { $count } note
   *[other] { $count } notes
    }
# How often something plays.
count-times = { $count ->
    [one] { $count } time
   *[other] { $count } times
    }

## Daw

daw-a-new-song-written-for-you = A new song, written for you
daw-a-peak-where-the-top-is = A peak where the top is cut
daw-accent = Accent
daw-add = Add
daw-age = Age
daw-all-of-it = All of it
daw-all-of-it-shorter-or-longer = All of it, shorter or longer than it was made
daw-all-the-others = All the others…
daw-amount = Amount
daw-an-effect-on = An effect on { $name }
daw-as-it-is = As it is
daw-attack = Attack
daw-balance-it-for-me = Balance it for me
daw-balanced-undo-brings-your-levels-back = Balanced. Undo brings your levels back
daw-bars = { $value ->
        [one] { $part }, one bar
       *[other] { $part }, { $value } bars
    }
daw-bass = Bass
daw-beats = { $value ->
        [one] One beat
       *[other] { $value } beats
    }
daw-before-the-effects = Before the effects
daw-bright = Bright
daw-can-be-changed-alone = can be changed alone
daw-change = Change { $name }
daw-change-over-the-song = Change over the song…
daw-change-the-kit = Change the kit
daw-change-the-sound = Change the sound
daw-change-the-sound-item = Change the sound…
daw-chord = Chord
daw-chord-major = Major
daw-chord-minor = Minor
daw-chords = Chords…
daw-chords-transitions-feel-tempo-video-and = Chords, transitions, feel, tempo, video and changes over
    the song
daw-chorus = Chorus
# The three buttons of an old chorus effect.
daw-chorus-1 = Chorus 1
daw-chorus-2 = Chorus 2
daw-chorus-both = Chorus 1 and 2
daw-colour = Colour
daw-console = Console
daw-console-off-what-you-changed-since = Console off. What you changed since stays
daw-copies-apart = Copies apart
daw-copy-to-vary = Copy to vary
daw-decay = Decay
# Said by a screen reader for the picture of the stage.
daw-desk-picture = { $label }. { $places }
daw-desk-place = { $name } { $place }
# Follows the name of a sound in bold. $places says where it stands. $part is what it does in the song.
daw-desk-row = { $named ->
    [yes] { $places }.
   *[no] ({ $part }) { $places }.
    }
daw-desk-why = { $why }.
daw-different-chords-for = Different chords for { $part }
daw-drag-to-make-longer-or-shorter = Drag to make { $part } longer or shorter
daw-drift-and-wear = Drift and wear
daw-drive = Drive
daw-drums = Drums
daw-duplicate = Duplicate
daw-each-sound-on-its-own = Each sound on its own
daw-edge = Edge
# Said by a screen reader for the switch of an effect.
daw-effect-switch = { $effect } on
daw-effect-switch-on-track = { $effect } on { $track }
daw-effects = Effects
daw-effects-colour = Colour
daw-effects-echo = Echo
daw-effects-level = Level
daw-effects-modulation = Modulation
# Reverbs: they put a sound in a room.
daw-effects-space = Space
daw-every-console = Every console
daw-everything = Everything
daw-export = Export
daw-filter = Filter
daw-find-a-sound = Find a sound
daw-fine-tune = Fine tune
daw-follow = Follow
daw-for = For { $name }
daw-forget-what-it-learnt = Forget what it learnt
daw-forgotten = Forgotten
daw-from = { $track }, { $pattern } from { $scene }
daw-glide = Glide
daw-goes-well-here = Goes well here
daw-grit = Grit
daw-hear-it-or-change-it = Hear it, or change it
daw-hear-this-alone = Hear this alone
daw-here-is-a-song-it-s = Here is a { $name } song. It’s yours to change
daw-high-notes-are-brighter = High notes are brighter
daw-hold = Hold
daw-hold-a-move-while-the-song = Hold a move while the song plays. Let go and the song carries on in time.
daw-hold-it-while-the-song-plays = { $value }, { $about }. Hold it while the song plays
daw-how-far-from-the-grid-it = How far from the grid it strays
daw-how-far-the-filter-s-shape = How far the filter’s shape moves it
daw-how-it-plays = How it plays
daw-how-long-it-lasts = How long it lasts
daw-how-much-goes-to-the = How much goes to the { $name }
daw-how-much-of-it-you-hear = How much of it you hear
daw-how-much-of-the-top-is = How much of the top is left after the drive
daw-how-much-of-the-top-you = How much of the top you hear
daw-how-much-playing-harder-changes-it = How much playing harder changes it
# The name of a new song written by the machine. $style is a genre.
daw-idea-in-a-style = { $style } idea
daw-in = { $name } in { $part }
daw-in-time = { $name }, in time
daw-in-time-hint = In time
daw-into-the-next-part = into the next part
daw-it-couldn-t-be-exported = It couldn’t be exported: { $error }
daw-it-couldn-t-be-written = It couldn’t be written: { $error }
daw-it-s-already-balanced = It’s already balanced
daw-keys-strings-voices-synths = Keys, strings, voices, synths
daw-kind = Kind
daw-kinds-of-sound = Kinds of sound
daw-learn-my-changes = Learn my changes
daw-learnt-the-next-console-starts-from = Learnt. The next console starts from your changes
daw-leave-it-out-here = Leave it out here
daw-length = Length
daw-level = Level
daw-level-of = { $name } level
daw-listen-on = Listen on
daw-listening = Listening…
daw-loose = Loose
daw-louder-or-softer-into-the-drive = Louder or softer into the drive
daw-make-every-sound-follow = Make every sound follow
daw-make-this-one-different = Make this one different
daw-making-the-file = Making the file…
daw-making-the-file-progress = Making the file, { $done }
daw-master = Master
daw-menu-for = Menu for { $name }
daw-method = The whole song: { $settings }. { $basis ->
        [reported] The method is as its makers described it.
        [partly] Part of the method was described. The rest is a guess.
        [guess] The method is a guess.
       *[other] { "" }
    }
daw-mic-at = { $name }, { $distance }
daw-microphone = Microphone
daw-microphone-for = Microphone for { $name }
daw-microphone-item = Microphone…
daw-mix-the-song-the-way-a = Mix the song the way a kind of record is mixed.
daw-mixing = Mixing…
daw-mode = { $name } mode
daw-move-down = Move down
daw-move-earlier = Move earlier
daw-move-later = Move later
daw-move-up = Move up
daw-moves-on = Moves on
daw-mute = Mute
daw-mute-button = Mute { $name }
daw-mute-short = M
daw-name = Name
daw-narrower = Narrower
daw-new-empty = New, empty
daw-new-song = New song
daw-next = Next
daw-no-console = No console
daw-no-microphone = No microphone
daw-no-sound-follows-them-yet = No sound follows them yet.
daw-no-sound-is-called-that = No sound is called that.
daw-none = None
# The effect does not follow the tempo.
daw-not-in-time = Free
daw-nothing-was-recorded = Nothing was recorded
daw-off = Off
daw-on = On
daw-only-changes-now = Only { $part } changes now
daw-opens-or-shuts-as-each-note = Opens or shuts as each note starts
# A pad is one key of a drum machine.
daw-pad-number = Pad { $index }
# A pad is one key of a drum machine.
daw-pads = Pads
# A sound of the drum kit with more than one part.
daw-part = { $part }, part { $index }
# A part of the song that comes back, such as a verse.
daw-part-played = { $count ->
    [one] { $part }, played { $count } time
   *[other] { $part }, played { $count } times
    }
daw-pattern-notes = { $count ->
    [one] One note
   *[other] { $count } notes
    }
# Effects held down while the song plays, and what each does.
daw-perform-backspin = Spin back
daw-perform-backspin-about = winds back
daw-perform-brake = Brake
daw-perform-brake-about = slows to a stop
daw-perform-breath = Breath
daw-perform-breath-about = a moment’s gap
daw-perform-build = Build
daw-perform-build-about = rises to a peak
daw-perform-chopper = Chop
daw-perform-chopper-about = cuts it up
daw-perform-echo-out = Echo out
daw-perform-echo-out-about = trails away
daw-perform-filter-drop = Filter drop
daw-perform-filter-drop-about = shuts and opens
daw-perform-half-time = Half time
daw-perform-half-time-about = half as fast
daw-perform-reverse = Reverse
daw-perform-reverse-about = plays backwards
daw-perform-scratch = Scratch
daw-perform-scratch-about = like a record
daw-perform-shuffle = Shuffle
daw-perform-shuffle-about = mixes up the beats
daw-perform-stutter = Stutter
daw-perform-stutter-about = repeats a slice
daw-place = Place
daw-place-in = Place in { $name }
daw-place-in-the-waves = Place in the waves
daw-plain-sound = Plain
daw-play-the-song-then-hold-a = Play the song, then hold a move
daw-press-a-part-to-play-it = Press a part to play it. Mix in single sounds from any other part.
daw-push = Push
daw-record-a-remix = Record a remix
daw-record-and-edit = Record and edit
daw-recording = Recording
daw-recording-bars = { $count ->
        [one] Recording, one bar
       *[other] Recording, { $count } bars
    }
daw-recording-now = Recording…
daw-release = Release
daw-remove = Remove { $name }
daw-remove-chord = Remove { $chord }
daw-rename = Rename…
daw-repeat-it = Repeat it
daw-rows = Rows
daw-saved = Saved { $name }
daw-second-filter = Second filter
# How the sound is played: glide, legato, how many notes at once. Not "playing now".
daw-section-playing = Playing
# How much of the sound goes to the shared echo.
daw-send-echo = Echo
# How much of the sound goes to the shared reverb.
daw-send-hall = Hall
daw-sent-to = Sent to
daw-sets-every-level-and-tone-from = Sets every level and tone from what each sound plays
daw-shape = Shape
daw-slides-from-note-to-note = Slides from note to note
daw-solo-button = Solo { $name }
daw-solo-short = S
daw-song = Song
daw-song-level = Song level
daw-song-name = Song name
daw-songs = Songs
daw-sounds = Sounds
daw-stage-parts = Where each part stands: left to right, and how far back
daw-stage-players = Where each player sits, the microphone at the front
daw-start-from-a-style = Start from a style…
daw-stays-the-same-as-this = stays the same as this
daw-stop-and-keep-it = Stop and keep it
daw-sweep = Sweep
daw-tempo-value = { $bpm } beats a minute
daw-that-can-t-be-done-here = That can’t be done here
daw-that-song-did-not-open = That song did not open
daw-that-sound-isn-t-here = That sound isn’t here
daw-the-console-s = The console’s
# The musical notes, as a file for other programs.
daw-the-notes = The notes
# The pad of the drum machine that is chosen.
daw-the-pad = The pad
daw-the-whole-song = The whole song
daw-these-chords-play-in = These chords play in { $part }.
daw-these-chords-play-in-places = These chords play in { $count } places.
daw-these-speakers = These speakers
daw-they-move = They move { $name }.
daw-this-row-plays-recordings = This row plays recordings.
daw-this-song-has-no-chords-yet = This song has no chords yet.
daw-this-sound-has-all-the-patterns = This sound has all the patterns it can hold
daw-touch = Touch
daw-track-pattern = { $state ->
        [empty] { $name } in { $part }, nothing yet
       *[other] { $name } in { $part }, { $pattern }
    }
daw-transition = Transition…
daw-tune = Tune
daw-undo-brings-your-mix-back = { $name }. Undo brings your mix back
# What a part of the song with no name is called.
daw-unnamed-part = Part
daw-what-they-move = What they move
daw-where-they-play = Where they play
daw-which-model = Which model
daw-whole-kit = Whole kit
daw-whole-song = Whole song
daw-wider = Wider
daw-width = Width
daw-writing-a-song = Writing a { $name } song…
daw-your-remix-is-the-arrangement-now = Your remix is the arrangement now. Undo brings the old one back

## Districts

districts-a-sound-of-your-choice = A sound of your choice
districts-add-effect = Add an effect
districts-add-part = Add a part
districts-add-sound = Add a sound
districts-colour = Colour
districts-effects = Effects
districts-filter = Filter
districts-level = Level
districts-master = Master
districts-movement = Movement
# Musical notes.
districts-notes = Notes
# The parts of the song, such as verses.
districts-parts = Parts
districts-playing = Playing
districts-shape = Shape
districts-shared = Shared
districts-shared-effects = Shared effects
districts-song = Song
districts-sound = Sound
districts-source = Source
districts-tone = Tone

## Export

export-16-bit = 16-bit
export-24-bit = 24-bit
export-32-bit = 32-bit
export-44-1-khz = 44.1 { -khz }
export-48-khz = 48 { -khz }
export-96-khz = 96 { -khz }
export-as-it-is = As it is
export-as-played = As they are played
export-as-written = As they are written
export-auto = Auto
export-bars-to = { $part }, bars { $from } to { $to }
export-before-master = Pre-master
export-both = Both
export-bwf-bext = BWF (bext)
export-clipping = { $count ->
        [one] It was too loud in one place and the peak was cut.
       *[other] It was too loud in { $count } places and those peaks were cut.
    } Turn the song’s level down, or choose 32-bit.
export-cut = Cut
export-daw = DAW & projects
export-dawproject-about = Open format, both ways
export-each-sound = Each sound
export-each-sound-about = A file for every sound
export-file-mastered = mastered stems
# The musical notes, as a file for other programs.
export-file-notes = the notes
export-file-song = the song
export-file-stems = a file for each sound
export-file-video = a video
# A bar of music, a measure.
export-from-bar = From bar
export-getting-ready = Getting ready
export-go = Export
export-how-far-it-is = How far it is
export-how-the-song-is-finished-it = How the song is finished. It is part of the song, so you hear it
    here too
export-it-could-not-be-made = It could not be made: { $error }
export-live-about = Live 12 set (.als)
export-make-it = Make it
export-master = Master
export-midi = MIDI
export-midi-files = MIDI files
export-move-about = 4×8 sketch set (.abl)
export-mp4 = MP4
export-musicxml = MusicXML
export-one = One
export-one-each = One for each sound too
# What is being made now, and how much of it is done.
export-progress = { $doing }, { $done }
export-quality = Quality
export-range = { $count ->
        [one] Bar { $from }
       *[other] Bars { $from } to { $to }
    }
export-rate = Rate
export-rings10 = Rings 10 s
export-rings30 = Rings 30 s
export-saved = Saved { $name }
export-some-of-its-pictures-did-not = Some of its pictures did not load, and are not in the video.
export-sound = Sound
export-stage-building-ableton-live-set = Building Ableton Live set
export-stage-building-ableton-move-set = Building Ableton Move set
export-stage-building-dawproject = Building DAWproject
export-stage-choose-what-to-make = Choose what to make.
export-stage-drawing-the-video = Drawing the video
export-stage-loading-the-pictures = Loading the pictures
export-stage-loading-the-video = Loading the video
export-stage-making-the-sound = Making the sound
export-standard = Standard
export-stems = Stems
export-stop = Stop
export-stopped-nothing-was-saved = Stopped. Nothing was saved.
export-summary = { $tail ->
        [yes] { $duration } and the end ringing out.
       *[other] { $duration }.
    } { $files }.{ $estimate ->
        [none] { "" }
        [stems] { " " }About { $size }, less where a sound is silent.
       *[other] { " " }About { $size }.
    }
export-the-end = The end
export-the-export-stopped = The export stopped: { $error }
export-the-export-was-stopped = The export was stopped
# The musical notes, as a file for other programs.
export-the-notes = The notes
export-the-notes-about = For other music programs
export-the-song = The song
export-the-song-about = One file, as you hear it
export-the-video-did-not-load = the video did not load
export-the-whole-song = The whole song
export-through-master = Through master
export-title = Export
# A bar of music, a measure.
export-to-bar = To bar
export-video = Video
export-video-about = The pictures with the song
export-video-format = Video format
export-wav-tags = WAV tags
export-webm = WebM
export-what = What
# A bar of music, a measure.
export-which-bars = Which bars
export-whole-song = The whole song
export-written-as = Written as

## Files

files-cannot-read = Stellate can’t read { $files }
# Shown under the pointer while a sound file is held over the page.
files-drop-in-row = Bar { $bar }, { $name }
files-drop-new-row = Bar { $bar }, a new row
files-drop-on-pad = { $name }, as its sample
files-drop-on-sound = { $name } plays it
files-dropped-in-row = { $count ->
    [one] { $files } starts at bar { $bar }
   *[other] { $files } start at bar { $bar }
    }
files-dropped-on-pads = { $count ->
    [one] { $files } is on { $pads }
   *[other] { $files } are on { $pads }
    }
files-dropped-on-sound = { $name } plays { $files }
files-is-kept-under-songs-yours = { $name } is kept, under Songs, Yours
files-is-on = { $name } is on { $track }
files-is-open-undo-brings-the-last = { $name } is open. Undo brings the last one back
files-it-couldn-t-be-kept = It couldn’t be kept: { $error }
files-it-couldn-t-be-saved = It couldn’t be saved: { $error }
files-link-copied = { $audio ->
        [yes] The link is copied. It contains the song without its recordings.
       *[other] The link is copied. It has the whole song in it.
    }
files-making-the-disk = Making the disk…
files-not-saved = Not saved
files-opened-tracks-notes-undo-brings-the = { $name } opened ({ $count ->
        [one] one track
       *[other] { $count } tracks
    }, { $count2 ->
        [one] one note
       *[other] { $count2 } notes
    }). Undo brings the last one back
files-reading = Reading { $name }
files-save-error = It couldn’t be saved: { $error }
files-saved-the-picture-has-the-song = Saved { $name }. The picture has the song in it
files-song-name = Song name
files-stellate-can-t-open = { -short-brand } can’t open { $name }
files-that-dawproject-could-not-be-read = That DAWproject could not be read
files-that-file-has-no-song-in = That file has no song in it
files-that-link-has-no-song-in = That link has no song in it
files-that-picture-has-no-song-in = That picture has no song in it
files-the-link-could-not-be-copied = The link could not be copied
files-the-song-has-all-the-rows = The song has all the rows it can have
files-this-song-is-too-long-for = This song is too long for a link. Save it as a disk
files-this-song-won-t-go-in = This song won’t go in a link: { $error }

## Finder

finder-is-gone = { $value } is gone
finder-search =
    .aria-label = Find
    .placeholder = Find anything
finder-throw-away = Throw { $name } away
finder-throw-away-for-good = Throw { $name } away for good?
finder-where-it-stands-on-the-plane = Where it stands on the plane

## Folder

folder-africa = Africa
folder-aging = Aging
folder-aging-machines = Aging machines
folder-ambient-and-experiment = Ambient and experiment
folder-analogue = Analogue
folder-asia = Asia
folder-bands = Bands
# Bass guitars and basses.
folder-bass = Bass
folder-beats-and-lines = Beats and lines
folder-bent-and-shaped-waves = Bent and shaped waves
folder-blues-country-and-folk = Blues, country and folk
folder-bowed-strings = Bowed strings
folder-brass = Brass
folder-breaks-and-bass = Breaks and bass
folder-building = Building
folder-building-sounds = Building sounds
folder-built-from-parts = Built from parts
folder-cabinets = Cabinets
folder-chains = Chains
# Commands for the sound chips of old games.
folder-chips = Chips
folder-chords = Chords
folder-classical-and-early = Classical and early
folder-creatures-and-chaos = Creatures and chaos
folder-dances-marches-and-brass = Dances, marches and brass
folder-demo-songs = Demo songs
# Distortion.
folder-drive = Drive
folder-drones = Drones
folder-drum-kits = Drum kits
folder-drums = Drums
folder-dynamics = Dynamics
# Two schools of synthesizer in the United States: the coasts.
folder-east-and-west = East and west
folder-echo = Echo
folder-effect-circuits = Effect circuits
folder-effects-and-mix = Effects and mix
folder-examples = Examples
folder-files = Files
folder-filter = Filter
folder-finding-the-way = Finding the way
folder-fm = FM
folder-folk-of-europe = Folk of Europe
folder-follow-along = Follow along
folder-for-keyboard = For keyboard
folder-for-lute-and-guitar = For lute and guitar
folder-for-organ = For organ
folder-for-recordings = For recordings
folder-for-strings = For strings
# Music written for singers.
folder-for-voices = For voices
# A folder that holds things from one letter, name or year to another: A to F.
folder-from-to = { $first } to { $last }
folder-grooves = Grooves
folder-guitar = Guitar
folder-hip-hop = Hip-hop
folder-house-and-techno = House and techno
folder-instruments = Instruments
folder-jazz = Jazz
# Pianos, organs and other instruments with keys.
folder-keys = Keys
folder-latin-and-caribbean = Latin and Caribbean
folder-learning = Learning
folder-lessons = Lessons
folder-loops = Loops
folder-mallets = Mallets
# Changes made to notes by formula.
folder-mangles = Mangles
folder-melody-and-harmony = Melody and harmony
folder-middle-east-and-maghreb = Middle East and Maghreb
folder-mixing-and-parts = Mixing and parts
folder-modelled-instruments = Modelled instruments
folder-modulation = Modulation
# Commands for settings that change over time.
folder-movement = Movement
folder-neural-cubes = Neural cubes
# Pieces a neural sound is built from.
folder-neural-parts = Neural parts
# Commands that write notes.
folder-notes = Notes
folder-old-machines = Old machines
# Single layers of a sound.
folder-operators = Operators
folder-optical-toys = Optical toys
folder-organs-and-reeds = Organs and reeds
folder-own = Your { $shelf }
folder-panels = Panels
folder-patterns = Patterns
folder-pianos-and-keys = Pianos and keys
# Effects that change how high a sound is.
folder-pitch = Pitch
# Commands that start and stop the song.
folder-playing = Playing
folder-plucked-strings = Plucked strings
folder-pop = Pop
folder-punk-goth-and-metal = Punk, goth and metal
# Commands for recording sound.
folder-recording = Recording
folder-recordings = Recordings
folder-rhythm = Rhythm
folder-rock = Rock
folder-sampled = Sampled
# Music for films and games.
folder-screen = Screen
folder-song = Song
folder-soul-funk-and-gospel = Soul, funk and gospel
folder-space = Space
folder-spectra-and-grains = Spectra and grains
folder-strings = Strings
folder-struck-bars-and-skins = Struck bars and skins
folder-synth = Synth
folder-tape-and-grain = Tape and grain
folder-texture = Texture
folder-things-to-play-with = Things to play with
folder-titles-and-television = Titles and television
folder-to-start-with = To start with
folder-video = Video
# Singing sounds.
folder-voice = Voice
# Singing sounds.
folder-voices = Voices
folder-waves = Waves
folder-wavetable = Wavetable
# Effects that make a sound old: tape, vinyl.
folder-wear = Wear
folder-wipes-and-mirrors = Wipes and mirrors
folder-woodwind = Woodwind

## Freeform

freeform-add-a-group-in-where-it = Add a group in Where it goes for VCA faders
freeform-add-marker-at = Add marker at { $time }
freeform-add-send-bus = Add send bus
freeform-audio = Audio
freeform-beats = Beats
freeform-buses = { $fxCount } / { $maxFx } buses
freeform-clear = Clear
freeform-click-to-add-warp-marker-src = Click to add warp marker [src -> dst]
freeform-clip = Clip
freeform-clip-at = { $name } · { $time }
# Musical notes that are not tied to the beat.
freeform-continuous-notes = Continuous Notes
freeform-default-group = Group { $index }
# A point of the time warp. Both numbers are on the clip's own clock.
freeform-double-click-to-remove = { $time } plays { $plays }. Double-click to remove
freeform-duration = { $base ->
        [BEATS] Dur { $value } b
       *[other] Dur { $value } s
    }
freeform-fade-curve = Fade curve
freeform-fade-in = Fade in
freeform-fade-out = Fade out
freeform-fps = { $value } fps
freeform-free = Free
freeform-free-form-clips-lane = Free-form clips lane
freeform-free-form-midi-note-editor = Free-form MIDI note editor
freeform-gain = Gain
freeform-grid = Grid
freeform-group-vca = { $name } VCA
# $base is the clock the clips keep: BEATS, SEC or SMPTE.
freeform-heading = { $kind ->
    [audio] Free-Form Audio · { $base }
   *[midi] Free-Form MIDI · { $base }
    }
freeform-live-metering-awaits-wasm-rebuild = Live metering awaits WASM rebuild
freeform-loop = Loop
freeform-loudness = Loudness
freeform-marker = Marker
freeform-markers = Markers
freeform-mastering-loudness-and-phase-meters = Mastering loudness and phase meters
# The middle of a stereo sound (what both sides share), not the middle of the pitches.
freeform-meter-mid = Mid
# The sides of a stereo sound (what the two sides do not share).
freeform-meter-side = Side
freeform-midi = MIDI
freeform-mute = Mute
freeform-none = None
freeform-notes-click-lane-to-add-double = { $count ->
        [one] One note · click lane to add, double-click note to remove
       *[other] { $count } notes · click lane to add, double-click note to remove
    }
freeform-offset = Offset { $value }
freeform-phase = Phase
freeform-pitch = Pitch
freeform-pre = Pre { $value }
freeform-rate = Rate
# How many times as fast the clip plays.
freeform-rate-times = { $rate }x
freeform-remove-note = { $note } @ { $time } (double-click to remove)
freeform-resize-clip-end = Resize clip end
freeform-seconds = Seconds
freeform-smpte = SMPTE
freeform-smpte-frame-rate = SMPTE frame rate
freeform-split = Split
freeform-start = Start { $time }
freeform-timebase = Timebase
freeform-timeline-markers = Timeline markers ({ $tb })
freeform-timeline-ruler = Timeline ruler
freeform-toggle-pre-post-fader-send-for = Toggle Pre/Post-fader send for Bus { $value }
# A track of the song: one instrument and its notes.
freeform-track-vca = Track VCA
freeform-track-vca-group = Track VCA group
freeform-trim-start-non-destructive-offset = Trim start (non-destructive offset)
freeform-vca-buses = VCA & Buses
freeform-warp-points = { $count ->
        [one] One warp point
       *[other] { $count } warp points
    }

## Grid

grid-less = Less
grid-less-of = Less of { $name }
grid-more-of = More of { $name }

## Harmony

# Which note of the chord is lowest: the 2nd, 3rd or 4th of them.
harmony-1st = 1st
harmony-2nd = 2nd
harmony-3rd = 3rd
harmony-adds-it-after = Adds it after
harmony-as-it-is = As it is
harmony-bass = Bass
# The lowest note of a chord.
harmony-bass-note = Bass note
harmony-beats = { $count ->
    [one] { $chord }, { $numeral }, one beat
   *[other] { $chord }, { $numeral }, { $count } beats
    }
harmony-borrowed-from = Borrowed from { $name }
# What a press on a chord does.
harmony-changes = Changes { $chord }
harmony-changes-this-one = Changes this one
harmony-chords = Chords
harmony-chords-along-the-part = Chords along the part
harmony-chords-that-fit = Chords that fit
harmony-circle-of-fifths = Circle of fifths
harmony-different-chords-for = Different chords for { $part }
harmony-does-adds-it = Adds it
harmony-does-changes = Changes…
harmony-does-hears-it = Hears it
harmony-drag-it-to-another-place-its = Drag it to another place. Its right edge sets how long it lasts
harmony-follow-as-written = As written
harmony-follow-by-semitones = By semitones
# The notes of the chord that is playing.
harmony-follow-chord-notes = Chord notes
harmony-follow-in-the-scale = In the scale
harmony-hear-them-round = Hear them round
harmony-held-bass = Held bass
harmony-held-under-the-rest = Held under the rest
harmony-how-each-sound-follows = How each sound follows
harmony-how-follows-the-chords = How { $name } follows the chords
harmony-how-many-beats = { $count ->
        [one] One beat
       *[other] { $count } beats
    }
harmony-in = In { $value } { $name }
harmony-in-the-key = { $chord }, in the key
harmony-inversion = Inversion
# The key the music is in, such as D minor.
harmony-key = Key
harmony-kind = Kind
harmony-kind-add-9 = Add 9
harmony-kind-aug = Aug
harmony-kind-dim = Dim
harmony-kind-fifth = Fifth
harmony-kind-half-dim = Half dim
harmony-kind-major = Major
harmony-kind-major-7 = Major 7
harmony-kind-minor = Minor
harmony-kind-minor-6 = Minor 6
harmony-kind-minor-7 = Minor 7
harmony-kind-minor-9 = Minor 9
harmony-kind-sus-2 = Sus 2
harmony-kind-sus-4 = Sus 4
harmony-known-progressions = Known progressions
harmony-lattice = Lattice
harmony-lattice-of-fifths-and-thirds = Lattice of fifths and thirds
harmony-length-of = Length of { $name }
# The lowest note of a chord.
harmony-lowest-note = Lowest note
harmony-make-every-sound-follow = Make every sound follow
harmony-no-chords-yet = No chords yet
harmony-none = None
harmony-numeral-inverted = { $inversion ->
    [1] { $numeral }, 1st inversion
    [2] { $numeral }, 2nd inversion
   *[3] { $numeral }, 3rd inversion
    }
harmony-often-after = Often after { $name }
harmony-only-changes-now = Only { $part } changes now
# A part of the song, such as a verse.
harmony-part = Part
harmony-press-one-in-the-pictures-to = Press one in the pictures to start.
harmony-pressing-a-chord = Pressing a chord
harmony-pressing-a-chord-below = Pressing a chord below
harmony-repeat-it = Repeat it
# The lowest note is the one the chord is built on.
harmony-root = Root
harmony-root-below = Root below
# A musical scale, such as major.
harmony-scale = Scale
# The notes of a chord move as little as they can to the next chord.
harmony-smooth-voices = Smooth voices
harmony-stop = Stop
harmony-the-notes-of-each-chord-drag = The notes of each chord. Drag one up or down
harmony-these-chords-play-in-places-this = These chords play in { $count } places. This gives this part
    its own
harmony-this-chord = This chord
harmony-this-song-has-no-chords-yet = This song has no chords yet.
harmony-to-start = To start
harmony-voice-leading = { $count ->
        [0] All in the key.
        [one] { $notes } is outside the key.
       *[other] { $notes } are outside the key.
    }{ $motion ->
        [none] { "" }
        [held] { " " }To { $next }, every note stays in place.
       *[some] { " " }{ $stay ->
            [0] To { $next }, every note moves.
            [one] To { $next }, one note stays in place.
           *[other] To { $next }, { $stay } notes stay in place.
        } { $most ->
            [one] The largest move is one semitone.
           *[other] The largest move is { $most } semitones.
        }
    }
# One of the notes that sound together in a chord.
harmony-voice-of = Voice { $index } of { $name }

## Host

host-error-at-line = Line { $line }: { $error }

## Io

io-active = Active
io-add-bus = Add bus
io-arm = Arm
io-arm-2 = ARM
# Tracks that will be recorded.
io-armed-tracks = Armed Tracks
io-audio-input = Audio Input { $index }
io-audio-interface = Audio interface
io-audio-interface-2 = Audio Interface
io-audio-output = Audio Output { $index }
io-audio-output-device = Audio output device
io-browser-audio = Browser audio (output routing supported)
io-browser-audio-backend = Browser audio backend
io-buffer = Buffer
io-buffer-size = Buffer size
# A bus routes one or more audio channels to a shared destination.
io-bus-name = { $dir ->
        [in] New input bus name
       *[other] New output bus name
    }
io-bus-width = Bus width
# A channel of the sound card, in a small label.
io-channel = Ch { $channel }
io-channels = Ch { $first }–{ $last }
io-clock = Clock
io-could-not-switch-browser-output-device = Could not switch browser output device
io-cue = { $name } Cue { $letter }
io-cue-a = Cue A
io-cue-b = Cue B
# A sample is one of the 48,000 numbers a second that sound is made of. Not a recording.
io-delay = { $count ->
    [one] { $count } sample ({ $ms } { -ms })
   *[other] { $count } samples ({ $ms } { -ms })
    }
io-delay-measured = { $how ->
    [guessed] { io-delay }, estimated
   *[measured] { io-delay }, calibrated
    }
io-e-g-outboard-7-8 = e.g. Outboard 7-8
io-e-g-vocals-3-4 = e.g. Vocals 3-4
io-external-hardware-insert-ping = External Hardware Insert & Ping
io-full-pdc-65-536-spl-cap = Full PDC (65,536 spl cap)
io-hardware-insert-ping = Hardware insert ping
io-hardware-insert-return-bus = Hardware insert return bus
io-hardware-insert-send-bus = Hardware insert send bus
# Sends a click out and listens for it to come back. $result is the delay.
io-hardware-ping = Hardware ping: { $result }
io-i-o-patchbay = I/O Patchbay
io-in = IN
io-in-number = In { $index }
io-input-bus = Input Bus
io-input-bus-2 = { $name } input bus
io-input-buses-up-to-32-ch = Input Buses (up to 32 ch)
io-khz = { $value } { -khz }
io-limit = Limit
io-loopback-unavailable = Loopback unavailable
io-low-latency-mode-limit-in-milliseconds = Low Latency Mode limit in milliseconds
io-low-latency-ms = Low Latency { $value } { -ms }
io-low-latency-off = Low Latency: OFF
io-low-latency-on = Low Latency: ON
io-main = Main
io-measuring = Measuring…
io-midi-inputs-outputs-clock-mpe = MIDI Inputs, Outputs, Clock & MPE
io-midi-routing = MIDI routing
io-monitor = Monitor
io-monitor-mode = { $name } monitor mode
io-mono = Mono
io-mpe = MPE
io-ms = { $value } { -ms }
io-name = { $title } { $index } name
io-native-audio-backend = Native audio backend
io-no-devices = Default system audio (no devices can be listed here)
io-no-external-midi-ports-detected-yet = No external MIDI ports detected yet. Connect a MIDI device and
    click Scan Devices.
io-none = None
io-not-calibrated = Not calibrated
io-offset-ms = Offset { -ms }
io-out = OUT
io-out-number = Out { $index }
io-output = Output
io-output-bus = Output Bus
io-output-bus-2 = { $name } output bus
io-output-cue-buses-up-to-32 = Output & Cue Buses (up to 32 ch)
io-output-device-updated = Output device updated
io-pdc-active = PDC Active
io-ping-hardware = Ping Hardware
io-rate = Rate
io-remove = Remove { $name }
io-return-bus = Return Bus
io-round-trip = Round-Trip
io-routes-a-track-insert-through-an = Routes a track insert through an outboard send/return pair and
    measures impulse round-trip latency for sample-accurate PDC alignment.
io-sample-rate = Sample rate
io-scan-devices = Scan Devices
io-send-bus = Send Bus
io-spl = { $value } spl
io-stereo = Stereo
io-sync = Sync
io-system-audio = Using default system audio
io-system-default = System Default
io-timing-offset-ms = { $name } timing offset { -ms }
# A track of the song: one instrument and its notes.
io-track = Track
io-track-routing-arm-monitoring-headphone-cues = Track Routing, Arm, Monitoring & Headphone Cues
io-track-routing-matrix = Track routing matrix
io-up-to-32-physical-input-output = { $value }. Up to 32 physical input & output channels.

## Land

land-and-what-moves-them = And what moves them
land-as-large-as-life = As large as life
land-its-tempo-and-key-and-new-open-and-keep = Its tempo and key, and new, open and keep
# How many notes a sound can play at once.
land-its-voices = Its voices
land-moves-to-hold-while-it-plays-and-the-keys = Moves to hold while it plays, and the keys
land-perform = Perform
land-record-and-edit = Record and edit
land-take-it-cut-it-fit-it-to-the-bars = Take it, cut it, fit it to the bars
land-the-instrument = The instrument

## Map

map-age = Age
map-all-the-others = All the others
map-audio = Audio
map-before-the-effects = Before the effects
map-colour = Colour
map-compressor = Compressor
map-desk = Desk
map-drive = Drive
map-glue = Glue
map-grit = Grit
map-how-it-plays = How it plays
map-its-knobs = Its knobs
map-limiter = Limiter
map-mute = Mute
map-solo = Solo
map-tape = Tape
# The pad of the drum machine that is chosen.
map-the-pad = The pad
# A track of the song: one instrument and its notes.
map-the-track = The track
map-the-whole-song = The whole song
map-width = Width

## Meter

meter-aksak223 = 7/8 Aksak (2+2+3)
meter-aksak322 = 7/8 Aksak (3+2+2)
meter-aksak98 = 9/8 Aksak (2+2+2+3)
meter-clave32 = 16/16 Son Clave (3+3+4+2+4)
meter-cycle = { $cycle } { $grouping }
meter-free-pulse = Unmetered (Free pulse)
meter-free-short = Free
meter-menu = Time signature & cycle…
meter-standard34 = 3/4 Waltz
meter-standard44 = 4/4 Common
meter-standard54 = 5/4 (3+2)
meter-standard68 = 6/8 Compound (3+3)
meter-tala-jhaptal = Jhaptal (2+3+2+3)
meter-tala-rupak = Rupak (3+2+2)
meter-tala-teental = Teental (4+4+4+4)
meter-title = Time signature & cycle
meter-tresillo = 8/8 Tresillo (3+3+2)

## Mixer

mixer-a-new-group = A new group
mixer-amount = Amount
mixer-drag-it-earlier-or-later-or = Drag it earlier or later, or use the arrows
mixer-drag-it-to-where-it-should = Drag it to where it should go
mixer-drag-sounds-here-to-turn-them = Drag sounds here to turn them up and down together
mixer-effect = Effect
mixer-effect-switch-on-track = { $effect } on { $track }
mixer-effects = Effects
mixer-empty-drag-sounds-onto-it-in = Empty. Drag sounds onto it in Where it goes.
mixer-eq = EQ
mixer-eq-of = EQ, { $name }
mixer-goes-to = { $name } goes to
mixer-how-much-of-it-goes-on = How much of it goes on into the next one
mixer-ignores-bass = { $name } ignores bass
mixer-in = In { $name }
mixer-into = { $from } into { $to }
mixer-it-plays = It plays
mixer-it-takes-no-notice-of-what = It takes no notice of what is under this
mixer-its-own-instrument = Its own instrument
mixer-itself = Itself
mixer-level = { $name } level
mixer-listens-to = Listens to
mixer-m = M
mixer-mute-button = Mute { $name }
mixer-name-of-the-group = Name of the group
mixer-new-group = New group
mixer-nothing = Nothing
mixer-off = Off
mixer-on = On
mixer-order = Order
mixer-order-hint = { $count ->
        [one] { $name }, { $index } of one
       *[other] { $name }, { $index } of { $count }. The left and right arrows move it
    }
mixer-order-of-the-shared-effects = Order of the shared effects
mixer-place = Place
mixer-rename = Rename…
mixer-rename-or-remove-it = Rename or remove it
mixer-s = S
mixer-s-instrument = { $name }’s instrument
mixer-sent-to = Sent to
# Solo means listen to this track alone. $name is the track name.
mixer-solo-button = Solo { $name }
mixer-the-whole-song = The whole song
# Ducking lowers the track when another source plays.
mixer-track-routing = { $route ->
        [instrument] { $track } plays { $destination }’s instrument
       *[output] { $track } goes to { $destination }
    }{ $ducking ->
        [yes] , ducked by { $sources }
       *[other] { "" }
    }
mixer-vca = VCA { $value }
mixer-what-it-listens-for = What it listens for
mixer-where-goes = Where { $name } goes
mixer-where-it-goes = Where it goes
mixer-whole-song = Whole song

## Mixing

# This effect goes down while another sound plays. What follows is a menu of sounds.
mixing-ducked-by = Ducked by
mixing-group = Group { $index }
mixing-high = High
mixing-its-sounds-go-to-the-song = its sounds go to the song
# The last stop of a track's chain of effects: its level in the mixer.
mixing-level = Level
mixing-low = Low
mixing-low-cut = Low cut
mixing-middle = Middle
mixing-middle-at = Middle at
mixing-opened-by = Opened by
mixing-second-input = Second input
# The effects all tracks share.
mixing-sends = Sends
mixing-speaks-with = Speaks with

## Moves

moves-a-wave-that-moves = A wave that moves
moves-add-a-wave = Add a wave
moves-all-through-the-song = All through the song
moves-amount = Amount
moves-builds-then-drops = Builds, then drops
moves-can-bright = Bright
moves-can-drive = Drive
moves-can-edge = Edge
moves-can-loudness = Loudness
moves-can-pitch = Pitch
moves-can-place = Place
moves-can-pulse-width = Pulse width
moves-can-through-the-cube-x = Through the cube, X
moves-can-through-the-cube-y = Through the cube, Y
moves-can-through-the-cube-z = Through the cube, Z
moves-falls = Falls
moves-in-time = In time
moves-intro = { $wave ->
        [yes] { $name } stays as it is all through the song. Add a line to change a setting from bar to bar, or a wave to keep one moving.
       *[other] { $name } stays as it is all through the song. Add a line to change a setting from bar to bar.
    }
moves-line = Line
moves-movement = { $value }, Movement
moves-nothing-moves-yet = Nothing moves yet
moves-options-for-the-wave-on = Options for the wave on { $name }
moves-press-to-add-a-point-drag = Press to add a point. Drag it to move it, press it twice to take it
    away.
moves-rises = Rises
moves-run-on-through-the-notes = Run on through the notes
moves-shape = Shape
moves-speed = Speed
moves-start-again-with-each-note = Start again with each note
moves-the-wave-on = The wave on { $name }
moves-two-waves = Two waves
moves-up-and-back = Up and back
moves-wave = Wave

## Moving

moving-add = Add
moving-add-one-after = Add one after
moving-all-of-it = All of it
moving-begin-again-with = Begin again with
moving-draw-it-in-points = Draw it in points
moving-envelope = Envelope
moving-envelope-left-and-right-choose-a = Envelope. Left and right choose a point; with Shift they
    change its time, and up and down its level.
moving-fewer = Fewer
moving-free-envelope = Free envelope
moving-from-here = From here
moving-from-to = { $source } to { $target }
moving-goes-back-to = Goes back to
moving-goes-on-to-when-let-go = Goes on to, when let go
moving-going-round = Going round
moving-hold-here = Hold here
moving-how-far = How far, { $what }
moving-how-many-ticks = How many ticks
moving-it-waits-here-while-the-key = It waits here while the key is down
moving-kinds-envelopes = Envelopes
moving-kinds-every-layer = Every layer
moving-kinds-filter = Filter
moving-kinds-grit = Grit
moving-kinds-its-effects = Its effects
moving-kinds-level-and-place = Level and place
moving-kinds-loudness = Loudness
moving-kinds-shared-effects = Shared effects
moving-kinds-speech = Speech
moving-kinds-the-choir = The choir
moving-kinds-the-picture = The picture
moving-kinds-the-rack = The rack
moving-kinds-the-singer = The singer
moving-kinds-the-ticks = The ticks
moving-kinds-the-waves = The waves
moving-layer = Layer
moving-layer-named = { $name } { $index }
moving-layer-number = Layer { $index }
moving-loops-again-and-again = Again and again
moving-loops-no = No
moving-loops-stay-at-the-end = Stay at the end
moving-loops-there-and-back = There and back
moving-more = More…
moving-more-to-move = More to move
# Chosen when the list of ticks does not loop.
moving-no-tick = No
moving-notes-levels-and-tones-that-change = Notes, levels and tones that change many times a second.
    Begin with one.
moving-nothing-moves-this-sound-by-itself = Nothing moves this sound by itself. Add a wave, a key or a
    hand to move any setting.
moving-only-as-much-as = Only as much as
moving-only-as-much-as-for = Only as much as, for { $value }
moving-point = Point { $index }
# One point of the picture of how a note rises and dies. $level is a percentage.
moving-point-at = Point { $index }, { $time }, { $level }
moving-point-attack = Attack { $time }
moving-point-decay = Decay { $time }, hold { $level }
moving-point-release = Release { $time }
moving-points = Points
moving-press-to-begin = Press to begin
moving-remove = Remove { $what }
moving-shape = Shape
moving-shapes-attack-decay-hold = Attack, decay, hold
moving-shapes-bounce = Bounce
moving-shapes-long-tail = Long tail
moving-shapes-pluck = Pluck
moving-shapes-pulse = Pulse
moving-shapes-stairs = Stairs
moving-shapes-swell = Swell
moving-src-a-step-lane = A step lane
moving-src-chance = Chance
moving-src-finger-slide = Finger slide
moving-src-free-envelope = Free envelope
moving-src-how-hard = How hard
moving-src-how-it-is-let-go = How it is let go
moving-src-loudness-envelope = Loudness envelope
moving-src-mod-wheel = Mod wheel
moving-src-pitch-bend = Pitch bend
moving-src-pressure = Pressure
moving-src-the-singer = The singer
moving-src-the-song-s-wave = The song’s wave
moving-src-wave-1 = Wave 1
moving-src-wave-2 = Wave 2
moving-src-wave-3 = Wave 3
moving-src-wave-4 = Wave 4
# How high the key on the keyboard is.
moving-src-which-key = Which key
# Ready-made moves for the start of a note.
moving-start-buzz-bass = Buzz bass
moving-start-falling-tom = Falling tom
moving-start-late-vibrato = Late vibrato
moving-start-major-chord = Major chord
moving-start-minor-chord = Minor chord
moving-start-noise-snare = Noise snare
moving-start-pluck = Pluck
moving-start-pulse-sweep = Pulse sweep
moving-start-wave-bass = Wave bass
moving-take-the-ticks-off = Take the ticks off
moving-the-free-envelope-moves-nothing-until = The free envelope moves nothing until a route uses it.
moving-tick = Tick { $index }
moving-tick-by-tick = Tick by tick
moving-ticks-bend = Bend
moving-ticks-cube-x = Cube X
moving-ticks-cube-y = Cube Y
moving-ticks-cube-z = Cube Z
moving-ticks-help = { $name }, a bar for each tick. Drag across to draw
moving-ticks-level = Level
# Musical notes.
moving-ticks-notes = Notes
moving-ticks-pulse-width = Pulse width
moving-ticks-tone-or-noise = Tone or noise
moving-to-here = To here
moving-upside-down = Upside down
# A slow wave that moves a setting.
moving-wave = Wave { $index }
moving-what-it-moves = What it moves
moving-what-moves-it = What moves it
moving-what-moves-what = What moves what
moving-which-envelope = Which envelope
moving-which-ticks = Which ticks

## Near

near-bright = Bright
near-colour = Colour
near-filter = Filter
near-how-it-plays = How it plays
near-level = Level
near-shape = Shape of { $name }
near-tune = Tune

## Notes

notes-a-value-for-each-cell-drag = { $name }, a value for each cell. Drag across it to draw
notes-add-notes-here = Add notes here
notes-all = All
# A bar of music, a measure.
notes-bar = Bar
notes-beat = Beat
# A tool for painting a sequence of notes.
notes-brush = Brush
notes-brush-drums = Drag to paint hits on any row
notes-brush-help = Drag to paint notes on the grid
notes-chance = Chance
notes-clear-row = Clear
notes-clear-the-row = Clear the row
notes-copy = Copy
notes-cut = Cut
notes-delete = Delete
notes-doesn-t-play-in = { $name } doesn’t play in { $part }.
notes-double = Double
notes-drum-grid = Drum grid
notes-duplicate = Duplicate
notes-earlier = Earlier
notes-eraser = Eraser
notes-eraser-drums = Drag over hits to remove them
notes-eraser-help = Drag over notes to remove them
notes-fill-2-steps = 2 steps
# Follows "Hit every": a hit of the drum on every beat, on every step.
notes-fill-beat = Beat
notes-fill-beats-2-and-4 = Fill beats 2 and 4
# Puts a hit of this drum on every step. A step is the smallest square of the grid.
notes-fill-every-2-beats = Fill every 2 beats
notes-fill-every-2-steps = Fill every 2 steps
notes-fill-every-beat = Fill every beat
notes-fill-every-step = Fill every step
notes-fill-shift-or-clear = Fill, shift or clear { $value }
notes-fill-step = Step
notes-fill-window = Fill the window with the notes
notes-fit = Fit
# Join two notes into a single note.
notes-glue = Glue
notes-glue-help = Press a note to join it to the next one
notes-grid-help = { $grid }. Number keys choose a tool. Arrows move what is selected, Delete removes it.
notes-half-beat = Half beat
notes-hear-it-and-choose-its-row = Hear it, and choose its row
notes-hit-every = A hit every
notes-how-loud-each-one-is = How loud each one is
notes-how-often-it-plays = How often it plays
notes-in-key = In the key
notes-in-use = In use
notes-join = Join
notes-later = Later
notes-loud = Loud
notes-loudness = Loudness
notes-loudness-drums = Drag a hit up or down
notes-loudness-help = Drag a note up or down
notes-make-different = Make this one different
# Musical notes.
notes-notes = Notes
notes-off = Off
notes-only-changes-now = Only { $part } changes now
notes-paste = Paste
notes-pattern-bars = { $count ->
        [one] One bar
       *[other] { $count } bars
    }
notes-pattern-length = Pattern length
notes-pencil = Pencil
notes-pencil-drums = Press to add a hit or take one out. Drag along the row for more
notes-pencil-help = Press to add a note and drag for its length
notes-plays-recordings = This row plays recordings, not notes.
notes-pointer = Pointer
notes-pointer-drums = Drag a box to select. Drag hits to move them, with Alt to copy
notes-pointer-help = Drag a box to select. Drag notes to move them, with Alt to copy
notes-press-to-add = Press anywhere to add a note.
notes-quantise = Quantise
notes-record-and-edit = Record and edit
notes-remove = Remove
notes-repeats = Repeats
notes-reverse = Reverse
notes-rows = Rows
notes-scissors = Scissors
notes-scissors-help = Press inside a note to cut it there
notes-select-all = Select all
notes-select-the-row = Select the row
notes-shift-a-step-earlier = Shift a step earlier
notes-shift-a-step-later = Shift a step later
notes-shift-row = Shift the row
notes-snap = Snap
notes-split-in-two = Split in two
notes-step = Step
notes-the-size-it-was-at-first = The size it was at first
notes-these-notes-play-in-places-a = These notes play in { $count } places. A change here changes them
    all.
notes-tool-tip = { $tool } ({ $key }). { $tip }
notes-tools = Tools
notes-twice-as-long-with-the-notes = Twice as long, with the notes again in the second half
notes-zoom = Zoom
notes-zoom-in = Zoom in
notes-zoom-out = Zoom out

## Parts

parts-a-second-middle-band = A second middle band, for higher up
parts-a-slow-one-lets-the-hits = A slow one lets the hits through
parts-amount = Amount
parts-at-auto-it-follows-the-music = At Auto it follows the music
parts-attack = Attack
# The release time follows the music.
parts-auto = Auto
parts-bass-ignored = Bass ignored
parts-cardioid = Cardioid
parts-compressor = Compressor
parts-compressor-short = Comp
parts-compressor-the-whole-song = Compressor, the whole song
parts-desk = Desk
parts-desk-drive = Desk drive
parts-distance = Distance
parts-distance-of-the-microphones = Distance of the microphones
parts-drag-l-and-r-in-the = Drag L and R in the picture. Drag what plays it, too.
parts-eq = EQ
parts-eq-of = EQ, { $of }
parts-every-channel-pushed-into-the-desk = Every channel pushed into the desk
parts-figure-8 = Figure 8
# A noise gate turns down sound below a threshold. Use a short label for its switch.
parts-gate = Gate
# A gentle press on the whole song, so its parts hold together.
parts-glue = Glue
parts-high = High
parts-high-at = High at
parts-high-cut = High cut
parts-how-hard-it-presses = How hard it presses
parts-how-narrow-the-middle-band-is = How narrow the middle band is
parts-how-narrow-the-upper-band-is = How narrow the upper band is
parts-it-takes-no-notice-of-what = It takes no notice of what is under this
parts-its-effects = Its effects
parts-its-focus = Its focus
parts-level = { $value } level
parts-level-added-after-it = Level added after it
parts-low = Low
parts-low-at = Low at
parts-low-cut = Low cut
parts-m = M
parts-make-up = Make up
parts-microphones = Microphones
parts-middle = Middle
parts-middle-at = Middle at
parts-mute-button = Mute { $value }
parts-off = Off
parts-omni = Omni
parts-on = On
parts-pickup = Pickup
# Pan positions this sound between the left and right speakers.
parts-place = Place
parts-presses-the-whole-song-together-4 = Presses the whole song together, 4 { -db } at most
parts-ratio = Ratio
# How hard a compressor presses: 4 to 1.
parts-ratio-to-one = { $ratio } to 1
parts-reduction = What its gate and compressor take off now
parts-release = Release
parts-s = S
parts-solo-button = Solo { $value }
parts-takes-away-everything-over-it = Takes away everything over it
parts-takes-away-everything-under-it = Takes away everything under it
# The sound of recording tape.
parts-tape = Tape
parts-the-whole-song = The whole song
parts-the-whole-song-onto-tape = The whole song onto tape
parts-this-channel-has-all-the-effects = This channel has all the effects it can hold
parts-this-one-is-heard-through-a = This one is heard through a speaker. They stand in front of that.
parts-threshold = Threshold
parts-under-100-some-of-the-song = Under 100, some of the song goes round it
parts-under-100-some-of-the-sound = Under 100, some of the sound goes round it
parts-upper = Upper
parts-upper-at = Upper at
parts-what-the-compressor-takes-off-the = What the compressor takes off the whole song now
parts-where-it-starts-to-press = Where it starts to press

## Plugins

plugins-add-frozen-placeholder-clap = Add Frozen Placeholder (CLAP)
plugins-add-hosted-plugin = Add Hosted Plugin
plugins-add-plugin = + Add Plugin
plugins-bypass = Bypass
plugins-clap = CLAP
plugins-enable = Enable
plugins-external-clap = External CLAP
plugins-external-plugin = External Plugin
plugins-floating-plugin-windows-run-in-the = Floating plugin windows run in the native app
plugins-freeze-for-web = Freeze for Web
plugins-frozen-stem-active-for-web-playback = Frozen stem active for Web playback
plugins-host-native-clap-au-or-vst3 = Host native CLAP, AU, or VST3 plugins in an isolated sandbox
    worker, or freeze them for Web.
plugins-hosted-plugins = Hosted Plugins
plugins-i-o-patchbay = I/O Patchbay
plugins-it-could-not-be-frozen = It could not be frozen
plugins-m = M{ $index }
# A macro is one knob that turns several settings of a plug-in.
plugins-macro = Macro { $index }
plugins-macro-of = { $plugin } { $macro }
plugins-no-scanned-plugins-yet = No scanned plugins yet
plugins-open-window = Open Window
plugins-plugin = Plugin
plugins-plugin-reloaded = Plugin reloaded
plugins-plugin-scan-complete = Plugin scan complete
plugins-reload = Reload
plugins-reload-failed = Reload failed
plugins-scan-clap-au-vst3-folders = Scan CLAP / AU / VST3 folders…
plugins-state-crashed = Crashed — Reload
# The plug-in is not running. A recording of its sound plays instead.
plugins-state-frozen = Frozen
# The plug-in is running.
plugins-state-live = Live
plugins-state-missing = Missing
plugins-switched-back-to-live-plugin = Switched back to Live plugin
plugins-unfreeze = Unfreeze
plugins-web-mode-plugins-play-frozen-stems = Web mode: plugins play frozen stems

## Recording

# A bar of music, a measure.
recording-1-bar = 1 bar
# A bar of music, a measure.
recording-2-bars = 2 bars
# A bar of music, a measure.
recording-4-bars = 4 bars
recording-a-tempo-is-20-to-300 = A tempo is 20 to 300
recording-add-a-row-for-recordings = Add a row for recordings
recording-add-file = Add a file
recording-all = All
recording-backwards = Backwards
recording-beat = Beat
recording-blend = Blend
# How long two takes run together where one gives way to the other.
recording-blend-length = Blend
recording-choose-a-clip-drag-it-to = Choose a clip. Drag it to move it, its ends to trim it, and the
    dots in its corners to fade it.
recording-choose-a-clip-first = Choose a clip first
recording-clear-the-pins = Clear the pins
recording-clip = Clip
recording-closer = Closer
recording-computer-input = The computer’s input
recording-copy = Copy
recording-count-in = Count in
recording-counting-in = Counting in
recording-cut = Cut
recording-cut-it-in-two-at-the = Cut it in two at the line
recording-delete = Delete
recording-delete-the-takes = Delete the takes
recording-detected-tempo = { $check ->
        [yes] It is at { $bpm }, but check it by ear. Now it keeps to the song
       *[other] It is at { $bpm }. Now it keeps to the song
    }
recording-double = Double
recording-double-click-to-pin-a-place = Double-click to pin a place, then drag it
recording-drag-to-move-the-sound-inside = Drag to move the sound inside its clip
recording-even-loudness = Even loudness
recording-fade-in = Fade in
recording-fade-it-into-the-clip-it = Fade it into the clip it meets
recording-fade-out = Fade out
recording-fade-shape = Fade shape
recording-files-added = { $count ->
    [one] Added
   *[other] { $count } files added
    }
recording-find-tempo = Find its tempo
recording-fine-tune = Fine tune
recording-further = Further
# The size of the tiny pieces a sound is cut into to stretch it.
recording-grain-size = Size
recording-half = Half
recording-half-beat = Half beat
recording-hear-it-alone = Hear it alone
recording-hear-yourself = Hear yourself
recording-how-far = How far
recording-how-loud-the-input-is = How loud the input is
recording-input = Input
recording-input-go-round-some-bars-a-new-take-each-time = Go round some bars, a new take each time
recording-input-plays-the-input-back-to-you-wear-headphones = Plays the input back to you. Wear headphones
recording-input-what-is-recorded-a-microphone-or-what-is-plugged-i = What is recorded: a microphone, or
    what is plugged in
# The clip is played backwards.
recording-is-backwards = backwards
recording-is-silent = silent
recording-it-can-t-record-here = It can’t record here
recording-it-has-no-steady-tempo-set = It has no steady tempo. Set it by hand
recording-its-name = Its name
recording-its-notes-are-on-the-grid = Its notes are on the grid
recording-its-tempo = Its tempo
recording-keeps-to-song = Keeps to the song
recording-kind-of-sound = Kind of sound
recording-level = Level
recording-listening = Listening
recording-listens-to-it-and-puts-its = Listens to it, and puts its first beat on a bar
recording-loading = Loading { $name }
recording-make-one-clip = Make one clip
recording-making-it-one-clip = Making it one clip
recording-modes-any-sound = Any sound
recording-modes-drums = Drums
recording-modes-like-tape = Like tape
# One person singing or speaking.
recording-modes-one-voice = One voice
recording-modes-soft = Soft
recording-move = Move
recording-moves-its-notes-on-to-the = Moves its notes on to the grid
recording-name = Name
recording-no-grid = No grid
recording-no-row-of-this-song-plays = No row of this song plays recordings yet.
recording-none = None
# The sound file of this clip is not on this computer.
recording-not-here = Not here
recording-nothing-was-recorded = Nothing was recorded
recording-one = One
recording-one-clip-now-undo-brings-the = One clip now. Undo brings the takes back
recording-open = Open { $name }
recording-own-speed = Its own
recording-pin = Pin
recording-pitch = Pitch
recording-plays-alone = { $name } plays alone
recording-plays-notes-not-recordings = { $name } plays notes, not recordings.
recording-position = { $range ->
        [yes] { $name }, bar { $start } to { $end }
       *[other] { $name }, bar { $start }
    }
recording-press-record-or-drop-a-sound = Press Record, or drop a sound file here.
recording-quarter-beat = Quarter beat
recording-quarter-beats = Quarter beats
recording-record = Record
recording-record-at-bar = Record at bar { $bar }
recording-record-from-bar = Record from bar { $value }
recording-recorded = Recorded
recording-recording = Recording
recording-recordings-on-the-song-s-bars = Recordings on the song’s bars. Square brackets choose a clip,
    arrows move it and turn its level, S splits, D copies, R turns it round, X blends, 0 silences,
    Delete takes it away. With takes, up and down choose one and Enter uses it here
recording-restoring = { $count ->
        [one] Bringing back one recording
       *[other] Bringing back { $count } recordings
    }
recording-round-1-bar = Round 1 bar
recording-round-2-bars = Round 2 bars
recording-round-4-bars = Round 4 bars
recording-round-8-bars = Round 8 bars
recording-row = Row
recording-scatter = Scatter
recording-show-its-takes = Show its takes
recording-silent = Silent
recording-slide = Slide
recording-smooth = Smooth
# What a dragged clip lines up with.
recording-snap-bars = Bars
recording-snap-beats = Beats
recording-snap-to = Snap to
recording-speed = Speed
recording-split-here = Split here
recording-stop = Stop
recording-stop-at = Stop { $time }
recording-stop-recording = Stop recording
recording-straight = Straight
recording-straighten = Straighten
recording-swipe-over-a-take-to-use = Swipe over a take to use that part of it.
# A take is one recorded performance. The musician can combine parts of several takes.
recording-takes = Takes
recording-takes-swipe-over-the-best-of = { $count ->
        [one] One take. Swipe over the best part
       *[other] { $count } takes. Swipe over the best of each
    }
recording-tempo = Tempo
recording-that-can-t-be-done-here = That can’t be done here
recording-that-could-not-be-heard = That could not be heard: { $error }
recording-that-did-not-work = That did not work: { $error }
recording-that-is-not-a-sound-file = That is not a sound file
recording-the-clip-changed-try-again = The clip changed. Try again
recording-the-parts-you-chose-as-one = The parts you chose, as one recording
recording-the-parts-you-chose-play = The parts you chose play
recording-the-song-ends-at-bar-start = The song ends at bar { $count }. Start earlier
recording-the-song-ends-before-that-start = The song ends before that. Start earlier, or go round fewer
    bars
recording-the-song-is-full = The song is full
recording-there-is-no-microphone-here-or = There is no microphone here, or it was not allowed
recording-there-is-no-room-for-it = There is no room for it
recording-these-takes-were-recorded-at-different = These takes were recorded at different rates, so they
    can’t be one clip
recording-this-clip = This clip
recording-this-is-made-of-takes-choose = This is made of takes. Choose their parts below it, or make it
    one clip
recording-this-recording-is-not-here = This recording is not here
recording-this-went-round-times = { $count ->
        [one] This went round once.
       *[other] This went round { $count } times.
    }
recording-times = Times
recording-title = Recordings
recording-to-every = To every
recording-turn-it-forwards-first = Turn it forwards first
recording-use-all-of-it = Use all of it
recording-what-a-drag-does = What a drag does
recording-what-it-is = What it is

## Room

room-open-error = This room did not open: { $error }
room-opening = Opening…

## Rooms

rooms-all-chords = All the chords
rooms-closer = Closer
rooms-compose = Compose
rooms-decks = Decks
rooms-export = Export
rooms-face = Instrument
rooms-harmony = Chords
rooms-io = I/O Patchbay
rooms-is-not-here-yet = { $name } is not here yet
rooms-learn = Learn
rooms-neuron = NEURON
rooms-recording = Recording
rooms-remix = Remix
rooms-score = Score
rooms-script = Script
rooms-tuning = Tuning
rooms-video = Video

## Rows

rows-a-fall = A fall
rows-a-rise = A rise
# How one part of the song goes into the next.
rows-a-transition = { $end ->
    [yes] A transition at the end
   *[no] A transition into { $part }
    }
rows-a-wave-that-keeps-it-moving = A wave that keeps it moving…
rows-add = Add
rows-add-a-transition = Add a transition
rows-add-a-transition-at-the-end = Add a transition at the end of { $part }
rows-add-something = Add something
# A bar of music, a measure.
rows-after-bar = After bar { $value }
rows-amount = Amount
rows-as-written = As written
rows-automation = Automation
rows-automation-hint = { $scope ->
        [song] Drag the line to change the song’s level as the song plays
       *[other] Drag the line to change { $name }’s { $setting } as the song plays
    }
rows-bar = { $label }, bar { $bar }, { $value }
# A bar of music, a measure.
rows-bars = Bars
rows-build-and-drop = Build and drop
rows-builds-then-drops = Builds, then drops
rows-change-over-the-song = Change { $name } over the song
rows-change-over-the-song-2 = Change over the song
rows-chords = Chords
rows-chords-list = Chords: { $chords }
rows-comes-in-by = Comes in by
rows-copy = Copy
rows-drag-to-change-its-length = Drag to change its length
rows-drag-to-move-press-twice-to = { $value }. Drag to move, press twice to remove
rows-draw-it-as = Draw it as
# A bar of music, a measure.
rows-each-bar = Each bar
rows-effect-number = effect { $index }
rows-feel = Feel
rows-follow-music-scenes = Follow music scenes
rows-hear-it = Hear it
rows-how-it-comes-in = How it comes in
rows-in = { $name } in { $part }
rows-in-this-scene = In this scene
rows-lane-of = { $name } { $what }
rows-lane-song-level = Song level
rows-loading-the-video = Loading the video…
rows-make-it-flat = Make it flat
rows-moves-with-the-sound = Moves with the sound
rows-new-school = New School
# There are no musical notes here.
rows-no-notes = No notes
# The musical notes come from another part of the song.
rows-notes-from = Notes from
rows-off = Off
rows-on = On
rows-one-peak = One peak
rows-options-for-the-tempo = Options for the tempo
rows-options-for-this-lane = Options for this lane
rows-out-of = { $name }, out of { $part }
rows-press-twice-for-the-full-screen = Press twice for the full screen
# A picture gets fainter with the sound.
rows-react-fade = Fade
rows-react-size = Size
rows-remove = Remove { $name }
rows-repeat-section = Repeat section
rows-rows = Rows
rows-scene-length = Scene length
rows-script = Script
# How much of a track goes to a shared effect, such as an echo.
rows-send-to = To { $effect }
rows-shape-them-all = Shape them all
rows-show = Show { $name }
rows-show-along-the-song = Show along the song
rows-slow-build = Slow build
# Solid shapes, such as a cube.
rows-solids = Solids
rows-song-level = Song level
rows-speed = Speed
rows-spin = Spin
rows-starts-faster = Starts faster
rows-starts-slower = Starts slower
rows-steady = Steady
rows-tempo = Tempo
rows-tempo_to-holds-then-jumps = Holds, then jumps
rows-tempo_to-moves-early = Moves early
rows-tempo_to-moves-evenly = Moves evenly
rows-tempo_to-moves-late = Moves late
rows-the-video = The video
rows-the-video-did-not-load = The video did not load
rows-the-whole-song-s-level = The whole song’s level
rows-the-words = The words
rows-this-time-only = This time only
rows-tr-cuts-up = Cuts up
rows-tr-falls-away = Falls away
rows-tr-rises = Rises
rows-tr-turns = Turns
rows-transition = Transition
rows-transition-length = Transition length
rows-transitions = Transitions
rows-turn-it-off = Turn it off
rows-turn-it-on = Turn it on
rows-two-waves = Two waves
rows-up-and-back = Up and back
rows-use-shared-picture = Use shared picture
rows-video = Video
rows-video-scene = Video scene { $index }, { $name }
rows-waves = Waves
rows-waves-under-each-sound = Waves, under each sound
rows-what-bright = Bright
rows-what-drive = Drive
rows-what-edge = Edge
rows-what-high = High
rows-what-length = Length
rows-what-level = Level
rows-what-low = Low
rows-what-middle = Middle
rows-what-place = Place
rows-what-to-add = What to add
rows-write-another-video = Write another video

## Score

score-a-picture = A picture
score-abc-notation-change-it-or-paste = ABC notation. Change it, or paste a tune here.
score-as-it-was = As it was
score-beats-in-a-bar = Beats in a bar
score-choose-a-sound-to-see-its = Choose a sound to see its notes.
score-every-sound-in-this-part-gets = Every sound in this part gets a pattern one bar long
# Makes the notes as large as the page allows.
score-fit-notes = Fit notes
score-metre = Metre
score-musicxml = MusicXML
score-no-notes-in-this-part-write = No notes in this part. Write some in the note editor, or as text.
score-no-notes-read = No notes could be read from that.
score-none-on-this-kit = None of those notes are on this kit.
score-not-saved = Not saved. { $error }
score-notes-as-abc = Notes as ABC
score-notes-written-in = { $count ->
        [one] One note written in
       *[other] { $count } notes written in
    }
# The notes of one instrument alone, as an orchestra player has them.
score-one-part = One part
# The notes of one instrument, as an orchestra player has them.
score-part = Part
score-save-the-score-as-a-file = Save the score as a file
score-saved = Saved { $name }
score-score = Score
score-score-press-a-note-to-choose = Score. Press a note to choose it. Up and down move it by a step of
    the key, with Shift by an octave, left and right in time. Tab goes to the next note.
score-shows = Shows
score-sounds = Sounds
score-step = { $note }, step { $step }
score-text = Text
score-the-whole-song-for-notation-programs = the whole song, for notation programs
score-this-sound-has-no-notes-in = This sound has no notes in this part.
score-what-is-shown-svg = what is shown, SVG
score-what-note-a-beat-is = What note a beat is
score-whole-song = Whole song
# Which instrument’s musical notes are shown.
score-whose-notes = Whose notes
score-write-it-in = Write it in

## Settings

settings-filter = Filter
# Where the point stands between four sounds.
settings-place = Place

## Shelves

shelves-commands = Commands
shelves-commands-about = Everything the app can do, by name
shelves-effects = Effects
shelves-effects-about = For one sound, or shared by all
shelves-genres = Genres
shelves-genres-about = Each writes a new song
shelves-learn = Learn
shelves-learn-about = Lessons to do
shelves-others = Others
# Pieces that sounds and patterns are made of. Not parts of a song.
shelves-parts = Parts
shelves-parts-about = What sounds and patterns are made of
shelves-pictures = Pictures
shelves-pictures-about = For the video that plays with a song
shelves-scripts = Scripts
shelves-scripts-about = SPL to read, run and change
shelves-songs = Songs
shelves-songs-about = Whole songs and scores to open
shelves-sounds = Sounds
shelves-sounds-about = Instruments and drum kits
shelves-studios = Studios
shelves-studios-about = Rooms to play and build in
shelves-yours = Yours

## Song

song-menu-copy-link = Copy a link
song-menu-copy-link-note = the song is in it
song-menu-default-song = Open a default song
song-menu-earlier = Earlier copies…
song-menu-earlier-none = No earlier copies yet
song-menu-earlier-note = kept as you work
song-menu-export = Export…
song-menu-export-note = sound, notes, video
song-menu-keep-copy = Keep a copy
song-menu-keep-copy-note = in this browser
song-menu-keymap-ableton = Ableton
song-menu-keymap-logic = Logic
song-menu-keymap-stellate = { -short-brand }
song-menu-language = Language…
# The heading of the menu. song-menu-language, with three dots, opens it.
song-menu-language-title = Language
song-menu-learn-compose = Learn / Compose
song-menu-new-song = New song
# How notes are called: C D E or do re mi.
song-menu-note-naming = Note names…
# How notes are called: C D E or do re mi.
song-menu-note-naming-title = Note names
song-menu-note-system-cde = { -notes-letters }
song-menu-note-system-german = { -notes-german }
song-menu-note-system-solfege = { -notes-syllables }
song-menu-open = Open…
song-menu-open-file = Open a file…
song-menu-open-note = yours, and others
song-menu-rename = Rename…
song-menu-reset-shortcuts = Reset custom shortcuts
song-menu-save-disk = Save as a disk
song-menu-save-disk-note = a picture with the song in it
song-menu-shortcuts = Shortcuts…
song-menu-shortcuts-title = Shortcuts
song-menu-write-new-song = Write a new song…
song-menu-write-new-song-note = a genre, or your idea

## Start

# The first page: what a beginner can choose, and a line about each.
start-acid = Make an acid house groove
start-acid-about = Add a sliding bass line to a drum beat.
start-all-lessons = All lessons
# Points forward in reading order. $name is a song.
start-back-to = Back to { $name } →
start-bigger = Make the drop much bigger
start-bigger-about = Part 2 · Add Dropify, a beat of silence and a chord that hits with the bass.
start-blank = Start from scratch
start-blank-about = Open an empty song in the note editor.
start-choose-a-path = Choose a path
start-chords = How chords work
start-chords-about = Hear what makes a chord feel like home.
start-come-back-here = Come back here from the song menu. Your next visit opens where you left off.
start-compose = Compose
start-compose-genre-house = Start a house track
start-compose-genre-house-about = Shape the groove and hear the whole band.
start-compose-genre-minuet = Explore a minuet
start-compose-genre-minuet-about = Hear a version and change it before you keep it.
start-compose-idea-1 = Start with a few notes
start-compose-idea-1-about = Draw a short idea and try different answers.
start-compose-in = { $count ->
    [one] Compose in { $count } genre
   *[other] Compose in { $count } genres
    }
start-compose-in-about = From house to a string quartet. Pick a style, shape the sound and hear your song.
start-count-genres = { $count ->
    [one] { $count } genre
   *[other] { $count } genres
    }
start-counterpoint = Learn counterpoint
start-counterpoint-about = Give a second melody a voice of its own.
start-drop = Make a big drop
start-drop-about = Build a club beat, take away the bass and bring it back.
start-ear = Train your ear
start-ear-about = Listen and see what you can recognize.
# River is the name of the song.
start-example-did-not-open = River could not be opened. Try again from the song menu.
start-first = Write my first song
start-first-about = Choose a genre. Start with one note and write your own melody, chords and bass.
start-hanon = Hanon exercises
start-hanon-about = All 60 exercises. Practise one hand at a time, then put them together.
start-learn = Learn
start-learn-or-compose = Learn or compose
start-minuet = Write a minuet
start-minuet-about = Count in three with harpsichord, strings and cello.
start-mirror = Make a music video
start-mirror-about = Give a song its first moving picture.
start-notation = Read music
start-notation-about = Learn the staff one note at a time. Take short quizzes on pitch, rhythm and chords.
start-notebook = Anna Magdalena Bach
start-notebook-about = Choose a dance, a chorale or a partita from the 1725 notebook.
# The arrow points forward in reading order: turn it round where the language is written from right to left.
start-onward = { $what } →
start-open-a-song = Open a song
start-open-the-editor = Open editor →
start-open-the-example = Open a default song
start-return = Shape a song
start-return-about = Turn two notes into three sections.
start-sight = Piano sight-reading
start-sight-about = Play a moving score on your MIDI keyboard, one hand at a time or together.
start-tape-table = Play with tape loops
start-tape-table-about = Move the tape and listen to the sound change.
start-theory = Build a chord
start-theory-about = Start with two notes. Try thirds, triads, inversions and sevenths.

## Surface

surface-a-recording-open-it = { $name }, a recording. Open it
# The label of a plus button. $what says what is added.
surface-add-to = { $what } to { $place }
surface-chapter = Chapter
surface-drag-to-make-longer-or-shorter = Drag to make { $name } longer or shorter
surface-drag-to-resize-editor-double-click = Drag to resize editor (double-click to reset)
surface-fill-the-window-with-it-f = Fill the window with it (F)
surface-found-in = { $found } of { $count }
surface-found-now = { $name }, { $index } of { $count }
surface-hear-it-and-see-the-chords = Hear it, and see the chords of { $name }
surface-in-this-chapter = In this chapter
surface-it-becomes-the-instrument-of-this = It becomes the instrument of this sound, with what you have
    made in it
# The key the music is in, such as D minor.
surface-land-key = Key
surface-land-manual = Manual
surface-land-mix = Mix
surface-land-mixing = Mixing
surface-land-name = Name
# A musical scale, such as major.
surface-land-scale = Scale
surface-land-song = Song
surface-land-song-name = Song name
surface-land-swing = Swing
surface-land-tempo = Tempo
surface-land-the-console-groups-and-what-listens = The console, groups, and what listens to what
surface-land-tools-all-the-chords = All the chords
surface-land-tools-decks = Decks
surface-land-tools-every-chord-and-what-could-come = Every chord, and what could come next
surface-land-tools-export = Export
surface-land-tools-from-a-genre-or-an-idea = From a genre or an idea of your own
surface-land-tools-its-parts-started-by-hand = Its parts, started by hand
surface-land-tools-remix = Remix
surface-land-tools-score = Score
surface-land-tools-sound-notes-or-video-as-a = Sound, notes or video, as a file
surface-land-tools-the-notes-between-the-notes = The notes between the notes
surface-land-tools-the-song-on-staves = The song on staves
surface-land-tools-tuning = Tuning
surface-land-tools-two-songs-and-a-fader = Two songs and a fader
surface-land-tools-write-a-song = Write a song
surface-land-tuning-drawn-envelopes-and-the-order = Tuning, drawn envelopes, and the order of its effects
surface-map-a-voice-an-instrument-a-file = a voice, an instrument, a file
surface-map-all-of-it = All of it
surface-map-amount = Amount
surface-map-balance-it-for-me = Balance it for me
surface-map-bass = Bass
surface-map-bass-in-the-middle = Bass in the middle
surface-map-bright = Bright
surface-map-change-the-sound = Change the sound
surface-map-chords-of = Chords of { $part }
surface-map-continuous-timeline-audio = continuous timeline audio
surface-map-continuous-timeline-notes = continuous timeline notes
surface-map-drums = Drums
surface-map-edge = Edge
surface-map-effect = Effect
surface-map-effects = Effects
surface-map-empty = Empty
surface-map-export = Export
surface-map-fine-tune = Fine tune
surface-map-free-form-audio = Free-Form Audio
surface-map-free-form-midi = Free-Form MIDI
surface-map-glide = Glide
surface-map-its-effect = Its effect
surface-map-its-settings = Its settings
surface-map-its-steps = Its steps
surface-map-keys-strings-voices-synths = Keys, strings, voices, synths
surface-map-length = Length
surface-map-level = Level
surface-map-loose = Loose
surface-map-moves = { $source } moves { $target }
surface-map-name = Name
surface-map-off = Off
surface-map-on = On
surface-map-out = Out
surface-map-place = Place
surface-map-plain = Plain
surface-map-record-and-edit = Record and edit
surface-map-recordings = Recordings
surface-map-send = Send { $index }
surface-map-sends = Sends
surface-map-sweep = Sweep
surface-map-the-pictures-that-play-with-it = The pictures that play with it
surface-map-to = To { $name }
surface-map-tone = Tone
surface-map-touch = Touch
surface-map-transitions = Transitions
surface-map-tune = Tune
surface-map-video = Video
surface-map-which-effect = Which effect
# A named point in the song.
surface-marker = Marker
# $base is the clock it keeps: BEATS, SECONDS or SMPTE.
surface-marker-in = { $name } ({ $base })
surface-marker-mark = M
surface-near-add-it-to-the-song = Add it to the song
surface-near-amount = Amount
surface-near-bright = Bright
surface-near-do-it = Do it
surface-near-drive = Drive
surface-near-edge = Edge
surface-near-hear = Hear
surface-near-is-gone = { $name } is gone
surface-near-is-in-the-song = { $name } is in the song
surface-near-is-on = { $name } is on { $track }
surface-near-its-settings = Its settings
surface-near-level = Level
surface-near-make-a-song-of-it = Make a song of it
surface-near-not-here = Not here
surface-near-open-it = Open it
surface-near-press-again-to-throw-it-away = Press again to throw it away
surface-near-put-it-on = Put it on { $name }
surface-near-stop = Stop
surface-near-this-song-has-nothing-it-can = This song has nothing it can go on
surface-near-this-sound-has-all-the-effects = This sound has all the effects it can hold
surface-near-throw-it-away = Throw it away
surface-near-width = Width
surface-not-here = Not here
surface-opening = Opening…
# One part of a kit or of the song, and its number.
# Said by a screen reader: a part of the song, where it starts and how long it is.
surface-part-said = { $count ->
        [one] { $name }, part { $index }, bar { $bar }, one bar
       *[other] { $name }, part { $index }, bar { $bar }, { $count } bars
    }
# Said by a screen reader: a chord and where it is played.
surface-chord-said = { $chord }, bar { $bar }
# Said by a screen reader: a track, and the parts of the song it plays in. PLACES is a list of names.
surface-track-said = { $name }, track { $index }. Plays in { $places }
surface-track-said-all = { $name }, track { $index }. Plays in every part
surface-track-said-clips = { $count ->
        [one] { $name }, track { $index }. One clip
       *[other] { $name }, track { $index }. { $count } clips
    }
# The end of a list of names that was cut short.
surface-more-parts = { $count } more
surface-track-said-empty = { $name }, track { $index }. Plays nothing yet
# The heading of the page, said by a screen reader: the song that is open.
surface-page-title = { $song }, a song in { -brand }
# This sound is being heard now.
surface-playing-now = Playing
surface-that-has-no-place-on-the = That has no place on the map
# One thing and what it belongs to: Bass, Filter.
surface-thing-of = { $of }, { $name }
surface-this-did-not-open = This did not open: { $error }

## Tabs

tabs-arrange = Arrange
tabs-chords = Chords
tabs-close-editor = Close the editor
tabs-editor = Editor
tabs-effects = Effects
tabs-mix = Mix
# Musical notes.
tabs-notes = Notes
tabs-open-editor = Open the editor
tabs-perform = Perform
tabs-remix = Remix
tabs-sound = Sound
tabs-this-sound = This sound
tabs-video = Video
tabs-whole-song = Whole song

## Tuning

tuning-a-scala-file = A Scala file
tuning-cents = { $cents } cents
tuning-custom = Custom
tuning-each-step = Each step
tuning-gamelan = Gamelan
tuning-hear = { $last ->
        [yes] Hear where it repeats
       *[other] Hear step { $step }
    }
tuning-heard-over = Heard over
tuning-help-how-many-steps = A tuning has from 1 to 127 steps.
# A step can be typed as a ratio or as cents, hundredths of a semitone.
tuning-help-not-a-step = “{ $typed }” is not a ratio such as 5/4, nor cents such as 386.3.
# $note is the name of a note, such as C.
tuning-help-steps-from = { $count ->
    [one] { $count } step from { $note }
   *[other] { $count } steps from { $note }
    }
tuning-help-steps-from-middle-c = { $count ->
    [one] { $count } step from middle C
   *[other] { $count } steps from middle C
    }
tuning-help-that-file-could-not-be-read = { $detail ->
        [yes] That file could not be read: { $problem }
       *[other] That file could not be read.
    }
tuning-help-twelve-equal-steps-as-on-every-keyboard = Twelve equal steps, as on every keyboard.
tuning-help-type-cents-such-as-386-3-or-a-ratio-such-as-5-4 = Type cents such as 386.3, or a ratio such
    as 5/4.
tuning-help-type-the-steps-first = Type the steps first.
tuning-interval = { $top ->
        [yes] { $from } to { $to } above
       *[other] { $from } to { $to }
    }
# A tuning made here, with no name.
tuning-its-own = Its own
tuning-its-steps = Its steps
# $degree is a scale degree. Cents measure pitch distance, not money.
tuning-key = { $name } · { $degree }/{ $steps } · { $cents }¢ from root
tuning-key-offset = { tuning-key } ({ $offset } vs { $note })
tuning-keyboard = Keyboard
tuning-maqam-and-dastgah = Maqam and dastgah
tuning-more-steps = More steps
tuning-offset = { $sign ->
        [up] { $amount } cents above the equal step
       *[other] { $amount } cents below the equal step
    }
tuning-one-sound = One sound
tuning-open-scala = Open a Scala file
tuning-play-steps = Play the steps
tuning-press-a-step-to-hear-it = Press a step to hear it. Drag it round to retune it. The marks outside
    are twelve equal steps.
tuning-ratio = { $last ->
        [yes] Where it repeats, cents or a ratio
       *[other] Step { $step }, cents or a ratio
    }
tuning-same-as-song = Same as the song
tuning-save-scala = Save as Scala
tuning-sound = Sound
tuning-step-cents = Step { $value }, { $cents } cents
tuning-steps = { $count ->
        [one] { $value }, one step
       *[other] { $value }, { $count } steps
    }
tuning-steps-as-ratios-or-cents = Steps, as ratios or cents
tuning-the-equal-step = The equal step
tuning-the-steps-of-round-a-ring = The steps of { $value }, round a ring
tuning-title = Tuning
tuning-tunings = Tunings
tuning-twelve-equal = Twelve equal
tuning-type-all = Or type them all
tuning-use-steps = Use these steps
tuning-what-is-tuned = What is tuned
tuning-whole-song = Whole song

## Unit

unit-bpm = { $value } { -bpm }
# Cents, hundredths of a semitone.
unit-cents = { $value } ct
unit-cm = { $value } cm
unit-db = { $value } { -db }
unit-degrees = { $value }°
unit-gb = { $value } GB
unit-hz = { $value } Hz
unit-kb = { $value } KB
unit-khz = { $value } { -khz }
# Metres.
unit-m = { $value } m
unit-mb = { $value } MB
unit-ms = { $value } { -ms }
# Where a sound sits between the two speakers. Keep these three short: they stand in a knob.
unit-pan-centre = Centre
unit-pan-left = { $value } left
unit-pan-right = { $value } right
unit-seconds = { $value } { -seconds }
# Semitones.
unit-semitones = { $value } st
unit-year-bc = { $year } BC

## Video

video-a-cut-happens-at-once-choose = A cut happens at once. Choose another way in by the picture.
video-add-picture = Add { $name }
video-added = Added { $value }
video-added-to-the-video-in-scene = Added to the video, in scene { $index }
video-another-colour = Another colour
video-another-like-it = Another like it
video-at-the-end = At the end
video-at-the-start = At the start
video-back = Back
video-beats = Beats
video-behind-it = Behind it
video-bring-it-forward = Bring it forward
video-choose-something-in-this-scene-to = Choose something in this scene to move it, colour it and say
    how it comes in.
video-colour = Colour { $value }
# The colour of something in the picture.
video-colour-of-it = Colour
video-comes-and-goes = Comes and goes
video-comes-in = Comes in
video-copy = Copy
video-drawing = Drawing { $name }
video-drawing-progress = Drawing { $name }, { $done }
video-drawn = Drawn
video-earlier = Earlier
video-edit = Edit
# Opens the video editor.
video-edit-help = Cut it, in a window of its own
video-export = Export
video-fade-in = Fade in
video-fade-out = Fade out
video-find-a-picture = Find a picture
video-forward = Forward
video-front-to-back = Front to back
video-hold-still = Hold still
video-how-it-comes-in = How it comes in
video-if-nothing-is-sung = If nothing is sung
video-in-its-place = In its place
video-is-in-scene = { $name } is in scene { $index }
video-is-there-now = { $value } is there now
video-it-says = It says
video-its-line = Its line
video-its-script-is-not-here = its script is not here
video-kind-of-picture = Kind of picture
video-later = Later
video-layer-back = Back
video-layer-front = Front
video-layer-second = Second
video-layer-third = Third
video-letters = Letters
# A line drawn along the edge of a wipe.
video-line = Line
video-loading = Loading
video-look = Look
video-make-a-video-file-of-it = Make a video file of it
video-move-this-scene-earlier = Move this scene earlier
video-move-this-scene-later = Move this scene later
video-moves = Moves
video-names-adds-light = Adds light
video-names-adds-light-softly = Adds light softly
video-names-as-an-iris = As an iris
video-names-as-blinds = As blinds
video-names-as-filmed = As filmed
video-names-at-once = At once
video-names-big = Big
video-names-bounces = Bounces
video-names-chrome = Chrome
video-names-covers-it = Covers it
video-names-crawl = Crawl
video-names-darkens = Darkens
video-names-fast-then-slow = Fast, then slow
video-names-filled = Filled
video-names-four-tones = Four tones
video-names-from-above = From above
video-names-from-below = From below
video-names-from-the-left = From the left
video-names-from-the-right = From the right
video-names-hidden-lines = Hidden lines
video-names-jumps-halfway = Jumps halfway
video-names-kaleidoscope = Kaleidoscope
video-names-karaoke = Karaoke
video-names-neon = Neon
video-names-outline = Outline
video-names-plain = Plain
video-names-slow-then-fast = Slow, then fast
video-names-smoothly = Smoothly
video-names-steadily = Steadily
video-names-subtitles = Subtitles
video-names-tape = Tape
video-names-tinted = Tinted
video-names-title-card = Title card
video-names-turns-it-over = Turns it over
video-names-two-colours = Two colours
video-names-wire = Wire
video-nothing-is-called-that = Nothing is called that
video-nothing-was-drawn = nothing was drawn
video-order = Order
video-other-way = Other way
video-over-the-rest = Over the rest
video-picture = Picture
video-pictures = Pictures
video-position-help = { $end ->
        [start] Where it is in the picture, at the start.
       *[other] Where it is in the picture, at the end.
    } Arrows move it, plus and minus size it, square brackets turn it
video-put-what-you-choose-in-place = Put what you choose in place of { $name }
video-replace-picture = Put in its place: { $name }
video-scene-bars = { $count ->
        [one] Scene { $index }, { $name }, one bar
       *[other] Scene { $index }, { $name }, { $count } bars
    }
video-scene-name = Name
# Under a scene's picture, in the order of the film.
video-scene-numbered = { $index } { $name }
video-scenes-first-to-last = Scenes, first to last
video-send-it-back = Send it back
video-set-as = Set as
video-show-it = Show it
video-show-this-layer = Show this layer
video-size = Size
# The angle of a wipe.
video-slant = Slant
video-soft-edge = Soft edge
video-strength = Strength
video-that-could-not-be-drawn = That could not be drawn: { $error }
video-that-is-not-a-picture-this = That is not a picture this browser can read
video-the-same-at-the-end-as = The same at the end as at the start
video-the-scene-is-full-take-something = The scene is full. Take something out first
video-the-video-did-not-load = The video did not load
video-there-is-nothing-in-this-scene = There is nothing in this scene yet. Add a picture.
video-this-scene = This scene
# How far something in the picture is turned.
video-turn = Turn
video-where-it-is = Where it is
video-which-end-of-the-scene = Which end of the scene
video-words = Words
video-your-own = Your own

## Video room
##
## The video editor. A clip is one picture, film or title on the time line. A scene is a stretch of the film,
## as long as a part of the song. The line is the playhead: the upright line at the moment shown.

# Drawn on the picture where a film's file is not in this browser. $name is what the person called the film.
video-film-missing = Missing film: { $name }
video-film-drop-again = Drop the file in again
video-room-across = Across
# Opens the shelf of footage on a phone.
video-room-add = Add
video-room-add-an-effect = Add an effect
video-room-add-footage = Add footage
video-room-add-footage-help = Bring in a film from this device
# Puts a picture or film of the shelf on the time line.
video-room-add-named = Add { $name }
# How strong an effect is.
video-room-amount = Amount
# Breaks the picture in other places, by chance. Not "another path".
video-room-another-way = Another way
video-room-another-way-effect = The same effect, broken in other places
video-room-another-way-wipe = Broken in other places
# What a clip does when its film is over and the clip is not: goes round, holds its last picture.
video-room-at-its-end = At its end
video-room-at-the-edge = At the edge of the scene. Trim the clip to move it farther
# A film played from its end to its beginning. A switch.
video-room-backwards = Backwards
# Bars of music. $beat is 1 to 4, or a part of a beat: 2.25.
video-room-bar-and-beat = Bar { $bar }, beat { $beat }
video-room-choose-a-clip = Choose a clip
# Cut and Blend are the names of two groups of settings. The diamond is the mark between two scenes.
video-room-choose-a-clip-help = Choose a clip below. Drag its ends to trim, or use Cut. Use Blend for a clip wipe or the diamond for a scene wipe. For words, choose { video-room-shelf-titles } on the shelf.
video-room-choose-a-video-file = Choose a video file, such as an MP4
video-room-choose-to-split = Choose a clip to split
video-room-choose-to-take-out = Choose a clip to take out
# Read by a screen reader: one clip of the time line. $layer says what is in front of what. $from counts from 1.
video-room-clip = { $name }, { $scene }, { $layer ->
        [front] front
        [second] second
        [third] third
       *[back] back
    }, from beat { $from } for { $count ->
        [one] { $count } beat
       *[other] { $count } beats
    }
# One line of the list of clips that lie over each other.
video-room-clip-at = { $name } · beat { $beat }
video-room-clip-changed = The clip changed. Choose its sound again
# Short for effects. A small mark on a clip that has some.
video-room-clip-fx = fx
# S is the S key and stays S.
video-room-clip-help = Choose to edit. Use the arrows to move the line and S to split.
# Which of the clips that lie over each other is chosen.
video-room-clip-list = Clip list
video-room-clips-did-not-load = Clips did not load. Add footage from your device
video-room-clips-overlap = Clips overlap. Use the clip list to choose either one
# Where the line is. $place is the bar of the song and the beat in it, from 1: 5.3. Room for about nine letters.
video-room-clock = Bar { $place }
video-room-close-the-gap = Close the gap
video-room-close-the-gap-help = Move it up to what comes before it
# Before a button that has the name of the change between two scenes: Crossfade, Wipe left.
video-room-comes-in-by = Comes in by
video-room-damage = Damage
video-room-down = Down
video-room-drag-beginning = Drag its beginning
video-room-drag-end = Drag its end
# How strong an effect is as the song plays: strong on each bar of music, then less.
video-room-drive-bar = On the bar
video-room-drive-beat = On the beat
# The effect gets weaker to the end of the clip.
video-room-drive-fall = Fades
# The effect is as strong all through.
video-room-drive-held = Stays
# The effect gets stronger to the end of the clip.
video-room-drive-rise = Grows
video-room-drive-sound = With the sound
# A key is a moment at which a clip's place and size are set. This goes to the one before the line.
video-room-earlier-key = Earlier key
# A key is a moment at which a clip's place and size are set.
video-room-earlier-key-help = To the key before
# How a clip gets from one key to the next: all at once.
video-room-ease-jumps = Jumps
# One of the effects on a clip. The names of its effects follow.
video-room-effect = Effect
# The colour that an effect uses or takes away.
video-room-effect-colour = Colour
video-room-effect-not-here = Choose another effect or take this one off
# A switch: this effect is working.
video-room-effect-on = On
video-room-export-help = Choose Video in Export to save the film
# Video and The song are the names of two choices in the Export room.
video-room-export-how = Choose Video. Turn off The song for just the film
# The name given to a film that has none.
video-room-film = Film
video-room-film-has-no-sound = Choose a film with sound or add a recording in Song
video-room-film-in-use = { $name } is in this song. Take its clips out first
video-room-film-lost = Add this film again from your device
video-room-film-not-here = This film is not here. Try another clip
# A box to type in, over the footage.
video-room-find =
    .aria-label = Find footage
    .placeholder = Find
video-room-footage =
    .aria-label = Footage
# A number of frames of film, on a dial: 12f. Keep it to a letter or two.
video-room-frames = { $value }f
# The second at which the part used of a film begins.
video-room-from = From
# What the clip does from this key to the next: moves steadily, jumps.
video-room-goes-on = Goes on
video-room-grade-colour = Colour
video-room-grade-contrast = Contrast
# How far the colours are washed out, as in an old print.
video-room-grade-fade = Faded
# The grain of film, not of wood or corn.
video-room-grade-grain = Grain
video-room-grade-hue = Hue
# How light or dark the picture is.
video-room-grade-light = Light
video-room-grade-warm = Warmth
video-room-hide-this-layer = Hide this layer
# How the strength of an effect follows the song: stays, on the beat, grows.
video-room-how-much = How much
# How the length of a film is fitted to the beats.
video-room-in-time = In time
# The heading of the settings of a change between scenes: into the scene of this name.
video-room-into = Into { $scene }
# $change is the name of the change: Crossfade, Wipe left.
video-room-into-by = Into { $scene } by { $change }
video-room-its-own-time = Its own time
# Sets a key at the line: a moment at which the clip's place and size are set.
video-room-key-here = Key here
# Keys are moments at which a clip's place and size are set. A clip holds 128.
video-room-keys-full = Take a key away before adding one
# How long the clip is, before a list of lengths in beats.
video-room-lasts = Lasts
# A key is a moment at which a clip's place and size are set. This goes to the one after the line.
video-room-later-key = Later key
# A key is a moment at which a clip's place and size are set.
video-room-later-key-help = To the key after
# Which of the four layers a clip is on: what is in front of what.
video-room-layer = Layer
video-room-line-after-start = Put the line after the start of the clip
video-room-line-before-end = Put the line before the end of the clip
video-room-line-in-scene = Put the line in this scene first
video-room-line-inside-clip = Put the line inside the clip first
video-room-loop-hold = Holds its last picture
video-room-loop-once = Stops showing
# The film plays forwards, then backwards, and so on.
video-room-loop-ping = There and back
# The film starts again at its end.
video-room-loop-round = Goes round
video-room-move-to-line = Move to line
video-room-moves-help = Set a key at the line. Turning { video-moves } off clears the keys and keeps this pose
video-room-no-films-yet = Your films will be here. Add footage, or drop a film on this page
video-room-no-room-at-line = Move the line left or choose the next scene
video-room-no-such-part = Choose a part of the film that still plays. Try another clip
# Tracks are the song's instruments and recordings. There are as many as the song can have.
video-room-no-track-free = Remove a track to make room for the sound
# $count films were read, but the browser will not store them. $name is the first.
video-room-not-kept = { $count ->
        [one] This browser will not keep { $name }. It plays until you close the page. Save the song to a file to keep it
       *[other] This browser will not keep these films. They play until you close the page. Save the song to a file to keep them
    }
# $more is how many other files failed beside $name.
video-room-not-opened = { $more ->
        [0] Could not open { $name }. Try an MP4 or check device space
       *[other] Could not open { $name } and { $more } more. Try an MP4 or check device space
    }
# Find has nothing to show. Find is the name of the box.
video-room-nothing-found = Try another name or clear Find
# The film plays once in this many beats, faster or slower as needed.
video-room-once-in = { $count ->
    [one] Once in { $count } beat
   *[other] Once in { $count } beats
    }
video-room-opacity = Opacity
video-room-others-in-yours = Choose the other films from { video-room-shelf-yours }
video-room-part-too-short = Choose a longer part of the film. Try another clip
video-room-picture =
    .aria-label = The film at the line
# Pixels, on a dial.
video-room-pixels = { $value }px
# Read by a screen reader: the slider that is the line on the time line.
video-room-playhead = Playhead in beats
# A list of settings with names, for an effect or a wipe.
video-room-preset = Preset
# Settings that are no preset's.
video-room-preset-custom = Custom
video-room-preset-default = Default
video-room-put-sound-in-song = Put its sound in the song
video-room-reading = Reading { $name }
video-room-reading-sound = Reading its sound
# On a small button under a film of the person's own.
video-room-remove = Remove
# Tracks are the song's instruments and recordings.
video-room-remove-a-track = Remove a track first to make room for the sound. Try another clip
video-room-remove-film = Remove { $name } from this browser
video-room-remove-from-browser = Remove from this browser
# The same button once it was pressed: a second press removes the film for good.
video-room-remove-sure = Remove?
# An editor's word: what comes after a clip moves up when the clip gets shorter or goes.
video-room-ripple = Ripple
video-room-ripple-help = What comes after a clip moves up when it is taken out or made shorter
video-room-ripple-no-room = Turn { video-room-ripple } off or shorten the next clip first
# Bars of music. The name of the row of bar numbers. The column grows to about twice its width for a long word.
video-room-row-bars = Bars
# The name of the row of scenes. The column grows to about twice its width for a long word.
video-room-row-scenes = Scenes
# What is set for the chosen clip.
video-room-settings = Settings
video-room-settings-group =
    .aria-label = { video-room-settings }
# A list of kinds of footage: Clips, Photos.
video-room-shelf =
    .aria-label = Shelf
video-room-shelf-titles = Titles and lyrics
# The shelf of the person's own films.
video-room-shelf-yours = Yours
# An editor's word: another part of the film is shown, and the clip stays where it is.
video-room-slip = Slip
video-room-slip-help = Move the film inside the clip. The cut stays put
# One bar of music, a measure. Follows Snap to.
video-room-snap-bar = A bar
video-room-snap-beat = A beat
video-room-snap-half = Half a beat
video-room-snap-nothing = Nothing
video-room-snap-quarter = A quarter beat
# Before a list: a bar, a beat, half a beat. What is dragged stops at the nearest one.
video-room-snap-to = Snap to
video-room-sound-added = Sound added on its own track at the original speed
# $error is the browser's own words for what went wrong.
video-room-sound-failed = { $error }. Try another clip
video-room-sound-help = Copy the first pass to its own track at the original speed. Later edits stay separate.
video-room-sound-needs-film = Choose a film to use its sound
video-room-sound-not-added = Could not add the sound. Try another clip
video-room-speed = Speed
video-room-speed-needs-own-time = Choose { video-room-its-own-time } to set the speed
# Cuts the clip in two.
video-room-split = Split
video-room-split-help = Cut the chosen clip in two at the line
# How widely the damage is scattered over the picture.
video-room-spread = Spread
video-room-tab-blend = Blend
video-room-tab-colour = Colour
# A group of settings: where a clip begins and ends, its speed. An editor's cut.
video-room-tab-cut = Cut
video-room-tab-effects = Effects
video-room-tab-motion = Motion
video-room-tab-sound = Sound
video-room-take-it-off = Take it off
# Removes the key at the line: a moment at which the clip's place and size are set.
video-room-take-key-away = Take key away
# Removes the chosen clip from the film.
video-room-take-out = Take out
# Bars of music. Read by a screen reader: the whole time line.
video-room-time =
    .aria-label = The song’s bars
# How many times as much, on a dial: 2.50x.
video-room-times-over = { $value }x
video-room-title = Video
# The second at which the part used of a film ends.
video-room-to = To
# The clip lasts to the end of its scene.
video-room-to-the-end = To the end
video-room-trim-end = Trim end
video-room-trim-start = Trim start
video-room-wipe-blinds = Blinds
video-room-wipe-down = From above
video-room-wipe-help = { $count ->
    [one] Overlap another clip behind this one for { $count } beat to wipe between them.
   *[other] Overlap another clip behind this one for { $count } beats to wipe between them.
    }
# The clip appears through a growing edge. A list follows: from left, iris.
video-room-wipe-in = Wipe in
# A round opening that grows, as in a camera.
video-room-wipe-iris = Iris
video-room-wipe-left = From left
video-room-wipe-none = None
video-room-wipe-right = From right
video-room-wipe-up = From below
# Bars of music.
video-room-zoom = How wide the bars are
# Bars of music. Before the buttons − and +, which draw them narrower and wider.
video-room-zoom-bars = Bars
video-room-zoom-closer = Bars closer together
video-room-zoom-wider = Bars wider apart

## Writing

writing-a-new-first-picture-at-random = A new first picture at random
# Draws the lane as a straight slope from low to high.
writing-a-ramp = A ramp
writing-a-rule-changes-what-plays-each = A rule changes what plays each time round. The notes you wrote
    stay as they are.
writing-a-setting-step-by-step = A setting, step by step
writing-a-sub-can-t-overlap-another = A Sub can’t overlap another
writing-add-a-rule = Add a rule
writing-add-a-setting-to-move = Add a setting to move
writing-add-an-empty-version = Add an empty version
writing-add-one = Add one…
writing-again-and-again = Again and again
writing-all-as-loud = All as loud
writing-all-the-same = All the same
writing-all-twelve = All twelve
writing-another = Another
# How the cells of the picture become musical notes.
writing-as-notes = As notes
writing-at-its-end = At its end
writing-at-once = At once
writing-at-random = At random
writing-back-to-the-notes-as-they = Back to the notes as they were written
writing-backwards = Backwards
# A bar of music, a measure.
writing-bar = Bar { $value }
writing-bar-by-bar = Bar by bar
writing-bar-goes-round = Bar { $value } goes round
# A bar of music, a measure.
writing-bars = Bars
writing-begins-again = Begins again
writing-begins-anew = Begins anew
writing-begins-as = Begins as
writing-between-steps = Between steps
writing-box-help = { $empty ->
        [yes] A box of notes that is different each time it comes round.
       *[other] A box of notes that is different each time it comes round. Drag its name to move it, its corner to size it.
    }
writing-cells-a-bar = Cells a bar
writing-cells-that-live-by-a-rule = Cells that live by a rule
writing-change-a-few = Change a few
writing-change-what-is-written-or-what = Change what is written, or what plays
writing-changes-the-notes = Changes the notes
writing-choose = Choose
writing-choose-several-notes-in-the-box = Choose several notes in the box to group them.
writing-choose-two-notes-in-the-box = Choose two notes in the box to join them.
writing-chords-octave = Octave
# One note alone, not a chord.
writing-chords-one-note = One note
writing-chords-open = Open
writing-chords-power = Power
writing-chords-seventh = Seventh
writing-chords-suspended = Suspended
writing-chords-triad = Triad
writing-clear = Clear
writing-clear-this-lane = Clear this lane
writing-curves = Curves
writing-does-not-repeat = Doesn’t repeat
writing-drag-a-box-on-the-notes = Drag a box on the notes.
writing-draw-a-box = Draw a box
writing-draw-it-under-the-notes = Draw it under the notes.
writing-duplicate = Duplicate
writing-each-a-little-off-in-time = Each a little off, in time and loudness
writing-each-held-until-the-next-begins = Each held until the next begins
writing-each-time-round = Each time round
writing-earlier = Earlier
writing-edges-meet = Edges meet
writing-every-drum = Every drum
writing-everything-else = Everything else
writing-fade = Fade
writing-falls-in-each = Falls in each
writing-five-of-them = Five of them
# Turns the lane upside down.
writing-flip = Flip
writing-free = Free
writing-from-loud-to-quiet = From loud to quiet
writing-from-quiet-to-loud = From quiet to loud
writing-genre = Genre
writing-getting-the-transforms = Getting the transforms…
writing-glides = Glides
writing-goes-round = Goes round
writing-group = Group { $value }
# Four kinds of change: to when notes play, how high they are, their order, their loudness.
writing-group-order = Order
writing-group-pitch = Pitch
writing-group-shape = Shape
writing-group-these = Group these
writing-group-time = Time
writing-groups-cut-up = Cut up
writing-groups-pitch = Pitch
writing-groups-time = Time
writing-groups-touch = Touch
writing-harm-3rd = 3rd
writing-harm-3rd-below = 3rd below
writing-harm-5th = 5th
writing-harm-7th = 7th
writing-harm-none = None
writing-harm-octave = Octave
writing-harm-octave-below = Octave below
writing-harm-triad = Triad
writing-high-notes-low-low-notes-high = High notes low, low notes high
writing-hits-spread-evenly = Hits, spread evenly
writing-how-far = How far
writing-how-many-play = How many play
writing-humanise = Humanise
writing-in-loudness = In loudness
writing-in-pitch = In pitch
writing-in-the-key = In the key
writing-in-time = In time
writing-in-turn = In turn
writing-it-doesn-t-fit-there = It doesn’t fit there
# Musical notes.
writing-its-notes = Its notes
writing-join-these-two = Join these two
writing-joined-up = Joined up
writing-jumps = Jumps
writing-keep = Keep
writing-keep-one-bar-and-let-it = Keep one bar and let it repeat.
writing-keep-what-is-shown-and-take = Keep what is shown and take the box away
# Which notes of the keyboard may be used.
writing-keys = Keys
# One change and how much of it: Echo 3.
writing-lane-amount = { $name } { $amount }
writing-lanes-accent = Accent
writing-lanes-chance = Chance
writing-lanes-chop = Chop
writing-lanes-early-or-late = Early or late
writing-lanes-echo = Echo
writing-lanes-harmony = Harmony
writing-lanes-length = Length
writing-lanes-loose = Loose
writing-lanes-loudness = Loudness
writing-lanes-more-or-fewer = More or fewer
writing-lanes-octave = Octave
writing-lanes-on-and-off = On and off
writing-lanes-repeats = Repeats
# Up or down by steps of the musical scale.
writing-lanes-scale-steps = Scale steps
writing-lanes-semitones = Semitones
writing-lanes-slide = Slide
writing-lanes-speed = Speed
writing-lanes-swing = Swing
writing-lanes-width = Width
writing-later = Later
writing-leave-alone = Leave alone
writing-leave-bar-as-written = Leave bar { $value } as written
writing-legato = Legato
writing-less = Less
# Two notes, where the first decides for the second.
writing-link = { $from } to { $to }
# What the second note of a pair does. Its name stands before this menu.
writing-link-then = What the second does
writing-link-then-plays = then plays
writing-link-then-silent = then stays silent
# What the first note of a pair does. Its name stands before this menu.
writing-link-when = What the first does
writing-link-when-plays = when it plays
writing-link-when-rests = when it rests
writing-looser = Looser
writing-loudness = Loudness
writing-make-it-plain-notes = Make it plain notes
# It writes musical notes.
writing-makes-notes = Makes notes
writing-more-for-these-notes = More for these notes
writing-move-one-step-by-step = Move one step by step
writing-octave-down = Octave down
writing-octave-up = Octave up
writing-of-what-is-chosen = Of what is chosen
writing-off = Off
writing-on = On
writing-on-now = On now
writing-on-the-chord = On the chord
writing-once = Once
writing-one-bar-going-round = One bar, going round
writing-one-note-that-key-has-no = One note: that key has no { $value } in this scale
writing-only-new-ones = Only new ones
writing-only-some-of-these = Only some of these
writing-onto-whole-steps = Onto whole steps
writing-put-on-whole = Put on whole
writing-quantise = Quantise
writing-random = Random
writing-repeats-every = Repeats every
writing-rises-in-each = Rises in each
writing-rule = Rule
writing-rules = Rules
writing-rules-a-genre-s-drums = A genre’s drums
writing-rules-acid-line = Acid line
writing-rules-add-a-harmony = Add a harmony
writing-rules-arpeggio = Arpeggio
writing-rules-chords = Chords
writing-rules-develop = Develop
writing-rules-echo = Echo
writing-rules-even-hits = Even hits
writing-rules-follow-the-chords = Follow the chords
writing-rules-humanise = Humanise
writing-rules-join = Join
writing-rules-keep-to-the-key = Keep to the key
writing-rules-leave-some-out = Leave some out
writing-rules-loudness = Loudness
writing-rules-make-chords = Make chords
writing-rules-other-octaves = Other octaves
writing-rules-rolls = Rolls
writing-rules-slides = Slides
writing-rules-split = Split
writing-rules-strum = Strum
writing-rules-theme = Theme
writing-rules-your-own = Your own
writing-score = Score
writing-semitone-down = Semitone down
writing-semitone-up = Semitone up
writing-shuffle = Shuffle
writing-shuffled = Shuffled
writing-smoother = Smoother
writing-some-notes-decide-for-others = Some notes decide for others
writing-some-notes-move-some-change-loudness = Some notes move, some change loudness
# At the end of the cells' life, the last picture stays.
writing-stays = Stays
writing-steps = Steps
writing-steps-a-cell = Steps a cell
writing-steps-before-it-repeats = Steps before it repeats
writing-strong-beats = Strong beats
writing-strong-beats-on-the-chord = Strong beats on the chord
# A sub-pattern: a small pattern inside the notes.
writing-sub = Sub { $index }
writing-sub-version = Sub { $index } { $version }
writing-subs = Subs
writing-surprise-me = Surprise me
# The tempo hurries and slows inside each bar.
writing-swell = Swell
writing-swell-makes-each-bar-hurry-then = Swell makes each bar hurry, then slow. It is for the whole song.
writing-switch-of = { $name } on
writing-tabs-as-it-plays = As it plays
writing-tabs-change = Change
writing-tabs-subs = Subs
writing-tabs-transforms = Transforms
writing-take-off = Take off
writing-take-off-one = Take off { $change }
writing-that-transform-could-not-be-made = That transform could not be made
writing-the-cube = The cube
writing-the-notes-stay-as-they-sound = The notes stay as they sound. The transforms are done with
writing-the-player = The player
writing-the-song-s-beat = The song’s beat
writing-the-sound = The sound
writing-the-transforms-did-not-load = The transforms did not load: { $failed }
writing-the-whole-of-it = The whole of it
writing-there-and-back = There and back
writing-these-are-the-written-notes-now = These are the written notes now
writing-these-notes-as-sheet-music = These notes as sheet music
writing-these-notes-were-changed-by-hand = These notes were changed by hand since. A new transform
    starts from them as they are.
writing-this-lane-on = This lane on
writing-tiles-2-steps-earlier = 2 steps earlier
writing-tiles-2-steps-later = 2 steps later
writing-tiles-accents = Accents
writing-tiles-add-3rds = Add 3rds
writing-tiles-add-5ths = Add 5ths
writing-tiles-add-octaves = Add octaves
writing-tiles-again-a-step-lower = Again, a step lower
writing-tiles-as-short-as-can-be = As short as can be
writing-tiles-backwards = Backwards
writing-tiles-canon = Canon
writing-tiles-cut-in-2 = Cut in 2
writing-tiles-cut-in-3 = Cut in 3
writing-tiles-cut-in-4 = Cut in 4
writing-tiles-cut-in-8 = Cut in 8
writing-tiles-dissolving = Dissolving
writing-tiles-double-speed = Double speed
writing-tiles-down-a-scale-step = Down a scale step
writing-tiles-down-a-semitone = Down a semitone
writing-tiles-down-an-octave = Down an octave
writing-tiles-each-four-times = Each four times
writing-tiles-each-twice = Each twice
writing-tiles-echo-2-steps = Echo, 2 steps
writing-tiles-echo-3-steps = Echo, 3 steps
writing-tiles-every-second-note = Every second note
writing-tiles-fading = Fading
writing-tiles-falling = Falling
# Head here means the first half of the note sequence.
writing-tiles-first-half-twice = First half twice
writing-tiles-five-notes-only = Five notes only
writing-tiles-growing-louder = Growing louder
writing-tiles-half-speed = Half speed
writing-tiles-humanise = Humanise
writing-tiles-join-repeats = Join repeats
writing-tiles-last-half-twice = Last half twice
writing-tiles-loop-the-start = Loop the start
writing-tiles-make-triads = Make triads
writing-tiles-no-repeats = No repeats
writing-tiles-onto-eighths = Onto eighths
writing-tiles-onto-sixteenths = Onto sixteenths
writing-tiles-onto-the-chord = Onto the chord
writing-tiles-overlapping = Overlapping
# Notes that lead from one note of the chord to the next.
writing-tiles-passing-notes = Passing notes
writing-tiles-pitches-backwards = Pitches backwards
writing-tiles-pitches-move-back = Pitches move back
writing-tiles-pitches-move-on = Pitches move on
writing-tiles-plays-3-times-in-4 = Plays 3 times in 4
writing-tiles-plays-half-the-time = Plays half the time
writing-tiles-rising = Rising
writing-tiles-short = Short
writing-tiles-simpler = Simpler
writing-tiles-slide-between = Slide between
writing-tiles-smaller-leaps = Smaller leaps
writing-tiles-stay-on-the-root = Stay on the root
writing-tiles-strum-down = Strum down
writing-tiles-strum-up = Strum up
writing-tiles-swing = Swing
writing-tiles-there-and-back = There and back
writing-tiles-turns = Turns
writing-tiles-up-a-scale-step = Up a scale step
writing-tiles-up-a-semitone = Up a semitone
writing-tiles-up-an-octave = Up an octave
writing-tiles-upside-down = Upside down
writing-tiles-upside-down-on-the-root = Upside down on the root
writing-tiles-wider-leaps = Wider leaps
writing-tiles-within-one-octave = Within one octave
writing-tiles-without-every-second = Without every second
writing-times-each = Times each
writing-twice-as-fast = Twice as fast
writing-twice-as-slow = Twice as slow
writing-types-cells = Cells
writing-types-linked = Linked
writing-types-written = Written
writing-ungroup = Ungroup { $value }
# Takes away the tie between two notes. An order to the page.
writing-unlink = Unlink { $from } and { $to }
writing-up-and-back = Up and back
writing-upside-down = Upside down
writing-version = Version { $value }
# $version is a letter.
writing-version-plays = Plays { $version }
writing-what-a-press-writes = What a press writes
writing-what-is-drawn = What is drawn
writing-what-plays-is-drawn-over-the = What plays is drawn over the notes you wrote. They stay as they
    are.
writing-which = Which
# What the buttons under it change. $count is how many are chosen, 0 for none.
writing-which-hits = { $count ->
    [0] Every hit, or only those you choose first.
    [one] The { $count } hit you chose.
   *[other] The { $count } hits you chose.
    }
writing-which-notes = { $count ->
    [0] Every note, or only those you choose first.
    [one] The { $count } note you chose.
   *[other] The { $count } notes you chose.
    }
writing-which-setting-to-move = Which setting moves
writing-writes = Writes
writing-written-as = Written as

## Library on the map
library-this-song = This song
library-general-midi = General MIDI
library-films-pictures = Films and pictures
library-films = Films
library-photos = Photos
library-studios-rooms = Studios and rooms
