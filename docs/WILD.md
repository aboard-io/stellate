# WILD: shouts, birds, machines and strange bodies

2026-12-22. The operator kind WILD (`src/stellate88/Shout.cpp`, `Syrinx.cpp`, `Machine.cpp`, `Strange.cpp`,
`Outdoors.cpp`, `Indoors.cpp`, `Tutti.cpp`, what they share in `Wild.h`) has twenty-two models. Eight more, smaller, are units for NET ("The units" below), which can be joined two-way to strings,
bells and each other. All of it is worked out as it plays. Nothing is a recording or a resynthesis of one, and no model
was fitted to one person, animal or machine.

**Nobody has listened to any of this.** It was built from published physics, then checked by measuring and by looking at
spectrograms. "How close" below says which models were compared with recordings: the shout and the crowd. The birds, machines, ice
and insects have only been compared with published physics.

    build/s88wild play SHOUT out.wav note=57 pos=110 cons=9     one model, one note
    node tools/wild/hear.mjs "Whale" out.wav 6                  a factory sound in a phrase, through the engine
    build/s88wild song ui/songs/turnstile.json out.wav 60       a song
    node tools/wild/study.mjs shout|tune                        SHOUT's voice measures; every model's tuning and level
    node tools/wild/look.mjs out.png a.wav b.wav --top 8000     spectrograms, one under the other
    build/s88wild net '{"slots":[{"unit":"shout"}]}' out.wav    units, joined as you like (or a file)
    build/s88wildunits                                          the units' tests: energy, pitch, coupling, chance settings
    node tools/wild/shouts.mjs FOLDER | unit | model            the measures of short shouts, recorded or made
    node tools/wild/crowds.mjs file a.wav                       a crowd's octaves and how it heaves
    build/s88wild fuzz 300                                      chance settings, moved and pushed at chance
    build/s88wild cost                                          each model's time a sample

## The models

| Model | What it is | Knobs worth moving first |
|---|---|---|
| SHOUT | One person to twelve, one of twelve words, on the key | EFFORT, ROUGH, WORD, PEOPLE, TAPE |
| CROWD | Ten people you can tell apart, over a bed for thousands | PEOPLE, TOGETHER, WORD (0 is anything) |
| ANSWER | Eight people who sing back what feeds the operator | EARS, HOLD |
| SYRINX | A bird with two voices | PRESSURE, SHAPE, SWEEP, PHRASE, SECOND, SIZE |
| GEARS | Teeth in mesh on the key, a shaft on the beat | LOAD, WEAR, SPEED, SPIN UP |
| PRESS | A stamping press: valve, ram, what it strikes | SPEED, METAL, RING |
| STEAM | A steam engine and its whistle | SPEED, WHISTLE, CHORD |
| BRAKE | A disc that squeals, and groans as it stops | PRESS, MODE, WARP, STOP |
| SWARM | One to sixteen insects that fly and listen | COUNT, WING, CHIRP, TOGETHER |
| SCRAPE | A point drawn or a ball rolled over ridges | SPEED, ROUGH, ROLL |
| ICE | A crack heard through a sheet of lake ice | FAR, HOPS, RING |
| WHISTLER | Lightning heard along the Earth's magnetic field | FAR, HOPS |
| SEA | Waves that break, run up the shore and drag back | SWELL, SHORE, OFTEN, DRAG, GULLS |
| HELICOPTER | Blade slap, the wash, a tail rotor, an engine | SLAP, FAR, FLY, ENGINE, BLADES |
| SHOT | A blast wave, then the ground and the place answer | POWER, PLACE, FAR, CRACK, GLANCE |
| CLAPS | One pair of hands to a full house | PEOPLE, KEEN, TOGETHER, HALL, WHISTLES, WHOOPS |
| TELEPHONE | Two bells and a clapper thrown from one to the other | PATTERN, HARD, SPEED, BOX |
| FRET | A finger along the windings of a string | SPEED, REACH, WOUND, STRING |
| BREATH | Air in through a mouth, and out again | EFFORT, MOUTH, KEY, OUT |
| SWELL | A crash cymbal run backwards, or just struck | LANDS, STEEP, AFTER |
| TUTTI | An orchestra struck all at once, played back by the key | CHORD, FORCE, WEIGHT, SEATS, LENGTH, GRIT, AGE, AIR |
| BODY | A string that can be a bar, a drumhead, a plate or a bell, and change while it rings | SHAPE, MELT, STUFF |

### People

The folds open and shut once a cycle. EFFORT shuts them faster and for longer, tips the spectrum up, opens the jaw and
draws the upper resonances together near 3 kHz. The throat has five resonances. The lift that all the missing ones above
would give is put back afterwards (`Rest`).

ROUGH is one mechanism, not an effect on top. Each cycle's length and strength follow from the last through a map with one
hump. As it is pushed, cycles go in pairs, then in fours, then never repeat. High up, the false folds join in, one beat to
two or more of the true ones. The average stays on the key.

People in SHOUT and CROWD each have their own pitch, throat, start, pace and place. Twelve are never in unison.

**The dance-record shout.** Three things made a shout sound that way: it was short, it was pitched with the key, and it was
coarse. Here each is a control. The envelope cuts it. TAPE moves the throat and the speed with the key, as playing a
recording faster does. The patch's BITS and RATE make it coarse. "Short yeah" sets all three.

### Birds

A syllable is one loop of two muscles, breath pressure and tension. The phase between them alone makes it rise, fall, arch or
dip. The source goes from a pure whistle to a harsh train of pulses with TONE. Two sources share one breath, so with SECOND up
you hear the notes between them as well. PHRASE holds one syllable or makes eight kinds of song from a held key.

**A melody as song.** `use "birdsong"` in SPL turns a tune and a line of signs into notes and lanes:

    let song = birdsong([[0, "G5", 4], [4, "E5", 4], [8, "D5", 8]], "/! t6 ~", 16)

`-` whistles, `/` rises, `\` falls, `^` arches, `v` dips, `t6` trills six to the step, `<` speeds up, `>` slows down, `~` goes to
and fro, `x` churrs, `3` says it three times, `.` is silent. `!` sweeps wide and `,` a little. FIRST LIGHT is written with it.

### Machines

Each machine is built to suit the key and the song. The gear gets the number of teeth that puts its mesh on the note, and the
shaft turns a whole number of times (or a simple part) to the beat. A bearing's taps come 3.58 to a turn, so they never line
up. SPIN UP and STOP take the pitch with them. In the Room, players keep time through nearby impacts.

### Things that happen

Eight things that happen rather than play (General MIDI's effects, docs/GM-MODELS.md, "Struck things and effects"). Each throws
its own dice at every key, so no two are the same, and each is set out on the keys: a low key is a bigger wave, a heavier
helicopter, a fuller house, a larger gun; a high one a ripple, a drone, one person clapping. FRET and BREATH answer the key
coming up as well as going down. SWELL counts in the song's beats, so it lands where you meant.

**A house applauding.** The nearest twenty are people: each has a pocket, a pace that drifts, a place, a time to join in and a time to
stop. Everybody behind them, up to twelve hundred, is a clap thrown at chance from a shelf of thirty-two, worked out by the same
two hands as the engine loads. How loud and dull each is follows from its place: people fill a floor, so the i-th nearest is the
root of i away. Every near clap comes back off three walls before the hall has it. So a house is hands all the way to the back, and never hiss. One
person begins and it spreads in about half a second. Let go, and most stop within a second, the last few in about two and a half.

### The orchestra hit

The famous one, on an early eight-bit sampler, was the chord that opens the Infernal Dance in Stravinsky's *The Firebird* (1910), taken off a record and
pitched down a minor sixth (Wikipedia, "Orchestra hit"). TUTTI is that kind of thing, made of our own orchestra. No recording of anybody goes into it.
`tools/wild/tutti.mjs` has our own models play it in the engine, as hard as they go, and writes `src/stellate88/TuttiRecord.inc`: 254 KB, eight bits.

- **Two records.** The stroke is a scored chord: contrabassoon, basses, tuba, trombones and bassoons at the bottom, horns and trumpets in the middle, violins and
  high wood on top, kettledrums, a big drum and cymbals. The octaves are one note in five of them, and make CHORD's other chords.
- **The harmony is our choice.** What we could look up names the chord but not its notes, nor who plays it. Ours is minor, with its third from the horns up.
- **They play a minor sixth high** and the record is slowed by as much, so the orchestra is larger than life.
- **The blow.** Everybody is cut in at full voice, within some 3 ms. The brass is steepened as a hard-blown tube does it (the top of the wave catches up its
  foot). A needle rides the whole, and a limiter that sees 1.5 ms ahead takes what stands out.
- **AGE** is the record and the sampler: driven into its ceiling, and nearly one ear. At 0 it is a clean, wide hall (`Hall stab, model`).
- **GRIT** is the converter: coarser steps of a curve, and fewer looks a turn of the record. So its steps, and the images over them, follow the key.
- The key is the record's speed. Low keys are long and dark, high ones short. Past an octave and a half from middle C two copies an octave apart share it.

    node tools/wild/tutti.mjs [--say] [--hear out.wav [stroke|octaves] [strings|brass|floor|air]]

Run it again when an instrument it uses improves. It takes about a minute.

### The rest

A swarm is held together by a spring to its middle, and each insect listens to the others. A scrape is one fixed stretch of
surface, so the same hand makes the same sound. Ice and whistlers obey the same law from very different physics: high notes
arrive first, so a click becomes a fall. BODY's twenty modes move while they ring, so a drum can end as a bell.

## Connecting them

WILD is an operator like any other, so anything can move it and it can move anything. In the links between operators, EXCITE or FM into a
WILD operator is a push:

| Pushed | What the push does |
|---|---|
| SHOUT, CROWD | Works the lungs, and roughens a little |
| ANSWER | Is listened to. People take up their own notes from it |
| SYRINX | Adds to the breath |
| GEARS, PRESS, STEAM, BRAKE | Loads or jolts the machine |
| ICE, WHISTLER | A jump up cracks it again |
| BODY | Rings it. Once fed, BODY makes no blow of its own |

The matrix works both ways, so a bird can blow a string that pushes the bird back ("Bird on a cello"). "Kick shouts", "Press in a
throat", "Choir in a bell" and "Answered piano" are the others.

**Fingers.** SLIDE is a new modulation source: controller 74, kept apart for each key when every key has its own channel, as an
MPE keyboard sends it. On the sounds tagged `mpe` slide goes to effort or its like and pressure to roughness. A keyboard that
sends pressure as channel pressure still moves every note of the track at once: only key pressure is a key's own.

## The units

For NET (docs/MODELLER-GUIDE.md), each in `src/stellate88/Unit*.cpp`, named there by a line `S88_UNIT(name)`. A joint works both ways inside
the sample: what a mouth is held to changes what the mouth can say.

| Unit | What it is | Joined by | Gives |
|---|---|---|---|
| `shout` | One person yelling a word. `push` is the lungs, at audio rate | `mouth`, a line | sound, a ramp per opening of the folds |
| `crowd` | Up to 24 people, a chant, and thousands behind | `air`, a line | two sides |
| `syrinx` | A bird: two voices on one breath | `beak`, a line | sound, its breath, its muscle |
| `press` | A mass thrown again and again. `clock` strikes it from outside | `head`, a law | the blow, a ramp per stroke |
| `gears` | Teeth that meet at the note, worn, on a bad bearing | `shaft`, a law | the push, a ramp per turn |
| `scrape` | A point drawn over ridges | `point`, a law | its push |
| `ice` | Any sound heard through a frozen lake: high notes first | cables only | what reaches you |
| `swarm` | Insects that fall into step, and jump at what they `hear` | cables only | two sides |

A law makes no sound alone: join it to a `body` or a string. The models are also units, as `WILD:SHOUT` and so on, but those
have no ports.

Eight sounds are made of them (`ui/spl/presets/patches/wild-joined.spl`): "Shout into a piano", "Chant in a piano", "Two birds on one
string", "Gears in a growing bell", "Comb over anything", "Drum under ice", "Startled crickets" and "Person into bird".

## How close

**SHOUT against 19 singers** (VocalSet, singing straight and then belting, and in vocal fry; `docs/VOICE-MEASURED.md`). The
singers are the target for how the voice moves with effort, not for any one of them. Men, straight to belt, against EFFORT 0 to 127:

| Measure | Singers | Model |
|---|---|---|
| Spectral centre, Hz | 688 to 1062 | 818 to 1250 |
| Energy over 1 kHz against under, dB | -8.2 to -2.9 | -8.4 to +1.7 |
| Fall of the spectrum, dB an octave | -11.1 to -8.3 | -9.9 to -4.5 |
| Ring near 3 kHz, dB | -18 to -12 | -21.5 to -9.7 |
| First harmonic over second, dB | -2.4 to -3.0 | +3.6 to -7.8 |
| Harmonics over noise, dB | 16 to 9.5 | 17 to 16, up to 26 between |

The model covers the singers' range and goes on past it, which a yell should. It is too clean in the middle of EFFORT; ROUGH at 40
brings the noise to the singers' figure. Its brightness is not one steady climb either: the
energy over 1.8 kHz against that under it is greatest near EFFORT 90 and then falls by about a third, because the jaw opens and
fills the band below. Whether a real yell does that was not measured. ROUGH pairs cycles from about 32 of 127, gives a true octave under at 64 (a man; later for a
woman), and stops repeating at about 80. Fry was measured at about 11.5 dB of harmonics over noise, and the model passes that
figure on its way up.

**The unit `shout` against 43 recorded shouts**, single words from a sound library installed on the machine, measured where they
lie. Medians. The unit is set to its own spread of efforts, words, sizes and notes, 132 shouts:

| Measure | Recorded | Unit | WILD:SHOUT |
|---|---|---|---|
| Length, ms | 490 | 430 | 430 |
| Rise, ms | 70 | 50 | 40 |
| Climb into the note, semitones | 2.8 | 1.4 | 1.1 |
| Drop out of it, semitones | 5.3 | 4.9 | 1.6 |
| Energy over 1 kHz against under, dB | -7.0 | -6.2 | -4.9 |
| Over 1.8 kHz, dB | -12.5 | -11.9 | -8.8 |
| Over 5 kHz, dB | -25.4 | -35.6 | -50.0 |
| Spectral centre, Hz | 819 | 1056 | 1134 |
| Part of it with a pitch | 0.78 | 0.99 | 0.99 |
| Roughness | 0.121 | 0.102 | 0.059 |

The unit's settings were moved until these came near, so this shows it can be put there, not that it predicts shouts it has not
met. It still has 10 dB too little over 5 kHz, climbs half as far, and is pitched all through where people lose their pitch at the
edges. The recordings were equalised for records, and the pitch follower makes octave errors on rough voices. The operator's own
SHOUT was left as it was: use the unit where a shout has to stand alone.

**The unit `crowd` against recorded cheers**, studio effects, octave by octave in dB:

| | 125 | 250 | 500 | 1000 | 2000 | 4000 | 8000 | 16000 Hz | heave |
|---|---|---|---|---|---|---|---|---|---|
| Recorded | -22.9 | -12.1 | -2.9 | 0 | -0.5 | -4.9 | -19.9 | -40.9 | 2.5 to 3.1 dB |
| Unit, roar at 0.8 | -16.5 | -9.2 | -3.3 | 0 | -1.5 | -4.9 | -14.6 | -32.2 | 1.8 to 2.8 dB |

It was set to these too. The middle four octaves are within 1 dB; the bottom and the top are 3 to 9 dB too strong.

**The units' energy**: with every setting moving, what goes in less what is stored less what is lost stays under 0.3% for a shout on
strings and on a bell, a crowd on a plate, a bird on a string, a press, gears and a scrape. The `cello` keeps no account of its losses, so a
bird on one is only checked to hold no more than was put in. 300 rounds of chance settings on eight joined patches: nothing broke. The
loudest reached 849 times full scale, so a patch with its settings at extremes needs its level turned down.

**CLAPS against recorded audiences** (seven, old optical film, one ear, so nothing over 8 kHz can be compared), octaves in dB under the one at
1 to 2 kHz, and how unevenly the claps fall: the spread of the level over 5 ms, and the kurtosis (3 is plain noise), 0.8 to 5 kHz:

| | 125 | 250 | 500 | 2000 | 4000 | spread | kurtosis |
|---|---|---|---|---|---|---|---|
| Recorded | -16 to -25 | -7 to -15 | -5 to +1 | -5 to +3 | -7 to -13 | 1.4 to 4.6 dB | 2.6 to 8.7 |
| Before, key 48 | -18.6 | -11.3 | -3.6 | +0.7 | -3.3 | 1.4 | 3.2 |
| Now, key 48 | -19.4 | -9.7 | -3.6 | -2.6 | -7.8 | 2.3 | 4.2 |
| Now, key 76, a club | -19.6 | -10.5 | -2.1 | 0.0 | -5.1 | 4.9 | 11.6 |
| Now, key 36, a hall | -18.2 | -8.2 | -3.1 | -3.3 | -8.4 | 1.9 | 3.6 |

A small house is more uneven than any audience held.

**TUTTI**, one key at C4, velocity 100, as General MIDI plays it, in dB. The bands are of the first 60 ms:

| | 0 to 60 ms | 0 to 300 | 60 to 250 Hz | 1.5 to 5 kHz | peak over the first 300 ms |
|---|---|---|---|---|---|
| The one before | -18.9 | -20.8 | -24.3 | -25.3 | 11.8 |
| Now | -14.9 | -16.1 | -20.3 | -22.1 | 10.2 |
| The library's recorded hit | -17.8 | -19.6 | -20.8 | -26.6 | 14.6 |

The Main strip's mono bass turns the lows against the rest, and that alone makes higher peaks of anything squared off: the lows are held apart from
the rest for that reason. Nobody has listened to this one yet.

**Tuning**, C2 to C7: every model with a pitch is within 8 cents, except ANSWER at C7, 16 cents flat. A shout climbs
into its note and falls out of it, which is meant.

**Steadiness**: chance settings moved and pushed at chance, 300 rounds of each model after the last change: nothing broke or ran
away, and nothing passed 1.25. Every earlier preset and song renders bit for bit as before.

**Cost**, nanoseconds a sample for one voice (a sample is 20,833 long). The chip charges 6 slots for all of them:

| SHOUT | twelve people | CROWD | ANSWER | BRAKE | SWARM | the rest |
|---|---|---|---|---|---|---|
| 165 | 571 | 313 to 489 | 392 | 167 | 59 to 150 | 22 to 83 |

So a gang, a crowd and ANSWER are charged too little: several of them held as chords cost far more than the price says.

The units, against one oscillator in a patch (29 ns when this was measured, on a busy machine): `shout` 4.0, `crowd` 5.9, `syrinx`
4.5, `swarm` 3.5, `ice` 10.3, `press`, `gears` and `scrape` 0.4 each. `open_strings` is 22.3, so a shout in a piano is mostly the piano.

## Which to believe

- **By measurement:** SHOUT's effort and roughness; the unit `shout`'s length, drop and brightness; the unit `crowd`'s spectrum
  between 500 Hz and 4 kHz; the tuning of everything.
- **By law, checked on a spectrogram:** gear mesh with its sidebands, the falls of ICE and WHISTLER, a bird's syllables and the
  difference tones between its two sides, BODY's shapes, the brake slowing to a groan.
- **By guess:** the operator CROWD's bed and how its roar swells, the time each word takes, SWARM's wing, SCRAPE's surface, the steam
  engine's chimney, all balances between parts, and what ANSWER's people do. These are the first to compare with the
  recordings in [STUDY-SOURCES.md](STUDY-SOURCES.md).
- **Likely to disappoint:** consonants. K, G and P are a gap and a puff, so GO and UP lean on their vowels.

The physics is from the usual literature and was written from general knowledge, not looked up again: Klatt's glottal
pulse, Peterson and Barney's vowels, Titze and others on period doubling, Gardner, Laje, Amador and Mindlin on birdsong, Randall
on gears and bearings, Eckersley on whistlers, Kuramoto on things that fall into step.

## Three pieces

TURNSTILE (128, a dance track with a stadium in the break), FIRST LIGHT (76, a tune said by birds) and NIGHT SHIFT (100, a works at
night) are in `ui/spl/songs`.
