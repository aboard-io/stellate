### The Yard (docs/YARD.md): balls, swings, planets, fireflies and what they reach, in one world

yard-title = The Yard
yard-about = Balls, swings, planets and fireflies, and what they sound when they reach it.
yard-help = Take a thing and drag it. Throw a ball. Run a finger over the strings.
yard-picture = The yard
yard-is-on = It is playing.
yard-is-off = It is not playing.
yard-no-sound = The voice did not start. Try a track.
yard-no-world = The physics did not load. Try again.
yard-no-thing = There is no thing { $n } here.
yard-no-kind = No kind of thing is called { $name }.
yard-no-start = No start is called { $name }.
yard-no-throw = Only a ball can be thrown.
yard-no-sway = An LFO cannot move { $name }.
yard-no-lfo = No LFO moves { $name }.
yard-no-shape = No LFO here has the shape { $name }.
yard-lfo-full = It has { $n } LFOs, and no more.
yard-full = It holds { $n } things, and no more.
yard-no-track = No track here plays notes.
yard-many = The track holds 64 patterns, and no more.
yard-nothing = It has played nothing.
yard-kept = It is a pattern of { $track } now.

yard-beats = { $n ->
    [one] { $n } beat
   *[other] { $n } beats
  }
yard-once = Once
yard-silent = Silent
yard-none = None
yard-each = { $n ->
    [one] At each note
   *[other] Each { $n } notes
  }
yard-own = Its own voice
yard-yes = On
yard-no = Off

## What can be done

yard-do-start = Start
yard-do-start-tip = Play the yard. The song stays as it is, still or playing.
yard-do-stop = Stop
yard-do-stop-tip = Stop the yard. The song goes on, if it was playing.
yard-do-use = Begin from
yard-do-use-tip = Another yard to begin from. Speed, voice and track stay.
yard-do-add = Put in
yard-do-add-tip = A ball, swing, planet, fly, flower, stone or string.
yard-do-place = Move
yard-do-place-tip = Put a thing somewhere else, in tenths of a meter.
yard-do-throw = Throw
yard-do-throw-tip = How fast a ball sets out, in tenths of a meter a second.
yard-do-take = Take away
yard-do-take-tip = Take a thing out of the yard.
yard-do-empty = Empty
yard-do-empty-tip = Take everything out of the yard.
yard-do-sway = Move by an LFO
yard-do-sway-tip = Let an LFO move a setting of the yard or of one thing.
yard-do-still = Without LFO
yard-do-still-tip = Take the LFO off a setting.
yard-do-strum = Touch
yard-do-strum-tip = Sound one thing, as a finger does.
yard-do-lock = Lock
yard-do-lock-tip = Which notes the yard's own voice can play.
# Write the musical notes generated in Yard onto a track.
yard-do-keep = Write notes
yard-do-keep-tip = Write the bars it has just played as a new pattern of a track.

## Kinds

yard-k-ball = Ball
yard-k-swing = Swing
yard-k-planet = Planet
yard-k-fly = Firefly
yard-k-flower = Flower
yard-k-stone = Stone
yard-k-string = String

## The world

yard-tempo = Speed
yard-tempo-tip = The yard's own speed, whatever the song's is.
yard-gravity = Gravity
yard-gravity-tip = How hard the ground pulls.
yard-bounce = Bounce
yard-bounce-tip = How much of its speed a ball keeps when it lands.
yard-air = Air
yard-air-tip = How much the air slows things.
yard-wind = Wind
yard-wind-tip = To the left or to the right.
# Duration/length of each triggered musical note.
yard-len = Note length
yard-len-tip = How long each note is held.
# Lowest MIDI piano key pitch mapped to the yard.
yard-low = Lowest key
yard-low-tip = The tonic at or over this key is note 0.
yard-loud = Loudness
yard-loud-tip = How hard its loudest notes are.
yard-most = At once
yard-most-tip = How many notes are held at once. One more is left out.
yard-near = Flams
yard-near-tip = Of two notes closer than this, the second is soft.
# Pattern length in musical measures (bars).
yard-bars = Bars
yard-bars-tip = How many bars are written, and go round on a track.
yard-seed = Seed
yard-seed-tip = Another number sends the fireflies another way.
yard-track = Plays
yard-track-tip = Its own voice, or the sound of a track.
yard-follow = Follow the song
yard-follow-tip = Take the song's tempo, and begin on its bar. Off, it runs free.
yard-stand = Play with the song
yard-stand-tip = Its bars go round in the song in place of the track's patterns.
yard-ground = On the ground
yard-ground-tip = What a ball sounds when it lands.
yard-ground-own = The ball's note
yard-ground-place = The place's note
yard-ground-quiet = Nothing
yard-tight = Tighten
yard-tight-tip = Notes wait for the next line of a grid.
yard-tight-free = Free
yard-tight-16 = 1/16
yard-tight-8 = 1/8
yard-tight-3 = Triplets
# Instrument sound/voice played by colliding objects in Yard.
yard-voice = Voice
yard-voice-tip = The sound of the yard's own voice.
yard-v-kalimba = Kalimba
yard-v-marimba = Marimba
yard-v-vibes = Vibraphone
yard-v-bells = Bells
yard-v-harp = Harp
yard-v-piano = Piano
yard-v-pluck = Pluck
# Sustained synthesizer pad sound preset (not a drum pad).
yard-v-pad = Pad

## A thing

# Musical note pitch assigned to a yard object.
yard-f-note = Note
yard-f-note-tip = A step of the scale. 0 is the lowest key.
yard-f-loud = Loud
yard-f-loud-tip = How loud it is. At 0 it moves and is silent.
yard-f-x = Across
yard-f-x-tip = How far from the left wall.
yard-f-y = High
yard-f-y-tip = How high over the ground.
yard-f-vx = Across
yard-f-vx-tip = How fast it sets out to the right.
yard-f-vy = Up
yard-f-vy-tip = How fast it sets out upwards.
yard-f-every = Again
yard-f-every-tip = After so many beats it is dropped again.
yard-f-long = Long
yard-f-long-tip = Its length. A longer swing is slower.
yard-f-lean = Leans
yard-f-lean-tip = How far to the side it starts.
yard-f-wide = Ring
yard-f-wide-tip = How far from its middle it goes round.
yard-f-turn = Turn
yard-f-turn-tip = How long once round takes.
# Musical notes triggered when a yard object is hit.
yard-f-hits = Notes
yard-f-hits-tip = How many notes in one turn.
yard-f-steps = Of steps
yard-f-steps-tip = The steps of a turn. Its notes are spread over them evenly.
yard-f-chord = Chord
yard-f-chord-tip = How many notes of a chord it goes through, one by one.
yard-f-drops = Drops balls
yard-f-drops-tip = It lets a ball fall as it sounds.
yard-f-fast = Fast
yard-f-fast-tip = How fast it flies.
yard-f-tilt = Tilt
yard-f-tilt-tip = How far it is turned.

## LFOs

yard-lfo = LFO
yard-lfo-none = No LFO
yard-lfo-rate = Beats a turn
yard-lfo-rate-tip = How long the LFO takes once round.
yard-lfo-depth = How far
yard-lfo-depth-tip = How far the LFO moves the setting.
yard-lfo-shape = Shape
yard-lfo-shape-tip = The shape of the LFO.

## The page

yard-palette = Put in
yard-world = World
yard-hold = { $name }, { $note }
yard-more = Higher
yard-less = Lower
yard-whole = All of it
yard-nearer = Closer
yard-far = Further
yard-playing = The yard is playing.
yard-resting = Everything has come to rest.
yard-copy = Another
yard-lfo-part = LFO { $n }, { $target }: { $name }
