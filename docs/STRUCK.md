# STRUCK: struck and plucked keyboards, bars and bells by physical model, fitted to recordings

2026-12-22. The operator kind STRUCK (`src/stellate88/Struck.cpp`, `Struck.h`, its tables `StruckTables.inc`) plays eighteen
instruments with no samples. Its MODEL is the instrument: TINE, REED and PIANET (electric pianos), CLAVINET, HARPSICHORD,
STAGE GRAND (an electric grand), MARIMBA, VIBES, XYLOPHONE, GLOCK, CELESTA, CROTALES, CHIMES, MUSIC BOX, KALIMBA, STEEL PAN,
UPRIGHT and GRAND. Each has a factory patch, MODEL ... (the grand's is STRUCK GRAND), and an operator preset. Neural9's tine, reed, clavinet, marimba and
vibraphone (programs 171 to 173, 181 and 182) are the same voice.

    sh tools/fit/struck/build.sh                    the voice alone, as a library the fit calls
    python3 tools/fit/struck/fit.py vibes           one instrument, unattended: measured, fitted, judged (some minutes)
    python3 tools/fit/struck/where.py vibes         where the fit is still wrong: by register, dynamic, band and time
    python3 tools/fit/struck/baseline.py vibes "VIBES"    any preset judged the same way against the same recordings
    python3 tools/fit/struck/tables.py              every fit into StruckTables.inc, at one loudness
    python3 tools/fit/struck/listen.py vibes        build/listen/index.html: before, after and the recording

The recordings are references only and stay outside the repository; what it keeps is `tools/fit/struck/fitted/*.json`.

## The voice

1. **The blow.** A mass is thrown at the thing it strikes, over a spring that stiffens as it is squeezed (`F = K d^p`, with a
   loss that follows the speed: Hunt and Crossley 1975, Stulov 1995), stepped four times a sample until they part. So a
   harder blow is shorter and brighter by itself, and the bar's own movement pushes back. `TAU` is the time of contact at
   full speed, `FELT` is p, `LIGHT` the hammer's mass against the mode's, `VLO` the speed at velocity 0. A plucked
   instrument (`PLUCK`) is drawn aside and let go instead: every mode starts at its place, blunted by the time the edge takes.
2. **The modes.** Each a decaying sinusoid. A bar's, tine's or reed's are described one by one, each a line of pitch, decay
   and level over the keyboard; a string's follow from its stiffness, its three losses (`LOSS0 + LOSS1 f + LOSS2 f^2`, f in kHz),
   the place it is struck, and the board's response in half octaves. A string swings two ways, the second losing less.
3. **The air.** A tube under a bar is a resonator driven by the lowest mode. A bar is heard by its acceleration, so the
   push of the blow itself is not heard as a thump. The vibraphone's fans open and shut the tube.
4. **The pickup.** A tine moves a coil's flux, a reed the charge on its plate: both through `1 / (1 + u^2)` of their place,
   so the harmonics come from the swing against the pickup's width, and grow as the note is played harder (Falaize and
   Helie 2017). Then the coil's own resonance.
5. **The knock.** Two bands of noise driven by the blow's force: the contact, and the frame or case behind it.
6. **The pan.** A dent's lowest mode bends it and drives the next, an octave up, by its square (`FEED`): the octave swells in.
7. **Note off.** What has a damper is damped over some ten milliseconds, at `DAMPT`; what has none rings on. The harpsichord's
   jack falls back past its string and is heard to land.

Each key differs a little from its neighbour, always in the same way (`VARY`), and each blow lands a little elsewhere.

## The fit

Every fifth key is held out: never measured, never fitted, and the judge of the result. Pitches, decays, stiffness and
losses are measured from the recordings, not searched. The rest is moved by damped least squares until the notes, rendered
by the engine's own code, match the recordings in third octaves over ten stretches of time (`hear.py`). The error is in dB,
weighted by how much is heard there. For scale, two neighbouring recorded keys of one instrument differ by 8 to 10 dB.

Two things cost most to find. A room's rumble under 20 Hz, cut across where a note starts, leaks over every band of the
strike: the recordings are high-passed first. And a narrow-band measurement cuts a pair of close modes, or a long ring,
short: what rings longer than 0.3 s is measured again over its whole length.

