# Open piano

[University of Washington, Physics 536, slide 12](https://courses.washington.edu/phys536/lectures/536-11-stringinstruments.pdf#page=12)
gives about 2 m to 5 cm for concert grand strings. The study uses the
longest value as the common pitch reference for every key. Each of the
61 steel wires has a 1 mm diameter and a 20 foot (6.096 m) speaking length.

The public upright builder reads this complete sketch from any path with
`node tools/instrument.mjs path/to/harp.spl`.

```spl
fit upright grand-piano low=48 scale=2 pull=800
frame harp of=maple width=1.18 height=.72 depth=1.2 wall=.04
bank key keys after harp count=61
bank hammer action after keys count=61
bank string wires after action count=61 of=springSteel diameter=.001 length=6.096
```

The pitch multiplier is 2 / 6.096. Omitting `scale` uses the sketch's first
wire as the reference. The optional `pull` in newtons per wire sizes the
load check only. It leaves the sound model alone.

At the assumed 800 N per wire the crossheads carry 48.8 kN. The model
uses two 120 mm square steel posts, two 120 by 200 mm crossheads and
5 mm walls. It checks pinned column buckling and midspan bending at
three times nominal load, assuming 210 GPa stiffness and 250 MPa yield.
This is a static model. It omits joint strength, local buckling, anchorage
and construction tolerances.
