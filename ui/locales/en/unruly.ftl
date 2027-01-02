### The four unruly sequencers: Frogs, Tide, Purl and Proof (docs/UNRULY.md)

unruly-seed = Seed
unruly-seed-tip = The same number is the same music.
# Starting musical measure (bar) for an unruly sequencer.
unruly-from = From bar
unruly-from-tip = Where in the machine's own time it starts. It goes on for ever.
# Loop length in musical measures (bars) for an unruly sequencer.
unruly-bars = Bars
unruly-bars-tip = How much of it goes round, and how much is kept.
# Lowest MIDI piano key pitch in the sequencer range.
unruly-low = Lowest key
unruly-low-tip = The tonic at or over this key is its first note.
unruly-loud = Loudness
unruly-loud-tip = How hard its loudest notes are.
unruly-no-preset = There is none called { $name }.
unruly-first = This is where it begins.
unruly-last = It has not been worked out so far ahead.
unruly-no-tune = The track's pattern has no notes in it.
unruly-no-track = No track here plays notes.
unruly-no-move = That track has no { $name } to move.
unruly-many = The track holds 64 patterns, and no more.
unruly-silent = It plays nothing here.
unruly-do-use = Start from
unruly-do-use-tip = Another one to start from. Its bars, height and loudness stay.
# Advance to the next musical measures (bars).
unruly-do-next = Next bars
unruly-do-next-tip = What it does after these bars.
unruly-do-roll = Another
unruly-do-roll-tip = The same machine with other luck.
unruly-do-keep = Keep
unruly-do-keep-tip = Write what it plays as a new pattern of the track.
unruly-track = Plays { $track }
unruly-track-tip = The track it plays.
unruly-start = Loop
unruly-do-hear-tip = Hear it on track t, in place of what the track has, while the scene goes round. to: something of the track that follows it too. goes off: the same bars again, and not the next ones. on false stops the song
unruly-stop = Stop
unruly-on = Goes on
unruly-on-tip = When its bars are over it plays the next ones. Off, it plays these again.
unruly-moves = Also moves
unruly-moves-tip = Something of the track that follows the machine too.
unruly-moves-none = Nothing
unruly-settings = Settings
unruly-kept = It is a pattern of { $track } now.
# Current musical measure (bar) number.
unruly-bar = Bar { $n }
unruly-less = Lower
unruly-more = Higher
unruly-remove = Take away

## Frogs

frogs-title = Frogs
frogs-about = Each frog wants to be heard, so it waits for a gap. Drag them closer and they take turns.
frogs-calls = Calls a bar
frogs-calls-tip = How often a small frog calls. A big one calls half as often.
frogs-apart = Manners
frogs-apart-tip = How hard they avoid calling at the same time.
frogs-reach = Hearing
frogs-reach-tip = How far away they still hear one another.
frogs-breath = Breath
frogs-breath-tip = How many bars before a frog has to rest.
frogs-loose = Temper
frogs-loose-tip = How unlike one another their clocks are.
frogs-none = There is no frog { $n }.
frogs-full = The pond holds { $n } frogs.
frogs-no-heron = No heron has come.
frogs-do-add = Add a frog
frogs-do-add-tip = A small one is high, a big one low and slow.
frogs-do-place = Move a frog
frogs-do-place-tip = Where it sits decides whom it hears.
frogs-do-take = Take a frog out
frogs-do-take-tip = The others close the gap.
frogs-do-heron = Send the heron
frogs-do-heron-tip = Everyone stops. The far ones begin again first.
frogs-do-calm = No herons
frogs-do-calm-tip = Take back every heron.
frogs-frog = Frog { $n }, { $note }
frogs-picture = The pond
frogs-help = Drag a frog. Drag the ring with arrows out to where it should be quiet: that is the heron.
frogs-hears-none = Frog { $n } hears nobody.
frogs-hears = Frog { $n } waits for { $list }.
frogs-heron-came = The heron comes at bar { $bar }. Tap it to send it away.

## Tide

tide-title = Tide
tide-about = Waves run up a beach and strike the rocks. The tide decides which rocks they reach.
tide-waves = Waves a bar
tide-waves-tip = How many waves come in a bar. Every seventh is big.
# Tidal cycle period measured in musical measures (bars).
tide-day = Tide, bars
tide-day-tip = The bars from one low water to the next.
tide-moon = Second moon
tide-moon-tip = It pulls out of step with the first, so no two tides are alike.
tide-swell = Swell
tide-swell-tip = How far up the beach a wave runs.
tide-slant = Slant
tide-slant-tip = How askew the waves come. Straight on is a chord.
tide-wear = Wear
tide-wear-tip = How fast rocks wear away. A smaller rock is higher.
tide-none = There is no rock { $n }.
tide-full = The beach holds { $n } rocks.
tide-no-surge = There is no wave of yours.
tide-do-add = Add a rock
tide-do-add-tip = A small one is high, a big one low.
tide-do-place = Move a rock
tide-do-place-tip = Halfway up it is struck most. Lower, high water covers it. Higher, only a big wave gets there, late and softly.
tide-do-take = Take a rock away
tide-do-take-tip = The wave runs on.
tide-do-surge = Send a wave
tide-do-surge-tip = A big one, at that bar and step.
tide-do-calm = Calm
tide-do-calm-tip = Take back every wave of yours.
tide-rock = Rock { $n }, { $note }
tide-picture = The beach
tide-help = Drag a rock. Pull the water’s edge up to send a wave.
tide-high = High water. The low rocks are under.
tide-low = Low water. Only the low rocks are struck.
tide-coming = The tide comes in.
tide-going = The tide goes out.
tide-sent = A big wave at bar { $bar }. Tap the sea there again to take it back.
tide-dry = Rock { $n } is dry for now.
tide-struck = Rock { $n } is struck { $count ->
    [one] once
   *[other] { $count } times
  } in these bars.

## Purl

purl-title = Purl
purl-about = A tune is cast on, a note to a stitch. Each row works the row under it.
purl-k = Knit
purl-p = Purl
purl-s = Slip
purl-o = Yarn over
purl-t = Two together
purl-c = Cable
purl-k-tip = The note again.
purl-p-tip = The note from the back of the cloth, upside down.
purl-s-tip = Not worked. The note before it lasts.
purl-o-tip = A hole, and a new note in it from the next row on.
purl-t-tip = Two notes at once, long.
purl-c-tip = Two notes change places, and stay so.
purl-gauge = Gauge
purl-gauge-tip = Steps to a stitch.
purl-flat = Way
purl-flat-tip = Round and round, or there and back: every other row is then backwards.
purl-round = Round
purl-back = There and back
purl-lean = Lean
purl-lean-tip = How far the chart moves over in each row, against the tune.
purl-climb = Climb
purl-climb-tip = Steps up or down with each repeat of the chart, three times, then home.
purl-yarns = Yarns
purl-yarns-tip = How many colors. The second is high, the third low.
purl-stripe = Stripe
purl-stripe-tip = Rows of each color.
purl-no-cast = Cast on two notes or more, as steps of the scale: 0 4 7 -.
purl-no-stitch = There is no stitch { $n } there.
purl-no-kind = { $name } is not a stitch: k p s o t c.
purl-no-chart = A chart is rows of k p s o t c, with / between them.
purl-full = Eight ladders are enough.
purl-whole = No stitch is dropped.
purl-do-cast = Cast on the track's tune
purl-do-cast-tip = The first sixteen notes of the track's pattern, a stitch each.
purl-do-note = Tune a stitch
purl-do-note-tip = The note a stitch was cast on with.
purl-do-stitch = Change a stitch
purl-do-stitch-tip = What is done there, in every repeat of the chart.
purl-do-chart = Set the chart
purl-do-chart-tip = Every row of it at once.
purl-do-drop = Drop a stitch
purl-do-drop-tip = It runs down as a ladder until you pick it up.
purl-do-mend = Mend
purl-do-mend-tip = Pick up every dropped stitch.
purl-picture = The cloth
purl-help = Tap a stitch to work it another way. Drag a stitch down to drop it.
purl-row = Row { $row }, stitch { $stitch }: { $kind }. { $tip }
purl-dropped = Stitch { $stitch } is dropped at row { $row }. Drag it again further down to pick it up.
purl-picked = Stitch { $stitch } is picked up at row { $row }.
## Proof

proof-title = Proof
proof-about = An axiom, and what follows from it, a bar to a line. Strike a line out and it is argued another way.
proof-axiom = Axiom
proof-corollary = Corollary, now an axiom
proof-shown = Which was to be shown
proof-converse = Conversely
proof-converse-tip = Backwards
proof-symmetry = By symmetry
proof-symmetry-tip = Upside down
proof-fortiori = All the more
proof-fortiori-tip = The same, higher
proof-induction = By induction
proof-induction-tip = Its first step, again and again
proof-cases = By cases
proof-cases-tip = Its halves, the other way round
proof-suffices = It suffices that
proof-suffices-tip = Only what is on the beat
proof-detail = In detail
proof-detail-tip = With the notes between
proof-absurd = Suppose not
proof-absurd-tip = Late, and ending wrong
proof-both = Taking both
proof-both-tip = Half of one, half of the other
proof-therefore = Together
proof-therefore-tip = One in the gaps of the other
proof-bold = Boldness
proof-bold-tip = How far a line may go from what it follows.
proof-no-line = There is no line { $n }.
proof-is-axiom = An axiom is not argued with. Move its notes.
proof-is-shown = That is what was to be shown.
proof-no-rule = There is no reason called { $name }.
proof-no-ground = Line { $n } can only rest on a line above it.
proof-one-left = An axiom has to say something.
proof-many = An axiom holds { $n } notes.
proof-no-axiom = Give it notes, each a step, a degree and a length.
proof-clean = Nothing is struck out.
proof-do-axiom = Take the track's first bar
proof-do-axiom-tip = The first bar of the track's pattern is the axiom.
proof-do-note = Move a note of the axiom
proof-do-note-tip = Put a note in the axiom, move it, or take it out.
proof-do-strike = Strike it out
proof-do-strike-tip = The line is argued another way, and so is all that rests on it.
proof-do-because = Give a reason
proof-do-because-tip = Say how the line follows.
proof-do-rest = Rest it on
proof-do-rest-tip = Say which line it follows from.
proof-from = from { $n }
proof-do-clean = As it was
proof-do-clean-tip = Take back every line you settled.
proof-picture = The proof
proof-help = Tap a line to open it. Drag the notes of the axiom.
proof-follows = Line { $line }. { $why }, from line { $on }. { $tip }.
proof-follows-two = Line { $line }. { $why }, from lines { $on } and { $and }. { $tip }.
proof-resting = { $n ->
    [0] Nothing rests on it.
    [one] One line rests on it.
   *[other] { $n } lines rest on it.
  }
