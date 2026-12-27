# Round 3: the Table, the new synths, three effects

Two strict readers went through the code, the faces and the pictures of round 2, and a listener heard everything blind, twice, in two
orders. Nearly all of it is **not ready**. The owner sees a thing when both readers say it is.

| Part | First reader | Second reader |
| --- | --- | --- |
| The Table: seven instruments, the piano's machines | [table-a.md](table-a.md) | [table-b.md](table-b.md) |
| Twenty synths, four sequencers | [synths-a.md](synths-a.md) | [synths-b.md](synths-b.md) |
| Mortar, Sawmill, Camshaft | [effects-a.md](effects-a.md) | [effects-b.md](effects-b.md) |

**Each finding is a claim.** Look in the code first. Mend it if it is true, with a test that fails without the mend. Say so if it is not,
with the line that shows it. Where the two contradict each other or the list below, the list below decides. Do first what a player would
notice first.

## Who mends what

| Who | Files |
| --- | --- |
| synth engine | `src/stellate88/Unit*.cpp`, MonoUnit.h, OscLanes.h, Coast.h, Monos.h, DrumsMore.cpp, the presets |
| faces, ten keyboards | their files in `ui/kit/classics/`, the shared classic-*.js |
| faces, the odd ones | drum-bench.js, the drum machines, the four complex voices, Sextant, unruly.js |
| winds | trombone and clarinet: `src/stellate88/table/`, `ui/table/things/`; Blown.h |
| strings, and the ground | cello and guitar; Tabletop.cpp, World.h, Thing.h, PianoRoll.h, Played.h, `ui/table/page.js`, grip-hand.js, the near view |
| struck | snare, marimba, clavinet; Rung.h |
| piano | the prepared piano, its machines, the throwing (its own order: the physics of a real concert grand) |
| beat repeat | Sawmill.* and its face |
| step effects | Camshaft.* and its face, Tempo.h, and the metre in the engine |
| drum bus | Mortar.* and its face |

## Decided

**The synths**
- Basement's circuit stays as it is. It was heard as 8. What a reader misses from the old machine is no reason to change a sound that is liked.
- Not every circuit has to be whole. Make each better to play, not more like the old one.
- On, off and either-or are keys, never a slider: Just, Over, Odd only, Keys and the like.
- Chandelier's two switches of a third and two thirds become one slider for how far the filter follows the keys. Its destinations of
  modulation stand by the candles they move.
- What a hand can drag is blue wherever it can be dragged, and a handle goes where the hand goes. A handle that moves one way shows one way.
- The name of an instrument stands once on its page, not four times.
- **What was heard, for all of them:** the same attack on every note, ends that are cut off, harsh highs. Vary the attack a little, as a
  circuit does. Let a note end in its own time. Look for what is shrill above 5 kHz at the start settings.
- Spindrift was last both times: a bump at each note (a flat step of .35 into both combs), a rasp, a shrill top. Find it a gentle, pitched
  sound to begin with.

**The Table**
- The piano keeps 88 keys, its soundboard, its lid and three pedals.
- The owner's rule for the piano holds for all: "Follow the actual physics." A string, a reed, a bar and a skin do what the real one does,
  damped where the real one is damped.
- Blue is what a hand can move, and only the part that is taken hold of. A whole thing is never blue.
- A bar that falls off the marimba is a real moving thing, and its place is empty.
- Hands, fingers, reed, keys and tools are seen in the near view and on a phone.

**The effects**
- **Mended already, by the person who joins:** all three get the same grid (`c.grid`, a SongGrid), with where the loop began and `bar`, the length
  of a bar in sixteenths. Mortar forgets what nobody heard. A setting in steps is read one way everywhere (to the nearest), and a preset
  names its note ("F1").
- `SongGrid::bar` says 16 in every song. Step effects carries the song's metre to it, first of all and in a commit of its own. Beat repeat uses
  it and does not make its own.
- Camshaft's first pattern must keep the beat. It was heard as 5: it swallows the kick. The start is the first thing that anybody hears.
- When the transport stands, both go on by a clock of their own at the song's tempo when something is played into them, and what is held by hand
  can always be let go.
- Nothing that is needed lies under the bottom edge of the device at 1440 by 900.
- One word for one thing: an effect that shuffles slices is not a shuffle, which is swing. The peak of a filter is Resonance.

## What was heard

Marks out of 10, blind, first order and then the second where there was one.

| Synth | | Synth | | Synth | |
| --- | --- | --- | --- | --- | --- |
| Taproot | 7.5, 8 | Snapper | 8 | Triphammer | 5.5, 6: muffled, even |
| Basement | 7 | Cricket | 6.5 | Vespers | 7 |
| Tandem | 5, 7 | Turnstile | 6 | Chandelier | 7.5 |
| Promenade | 8 | Spindrift | 4, 5 | Sextant | 8 |
| Brigade | 8.5 | Roundelay | 5 | Bellwether | 6.5 |
| Jacquard | 6 | Cascade | 8 | Mayfly | 5, 7: its long cymbal is harsh |
| Looking Glass | 7.5 | Sideboard | 5.5 | | |

| On the Table | dry | in its starts |
| --- | --- | --- |
| trombone | 6 | 7, and 4: "motorboat" |
| clarinet | 5, 7.5 | 5, 5.5 |
| cello | 7.5 | 8, 8.5 |
| guitar | 8 | 8, 8.5 |
| snare | 7 | 7.5 |
| marimba | 7 | 7, later 5.5 |
| clavinet | 4, 6: ticks at soft notes, chopped ends, a low rattle | 5 |

| Sawmill | | Camshaft | | Mortar | |
| --- | --- | --- | --- | --- | --- |
| Dry | 9 | Dry | 9 | Dry | 7.5, 8.5 |
| Roll at the end of eight | 9 | Shut the back door | 5.5 | Tight machine | 9 |
| Build over a bar | 8.5 | Rubber line | 8.5 | Trap low end | 7, 8.5 |
| Tape stops every four | 8 | Snare down the hall | 8 | Open the room | 8 |
| Half time | 7.5 | Five turns round four | 8 | Weight for house | 8 |
| Triplet turnaround | 7 | Loose ends, Faster and faster | 7.5 | Dry the room | 7.5 |
| Hold and run up, Slows and sinks | 7 | Ghosts in the grit | 7: splutters at the end of a bar | Behind the band, Glue and warmth | 7 |
| Pickup into the bar | 6: too often | Dub corner | 6 | Rumble under techno | 6.5 |
| Stutter a voice | 4.5: broken attacks | Octaves on their toes | 5: muddy | Blown speaker | 4, as it is meant |
| There and back | 4: scratchy, lurches | **as it starts** | **5** on drums, 7 on a pad | | |

## When it is done

Each writes a list beside its own round 2 notes: what was mended, what was not so, what is left. New pictures at desk and phone size. Then
the last commit is "ready for review: NAME".
