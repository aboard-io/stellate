# What a blow does to an instrument

One page that every model answers to. The physics engine says what met what, where, how hard and for how long ([PHYSICS.md](PHYSICS.md)). The instrument's own model decides what that sounds like.

## Six rules

1. **A blow plays the thing.** Its energy goes into the instrument's own strings, skin, bars, metal or air column, where it landed. The noise of the brick comes second.
2. **A thing at rest on it changes it.** A brick on strings buzzes, then mutes. A rag in a bell chokes it. It goes on until the thing is taken away.
3. **Damage changes the model, never only the picture.** A dent narrows the bore, a crack opens a loss and a rattle, a lost string is lost. Afterwards the same phrase sounds different.
4. **Stored energy comes out.** Strings, skins, springs and bellows are under load. When they let go, that load moves something and is heard.
5. **It plays on with what is left.** The player goes round the damage and fails in an interesting way. Silence is the last stage.
6. **It looks like what it is made of**, pieces cut from its own shape. Wood splinters, brass folds, glass shards, skin tears, iron cracks. Everything can be mended.

## What the frame can take

For a closing contact Box3D gives the normal impulse and closing speed. Multiply them by half of (1 − restitution) to get lost work. Share it in proportion to compliance. Sum contacts between the same bodies for 50 ms so two feet landing together count as one blow. The largest share so far sets the grade. Repeated smaller blows still wear the local joints.

When a throw lands on a stand and tumbles off it, grade the landing. A floor contact more than 50 ms later still sounds and loads individual joints. It does not grade the frame a second time during that tumble. Sleep ends the tumble. A new instrument contact always counts.

`table/Crush.h` weights the solids by volume × density from `ui/table/materials.json`, scaled to the thing's mass in kg. With E in GPa, density ρ in g/cm³ and b = min(1, twice the narrower span / unsupported height), estimate U = 0.092 × kg × b² × mean(E/ρ) plus the work to pull each fastening 1 mm: 0.35 J per implicit joint when a form has no explicit `Hold` fastenings, or `f.hold[h].force * 1e-8f` J per explicit `Hold` fastening (1 mm of withdrawal at `force` dyn). For a geared shaft between bearings, assume half the height is unsupported. Tied bundles add T = 1.55 J per extra member. Relative stiffness is b × kg⁰·²⁵ × mean(`springOf(m)`), where `springOf(m)` = √(max(0.25, E_along) × (E_across / E_along)) (with `m.across` holding the across-to-along ratio `E_across / E_along`). Use at least 0.25 GPa for E here, including for projectiles. For the oak floor, take the participating mass to equal the load. Allow up to three times the compliance for bending underneath the blow and a factor of 2.4 for floorboards spanning adjacent joists. These factors, the 0.043% yield strain and joint travel are estimates.

| Joules | MARKED (U/100000) | HURT (0.16 U) | BROKEN (U + T) | CRUSHED (5.6 U + T) |
|---|---:|---:|---:|---:|
| Grand | 0.00815 | 130.4 | 819.8 | 4570 |
| Cello | 0.000145 | 2.32 | 14.49 | 81.13 |
| Marimba | 0.000698 | 11.16 | 156.6 | 477.6 |
| Snare | 0.000189 | 3.03 | 18.94 | 106.1 |
| Trombone on stand | 0.000541 | 8.65 | 54.08 | 302.9 |

BROKEN releases the main joints. CRUSHED also removes the supports. The Room reports each slot's grade, peak joules and four thresholds in `tabletop.damage`. See `tests/table/crush.test.mjs` for the drop heights and contact points.

## By how it sounds

| | The blow itself | Something leans on it | Hurt | Broken |
| --- | --- | --- | --- | --- |
| **Strings** (piano, cello, guitar, harp, clavkeys) | A crash over all it touches, short under dampers | Buzz, wrong pitch, mute | Out of tune, a rattling board | A string whips and cracks, the frame shifts the others |
| **Brass tubes** (trombone) | The bell clangs | The bell is stopped: muffled, sharp or flat | A dent bends some notes more than others and stiffens the slide | A joint lets go: a short, wild, bell-less horn, or a mouthpiece alone |
| **Keyed winds** (saxophone, clarinet) | A clank, pads slap, the reed squeaks | A tone hole covered or held open | A pad leaks: low notes fail first and jump up | A joint opens: the pipe ends there |
| **Skins** (snare, kick) | A hit, louder at the middle | Dead, higher | Slack on one side, wires hang loose | The head splits: a slap and the shell |
| **Bars and plates** (marimba, vibraphone, thunder sheet) | A stroke with the wrong mallet | Mute | A cracked bar is flat and short | A bar gone: its resonator still breathes |
| **Voice** (singing robot, `singer`, `baritone`, `choristers`, `giant`, `kettle`, `automaton`) | The frame rings | A vowel pushed out of shape | A leak wheezes, a bent ring spoils one vowel | No jaw: every vowel is open |
| **GM Room bodies** (`pedal-harp`, `tubular-bells`, `concert-vibraphone`, and the other bodies in `ui/table/gm-room.json`) | Excites their strings, tubes, bars, reeds, pipes, skins, or shells where struck | Buzzes, detunes, damps, or stops the part it rests on | Detunes strings, leaks pads, bends valves/tubes, or cracks bars | Releases joints, drops bars/strings, splits heads, or silences the damaged path |
| **Electric** (synths, tape, speakers) | A knock through the circuit or the springs | A knob or a reel held | A cone rubs, a contact crackles, the tape creases | A cone tears, a module is dead |

## How it is tested

Each named part of each instrument, at two speeds, while a steady phrase plays: its own sound bursts, not only the brick's, and one second later the phrase differs from the unhurt one. A part for which nothing changes is listed with a reason.
