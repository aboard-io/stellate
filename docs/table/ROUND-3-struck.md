# Table, round 3: the snare drum, the marimba, the clavinet

What was found (docs/round-3), and what became of it, beside [round 2's list](ROUND-2-struck.md). *Mended* has a test or a picture; *not so* was
looked at in the code or measured; *left* says why, and where it belongs. Nobody here can hear: the sound was measured, and wants a listener.

Pictures: snare [desk](snare-desk.jpg), [near](snare-near.jpg), [phone](snare-phone.jpg); marimba [desk](marimba-desk.jpg), [near](marimba-near.jpg),
[phone](marimba-phone.jpg); clavinet [desk](clavinet-desk.jpg), [near](clavinet-near.jpg), [phone](clavinet-phone.jpg).

## Snare

| Found | | How, and where |
|---|---|---|
| A wire is a ribbed rod | mended | Twenty wires, each a coil: `snare/look.js` |
| The roll over the rim alternates, and only the left stick can lie there | mended | The left hand alone, about half as dense |
| One place of the skin to tap | mended | Thirty-seven, none more than 5.4 cm from the finger, each as far from the middle as it is |
| Coins: the seventh has no flight, and the picture reads another number for it | mended | Twelve, each with its own height, told as small numbers (`more`) |
| A drum may lose blows that fall together | mended | Sixteen places in a step; past that two that are nearest are one, as strong as both. The same in `Rung.h` |
| Blows land by where they were meant, not where they met | mended | `q.met.at` here, on the marimba and on the clavinet. What comes down beside the drum meets its stand |
| The turned lugs change nothing that `struck::control` sees | not so | It compares the tuning to a millionth, and a change moves it by three |
| The lugs are mirrored | mended | Hardly to be seen: they are nearly square |
| The start's roll begins inside the first four bars | mended | It is in the last bar of eight |
| Things on it are blue all over | mended | Brass, felt and enamel, with a blue spot, tab or handle where they are taken |
| The lever is half out of the near view | mended | Seen lower and a little from the side. The camera does not go under the drum, so its wires are seen only where they hang out |

## Marimba

| Found | | How, and where |
|---|---|---|
| The slide's rod stops 11 cm short of its wheel | mended | A toothed rod, a wheel with as many teeth as a quarter turn needs, a crank on each shaft and a link between them |
| Machines meet one flat slab 88.6 cm high | mended | `face()`: each bar at its own height, the rails, the tubes' mouths, and gaps. Where a bar is gone they come down on its rail |
| Two bars that fall share one tube | mended | Thirty-seven tubes, each its own: `Tubes.h` |
| The slide gives a falling bar its tube back | mended | `Played::Blow::bare` |
| The mallets' rail lies across the bars; the bars are orange | mended | The rail is lower and further out. The wood is darker |
| A quick sweep of a finger skips bars | mended | `piano-hand.js`, one line: every key on the way. The clavinet and the piano have it too |
| A falling bar is not a body | left | The physics engine that is going under the Table |

## Clavinet

| Found | | How, and where |
|---|---|---|
| Bridge, pickups and the swing of the strings are mirrored | mended | `K.turn` goes the other way than was thought. The strings end on the bridge |
| The thin strings do not touch the anvil | mended | Each string is drawn by itself, and bends down to the anvil with its key |
| A second blow in one step makes the first sound early | mended | `Clavinet.h`, and `Played.h` with claude/r3-strings |
| Ticks at soft notes | partly | The tip on the anvil measures the same 18 dB under the note, soft or hard. But the tip that lets go was as loud as ever: at the softest, high up, the end was 15 dB louder than the string alone. It is as soft as the touch now: 9 dB less there, and as it was at a hard touch |
| Chopped ends, a low rattle | not found | An end takes 40 ms to fall by 25 dB, and nothing stands out in it. For a listener |
| The mute's slider at the edge of the picture lies on the things to throw | see claude/r3-strings | `page.js` |
| The wrench stands on the keys | left | The machines are under the keys, and the tuner comes from above |

`Press.h`, for its owner: a fifth blow while four still lie on the metal gives the rest of the first at once.

## They answer what sounds beside them

Each has a way in and a dial HEARS, and hears through the air as well (`World.h`, heard). The numbers are of sine tones and of the
takes, `node tools/listen/answers.mjs`; nobody has listened yet.

| | What answers | Measured |
|---|---|---|
| Snare, wires on | The skin takes up the note (`Wires.h`), the air inside moves the lower one, and the wires leave it and land again at the note's pace. Each landing is a contact, no noise | Over 2.5 kHz: 48 dB more than with them off. Tight ones 13 dB under that, and only at loud notes |
| Snare, wires off | The hollow drum, on the notes that fit it. The lever is on the shell: a hand, the dial, a lane, or a held D sharp | Over 2.5 kHz as quiet as the saxophone alone |
| Marimba | Thirty-seven tubes, each on its own note, a bar over it or none; water makes it shorter, and higher; full, it is dumb. The bars a little, for longer | A note that has a tube is 24 dB over one below them all. With the slide shut 10 dB less |
| Clavinet | A string whose key is held; with the YARN off (a lever on the right-hand panel) all sixty, and they ring on (`ClavStrings.h`) | In the yarn nothing at all |
| Clavinet, howling | Its pickups hear the loudspeaker, which is the way out it is tied to. Within half a metre and at full loudness a held string grows until the loudspeaker gives no more | 30 cm away it settles at -9 dB, peak under 1.2, and stops with the key. At 90 cm, or at half the loudness, it dies |

What changed for songs that were made before: WIRES at 0 on the snare was *off*, and is *loosest* now; off is LEVER. D sharp throws the lever
and is no stroke any more. The way out is taken as the clavinet's loudspeaker where it stands, so one put close to it at full loudness howls now; HEARS at 0
is as it was. Where the track's own sound goes into the Table, its notes no longer strike the snare or the marimba, and only hold the clavinet's keys.
