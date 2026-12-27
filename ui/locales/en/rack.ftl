### Rack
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

## Host

host-in-your-song-undo-takes-it = In your song. Undo takes it out
host-is-on = { $name } is on { $track }
host-is-your-song-now-undo-brings = { $value } is your song now. Undo brings the last one back
host-its-script-is-ui = Its script is ui/{ $path }
host-the-video-did-not-load = The video did not load
host-the-video-has-no-place-for = The video has no place for a picture yet
host-there-is-no-here = There is no { $value } here
host-this-script-makes-no-effect = This script makes no effect

## Shelves

shelves-racks = Racks
shelves-racks-about = Synths, drum machines and modular racks to put on a track

## Lesson rack

lesson-rack-a-new-line-in-the-style = A new line in the style. Roll again, or change what you get
# Two letters on a small switch: accent.
lesson-rack-ac = AC
lesson-rack-accent-harder-and-brighter = Accent: harder and brighter
# Makes a step louder and brighter.
lesson-rack-accent-step = Accent step { $step }
lesson-rack-choose-a-step-to-set-its = Choose a step to set its pitch
lesson-rack-choose-this-note-then-its-pitch = Choose this note, then its pitch below
lesson-rack-drag-a-cable-between-two-jacks = Drag a cable between two jacks, or click one and then the other.
# Followed by the knobs and sockets that this step needs, each a button.
lesson-rack-find = Find
# Followed by a socket, a button. Nothing is plugged into it, as asked.
lesson-rack-free = Free:
# Moves the picture to a knob or a socket.
lesson-rack-go-to = Go to { $name }
# The hi-hat of a drum kit.
lesson-rack-hat = Hat
# A drum, and the step it can be hit on.
lesson-rack-hit = { $name }, step { $step }
# Stands between two sockets, which are buttons: VCO OUT is patched to VCF IN. The cable is in.
lesson-rack-is-patched-to = is patched to
lesson-rack-kick = Kick
lesson-rack-knobs = Knobs
# The knobs of the instrument called $name.
lesson-rack-knobs-of = { $name } knobs
lesson-rack-pitch-of-step = Pitch of step { $step }
lesson-rack-pitches = Pitches
lesson-rack-put-a-note-here = Put a note here
lesson-rack-rack = Rack
lesson-rack-roll-a-line = Roll a line
lesson-rack-set-the-rack-up-again-as = Set the rack up again as the lesson begins
# Two letters on a small switch: slide.
lesson-rack-sl = SL
lesson-rack-slide-into = Slide into step { $step }
lesson-rack-slide-into-this-step-from-the = Slide into this step from the note before
lesson-rack-snare = Snare
lesson-rack-start-fresh = Start fresh
# A step of a pattern and its note. A slide glides from the note before. An accent is louder.
lesson-rack-step = Step { $step }, { $note }{ $slide ->
    [yes] , slide
   *[no] { "" }
    }{ $accent ->
    [yes] , accent
   *[no] { "" }
    }
# A step with no note in it.
lesson-rack-step-rest = Step { $step }, rest
lesson-rack-steps = Steps
lesson-rack-take-it-out = Take it out
# Followed by a socket, a button. Its cable is to be taken out.
lesson-rack-take-out = Take out:
lesson-rack-take-the-note-out = Take the note out
lesson-rack-this-is-how-you-left-it = This is how you left it last time.
# Stands between two sockets, which are buttons: VCO OUT to VCF IN. The cable is still to put in.
lesson-rack-to = to
lesson-rack-what-this-step-needs = What this step needs

## Rack page

rack-studio-a-cable-goes-from-an-output = A cable goes from an output to an input, and both of those are outputs.
rack-studio-a-cable-goes-from-an-output-2 = A cable goes from an output to an input, and both of those are inputs.
rack-studio-a-square-jack-is-a-joint = A square jack is a joint. It takes a cable to another square one.
# $far is the kind of socket the loose end can go to.
rack-studio-cable-in-hand = The cable is in your hand. Click another { $far ->
    [output] output
   *[input] input
    }, or an empty place to take it out.
# $from is out when the cable starts at an output.
rack-studio-click-other-end = Now click the { $from ->
    [out] input it goes to
   *[other] output it comes from
    }.
# A cable was taken from this socket with the keyboard. $from is out when it is an output.
rack-studio-jack-in-hand = { $module } { $jack } in hand. Go to { $from ->
    [out] an input
   *[other] an output
    } with the arrows or Tab and press Enter. Escape lets go.
# The GATE jack of a whole instrument, with a cable in it and with none.
rack-studio-gate-in = The cable plays this instrument. Pull it out and the keys play it.
rack-studio-gate-free = The keys play this instrument. A cable here takes it over.
rack-studio-let-go = Let go
rack-studio-module-added = { $module } added. Patch it to be heard.
rack-studio-no-cable = No cable in { $module } { $jack }
# A rack with its cables, chosen from a list.
rack-studio-patch = Patch
rack-studio-small-racks = Small racks
# Button beside a module that is picked: the next module chosen takes its place and its cables.
rack-studio-swap = Swap
# After Swap was pressed.
rack-studio-swap-which = Choose what takes the place of { $module }.
# Why a rack makes no sound. $module and $part are words on the panels.
rack-why-sounds = It sounds
rack-why-moves = It sounds, and moves by itself
rack-why-still = It sounds, and stands still
rack-why-out = Nothing goes into OUT
rack-why-module = No sound comes out of { $module }
rack-why-cable = The sound stops at { $module }: nothing goes into { $part }
rack-why-knob = The sound stops at { $module }: { $part } is at { $value }
# Button after that sentence: it does the one thing that lets the sound through there.
rack-why-mend = Mend
rack-studio-start = Start
rack-studio-stop = Stop
rack-studio-that-output-carries-many-bands-at = That output carries many bands at once. It goes only into an input made for them.
# Read aloud on the button that sets the zoom back to its full size.
rack-studio-zoom-level = Zoom { $level }. Back to 100%
# Button that opens the rest of the rack bar controls.
rack-studio-more = More
# Heading in the More menu: the patch, its description, outputs and reset.
rack-studio-group-patch = Patch
# Heading in the More menu: adding modules, case, cube, slots, instrument.
rack-studio-group-rack = Rack
# Heading in the More menu: cables, panel colour and analogue drive.
rack-studio-group-look = Look
# Heading in the More menu: zoom and fit.
rack-studio-group-view = View
# Label for the track selector on a rack.
rack-studio-track = Track
# Option in the track selector that creates a new track for the rack.
rack-studio-new-track = New track
# Analogue warmth and drive slider for a rack.
rack-studio-juice = Juice
rack-studio-juice-tip = What a real rack does to a sound: drive, fuller bass, an open top, oscillators that drift. Play harder for more of it. 0 is none.
# Panel finish selector on a rack.
rack-studio-colour = Colour
# Toggle button that shows or hides patch cables.
rack-studio-cables = Cables
# Label for the zoom controls on a rack.
rack-studio-zoom = Zoom
rack-studio-zoom-out = Zoom out
rack-studio-zoom-in = Zoom in
# Button that fits the whole rack on screen.
rack-studio-fit = Fit
rack-studio-fit-tip = The whole rack (0)
rack-studio-full-tip = Back to 100%
# Button that puts the current patch back as it ships.
rack-studio-start-again = Start again
rack-studio-start-again-tip = Put this patch back as it ships
# Selected module bar: move and remove buttons.
rack-studio-move-left = Move left
rack-studio-move-right = Move right
rack-studio-move-up = Move up a row
rack-studio-move-down = Move down a row
rack-studio-take-out = Take out
# Button that lets go of the selected module.
rack-studio-done = Done
# Label for the rack's auxiliary output routing controls.
rack-studio-aux-outputs = Aux outputs
rack-studio-aux-outputs-tip = Where each AUX OUT goes: into the rack's main output, or to a bus of its own
# Route an aux output to the rack's main output.
rack-studio-main = Main
rack-studio-new-group = New bus
# Summary of a rack's module, cable or line, and engine cycle counts shown in More.
rack-studio-counts = { $modules } modules, { $links }, { $cycles } cycles
rack-studio-cables-count = { $count ->
    [one] { $count } cable
   *[other] { $count } cables
    }
rack-studio-lines-count = { $count ->
    [one] { $count } line
   *[other] { $count } lines
    }

## Rack case

rack-case-case = Case
rack-case-copied = Copied
rack-case-modules = Modules
rack-case-save = Save
rack-case-row-full = Row { $row } has no room for { $name }
rack-case-row = Row { $row }
rack-whole-size = { $hp } HP · { $rows ->
    [one] { $rows } row
   *[other] { $rows } rows
}
rack-whole-instruments = Whole instruments
rack-whole-apart = Take it apart
rack-whole-patch = Patch
rack-whole-scale = Scale
rack-whole-leads = Reset leads
rack-whole-as-drawn = Controls as drawn
rack-pictured-live = Live
rack-pictured-settings = Settings
rack-pictured-more = More
rack-pictured-less = Done
rack-bell-wood = Wood
rack-bell-bell = Bell
rack-bell-rings = Each ring is one more|partial on either side.|Hands together: bright.|Hands apart: plain.
rack-bell-locked = Locked: digital FM
rack-bell-free = Free: analogue FM
rack-round-strings = bends the next|folds it|rings with it|lets it through
rack-pails-clock = { $rate } kHz
rack-pails-count = { $count } pails
rack-pails-says = Stroke, bow or blow.|Round the ring is one period.|Inside it is the second line.
rack-comb-says = A tooth for each partial.|Slide the second comb to tune it.|Push them together.
rack-cube-waves = Wave cube
rack-cube-before = Previous wave cube
rack-cube-after = Next wave cube
rack-cube-place = place
rack-lab-program = Program
rack-lab-tuning = Tuning
rack-85-keys = Keys play
rack-85-plays = With the song
rack-85-song = The whole piece
rack-85-patterns = A pattern for each of the track's
# Button in an instrument's own menu: a list of its settings, with those that its drawing has no place for.
rack-more = All settings
# The Drone Lab's settings, in a list. Names of its groups and of what is in them. An LFO is a slow wave that moves a control.
rack-drone-routes = What the LFOs move
rack-drone-lfo = From
rack-drone-moves = It moves
rack-drone-connect = Connect
rack-drone-take-away = Take away
rack-drone-from = From
rack-drone-into = Into
rack-drone-feedback-n = Feedback { $n }
rack-drone-note = Note and level
rack-drone-delay = Delay
rack-drone-pulse = Pulse
rack-drone-place = Places in the room
rack-drone-bank = Filter bank
rack-drone-tubes = Tubes
rack-drone-add-voice = An effect for voice { $n }
rack-drone-add-all = An effect for all
rack-whole-riff = Its tune in a pattern
rack-whole-steps = Its steps in a pattern
rack-whole-tune-in = The tune of { $name } is a new pattern
rack-whole-apart-tip = Put the modules this instrument is built of in its place
rack-tracks-most = A song has { $most } drum machines and STELLATE 85s in its racks at most. Take one out, or put this one on a track by itself.
rack-tracks-room = The engine plays { $most } tracks at most. A drum machine in a rack is one of them, and a STELLATE 85 is four. Take out a track or a machine first.
rack-tracks-keys = The keys play { $name }. To play the others, choose Give the keys to the rack in its menu
rack-tracks-give = { $name ->
    [x] Give the keys to the rack
   *[other] Give the keys to { $name }
  }
rack-tracks-give-this = Give it the keys
rack-tracks-give-rack = Give the keys to the rack
rack-tracks-keys-tip = Who the track's keys and its piano roll play. The others keep the beats and notes they have
rack-tracks-kit = Kit
rack-tracks-about-boom = Sixteen drums and sixteen steps, with a beat of its own
rack-tracks-about-club = Eleven drums, shuffle and flams, with a beat of its own
rack-tracks-own-kit = Its own
rack-whole-taken-apart = { $name } is modules now
rack-case-saved = { $name } saved
rack-case-that-is-a-studio-not-a = That is a studio, not a rack
rack-case-this-browser-does-not-let-a = This browser does not let a page copy. Select the text instead.

## Rack matrix

# A slider of the matrix is on none of its lines.
rack-matrix-is-off = { $name } is off
# Beside a slider as it moves: it is on none of its lines.
rack-matrix-off = { $name } off
# A slider of the matrix is on none of its lines.
rack-matrix-off-caps = Off

## Rack cube

# $index is the place among the effects of the track.
rack-cube-on-track = On { $name } as effect { $index }
rack-cube-that-track-has-three-effects-already = Couldn’t add the rack as an effect. Check that it has a TRACK IN module to receive audio from the track.

## Hundred

# A stage is one step of the sequencer. Row B sets how loud each one is.
hundred-all-at-rest = Every stage is at rest in row B
hundred-could-not-make = That could not be made: { $reason }
hundred-loop-name = Loop name
hundred-loop-ready = Loop { $name } is ready on all three decks
hundred-open-workshop = Open Workshop
# One turn of the sequencer was written to a sound file. A stage is one of its steps.
hundred-printed = Printed one turn, { $count ->
    [one] { $count } stage
   *[other] { $count } stages
    }
hundred-scope = Scope

rack-make = Make this an instrument
rack-make-tip = Name the rack, choose its main knobs and keep it in Sounds.
rack-make-name = Instrument name
rack-make-family = Sound family
rack-make-module = Use one module from the rack.
rack-make-slots = Choose up to eight knobs in order, with a name and targets for each.
rack-make-source = Play
rack-make-all = Whole rack
rack-make-save = Keep instrument
rack-make-cancel = Cancel
rack-make-place = Knob { $number }
rack-make-empty = Add knob
rack-make-label = Knob name
rack-make-target = Control
rack-make-start = From
rack-make-end = To
rack-make-flip = Reverse
rack-make-drop = Remove
rack-make-left = Earlier
rack-make-right = Later
rack-make-hint = Tap a panel control to link it here. Tap another to move both.
rack-make-linked = This knob already moves that control.
rack-make-fixed = Choose a live control. This one is wired or fixed when a note starts.
rack-make-bad-name = Give the instrument a name and family of up to 24 characters each.
rack-make-bad-slot = Choose 1 to 8 knobs. Give each a different name of 1 to 8 characters.
rack-make-bad-target = Each knob needs a live control of its own and two different values in range.
rack-make-no-source = Choose a sound source. This module needs an audio signal or has no audio output.
rack-make-no-rack = Choose a track that plays a rack.
rack-make-full = This browser has no room to keep the instrument.
rack-make-saved = { $name } is in Sounds under { $family }.
rack-make-replace = Replace the copy in Sounds
rack-make-taken = Choose a new name or replace the saved instrument.
rack-make-open = Open rack
rack-make-text = Instrument SPL
rack-make-use = Apply to this track only
rack-make-close = Back to knobs
rack-make-default = Tone
rack-make-discrete = Choose a continuous control. Switches and menus move in steps.
rack-make-routes = Leave a free slot for each expression control.
rack-make-zoom = Enlarge panel
rack-make-fit = Fit panel
rack-make-more = Show linked controls ({ $count })
rack-make-control-action = { $action } { $control }
rack-make-reserved = This name is in the factory library. Choose a different name.

## Effects as modules of a rack

rack-fx-effects = Effects
rack-fx-every-kind = Every kind
# Said of an effect that takes much of the processor. A rack holds only four of them.
rack-fx-heavy = heavy
# The kinds of effect, as the drawer of modules sorts them.
rack-fx-kind-space = Space
rack-fx-kind-echo = Echo
rack-fx-kind-modulation = Modulation
rack-fx-kind-drive = Drive
rack-fx-kind-dynamics = Dynamics
rack-fx-kind-filter = Filter
rack-fx-kind-pitch = Pitch
rack-fx-kind-rhythm = Rhythm
rack-fx-kind-wear = Wear
rack-fx-kind-spectral = Spectral
rack-fx-kind-string = String
rack-fx-kind-yours = Yours

# A small lamp on a rack module's panel, as a screen reader names it. $name is what is printed by the jack or the
# column it reports on the panel, and stays in capitals: OUT, CV 1.
rack-lamp-level = { $name } level
rack-lamp-volt = { $name } voltage
rack-lamp-open = { $name } amount
rack-lamp-cut = { $name } cutoff
rack-lamp-pulse = { $name } pulse
rack-lamp-stage = Stage { $name }
rack-lamp-key = Key down
rack-lamp-set = { $name } switch
# How a lamp is. $lamp is one of the names above: "OUT level lamp, lit".
rack-lamp-lit = { $lamp } lamp, lit
rack-lamp-off = { $lamp } lamp, off
rack-lamp-blind = { $lamp } lamp, not measured here

## An instrument as a plug-in: its presets (ui/os/app/rack-presets.js, ui/daw-racks.js)

rack-preset-none = This track plays no synth, rack or drum machine.
rack-preset-gone = There is no instrument called { $name }.
rack-preset-room = The song has no room for another rack design. Take one out first.
rack-preset-no-track = That track has gone.
rack-preset-on-drums = { $name } is a drum machine. Put it on a drum track, or on a new one.
rack-preset-on-keys = { $name } is played by notes. Put it on an instrument track, or on a new one.
rack-preset-full = The song has all { $count } tracks. Remove one first.
rack-preset-one = This is its only preset. Save one of your own and there are two to step between.
rack-preset-theirs = This preset came with the app and stays as it is. Use Save as to keep yours.
rack-preset-only-yours = Only a preset you saved can be renamed.
rack-preset-needs-name = Give the preset a name.
rack-preset-no-script = Choose a preset file saved from STELLATE 88.
rack-preset-mine = My preset
# $name is an instrument or a preset: "Load Orrery Abacus".
rack-preset-load = Load { $name }
rack-preset-load-tip = Put a synth, a rack or a drum machine on the track, with every setting of the preset
rack-preset-add = Add { $name }
rack-preset-add-tip = Put a synth, a rack or a drum machine on a new track
rack-preset-before = Previous preset
rack-preset-next = Next preset
rack-preset-step-tip = Step through the presets of this instrument, yours after the ones that came with it
rack-preset-save = Save preset
rack-preset-save-tip = Save the changes over your preset
rack-preset-save-as = Save as
rack-preset-save-as-tip = Keep these settings as a preset of your own: every knob, cord, module and step
rack-preset-rename = Rename preset
rack-preset-rename-tip = Give a preset of yours another name
rack-preset-export = Export preset
rack-preset-export-tip = Save the preset as a file, to use in another browser or to give away
rack-preset-import = Import preset
rack-preset-import-tip = Read a preset file, keep it with yours and play it on the track
# $synth is the instrument the preset belongs to: "Low bells is saved with Juno-60".
rack-preset-saved = { $name } is saved with { $synth }
rack-preset-exported = { $name } is exported
rack-open = Open the case
rack-open-tip = Stand this synth in a case with room beside it, so that you can add modules and patch from any of its jacks. The sound stays as it is.
rack-open-is = Its case is open already.
rack-preset-as-made = Factory
rack-preset-my = My { $name }
rack-preset-yours = Yours
rack-preset-name = Name of the preset
rack-preset-list = Presets
rack-preset-choose = All its presets, and yours
rack-preset-is = Preset: { $name }
rack-preset-is-changed = Preset: { $name }, changed since it was saved
rack-preset-changed = { $name } has changed since it was saved
rack-preset-delete = Delete preset
rack-panel-open = Open the panel as large as the page
panel-attack = Attack
panel-decay = Decay
panel-sustain = Sustain
panel-release = Release
panel-resonance = Resonance
panel-noise = Noise
panel-cutoff = Cutoff
panel-width = Pulse width
panel-envelope = Envelope
rack-panel-close = Back to its track
rack-panel-tap = Tap to enlarge

# The pictures on the four polyphonic panels (ui/kit/classics: chandelier, promenade, turnstile, vespers)
panel-cents = { $n } cents
panel-semitones = { $n } semitones
panel-ms = { $n } ms
panel-tenths = { $n } of 10
panel-candle = Arm { $arm }, oscillator { $osc }: how far it leans
panel-arm = Arm { $arm }: how high it hangs, which is its filter
panel-tune = Tune: all eighteen stand up straight
panel-knock = Knock: all eighteen lean another way
panel-late = How far behind they walk
panel-stride = How far to and fro
panel-apart = How far to the sides
panel-behind = ms behind
panel-sharp = { $n } sharp
panel-flat = { $n } flat
panel-walkers = { $n ->
    [0] Nobody walks beside it
    [one] One walks beside it
   *[other] { $n } walk beside it
  }
panel-oscillator = Oscillator { $n }: the key it sounds
panel-gate = The gate: how wide it opens, and how it sings
panel-gate-said = { $hz } Hz, emphasis { $n } of 10
panel-share-all = All four on one key
panel-share-shared = The four are shared out among the keys held
panel-share-turn = Each new key gets the next of the four
panel-shutter = The shutter at { $hz } Hz
panel-vowel = All ten shutters as for { $vowel }
panel-mic-none = Nothing in MIC: the shutters stand where they are put
panel-mic = MIC moves the shutters
