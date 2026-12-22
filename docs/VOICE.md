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

## 2. SUNG: the measured singer

SUNG is the `hn` path made an engine (`src/stellate88/Sung.h`), the sixth ENGINE on the VOICE operator. It is chosen
like the others, on the card, the expanded choir and LO-RES. It adds no field: TYPE, VOWEL (and the lyric), EFFORT,
BREATH, STYLE, velocity and the choir's own vibrato, legato and drift drive it.

**How it sounds a note.** Up to 96 harmonics, each a rotating phasor re-made from the choir's glottal phase every
period, so the pitch is exactly the choir's (within 0.7 cents of KLATT's on every note tested). Each harmonic's level
is read every 64 samples from a spectral envelope at its own frequency, so a vibrato moves the harmonics across the
envelope and their levels swing as a singer's do. The envelope is a blend of table entries around the controls: two
vowels, two pitch nodes and the effort slices, each entry warped so its four formants land on the blend's (a vowel
morph moves the formants rather than cross-fading two spectra). The harmonics' power at the note's pitch is summed to
one, and the measured level of the slice sets the loudness. Noise is ten bands, each at its measured level against
the harmonics, its amplitude pulsed once a period at the measured depth and phase. Consonants are left to KLATT, which
sounds under SUNG only while a consonant needs it and rests otherwise.

**The tables** (`src/stellate88/SungData.h`, 21 KB of derived numbers, no audio) are written by
`build/s88voicefit fit <vocalset/FULL>`. Per voice type (BASS: m1 m4 m5 m6 m8 m10. TENOR: m2 m3 m7 m11. ALTO: f5
f8. SOPRANO: f1 f2 f3 f4 f6 f7 f9. The countertenor m9 is left out), vowel (EE EH AH OH OO), pitch node (8, every 4
semitones from the type's bottom) and slice (pp, mid, ff, breathy, belt): a 64-point envelope on an ERB grid from
50 Hz to 10 kHz, its four formants, 20 noise bands, and the level against mid. They are trained on the scales and
arpeggios (straight, vibrato, slow piano as pp, slow forte as ff, breathy, belt) and every singer weighs the same.
An entry needs two singers, and an entry 12 dB noisier than the type's others is a range's edge where the pitch was
lost: both are filled from the nearest good node. There is no hum in VocalSet, so there is no HUM vowel.

**Held out.** The long tones (pp, straight, forte: 671 notes) are never trained on. Each singer is held out in turn
and the tables are rebuilt from the others: the distance is the RMS difference of harmonic levels in dB, each
spectrum's mean removed, up to 8 kHz. The yardstick is how far real singers of the type sit from each other on the
same vowel, slice and note.

| type | singers | tables vs held-out singer, dB | real singer vs real singer, dB | the others' own notes vs held-out, dB |
|---|---|---|---|---|
| BASS | 6 | 6.20 | 7.81 | 6.56 |
| TENOR | 4 | 6.37 | 7.49 | 6.83 |
| ALTO | 2 | 5.77 | 6.22 | 6.22 |
| SOPRANO | 7 | 5.10 | 6.42 | 5.17 |

The tables sit nearer a singer they never heard than real singers sit to each other, and nearer than the other
singers' own notes do. The engines, sung at the same notes, vowels and slices through the whole choir
(`build/s88voicefit eval`), against every singer of the type:

| type | CUBE (the default), dB | KLATT, dB | SUNG, dB | real singer vs real singer, dB |
|---|---|---|---|---|
| BASS | 7.72 | 7.25 | 6.25 | 7.67 |
| TENOR | 6.86 | 7.10 | 6.22 | 7.09 |
| ALTO | 6.70 | 8.00 | 5.84 | 6.26 |
| SOPRANO | 7.02 | 6.98 | 5.77 | 6.26 |

**Vibrato.** Measured on the vibrato scales and the forte long tones: rate 5.35 (BASS), 5.41 (TENOR), 5.56 (ALTO),
5.57 Hz (SOPRANO), extent 89..105 cents, cycle-to-cycle extent CV 0.22..0.43, rate CV 0.09..0.12, onset 0.11..0.15 s.
The harmonics' level swing the vibrato explains (regressed on the pitch's swing and its slope) is 4.5..5.5 dB p-p per
100 cents of extent. SUNG uses the choir's vibrato (rate 5.2..5.5 Hz) and its swing comes from the envelope: 3.4
(TENOR, ALTO) and 4.1 (SOPRANO) dB per 100 cents, short of the singers by 1..2 dB. CUBE gives 3.3, 7.8 and 8.0.

**Effort and styles.** Velocity and EFFORT walk the measured pp, mid, ff (velocity 40 is pp, 100 mid, 127 ff).
Levels against mid: pp -2.6..-7.2 dB, ff +1.3..+3.2 dB, belt +2.2..+3.8 dB, breathy -6.5..-15.3 dB. BREATH and STYLE
INTIMATE lean toward the breathy entries, STYLE BELT and ROCK (or pressing harder) toward belt. A known weakness: the
analysis puts more noise into the harmonics of breathy singing than it should, so the tables' breathy HNR comes out
as high as mid's. The breathy entries are softer and darker, but not as airy as the singers.

**Playing it** (`node tests/voice-sung.test.mjs`, through the wasm engine). It is finite, with no DC, silent 0.9 s
after the release, and the same twice. It is in tune over each type's two octaves, with no click at a key up or a
legato join. From velocity 40 to 127 it is 12 dB louder and 7 dB brighter. EE and OO are 16 dB apart in the second
formant's band. A choir of 4 and of 16 on four tracks has a crest factor of 12 dB. The cost, native, one singer held: 85 (high notes) to 140 ns
(BASS: more harmonics) a sample, against KLATT's 87 and VOX-ML's 190. Whole wasm engine, eight singers: SUNG 154 ns a
sample a singer, CUBE 142.

**The default stayed CUBE (until pass three, 5.6).** SUNG is nearer the singers for every type, and as loud (within 1.5 dB of CUBE on every
type and vowel). But it costs a little more than CUBE, its vibrato swing is short of the singers', its breath is
thin, and no ear has judged it yet against CUBE in songs. Choosing it is one field.

`build/s88voicesung renders <dir>` writes the listening files: types.wav (each type: AH held, a legato scale, a
soft-loud-soft swell by pressure on EFFORT), before.wav (the same on CUBE), vowels.wav, styles.wav, choir.wav.
`build/s88voicesung cpu` times the engines, `build/s88voicesung level` sets their loudness side by side.

## 3. Consonants: the plan

Pass one's plan, kept for its list of what to measure. Section 4.5 is the first step built from it: SUNG now voices
the consonants and makes their frication, KLATT keeps the bursts and the H.

**What to measure.** For each consonant class, in syllables sung at a held pitch: the frication spectrum and its level
against the vowel (S, SH, F, TH, H), each over its course. The burst's spectrum, level and the gap before it (P T K,
B D G). The voice bar under a voiced stop or fricative (B D G, V Z ZH) and how much of the harmonics passes. The
nasal murmur's envelope with its zero (M N NG) and the formant transitions into and out of each class, against the
vowel's own formants (the locus). The liquids and glides as moving envelopes (L R W Y). And the timing: how long each
lasts sung, and how far it eats into the note before the beat.

**How to model it.** Each consonant a short course of SUNG's own frames: an envelope that moves from a locus to the
vowel's, harmonics gated by a voicing curve, and noise bands shaped by the consonant's measured spectrum, not the
vowel's. Stops add a burst (a noise band's envelope 5..20 ms). Nasals add a zero to the envelope. The same table
form, read by consonant, vowel context and type.

**The recordings it needs.** Sung CV and VC syllables (every consonant before and after AH, EE and OO), several
singers per voice type, dry, at two or three pitches and two efforts. Spoken equivalents would do for the noise
spectra and the loci, since those change little when sung, but not for the timing.

**What exists already, on disk.** VocalSet's excerpts (three short songs, straight and vibrato, every singer) carry
real sung consonants in words, and a spoken version of one. They are enough to measure timing and a rough noise
spectrum per consonant, by aligning the known words. They are not enough for loci by vowel or for nasals in every
context. The ccMixter a cappellas are pop vocals, mixed and processed, with no word labels: useful for timing only.

**Licence classes**, for any recording considered later (to be checked on each record before any download):
public domain or CC0, free to measure and to ship numbers from. CC BY (VocalSet, many of the ccMixter files):
measure, ship derived numbers, credit the source. CC BY-SA: derived tables may be held to be adaptations, so avoid
shipping numbers from it. Non-commercial (CC BY-NC and the like): measurement for study only, no shipped numbers.
Research-only or by-request licences, and corpora sold by a consortium: not to be used. Recordings of one named
singer are not to be used for a voice in any case.

## 4. Pass two

### 4.1 The analysis: breath no longer read as harmonics

Pass one's copies came out 2..5 dB less noisy than the singers. Three faults, each found on synthetic voices whose
truth is known (`build/s88voicecopy check`: harmonics on a formanted slope plus Gaussian noise at a set HNR, f0 110 to
880 Hz, held or with a 5.5 Hz vibrato of 60 cents, the noise steady or pulsed once a period).

- **The leak.** A harmonic's estimate takes in the noise within its window's bandwidth (about three eighths of f0 for
  four periods of Hann). The harmonics read too strong by that noise and the residual too weak. The same analysis is
  now run on white noise along the same pitch track. The share of each band's noise the harmonic part took there is
  given back to the residual, and each harmonic loses the noise power its window let in.
- **The vibrato.** YIN's 23 ms window reads a vibrato's fast slopes late, so the higher harmonics fell into the
  residual. The pitch track is now refined from the harmonics' own phases (three passes, harmonics 1..8 then 1..24).
- **The octaves.** In a noisy voice the octave check took noise for a subharmonic and halved the pitch, and YIN's
  fallback took a multiple of the period. Both are now judged against the noise between the harmonics.

On the synthetic voices the HNR read back is within 1 dB of the truth in 47 of 48 cases (pass one: 4 dB high when
held, up to 10 dB off with a vibrato). The one miss is 1.4 dB, at 110 Hz with vibrato and a pulsed noise 10 dB under.

A fourth fault was in the resynthesis, not the analysis: one noise through twenty overlapping band-passes sums
coherently where they overlap, and the phases there cancel. 5..7 dB of the breath was lost. Each band now has its own
noise, in the copies and in SUNG.

The copies again (the table in section 1, `hn` rows):

| | pass one | pass two |
|---|---|---|
| LSD, mean of 8, dB | 3.3 | 3.3 |
| HNR error, dB | 3.6 | 1.2 |
| HNR bias (copy less noisy), dB | +2.0..+5.4 | -1.0..0.0 |
| harmonic AM correlation | 0.86 | 0.76 |

The AM correlation is lower because the copies now carry the singer's breath, which moves the harmonic estimates as
it does in the recording. The engines' copies are unchanged in kind: LSD 9.8 dB on average.

**Breath by style, singers against SUNG.** HNR in dB over all bands and, after the slash, above 2 kHz (2..8 kHz, where
breath is heard as air), on AH. The singers' figures are from their scales on AH (slow piano, straight, slow forte,
breathy, belt). SUNG sings at each type's middle (`build/s88voicefit eval`).

| type | singers mid | singers breathy | SUNG pass one mid | breathy | SUNG pass two mid | breathy |
|---|---|---|---|---|---|---|
| BASS | 27.3 / 17.1 | 24.9 / 8.6 | 23.5 / 8.5 | 22.7 / -3.0 | 23.7 / 8.8 | 21.8 / -7.7 |
| TENOR | 28.7 / 17.8 | 25.9 / 8.9 | 25.2 / 10.8 | 26.5 / 4.8 | 26.2 / 13.3 | 26.6 / 4.7 |
| ALTO | 30.6 / 18.7 | 21.8 / 2.8 | 25.5 / 11.0 | 25.1 / -1.6 | 28.8 / 16.1 | 25.2 / -4.9 |
| SOPRANO | 31.1 / 16.6 | 26.5 / 6.1 | 28.4 / 11.3 | 26.8 / 2.2 | 31.8 / 16.2 | 27.5 / 0.1 |

The tables were refit with the new analysis. SUNG's ordinary singing is now as clean above 2 kHz as the singers'
(within 0.4..4.5 dB for the tenor, alto and soprano, from 5..7 dB too airy). Its breathy singing is measurably airier
than its ordinary singing, 9..21 dB above 2 kHz, where the singers' is 8..16. Two faults remain. The bass is 8 dB too
airy above 2 kHz in every style. And the breathy entries put their air too high: too much above 2 kHz and not enough
under it (all bands: the singers' breathy is 2.4..8.8 dB noisier than their mid, SUNG's -0.4..+4.3).

Held out by singer, the refit tables' distances move by -0.1..+0.4 dB (BASS 6.51, TENOR 6.64, ALTO 5.93, SOPRANO
5.27), with the yardstick moving with them (7.93, 7.56, 6.28, 6.51): the analysis now reads the high harmonics without
the breath in them, for the singers and the model alike.

### 4.2 Onsets, releases and legato joins

`build/s88voicefit onsets` measures every note that starts after a rest and ends into one, and every pitch step of 80
cents or more inside a voiced run. Singers: long tones and scales (slow piano, straight, slow forte), arpeggios
(straight), breathy and belt scales. Engines: three held notes and three legato lines (a third up and back by steps,
300 ms each) per type and style. A start's and an end's pitch are read against the note's own pitch 100..300 ms in
from them, so a scale's next note does not count as a scoop.

What the singers do, at mid effort (medians):

| type | rise ms (20 dB under to 3 under) | start, cents | settles ms (within 25) | first 30 ms' HNR re steady | fall ms | end, cents | join ms (10..90 %) | overshoot cents | level dip dB |
|---|---|---|---|---|---|---|---|---|---|
| BASS | 495 | +3 | 70 | -17.6 | 100 | -19 | 65 | 29 | 2.1 |
| TENOR | 175 | -13 | 90 | -19.3 | 245 | -17 | 75 | 20 | 2.0 |
| ALTO | 255 | +36 | 65 | -18.6 | 180 | -16 | 55 | 20 | 2.2 |
| SOPRANO | 715 | +11 | 55 | -17.1 | 175 | -3 | 60 | 30 | 2.5 |

Belt starts are fast (70..95 ms) and less breathy (-8..-14 dB). The pp and ff long tones are swells, so their rise
times (up to 2 s) are the singer's crescendo, not an attack.

SUNG against them, before and after (mid effort). The engine renders are few, so a cell is three notes or fewer.

| | rise ms | first 30 ms' HNR re steady | join ms | level dip dB |
|---|---|---|---|---|
| singers | 175..715 | -17..-19 | 55..75 | 2.0..2.5 |
| SUNG before | 80..110 | -5..-6 | 75..120 | 1.6..4.8 |
| SUNG after | 160..230 | -14..-16 | 45..75 | 1.2..5.6 |
| CUBE | 125..205 | -3..-5 | 70..120 | 1.8..4.4 |

Three changes, each SUNG's alone (the choir's code for the other engines is as it was, their goldens unchanged):

- The vowel's swell at a fresh note is twice as long.
- While it grows, the breath is raised ahead of the voice: the noise gets 1 + 5 (1 - u)^2 times its level, where u
  is the swell's progress. A hard (struck) onset gets 0.3 of that. The first 30 ms are now 14..16 dB noisier than
  the steady tone, and a belt start 10..12 dB, as the singers' are.
- A legato move is 1.6 times quicker, and its dip is 0.55 as deep.

Starts and ends were already in pitch: within 30..55 cents at the start and settled in 50..125 ms, ending within 20
cents. Releases fall in 105..235 ms against the singers' 100..245.

Two things are not yet right. The soprano's and tenor's level dip through a move is 4..5.6 dB, twice the singers'.
And the breath after a release (singers: 0..35 ms) is not there.

### 4.3 Vibrato

Measured on the vibrato scales and forte long tones, cycle by cycle (`build/s88voicefit eval`, `EVAL_VIB_ONLY=1` for
this part alone):

| type | rate Hz | extent cents (half p-p) | extent CV | rate CV | harmonic AM dB p-p per 100 cents | common AM dB p-p |
|---|---|---|---|---|---|---|
| BASS | 5.40 | 94 | 0.44 | 0.12 | 6.1 | 3.2 |
| TENOR | 5.46 | 107 | 0.45 | 0.12 | 5.2 | 2.9 |
| ALTO | 5.57 | 108 | 0.22 | 0.10 | 6.1 | 2.2 |
| SOPRANO | 5.59 | 110 | 0.25 | 0.10 | 5.3 | 2.4 |

The choir's vibrato gave every engine an extent CV of 0.15..0.19 and a rate CV of 0.04. SUNG's cycles are now uneven
as the singers' are: each cycle's extent varies 1.7 times as far, and each half-cycle's rate 3 times as far. SUNG now
measures extent CV 0.22..0.30 and rate CV 0.06..0.09.

**The level swing**, 1..2 dB short (SUNG's harmonic AM 3.4..5.1 dB per 100 cents, the singers' 5.2..6.1). A new
column splits off the part common to all ten harmonics, the source's own level moving with the pitch. In the singers
it is 2.2..3.2 dB p-p, but with no fixed phase: signed (+ when the level rises with the pitch), its mean is -1.4..+0.1.
A level vibrato locked to the pitch was tried and removed. It brought the tenor's and alto's common swing to
3.0..3.6 dB, but cancelled the soprano's (0.6 dB), and the singers have no such fixed phase. The rest of the gap is in
each harmonic's own sweep through the envelope, so it is a matter of the envelope's sharpness (below). It is still
short.

**Formant-aligned averaging** was built (`FIT_NO_ALIGN` turns it off). Each singer's envelope is warped so its F1..F4
land on the type's median before the singers are averaged. Peak-to-valley contrast of the envelopes (dB, F1..F3
peaks against the valleys between them, mean over vowels and pitches):

| type | singers' own | plain average | aligned average | between-singer formant SD F1 / F2 / F3 |
|---|---|---|---|---|
| BASS | 19.0 | 18.5 | 18.0 | 8.0 / 9.3 / 13.0 % |
| TENOR | 20.4 | 18.7 | 18.3 | 8.9 / 8.1 / 11.4 % |
| ALTO | 21.7 | 21.7 | 21.5 | 7.3 / 3.6 / 7.1 % |
| SOPRANO | 21.4 | 22.1 | 19.2 | 11.8 / 11.4 / 13.4 % |

The plain average loses 0.5..1.7 dB of contrast for the bass and tenor and none for the alto and soprano. It is not
the blur feared. The aligned average loses more, because the warp itself smooths, and it is further from held-out
singers (BASS 6.56, TENOR 6.70, ALTO 5.93, SOPRANO 5.41 against the plain average's 6.51, 6.64, 5.93, 5.27). A
sharper grid (a harmonic's reach 0.35 of the spacing, no last smoothing) was also worse (6.52, 6.73, 6.17, 5.26).
Neither shipped: the tables are pass two's plain average (4.1).

### 4.4 A choir

**The limiter.** The master's true-peak limiter (ceiling -1 dBTP) was working on the listening files: 2.6 dB on the
CUBE passage, 3.1 on the styles, 2.1 on the old four-part choir. The cause was the renders' gain (master 85, a solo's
fader 90, four parts summed at 90), not the engine. The solo files now use fader 80 and the choir's parts 66. The
limiter is idle on the choir at 4, 8 and 16 singers (peaks -2.3, -2.4, -3.3 dBFS) and on the types, vowels and
syllables. The belt passages in styles.wav and onsets.wav still touch it, by 1.5 and 1.1 dB: the belt is that much
louder than mid (as measured). The CUBE passage (before.wav) touches it by 1.9 dB.

**More singers, the same level.** Each VOICE operator divides by the square root of its singers. Singers' voices are
uncorrelated, so their power adds: 4 singers at 1/2 each sum to one singer's power. This is kept on purpose. A part's
fader sets how loud the part is, and SINGERS sets how many make it up, so changing SINGERS does not unbalance a mix. A
section of 16 measures -16.6 dBFS RMS against -16.9 for 4.

**More singers sound like more.** The singers already differed by onset (SCATTER, 10..60 ms median), detune, vibrato
rate and depth, phase and tract length (5 % at BLEND 50). SUNG's singers now also move each formant apart on its own:
6 % SD a formant at BLEND 50 (0 at 100, 12 at 0). Together with the tract's length, that gives the singers' measured
spread of 8..13 % SD. The first singer of each part is the type's own, so a solo is unchanged. With the vibrato's new
unevenness (4.3) each singer's cycles also drift apart.

### 4.5 Consonants inside SUNG

`build/s88voicefit cons` measures consonants in VocalSet's sung excerpts (three songs, straight and vibrato, every
singer). The words are not labelled, so the measures find each kind by its shape:

- **Sonorant dips.** A dip in level of 8 dB or more under both neighbouring peaks (within 150 ms), voiced throughout:
  an M, N, NG, L, R or W between vowels. Its spectrum is taken against the louder neighbouring vowel's, on the
  envelope's grid. A nasal's murmur keeps its low harmonics and loses 15 dB more above 1 kHz than under 500 Hz. The
  rest are counted as liquids.
- **Obstruents.** The unvoiced gaps between voiced runs (30..300 ms), each band's noise against the next vowel's level.
  An S has its centroid at 4.5 kHz and over, an SH at 2.5..4.5 kHz. The rest are weak (F, TH, H, and stops).

| type | nasal dips | drop dB | ms | at 250 Hz / 1 k / 2.5 k dB | liquid dips | drop dB | ms | at 250 / 1 k / 2.5 k dB | S | ms | SH | ms |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| BASS | 20 | 10.0 | 80 | -7 / -47 / -57 | 22 | 9.5 | 95 | -1 / -18 / -19 | 41 | 160 | 73 | 130 |
| TENOR | 32 | 9.7 | 85 | -4 / -25 / -48 | 39 | 10.4 | 95 | -4 / -18 / -24 | 31 | 125 | 43 | 115 |
| ALTO | 13 | 10.0 | 60 | - / -21 / -41 | 9 | 9.8 | 50 | - / -15 / -17 | 32 | 165 | 25 | 105 |
| SOPRANO | 81 | 11.0 | 80 | - / -36 / -45 | 60 | 10.2 | 95 | - / -18 / -22 | 124 | 145 | 78 | 105 |

The averaged shapes ship in SungCons.h (numbers only). In SUNG:

- **The voice through a consonant is SUNG's.** The envelope's formants move toward the rules' for the consonant (its
  locus), as far as the tract is closed. The measured murmur shape is laid over them: a nasal's for M, N, NG and the
  voice bar of a voiced obstruent, a liquid's for L, R, W, Y. Through a sonorant the vowel's voicing is held, so the
  drop is the measured one, not the rules' dip as well (that was 18..20 dB where the singers dip 10).
- **The frication is SUNG's.** The measured S, SH and weak noise per band, picked by the rules' noise peak (an S above
  3.5..5 kHz, an SH under), at the level the singers' S and SH have against the vowel.
- **KLATT keeps** the bursts (P T K B D G), the H, and the whisper. It no longer voices or makes frication under SUNG.

Measured the same way on SUNG singing the excerpts' words on a plain tune (`build/s88voicesung words`, tenor and
soprano). The singers' row is VocalSet's tenor and soprano, as above.

| | tenor nasal: drop, 250 / 1 k / 2.5 k dB | tenor liquid | S peak, level re vowel |
|---|---|---|---|
| singers | 9.7, -4 / -25 / -48 | 10.4, -4 / -18 / -24 | 6.4..7.6 kHz, -16..-22 dB |
| SUNG before (KLATT's consonants) | 13.1, -5 / -19 / -40 | 12.3, -3 / -24 / -18 | 5.3 kHz, -20..-22 dB |
| SUNG after | 13.5, -5 / -23 / -48 | 9.4, -3 / -16 / -28 | 6.4..9.1 kHz, -15..-19 dB |

What the data could not support, left to the rules: the bursts and their gaps (no burst was found that the
measure could separate from the gaps, so the stops stay KLATT's), the loci by vowel (the words give too few contexts),
and the H (KLATT's aspiration, now only where the vowel gives way). The weak class mixes F, TH, H and stop gaps, and
its low bands carry voice. It is used as measured for F, TH, V, DH, and it is the least sure of the three.

### 4.6 SUNG as the default: not yet (since done, 5.6)

SUNG is closer to the singers than CUBE in the envelope (eval distances 6.0..6.6 dB against CUBE's 6.9..7.8), in its
breath by style, its onsets and its vibrato's unevenness. It costs about 10 % more (162 ns a sample a singer for the
whole engine, CUBE 148). It does not beat CUBE on every count:

- **The vibrato's level swing.** CUBE's harmonic AM is nearer the singers' for the alto and soprano (7.1 and 6.8 dB
  per 100 cents against their 6.1 and 5.3, SUNG's 3.5 and 5.1).
- **The breath.** The bass is 8 dB too airy above 2 kHz, and the breathy style puts its air too high.
- **No listening verdict yet.** The user's last word was that the voice still sounds silly.

So the default stays CUBE. The change, when it comes, is one line in the VOICE operator's default engine plus the
like-for-like factory presets, and it moves their goldens.

## 5. Pass three

Each item measured before and after against the held-out singers (`build/s88voicefit eval`, `onsets`, `bands`).

### 5.1 The bass's air above 2 kHz

Pass two read the bass 8 dB too airy above 2 kHz in every style. Two causes, both fixed where they were.

- **The comparison.** The singers' HNR was taken over their whole scales, the engines' on one note (each type's
  NODE0 + 12). A bass's HNR above 2 kHz rises with its pitch. Read only within three semitones of the engines' note,
  the bass singers are at 11.6 / 12.9 / 9.7 / 3.0 / 13.3 dB (pp, mid, ff, breathy, belt), not 16.7 / 17.1 / 16.8 /
  8.6 / 16.9. (`EVAL_HNR_ALL=1` reads the old way.)
- **The table.** Frames were averaged in dB. A harmonic near the breath's level (the leak taken off, some frames near
  nothing) read several dB low: the bass's harmonics at 3..5 kHz came out 7..13 dB under its singers'. The fit now
  averages a harmonic's frames in power within a singer, and the singers in dB. The breath stays averaged in dB: in
  power, a few frames whose pitch was lost (their harmonics left in the residual) ruled it, and the tenor's HNR fell
  to 9.5 dB (singers 28.7). Distances to the held-out singers: 6.54, 6.54, 6.35, 5.89 dB.
- **The noise bands.** Each of the 20 bands is now two resonators in a row, each 1.55 times as wide: the band's width
  kept, its skirts twice as steep. With one, half a band's noise fell outside it, and the strong bands' spilled into
  the quiet ones above 4 kHz (1..2 dB at 7.6 kHz).

The bass's HNR above 2 kHz is now 11.5 / 11.1 / 14.4 / 0.4 / 14.1 against its singers' 11.6 / 12.9 / 9.7 / 3.0 /
13.3. The breathy bass is still 2.6 dB too airy, its noise 2..5 dB over the singers' at 1.4..3.7 kHz and its harmonics
5 dB under at 2.5..4.4 kHz.

### 5.2 The vibrato's level swing

A harmonic's level through a 100 cent vibrato swung 3.4..5.1 dB, the singers' 5.2..6.1 (bass, tenor, alto, soprano:
6.1, 5.2, 6.1, 5.3).

- **The envelope's slopes.** The table's contrast is already the singers' own (17..19 dB), so the swing is not lost
  in averaging. Sharpening the envelope against its own smoothing (`SHARP`, a triangle 3 grid steps either side)
  raises it. At 2 the swing is 3.8, 4.0, 4.4, 5.0 dB for 0.1..0.4 dB of distance (7.29, 7.44, 7.73, 6.71). Sharpened
  until the swing matches (5..7) it cost 2..3 dB of distance. The rest of the singers' swing is not the envelope's
  slope. SHARP is 2.
- **The shared part.** The singers' level moves 2.2..3.2 dB p-p with the vibrato in all harmonics at once, its phase
  against the pitch each note's own. SUNG adds that part in quadrature to its own, at a phase drawn for each note
  (`SUNG_LV_SWING`). It is now 2.6, 2.8, 2.9, 2.0 dB (singers 3.2, 2.9, 2.2, 2.4). But SUNG's swing leans with the
  pitch (signed mean +1.7, +2.2, +2.9, -0.3 dB) where the singers' does not (-1.4, -1.0, -0.5, +0.1).
- **The bass's 13 cents.** The harness, not the engine. CLASSICAL gives 0.9 of notes a vibrato, and the bass's one
  render had drawn none. Four seeds now, the runs without one left out. The bass's extent is 106 cents.

### 5.3 The legato join

A tenor's join dipped 3.7..4.0 dB, the singers' 2..2.5. The dip's own depth was not it: SUNG_DIP_K 0 against 0.55
moved it 0.3 dB. The move was too slow: 105 ms from 10 to 90 %, against the singers' 55..75. At twice the choir's
speed (SUNG_MOVE_K 2, was 1.6) the tenor's joins take 65..70 ms and dip 1.7, 1.7, 4.2, 2.2, 1.4 dB (pp, mid, ff,
breathy, belt). The soprano's breathy and belt joins dip 2.5 and 1.4. Its pp, mid and ff joins are no longer caught
by the harness, so they are not measured.

### 5.4 The breath after a release

The singers breathe out for 0..35 ms after the voice stops. SUNG did not. When a vowel's voicing has fallen 30 dB, its
breath goes on 26 dB under the note and dies in 12 ms: 20 ms of it within 40 dB (tenor, mid). The breath before an
onset was already the singers' (5..15 ms, SUNG 10).

### 5.5 Bursts and the H inside SUNG

A word is one instrument now. SUNG makes the H, a stop's burst and aspiration, a whisper and the breath after a note
through its own noise bands. KLATT no longer sounds under SUNG, except for another operator's signal sung through the
tract (an operator feeding the VOICE), which SUNG has no tract to take.

| what | where from |
|---|---|
| burst spectra by place: labial flat to 1 kHz then -6 dB an octave, alveolar +6 dB an octave to 4 kHz then flat to 8, velar one peak at 2.3 kHz about 0.6 octave wide | literature (Blumstein and Stevens 1979, Stevens 1998) |
| burst level: alveolar and velar 10 dB under the vowel, labial 14 | literature |
| the place, from the rules' noise peak (labial 800 Hz, alveolar 4.5 kHz, velar 2.3 kHz) | the rules (Phonemes.cpp) |
| closure, burst and aspiration times (P 60, 10, 45 ms; T 55, 12, 50; K 60, 15, 55) | the rules, not yet VocalSet's |
| voiced stops: a voice bar, murmured as a nasal is, and no aspiration | the rules' voicing, SUNG's measured murmur |
| the aspiration's spectrum: the tract's envelope tilted up 4 dB an octave | measured: the bass singers' breath against their harmonics |
| the H's level, 12 dB under the vowel | measured: VocalSet's weak consonants (4.5) |
| the burst's 1 ms rise | chosen |

The words' timing has not been measured against VocalSet's excerpts yet.

### 5.6 SUNG the default

A new VOICE operator sings SUNG (Model.h, model.js SING_DEFAULTS, a kind turned to VOICE on SOUND). A singer read
without an ENGINE was saved when CUBE was the default, and sings CUBE: the engine's opFrom and the screen's
S.engineKept (schema.js) both say so, and tests/s88voice.cpp and tests/renamed.test.mjs hold them to it.

The factory's like-for-like singers moved to SUNG: VOX LEAD, CHOIR 1..4, FIFTHS CHOIR, SPREAD CHOIR, BASS SINGERS,
SOPRANO, CHANT BASSES, CHANT DRONE, SCHOLA, ORGANALIS, CANTOR, STRUM CHOIR. And the songs whose singers they are:
CHOIR, HYMN, CHANT BEAT, RIVER, NEW RIVER, TRANCE GATE. These keep CUBE, a character SUNG does not model: WOW BASS (a
talking bass), ROBOT VOX and ROBOT CHOIR, WHISPER, VOCODER, VOWEL SWEEP (a formant sweep), and the songs' cast
characters (CHANNEL 88's, KARAOKE AT THE MALL's, BAND RIVER ROAD's whisperer). Nine moved presets were trimmed again
to -20 LUFS (VOX LEAD by 1 dB, the rest 0.3..0.4). CUBE REG now moves SUNG's register too.

### 5.7 The tuning test

tests/voice-sung.test.mjs reads each engine's pitch over whole cycles of its own wobble. The worst are 4.8, 1.9, 3.1,
4.8 cents from KLATT's by type. Over 2.75 s rather than 0.75 they are 3.4, 4.2, 5.9, 3.0, the worst at the top notes,
so the difference is more than the wobble's unevenness. The tolerance stays 5 cents.


## 6. Pass four: the breathy centre, and speech

### 6.1 BREATH's middle is the breathy take

The take liked in pass three's styles.wav was STYLE INTIMATE, BREATH 70, velocity 70 and SPEECH VIB 20. In SUNG that is
the breathy singers' slice entirely, sung softly and nearly straight. A new singer now sounds close to it.

- **The mapping** (Speech.cpp sungAim). BREATH 0 is the clear voice as it was. BREATH 50, a new singer's, sings
  SUNG_BREATH_MID (0.8) of the way to the breathy singers. BREATH 70 reaches them, the take's own breathiness. Over 70
  the noise's power rises to twice at 100, airier than the take. The take renders as it did.
- **Why 0.8.** Held notes, vibrato off, the old default (BREATH 0, velocity 90) against the take, measured as HNR above
  1 kHz and the 2..5 kHz level against 0..1 kHz. At 0.8 the default sits 69..91 % of the way in tilt (bass, tenor,
  alto, soprano) and 86..109 % in HNR (bass, alto: the tenor's and soprano's gaps are under 3 dB). That averages 87 %.
  At 0.7 it is 77 %, at 0.9 98 %.
- **Effort.** Past the middle's effort (50) the breath goes: half of it by EFFORT 80 for most styles, and all of it by
  65 for BELT and ROCK, so the belt can come. Velocity 127 brightens the default (tenor tilt -21 to -18 dB, alto -17
  to -11) without reaching the clear voice's -11 and -9.
- **The vibrato.** SUNG's depth is times 1 - 0.6 x the breathiness: about half at the middle.
- **Who gets it.** A VOICE operator made on SOUND gets BREATH 50 (model.js SING_BREATH). A saved singer without a
  BREATH sings 0, the clear voice, as before. All 17 SUNG operators of the 15 moved presets now carry BREATH 50 (VOX
  LEAD, CHOIR 1..4, FIFTHS CHOIR, SPREAD CHOIR, BASS SINGERS, SOPRANO, CHANT BASSES, CHANT DRONE, SCHOLA, ORGANALIS,
  CANTOR, STRUM CHOIR). None is a belt or a bright lead by name. The CUBE presets keep theirs.
- **The level.** The singers sang their breathy takes 6..12 dB under their mid ones, and the table kept that. BREATH's
  middle came out 4..10 dB under the clear voice (bass to alto, held notes), the 15 presets 3..13 LU under -20 LUFS.
  The breathy slice now takes the mid's level: BREATH changes the voice, not how loud it is. A new singer is within
  1 dB of the old default, and 12 of the 15 presets' trims moved under 1.1 dB.

The breathy bass was 2.6 dB too airy above 2 kHz (5.1). Against the singers' breathy straight scales on AH
(`BANDS_BREATHY=1 s88voicefit bands ... 0`), its noise was 4..5 dB over at 1.4..2.1 kHz and its harmonics 4..8 dB
under from 0.7 to 6.4 kHz. Sung.h's BREATHY_BASS_NOISE takes 4, 4, 4 and 2 dB off four bands, and BREATHY_BASS_LIFT
lifts the slice's harmonics 3.5 dB from 1 kHz to 7 kHz. HNR above 2 kHz: 3.5 dB, the singers' 3.0 (was 0.4).

### 6.2 The yardstick

Twenty short sentences (the scratchpad's sentences.txt, everyday words), each spoken a word a note at 110 BPM, flat and
dry, by a bass at A2 and an alto at A3: 266 words. A local recogniser writes down what it hears: faster-whisper with
its "small" model, both already on this machine (the uv cache and the Hugging Face cache, offline), temperature 0, no
silence skipping. The score is the word error rate, each sentence's errors capped at its length (a recogniser looping
on noise is one wrong sentence, not three). The macOS voices set the scale: the default 0.8 %, Fred (a rule-based
formant synthesiser, as ours is) 9.8 %. `s88voicesung sentences DIR FILE [engine]` renders them. SPEAK_OP gives the
op's fields, NATURAL=1 times each word by the rules, PRINT=1 prints the phonemes.

| render | WER |
|---|---|
| SUNG at pass three's end | 90.2 % |
| CUBE | 62.8 % |
| KLATT | 43.2 % |
| SUNG STYLE FLAT | 41.4 % |
| SUNG STYLE SPOKEN | 45.5 % |
| SUNG singing (CLASSICAL, BREATH 50) | 89.5 % |

Speaking takes none of BREATH's breathiness (SPK_BREATH), only its air over 70. With the breath at the middle's
level, FLAT lost 47.0 % and SPOKEN 47.0 %, at half of it 46.6 and 45.1.

### 6.3 What was wrong, by damage

Each found by swapping a part for KLATT's and scoring again, then measured in nineteen CVC words against Fred, Ralph and
Samantha (`say`, measurement only).

| fault | measured | fix | WER |
|---|---|---|---|
| vowels | SUNG reads only the five sung vowels (an arc IY EH AA AO UW): every English vowel was projected onto it, so AE was sung with F1/F2 550/1320. And the singers' table puts a singer's formant on everything (2.5 kHz 11 dB, 3.4 kHz 19 dB over KLATT's) | speech in Sung.h: spoken, the envelope is the rules' tract | 96 -> 47 % (bass) |
| voiceless closures | the vowel's voicing held on through a P, T or K's closure (the hold meant for an M or an L) | held only as far as the rules voice | (both) |
| aspiration and H | taken away wherever the tract was open: 15..20 ms of a stop's aspiration (references 45..85), an H 10 ms (40..90) | sounds wherever the rules do not voice | 50 -> 43 % |
| voiced stops | a voice bar 55..60 ms at 11 dB under the vowel, heard as a nasal (references 5..25 ms) | spoken, 14 dB down | (with the above) |
| F, TH, V, DH | the singers' weak-consonant noise is mostly voice: F centred at 680 Hz (references 3.4..5 kHz) | spoken, the rules' frication | (with the above) |
| voiced fricatives | a Z's low F1 put its first harmonics 11 dB over the vowel, into the limiter | spoken, a consonant never over its vowel's power | limiter idle |

Measured and not the fault: the phonemes (the CMU dictionary's, checked word by word), the vowel inventory and targets
(Phonemes.cpp: Klatt 1980 and Peterson & Barney's men, schwa AX at 60 ms, the diphthongs as glides), a word a note
(each word given the rules' own length scored worse, 62 % against 50), the source's slope (-3 and -6 dB an octave
alike, -9 worse), the onset's swell, the consonants' pace (the rules' own scored 52 % against DICTION's 50).

Not fixed: R, L and W. Word-initial, they are 10 ms at 15 dB under the vowel where Fred's are at 6 under. Most of the
remaining errors are these ("red" heard as "let", "window" as "wiggle"). The rules voice them (av 0.85 for 60 ms), so
the loss is after them, in the onset's swell or the level the tract gives them. An SH is 6 dB under the references (the
rules' level, KLATT's too).

### 6.4 FLAT and SPOKEN

Two STYLEs speak. No vibrato, wobble, scoop, creak or singer's formant, a quarter of the sung swell, the diphthongs
gliding through the vowel, and in SUNG the spoken envelope and consonants above. FLAT stays on the note's pitch.
SPOKEN adds speech's tune: a stressed word (its vowel not AX) rises 2.5 semitones two thirds in, each word falls 1.5
through itself, the phrase drifts down 0.3 a word to eight words, and its end falls 3. These numbers are chosen, in the
ranges the intonation literature gives a man reading. Against FLAT it scored 46 % to 50 % before the consonant fixes,
43 % to 46 % after, and 45.5 % to 41.4 % at the end: the tune is a style to choose, not a gain in the words.

Which numbers are what. Measured here: SPK_BREATH, SUNG_BREATH_MID, BREATHY_BASS_NOISE and LIFT, the consonant durations and
levels above, every WER. From the literature: the vowel and consonant targets (Klatt 1980, Peterson & Barney), the
cascade. Chosen: SUNG_AIR_TOP, SUNG_VIB_BREATH, the effort's pull on the breath, SPK_ACC, SPK_FALL, SPK_DECL, SPK_BAR,
the tilt (-6, from three tried).

What is next. Our rules are at 43 % where Fred, rules too, is at 10. The gap is the rules' transitions and consonants.
They want measured consonant-vowel transition tables from recorded speech: per consonant place, the F2 and F3 loci and
their timing, the burst spectra, the liquids' F3. Usable sources are open speech corpora licensed CC BY or CC0, or
public-domain recordings, used as measurement only, with derived numbers in the repo. Nothing was downloaded.

## 7. Pass five: speech

### 7.1 The yardstick, mended

The yardstick of 6.2 had two faults of its own. A note sings a syllable, but the harness gave each word one note, so a
word of two syllables pushed every later word a note late and the line's last words went unsung. And at 240 BPM (the
rules' own lengths) the pattern was shorter than the render, so the sentence came round again. Now `sentences` gives
each syllable its own note (split as the LYRIC pop-up splits it, OLD=1 the old way) and the pattern outlasts the
render. A second set of 20 sentences, 126 words, none shared with the first (the scratchpad's heldout.txt), is scored
with the same method. The macOS voices score 0.8 to 9.8 % on the first set and 0.8 to 4.8 % on the second.

| render (bass and alto) | test set | held-out |
|---|---|---|
| pass four FLAT, the old harness | 41.4 % | 61.5 % |
| pass four FLAT | 32.0 % | 44.4 % |
| pass four SPOKEN | 36.5 % | 48.0 % |
| now FLAT, the old harness | 23.3 % | 38.9 % |
| now FLAT | 15.8 % | 24.6 % |
| now SPOKEN | 15.0 % | 20.2 % |

Single changes were judged with tenor and soprano added (four voices). The recogniser is nearly deterministic, but one
voice's score moves 1 or 2 points with any small change, so a change under 1.5 on the four-voice mean is noise.

### 7.2 R, L and W

The cause was not the onset's level (R, L and W start within 3 dB of their vowel, as the references' do) but the noise.
Speaking through the rules' tract, the singers' breath noise was still shaped as the vowel and stood 15 to 25 dB over the
references' above 2 kHz in R, L and W, so a recogniser heard frication. Now the noise in each band follows the tract
(Sung.h). R's errors went from 59 % to 25 %, L's from 41 % to 28 %. Worth 10 points on the test set and 7 on the
held-out set (taken away again: 30.1 and 33.7).

GLIDE is the pitch's glide, and at 0 it also made the formant transitions 12 ms. Spoken, the transitions are the rules'
own (Klatt's 45 to 70 ms): worth another 6 and 7 points.

### 7.3 Consonants

Fricative levels against the vowel, measured in the same words against the references' median: SH -15.4 dB (references
-10.3), CH -16 (-9.4), F and TH -19 (-15.5), S -14.2 (-12.6). Spoken, frication is raised by class (SPK_FRIC_SH, F, S),
now SH -11, CH -11.8, S -13.3. A voiced fricative's voice was 6 dB under its vowel where the references' is 9 to 16:
SPK_VFRIC takes it to their range. These are neutral on the recogniser and closer to the references.

Voiced stops: after the release the vowel rose slowly, 10 dB down for 20 ms. The cause was the F1 transition's
smoothstep, slow at the release. Spoken, a vowel leaves a consonant fastest at the release and reaches the next one
fastest at its closure (an ease-out cubic). The voice bar's gain was switched, and it clicked: it now moves over 3 ms.
Sample steps over 6 times their neighbours fell from 85 in 40 renders to 8 (pass four had 70, the references none).

Not adopted, all neutral or worse: a quicker amplitude join (3 ms), more or less aspiration, a weaker voice bar,
transitions 0.7 or 1.4 times the rules', F's flat bypass noise.

### 7.4 Timing

The rules' own word lengths scored worse (62 % against 50) mostly for the harness's two faults. Mended, they score 35
and 41 %. What is left is rate: at 200 ms a syllable the consonants took their full time and the vowel went. Spoken, a
syllable shorter than 270 ms has its consonants quicker, up to twice (SPK_SYL_MS, SPK_CONS_MAX). The rules' lengths now
score 22.9 % and 30.2 %, and 110 BPM is unchanged. Speaking a whole phrase inside one held note was tried: each
syllable at the rules' length with silence between scored 44 % against 32 %, so it is not offered.

### 7.5 SPOKEN's tune

The references' F0 over the test set's first six sentences: the default voice ranges 10 to 13 semitones, falls 4 to 6.6
a second and ends 6.6 to 7.9 under its median. Fred ranges 7.5 to 9.4, falls 1.4 to 3.4 a second and ends 1.7 to 4.5
under. Ralph ranges 5 to 8, falls 0.2 to 2.5 a second and ends anywhere from 1.7 under to 2.2 over. SPOKEN now accents only a content word's stressed syllable (a
short list of function words is left out), 3 semitones, and falls 3.5 semitones a second for up to 2.5 s, then 4 at
the end. Its contours measure 6 to 9 semitones, 3 to 4 a second, ending 3 to 4.7 under, inside the references' range.
SPOKEN went from 4 points worse than FLAT to 1 to 4 better.

### 7.6 Naturalness

Spectral distance per class, 1/3 octaves from 200 Hz to 6.3 kHz, level-matched, against the references' mean (each
reference against the other two in brackets): stops 9.4 dB (6.8 to 10.5), fricatives 7.4 (6.5 to 11.2), liquids and
glides 7.9 (5.9 to 9.3), vowels 10.3 (7.8 to 13). Pass four: 8.3, 7.4, 8.7, 9.9. Level jumps over 6 dB in 10 ms: 14
a second, the references 14 to 19 (one 98).

### 7.7 What is measured, from the literature, chosen

Measured here: every WER and F0 figure, the fricative levels and SPK_FRIC_*, SPK_VFRIC, the noise through the tract,
transK 1, SPK_SYL_MS and SPK_CONS_MAX (from three tried), SPK_DECL and SPK_ACC (fitted to the references, then the
recogniser). From the literature: the targets and the rules' durations (Klatt 1980), the function words. Chosen: the
ease shapes, the 3 ms voice bar, SPK_DECL_S.

### 7.8 Still wrong

G is misheard 59 to 69 % (as D, or lost), F as S 48 % (its noise centred at 5.5 kHz, the references' 3.4 to 4.6), M
30 to 40 %, EY dropped. The soprano is far behind (57 % and 71 %): its harmonics are too sparse for the formants to
read. The next step wants per-place CV transitions (F2 loci and their timing, as Sussman's locus equations give them),
G's burst, F's noise shaped lower, and for high voices the formants read from the harmonics they have.

## 8. Pass six: speech modeling, classic speech synth & UI routing

### 8.1 Two root causes

1. **UI and preset routing.** Choir presets (`CHOIR 1..4`, `Lead singer, sung`, `Soprano, sung`) used `SE_SUNG` (`engine: 5`), while
   `Robot choir, sung`, `Robot, spoken`, `WHISPER`, and Neural9's `Voice` action (`vox_enable_track`) defaulted to `SE_CUBE`
   (`engine: 3`), which ignored `spoken` mode and kept singing 5-vowel wavetable grains (`78.9 %` test / `81.8 %`
   held-out WER). Neural9's `LYRICS` module had no engine selector, and `vox_audition_phrase` always sang a C4–A4
   ascending scale split by words instead of syllables.
2. **Phonetic/acoustic modeling.** Fixed static stop loci with midpoint truncation (`bin = (a + v) / 2`), hardcoded
   `2300 Hz` velar bursts misclassified by an `fp` heuristic, a single `270 / 450 Hz` nasal pole/zero for all three
   nasals (`M`, `N`, `NG`), `F/V` placed at `7500 Hz` (above `S`), unfiltered `air()` tract bypass inside `KLATT`,
   double-glided diphthongs, and aggressive soprano F1 jaw-tracking + narrow-bandwidth sampling at sparse high-`f0`
   harmonics.

### 8.2 What changed

- **Place-specific nasal antiformants (`Model.h`, `Speech.h`, `Phonemes.cpp`, `Sung.h`, `Speech.cpp`):** `M`
  (`1000 Hz`), `N` (`1700 Hz`), `NG` (`2800 Hz`). In `Sung.h`, the localized notch (`+res(nzf, nzb) - res(nzf, 3.5*nzb)`)
  sits on top of Klatt's mild `270/450` murmur tilt so `N`/`NG` keep their level without `-40 dB` rolloff. In `KLATT`,
  `nzero` is bounded at `<= 1100 Hz` and wet-blended smoothly by `F.nasal`.
- **Sussman (1991) locus equations & boundary-start CV/VC transitions (`Phonemes.cpp`, `Speech.cpp`):** vowel-contextual
  `F2`/`F3` onset targets for bilabials (`P/B/M`: `0.75 * v.f2 + 100`), alveolars (`T/D/N`: `0.38 * v.f2 + 1120`),
  bifurcated velars (`K/G/NG`: front palatalized pinch vs mid-low back locus `0.68 * v.f2 + 650`), labiodentals (`F/V`),
  and dentals (`TH/DH`). Spoken vowel transitions start at `inMix = 0.28` (stops) / `0.35` (nasals, fricatives) and exit
  at `outMix = 0.68` / `0.60`.
- **Contextual velar bursts (`Speech.h`, `Speech.cpp`, `Sung.h`):** `Singer` passes exact `burstPlace` (`0/1/2`) and
  `burstHz` to `SungVoice::setVelarBurst()` (`0.35 oct` compact peak) instead of inferring place from `fp1`. Spoken
  burst decay lengthened from `0.6` to `0.9` of burst duration; `s.click` softened from `0.6` to `0.12` when spoken/buzz.
- **Fricatives & liquids (`Phonemes.cpp`, `Speech.cpp`):** `F/V` moved down to diffuse `4200 / 2000 Hz` (`bw 3000 / 1500`),
  `TH/DH` to `4500 / 2500 Hz`, `SPK_FRIC_F = 0.95`, `SPK_FRIC_SH = 1.75`. `R` (`F3 = 1320 Hz, bw 85`) and `L`
  (`F3 = 3050 Hz, bw 180`) separated cleanly with `48 ms` spoken liquid transitions.
- **Diphthongs (`Phonemes.cpp`, `Speech.cpp`):** `AY`/`EY` hold clear nuclei before gliding gently during the final
  `38 %` (`dg = 0.45`), avoiding double-gliding with `shape()`.
- **High-pitch readability (`Speech.cpp`, `Sung.h`):** singer F1 jaw-tracking gated out of `spoken` mode (gentle `25 %`
  lift only above `1.35 * F1`), harmonic-adaptive bandwidth floor (`hypot(bw, max(0, (fc - 180) * 0.28))`), smooth
  peak-preserving envelope sampling across `200..360 Hz` (fixing the `220 Hz` alto flicker), and subtle tract-filtered
  aspiration floor above `240 Hz`.
- **Clean `KLATT` speech synth & `SE_CUBE` spoken routing (`Speech.cpp`):** `spoken || buzz` removes unfiltered `air()`
  tract bypass, uses clean lip-radiation differentiation (`0.75` spoken, `0.95` buzz/ROBOT), and routes `SE_CUBE` in
  `FLAT`/`SPOKEN` mode to `SE_KLATT` (`buzz`) or `SE_SUNG`. Added Hombert (1978) consonant-intrinsic F0 perturbation
  (`+0.7 st` voiceless, `-0.4 st` voiced).
- **UI & presets (`ui/spl-ui.js`, `ui/spl/libraries/ui-voice.spl`, `ui/spl/presets/patches/vox.spl`, `lead.spl`):**
  `vox_enable_track` defaults to `SE_SUNG` (`engine: 5`); Neural9 `LYRICS` now exposes the engine selector;
  `vox_audition_phrase` splits by syllables and speaks at natural pitch/timing in `FLAT`/`SPOKEN`/`ROBOT`; `Robot choir, sung`,
  `Robot, spoken`, and `WHISPER` moved off `SE_CUBE`; added `Narrator, spoken`, `Narrator, spoken`, `Speech synth, spoken`, and
  `Robot, spoken`.

### 8.3 Results (`tools/model_lab/speech_bench.py`, offline `faster-whisper` `small`)

Two new 20-sentence phonetically balanced sets (`tools/model_lab/test_sentences.txt`, `heldout_sentences.txt`, denser
in `G`, `F`, `M/N/NG`, `R/L`, and diphthongs than pass five's set), `BPM=110`, exact apples-to-apples before/after:

| Configuration | Test baseline -> final | Test delta | Held-out baseline -> final | Held-out delta |
|---|---|---|---|---|
| `SUNG SPOKEN 4v` | 49.7 % -> **37.4 %** | -12.3 pts | 50.0 % -> **33.6 %** | -16.4 pts |
| — bass (A2) | 40.8 % -> **27.9 %** | -12.9 pts | 47.3 % -> **33.6 %** | -13.7 pts |
| — tenor (D3) | 42.2 % -> **32.7 %** | -9.5 pts | 43.2 % -> **28.8 %** | -14.4 pts |
| — alto (A3) | 44.9 % -> **40.1 %** | -4.8 pts | 41.8 % -> **24.7 %** | -17.1 pts |
| — soprano (A4) | 70.7 % -> **49.0 %** | -21.7 pts | 67.8 % -> **47.3 %** | -20.5 pts |
| `SUNG FLAT 2v` | 43.5 % -> **30.3 %** | -13.2 pts | 44.5 % -> **25.7 %** | -18.8 pts |
| `KLATT SPOKEN 2v` | 51.0 % -> **35.0 %** | -16.0 pts | 43.8 % -> **29.5 %** | -14.3 pts |
| `KLATT ROBOT FLAT 2v` | 55.4 % -> **37.8 %** | -17.6 pts | 46.2 % -> **33.2 %** | -13.0 pts |
| `CUBE SPOKEN 2v` | 78.9 % -> **34.0 %** | -44.9 pts | 81.8 % -> **28.4 %** | -53.4 pts |

Acoustic probe: `fa` fricative centroid fell from **7491 Hz** (above `sa` 6217 Hz) to **5383 Hz** (`SUNG`) and
**4751 Hz** (`KLATT`), cleanly below `sa` (`6511–6559 Hz`) and above `sha` (`3633–3978 Hz`). Held-out `SUNG FLAT 2v`
phoneme errors dropped sharply across the board (`B` 23->3 %, `D` 59->25 %, `R` 42->19 %, `L` 50->20 %, `NG` 69->38 %,
`G` 73->41 %, `K` 53->26 %, `F` 45->30 %, `M` 37->29 %, `N` 46->30 %, `DH` 15->4 %, `EY` 56->41 %). Held-out
`SUNG SPOKEN 4v` reached `TH` 0 %, `DH` 6 %.

### 8.4 Verification

- `build/s88voicedesign`: 0 failures (39/39 factory voices bit-for-bit unchanged in singing mode).
- `build/s88voice`: all acoustic/formant/click/level checks pass (`KLATT` F1/F2 1.8 %, `TUBE` 2.4 %, `FOF` 1.5 %,
  factory singers `20 SUNG, 7 non-SUNG`); pre-existing `OVERSHOOT` and `JUST` failures unchanged.
- `build/s88words`: all dictionary/pronunciation/syllable/stream checks pass; 2 pre-existing legacy-lyric assertions unchanged.
- `ui/s88engine.wasm` rebuilt cleanly (`3,695,080` bytes).
- `node tests/voice-sung.test.mjs`: **20/20 passed** (`SUNG` 245 ns/sample/singer, 8 singers 9.4 % of a core).
- `node tests/voice-style.test.mjs`, `node tests/neural9.test.mjs`, `node tests/spl.test.mjs`: all passed.
- `node tools/presets.js --check`: 716 presets equal.

## 9. Pass seven: acoustic-driven diphthong, fricative, nasal-release, and soprano polish

Guided by Pass six's acoustic probes and per-phoneme confusion logs:

- **Fricative & postalveolar separation (`Phonemes.cpp`, `Speech.cpp`):** lowered `SH`/`ZH` peaks from `2700/4100 Hz` to `2350/3200 Hz` (`sha` centroid `3633→2865 Hz` SUNG, `3978→2909 Hz` KLATT), lowered `F`/`V` broad diffuse centers to `3400/1700 Hz` (`fa` centroid `5383→4188 Hz` SUNG, `4751→4052 Hz` KLATT, cleanly below `sa` `6421–6578 Hz`), and set `SPK_FRIC_F = 1.08f`, `SPK_FRIC_S = 1.34f`.
- **Diphthongs (`Phonemes.cpp`, `Speech.cpp`):** separated `AY` (open low `/a/` onset held to `0.60 * lenMs` before gliding) from `EY` (nucleus `{540, 1780}` gliding to `{370, 2060}` starting at `0.50 * lenMs`). `bay` F2-band delta rose from `+80 Hz → +192 Hz` (SUNG) and `+20 Hz → +42 Hz` (KLATT).
- **Liquids, nasals & stops (`Phonemes.cpp`, `Speech.cpp`):** separated `R` (`F3 1240 Hz`) vs `L` (`F2 1180, F3 3100 Hz`); shortened spoken nasal→vowel velopharyngeal release ramp from `30 ms` to `12 ms` (`M/N/NG` murmur `av 0.54`); sharpened `G`/`K`/`D`/`T` bursts (`bp1 280–300 Hz`, `placeGain 0.28/0.42/0.50`, post-burst `inMix = 0.22`).
- **Soprano speech & singing polish (`Sung.h`, `Speech.cpp`):** raised high-pitch adaptive bandwidth floor `(fc - 180) * 0.34f`, peak-preserving sampling (`0.68`, `±0.38 * hz`), and subtle tract-filtered aspiration cue (`0.20`). For singing: tamed bass breathy >2 kHz excess air (`BREATHY_BASS_NOISE` high bands), reduced legato join dip (`SUNG_DIP_K 0.55→0.35`), and smoothed post-release breath tail (`12→18 ms`).

### 9.1 Results (`tools/model_lab/speech_bench.py`, offline `faster-whisper` `small`)

| Configuration | Pass 6 -> Pass 7 | Delta |
|---|---|---|
| `TEST SUNG SPOKEN 4v` | `37.4 %` -> **`35.7 %`** (`bass 28.6%, tenor 28.6%, alto 33.3%, soprano 52.4%`) | `-1.7 pts` |
| `TEST KLATT SPOKEN 2v` | `35.0 %` -> **`32.0 %`** (`bass 31.3%, alto 32.7%`) | `-3.0 pts` |
| `HELD SUNG SPOKEN 4v` | `33.6 %` -> **`31.3 %`** (`bass 29.5%, tenor 28.1%, alto 24.0%, soprano 43.8%`) | `-2.3 pts` |
| `HELD KLATT SPOKEN 2v` | `29.5 %` -> **`32.5 %`** | `+3.0 pts` |

Acoustic checks: `sha` `2865–2909 Hz` < `fa` `4052–4188 Hz` < `sa` `6421–6578 Hz`; `bay` F2 delta `+192 Hz` (SUNG); `build/s88voicedesign` **39/39 bit-for-bit, 0 failures**; `node tests/voice-sung.test.mjs` **20/20 passed**; `node tests/voice-style.test.mjs` **all passed**.

## 10. VOX-ML v4, and its card mended

(Version 4 was replaced by version 5, section 11.) VOX-ML (engine 4) speaks from a learned card, `ui/cards/vox-ml.bin` (1.27 MB; `tools/vox2_train/train_vox_v4.py`, five
CMU Arctic speakers): four dilated convolutions over the phrase's phonemes, two GRUs of 256 at 100 Hz, and out of them
36 bands of voice, 12 of noise, level, breath, pitch and voicing. Without the card it falls back to the small one.

As first trained it was mostly noise: less voice than noise in its vowels (-1 to -3 dB; KLATT and SUNG 6 to 19).

- **Breath** was learned as 1 less the raw autocorrelation peak of a 512-sample frame. A perfectly clean voice's peak
  is only (512 - lag) / 512, so every speaker was learned 20 to 40 % noise. (Mended in the trainer, for the next one.)
- **The engine's noise** is 6.5 dB hotter than the voice it is mixed with (`noiseOut *= 1.38f` in PlayerNet.h, against
  the harmonics' 0.65 RMS). Still so: the card allows for it, and a card trained anew needs the engine mended first.
- **The vowels were averaged**: AA, OW and UW lost their second formant.

`tools/vox2_train/refit/run.sh` mends a trained card without its corpus: the breath, voicing and level outputs solved
again on the engine's own frames, the spectra sharpened, and the top of the voice brought down 3 dB an octave above
1 kHz (from the third pass: the second was harsh, 6 to 10 dB too bright at 3 to 6 kHz). No engine change, no new size.

A recogniser picking which of 76 sentences was said (`refit/pick.py`; the settings were chosen on the same sentences):

| | as trained | second pass | third pass, shipped | KLATT | SUNG |
|---|---|---|---|---|---|
| sentences | 14 | 58 | 55 | 67 | 74 |

The third pass is a little less clear to the recogniser and nearer to speech's own balance. What is left is the
training: real speech through the same 48 bands and back is picked 38 times of 40.

`tools/vox2_train/retrain.sh` trains it again from the recordings, in one command. The trainer now reads the voice's
envelope at its harmonics, learns breath and level as the engine mixes them, begins on the first sound as the engine
does, matches each band's variance, and has a critic against averaged vowels. Its targets, played straight through a model of
the engine's mix, are picked 75 times of 80, against 78 for the audio they came from.

Run on the recordings on 2026-12-21 (45 rounds, 48 minutes on the Mac's GPU): 63 of 76 as trained, 65 after the refit,
against 56 for the card before it, measured again the same day. The refitted one is shipped, chosen by ear. On the 40
sentences a speaker kept back:

| | kept back | trained on |
|---|---|---|
| voiced bands, error | 7.1 dB | 6.6 dB |
| pitch, error | 2.2 semitones | 1.8 |
| pitch's spread, against the recording's | 2.66 of 3.23 semitones | 2.64 of 3.12 |
| lengths' spread (log), against the recording's | 74 % | 75 % |

It is nearly as wrong on what it has seen as on what it has not, so it is short of information or size, not of
sentences. Every sentence is spoken: the input that says "sung" was 0 throughout.

## 11. VOX-ML version 5

The shipped card since 2026-12-21 (3.6 MB, `tools/vox2_train/train_vox_v5.py`; 60 rounds, 85 minutes). New in it: a pitch
net of its own, and a decoder that hears the pitch; each sound's place in its phrase and word; a stop's burst learned as
a place in the stop; a decoder of 512. Still speech only: it has heard no singing. Said by the engine and by the trainer,
the bands are 0.15 dB apart (`check/parity.py`).

As trained it was clear and scratchy. Against the recordings (28 sentences, the same speakers and words), its unvoiced
sounds were 6 to 11 dB too loud and its vowels 2 to 3 dB too bright over 3 kHz. From frame to frame it moved less than
the speakers do, so blurring it was no cure. The card's header now corrects it in the engine (`cal`, set by ear from there):

- the unvoiced noise at 0.22
- the voice's top down 4 dB an octave over 1 kHz, which is darker than the recordings, and preferred
- the upper harmonics wander (`DdspParams::airy`, 0.75): each is part steady and part a narrow noise about it, more so
  the higher it is, all of it by 5 kHz. How alike one cycle is to the next, by band:

| kHz | 1-2 | 2-3 | 3-4.5 | 4.5-6 | 6-7.6 |
|---|---|---|---|---|---|
| the speakers | 0.51 | 0.28 | 0.16 | 0.07 | 0.03 |
| without it | 0.68 | 0.52 | 0.40 | 0.23 | 0.15 |
| shipped | 0.66 | 0.45 | 0.30 | 0.14 | 0.08 |

A recogniser picking which sentence was said:

| | version 4 | version 5 as trained | shipped |
|---|---|---|---|
| the usual 76 | 65 | 73 | 70 |
| 60 new ones | 51 | 60 | 60 |
