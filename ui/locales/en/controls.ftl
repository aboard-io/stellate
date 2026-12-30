### Controls: a surface of knobs and pads, on the page or in the hand
###
### In these messages:
### knob  a round control that is turned
### pad  a square that is pressed: it plays a note or a drum, or does one thing
### step  one of the sixteen places in a bar where a note or a hit can be
### bar  a bar of music, a measure
### track  one instrument of the song and its notes
### layout  how many knobs and pads the surface has
### A comment above a message says where it stands on the page, where the words alone do not.

controls-title = Controls
controls-about = Knobs, pads, steps and a small screen for the song in front, as a portable controller has them. Everything in the song can be reached from here.

## The place in front

# The top of the tree of places, where there is no one place
controls-everything = Everything
# One of a list: Layer 2
controls-one = { $place } { $number }
# One of a list that has a name: Track 2, Bass
controls-one-named = { $place } { $number }, { $name }
# Spoken when a person asks where they are
controls-where = Track { $number }, { $track }, pattern { $pattern }, { $place }, page { $page } of { $pages }

# A setting that is on
controls-on = On
# A setting that is off
controls-off = Off
# A drum pad with no name of its own
controls-pad = Pad { $number }

## The commands

controls-use = Choose a layout
controls-use-tip = Say how many knobs, pads and steps the surface has. The pages are cut to fit
controls-touch = Touch a knob
controls-touch-tip = Touch a knob to see and hear what it is. All its turns until you let go are one step of undo
controls-turn = Turn a knob
controls-turn-tip = Turn a knob by clicks. 100 clicks are the whole way
controls-set = Set a knob
controls-set-tip = Put a knob at a place in its reach, from 0 to 1
controls-press-pad = Press a pad
controls-press-pad-tip = Play the pad's note or drum, or do what it says
controls-press-step = Press a step
controls-press-step-tip = Add or remove the hit or the note at a step
controls-turn-page = Turn the page of knobs
controls-turn-page-tip = Go to the next page of knobs, or back
controls-turn-bar = Go to another bar
controls-turn-bar-tip = Show the next bar of steps, or the one before
controls-open = Go to a place
controls-open-tip = Go to a place in the tree by its name, such as Track 2 > Sound > Filter
controls-back = Go back up
controls-back-tip = Go up one place in the tree
controls-menu = Show the menu
controls-menu-tip = Show the places here, or the knobs again
controls-move = Move in the menu
controls-move-tip = Go down or up a row of the menu
controls-enter = Choose the row
controls-enter-tip = Go into the place, or do what the row says
controls-track = Choose a track
controls-track-tip = Put a track in front. The knobs are then its knobs
controls-pads = Choose what the pads do
controls-pads-tip = Play notes and drums with the pads, or the song's clips, or do the things of the place in front
controls-octave = Move the pads by an octave
controls-octave-tip = Play the pads higher or lower
controls-where-am-i = Where am I?
controls-where-am-i-tip = Say the track, the pattern, the place and the page

## What the commands are told

controls-arg-knobs = How many knobs
controls-arg-pads = How many pads
controls-arg-steps = How many steps in a row
controls-arg-knob = The knob, from 0
controls-arg-pad = The pad, from 0 at the bottom left
controls-arg-step = The step, from 0
controls-arg-track = The track, from 0
controls-arg-on = Put on, or let go
controls-arg-to = Where in its reach, from 0 to 1
controls-arg-vel = How hard
controls-arg-by = How far. Less than 0 is back or down
controls-arg-path = The place, such as Track > Sound
controls-arg-mode = Play notes, play clips, or do things

## Why something cannot be done

controls-too-many = That is more than a surface can have
controls-no-knob = There is nothing on this knob here
controls-no-pad = There is nothing on this pad here
controls-no-steps = Steps are for drums and for tracks that play one note at a time
controls-no-row = This layout has no steps
controls-no-place = There is no such place
controls-no-track = There is no such track
controls-bad-place = A place in its reach is from 0 to 1
controls-bad-mode = Choose play, clips or actions
controls-empty = There is nothing here yet
controls-not-now = This cannot be done now

## The panel in the browser: what it is built of. The words stand on the page, or are spoken

controls-layout = Layout
controls-layout-eight = 8 knobs, 32 pads
controls-layout-four = 4 knobs
controls-layout-one = 1 knob
# A choice of the track in front
controls-track-choice = Track
controls-track-option = { $number }, { $name }
# A button: up one place in the tree
controls-back-button = Back
controls-menu-button = Menu
controls-undo-button = Undo
controls-redo-button = Redo
controls-play-button = Play
controls-stop-button = Stop
controls-where-button = Where am I?
controls-screen = Screen: { $text }
controls-place = Place
controls-knobs = Knobs
# A row of steps in a bar, for one drum or one track
controls-steps = Steps
# The name of the grid of pads, which are struck
controls-pads-group = Pads
controls-page-of = Page { $page } of { $pages }
controls-page-next = Next page of knobs
controls-page-before = Page of knobs before
# A bar of music that the row of steps shows
controls-bar-of = Bar { $bar } of { $bars }
# A bar of music
controls-bar-next = Next bar
# A bar of music
controls-bar-before = Bar before
# A knob, spoken: the place, then its name
controls-knob-in = { $place }, { $name }
# A knob with nothing on it here
controls-knob-empty = Knob { $number }, nothing here
# A step, spoken: Step 5, Kick
controls-step-of = Step { $number }, { $name }
# A pad with nothing on it here
controls-pad-empty = Pad { $number }, nothing here
# The pads play notes and drums
controls-pads-play = Play notes
# The pads play the song's clips, and the steps its parts
controls-pads-clips = Clips
# The pads do the things of the place in front
controls-pads-do = Do things
controls-octave-up = Pads an octave up
controls-octave-down = Pads an octave down
# How far the pads are moved: Octave +1
controls-octave-now = Octave { $octave }
controls-nothing = Nothing to turn here. Press Menu.
# Beside the small screen, when no knob is touched
controls-hint = Turn a knob, or press Menu to go further in.
controls-nothing-press = Nothing to press here.
controls-tempo = { $bpm } bpm
# On the small screen, the bar of the steps: bar 1/4
controls-bar-small = bar { $bar }/{ $bars }
# Spoken when the page of knobs changes
controls-page-spoken = { $title }, page { $page } of { $pages }: { $names }
controls-menu-spoken = { $title }, menu: { $row }
controls-keys = Keyboard help
controls-keys-help = Tab goes from the knobs to the steps and the pads. On a knob, the arrows turn it, Page Up and Page Down turn it ten times as far, and Home and End go to its two ends. On the steps and pads, the arrows move and Enter presses.
controls-keys-more = [ and ] turn the page. M is the menu, Esc goes back up, W says where you are, and Space plays or stops.
