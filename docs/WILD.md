# WILD: shouts, birds, machines and strange bodies

2026-12-22. The operator kind WILD (`src/stellate88/Shout.cpp`, `Syrinx.cpp`, `Machine.cpp`, `Strange.cpp`, what they share in
`Wild.h`) has thirteen models. All of it is worked out as it plays. Nothing is a recording or a resynthesis of one, and no model
was fitted to one person, animal or machine.

**Nobody has listened to any of this.** It was built from published physics, then checked by measuring and by looking at
spectrograms. "How close" below says which models were compared with something real. Only SHOUT was.

    build/s88wild play SHOUT out.wav note=57 pos=110 cons=9     one model, one note
    node tools/wild/hear.mjs "Whale" out.wav 6                  a factory sound in a phrase, through the engine
    build/s88wild song ui/songs/turnstile.json out.wav 60       a song
    node tools/wild/study.mjs shout|tune                        SHOUT's voice measures; every model's tuning and level
    node tools/wild/look.mjs out.png a.wav b.wav --top 8000     spectrograms, one under the other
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
recording faster does. The patch's BITS and RATE make it coarse. "Yeah, short" and "Go, gated" set all three.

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
up. SPIN UP and STOP take the pitch with them.

### The rest

A swarm is held together by a spring to its middle, and each insect listens to the others. A scrape is one fixed stretch of
surface, so the same hand makes the same sound. Ice and whistlers obey the same law from very different physics: high notes
arrive first, so a click becomes a fall. BODY's twenty modes move while they ring, so a drum can end as a bell.

## Connecting them

WILD is an operator like any other, so anything can move it and it can move anything. In the Neural 9 matrix, EXCITE or FM into a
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
throat", "Choir in a bell" and "Piano, answered" are the others.

**Fingers.** SLIDE is a new modulation source: controller 74, kept apart for each key when every key has its own channel, as an
MPE keyboard sends it. On the sounds tagged `mpe` slide goes to effort or its like and pressure to roughness. A keyboard that
sends pressure as channel pressure still moves every note of the track at once: only key pressure is a key's own.

## How close

**SHOUT against 19 singers** (VocalSet, singing straight and then belting, and in vocal fry; `docs/VOICE-MEASURED.md`). The
singers are the target for how the voice moves with effort, not for any one of them. No recordings of shouting were used, because
none had been cleared. Men, straight to belt, against EFFORT 0 to 127:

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

**Tuning**, C2 to C7: every model with a pitch is within 8 cents, except ANSWER at C7, 16 cents flat. A shout climbs
into its note and falls out of it, which is meant.

**Steadiness**: chance settings moved and pushed at chance, 300 rounds of each model after the last change: nothing broke or ran
away, and nothing passed 1.25. Every earlier preset and song renders bit for bit as before.

**Cost**, nanoseconds a sample for one voice (a sample is 20,833 long). The chip charges 6 slots for all of them:

| SHOUT | twelve people | CROWD | ANSWER | BRAKE | SWARM | the rest |
|---|---|---|---|---|---|---|
| 165 | 571 | 313 to 489 | 392 | 167 | 59 to 150 | 22 to 83 |

So a gang, a crowd and ANSWER are charged too little: several of them held as chords cost far more than the price says.

## Which to believe

- **By measurement:** SHOUT's effort and roughness, and the tuning of everything.
- **By law, checked on a spectrogram:** gear mesh with its sidebands, the falls of ICE and WHISTLER, a bird's syllables and the
  difference tones between its two sides, BODY's shapes, the brake slowing to a groan.
- **By guess:** CROWD's bed and how its roar swells, the time each word takes, SWARM's wing, SCRAPE's surface, the steam
  engine's chimney, all balances between parts, and what ANSWER's people do. These are the first to compare with the
  recordings in [STUDY-SOURCES.md](STUDY-SOURCES.md).
- **Likely to disappoint:** consonants. K, G and P are a gap and a puff, so GO and UP lean on their vowels.

The physics is from the usual literature and was written from general knowledge, not looked up again: Klatt's glottal
pulse, Peterson and Barney's vowels, Titze and others on period doubling, Gardner, Laje, Amador and Mindlin on birdsong, Randall
on gears and bearings, Eckersley on whistlers, Kuramoto on things that fall into step.

## Three pieces

TURNSTILE (128, a dance track with a stadium in the break), FIRST LIGHT (76, a tune said by birds) and NIGHT SHIFT (100, a works at
night) are in `ui/spl/songs`.
