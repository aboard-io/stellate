### Voice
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

## Voice

voice-all-tunings = All tunings
voice-any-channel = Any
voice-as-large-as-the-page = As large as the page
voice-as-my-own = As my own
voice-converter = Converter
# The chip that turns numbers into sound in an old machine.
voice-converter-named = Converter { $name }
voice-drag-it = Drag it
voice-each-one = Each one
voice-every-key-plays-the-sound-you = Every key plays the sound you choose. Give a sound keys of its
    own, and one keyboard plays several
# There is no limit on this one.
voice-free = Free
voice-give-this-sound-keys-of-its = Give this sound keys of its own
voice-hardest = Hardest
voice-heard-and-drawn = Heard and drawn
voice-held-to = Held to
voice-hold-the-song-to-what-a = Hold the song to what a smaller machine can do
voice-its-voices-and-what-moves-them = Its voices, and what moves them
voice-keep-it = Save preset
voice-keep-it-as = Save preset as
voice-key-range = { $end ->
        [lo] { $name }, its lowest key
       *[other] { $name }, its highest key
    }
voice-key-zones = Which keys play it
voice-lang-de = German
voice-lang-en = English
voice-lang-es = Spanish
voice-lang-fr = French
voice-lang-ipa = IPA
voice-lang-it = Italian
voice-lang-ja = Japanese
voice-lang-ko = Korean
voice-lang-la = Church Latin
voice-lang-pt = Portuguese
# One limit of a small machine and its value: Voices 8.
voice-limit = { $name } { $value }
voice-limits = Limits on the song
voice-midi-channel = MIDI channel
voice-my-own = My own
voice-nothing = Nothing
voice-nothing-in-a-sentence = nothing
voice-open-face = { $kind ->
        [rack] Open the rack
        [drums] Open the machine
       *[other] Open the studio
    }
voice-open-the-instrument = Open the instrument
voice-pedal = Pedal
voice-pedal-zone = Pedal, zone { $index }
voice-play-this-sound-from-every-key = Play this sound from every key, then drag its ends
voice-plays = Plays
voice-shape-drum = Edit drum…
voice-shape-it = Edit sound
# The Singer is the name of one sound: a woman who sings the words, or a man.
voice-singer-load = Try again
voice-singer-loading = The Singer is loading. Until then an older voice sings.
voice-card-failed = Could not load { $file } ({ $why }). This voice is silent.
voice-singer-missing = The Singer did not load. Try loading the voice again.
# The language of the singer, independent of the interface language.
voice-singing-lang = Singing language
voice-softest = Softest
voice-song-tuning = The song’s
voice-take-it-away = Take it away
voice-tuning = Tuning
voice-up-or-down = Up or down
voice-which-keys-play-what = Which keys play what
voice-whole-sound = Instrument

## The lyrics editor. It lists the sections of the song, and one track's words in each

voice-lyrics = Lyrics
# A section of the song and the bar it starts at, to tell two with one name apart.
voice-section-at = { $name }, bar { $bar }
# Beside the name of a section: the bar it starts at.
voice-bar = Bar { $bar }
voice-no-words = No words yet
# Several sections of one name, one after another: the bars they start at.
voice-bars = Bars { $bars }
voice-no-notes-here = No notes here
# Voice command / prompt to add musical notes.
voice-add-notes = Add notes
# Why one section shows the words of another: both play the same notes.
voice-same-as = Same as { $name }
# Syllables that no note is left to sing.
voice-words-left = { $count ->
    [one] { $count } syllable left over
   *[other] { $count } syllables left over
}
# Musical notes after the last word, which go on with its vowel.
voice-notes-hold = { $count ->
    [one] { $count } note holds
   *[other] { $count } notes hold
}
# Musical notes after the last word, which are not sung.
voice-notes-silent = { $count ->
    [one] { $count } note silent
   *[other] { $count } notes silent
}
voice-words-of = The words of { $name }
voice-type-words = Type the words. A hyphen divides one: ri-ver
voice-notes-wait = { $count ->
    [one] There is { $count } note to sing.
   *[other] There are { $count } notes to sing.
}
voice-notes-have-words = { $count ->
    [one] { $words } of { $count } note has a syllable.
   *[other] { $words } of { $count } notes have a syllable.
}
# In front of the choice of Hold and Silent: what the notes after the last word do.
voice-the-rest = { $count ->
    [one] The last note
   *[other] The last { $count } notes
}
# The notes go on with the vowel of the last word.
voice-hold = Hold
voice-silent = Silent
# In front of the words that no note is left to sing.
voice-left-over = No note for:
voice-put-on-notes = Put them on the new notes
# Over the box for the words. names: sections of the song, such as "Verse, bar 9 and Verse 2, bar 45".
voice-same-notes = Also sung in { $names }. What you type changes there too.
voice-own-words = Give it words of its own
voice-own-words-about = Makes a copy of the notes for this section, so that its words can differ
voice-own-words-now = { $name } has notes and words of its own now.
voice-show-notes = Show the notes
voice-whole-lyric = Whole lyric
voice-whole-lyric-about = A verse for each section that has notes, with an empty line between. A section that repeats sings the same words, so write it once.
voice-whole-lyric-example = First verse goes here
    
    Then the chorus
voice-cancel = Cancel
voice-put-in = Apply
voice-verses-put = { $count ->
    [one] { $count } verse is in its section.
   *[other] { $count } verses are in their sections.
}
# name: the track whose echo or hum this track is.
voice-follows = This track follows { $name }. Edit the notes and words there, and it changes too.
voice-go-to = Go to { $name }

## More than one voice on a track that sings

voice-more-than-one = More than one voice
voice-how-together = Together
voice-how-double = Double
voice-how-echo = Echo
voice-how-third = Harmony
voice-a-third = A third
voice-above = Above
voice-below = Below
voice-third-about = The same words a third away, on the track { $name }.
voice-another-tune = Another tune
voice-hold-longer = Sing it over the next note too
voice-hold-less = Hold it one note less
voice-how-top = Top note only
voice-how-hum = Hum
voice-together-about = Every note of a chord sings the same syllable, a singer for each.
voice-top-about = The highest note is sung. The notes under it stay, and are silent.
voice-double-about = Two singers on the same line, never quite together.
voice-second-singer = The second singer
# Keep the same musical note pitch.
voice-same-note = Same note
voice-an-octave = An octave apart
# name: the track that was made for the echo.
voice-echo-about = The same words again, later, on the track { $name }.
# In front of a number of beats.
voice-later-by = Later by
voice-beats = { $count ->
    [one] { $count } beat
   *[other] { $count } beats
}
voice-echo-loses = { $count ->
    [one] { $count } note near the end of a section is not repeated.
   *[other] { $count } notes near the end of a section are not repeated.
}
# name: the track that was made for the hum.
voice-hum-about = The highest note has the words. The notes under it hum on the track { $name }.
voice-hum-on = What they hum
voice-hum-oo = Ooh
voice-hum-ah = Ah
voice-two-tracks = Different words at the same time need two tracks.
voice-make-second = Make a second track

## The words under the notes, in the note editor

# The name of the line of words, and the button that starts typing on it.
voice-words = Words
voice-words-under = The words under the notes
voice-press-for-words = Press here to type the words
voice-word-here = The word on this note
voice-word-tip = A space or a hyphen goes on to the next note
# An item in the menu of a note.
voice-type-word = Type its word
voice-no-more-notes = There are no more notes to sing
voice-draw-first = Draw some notes first, then type their words
# Inside a note that is hollow, since it is not heard: a second track hums it, or nothing does.
voice-note-hums = hums
voice-note-silent = silent

## Singing on a vowel while keeping the written words

voice-sing-as = Sing
voice-sing-section = This section
voice-sing-own = Only here
voice-vowel-words = Words
voice-vowel-ah = Ah
voice-vowel-eh = Eh
voice-vowel-ee = Ee
voice-vowel-oh = Oh
voice-vowel-oo = Oo
voice-vowel-kept = Singing on { $vowel }. Your words stay here and return when you pick Words.
voice-vowel-words-here = Singing words in this section.
