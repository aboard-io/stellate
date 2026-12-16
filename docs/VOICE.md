# The singing voice as an instrument

Two earlier passes tuned the choir's rules against measurements (docs/VOICE-MEASURED.md, docs/VOICE-POP.md). This
pass does the voice the way the piano, sax, brass and guitar were done: measure real recordings, use a model whose
parameters can be read off them, fit, and judge on held-out material. It separates two questions:

- (A) can the synthesiser reproduce a real singer at all, handed perfect controls (copy synthesis)?
- (B) can those controls be generated from a played note?

The references are VocalSet 1.1 (CC BY 4.0, 20 singers; `~/dev/stellate-ref/voice/`, outside the repo). Singers are
named by the dataset's anonymous ids. No audio from it is in the repo, only numbers derived from it.

## 1. Copy synthesis

`tools/voice_copy.cpp` (`build/s88voicecopy run <vocalset/FULL> <out> ui`) reads a recording and measures, every 5 ms:

- **f0**: YIN on 23 ms (FFT correlation), an octave check on each frame (the power at the odd multiples of f0 / 2
  against the multiples of f0: YIN's first dip lands an octave high on a bass's AH), a median against the frames
  150 ms around, a 3-frame median.
- **harmonics**: the complex amplitude of each harmonic up to 10 kHz, projected on the f0 track's own phase under a
  Hann window four periods long, so a vibrato's chirp is followed by every harmonic.
- **noise**: the residual (the recording less the resynthesised harmonics) in 20 ERB-spaced bands, each band's power
  and its power's modulation at f0 (depth 0..2 and phase: breath pulses with the glottis).
- **level**: RMS in 20 ms.

Then it resynthesises each excerpt:

- `hn`: harmonics at k f0 with the measured amplitudes and the measured relative phases interpolated, plus white
  noise through the same bands at the measured power, pulsed at f0 as measured. The ceiling of the method.
- `reson`, `fof`: the Choir's KLATT and FOF engines (`Choir`, through a tools-only hook, `copyDrive` in Speech.h),
  with the measured f0 for every period and the formants by one of three drives, the closest kept: five formants
  fitted by synthesis (the Klatt cascade's response at the harmonics against the measured levels, over the engine's
  -12 dB an octave source), the same with the source's slope fitted too, or the engine's own vowel formants.
- `cube`: CUBE takes no formants. It is driven with the vowel and the measured f0.
- `voxml`: VOX-ML's DDSP voice (`pnet::DdspVoice`) with the fitted F1..F3, their relative levels, the slope as its
  tilt and the noise from the measured HNR.

Every engine copy is levelled frame by frame to the recording's RMS. Scores, each against the recording:

- **LSD**: the RMS difference of 40 ERB-band log spectra a frame (23 ms), floored 60 dB under the frame's loudest band,
  over the frames within 30 dB of the excerpt's loudest.
- **HNR err**: the mean absolute difference of the per-frame harmonic-to-noise ratio, both measured by the same
  analysis (the bias, copy minus recording, and the recording's own HNR in brackets).
- **f0 err**: the mean absolute f0 difference in cents.
- **harm AM corr** and **AM size ratio**: each of harmonics 1..10's level in dB, less its 200 ms mean, correlated
  with the recording's, and its size against the recording's. This is the fine modulation of the envelope: during a
  vibrato each harmonic rises and falls as it sweeps the formants, the strongest cue of a real voice. On the straight
  tones (1, 2, 3) it measures little but jitter and noise.

| # | excerpt | copy | LSD dB | HNR err dB (bias; ref HNR) | f0 err cents | harm AM corr | AM size ratio |
|---|---|---|---|---|---|---|---|
| 1 | low man (bass m8), straight AH | hn | 3.52 | 4.7 (+4.4; 28.3) | 0.5 | 0.90 | 1.01 |
| 1 | low man (bass m8), straight AH | reson, formants + slope fitted | 9.89 | 5.2 (+3.6; 28.3) | 4.4 | -0.03 | 1.40 |
| 1 | low man (bass m8), straight AH | fof, own formants | 11.41 | 5.3 (+3.8; 28.3) | 5.2 | -0.01 | 1.35 |
| 1 | low man (bass m8), straight AH | cube, vowel and f0 | 9.60 | 5.1 (+3.2; 28.3) | 5.7 | -0.07 | 1.50 |
| 1 | low man (bass m8), straight AH | voxml, formants + slope fitted | 11.15 | 8.5 (+8.3; 28.3) | 4.0 | -0.10 | 1.85 |
| 2 | high woman (soprano f2), straight AH, top note | hn | 4.01 | 5.4 (+5.4; 31.2) | 0.2 | 0.73 | 1.04 |
| 2 | high woman (soprano f2), straight AH, top note | reson, own formants | 8.66 | 5.8 (+4.9; 31.2) | 4.8 | 0.11 | 0.44 |
| 2 | high woman (soprano f2), straight AH, top note | fof, own formants | 9.93 | 10.6 (-10.3; 31.2) | 5.6 | 0.18 | 0.77 |
| 2 | high woman (soprano f2), straight AH, top note | cube, vowel and f0 | 7.53 | 4.8 (-2.8; 31.2) | 5.2 | 0.17 | 0.49 |
| 2 | high woman (soprano f2), straight AH, top note | voxml, formants fitted | 8.73 | 7.8 (+7.3; 31.2) | 6.8 | 0.11 | 0.69 |
| 3 | straight tone (tenor m3), OH | hn | 1.61 | 2.1 (+2.0; 37.0) | 0.3 | 0.90 | 1.03 |
| 3 | straight tone (tenor m3), OH | reson, own formants | 7.42 | 5.7 (-5.2; 37.0) | 5.4 | 0.52 | 0.51 |
| 3 | straight tone (tenor m3), OH | fof, own formants | 7.96 | 11.3 (-11.2; 37.0) | 6.0 | 0.50 | 0.53 |
| 3 | straight tone (tenor m3), OH | cube, vowel and f0 | 11.50 | 7.5 (-7.1; 37.0) | 6.3 | 0.49 | 0.51 |
| 3 | straight tone (tenor m3), OH | voxml, formants fitted | 8.71 | 2.8 (+2.7; 37.0) | 6.5 | 0.51 | 0.69 |
| 4 | vibrato (mezzo f5), forte EH | hn | 4.48 | 2.0 (+2.0; 26.5) | 0.8 | 0.74 | 1.00 |
| 4 | vibrato (mezzo f5), forte EH | reson, formants fitted | 11.42 | 8.3 (-8.2; 26.5) | 23.3 | 0.47 | 0.68 |
| 4 | vibrato (mezzo f5), forte EH | fof, own formants | 13.35 | 6.5 (-6.4; 26.5) | 25.4 | 0.35 | 0.92 |
| 4 | vibrato (mezzo f5), forte EH | cube, vowel and f0 | 9.83 | 3.2 (-0.8; 26.5) | 24.3 | 0.29 | 0.62 |
| 4 | vibrato (mezzo f5), forte EH | voxml, formants fitted | 9.41 | 8.1 (+8.0; 26.5) | 31.4 | 0.38 | 0.61 |
| 5 | breathy (tenor m2), scale on AH | hn | 2.66 | 3.7 (+3.6; 31.7) | 0.4 | 0.95 | 1.00 |
| 5 | breathy (tenor m2), scale on AH | reson, formants + slope fitted | 9.57 | 6.1 (-4.5; 31.7) | 9.9 | 0.48 | 0.70 |
| 5 | breathy (tenor m2), scale on AH | fof, formants + slope fitted | 10.95 | 12.1 (-11.0; 31.7) | 32.0 | 0.35 | 1.15 |
| 5 | breathy (tenor m2), scale on AH | cube, vowel and f0 | 8.99 | 4.4 (-2.2; 31.7) | 10.7 | 0.32 | 0.56 |
| 5 | breathy (tenor m2), scale on AH | voxml, formants + slope fitted | 8.53 | 6.7 (+6.6; 31.7) | 10.8 | 0.31 | 0.75 |
| 6 | belt (mezzo f8), scale on AH | hn | 2.83 | 4.5 (+4.5; 27.6) | 0.4 | 0.88 | 1.06 |
| 6 | belt (mezzo f8), scale on AH | reson, formants fitted | 8.23 | 6.3 (-4.6; 27.6) | 20.3 | 0.31 | 0.91 |
| 6 | belt (mezzo f8), scale on AH | fof, formants fitted | 9.68 | 18.8 (-18.6; 27.6) | 668.1 | 0.04 | 4.85 |
| 6 | belt (mezzo f8), scale on AH | cube, vowel and f0 | 13.27 | 4.6 (+1.3; 27.6) | 6.8 | 0.17 | 0.58 |
| 6 | belt (mezzo f8), scale on AH | voxml, formants + slope fitted | 10.00 | 5.5 (-2.6; 27.6) | 8.2 | 0.17 | 0.73 |
| 7 | scale (baritone m5), slow piano OO | hn | 2.41 | 3.7 (+3.4; 32.5) | 0.9 | 0.94 | 1.02 |
| 7 | scale (baritone m5), slow piano OO | reson, own formants | 11.86 | 3.7 (+1.8; 32.5) | 12.9 | 0.05 | 0.54 |
| 7 | scale (baritone m5), slow piano OO | fof, own formants | 13.22 | 4.3 (-2.8; 32.5) | 15.1 | 0.11 | 0.67 |
| 7 | scale (baritone m5), slow piano OO | cube, vowel and f0 | 9.41 | 4.1 (+2.7; 32.5) | 15.8 | 0.10 | 0.55 |
| 7 | scale (baritone m5), slow piano OO | voxml, formants fitted | 8.37 | 6.8 (+6.8; 32.5) | 13.1 | 0.18 | 0.54 |
| 8 | messa di voce (soprano f1), AH | hn | 4.74 | 2.3 (+2.3; 23.8) | 1.4 | 0.84 | 1.00 |
| 8 | messa di voce (soprano f1), AH | reson, formants fitted | 8.08 | 5.3 (-1.1; 23.8) | 23.7 | 0.45 | 0.76 |
| 8 | messa di voce (soprano f1), AH | fof, formants fitted | 10.26 | 11.4 (-9.6; 23.8) | 110.6 | 0.25 | 1.26 |
| 8 | messa di voce (soprano f1), AH | cube, vowel and f0 | 9.61 | 4.0 (-0.5; 23.8) | 23.6 | 0.24 | 0.40 |
| 8 | messa di voce (soprano f1), AH | voxml, formants fitted | 10.18 | 9.8 (+9.6; 23.8) | 30.4 | 0.21 | 0.50 |

Means over the eight: `hn` LSD 3.3 dB, HNR error 3.6 dB, harmonic AM correlation 0.86. KLATT 9.4, 5.8, 0.29. FOF
10.9, 10.0, 0.22. CUBE 10.0, 4.7, 0.21. VOX-ML 9.4, 7.0, 0.22.

**Verdict on (A).** The harmonic-plus-noise method reproduces every excerpt within 1.6..4.7 dB of log-spectral
distance and follows the harmonics' fine modulation (AM correlation 0.73..0.95, size 1.00..1.06). No existing engine
gets near it, whatever it is handed: every engine copy is 7.4..13.4 dB away, two to four times `hn`'s distance, and
none follows the harmonics' modulation through a vibrato (correlation at most 0.5, size 0.4..0.9 of the singer's).
The measured formants do not rescue the formant engines: on half the excerpts their own rule formants score as well
or better, because the error is not mainly where the formants are. It is the source (the LF pulse's slope and shape
against the singer's, fixed per period), the five-pole envelope (no zeros, no between-formant levels, no singer's
formant cluster as measured), and the fixed filter (a harmonic's level through a vibrato is a fixed resonator's
response, not the singer's moving tract). FOF also misreads high or pressed notes as other pitches (f0 errors of
50..670 cents on 6 and 8: subharmonic grains). CUBE's grains carry real recordings and come closest on the high
soprano, but cannot follow a different singer's envelope. VOX-ML's DDSP voice is a 40-harmonic additive voice whose
envelope is three Lorentzian peaks on a power-law slope: the additive part is right, its envelope model is too poor,
and its noise is one band, unpulsed. So the synthesiser was the problem, and the fix is the `hn` path as an engine:
harmonics read from a measured envelope, plus pulsed band noise.

Two limits of the method: `hn` is 2..5 dB less noisy than the singer (HNR bias +2..+5): aperiodicity inside the
analysis window (jitter, shimmer, turbulence locked to the period) is taken into the harmonics and not re-created.
And its 5 ms frames carry the recording's own micro-variation, which an engine fed from a played note will have to
generate.

The excerpts (`<n>-<what>-{orig,hn,reson,fof,cube,voxml}.wav`, `copy-all.wav`, `order.txt`) are written outside the
repo for listening.
