# The dsp library

<!-- reference -->

The `dsp` library has small parts for an effect: a filter, a soft limit, a filter for DC and a stereo width. Each works on one sample at a time.

```text
use "dsp"
```

Give the library a name with `use "dsp" as dsp`, then send a sound through its parts with `|`.

- `dsp.onepole(x, coeff)` is a gentle low-pass filter. A smaller `coeff` is darker. It is 0.25 if you leave it out.
- `dsp.softsat(x, drive)` rounds off the peaks. More `drive` is louder and rougher.
- `dsp.dcblock(x, coeff)` takes out a constant offset, which can click and uses up headroom.
- `dsp.stereoWidth(x, other, width)` returns one side made wider or narrower. `other` is the other side, and a `width` of 0 is mono.

```text
use "dsp" as dsp
effect "DARKER"
  left = left | dsp.onepole(0.2) | dsp.softsat(1.5)
  right = right | dsp.onepole(0.2) | dsp.softsat(1.5)
end
```
