# API Reference

Functions and types exported by the fixture repository.

## Math Helpers

- `clamp(value, low, high)`: restricts a number to the closed range.
- `lerp(a, b, t)`: interpolates between two values.
- `distribute(weights, total)`: divides space proportionally.

## Native Core

- `Osc`: simple phase accumulator declared in `src/dsp.h`.
- `Lowpass`: one-pole filter declared in `src/filter.h`.
- `renderFiltered(osc, lp, step)`: combines both in `src/filter.cpp`.
