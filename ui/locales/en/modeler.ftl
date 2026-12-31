### Modeler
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

## Face

face-all-its-knobs = All its knobs
face-all-of-it = All of it
face-choose = Choose
face-colour = Color
face-every-knob-of-it-by-the = Every knob of it, by the module it is on
face-filter = Filter
face-getting-its-panel = Getting its panel…
face-hear-it = Hear it
face-is-kept-under-sounds-yours = { $value } is kept, under Sounds, Yours
face-its-own-notes = Its own notes
face-its-panel-did-not-load-its = Its panel did not load. Its controls are below
face-its-row-s-notes = Its row’s notes
face-keep-as-my-own = Keep as my own
face-keep-it-as = Keep it as
# The keys of a keyboard.
face-keys-play = Keys play
face-nothing-it-is-held = Nothing: it is held
face-played-by = Played by
face-preset = Preset
face-shape-it = Shape it
face-shape-its-sound = Shape its sound
face-this-row-plays-recordings-not-an = This row plays recordings, not an instrument
face-this-sound-is-made-of-waves = This sound is made of waves and voices, with no instrument to draw
face-which-sound = Which sound

## Neuron

neuron-place-in = Place in { $name }

## Settings

settings-its-own-settings = Its own settings
settings-layer = { $name }, layer { $index }
settings-low-cut = Low cut
settings-none = None
# The value of a filter that cuts nothing.
settings-off = Off
settings-second-filter = Second filter
settings-the-stick = The stick
settings-the-whole-cube-moved-by = The whole cube moved by
settings-x = X
settings-y = Y

## Pictures of instruments

# Read aloud for a drawing of an instrument. $microphones says where they are.
model-picture-side = From the side. { $microphones }
# $name: Left microphone, Right microphone
model-pictures-across = { $name }, across
model-pictures-distance = Distance
model-pictures-down = { $name }, down
model-pictures-drag-the-blue = This stays. Drag what is blue
model-pictures-from-left = { $far } from the left
model-pictures-from-top = { $far } from the top
model-pictures-handles = Keep handles visible
model-pictures-handles-help = Show the handles even when you leave the picture. Drag a handle or use the arrow keys to adjust a setting.
model-pictures-left-mic = Left microphone
model-pictures-mic-at = { $across } across, { $down } down
model-pictures-mics-away = Microphones { $far } away
model-pictures-no-mics = No microphones
model-pictures-nothing-moves = Nothing on this one moves
model-pictures-off-it = { $far } away
model-pictures-right-mic = Right microphone
# On the ruler of a drawing. $value is a number of centimeters.
unit-centimetres-short = { $value } cm

# Model a recording: the page where a recorded instrument is copied by a modeled one.
mfr-title = Model a recording
mfr-choose = Choose a file
mfr-record = Record
# On the button while the microphone is on. $s is seconds so far.
mfr-record-stop = Stop · { $s } s
mfr-recording-now = Recording. Play one note at a time.
mfr-how = Drop a recording of single notes here, or record some.
mfr-how-more = Three to ten notes from low to high work best. Let each one ring for a second or more, and leave a short gap before the next.
mfr-cannot = Drum kits, voices and chords can’t be modeled from a recording yet. Put those on a track as a recording.
mfr-winds = Winds
mfr-brass = Brass
mfr-bowed = Bowed strings
mfr-plucked = Plucked strings
mfr-struck = Bars and bells
mfr-pianos = Pianos
mfr-make = Make the model
mfr-again = Make it again
mfr-stop = Stop
mfr-progress = How far the search has got
mfr-keep = Keep
mfr-name = Name
# $name is the name the person gave the new sound.
mfr-kept-say = { $name } is on the track and in the library.
mfr-listen = Listen to
mfr-recording = Recording
mfr-model = Model
mfr-switch-tip = Press B to switch. Both play at the same loudness.
# A button that plays the recorded or modeled notes, one after another.
mfr-play = Play notes
mfr-play-stop = Stop playing
mfr-instrument = Instrument
mfr-which = Which is nearest to yours?
mfr-others = All instruments
mfr-pictures = The recording and the model
mfr-harmonics = Harmonics
# The strength of the sound from low to high, for instruments whose partials are not harmonics.
mfr-bands = Tone, low to high
mfr-loudness = Loudness over time
# On the time scale. $s is seconds.
mfr-seconds = { $s } s
# Read aloud. $db is how far the model is from the recording.
mfr-tone-says = The strength of each harmonic of { $note } in the recording and the model. They are { $db } dB apart.
mfr-fall-says = How loud { $note } is as it goes on, in the recording and the model.
mfr-listening = Listening…
mfr-no-curves = Choose a note that is used to see it here.
# A heading over the notes found in the recording.
mfr-notes = Notes
mfr-count = { $used } used · { $held } held back · { $out } left out
mfr-note-used = Used
# This note is not searched on: the result is judged by it.
mfr-note-held = Held back
mfr-note-out = Left out
mfr-note-bad = Not usable
mfr-why-short = Too short to measure. Let each note ring a little longer.
mfr-why-quiet = Too quiet to hear its tone. Record it closer or louder.
mfr-why-clipped = Clipped. Record it again at a lower level.
mfr-why-unpitched = No clear pitch. If you can hear one, set it here.
mfr-why-moves = More than one pitch. Trim it to one note.
mfr-pitch = Pitch
mfr-lower = A semitone lower
mfr-higher = A semitone higher
mfr-octave-down = Octave down
mfr-octave-up = Octave up
mfr-from = From (s)
mfr-to = To (s)
mfr-use = Use this note
mfr-leave = Leave it out
mfr-private = The recording stays on this page. It is never saved in the song or sent anywhere.
mfr-finding = Finding the notes…
mfr-guessing = Listening for which instrument it is…
# The page has guessed, and is not sure: four instruments are shown to press.
mfr-unsure = Hard to tell which instrument this is. Press yours.
# Under a guessed instrument: how likely it is, in percent.
mfr-likely = At least { $percent }% correct in tests
mfr-ask = Choose the instrument nearest to yours.
# $near says how close it is; $now and $was are differences in dB, now and at the start.
mfr-fitting = { $near ->
    [very] Very close:
    [close] Close:
    [like] Alike:
   *[far] Still far:
  } { $now } dB from the recording. It began at { $was }.
mfr-begins = { $near ->
    [very] The library’s { $name } is already very close: { $now } dB from the recording.
    [close] The library’s { $name } is close: { $now } dB from the recording.
    [like] The library’s { $name } is something like it: { $now } dB from the recording.
   *[far] The library’s { $name } is { $now } dB from the recording.
  }
mfr-result = { $better ->
    [yes] { $near ->
        [very] Very close. The model is { $now } dB from the recording. The library’s { $name } was { $was }.
        [close] Close. The model is { $now } dB from the recording. The library’s { $name } was { $was }.
        [like] Closer, and you can still tell them apart. The model is { $now } dB from the recording. The library’s { $name } was { $was }.
       *[far] Closer, but still a different sound: { $now } dB from the recording. The library’s { $name } was { $was }. Try another instrument.
      }
    [same] { $near ->
       *[far] Still a different sound: { $now } dB from the recording. Try another instrument.
        [very] No closer than the library’s { $name }: { $now } dB from the recording.
        [close] No closer than the library’s { $name }: { $now } dB from the recording.
        [like] No closer than the library’s { $name }: { $now } dB from the recording.
      }
   *[no] Worse than the library’s { $name }: { $now } dB from the recording, and it was { $was }. Use the library’s, or try another instrument.
  }
mfr-judged = { $count ->
    [one] Judged on the one note held back, which the search never hears.
   *[other] Judged on the { $count } notes held back, which the search never hears.
  }
mfr-unjudged = Judged on the notes it was made from. With three or more notes, one is held back for a fairer test.
# The recorded instrument was out of tune. $cents are hundredths of a semitone.
mfr-tuning = { $way ->
    [sharp] Your instrument is about { $cents } cents sharp. The model plays in tune.
   *[flat] Your instrument is about { $cents } cents flat. The model plays in tune.
  }
mfr-cut = Only the first 3 minutes are used.
mfr-kept = Kept as { $name }, on this track and in the library. Undo takes it off the track.
mfr-failed = The model couldn’t be made. Try again, or use fewer notes.
mfr-note-failed = One note has no tone at the pitch it was given. Correct its pitch or leave it out.
mfr-silent = There are no notes in this recording. Record a few single notes with gaps between.
mfr-unusable = None of these notes can be used. Choose one to see why.
mfr-unreadable = Can’t read this file. Try a WAV file.
mfr-microphone = The microphone isn’t available. Allow it in your browser, or choose a file.
mfr-full = This track plays drums or recordings, and the song has no room for another. Remove a track first.
mfr-unsaved = It is on the track, but this browser wouldn’t save it in the library.

# Heading shown when opening the retired Neural 9 authoring room (#room:neuron).
neuron-retired-title = Neural 9 editor retired
# Explanation shown when opening the retired Neural 9 authoring room (#room:neuron).
neuron-retired-body = Saved Neural 9 songs still play back, but new authoring uses the standardized six instrument families and Model Lab.
# Button in the retired Neural 9 room to jump to the recording editor.
neuron-open-recording = Open recording editor
# Button in the retired Neural 9 room to jump to the instrument face editor.
neuron-open-face = Open instrument face
# Button in the retired Neural 9 room to jump to Model Lab.
neuron-open-model = Open Model Lab
