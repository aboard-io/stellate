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

**The default stays CUBE.** SUNG is nearer the singers for every type, and as loud (within 1.5 dB of CUBE on every
type and vowel). But it costs a little more than CUBE, its vibrato swing is short of the singers', its breath is
thin, and no ear has judged it yet against CUBE in songs. Choosing it is one field.

`build/s88voicesung renders <dir>` writes the listening files: types.wav (each type: AH held, a legato scale, a
soft-loud-soft swell by pressure on EFFORT), before.wav (the same on CUBE), vowels.wav, styles.wav, choir.wav.
`build/s88voicesung cpu` times the engines, `build/s88voicesung level` sets their loudness side by side.

## 3. Consonants: the plan

SUNG sings vowels. Consonants are still KLATT's rules: its frication, bursts and voicing under SUNG's vowel, with
SUNG's harmonics fading out as a consonant closes (by the voicing share of the frame). This is the next part to
build, the same way.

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
