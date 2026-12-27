### Envelopes: their kinds, the shapes to start from, and the window they are drawn in
###
### In these messages:
### note  a musical note, never a remark
### key  a key of a piano keyboard

envelope-title = Envelope
# Said of the button that opens the window. $now: the kind it is, as ADSR
envelope-choose = Kind of envelope: { $now }. Choose another
envelope-kinds = Kinds
envelope-starts = Shapes to start from

## Which envelope of a sound

# The label of the row of buttons
envelope-which = Which envelope
envelope-all-layers = Loudness, all layers
envelope-loudness = Loudness
envelope-free = Filter and free
envelope-free-idle = It moves nothing yet. Turn up Sweep on the filter, or add a route from it.

## The kinds. ADSR, DAHDSR, AD and MSEG are what musicians call them everywhere

envelope-kind-natural = Natural
envelope-about-natural = As the instrument plays it
envelope-kind-adsr = ADSR
envelope-about-adsr = Attack, decay, sustain, release
envelope-kind-dahdsr = DAHDSR
envelope-about-dahdsr = Waits, then holds its top
envelope-kind-ad = AD
envelope-about-ad = A hit: up, then away by itself
envelope-kind-curve = Curved
envelope-about-curve = ADSR with each part bent
envelope-kind-loop = Loop
envelope-about-loop = Goes round while a key is held
envelope-kind-drawn = MSEG
envelope-about-drawn = Drawn, with up to 16 points

## The parts

envelope-delay = Delay
envelope-attack = Attack
envelope-hold = Hold
envelope-decay = Decay
envelope-sustain = Sustain
envelope-release = Release
envelope-attack-bend = Attack bend
envelope-decay-bend = Decay bend
# $value: a number of beats of the song, as 0.25
# A handle, held or pointed at: "Attack: 120 ms"
envelope-says = { $name }: { $value }
envelope-beats = { $value } beats

## A drawn one

envelope-point = Point { $index }
envelope-point-of = Point { $index } of { $count }
envelope-point-before = The point before
envelope-point-after = The point after
envelope-time = Time
envelope-level = Level
envelope-bend = Bend
# The handle that bends the line. $name: what the line goes to, as Attack or Point 2
envelope-bend-of = Bend: { $name }
envelope-add = Add a point
envelope-add-here = Add a point here
envelope-remove = Remove
envelope-straight = Straighten
# Where the key is let go, at the broken line
envelope-key-up = Key up
# The point where the envelope waits while the key is down
envelope-wait-here = Wait here
envelope-loop-from = Loop from here
envelope-loop-to = Loop to here
envelope-in-beats = In beats
envelope-grid = Snap to
envelope-grid-off = Off
envelope-upside-down = Upside down
envelope-loop = Loop
envelope-loop-none = None
envelope-loop-repeat = Forwards
envelope-loop-alternate = Back and forth
# It runs through all its points, passes the one where it would wait, and stays at the last
envelope-loop-hold = Once, to the end

## The shapes to start from

envelope-start-pluck = Pluck
envelope-start-about-pluck = A string, let go
envelope-start-swell = Swell
envelope-start-about-swell = Slow in, slow out
envelope-start-tail30 = Long tail
envelope-start-about-tail30 = Half a minute to silence
envelope-start-pulse = Pulse
envelope-start-about-pulse = Beats while held
envelope-start-bounce = Bounce
envelope-start-about-bounce = A ball, let fall
envelope-start-clap = Clap
envelope-start-about-clap = Three hits and a room
envelope-start-reverse = Reverse
envelope-start-about-reverse = Grows, then cut off
envelope-start-sway = Sway
envelope-start-about-sway = Back and forth, slowly
envelope-start-duck = Duck
envelope-start-about-duck = Dips and comes back
envelope-start-stair = Stairs
envelope-start-about-stair = Down in steps
