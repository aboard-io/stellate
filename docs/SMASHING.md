# What a blow does to an instrument

Strike a drum head, then its shell. Listen to the impact and the next few notes. The contact can sound even when it leaves the instrument unchanged.

## Six rules

1. The [physics engine](PHYSICS.md) reports where two bodies meet and how fast they close.
2. Each instrument decides how a hit affects its parts. A hit on a key can play a note.
3. A resting object can keep a key down or damp a string. Remove it and listen again.
4. A local joint can loosen before the whole frame breaks.
5. A frame has four damage thresholds. The same impact can leave two instruments at different grades.
6. Use `room.mend slot=2` to repair a damaged object in slot 2. Omit the slot to mend all eligible objects. Repair leaves scheduled throws in the song.

## What the frame can take

Read `tabletop.damage[slot]` in the engine status. The first value is the grade, from 0 to 4. The second is peak work in joules. The next four values give that frame’s thresholds in ascending order.

| Grade | Threshold | Work in joules |
| --- | --- | --- |
| 1 | MARKED | 0.00001 × U |
| 2 | HURT | 0.16 × U |
| 3 | BROKEN | U + T |
| 4 | CRUSHED | 5.6 × U + T |

[Crush.h](../src/stellate88/table/Crush.h) estimates U from the frame’s weight, proportions, materials and joints. T adds 1.55 joules per extra member of a tied bundle with implicit joints. The grade counts the thresholds the peak reaches. Use the values for the assembled object. A bare instrument and one on a stand can differ.

## By how it sounds

| Try | Listen for |
| --- | --- |
| Land a brick on piano keys, then on strings | Held notes on the keys, a buzz and a shorter ring on the strings |
| Hit the bridge of a cello or guitar | A sudden change in pitch or a loss of sustain |
| Strike the head and shell of a snare | A drum stroke and a separate knock |
| Hit a marimba bar, then its tube | A ringing bar and a change in resonance |
| Strike the bell of a trombone | A clang that interrupts the played note |

See [the instrument responses](PHYSICS.md#what-a-blow-does-to-what-plays) for the parts each model simulates. A change in sound can occur without a visible crack.

## How it is tested

[The drop test](../tests/table/crush.test.mjs) checks that every Room object has four increasing thresholds. It compares grades for drops from 50, 150 and 300 cm.

[The sound test](../tests/table/smash.test.mjs) targets selected parts of twelve instruments. It compares each performance with a pass without the brick. At 3 and 12 m/s it checks the burst from the instrument itself. At 12 m/s it also compares frequency bands starting one second after impact.
