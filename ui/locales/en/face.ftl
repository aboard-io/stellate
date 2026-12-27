### The face of a built-in effect

## The head

fxface-preset = Preset
fxface-as-it-starts = Default
fxface-compare = Compare A/B
fxface-stop-comparing = Keep this version
fxface-listen = Listen
fxface-on = On
fxface-off = Off
fxface-more = More
fxface-less = Less
fxface-back = Back to all the effects
fxface-close = Close
# $name is the effect, such as Pump.
fxface-switch = { $name } on or off
fxface-open = Open { $name }
fxface-remove = Remove { $name }
kit-copy = Copy { $name }
# $name is an effect. Its place among the effects of the track.
kit-move-earlier = Move { $name } earlier
kit-move-later = Move { $name } later

## What a picture shows

fxface-live = Live
fxface-test = Test
fxface-settings = Settings
fxface-live-tip = Drawn from the sound that is playing.
fxface-test-tip = Drawn from a test sound played through the effect.
fxface-settings-tip = Drawn from the settings. Play the song to see its sound.
fxface-the-beat = the beat
fxface-the-hit = the hit
# $time is a length of time, such as 500 ms.
fxface-next-at = next, { $time }
fxface-as-it-came-in = as it came in
fxface-silent = silent
fxface-turned-down = turned down
# $level is a number of decibels.
fxface-turns-down = Turns down { $level } dB
fxface-turns-it-off = Turns it off
fxface-does-nothing = Leaves the sound as it is
# $deep is "Turns down 6 dB". $time is a length of time.
fxface-dip = { $deep }, back in { $time }
fxface-dip-lows = { $deep } in the lows, back in { $time }
# $level is a number of decibels. The two times are lengths of time.
fxface-loud = Turns down { $level } dB at most, down in { $attack }, back in { $release }
fxface-nothing-loud-enough = Nothing is loud enough to turn down
fxface-now = now
# $count is a number of bars.
fxface-bars-ago = { $count } bars ago
# $index is the number of a beat in the bar.
fxface-beat = beat { $index }
# $level is a number of decibels, below zero.
fxface-curve = Bends what is louder than { $level } dB
fxface-curve-lopsided = Bends what is louder than { $level } dB, one side sooner
fxface-curve-straight = Bends nothing yet
fxface-what-it-adds = what it adds
# $hz is a frequency, such as 108 Hz.
fxface-one-low-note = from one note, { $hz }
# $hz and $open are frequencies.
fxface-filter = Lets through what is below { $hz }
fxface-filter-opens = Lets through what is below { $hz }, and up to { $open } as a note starts
fxface-filter-sings = It sings by itself at { $hz }
fxface-as-a-note-starts = as a note starts
fxface-key-down = the key is down
fxface-let-go = let go
fxface-loudness = loudness
# $cents is a number, hundredths of a semitone. $time is a length of time.
fxface-tunes = Moves it { $cents } cents at most, over { $time }
fxface-tunes-at-once = Moves it { $cents } cents at most, at once
fxface-leaves-notes = Leaves the notes as they were sung
fxface-follows-notes = Goes to the notes the other track plays
fxface-hears-no-note = It hears no single note yet
# $count is a number of seconds.
fxface-seconds-ago = { $count } s ago
fxface-in = In
fxface-out = Out
fxface-in-db = In (dB)
fxface-out-db = Out (dB)
fxface-nothing = Nothing
fxface-itself = Itself
fxface-hears-nothing = It waits for hits, and hears nothing yet. Choose a track under Hears.

## A setting

fxface-difference = Hear the difference between the input and the mixed output.
fxface-listen-unavailable = Listen is unavailable in this engine.
fxface-cancel = Discard both
fxface-working = Measuring both versions…
fxface-matched = Loudness matched · A { $a } dB · B { $b } dB
fxface-unmatched = No loudness match. Choose a passage with sound in both versions.
fxface-web-only = Matched playback is available in the web app.
fxface-busy = Comparison unavailable. Close other previews and try again.
fxface-no-trigger = No trigger signal
fxface-no-input = No input signal
fxface-clipping = Clipping
fxface-bypassed = Bypassed
fxface-budget = Bypassed. The effects budget is full.
fxface-unavailable = Live meter unavailable. Showing a test.
fxface-missing = Live meter unavailable.
fxface-input = Input { $level } dB
fxface-side = Second picture
fxface-transfer = Transfer
fxface-harmonics = Harmonics
fxface-contour = Envelope
fxface-amount = Mix
fxface-amount-tip = How much of it you hear, over the sound as it came in.
# $name is a setting, such as Depth.
fxface-about-setting = { $name }: type it, move it, put it back
fxface-type-a-number = Type value…
fxface-back-to-start = Reset
# $low and $high are values with their units.
fxface-from-to = { $low } to { $high }
fxface-move-this = Move this
fxface-reach = How far
# $source is what moves it, such as LFO 1. $name is the setting.
fxface-moves = { $source } moves { $name }
fxface-go-to = Go to { $source }
fxface-take-it-off = Remove
fxface-cannot-move = Nothing can move this one yet.
fxface-cannot-move-group = A group has no waves or envelopes of its own yet, so nothing can move this here.
fxface-cannot-move-pad = The effect on one drum cannot be moved yet.
fxface-cannot-move-audio = A recording has no waves or envelopes of its own yet, so nothing can move this here.

## A way in from a track

fxface-make-room = Make room for…
fxface-make-room-kick = Make room for the kick
fxface-make-room-tip = This sound dips when another one hits
fxface-print-first = Other tracks use this trigger. Print them before removing it?
fxface-make-room-none = There is no other sound in this song yet.

surgical-about = Shape eight bands on the whole track, the middle, the sides or either speaker.
surgical-bypassed = Bypassed
surgical-band = Band { $n }
surgical-dynamics = When it moves
surgical-overlap = Show overlap
surgical-none = No other track
surgical-clear = Clear peaks
surgical-frozen = Frozen spectrum
surgical-peak = Line shows output peaks
surgical-hold = Hold to hear one band. Tap twice to flatten.
surgical-spectrum = Grey in · Blue out · dBFS
surgical-range = Band { $n } { $arrow } { $db } dB
surgical-threshold = Band { $n } · Threshold { $db } dBFS · Range { $range } dB
surgical-no-meter = Band level unavailable
surgical-movement = Hearing { $level } dBFS · Change { $db } dB
surgical-key = Choose a kick under Hears.
surgical-wait = Waiting for the other track
surgical-keys = Arrows adjust. Hold Space to hear this band. Delete flattens it.

furnace-about = Up to three stages of saturation, with a loop round them.
furnace-stage = Stage { $n }: { $curve }
furnace-move = Drag sideways, or use the left and right arrows, to put it in another place.
furnace-held = Compressor { $db } dB

mortar-in = In
mortar-out = Out
mortar-glue = Glue
mortar-about = Drive, punch, a low note under the kick, and glue, for a whole kit.

sawmill-about = The last bar, cut in time with the song and played again: repeats, or slices in a new order.
sawmill-slice = Slice { $n }
sawmill-backwards = Slice { $n }, backwards
sawmill-step = Step { $n }
sawmill-steps = Steps
sawmill-nothing = Nothing
sawmill-by-hand = While you hold it
sawmill-let-go = Let go
sawmill-bar = Bar { $n } of { $of }
sawmill-bars = Bars { $from } to { $to } of { $of }
sawmill-ready = Pattern
sawmill-own = Your own
sawmill-ready-straight = As it came
sawmill-ready-half = Half time
sawmill-ready-turned = Turned round
sawmill-ready-double = Double time
sawmill-ready-stumble = Stumble
sawmill-ready-pulled = Pulled into each snare
sawmill-ready-back = Backwards at the end
sawmill-ready-gaps = Gaps

camshaft-about = Seven small effects, switched and turned step by step.
camshaft-steps = Steps
camshaft-chance = Chance
camshaft-tie = Tie
camshaft-glide = Glide
camshaft-draws = What a stroke draws
camshaft-step = { $lane }, step { $n }
camshaft-rest = rest
camshaft-semitones = { $v } st
camshaft-scale-steps = { $v } in key
camshaft-likely = { $n }% likely
camshaft-tied = tied to the next
camshaft-glides = glides to the next
camshaft-take = Take a pattern
camshaft-clear = Clear the lane
camshaft-lane = The lane
camshaft-earlier = One step earlier
camshaft-later = One step later
camshaft-twice = Write it twice

fuzzlab-about = Mix bends and grit across the bands of a sound.
filterlab-about = Sweep two filters together or split a sound between them.
labs-local = Lab
labs-track = Track
labs-matrix = Matrix
labs-path = Path
labs-parts = Parts
labs-source = Source
labs-via = Via
labs-destination = Target
labs-add = Add route
labs-remove = Remove
labs-save = Save as
labs-export = Share .spl
labs-import = Open .spl
labs-rename = Rename
labs-delete = Delete
labs-delete-ask = Delete this preset?
labs-failed = Could not open or save this preset.
labs-full = No room. Print the sound or try a lighter preset.
labs-wave = Wave { $n }
labs-envelope = Envelope { $n }
labs-follower = Follower
labs-none = None
labs-earlier = Earlier
labs-later = Later
labs-cost = { $n } cycles
labs-in = In
labs-out = Out
labs-frequency = Frequency (Hz)
labs-depth = Depth
labs-cuts = Clear cuts
labs-peaks = Moving peaks
labs-round = Warm and round
labs-rough = Rough edges
labs-talk = Talking and plucked
labs-teeth = Pitched teeth
labs-colour = Tone and phase
labs-bends = Bends
labs-crush = Grit and wear
labs-circuits = Circuits
labs-level = Punch and weight
labs-preset = Lab preset
labs-recall = Recall a lab sound and its movement together
labs-cutoff = Cutoff
