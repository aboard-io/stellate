### The Sextant: six sines that bend one another (docs/SEXTANT.md)

sextant-title = Sextant
sextant-the = the Sextant

## Its sounds

sextant-family-keys = Keys
sextant-family-bells = Bells
sextant-family-bass = Bass
sextant-family-plucks = Plucks
sextant-family-strings = Strings
sextant-family-blown = Blown
sextant-family-drums = Drums
sextant-family-strange = Strange
sextant-new-name = { $family } { $n }
sextant-p-glass-tines = Glass Tines
sextant-p-night-tram = Night Tram
sextant-p-felt-upright = Felt Upright
sextant-p-toy-clavier = Toy Clavier
sextant-p-harbour-bell = Harbour Bell
sextant-p-ice-cubes = Ice Cubes
sextant-p-tin-carillon = Tin Carillon
sextant-p-temple-bowl = Temple Bowl
sextant-p-rubber-boot = Rubber Boot
sextant-p-slate = Slate
sextant-p-knuckle = Knuckle
sextant-p-submarine = Submarine
sextant-p-wire-harp = Wire Harp
sextant-p-kite-string = Kite String
sextant-p-oak-bars = Oak Bars
sextant-p-thumb-tin = Thumb Tin
sextant-p-cold-bow = Cold Bow
sextant-p-wide-meadow = Wide Meadow
sextant-p-paper-choir = Paper Choir
sextant-p-rosin = Rosin
sextant-p-tin-horns = Tin Horns
sextant-p-fog-signal = Fog Signal
sextant-p-bottle-row = Bottle Row
sextant-p-reed-stove = Reed Stove
sextant-p-cellar-door = Cellar Door
sextant-p-cutlery-tray = Cutlery Tray
sextant-p-wet-snare = Wet Snare
sextant-p-hollow-log = Hollow Log
sextant-p-slow-satellite = Slow Satellite
sextant-p-broken-fridge = Broken Fridge
sextant-p-ring-road = Ring Road
sextant-p-moths-at-a-lamp = Moths at a Lamp

## An operator's settings

sextant-op-of = Operator { $op } { $what }
sextant-op-r1 = attack rate
sextant-op-r2 = decay rate
sextant-op-r3 = second decay rate
sextant-op-r4 = release rate
sextant-op-l1 = attack level
sextant-op-l2 = decay level
sextant-op-l3 = sustain level
sextant-op-l4 = rest level
sextant-op-level = level
sextant-op-coarse = coarse
sextant-op-fine = fine
sextant-op-detune = detune
sextant-op-fixed = fixed pitch
sextant-op-touch = velocity
sextant-op-rates = rate scaling
sextant-op-tremolo = tremolo
sextant-op-break = break point
sextant-op-left = depth below
sextant-op-right = depth above
sextant-op-lcurve = curve below
sextant-op-rcurve = curve above

## The whole voice's settings

sextant-set-algorithm = Algorithm
sextant-set-feedback = Feedback
sextant-set-sync = Start in phase
sextant-set-transpose = Transpose
sextant-set-lfo-speed = LFO speed
sextant-set-lfo-delay = LFO delay
sextant-set-lfo-pitch = LFO to pitch
sextant-set-lfo-level = LFO to level
sextant-set-lfo-sense = LFO pitch range
sextant-set-lfo-sync = LFO starts with the key
sextant-set-lfo-wave = LFO wave
sextant-set-pitch-r1 = Pitch rate 1
sextant-set-pitch-r2 = Pitch rate 2
sextant-set-pitch-r3 = Pitch rate 3
sextant-set-pitch-r4 = Pitch release rate
sextant-set-pitch-l1 = Pitch level 1
sextant-set-pitch-l2 = Pitch level 2
sextant-set-pitch-l3 = Pitch sustain level
sextant-set-pitch-l4 = Pitch rest level
sextant-set-smooth = Smooth converter

## What one asks of it

sextant-move-dark = Darker
sextant-move-bright = Brighter
sextant-move-bright-tip = Turns the modulators up or down.
sextant-move-wood = Wood
sextant-move-metal = Metal
sextant-move-metal-tip = Metal tunes the modulators off the harmonics and lets them ring. Wood tunes them to a wooden bar’s and stops them soon.
sextant-move-near = Nearer
sextant-move-far = Further away
sextant-move-far-tip = Distance takes the brightness first, then the attack, then the loudness.
sextant-move-short = Shorter
sextant-move-long = Longer
sextant-move-long-tip = Changes every decay and release rate.
sextant-move-struck = Struck
sextant-move-swelled = Swelled
sextant-move-soft-tip = Swelled slows the attacks. Struck starts at once, with a flash of brightness.
sextant-move-hollow = Hollow
sextant-move-full = Full
sextant-move-full-tip = Hollow tunes the modulators to even ratios, which leaves only odd harmonics. Full tunes them lower.
sextant-move-still = Still
sextant-move-alive = Alive
sextant-move-alive-tip = Detunes the operators and adds a little vibrato.
sextant-move-clean = Clean
sextant-move-rough = Rough
sextant-move-rough-tip = Changes the feedback, from a sine to noise.
sextant-move-even = Even
sextant-move-touchy = Touch
sextant-move-touch-tip = How much a hard key brightens the sound.

## What was done

sextant-told-all = All operators: { $what } { $from } to { $to }.
sextant-told-ops = { $n ->
    [one] Operator { $ops }: { $what } { $from } to { $to }.
   *[other] Operators { $ops }: { $what } { $from } to { $to }.
  }
sextant-told = { $what } { $from } to { $to }.
sextant-told-ratio = ratio
sextant-told-own = This algorithm is your own.
sextant-told-classic = This is algorithm { $n }.
sextant-told-smooth = The converter is smooth.
sextant-told-grain = The converter has its old grain.
sextant-told-more = And { $n } more.

## Why not

sextant-why-op = Operators are numbered 1 to 6
sextant-why-preset = There is no sound of that name
sextant-why-family = There is no family of that name
sextant-why-seed = A new sound needs a number to grow from
sextant-why-move = It has no such move
sextant-why-amount = That needs a number
sextant-why-self = An operator that bends itself is its feedback
sextant-why-one = One operator has to be heard
sextant-why-shape = Choose bright, loud, or an operator from 1 to 6
sextant-why-stage = An envelope has stages 1 to 4
sextant-why-voice = That is not a six-operator voice

## Its commands

sextant-do-use = Sound
sextant-do-use-tip = Start from one of its thirty-two sounds
sextant-do-make = New sound
sextant-do-make-tip = Make a sound of a family. The same number makes the same sound.
sextant-do-move = Ask for more
sextant-do-move-tip = More metal, more wood, further away: a move of the numbers that says what it did
sextant-do-ratio = Tune an operator
sextant-do-ratio-tip = Set its ratio to the key, as near as its coarse and fine numbers go
sextant-do-bend = Bend
sextant-do-bend-tip = Let one operator bend another, or stop it
sextant-do-hear = Hear
sextant-do-hear-tip = Hear an operator, or only what it does to others
sextant-do-loop = Feedback path
sextant-do-loop-tip = Choose which operator is fed back, and to where
sextant-do-shape = Shape a stage
sextant-do-shape-tip = Move one stage of the envelope of all that bend, all that are heard, or one operator
sextant-do-copy = Copy an operator
sextant-do-copy-tip = Give one operator another’s settings
sextant-do-voice = Put in a voice
sextant-do-voice-tip = Read the 155 numbers of a six-operator voice file

## In a rack

sextant-converter = Converter
sextant-grain = Old: its grain and its steps
sextant-smooth = Smooth

## Its face

sextant-plate = The six operators
sextant-plate-help = A disc on the floor is heard. A disc that leans on another bends it. Drag a disc to change that. Keys 1 to 6 choose one.
sextant-floor = The floor: what stands on it is heard
sextant-partials = The partials it makes
sextant-envelopes = How loud and how bright it is
sextant-envelopes-help = Keys 1 to 4 choose a stage. Left and right change its rate, up and down its level.
sextant-ask = Ask for more
sextant-kind = New sound of a kind
sextant-make-kind = A new sound: { $family }
sextant-help = Press New sound. Then pull a slider, or drag one disc onto another.
sextant-tap = Tap a disc for its ratio, level and envelope.
sextant-leans = Operator { $op } bends { $on }.
sextant-stands = Operator { $op } is heard.
sextant-is-heard = Operator { $op } is heard. Its level is loudness.
sextant-is-bender = Operator { $op } bends others. Its level is brightness.
sextant-made = This is { $name }. Play it.
sextant-in-tune = { $n ->
    [one] { $n } harmonic
   *[other] { $n } harmonics
  }
sextant-between = { $n } in between
sextant-brightness = Brightness
sextant-loudness = Loudness
sextant-op-n = Operator { $op }
sextant-key-up = key up
sextant-whole = Whole sound
sextant-heard = Heard
sextant-ratio = Ratio { $value }
sextant-ratio-down = A lower ratio
sextant-ratio-up = A higher ratio

## All its settings

sextant-group-op = Operator { $op }
sextant-group-lfo = LFO
sextant-group-pitch = Pitch envelope
sextant-group-voice = The whole voice
sextant-file = Voice files
sextant-file-read = Read a voice file
sextant-file-write = Save as a voice file
sextant-file-about = Reads and writes the .syx files of six-operator synths.
sextant-file-none = That file has no six-operator voice in it.
sextant-file-own = An algorithm of your own is not in the file. It is written as algorithm { $n }.
sextant-file-choose = Choose a voice
sextant-copy-from = Copy from
